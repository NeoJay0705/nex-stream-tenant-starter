import { cookieHeader } from '../auth.js';
import type { Ctx, Handlers, Result } from '../context.js';
import { uniqueViolation } from '../db/index.js';
import type { UserRow } from '../db/schema.js';
import { deliverMail, issueEmailToken } from '../mail-service.js';
import { hashPassword, verifyPassword } from '../passwords.js';
import { ApiError, unauthenticated, validationFailed } from '../problem.js';
import { newId, randomToken, sha256Hex } from '../tokens.js';
import { deleteSaasStream, lockChannel } from './saas-actions.js';

const HANDLE_RE = /^[a-z0-9_]{3,20}$/;
/** Handles that cannot be registered: `/channels/live` is the live list (design U1). */
const RESERVED_HANDLES = new Set(['live']);
const ADMIN_USERS_LIMIT = 50;

const ok = (body: unknown): Result => ({ status: 200, body });
const noContent: Result = { status: 204 };
const tokenInvalid = () =>
  new ApiError(400, 'token_invalid', 'The link is invalid or has expired.');

function requireUser(ctx: Ctx): UserRow {
  if (!ctx.user) throw unauthenticated();
  return ctx.user;
}

export function meView(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    email_verified: user.email_verified,
    handle: user.handle,
    display_name: user.display_name,
    locale: user.locale,
    role: user.role,
  };
}

async function createSession(ctx: Ctx, userId: string): Promise<string> {
  const token = randomToken();
  await ctx.app.db
    .insertInto('sessions')
    .values({
      token_sha256: sha256Hex(token),
      user_id: userId,
      created_at: new Date(ctx.app.clock()),
    })
    .execute();
  return token;
}

export const accountHandlers = {
  // ---- Auth ----
  async signup(ctx) {
    const { db, config, clock } = ctx.app;
    const handle = String(ctx.body.handle).toLowerCase();
    if (!HANDLE_RE.test(handle)) {
      throw validationFailed([{ field: 'handle', message: 'must match ^[a-z0-9_]{3,20}$' }]);
    }
    const email = String(ctx.body.email).trim().toLowerCase();
    const passwordHash = await hashPassword(String(ctx.body.password), config.scryptN);
    const user = {
      id: newId(),
      email,
      password_hash: passwordHash,
      handle,
      display_name: String(ctx.body.display_name),
      locale: String(ctx.body.locale),
      role: 'user' as const,
      created_at: new Date(clock()),
    };
    const handleTaken = () => new ApiError(409, 'handle_taken', 'This handle is already used.');
    const emailTaken = () => new ApiError(409, 'email_taken', 'This email is already used.');
    let token: string;
    try {
      token = await db.transaction().execute(async (trx) => {
        if (RESERVED_HANDLES.has(handle)) throw handleTaken();
        const byHandle = await trx
          .selectFrom('users')
          .select('id')
          .where('handle', '=', handle)
          .executeTakeFirst();
        if (byHandle) throw handleTaken();
        const byEmail = await trx
          .selectFrom('users')
          .select('id')
          .where('email', '=', email)
          .executeTakeFirst();
        if (byEmail) throw emailTaken();
        await trx.insertInto('users').values(user).execute();
        return issueEmailToken(trx, ctx.app, user.id, 'verify');
      });
    } catch (err) {
      // Two sign-ups racing past the checks above meet at the unique constraints.
      const constraint = uniqueViolation(err);
      if (constraint !== null) throw constraint.includes('handle') ? handleTaken() : emailTaken();
      throw err;
    }
    await deliverMail(ctx.app, user, 'verify', token);
    return { status: 201 };
  },

  async verifyEmail(ctx) {
    const { db, clock } = ctx.app;
    const now = new Date(clock());
    await db.transaction().execute(async (trx) => {
      // One UPDATE both checks and consumes the token, so a link works once even when raced.
      const used = await trx
        .updateTable('email_tokens')
        .set({ used_at: now })
        .where('token_sha256', '=', sha256Hex(String(ctx.body.token)))
        .where('kind', '=', 'verify')
        .where('used_at', 'is', null)
        .where('expires_at', '>', now)
        .returning('user_id')
        .executeTakeFirst();
      if (!used) throw tokenInvalid();
      const verified = await trx
        .updateTable('users')
        .set({ email_verified: true })
        .where('id', '=', used.user_id)
        .where('email_verified', '=', false)
        .returning(['id', 'role', 'handle'])
        .executeTakeFirst();
      // Operators have no handle and no channel. The SaaS live stream is created by the job (T4a).
      if (verified && verified.role === 'user' && verified.handle) {
        await trx
          .insertInto('channels')
          .values({
            user_id: verified.id,
            title: null,
            cover_id: null,
            saas_live_stream_id: null,
            ingest_url: null,
            playback_url: null,
            next_attempt_at: now,
          })
          .onConflict((oc) => oc.column('user_id').doNothing())
          .execute();
      }
    });
    return noContent;
  },

  async resendVerification(ctx) {
    const user = requireUser(ctx);
    if (!user.email_verified) {
      const token = await issueEmailToken(ctx.app.db, ctx.app, user.id, 'verify');
      await deliverMail(ctx.app, user, 'verify', token);
    }
    return noContent;
  },

  async login(ctx) {
    const { db, config } = ctx.app;
    const email = String(ctx.body.email).trim().toLowerCase();
    const password = String(ctx.body.password);
    const user = await db
      .selectFrom('users')
      .selectAll()
      .where('email', '=', email)
      .executeTakeFirst();
    // Unknown emails still pay for one hash check, so the answer time does not tell them apart.
    const valid = user
      ? await verifyPassword(password, user.password_hash)
      : (await verifyPassword(password, await ctx.app.dummyHash()), false);
    if (!user || !valid) {
      throw new ApiError(401, 'invalid_credentials', 'Wrong email or password.');
    }
    if (user.suspended) throw new ApiError(403, 'suspended', 'This account is suspended.');
    const token = await createSession(ctx, user.id);
    if (ctx.body.session_transport === 'token') return ok({ token });
    return {
      status: 200,
      body: { token: null },
      headers: { 'set-cookie': cookieHeader(token, config.cookieSecure) },
    };
  },

  async logout(ctx) {
    requireUser(ctx);
    if (ctx.sessionHash) {
      await ctx.app.db.deleteFrom('sessions').where('token_sha256', '=', ctx.sessionHash).execute();
    }
    return {
      status: 204,
      headers: { 'set-cookie': cookieHeader('', ctx.app.config.cookieSecure, 0) },
    };
  },

  async requestPasswordReset(ctx) {
    const { db } = ctx.app;
    const user = await db
      .selectFrom('users')
      .selectAll()
      .where('email', '=', String(ctx.body.email).trim().toLowerCase())
      .executeTakeFirst();
    if (user) {
      const token = await issueEmailToken(db, ctx.app, user.id, 'reset');
      // Detached: the answer time must not tell registered emails from unknown ones.
      ctx.app.background(() => deliverMail(ctx.app, user, 'reset', token), 'reset email');
    }
    return { status: 202 };
  },

  async confirmPasswordReset(ctx) {
    const { db, clock, config } = ctx.app;
    const tokenHash = sha256Hex(String(ctx.body.token));
    const live = () =>
      db
        .selectFrom('email_tokens')
        .select('user_id')
        .where('token_sha256', '=', tokenHash)
        .where('kind', '=', 'reset')
        .where('used_at', 'is', null)
        .where('expires_at', '>', new Date(clock()))
        .executeTakeFirst();
    // Cheap check first, so an invalid link does not cost a password hash.
    if (!(await live())) throw tokenInvalid();
    const passwordHash = await hashPassword(String(ctx.body.password), config.scryptN);
    await db.transaction().execute(async (trx) => {
      const now = new Date(clock());
      const used = await trx
        .updateTable('email_tokens')
        .set({ used_at: now })
        .where('token_sha256', '=', tokenHash)
        .where('kind', '=', 'reset')
        .where('used_at', 'is', null)
        .where('expires_at', '>', now)
        .returning('user_id')
        .executeTakeFirst();
      if (!used) throw tokenInvalid();
      await trx
        .updateTable('users')
        .set({ password_hash: passwordHash })
        .where('id', '=', used.user_id)
        .execute();
      await trx.deleteFrom('sessions').where('user_id', '=', used.user_id).execute();
    });
    return noContent;
  },

  // ---- Me ----
  getMe: (ctx) => ok(meView(requireUser(ctx))),

  async updateMe(ctx) {
    const user = requireUser(ctx);
    const changes: { display_name?: string; locale?: string } = {};
    if (typeof ctx.body.display_name === 'string') changes.display_name = ctx.body.display_name;
    if (typeof ctx.body.locale === 'string') changes.locale = ctx.body.locale;
    if (Object.keys(changes).length === 0) return ok(meView(user));
    const updated = await ctx.app.db
      .updateTable('users')
      .set(changes)
      .where('id', '=', user.id)
      .returningAll()
      .executeTakeFirstOrThrow();
    return ok(meView(updated));
  },

  async changePassword(ctx) {
    const user = requireUser(ctx);
    if (!(await verifyPassword(String(ctx.body.current_password), user.password_hash))) {
      throw new ApiError(400, 'invalid_password', 'The current password is wrong.');
    }
    const passwordHash = await hashPassword(String(ctx.body.new_password), ctx.app.config.scryptN);
    await ctx.app.db.transaction().execute(async (trx) => {
      await trx
        .updateTable('users')
        .set({ password_hash: passwordHash })
        .where('id', '=', user.id)
        .execute();
      // The other sessions end; the one that changed the password stays.
      let revoke = trx.deleteFrom('sessions').where('user_id', '=', user.id);
      if (ctx.sessionHash) revoke = revoke.where('token_sha256', '!=', ctx.sessionHash);
      await revoke.execute();
    });
    return noContent;
  },

  async deleteAccount(ctx) {
    const user = requireUser(ctx);
    if (!(await verifyPassword(String(ctx.body.password), user.password_hash))) {
      throw new ApiError(400, 'invalid_password', 'The password is wrong.');
    }
    await ctx.app.db.transaction().execute(async (trx) => {
      // The row lock serialises with the creation job: it skips a locked channel, and after this
      // transaction there is no channel left to create a stream for.
      const channel = await lockChannel(trx, user.id);
      const streamId = channel?.saas_live_stream_id ?? null;
      if (streamId !== null) await deleteSaasStream(ctx, streamId);
      // Cascades to sessions, email tokens, the channel, broadcasts and covers.
      await trx.deleteFrom('users').where('id', '=', user.id).execute();
    });
    return noContent;
  },

  // ---- Operator ----
  async searchUsers(ctx) {
    const q = String(ctx.query.q).trim().toLowerCase();
    const rows = await ctx.app.db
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
      .where((eb) => eb.or([eb('users.email', '=', q), eb('users.handle', '=', q)]))
      .orderBy('users.created_at')
      .orderBy('users.id')
      .limit(ADMIN_USERS_LIMIT)
      .execute();
    return ok({ data: rows, next_cursor: null });
  },

  // ---- Features ----
  // Replays, rewind and chat need SaaS parts without an API yet (K1, BD5).
  getFeatures: () => ok({ replays_and_chat: false }),
} satisfies Handlers;
