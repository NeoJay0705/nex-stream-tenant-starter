import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOperator } from '../src/operators.js';
import { sha256Hex } from '../src/tokens.js';
import {
  cookieOf,
  createTestDb,
  makeServer,
  PASSWORD,
  type TestDb,
  type TestServer,
} from './helpers.js';

const V1 = '/v1';

let testDb: TestDb;
let s: TestServer;
beforeAll(async () => {
  testDb = await createTestDb();
  s = await makeServer(testDb);
});
afterAll(async () => {
  await s.app.close();
  await testDb.drop();
});

const signupBody = (handle: string, email: string) => ({
  email,
  password: PASSWORD,
  handle,
  display_name: 'N',
  locale: 'en',
});

describe('email tokens', () => {
  it('verification links expire after 24 h and are single use', async () => {
    const early = await s.signup('early_bird');
    const late = await s.signup('late_bird');
    s.advance(24 * 3600 - 60);
    const ok = await s.call('POST', `${V1}/auth/verify-email`, { body: { token: early } });
    expect(ok.status).toBe(204);
    const reuse = await s.call('POST', `${V1}/auth/verify-email`, { body: { token: early } });
    expect(reuse.status).toBe(400);
    expect(reuse.body.code).toBe('token_invalid');
    s.advance(61);
    const expired = await s.call('POST', `${V1}/auth/verify-email`, { body: { token: late } });
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe('token_invalid');
    const unknown = await s.call('POST', `${V1}/auth/verify-email`, { body: { token: 'nope' } });
    expect(unknown.body.code).toBe('token_invalid');
    // A reset token is not a verification token.
    await s.call('POST', `${V1}/auth/password-reset/request`, {
      body: { email: 'late_bird@example.com' },
    });
    const wrongKind = await s.call('POST', `${V1}/auth/verify-email`, {
      body: { token: s.linkToken('late_bird@example.com', 'reset') },
    });
    expect(wrongKind.body.code).toBe('token_invalid');
  });

  it('only the SHA-256 of the tokens is stored; verification creates a preparing channel', async () => {
    const token = await s.signup('hashed');
    const stored = await testDb.db.selectFrom('email_tokens').select('token_sha256').execute();
    expect(stored.map((r) => r.token_sha256)).toContain(sha256Hex(token));
    expect(stored.map((r) => r.token_sha256)).not.toContain(token);
    await s.call('POST', `${V1}/auth/verify-email`, { body: { token } });
    const user = await testDb.db
      .selectFrom('users')
      .select(['id', 'email_verified'])
      .where('handle', '=', 'hashed')
      .executeTakeFirstOrThrow();
    expect(user.email_verified).toBe(true);
    const channel = await testDb.db
      .selectFrom('channels')
      .selectAll()
      .where('user_id', '=', user.id)
      .executeTakeFirstOrThrow();
    expect(channel).toMatchObject({
      saas_live_stream_id: null,
      ingest_url: null,
      disabled: false,
      create_attempts: 0,
    });
    expect(channel.next_attempt_at.getTime()).toBe(s.now());
  });

  it('reset links expire after 1 h, are single use, and revoke all sessions', async () => {
    const { email, token: session } = await s.newUser('resetter');
    const other = await s.login(email);

    await s.call('POST', `${V1}/auth/password-reset/request`, { body: { email } });
    const first = s.linkToken(email, 'reset');
    s.advance(3600 + 1);
    const expired = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: first, password: PASSWORD },
    });
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe('token_invalid');

    await s.call('POST', `${V1}/auth/password-reset/request`, { body: { email } });
    const second = s.linkToken(email, 'reset');
    expect(second).not.toBe(first);
    s.advance(3599);
    const short = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: second, password: 'short' },
    });
    expect(short.status).toBe(400);
    expect(short.body.code).toBe('validation_failed');
    const done = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: second, password: 'An0ther-secret-pw' },
    });
    expect(done.status).toBe(204);
    const reuse = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: second, password: PASSWORD },
    });
    expect(reuse.body.code).toBe('token_invalid');

    expect((await s.call('GET', `${V1}/me`, { token: session })).status).toBe(401);
    expect((await s.call('GET', `${V1}/me`, { token: other })).status).toBe(401);
    expect((await s.login(email, 'An0ther-secret-pw')).length).toBeGreaterThan(10);
    const old = await s.call('POST', `${V1}/auth/login`, {
      body: { email, password: PASSWORD, session_transport: 'token' },
    });
    expect(old.status).toBe(401);
  });

  it('password reset request answers 202 for unknown emails, without mail', async () => {
    const before = s.mailer.sent.length;
    const res = await s.call('POST', `${V1}/auth/password-reset/request`, {
      body: { email: 'nobody@example.com' },
    });
    expect(res.status).toBe(202);
    expect(s.mailer.sent.length).toBe(before);
  });

  it('resend: unverified accounts get a new mail, verified accounts 204 without mail', async () => {
    await s.signup('resend_me');
    const token = await s.login('resend_me@example.com');
    const count = s.mailer.sent.length;
    expect((await s.call('POST', `${V1}/auth/resend-verification`, { token })).status).toBe(204);
    expect(s.mailer.sent.length).toBe(count + 1);
    expect((await s.call('POST', `${V1}/auth/resend-verification`)).status).toBe(401);
    await s.call('POST', `${V1}/auth/verify-email`, {
      body: { token: s.linkToken('resend_me@example.com', 'verify') },
    });
    expect((await s.call('POST', `${V1}/auth/resend-verification`, { token })).status).toBe(204);
    expect(s.mailer.sent.length).toBe(count + 1);
  });
});

describe('handles and sign-up', () => {
  it('handle is unique and case-insensitive (409), stored lowercase, format is 400', async () => {
    const first = await s.call('POST', `${V1}/auth/signup`, {
      body: signupBody('Mixed_Case1', 'one@example.com'),
    });
    expect(first.status).toBe(201);
    for (const h of ['mixed_case1', 'MIXED_CASE1']) {
      const dup = await s.call('POST', `${V1}/auth/signup`, {
        body: signupBody(h, 'two@example.com'),
      });
      expect(dup.status, h).toBe(409);
      expect(dup.body.code).toBe('handle_taken');
    }
    const token = await s.login('one@example.com');
    const me = await s.call('GET', `${V1}/me`, { token });
    expect(me.body).toMatchObject({ handle: 'mixed_case1', email_verified: false, role: 'user' });

    for (const h of ['ab', 'has-dash', 'a'.repeat(21), 'sp ace', 'ünï']) {
      const bad = await s.call('POST', `${V1}/auth/signup`, {
        body: signupBody(h, 'three@example.com'),
      });
      expect(bad.status, h).toBe(400);
      expect(bad.body.code).toBe('validation_failed');
      expect(bad.body.errors.map((e: { field: string }) => e.field)).toContain('handle');
    }
  });

  it('the handle live is reserved: 409 handle_taken, in any case', async () => {
    for (const h of ['live', 'LIVE']) {
      const res = await s.call('POST', `${V1}/auth/signup`, {
        body: signupBody(h, 'live@example.com'),
      });
      expect(res.status, h).toBe(409);
      expect(res.body.code).toBe('handle_taken');
    }
  });

  it('a taken email is 409 email_taken, whatever its case', async () => {
    await s.call('POST', `${V1}/auth/signup`, {
      body: signupBody('first_one', 'taken@example.com'),
    });
    for (const email of ['taken@example.com', 'TAKEN@Example.com']) {
      const res = await s.call('POST', `${V1}/auth/signup`, {
        body: signupBody('fresh_one', email),
      });
      expect(res.status, email).toBe(409);
      expect(res.body.code).toBe('email_taken');
    }
    const row = await testDb.db
      .selectFrom('users')
      .select('email')
      .where('handle', '=', 'first_one')
      .executeTakeFirstOrThrow();
    expect(row.email).toBe('taken@example.com');
  });

  it('two racing sign-ups with the same handle: one 201, one 409', async () => {
    const [a, b] = await Promise.all([
      s.call('POST', `${V1}/auth/signup`, { body: signupBody('racer', 'race1@example.com') }),
      s.call('POST', `${V1}/auth/signup`, { body: signupBody('racer', 'race2@example.com') }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
  });

  it('passwords are stored as scrypt hashes with their parameters', async () => {
    await s.signup('pw_store');
    const user = await testDb.db
      .selectFrom('users')
      .select('password_hash')
      .where('handle', '=', 'pw_store')
      .executeTakeFirstOrThrow();
    expect(user.password_hash).toMatch(/^scrypt\$16384\$8\$1\$[\w-]+\$[\w-]+$/);
    expect(user.password_hash).not.toContain(PASSWORD);
  });

  it('login works before verification and rejects wrong credentials', async () => {
    await s.signup('unverified');
    expect((await s.login('unverified@example.com')).length).toBeGreaterThan(10);
    expect((await s.login('UNVERIFIED@Example.com')).length).toBeGreaterThan(10);
    const wrong = await s.call('POST', `${V1}/auth/login`, {
      body: {
        email: 'unverified@example.com',
        password: 'wrong-password',
        session_transport: 'token',
      },
    });
    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBe('invalid_credentials');
    const unknown = await s.call('POST', `${V1}/auth/login`, {
      body: { email: 'nobody@example.com', password: 'wrong-password', session_transport: 'token' },
    });
    expect(unknown.status).toBe(401);
    expect(unknown.body.code).toBe('invalid_credentials');
  });

  it('a suspended account cannot log in (403) and its sessions stop working', async () => {
    const { email, token } = await s.newUser('suspendee');
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(200);
    await testDb.db
      .updateTable('users')
      .set({ suspended: true })
      .where('email', '=', email)
      .execute();
    const login = await s.call('POST', `${V1}/auth/login`, {
      body: { email, password: PASSWORD, session_transport: 'token' },
    });
    expect(login.status).toBe(403);
    expect(login.body.code).toBe('suspended');
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(401);
    // A wrong password stays 401: suspension is not revealed without the password.
    const wrong = await s.call('POST', `${V1}/auth/login`, {
      body: { email, password: 'wrong-password', session_transport: 'token' },
    });
    expect(wrong.status).toBe(401);
  });
});

describe('sessions', () => {
  it('cookie is HttpOnly + SameSite=Lax + Path=/, Secure only with COOKIE_SECURE', async () => {
    await s.newUser('cookie_user');
    const creds = {
      email: 'cookie_user@example.com',
      password: PASSWORD,
      session_transport: 'cookie',
    };
    const a = await s.call('POST', `${V1}/auth/login`, { body: creds });
    const cookieA = String(a.headers['set-cookie']);
    expect(cookieA).toMatch(/^sid=[A-Za-z0-9_-]{43};/);
    expect(cookieA).toContain('Path=/');
    expect(cookieA).toContain('HttpOnly');
    expect(cookieA).toContain('SameSite=Lax');
    expect(cookieA).not.toContain('Secure');
    expect((await s.call('GET', `${V1}/me`, { cookie: cookieOf(a) })).status).toBe(200);

    const secure = await makeServer(testDb, { cookieSecure: true });
    const b = await secure.call('POST', `${V1}/auth/login`, { body: creds });
    expect(String(b.headers['set-cookie'])).toContain('Secure');
    const out = await secure.call('POST', `${V1}/auth/logout`, { cookie: cookieOf(b) });
    expect(out.status).toBe(204);
    expect(String(out.headers['set-cookie'])).toMatch(/Max-Age=0.*Secure/);
    await secure.app.close();
  });

  it('only the SHA-256 of a session token is stored', async () => {
    const { token } = await s.newUser('hash_session');
    const hashes = (await testDb.db.selectFrom('sessions').select('token_sha256').execute()).map(
      (r) => r.token_sha256,
    );
    expect(hashes).toContain(sha256Hex(token));
    expect(hashes).not.toContain(token);
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('token transport: bearer works, no cookie is set, logout revokes server-side', async () => {
    await s.newUser('bearer_user');
    const res = await s.call('POST', `${V1}/auth/login`, {
      body: { email: 'bearer_user@example.com', password: PASSWORD, session_transport: 'token' },
    });
    expect(res.headers['set-cookie']).toBeUndefined();
    const token = res.body.token as string;
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(200);
    expect((await s.call('GET', `${V1}/me`)).status).toBe(401);
    expect((await s.call('GET', `${V1}/me`, { token: 'bogus' })).body.code).toBe('unauthenticated');
    expect((await s.call('POST', `${V1}/auth/logout`, { token })).status).toBe(204);
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(401);
    expect((await s.call('POST', `${V1}/auth/logout`)).status).toBe(401);
  });

  it('sessions do not expire with time', async () => {
    const { token } = await s.newUser('long_lived');
    s.advance(365 * 24 * 3600);
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(200);
  });

  it('changing the password revokes the other sessions, not the current one', async () => {
    const { email, token: a } = await s.newUser('changer');
    const b = await s.login(email);
    const wrong = await s.call('POST', `${V1}/me/password`, {
      token: a,
      body: { current_password: 'not-it-at-all', new_password: PASSWORD },
    });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('invalid_password');
    const short = await s.call('POST', `${V1}/me/password`, {
      token: a,
      body: { current_password: PASSWORD, new_password: 'short' },
    });
    expect(short.body.code).toBe('validation_failed');
    const ok = await s.call('POST', `${V1}/me/password`, {
      token: a,
      body: { current_password: PASSWORD, new_password: 'N3w-secret-pw' },
    });
    expect(ok.status).toBe(204);
    expect((await s.call('GET', `${V1}/me`, { token: a })).status).toBe(200);
    expect((await s.call('GET', `${V1}/me`, { token: b })).status).toBe(401);
    await s.login(email, 'N3w-secret-pw');
  });

  it('PATCH /me updates display name and locale only', async () => {
    const { token } = await s.newUser('patcher');
    const res = await s.call('PATCH', `${V1}/me`, {
      token,
      body: { display_name: 'Renamed', locale: 'zh-TW' },
    });
    expect(res.body).toMatchObject({ display_name: 'Renamed', locale: 'zh-TW', handle: 'patcher' });
    const partial = await s.call('PATCH', `${V1}/me`, { token, body: { display_name: 'Again' } });
    expect(partial.body).toMatchObject({ display_name: 'Again', locale: 'zh-TW' });
    expect((await s.call('PATCH', `${V1}/me`, { token, body: {} })).status).toBe(400);
    expect((await s.call('PATCH', `${V1}/me`, { token, body: { role: 'operator' } })).status).toBe(
      400,
    );
    expect((await s.call('PATCH', `${V1}/me`, { body: { display_name: 'x' } })).status).toBe(401);
  });
});

describe('operator rules', () => {
  it('a NUL in the user search is an empty list (N10)', async () => {
    const op = await s.newOperator();
    const search = await s.call('GET', `${V1}/admin/users?q=a%00b`, { token: op });
    expect(search.status).toBe(200);
    expect(search.body).toEqual({ data: [], next_cursor: null });
  });

  it('a NUL in the handle of disable/enable is a 404 (N10)', async () => {
    const op = await s.newOperator('nul_ops');
    for (const action of ['disable', 'enable']) {
      const res = await s.call('POST', `${V1}/admin/channels/a%00b/${action}`, { token: op });
      expect(res.status, action).toBe(404);
      expect(res.body).toMatchObject({ status: 404, code: 'not_found' });
    }
  });

  it('/admin/users is 403 for a normal user and 401 without a session', async () => {
    const { token } = await s.newUser('plain_user');
    const url = `${V1}/admin/users?q=plain_user`;
    const res = await s.call('GET', url, { token });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('forbidden');
    expect((await s.call('GET', url)).status).toBe(401);
  });

  it('finds users by exact handle (any case) or exact email; operators have no channel', async () => {
    await createOperator(
      testDb.db,
      { email: 'Boss@Example.com', displayName: 'Boss', password: PASSWORD },
      { scryptN: s.config.scryptN },
    );
    const op = await s.login('boss@example.com');
    const me = await s.call('GET', `${V1}/me`, { token: op });
    expect(me.body).toMatchObject({ role: 'operator', handle: null, email_verified: true });

    await s.newUser('findable_1');
    await s.newUser('findable_2');
    const byHandle = await s.call('GET', `${V1}/admin/users?q=FINDABLE_1`, { token: op });
    expect(byHandle.body.data).toHaveLength(1);
    expect(byHandle.body.data[0]).toMatchObject({
      handle: 'findable_1',
      suspended: false,
      channel_disabled: false,
      role: 'user',
    });
    const byEmail = await s.call('GET', `${V1}/admin/users?q=findable_2@example.com`, {
      token: op,
    });
    expect(byEmail.body.data).toHaveLength(1);
    expect((await s.call('GET', `${V1}/admin/users?q=findable`, { token: op })).body.data).toEqual(
      [],
    );
    expect(
      (await s.call('GET', `${V1}/admin/users?q=findable_%25`, { token: op })).body.data,
    ).toEqual([]);

    const operator = await s.call('GET', `${V1}/admin/users?q=boss@example.com`, { token: op });
    expect(operator.body.data[0]).toMatchObject({
      handle: null,
      channel_disabled: null,
      role: 'operator',
    });

    // Unverified users have no channel yet: channel_disabled is null.
    await s.signup('no_channel_yet');
    const noChannel = await s.call('GET', `${V1}/admin/users?q=no_channel_yet`, { token: op });
    expect(noChannel.body.data[0]).toMatchObject({ email_verified: false, channel_disabled: null });
  });
});
