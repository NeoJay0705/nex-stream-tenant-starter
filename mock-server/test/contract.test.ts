import { readFileSync } from 'node:fs';
import { Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { configFromEnv } from '../src/config.js';
import {
  DEMO_PASSWORD,
  makeServer,
  multipartFile,
  PASSWORD,
  PNG,
  sleep,
  type TestServer,
} from './helpers.js';

function contractOperationIds(): string[] {
  const doc = parse(readFileSync(configFromEnv().openapiPath, 'utf8')) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  const ids: string[] = [];
  for (const item of Object.values(doc.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (['get', 'put', 'post', 'delete', 'patch'].includes(method) && op.operationId) {
        ids.push(op.operationId);
      }
    }
  }
  return ids.sort();
}

describe('A1: every contract operation with response validation', () => {
  let s: TestServer;
  beforeAll(async () => {
    s = await makeServer();
  });
  afterAll(async () => {
    await s.app.close();
  });

  it('walks through all operations; each response matches the contract', async () => {
    const email = 'walker@example.com';
    const step = (res: { status: number; raw: string }, status: number) => {
      expect(res.status, res.raw).toBe(status);
    };

    // Auth and account
    step(
      await s.call('POST', '/v1/auth/signup', {
        body: { email, password: PASSWORD, handle: 'Walker', display_name: 'Walker', locale: 'en' },
      }),
      201,
    );
    const verify = await s.mail(email, 'verify');
    step(await s.call('POST', '/v1/auth/verify-email', { body: { token: verify.token } }), 204);
    const loginRes = await s.call('POST', '/v1/auth/login', {
      body: { email, password: PASSWORD, session_transport: 'cookie' },
    });
    step(loginRes, 200);
    expect(loginRes.body).toEqual({ token: null });
    const cookie = String(loginRes.headers['set-cookie']).split(';')[0] as string;
    step(await s.call('GET', '/v1/me', { cookie }), 200);
    step(
      await s.call('PATCH', '/v1/me', {
        cookie,
        body: { display_name: 'Walker W', locale: 'zh-TW' },
      }),
      200,
    );
    step(await s.call('POST', '/v1/auth/resend-verification', { cookie }), 204);

    // Creator
    await sleep(120);
    const mine = await s.call('GET', '/v1/me/channel', { cookie });
    step(mine, 200);
    expect(mine.body.status).toBe('offline');
    step(
      await s.call('PATCH', '/v1/me/channel', {
        cookie,
        body: { title: 'My show', quality_mode: 'abr', save_replays: true },
      }),
      200,
    );
    step(await s.call('PUT', '/v1/me/channel/cover', { cookie, ...multipartFile(PNG) }), 200);
    step(await s.call('GET', '/v1/me/channel/stream-key', { cookie }), 200);
    step(await s.call('POST', '/v1/me/channel/stream-key/reset', { cookie }), 200);

    // Public channels and broadcast
    step(await s.setState('walker', 'live'), 200);
    step(
      await s.call('POST', '/v1/channels/walker/heartbeat', {
        body: { viewer_id: 'b2f5f3c0-2c4b-4f0e-9d0e-3a0b6a2f1c11' },
      }),
      204,
    );
    const channel = await s.call('GET', '/v1/channels/walker');
    step(channel, 200);
    expect(channel.body).toMatchObject({ status: 'live', viewer_count: 1, title: 'My show' });
    step(await s.call('GET', '/v1/channels/live'), 200);
    const features = await s.call('GET', '/v1/features');
    step(features, 200);
    expect(features.body).toEqual({ replays_and_chat: true });
    expect(channel.body).toMatchObject({
      rewind: true,
      playback_url: '/media/hls/dvr/walker.m3u8',
    });

    // Search and chat token (optional session: guest and user)
    const search = await s.call('GET', '/v1/search/channels?q=%20WALK%20');
    step(search, 200);
    expect(search.body.data.map((c: { handle: string }) => c.handle)).toEqual(['walker']);
    expect(search.body.next_cursor).toBeNull();
    const guest = await s.call('POST', '/v1/channels/walker/chat-token');
    step(guest, 200);
    expect(guest.body.ws_url).toBe('/chat/ws');
    const userToken = await s.call('POST', '/v1/channels/walker/chat-token', { cookie });
    step(userToken, 200);
    expect(s.domain.chatTokens.get(guest.body.token)).toMatchObject({ userId: null });
    expect(s.domain.chatTokens.get(userToken.body.token)).toMatchObject({ role: 'streamer' });

    // Moderation: delete a message, ban, list, unban
    const room = s.domain.channels.get('walker');
    if (!room) throw new Error('walker channel missing');
    const posted = s.domain.postMessage(
      room,
      { userId: room.userId, displayName: 'Walker W', role: 'streamer' },
      'hello',
    );
    step(await s.call('DELETE', `/v1/me/channel/chat/messages/${posted?.id}`, { cookie }), 204);
    const viewerId = s.domain.userByHandle('streamer')?.id ?? '';
    step(await s.call('PUT', `/v1/me/channel/chat/bans/${viewerId}`, { cookie }), 204);
    const bans = await s.call('GET', '/v1/me/channel/chat/bans', { cookie });
    step(bans, 200);
    expect(bans.body.data).toEqual([
      { user_id: viewerId, display_name: 'Demo Streamer', banned_at: expect.any(String) },
    ]);
    step(await s.call('DELETE', `/v1/me/channel/chat/bans/${viewerId}`, { cookie }), 204);

    // End a recorded broadcast of 10 s: a replay is created, processing, then ready
    await s.advance(10);
    step(await s.call('POST', '/v1/me/channel/end-broadcast', { cookie }), 200);
    const mineReplays = await s.call('GET', '/v1/me/channel/replays', { cookie });
    step(mineReplays, 200);
    expect(mineReplays.body.data).toHaveLength(1);
    expect(mineReplays.body.data[0]).toMatchObject({ state: 'processing', playback_url: null });
    const replayId = mineReplays.body.data[0].id as string;
    step(await s.call('GET', `/v1/replays/${replayId}`), 404);
    await s.advance(6);
    const replay = await s.call('GET', `/v1/replays/${replayId}`);
    step(replay, 200);
    expect(replay.body).toMatchObject({ state: 'ready', handle: 'walker', title: 'My show' });
    const pub = await s.call('GET', '/v1/channels/walker/replays');
    step(pub, 200);
    expect(pub.body).toMatchObject({ next_cursor: null });
    expect(pub.body.data).toHaveLength(1);
    step(await s.call('DELETE', `/v1/me/channel/replays/${replayId}`, { cookie }), 204);

    // Password flows and logout
    step(
      await s.call('POST', '/v1/me/password', {
        cookie,
        body: { current_password: PASSWORD, new_password: 'N3w-secret-pw' },
      }),
      204,
    );
    step(await s.call('POST', '/v1/auth/password-reset/request', { body: { email } }), 202);
    const reset = await s.mail(email, 'reset');
    step(
      await s.call('POST', '/v1/auth/password-reset/confirm', {
        body: { token: reset.token, password: PASSWORD },
      }),
      204,
    );
    const token = await s.login(email);
    step(await s.call('POST', '/v1/auth/logout', { token }), 204);

    // Operator
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const found = await s.call('GET', '/v1/admin/users?q=walker', { token: op });
    step(found, 200);
    const userId = (found.body as { data: { id: string }[] }).data[0]?.id ?? '';
    step(await s.call('POST', `/v1/admin/users/${userId}/suspend`, { token: op }), 200);
    step(await s.call('POST', `/v1/admin/users/${userId}/unsuspend`, { token: op }), 200);
    step(await s.call('POST', '/v1/admin/channels/walker/disable', { token: op }), 200);
    step(await s.call('POST', '/v1/admin/channels/walker/enable', { token: op }), 200);

    // Delete account
    const again = await s.login(email);
    step(
      await s.call('POST', '/v1/me/delete', { token: again, body: { password: PASSWORD } }),
      204,
    );
    step(await s.call('GET', '/v1/channels/walker'), 404);
  });

  it('exercised exactly the operationIds of api/openapi.yaml', () => {
    expect([...s.exercised].sort()).toEqual(contractOperationIds());
    expect(contractOperationIds().length).toBeGreaterThanOrEqual(25);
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
    const s = await makeServer({
      logger: { level: 'error', stream },
      handlerOverrides: {
        // `viewer_count` must be an integer and most required fields are missing.
        getChannel: () => ({ status: 200, body: { handle: 'x', viewer_count: 'many' } }),
      },
    });
    const res = await s.call('GET', '/v1/channels/aurora');
    expect(res.status).toBe(500);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({ status: 500, code: 'internal_error' });
    expect(lines.join('')).toContain('does not match the API contract');
    expect(s.exercised.has('getChannel')).toBe(false);
    await s.app.close();
  });

  it('honors OpenAPI nullable, and rejects null where it is not allowed', async () => {
    const s = await makeServer({
      handlerOverrides: {
        getChannel: () => ({
          status: 200,
          body: {
            handle: 'x',
            display_name: 'X',
            title: null, // nullable: allowed
            cover_url: null,
            status: 'offline',
            viewer_count: null, // not nullable: violation
            playback_url: null,
          },
        }),
      },
    });
    expect((await s.call('GET', '/v1/channels/aurora')).status).toBe(500);
    const real = await makeServer();
    const ok = await real.call('GET', '/v1/channels/chef_mia');
    expect(ok.status).toBe(200);
    expect(ok.body.title).toBeNull();
    await s.app.close();
    await real.app.close();
  });

  it('treats a status that the operation does not declare as a violation', async () => {
    const s = await makeServer({
      handlerOverrides: { getMe: () => ({ status: 418, body: { teapot: true } }) },
    });
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', '/v1/me', { token })).status).toBe(500);
    await s.app.close();
  });

  it('fails to start when handlers and contract differ', async () => {
    await expect(
      makeServer({ handlerOverrides: { notInContract: () => ({ status: 204 }) } }),
    ).rejects.toThrow(/differ/);
  });

  it('validates requests: 400 validation_failed with errors[]', async () => {
    const s = await makeServer();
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

    const token = await s.login('operator@example.com', DEMO_PASSWORD);
    const noQuery = await s.call('GET', '/v1/admin/users', { token });
    expect(noQuery.status).toBe(400);
    expect(noQuery.body.errors[0].field).toBe('q');
    const notUuid = await s.call('POST', '/v1/channels/aurora/heartbeat', {
      body: { viewer_id: 'x' },
    });
    expect(notUuid.status).toBe(400);
    await s.app.close();
  });

  it('returns a 404 problem for unknown /v1 routes', async () => {
    const s = await makeServer();
    const res = await s.call('GET', '/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect(res.body).toMatchObject({ status: 404, code: 'not_found' });
    expect((await s.call('DELETE', '/v1/me')).status).toBe(404);
    await s.app.close();
  });
});
