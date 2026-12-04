import type { ExpressionBuilder } from 'kysely';
import { sql } from 'kysely';
import type { Ctx, Handlers, Result } from '../context.js';
import type { Db } from '../db/index.js';
import type { Database } from '../db/schema.js';
import { notFound, validationFailed } from '../problem.js';
import type { ViewerTracker } from '../viewers.js';

const LIST_LIMIT = 50;
const SEARCH_MIN = 2;
const SEARCH_MAX = 50;

const ok = (body: unknown): Result => ({ status: 200, body });

/** A public channel as stored: owner, flags and the open broadcast state (null when none). */
interface PublicRow {
  user_id: string;
  handle: string;
  display_name: string;
  title: string | null;
  cover_id: string | null;
  playback_url: string | null;
  disabled: boolean;
  suspended: boolean;
  open_state: 'live' | 'interrupted' | 'ended' | null;
}

type PublicStatus = 'offline' | 'live' | 'reconnecting' | 'disabled';

const isOnAir = (status: PublicStatus) => status === 'live' || status === 'reconnecting';

/** Code-unit order, as the mock; handles are `[a-z0-9_]`, so it is also the byte order. */
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function hasOpenBroadcast(eb: ExpressionBuilder<Database, 'channels' | 'users'>) {
  return eb.exists(
    eb
      .selectFrom('broadcasts')
      .select('broadcasts.saas_broadcast_id')
      .whereRef('broadcasts.channel_user_id', '=', 'channels.user_id')
      .where('broadcasts.state', '!=', 'ended'),
  );
}

/**
 * Channels the public can see: the owner is verified and the SaaS stream exists (not `preparing`).
 * Disabled channels are included; callers decide what to do with them.
 */
function publicChannels(db: Db) {
  return db
    .selectFrom('channels')
    .innerJoin('users', 'users.id', 'channels.user_id')
    .where('channels.saas_live_stream_id', 'is not', null)
    .select((eb) => [
      'channels.user_id',
      'users.handle',
      'users.display_name',
      'channels.title',
      'channels.cover_id',
      'channels.playback_url',
      'channels.disabled',
      'users.suspended',
      eb
        .selectFrom('broadcasts')
        .select('broadcasts.state')
        .whereRef('broadcasts.channel_user_id', '=', 'channels.user_id')
        .where('broadcasts.state', '!=', 'ended')
        .orderBy('broadcasts.started_at', 'desc')
        .limit(1)
        .as('open_state'),
    ]);
}

const asRow = (r: Omit<PublicRow, 'handle'> & { handle: string | null }): PublicRow => ({
  ...r,
  handle: r.handle ?? '',
});

function statusOf(row: PublicRow): PublicStatus {
  if (row.disabled || row.suspended) return 'disabled';
  if (row.open_state === 'live') return 'live';
  if (row.open_state === 'interrupted') return 'reconnecting';
  return 'offline';
}

/** The `PublicChannel` of the contract. `playback_url` and viewers only while on air (BD14). */
export function publicView(row: PublicRow, viewers: ViewerTracker) {
  const status = statusOf(row);
  const onAir = isOnAir(status);
  return {
    handle: row.handle,
    display_name: row.display_name,
    title: row.title,
    cover_url: row.cover_id ? `/media/covers/${row.cover_id}` : null,
    status,
    viewer_count: onAir ? viewers.count(row.user_id) : 0,
    playback_url: onAir ? row.playback_url : null,
    // Replays and rewind need the SaaS parts without an API (BD5).
    rewind: false,
  };
}

type View = ReturnType<typeof publicView>;

/** `live` and `reconnecting` first by viewers (desc) then handle; the rest by handle. */
function byListOrder(a: View, b: View): number {
  const aLive = isOnAir(a.status);
  const bLive = isOnAir(b.status);
  if (aLive !== bLive) return aLive ? -1 : 1;
  if (aLive) return b.viewer_count - a.viewer_count || cmp(a.handle, b.handle);
  return cmp(a.handle, b.handle);
}

/**
 * Joins the two search queries. A channel that went on air between them is in both: it is kept
 * once, as the first (on-air) row.
 */
export function mergeSearchRows<T extends { user_id: string }>(onAir: T[], rest: T[]): T[] {
  const seen = new Set<string>();
  return [...onAir, ...rest].filter((r) => {
    if (seen.has(r.user_id)) return false;
    seen.add(r.user_id);
    return true;
  });
}

/** Escapes `%`, `_` and `\` so `q` is matched literally by `ILIKE` (handles contain `_`). */
export function escapeLike(q: string): string {
  return q.replace(/[\\%_]/g, '\\$&');
}

async function findByHandle(db: Db, handle: string): Promise<PublicRow> {
  const lower = handle.toLowerCase();
  // Postgres text cannot hold a NUL; such a handle cannot exist.
  if (lower.includes('\u0000')) throw notFound('Channel');
  const row = await publicChannels(db).where('users.handle', '=', lower).executeTakeFirst();
  if (!row) throw notFound('Channel');
  return asRow(row);
}

export const publicHandlers = {
  async listLiveChannels(ctx) {
    const rows = await publicChannels(ctx.app.db)
      .where('channels.disabled', '=', false)
      .where('users.suspended', '=', false)
      .where(hasOpenBroadcast)
      .execute();
    const data = rows
      .map((r) => publicView(asRow(r), ctx.app.viewers))
      .sort(byListOrder)
      .slice(0, LIST_LIMIT);
    return ok({ data, next_cursor: null });
  },

  async getChannel(ctx) {
    const row = await findByHandle(ctx.app.db, ctx.params.handle ?? '');
    return ok(publicView(row, ctx.app.viewers));
  },

  async searchChannels(ctx) {
    const q = String(ctx.query.q).trim();
    const length = [...q].length;
    if (length < SEARCH_MIN || length > SEARCH_MAX) {
      throw validationFailed([
        {
          field: 'q',
          message: `must have ${SEARCH_MIN} to ${SEARCH_MAX} characters after trimming`,
        },
      ]);
    }
    // Stored text has no NUL, so nothing can match (and Postgres would refuse the parameter).
    if (q.includes('\u0000')) return ok({ data: [], next_cursor: null });

    const pattern = `%${escapeLike(q)}%`;
    const base = () =>
      publicChannels(ctx.app.db)
        .where('channels.disabled', '=', false)
        .where('users.suspended', '=', false)
        .where((eb) =>
          eb.or([
            eb('users.handle', 'ilike', pattern),
            eb('users.display_name', 'ilike', pattern),
            eb('channels.title', 'ilike', pattern),
          ]),
        );
    // On-air channels are ordered by viewers, which live in memory: take them all. The others
    // are ordered by handle and only the first 50 can matter.
    const onAir = await base().where(hasOpenBroadcast).execute();
    const rest = await base()
      .where((eb) => eb.not(hasOpenBroadcast(eb)))
      .orderBy(sql`users.handle collate "C"`)
      .limit(LIST_LIMIT)
      .execute();
    const data = mergeSearchRows(onAir, rest)
      .map((r) => publicView(asRow(r), ctx.app.viewers))
      .sort(byListOrder)
      .slice(0, LIST_LIMIT);
    return ok({ data, next_cursor: null });
  },

  async sendHeartbeat(ctx: Ctx) {
    // As the mock: 404 for unknown and preparing channels; a disabled one still answers 204.
    const row = await findByHandle(ctx.app.db, ctx.params.handle ?? '');
    ctx.app.viewers.record(row.user_id, String(ctx.body.viewer_id).toLowerCase());
    return { status: 204 };
  },
} satisfies Handlers;
