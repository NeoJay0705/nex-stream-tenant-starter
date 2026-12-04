import type { Selectable } from 'kysely';
import type { Ctx } from '../context.js';
import type { Db } from '../db/index.js';
import type { ChannelsTable, UserRow } from '../db/schema.js';
import { ApiError, notFound } from '../problem.js';
import { SaasError } from '../saas/index.js';

/**
 * Shared by the SaaS-backed routes (BD9): the SaaS call runs inside the database transaction that
 * holds the channel row lock, and a failure rolls everything back.
 */

export const saasUnavailable = () =>
  new ApiError(503, 'saas_unavailable', 'The streaming service is unavailable. Try again later.');

export const channelPreparing = () =>
  new ApiError(409, 'channel_preparing', 'The channel is still being prepared.');

/** Runs a SaaS call; any failure becomes 503 `saas_unavailable` plus a log line (no secrets). */
export async function callSaas<T>(ctx: Ctx, operation: string, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (err) {
    if (err instanceof SaasError) {
      ctx.app.log.warn({ operation, ...err.toLog() }, 'SaaS call failed');
      throw saasUnavailable();
    }
    throw err;
  }
}

export type ChannelRow = Selectable<ChannelsTable>;

/** Locks the channel row of `userId` (`FOR UPDATE`) and returns it; null when there is none. */
export async function lockChannel(trx: Db, userId: string): Promise<ChannelRow | null> {
  const row = await trx
    .selectFrom('channels')
    .selectAll()
    .where('user_id', '=', userId)
    .forUpdate()
    .executeTakeFirst();
  return row ?? null;
}

export async function lockOwnChannel(trx: Db, userId: string): Promise<ChannelRow> {
  const row = await lockChannel(trx, userId);
  if (!row) throw notFound('Channel');
  return row;
}

/** Reads the user row fresh (after the channel lock, so the flags are current). */
export async function readUser(trx: Db, userId: string): Promise<UserRow> {
  const user = await trx
    .selectFrom('users')
    .selectAll()
    .where('id', '=', userId)
    .executeTakeFirst();
  if (!user) throw notFound('User');
  return user;
}

export const effectivelyDisabled = (channel: ChannelRow, user: Pick<UserRow, 'suspended'>) =>
  channel.disabled || user.suspended;

/** Marks every open stored broadcast of the channel `ended` at `now` (BD9). */
export async function endOpenBroadcasts(trx: Db, userId: string, now: Date): Promise<void> {
  await trx
    .updateTable('broadcasts')
    .set({ state: 'ended', ended_at: now })
    .where('channel_user_id', '=', userId)
    .where('state', '!=', 'ended')
    .execute();
}

/** `DELETE` of a live stream; a 404 means it is already gone, which is what we want (BD9). */
export async function deleteSaasStream(ctx: Ctx, streamId: string): Promise<void> {
  await callSaas(ctx, 'deleteLiveStream', async () => {
    try {
      await ctx.app.saas.deleteLiveStream(streamId);
    } catch (err) {
      if (!(err instanceof SaasError && err.status === 404)) throw err;
      ctx.app.log.info(
        { operation: 'deleteLiveStream', saasStatus: 404 },
        'SaaS stream already gone',
      );
    }
  });
}
