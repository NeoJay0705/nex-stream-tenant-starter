import type { Ctx, Handlers, Result } from '../context.js';
import type { Db } from '../db/index.js';
import { notFound } from '../problem.js';
import {
  callSaas,
  effectivelyDisabled,
  endOpenBroadcasts,
  lockChannel,
  readUser,
} from './saas-actions.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ok = (body: unknown): Result => ({ status: 200, body });

export async function adminUserView(db: Db, userId: string) {
  const row = await db
    .selectFrom('users')
    .leftJoin('channels', 'channels.user_id', 'users.id')
    .select([
      'users.id',
      'users.email',
      'users.email_verified',
      'users.handle',
      'users.display_name',
      'users.role',
      'users.suspended',
      'channels.disabled as channel_disabled',
    ])
    .where('users.id', '=', userId)
    .executeTakeFirst();
  if (!row) throw notFound('User');
  return row;
}

interface Change {
  suspended?: boolean;
  disabled?: boolean;
}

/**
 * Sets a flag, then brings the SaaS in line (BD9): `enable` when neither flag is set, else
 * `disable`, called on every change (both are idempotent). Everything is one transaction holding
 * the channel row lock, so a SaaS failure leaves flags, sessions and broadcasts unchanged.
 * A channel still `preparing` has no SaaS stream: the flags only (BD10 reads them).
 */
async function applyChange(ctx: Ctx, userId: string, change: Change): Promise<Result> {
  await ctx.app.db.transaction().execute(async (trx) => {
    // Lock order: channel, then user (the creation job and the delete route lock the channel first).
    const channel = await lockChannel(trx, userId);
    if (change.disabled !== undefined) {
      if (!channel) throw notFound('Channel');
      await trx
        .updateTable('channels')
        .set({ disabled: change.disabled })
        .where('user_id', '=', userId)
        .execute();
    }
    if (change.suspended !== undefined) {
      await trx
        .updateTable('users')
        .set({ suspended: change.suspended })
        .where('id', '=', userId)
        .execute();
      if (change.suspended)
        await trx.deleteFrom('sessions').where('user_id', '=', userId).execute();
    }
    const user = await readUser(trx, userId);
    if (!channel) return;
    const disabled = change.disabled ?? channel.disabled;
    const effective = effectivelyDisabled({ ...channel, disabled }, user);
    const streamId = channel.saas_live_stream_id;
    if (streamId !== null) {
      await callSaas(ctx, effective ? 'disable' : 'enable', () =>
        effective ? ctx.app.saas.disable(streamId) : ctx.app.saas.enable(streamId),
      );
    }
    if (effective) await endOpenBroadcasts(trx, userId, new Date(ctx.app.clock()));
  });
  return ok(await adminUserView(ctx.app.db, userId));
}

export const adminHandlers = {
  async suspendUser(ctx) {
    const id = ctx.params.id ?? '';
    if (!UUID_RE.test(id)) throw notFound('User');
    return applyChange(ctx, id, { suspended: true });
  },

  async unsuspendUser(ctx) {
    const id = ctx.params.id ?? '';
    if (!UUID_RE.test(id)) throw notFound('User');
    return applyChange(ctx, id, { suspended: false });
  },

  async disableChannel(ctx) {
    return applyChange(ctx, await ownerOfHandle(ctx), { disabled: true });
  },

  async enableChannel(ctx) {
    return applyChange(ctx, await ownerOfHandle(ctx), { disabled: false });
  },
} satisfies Handlers;

/** The user id of the channel with this handle (handles are stored lowercased). */
async function ownerOfHandle(ctx: Ctx): Promise<string> {
  const handle = (ctx.params.handle ?? '').toLowerCase();
  // Postgres text cannot hold a NUL; such a handle cannot exist.
  if (handle.includes('\u0000')) throw notFound('Channel');
  const row = await ctx.app.db
    .selectFrom('channels')
    .innerJoin('users', 'users.id', 'channels.user_id')
    .select('users.id')
    .where('users.handle', '=', handle)
    .executeTakeFirst();
  if (!row) throw notFound('Channel');
  return row.id;
}
