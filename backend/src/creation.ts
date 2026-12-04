import type { FastifyBaseLogger } from 'fastify';
import type { Config } from './config.js';
import type { Db } from './db/index.js';
import { startLoop, type Loop } from './loop.js';
import { SaasError, type SaasClient } from './saas/index.js';

/** What the creation job needs (a subset of `Deps`, plus a logger). */
export interface CreationDeps {
  config: Pick<Config, 'saasReconnectWindowSecs'>;
  db: Db;
  saas: SaasClient;
  clock: () => number;
  log: Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;
}

/**
 * Inserts the channel of a verified user in the `preparing` state (no SaaS stream yet, due at once);
 * the job below creates the stream. Does nothing when the channel exists.
 */
export async function insertPreparingChannel(
  db: Db,
  userId: string,
  now: Date,
  extra: { title?: string | null; save_replays?: boolean } = {},
): Promise<void> {
  await db
    .insertInto('channels')
    .values({
      user_id: userId,
      title: extra.title ?? null,
      save_replays: extra.save_replays ?? false,
      cover_id: null,
      saas_live_stream_id: null,
      ingest_url: null,
      playback_url: null,
      next_attempt_at: now,
    })
    .onConflict((oc) => oc.column('user_id').doNothing())
    .execute();
}

export const CREATION_INTERVAL_MS = 1000;
/** Channels handled per run: a failing SaaS is not hit more than this often per tick. */
const BATCH = 10;
const BACKOFF_BASE_MS = 2000;
const BACKOFF_MAX_MS = 60_000;

/** Delay before the next attempt after `attempts` failures: 2 s doubling, at most 60 s (BD10). */
export function creationBackoffMs(attempts: number): number {
  const exponent = Math.min(Math.max(attempts - 1, 0), 10);
  return Math.min(BACKOFF_BASE_MS * 2 ** exponent, BACKOFF_MAX_MS);
}

/**
 * One pass of the creation job (BD10). Each due `preparing` channel is claimed in its own
 * transaction (`FOR UPDATE SKIP LOCKED`), the live stream is created inside it and stored, then it
 * commits. A channel whose user is suspended or whose own `disabled` flag is set is not claimed.
 * On failure the attempt count and the next attempt time are stored. Returns how many live
 * streams were created.
 */
export async function runCreationOnce(deps: CreationDeps): Promise<number> {
  let created = 0;
  for (let i = 0; i < BATCH; i++) {
    const outcome = await createOne(deps);
    if (outcome === 'none') break;
    if (outcome === 'created') created += 1;
  }
  return created;
}

async function createOne(deps: CreationDeps): Promise<'none' | 'created' | 'failed' | 'skipped'> {
  const { db, saas, clock, log, config } = deps;
  return db.transaction().execute(async (trx) => {
    const now = new Date(clock());
    const channel = await trx
      .selectFrom('channels')
      .innerJoin('users', 'users.id', 'channels.user_id')
      .select(['channels.user_id', 'channels.quality_mode', 'channels.create_attempts'])
      .where('channels.saas_live_stream_id', 'is', null)
      .where('channels.next_attempt_at', '<=', now)
      .where('channels.disabled', '=', false)
      .where('users.suspended', '=', false)
      .orderBy('channels.next_attempt_at')
      .limit(1)
      .forUpdate(['channels'])
      .skipLocked()
      .executeTakeFirst();
    if (!channel) return 'none';
    // The join above read `users` from the statement snapshot; a suspension that committed after it
    // would be missed, so the flag is read again now that the channel row is locked.
    const owner = await trx
      .selectFrom('users')
      .select('suspended')
      .where('id', '=', channel.user_id)
      .executeTakeFirst();
    if (!owner || owner.suspended) return 'skipped';

    let stream;
    try {
      stream = await saas.createLiveStream({
        renditions: channel.quality_mode,
        reconnect_window_secs: config.saasReconnectWindowSecs,
      });
    } catch (err) {
      // Only SaaS failures are retried; anything else (a database error) aborts the transaction.
      if (!(err instanceof SaasError)) throw err;
      const attempts = channel.create_attempts + 1;
      const delay = creationBackoffMs(attempts);
      await trx
        .updateTable('channels')
        .set({ create_attempts: attempts, next_attempt_at: new Date(now.getTime() + delay) })
        .where('user_id', '=', channel.user_id)
        .execute();
      log.warn(
        { userId: channel.user_id, attempts, retryInMs: delay, ...err.toLog() },
        'live stream creation failed',
      );
      return 'failed';
    }
    await trx
      .updateTable('channels')
      .set({
        saas_live_stream_id: stream.id,
        ingest_url: stream.ingest_url,
        playback_url: stream.playback_url,
        server_url_changed: false,
      })
      .where('user_id', '=', channel.user_id)
      .execute();
    log.info({ userId: channel.user_id, liveStreamId: stream.id }, 'live stream created');
    return 'created';
  });
}

export type CreationLoop = Loop;

/** Runs `runCreationOnce` every second, never overlapping itself; unexpected errors are logged. */
export function startCreationLoop(
  deps: CreationDeps,
  intervalMs = CREATION_INTERVAL_MS,
): CreationLoop {
  return startLoop('creation job', () => runCreationOnce(deps), intervalMs, deps.log);
}
