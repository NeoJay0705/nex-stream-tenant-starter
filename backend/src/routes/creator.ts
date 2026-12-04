import type { Ctx, Handlers, Result } from '../context.js';
import type { Db } from '../db/index.js';
import type { UserRow } from '../db/schema.js';
import { ApiError, notFound, unauthenticated } from '../problem.js';
import {
  callSaas,
  channelPreparing,
  effectivelyDisabled,
  endOpenBroadcasts,
  lockOwnChannel,
  readUser,
} from './saas-actions.js';

const RECENT_BROADCASTS = 10;

const ok = (body: unknown): Result => ({ status: 200, body });

function requireUser(ctx: Ctx): UserRow {
  if (!ctx.user) throw unauthenticated();
  return ctx.user;
}

/**
 * The creator view of a channel (design §4.2): `disabled` when effectively disabled, else
 * `preparing` while there is no SaaS stream, else from the stored open broadcast.
 */
export async function creatorChannelView(db: Db, userId: string) {
  const channel = await db
    .selectFrom('channels')
    .selectAll()
    .where('user_id', '=', userId)
    .executeTakeFirst();
  if (!channel) throw notFound('Channel');
  const user = await readUser(db, userId);
  const recent = await db
    .selectFrom('broadcasts')
    .selectAll()
    .where('channel_user_id', '=', userId)
    .orderBy('started_at', 'desc')
    .orderBy('saas_broadcast_id', 'desc')
    .limit(RECENT_BROADCASTS)
    .execute();
  const open =
    (await db
      .selectFrom('broadcasts')
      .selectAll()
      .where('channel_user_id', '=', userId)
      .where('state', '!=', 'ended')
      .orderBy('started_at', 'desc')
      .limit(1)
      .executeTakeFirst()) ?? null;

  let status: 'disabled' | 'preparing' | 'live' | 'reconnecting' | 'offline';
  // As the mock: `preparing` is checked before `disabled`.
  if (channel.saas_live_stream_id === null) status = 'preparing';
  else if (effectivelyDisabled(channel, user)) status = 'disabled';
  else if (open?.state === 'live') status = 'live';
  else if (open?.state === 'interrupted') status = 'reconnecting';
  else status = 'offline';

  return {
    status,
    title: channel.title,
    cover_url: channel.cover_id ? `/media/covers/${channel.cover_id}` : null,
    quality_mode: channel.quality_mode,
    save_replays: channel.save_replays,
    server_url: channel.saas_live_stream_id === null ? null : channel.ingest_url,
    server_url_changed: channel.server_url_changed,
    // The mock has no open broadcast on a disabled channel: only while live or reconnecting.
    current_broadcast_started_at:
      open && (status === 'live' || status === 'reconnecting')
        ? open.started_at.toISOString()
        : null,
    recent_broadcasts: recent.map((b) => ({
      started_at: b.started_at.toISOString(),
      ended_at: b.ended_at ? b.ended_at.toISOString() : null,
      state: b.state,
      replay: null,
    })),
  };
}

export const creatorHandlers = {
  async getMyChannel(ctx) {
    return ok(await creatorChannelView(ctx.app.db, requireUser(ctx).id));
  },

  async updateMyChannel(ctx) {
    const user = requireUser(ctx);
    const {
      title,
      quality_mode: quality,
      save_replays: saveReplays,
    } = ctx.body as {
      title?: string | null;
      quality_mode?: 'source_only' | 'abr';
      save_replays?: boolean;
    };
    await ctx.app.db.transaction().execute(async (trx) => {
      const channel = await lockOwnChannel(trx, user.id);
      const changes: {
        title?: string | null;
        save_replays?: boolean;
        quality_mode?: 'source_only' | 'abr';
        ingest_url?: string;
        server_url_changed?: boolean;
      } = {};
      if (saveReplays !== undefined) changes.save_replays = saveReplays;
      if (title !== undefined) changes.title = title === null || title.trim() === '' ? null : title;
      if (quality !== undefined && quality !== channel.quality_mode) {
        changes.quality_mode = quality;
        const streamId = channel.saas_live_stream_id;
        // While preparing there is no stream and no Server URL: the mode is stored and applied at
        // creation, and there is nothing to re-enter in the encoder (as the mock).
        if (streamId !== null) {
          const stream = await callSaas(ctx, 'setRenditions', () =>
            ctx.app.saas.setRenditions(streamId, quality),
          );
          changes.ingest_url = stream.ingest_url;
          changes.server_url_changed = true;
        }
      }
      if (Object.keys(changes).length > 0) {
        await trx.updateTable('channels').set(changes).where('user_id', '=', user.id).execute();
      }
    });
    return ok(await creatorChannelView(ctx.app.db, user.id));
  },

  async getStreamKey(ctx) {
    const user = requireUser(ctx);
    const streamKey = await ctx.app.db.transaction().execute(async (trx) => {
      const channel = await lockOwnChannel(trx, user.id);
      const streamId = channel.saas_live_stream_id;
      if (streamId === null) throw channelPreparing();
      const stream = await callSaas(ctx, 'getLiveStream', () =>
        ctx.app.saas.getLiveStream(streamId),
      );
      return stream.stream_key;
    });
    return ok({ stream_key: streamKey });
  },

  async resetStreamKey(ctx) {
    const user = requireUser(ctx);
    const streamKey = await ctx.app.db.transaction().execute(async (trx) => {
      const channel = await lockOwnChannel(trx, user.id);
      const streamId = channel.saas_live_stream_id;
      if (streamId === null) throw channelPreparing();
      const stream = await callSaas(ctx, 'resetStreamKey', () =>
        ctx.app.saas.resetStreamKey(streamId),
      );
      return stream.stream_key;
    });
    return ok({ stream_key: streamKey });
  },

  async endBroadcast(ctx) {
    const user = requireUser(ctx);
    await ctx.app.db.transaction().execute(async (trx) => {
      const channel = await lockOwnChannel(trx, user.id);
      const owner = await readUser(trx, user.id);
      const open = await trx
        .selectFrom('broadcasts')
        .select('saas_broadcast_id')
        .where('channel_user_id', '=', user.id)
        .where('state', '!=', 'ended')
        .limit(1)
        .executeTakeFirst();
      const streamId = channel.saas_live_stream_id;
      // `interrupted` (shown as reconnecting) is still open: the streamer may end it.
      if (streamId === null || effectivelyDisabled(channel, owner) || !open) {
        throw new ApiError(409, 'not_live', 'The channel is not live.');
      }
      await callSaas(ctx, 'terminate', () => ctx.app.saas.terminate(streamId));
      await endOpenBroadcasts(trx, user.id, new Date(ctx.app.clock()));
    });
    return ok(await creatorChannelView(ctx.app.db, user.id));
  },
} satisfies Handlers;
