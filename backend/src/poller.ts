import type { FastifyBaseLogger } from 'fastify';
import type { Config } from './config.js';
import type { Db } from './db/index.js';
import { startLoop, type Loop } from './loop.js';
import { effectivelyDisabled, lockChannel, readUser } from './routes/saas-actions.js';
import { SaasError, type SaasBroadcast, type SaasClient } from './saas/index.js';

/** What the poller needs (a subset of `Deps`, plus a logger). */
export interface PollDeps {
  config: Pick<Config, 'saasPollPageSize'>;
  db: Db;
  saas: SaasClient;
  clock: () => number;
  log: Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;
}

export interface PollResult {
  /** False when a SaaS call failed; the stored state of what could not be read is unchanged. */
  ok: boolean;
  /** Broadcasts of known channels that the lists reported. */
  listed: number;
  /** Stored open broadcasts that were in neither list and were read one by one. */
  reconciled: number;
}

/** Guards against a SaaS that never ends a cursor chain. */
const MAX_PAGES = 1000;

/** A stored broadcast row as the poller needs it. */
interface StoredOpen {
  saas_broadcast_id: string;
  channel_user_id: string;
}

async function listAll(deps: PollDeps, status: 'live' | 'interrupted'): Promise<SaasBroadcast[]> {
  const out: SaasBroadcast[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await deps.saas.listBroadcasts({
      status,
      limit: deps.config.saasPollPageSize,
      cursor,
    });
    out.push(...res.data);
    if (res.next_cursor === null) return out;
    cursor = res.next_cursor;
  }
  throw new SaasError(
    'invalid_response',
    200,
    null,
    `SaaS GET /broadcasts: more than ${MAX_PAGES} pages`,
  );
}

/**
 * One poll (BD8). Lists the S1 broadcasts `live` and `interrupted` (all pages) and stores them for
 * the channels we know; every stored open broadcast that is in neither list is read with
 * `GET /broadcasts/{id}` (404 = ended now). A SaaS failure is logged and the stored state stays;
 * the next tick retries. Anything else (a database error) is thrown.
 *
 * Each broadcast is written in its own transaction that holds the channel row lock, so a poll never
 * interleaves with a SaaS-backed action (BD9) of the same channel.
 */
export async function pollOnce(deps: PollDeps): Promise<PollResult> {
  const { db, log } = deps;
  const result: PollResult = { ok: true, listed: 0, reconciled: 0 };

  let reported: SaasBroadcast[];
  try {
    const live = await listAll(deps, 'live');
    const interrupted = await listAll(deps, 'interrupted');
    // A broadcast in both lists moved from live to interrupted between the two calls: the later
    // call (interrupted) is the newer fact.
    const byId = new Map<string, SaasBroadcast>();
    for (const b of [...live, ...interrupted]) byId.set(b.id, b);
    reported = [...byId.values()];
  } catch (err) {
    if (!(err instanceof SaasError)) throw err;
    log.warn({ ...err.toLog() }, 'poll: listing SaaS broadcasts failed; stored state kept');
    return { ...result, ok: false };
  }

  // ---- 1. store what the lists report ----
  const streamIds = [...new Set(reported.map((b) => b.live_stream_id))];
  const channels =
    streamIds.length === 0
      ? []
      : await db
          .selectFrom('channels')
          .select(['user_id', 'saas_live_stream_id'])
          .where('saas_live_stream_id', 'in', streamIds)
          .execute();
  const ownerOf = new Map(channels.map((c) => [c.saas_live_stream_id, c.user_id]));
  for (const b of reported) {
    // Broadcasts of a live stream that is not one of our channels are ignored (BD8).
    const owner = ownerOf.get(b.live_stream_id);
    if (!owner) continue;
    result.listed += 1;
    try {
      await storeReported(deps, owner, b);
    } catch (err) {
      if (!(err instanceof SaasError)) throw err;
      result.ok = false;
      log.warn({ ...err.toLog() }, 'poll: reading a SaaS broadcast failed; stored state kept');
    }
  }

  // ---- 2. stored open broadcasts that the lists did not report ----
  const reportedIds = new Set(reported.map((b) => b.id));
  const open: StoredOpen[] = await db
    .selectFrom('broadcasts')
    .select(['saas_broadcast_id', 'channel_user_id'])
    .where('state', '!=', 'ended')
    .execute();
  for (const stored of open) {
    if (reportedIds.has(stored.saas_broadcast_id)) continue;
    result.reconciled += 1;
    try {
      await reconcileMissing(deps, stored);
    } catch (err) {
      if (!(err instanceof SaasError)) throw err;
      result.ok = false;
      log.warn({ ...err.toLog() }, 'poll: reading a SaaS broadcast failed; stored state kept');
    }
  }
  return result;
}

const toDate = (iso: string | null, fallback: Date): Date => (iso ? new Date(iso) : fallback);

/** Stores one broadcast the SaaS reported open. A SaaS failure inside rolls the transaction back. */
async function storeReported(
  deps: PollDeps,
  userId: string,
  reported: SaasBroadcast,
): Promise<void> {
  const { db, saas, clock } = deps;
  await db.transaction().execute(async (trx) => {
    const channel = await lockChannel(trx, userId);
    if (!channel) return; // the account was deleted meanwhile
    const existing = await trx
      .selectFrom('broadcasts')
      .select(['state'])
      .where('saas_broadcast_id', '=', reported.id)
      .executeTakeFirst();
    let b = reported;
    // The list may predate an action of ours (BD9): when the stored state and the list disagree
    // in a way an action explains, ask again and store what the SaaS answers now.
    //  - the row was ended locally while the list says open;
    //  - the row is not stored yet but the channel is disabled or its owner suspended: the
    //    disable/suspend ended nothing here because the row did not exist.
    let recheck = existing?.state === 'ended';
    if (!existing) {
      const owner = await readUser(trx, userId);
      recheck = effectivelyDisabled(channel, owner);
    }
    if (recheck) {
      let fresh: SaasBroadcast | null;
      try {
        fresh = await saas.getBroadcast(reported.id);
      } catch (err) {
        // Gone: nothing to insert, and a locally ended row stays as it is.
        if (!(err instanceof SaasError && err.status === 404)) throw err;
        fresh = null;
      }
      if (!fresh) return;
      // Ended on both sides: the stored row (and its local `ended_at`, BD9) is kept.
      if (existing && fresh.status === 'ended') return;
      b = fresh;
    }
    const now = new Date(clock());
    const startedAt = toDate(b.started_at ?? b.created_at, now);
    const endedAt = b.status === 'ended' ? toDate(b.ended_at, now) : null;
    if (!existing) {
      await trx
        .insertInto('broadcasts')
        .values({
          saas_broadcast_id: b.id,
          channel_user_id: userId,
          state: b.status,
          renditions: b.renditions,
          started_at: startedAt,
          ended_at: endedAt,
        })
        .execute();
      // First time we see this broadcast: when it runs with the renditions now stored for the
      // channel, the streamer's encoder uses the new Server URL (design §4.2).
      if (b.renditions === channel.quality_mode && channel.server_url_changed) {
        await trx
          .updateTable('channels')
          .set({ server_url_changed: false })
          .where('user_id', '=', userId)
          .execute();
      }
      return;
    }
    await trx
      .updateTable('broadcasts')
      .set({ state: b.status, renditions: b.renditions, started_at: startedAt, ended_at: endedAt })
      .where('saas_broadcast_id', '=', b.id)
      .execute();
  });
}

/** A stored open broadcast that no list reported: read it; 404 means it is gone, so ended now. */
async function reconcileMissing(deps: PollDeps, stored: StoredOpen): Promise<void> {
  const { db, saas, clock } = deps;
  await db.transaction().execute(async (trx) => {
    const channel = await lockChannel(trx, stored.channel_user_id);
    if (!channel) return;
    // Read again under the lock: an action (BD9) may have ended it since the poll began.
    const row = await trx
      .selectFrom('broadcasts')
      .select(['state'])
      .where('saas_broadcast_id', '=', stored.saas_broadcast_id)
      .executeTakeFirst();
    if (!row || row.state === 'ended') return;

    let fetched: SaasBroadcast | null;
    try {
      fetched = await saas.getBroadcast(stored.saas_broadcast_id);
    } catch (err) {
      if (!(err instanceof SaasError && err.status === 404)) throw err;
      fetched = null;
    }
    const now = new Date(clock());
    if (!fetched) {
      await trx
        .updateTable('broadcasts')
        .set({ state: 'ended', ended_at: now })
        .where('saas_broadcast_id', '=', stored.saas_broadcast_id)
        .execute();
      return;
    }
    await trx
      .updateTable('broadcasts')
      .set({
        state: fetched.status,
        renditions: fetched.renditions,
        started_at: toDate(fetched.started_at ?? fetched.created_at, now),
        ended_at: fetched.status === 'ended' ? toDate(fetched.ended_at, now) : null,
      })
      .where('saas_broadcast_id', '=', stored.saas_broadcast_id)
      .execute();
  });
}

/** Runs `pollOnce` every `intervalMs` without overlapping itself (BD8). */
export function startPollLoop(deps: PollDeps, intervalMs: number): Loop {
  return startLoop('poller', () => pollOnce(deps), intervalMs, deps.log);
}
