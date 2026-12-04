import type { FastifyRequest } from 'fastify';
import type { Channel, Domain, QualityMode, User } from './domain.js';
import { ApiError, notFound, validationFailed } from './problem.js';
import { hashPassword, verifyPassword } from './passwords.js';
import { newId, newStreamKey } from './tokens.js';

export interface Ctx {
  domain: Domain;
  req: FastifyRequest;
  /** Parsed JSON body (already validated against the contract). */
  body: Record<string, unknown>;
  params: Record<string, string>;
  query: Record<string, unknown>;
  user: User | null;
  /** The session token presented (cookie or bearer). */
  token: string | null;
  /** The caller's channel, set for `/me/channel*` operations. */
  channel: Channel | null;
  /** Whether the cookie should be `Secure`. */
  cookieSecure: boolean;
}

export interface Result {
  status: number;
  body?: unknown;
  headers?: Record<string, string>;
}

export type Handler = (ctx: Ctx) => Result | Promise<Result>;

const MAX_COVER_BYTES = 5 * 1024 * 1024;
const HANDLE_RE = /^[a-z0-9_]{3,20}$/;
/** Handles that cannot be registered: `/channels/live` is the live list (design U1). */
const RESERVED_HANDLES = new Set(['live']);
const PAGE_SIZE = 20;
const SEARCH_MIN = 2;
const SEARCH_MAX = 50;

/**
 * Keyset page over `items`, newest first. The cursor is the opaque `(time, id)` of the last item of
 * the previous page, so deletions between requests do not shift pages.
 */
function pageOf<T>(
  items: T[],
  key: (item: T) => [number, string],
  cursor: unknown,
): { page: T[]; next: string | null } {
  const order = (a: [number, string], b: [number, string]) =>
    b[0] - a[0] || (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0);
  const sorted = [...items].sort((a, b) => order(key(a), key(b)));
  let rest = sorted;
  if (typeof cursor === 'string') {
    const m = /^(\d+):(.+)$/.exec(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (!m) throw validationFailed([{ field: 'cursor', message: 'is not a valid cursor' }]);
    const at: [number, string] = [Number(m[1]), m[2] as string];
    rest = sorted.filter((item) => order(key(item), at) > 0);
  }
  const page = rest.slice(0, PAGE_SIZE);
  const last = page.at(-1);
  if (rest.length <= PAGE_SIZE || !last) return { page, next: null };
  const [t, id] = key(last);
  return { page, next: Buffer.from(`${t}:${id}`, 'utf8').toString('base64url') };
}

const ok = (body: unknown): Result => ({ status: 200, body });
const noContent: Result = { status: 204 };

function requireUser(ctx: Ctx): User {
  if (!ctx.user) throw new ApiError(401, 'unauthenticated', 'A valid session is required.');
  return ctx.user;
}

function requireChannel(ctx: Ctx): Channel {
  if (!ctx.channel) throw notFound('Channel');
  return ctx.channel;
}

export function cookieHeader(token: string, secure: boolean, maxAge?: number): string {
  const parts = [`sid=${token}`, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
  if (maxAge !== undefined) parts.push(`Max-Age=${maxAge}`);
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

/** Returns the image MIME type when the magic bytes match JPEG, PNG or WebP. */
export function sniffImage(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (
    buf.length >= 8 &&
    buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

const BAD_COVER = (message: string) => validationFailed([{ field: 'file', message }]);

export const handlers = {
  // ---- Auth ----
  async signup({ domain, body }) {
    const handle = String(body.handle).toLowerCase();
    if (!HANDLE_RE.test(handle)) {
      throw validationFailed([{ field: 'handle', message: 'must match ^[a-z0-9_]{3,20}$' }]);
    }
    if (RESERVED_HANDLES.has(handle) || domain.userByHandle(handle)) {
      throw new ApiError(409, 'handle_taken', 'This handle is already used.');
    }
    const email = String(body.email).trim().toLowerCase();
    if (domain.userByEmail(email)) {
      throw new ApiError(409, 'email_taken', 'This email is already used.');
    }
    const user: User = {
      id: newId(),
      email,
      passwordHash: await hashPassword(String(body.password)),
      emailVerified: false,
      handle,
      displayName: String(body.display_name),
      locale: String(body.locale),
      role: 'user',
      suspended: false,
    };
    domain.users.set(user.id, user);
    domain.sendMail(user, 'verify');
    return { status: 201 };
  },

  verifyEmail({ domain, body }) {
    const user = domain.consumeToken(String(body.token), 'verify');
    if (!user) throw new ApiError(400, 'token_invalid', 'The link is invalid or has expired.');
    domain.verifyEmail(user);
    return noContent;
  },

  resendVerification(ctx) {
    const user = requireUser(ctx);
    if (!user.emailVerified) ctx.domain.sendMail(user, 'verify');
    return noContent;
  },

  async login({ domain, body, cookieSecure }) {
    const user = domain.userByEmail(String(body.email));
    const valid = user
      ? await verifyPassword(String(body.password), user.passwordHash)
      : (await verifyPassword(String(body.password), 'scrypt$00$00'), false);
    if (!user || !valid) {
      throw new ApiError(401, 'invalid_credentials', 'Wrong email or password.');
    }
    if (user.suspended) throw new ApiError(403, 'suspended', 'This account is suspended.');
    const token = domain.createSession(user);
    if (body.session_transport === 'token') return ok({ token });
    return {
      status: 200,
      body: { token: null },
      headers: { 'set-cookie': cookieHeader(token, cookieSecure) },
    };
  },

  logout(ctx) {
    if (ctx.token) ctx.domain.sessions.delete(ctx.token);
    return { status: 204, headers: { 'set-cookie': cookieHeader('', ctx.cookieSecure, 0) } };
  },

  requestPasswordReset({ domain, body }) {
    const user = domain.userByEmail(String(body.email));
    if (user) domain.sendMail(user, 'reset');
    return { status: 202 };
  },

  async confirmPasswordReset({ domain, body }) {
    const user = domain.consumeToken(String(body.token), 'reset');
    if (!user) throw new ApiError(400, 'token_invalid', 'The link is invalid or has expired.');
    user.passwordHash = await hashPassword(String(body.password));
    domain.revokeSessions(user.id);
    return noContent;
  },

  // ---- Me ----
  getMe: (ctx) => ok(ctx.domain.me(requireUser(ctx))),

  updateMe(ctx) {
    const user = requireUser(ctx);
    if (typeof ctx.body.display_name === 'string') user.displayName = ctx.body.display_name;
    if (typeof ctx.body.locale === 'string') user.locale = ctx.body.locale;
    return ok(ctx.domain.me(user));
  },

  async changePassword(ctx) {
    const user = requireUser(ctx);
    if (!(await verifyPassword(String(ctx.body.current_password), user.passwordHash))) {
      throw new ApiError(400, 'invalid_password', 'The current password is wrong.');
    }
    user.passwordHash = await hashPassword(String(ctx.body.new_password));
    ctx.domain.revokeSessions(user.id, ctx.token ?? undefined);
    return noContent;
  },

  async deleteAccount(ctx) {
    const user = requireUser(ctx);
    if (!(await verifyPassword(String(ctx.body.password), user.passwordHash))) {
      throw new ApiError(400, 'invalid_password', 'The password is wrong.');
    }
    ctx.domain.deleteUser(user);
    return noContent;
  },

  // ---- Channels ----
  listLiveChannels: ({ domain }) => ok({ data: domain.liveChannels(), next_cursor: null }),

  getChannel: ({ domain, params }) =>
    ok(domain.publicView(domain.publicChannel(params.handle ?? ''))),

  searchChannels({ domain, query }) {
    const q = String(query.q).trim();
    const len = [...q].length;
    if (len < SEARCH_MIN || len > SEARCH_MAX) {
      throw validationFailed([
        {
          field: 'q',
          message: `must have ${SEARCH_MIN} to ${SEARCH_MAX} characters after trimming`,
        },
      ]);
    }
    return ok({ data: domain.searchChannels(q), next_cursor: null });
  },

  listChannelReplays({ domain, params, query }) {
    const ch = domain.enabledChannel(params.handle ?? '');
    const ready = domain.replaysOfChannel(ch).filter((r) => r.state === 'ready');
    const { page, next } = pageOf(ready, (r) => [r.startedAt, r.id], query.cursor);
    return ok({ data: page.map((r) => domain.replayView(r)), next_cursor: next });
  },

  getReplay({ domain, params }) {
    const r = domain.replay(params.id ?? '');
    if (!r || r.state !== 'ready') throw notFound('Replay');
    const ch = domain.channels.get(r.handle);
    if (!ch || domain.effectiveDisabled(ch)) throw notFound('Replay');
    return ok(domain.replayView(r));
  },

  createChatToken({ domain, params, user }) {
    const ch = domain.enabledChannel(params.handle ?? '');
    const { token } = domain.issueChatToken(ch, user);
    return ok({ ws_url: '/chat/ws', token });
  },

  sendHeartbeat({ domain, params, body }) {
    const ch = domain.publicChannel(params.handle ?? '');
    domain.recordHeartbeat(ch, String(body.viewer_id).toLowerCase());
    return noContent;
  },

  // ---- Creator ----
  getMyChannel: (ctx) => ok(ctx.domain.creatorView(requireChannel(ctx))),

  updateMyChannel(ctx) {
    const ch = requireChannel(ctx);
    const {
      title,
      quality_mode: quality,
      save_replays: saveReplays,
    } = ctx.body as {
      title?: string | null;
      quality_mode?: QualityMode;
      save_replays?: boolean;
    };
    if (saveReplays !== undefined) ch.saveReplays = saveReplays; // applies at the next broadcast start
    if (title !== undefined) ch.title = title === null || title.trim() === '' ? null : title;
    if (quality !== undefined && quality !== ch.qualityMode) {
      ch.qualityMode = quality;
      // While preparing there is no Server URL yet, so there is nothing to re-enter in the encoder.
      if (!ch.preparing) ch.serverUrlChanged = true;
    }
    return ok(ctx.domain.creatorView(ch));
  },

  async uploadMyChannelCover(ctx) {
    const ch = requireChannel(ctx);
    const { req, domain } = ctx;
    if (!req.isMultipart()) throw BAD_COVER('multipart/form-data with a `file` part is required');
    let part;
    try {
      part = await req.file({ limits: { fileSize: MAX_COVER_BYTES, files: 1 } });
    } catch {
      throw BAD_COVER('the multipart body is malformed');
    }
    if (!part || part.fieldname !== 'file') throw BAD_COVER('is required');
    let data: Buffer;
    try {
      data = await part.toBuffer();
    } catch {
      throw BAD_COVER('must be at most 5 MB');
    }
    const mime = sniffImage(data);
    if (!mime) throw BAD_COVER('must be a JPEG, PNG or WebP image');
    if (ch.coverId) domain.covers.delete(ch.coverId);
    ch.coverId = newId();
    domain.covers.set(ch.coverId, { mime, data });
    return ok(domain.creatorView(ch));
  },

  getStreamKey(ctx) {
    const ch = requireChannel(ctx);
    if (ch.preparing || !ch.streamKey) {
      throw new ApiError(409, 'channel_preparing', 'The channel is still being prepared.');
    }
    return ok({ stream_key: ch.streamKey });
  },

  resetStreamKey(ctx) {
    const ch = requireChannel(ctx);
    if (ch.preparing) {
      throw new ApiError(409, 'channel_preparing', 'The channel is still being prepared.');
    }
    ch.streamKey = newStreamKey();
    return ok({ stream_key: ch.streamKey });
  },

  endBroadcast(ctx) {
    const ch = requireChannel(ctx);
    // `reconnecting` is an interrupted broadcast that is still open: the streamer may end it.
    if (ch.preparing || ctx.domain.effectiveDisabled(ch) || ch.liveState === 'offline') {
      throw new ApiError(409, 'not_live', 'The channel is not live.');
    }
    ctx.domain.endCurrentBroadcast(ch);
    return ok(ctx.domain.creatorView(ch));
  },

  listMyReplays(ctx) {
    const ch = requireChannel(ctx);
    const { page, next } = pageOf(
      ctx.domain.replaysOfChannel(ch),
      (r) => [r.startedAt, r.id],
      ctx.query.cursor,
    );
    return ok({ data: page.map((r) => ctx.domain.replayView(r)), next_cursor: next });
  },

  deleteMyReplay(ctx) {
    const ch = requireChannel(ctx);
    const r = ctx.domain.replay(ctx.params.id ?? '');
    if (!r || r.channelId !== ch.id) throw notFound('Replay');
    ctx.domain.deleteReplay(r);
    return noContent;
  },

  listChatBans(ctx) {
    const ch = requireChannel(ctx);
    const { domain } = ctx;
    const bans = [...domain.bansOf(ch).values()].filter((b) => domain.users.has(b.userId));
    const { page, next } = pageOf(bans, (b) => [b.bannedAt, b.userId], ctx.query.cursor);
    return ok({
      data: page.map((b) => ({
        user_id: b.userId,
        display_name: (domain.users.get(b.userId) as User).displayName,
        banned_at: new Date(b.bannedAt).toISOString(),
      })),
      next_cursor: next,
    });
  },

  banChatUser(ctx) {
    const ch = requireChannel(ctx);
    const target = ctx.domain.users.get(ctx.params.user_id ?? '');
    if (target && target.id === ch.userId) {
      throw validationFailed([{ field: 'user_id', message: 'you cannot ban yourself' }]);
    }
    if (!target) throw notFound('User');
    const bans = ctx.domain.bansOf(ch);
    if (!bans.has(target.id)) bans.set(target.id, { userId: target.id, bannedAt: ctx.domain.now });
    return noContent;
  },

  unbanChatUser(ctx) {
    const ch = requireChannel(ctx);
    const target = ctx.domain.users.get(ctx.params.user_id ?? '');
    if (!target) throw notFound('User');
    ctx.domain.bansOf(ch).delete(target.id);
    return noContent;
  },

  deleteChatMessage(ctx) {
    const ch = requireChannel(ctx);
    if (!ctx.domain.deleteMessage(ch, ctx.params.id ?? '')) throw notFound('Message');
    return noContent;
  },

  // ---- Operator ----
  searchUsers({ domain, query }) {
    const q = String(query.q).trim().toLowerCase();
    const data = [...domain.users.values()]
      .filter((u) => u.email === q || u.handle === q)
      .slice(0, 50)
      .map((u) => domain.adminUser(u));
    return ok({ data, next_cursor: null });
  },

  suspendUser({ domain, params }) {
    const user = domain.users.get(params.id ?? '');
    if (!user) throw notFound('User');
    domain.setSuspended(user, true);
    return ok(domain.adminUser(user));
  },

  unsuspendUser({ domain, params }) {
    const user = domain.users.get(params.id ?? '');
    if (!user) throw notFound('User');
    domain.setSuspended(user, false);
    return ok(domain.adminUser(user));
  },

  disableChannel({ domain, params }) {
    const ch = domain.channels.get((params.handle ?? '').toLowerCase());
    if (!ch) throw notFound('Channel');
    domain.setChannelDisabled(ch, true);
    return ok(domain.adminUser(domain.ownerOf(ch)));
  },

  enableChannel({ domain, params }) {
    const ch = domain.channels.get((params.handle ?? '').toLowerCase());
    if (!ch) throw notFound('Channel');
    domain.setChannelDisabled(ch, false);
    return ok(domain.adminUser(domain.ownerOf(ch)));
  },
} satisfies Record<string, Handler>;

export type Handlers = Record<string, Handler>;
