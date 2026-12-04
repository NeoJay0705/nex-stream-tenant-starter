import { Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createOperator } from '../src/operators.js';
import { alwaysNotFound, pendingOperations } from '../src/routes/index.js';
import {
  createTestDb,
  cookieOf,
  makeServer,
  multipartFile,
  PASSWORD,
  PNG,
  type TestDb,
  type TestServer,
} from './helpers.js';

let testDb: TestDb;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(async () => {
  await testDb.drop();
});

/** Every operation of the contract: none is pending any more. */
const IMPLEMENTED = [
  'signup',
  'verifyEmail',
  'resendVerification',
  'login',
  'logout',
  'requestPasswordReset',
  'confirmPasswordReset',
  'getMe',
  'updateMe',
  'changePassword',
  'searchUsers',
  'getFeatures',
  'deleteAccount',
  'getMyChannel',
  'updateMyChannel',
  'getStreamKey',
  'resetStreamKey',
  'endBroadcast',
  'suspendUser',
  'unsuspendUser',
  'disableChannel',
  'enableChannel',
  'listLiveChannels',
  'getChannel',
  'searchChannels',
  'sendHeartbeat',
  'uploadMyChannelCover',
  ...alwaysNotFound,
].sort();

describe('every implemented operation with response validation', () => {
  let s: TestServer;
  beforeAll(async () => {
    s = await makeServer(testDb);
  });
  afterAll(async () => {
    await s.app.close();
  });

  it('walks through all operations; each response matches the contract', async () => {
    const email = 'walker@example.com';
    const step = (res: { status: number; raw: string }, status: number) => {
      expect(res.status, res.raw).toBe(status);
    };

    step(
      await s.call('POST', '/v1/auth/signup', {
        body: { email, password: PASSWORD, handle: 'Walker', display_name: 'Walker', locale: 'en' },
      }),
      201,
    );
    const verifyToken = s.linkToken(email, 'verify');
    const loginBefore = await s.call('POST', '/v1/auth/login', {
      body: { email, password: PASSWORD, session_transport: 'cookie' },
    });
    step(loginBefore, 200);
    expect(loginBefore.body).toEqual({ token: null });
    const cookie = cookieOf(loginBefore);
    step(await s.call('POST', '/v1/auth/resend-verification', { cookie }), 204);
    step(await s.call('POST', '/v1/auth/verify-email', { body: { token: verifyToken } }), 204);
    step(await s.call('POST', '/v1/auth/resend-verification', { cookie }), 204);

    const me = await s.call('GET', '/v1/me', { cookie });
    step(me, 200);
    expect(me.body).toMatchObject({
      email,
      email_verified: true,
      handle: 'walker',
      display_name: 'Walker',
      locale: 'en',
      role: 'user',
    });
    const patched = await s.call('PATCH', '/v1/me', {
      cookie,
      body: { display_name: 'Walker W', locale: 'zh-TW' },
    });
    step(patched, 200);
    expect(patched.body).toMatchObject({ display_name: 'Walker W', locale: 'zh-TW' });

    step(
      await s.call('POST', '/v1/me/password', {
        cookie,
        body: { current_password: PASSWORD, new_password: 'N3w-secret-pw' },
      }),
      204,
    );
    step(await s.call('POST', '/v1/auth/password-reset/request', { body: { email } }), 202);
    step(
      await s.call('POST', '/v1/auth/password-reset/confirm', {
        body: { token: s.linkToken(email, 'reset'), password: PASSWORD },
      }),
      204,
    );
    const token = await s.login(email);
    step(await s.call('POST', '/v1/auth/logout', { token }), 204);

    // Operator
    await createOperator(
      testDb.db,
      { email: 'op@example.com', displayName: 'Op', password: PASSWORD },
      { scryptN: s.config.scryptN },
    );
    const op = await s.login('op@example.com');
    const foundUsers = await s.call('GET', '/v1/admin/users?q=Walker', { token: op });
    step(foundUsers, 200);
    expect(foundUsers.body.data).toEqual([
      {
        id: expect.any(String),
        email,
        email_verified: true,
        handle: 'walker',
        display_name: 'Walker W',
        role: 'user',
        suspended: false,
        channel_disabled: false,
      },
    ]);
    expect(foundUsers.body.next_cursor).toBeNull();

    // Creator and SaaS-backed operations (T4a), against the fake S1
    expect(await s.runCreation()).toBeGreaterThanOrEqual(1);
    const owner = await s.login(email);
    const mine = await s.call('GET', '/v1/me/channel', { token: owner });
    step(mine, 200);
    expect(mine.body).toMatchObject({ status: 'offline', server_url: expect.any(String) });
    const patchedChannel = await s.call('PATCH', '/v1/me/channel', {
      token: owner,
      body: { title: 'Walking', quality_mode: 'abr', save_replays: true },
    });
    step(patchedChannel, 200);
    expect(patchedChannel.body).toMatchObject({ title: 'Walking', server_url_changed: true });
    const key = await s.call('GET', '/v1/me/channel/stream-key', { token: owner });
    step(key, 200);
    const reset = await s.call('POST', '/v1/me/channel/stream-key/reset', { token: owner });
    step(reset, 200);
    expect(reset.body.stream_key).not.toBe(key.body.stream_key);
    const userId = (await s.call('GET', '/v1/me', { token: owner })).body.id as string;
    const published = await s.fake.publish(reset.body.stream_key);
    await testDb.db
      .insertInto('broadcasts')
      .values({
        saas_broadcast_id: published.body.broadcast_id,
        channel_user_id: userId,
        state: 'live',
        renditions: 'abr',
        started_at: new Date(s.now()),
      })
      .execute();
    const ended = await s.call('POST', '/v1/me/channel/end-broadcast', { token: owner });
    step(ended, 200);
    expect(ended.body.status).toBe('offline');
    step(await s.call('POST', '/v1/me/channel/end-broadcast', { token: owner }), 409);

    // Public routes, cover and viewer count (T4b)
    const cover = await s.call('PUT', '/v1/me/channel/cover', {
      token: owner,
      ...multipartFile(PNG),
    });
    step(cover, 200);
    expect(cover.body.cover_url).toMatch(/^\/media\/covers\//);
    const viewerId = '22222222-2222-4222-8222-222222222222';
    step(
      await s.call('POST', '/v1/channels/Walker/heartbeat', { body: { viewer_id: viewerId } }),
      204,
    );
    step(
      await s.call('POST', '/v1/channels/nobody/heartbeat', { body: { viewer_id: viewerId } }),
      404,
    );
    const publicView = await s.call('GET', '/v1/channels/walker');
    step(publicView, 200);
    expect(publicView.body).toEqual({
      handle: 'walker',
      display_name: 'Walker W',
      title: 'Walking',
      cover_url: cover.body.cover_url,
      status: 'offline',
      viewer_count: 0,
      playback_url: null,
      rewind: false,
    });
    step(await s.call('GET', '/v1/channels/nobody'), 404);
    const live = await s.call('GET', '/v1/channels/live');
    step(live, 200);
    expect(live.body).toEqual({ data: [], next_cursor: null });
    const found = await s.call('GET', '/v1/search/channels?q=walk');
    step(found, 200);
    expect(found.body.data.map((c: { handle: string }) => c.handle)).toEqual(['walker']);
    step(await s.call('GET', '/v1/search/channels?q=w'), 400);
    const operatorUser = (id: string, action: string) =>
      s.call('POST', `/v1/admin/users/${id}/${action}`, { token: op });
    const operatorChannel = (action: string) =>
      s.call('POST', `/v1/admin/channels/walker/${action}`, { token: op });
    const suspended = await operatorUser(userId, 'suspend');
    step(suspended, 200);
    expect(suspended.body).toMatchObject({ suspended: true });
    step(await operatorUser(userId, 'unsuspend'), 200);
    const disabled = await operatorChannel('disable');
    step(disabled, 200);
    expect(disabled.body).toMatchObject({ channel_disabled: true });
    step(await operatorChannel('enable'), 200);
    const owner2 = await s.login(email);
    step(
      await s.call('POST', '/v1/me/delete', { token: owner2, body: { password: PASSWORD } }),
      204,
    );
    step(await s.call('GET', '/v1/me', { token: owner2 }), 401);

    // Features and the operations that always answer 404
    const features = await s.call('GET', '/v1/features');
    step(features, 200);
    expect(features.body).toEqual({ replays_and_chat: false });
    const id = '11111111-1111-4111-8111-111111111111';
    const unavailable: [string, string][] = [
      ['GET', '/v1/channels/walker/replays'],
      ['POST', '/v1/channels/walker/chat-token'],
      ['GET', `/v1/replays/${id}`],
      ['GET', '/v1/me/channel/replays'],
      ['DELETE', `/v1/me/channel/replays/${id}`],
      ['GET', '/v1/me/channel/chat/bans'],
      ['PUT', `/v1/me/channel/chat/bans/${id}`],
      ['DELETE', `/v1/me/channel/chat/bans/${id}`],
      ['DELETE', `/v1/me/channel/chat/messages/${id}`],
    ];
    for (const [method, url] of unavailable) {
      for (const auth of [{}, { cookie }, { token: op }]) {
        const res = await s.call(method, url, auth);
        expect(res.status, `${method} ${url}`).toBe(404);
        expect(res.headers['content-type']).toContain('application/problem+json');
        expect(res.body).toMatchObject({ status: 404, code: 'not_found' });
      }
    }
  });

  it('exercised exactly the implemented operations; the rest is pending', () => {
    expect([...s.exercised].sort()).toEqual(IMPLEMENTED);
    const all = s.contract.operations.map((o) => o.operationId).sort();
    expect(IMPLEMENTED).toEqual(all);
    expect(pendingOperations).toEqual([]);
  });
});

describe('contract enforcement', () => {
  it('turns a response that violates the schema into a 500 problem and logs it', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        lines.push(chunk.toString());
        cb();
      },
    });
    const s = await makeServer(
      testDb,
      {},
      {
        logger: { level: 'error', stream },
        handlerOverrides: {
          // `email_verified` must be a boolean and most required fields are missing.
          getMe: () => ({ status: 200, body: { id: 'x', email_verified: 'yes' } }),
        },
      },
    );
    const { token } = await s.newUser('broken');
    const res = await s.call('GET', '/v1/me', { token });
    expect(res.status).toBe(500);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({ status: 500, code: 'internal_error' });
    expect(lines.join('')).toContain('does not match the API contract');
    expect(s.exercised.has('getMe')).toBe(false);
    await s.app.close();
  });

  it('treats a status that the operation does not declare as a violation', async () => {
    const s = await makeServer(
      testDb,
      {},
      { handlerOverrides: { getMe: () => ({ status: 418, body: { teapot: true } }) } },
    );
    const { token } = await s.newUser('teapot');
    expect((await s.call('GET', '/v1/me', { token })).status).toBe(500);
    await s.app.close();
  });

  it('does not validate responses when CONTRACT_CHECK_RESPONSES is off', async () => {
    const s = await makeServer(
      testDb,
      { contractCheckResponses: false },
      { handlerOverrides: { getFeatures: () => ({ status: 200, body: { nope: 1 } }) } },
    );
    expect((await s.call('GET', '/v1/features')).status).toBe(200);
    await s.app.close();
  });

  it('fails to start when handlers and contract differ', async () => {
    await expect(
      makeServer(testDb, {}, { handlerOverrides: { notInContract: () => ({ status: 204 }) } }),
    ).rejects.toThrow(/differ/);
  });

  it('validates requests: 400 validation_failed with errors[]', async () => {
    const s = await makeServer(testDb);
    const bad = await s.call('POST', '/v1/auth/signup', {
      body: { email: 'not-an-email', password: 'short', handle: 'ab', display_name: '', extra: 1 },
    });
    expect(bad.status).toBe(400);
    expect(bad.headers['content-type']).toContain('application/problem+json');
    expect(bad.body.code).toBe('validation_failed');
    const fields = (bad.body.errors as { field: string }[]).map((e) => e.field);
    expect(fields).toEqual(
      expect.arrayContaining(['email', 'password', 'handle', 'display_name', 'locale', 'extra']),
    );

    const malformed = await s.call('POST', '/v1/auth/login', {
      payload: '{nope',
      headers: { 'content-type': 'application/json' },
    });
    expect(malformed.status).toBe(400);
    expect(malformed.body.code).toBe('validation_failed');
    expect((await s.call('POST', '/v1/auth/login', {})).status).toBe(400);
    const wrongType = await s.call('POST', '/v1/auth/login', {
      payload: 'a=b',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
    });
    expect(wrongType.status).toBe(400);

    await createOperator(
      testDb.db,
      { email: 'op2@example.com', displayName: 'Op', password: PASSWORD },
      { scryptN: s.config.scryptN },
    );
    const op = await s.login('op2@example.com');
    const noQuery = await s.call('GET', '/v1/admin/users', { token: op });
    expect(noQuery.status).toBe(400);
    expect(noQuery.body.errors[0].field).toBe('q');
    await s.app.close();
  });

  it('returns a 404 problem for unknown routes', async () => {
    const s = await makeServer(testDb);
    for (const [method, url] of [
      ['GET', '/v1/does-not-exist'],
      ['DELETE', '/v1/me'],
      ['GET', '/v1/channels/live/more'],
      ['GET', '/media/covers/unknown'],
      ['GET', '/elsewhere'],
    ]) {
      const res = await s.call(method as string, url as string);
      expect(res.status, url).toBe(404);
      expect(res.headers['content-type']).toContain('application/problem+json');
      expect(res.body).toMatchObject({ status: 404, code: 'not_found' });
    }
    await s.app.close();
  });
});
