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
    if (domain.userByHandle(handle)) {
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

  sendHeartbeat({ domain, params, body }) {
    const ch = domain.publicChannel(params.handle ?? '');
    domain.recordHeartbeat(ch, String(body.viewer_id).toLowerCase());
    return noContent;
  },

  // ---- Creator ----
  getMyChannel: (ctx) => ok(ctx.domain.creatorView(requireChannel(ctx))),

  updateMyChannel(ctx) {
    const ch = requireChannel(ctx);
    const { title, quality_mode: quality } = ctx.body as {
      title?: string | null;
      quality_mode?: QualityMode;
    };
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
