/* eslint-disable @typescript-eslint/no-explicit-any */
import { Writable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runCreationOnce, creationBackoffMs } from '../src/creation.js';
import { loggerOptions } from '../src/logging.js';
import type { SaasClient } from '../src/saas/index.js';
import {
  createTestDb,
  FAKE_API_KEY,
  makeServer,
  PASSWORD,
  startFake,
  type TestDb,
  type TestServer,
} from './helpers.js';

const V1 = '/v1';
const SOURCE_URL = 'rtmps://ingest.example.com/live';
const ABR_URL = 'rtmps://ingest-abr.example.com/live';

let testDb: TestDb;
let s: TestServer;
beforeEach(async () => {
  // A fresh database and a fresh fake per test: stored stream ids only mean something to one fake.
  testDb = await createTestDb();
  s = await makeServer(testDb);
});
afterEach(async () => {
  await s.app.close();
  await testDb.drop();
});

// ---- helpers ----

const channelOf = (token: string) => s.call('GET', `${V1}/me/channel`, { token });

async function streamIdOf(userId: string): Promise<string | null> {
  const row = await testDb.db
    .selectFrom('channels')
    .select('saas_live_stream_id')
    .where('user_id', '=', userId)
    .executeTakeFirstOrThrow();
  return row.saas_live_stream_id;
}

async function fakeStream(userId: string): Promise<Record<string, any>> {
  const id = await streamIdOf(userId);
  if (!id) throw new Error('channel has no SaaS stream');
  const res = await s.fake.v1('GET', `/live-streams/${id}`);
  return { status: res.status, ...res.body };
}

/** Publishes on the fake with the stream's key and stores the broadcast as the poller will. */
async function goLive(userId: string, state: 'live' | 'interrupted' = 'live') {
  const stream = await fakeStream(userId);
  const pub = await s.fake.publish(stream.stream_key);
  expect(pub.status).toBe(200);
  const broadcastId = pub.body.broadcast_id as string;
  await testDb.db
    .insertInto('broadcasts')
    .values({
      saas_broadcast_id: broadcastId,
      channel_user_id: userId,
      state,
      renditions: stream.renditions,
      started_at: new Date(s.now()),
    })
    .execute();
  return broadcastId;
}

async function fakeBroadcast(id: string) {
  return (await s.fake.v1('GET', `/broadcasts/${id}`)).body as Record<string, any>;
}

/** Everything the starter stores about one user that an action could change. */
async function snapshot(userId: string) {
  const { db } = testDb;
  return {
    user: await db.selectFrom('users').selectAll().where('id', '=', userId).executeTakeFirst(),
    channel: await db
      .selectFrom('channels')
      .selectAll()
      .where('user_id', '=', userId)
      .executeTakeFirst(),
    sessions: await db
      .selectFrom('sessions')
      .select('token_sha256')
      .where('user_id', '=', userId)
      .orderBy('token_sha256')
      .execute(),
    broadcasts: await db
      .selectFrom('broadcasts')
      .selectAll()
      .where('channel_user_id', '=', userId)
      .orderBy('saas_broadcast_id')
      .execute(),
  };
}

const admin = (token: string, path: string) => s.call('POST', `${V1}/admin/${path}`, { token });

// ---- creation job (BD10) ----

describe('creation job', () => {
  it('verify → runCreationOnce → the fake has the stream with the stored renditions', async () => {
    const custom = await makeServer(testDb, { saasReconnectWindowSecs: 90 });
    const { token, userId } = await custom.newCreator('maker');
    // (newCreator ran the pass; nothing left for the first server)
    expect(await s.runCreation()).toBe(0);

    const view = await custom.call('GET', `${V1}/me/channel`, { token });
    expect(view.status).toBe(200);
    expect(view.body).toMatchObject({
      status: 'offline',
      server_url: SOURCE_URL,
      quality_mode: 'source_only',
      server_url_changed: false,
      current_broadcast_started_at: null,
      recent_broadcasts: [],
      save_replays: true,
    });
    const id = await streamIdOf(userId);
    const stream = (await custom.fake.v1('GET', `/live-streams/${id}`)).body;
    expect(stream).toMatchObject({
      renditions: 'source_only',
      reconnect_window_secs: 90,
      enabled: true,
      ingest_url: SOURCE_URL,
    });
    const row = await testDb.db
      .selectFrom('channels')
      .selectAll()
      .where('user_id', '=', userId)
      .executeTakeFirstOrThrow();
    expect(row).toMatchObject({ ingest_url: SOURCE_URL, playback_url: stream.playback_url });
    expect(await custom.runCreation()).toBe(0);
    await custom.app.close();
  });

  it('uses the quality mode stored while preparing', async () => {
    const { token } = await s.newUser('abrfan');
    const before = await channelOf(token);
    expect(before.body).toMatchObject({ status: 'preparing', server_url: null });
    const patched = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { quality_mode: 'abr', title: 'Early' },
    });
    expect(patched.status).toBe(200);
    // As the mock: while preparing there is no Server URL, so nothing "changed" yet.
    expect(patched.body).toMatchObject({
      status: 'preparing',
      server_url: null,
      server_url_changed: false,
      quality_mode: 'abr',
    });
    expect(await s.runCreation()).toBe(1);
    const view = await channelOf(token);
    expect(view.body).toMatchObject({
      status: 'offline',
      title: 'Early',
      quality_mode: 'abr',
      server_url: ABR_URL,
      server_url_changed: false,
    });
  });

  it('stays preparing while the SaaS is unavailable; backoff 2, 4, 8 … capped at 60 s', async () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 40].map(creationBackoffMs)).toEqual([
      2000, 4000, 8000, 16000, 32000, 60000, 60000, 60000, 60000,
    ]);
    await s.fake.fault('unavailable');
    const { token, userId } = await s.newUser('retrier');
    const state = () =>
      testDb.db
        .selectFrom('channels')
        .select(['create_attempts', 'next_attempt_at', 'saas_live_stream_id'])
        .where('user_id', '=', userId)
        .executeTakeFirstOrThrow();

    const delays: number[] = [];
    for (let attempt = 1; attempt <= 8; attempt++) {
      expect(await s.runCreation()).toBe(0);
      const row = await state();
      expect(row.create_attempts).toBe(attempt);
      expect(row.saas_live_stream_id).toBeNull();
      const delay = row.next_attempt_at.getTime() - s.now();
      delays.push(delay / 1000);
      // Not due yet: another pass changes nothing.
      expect(await s.runCreation()).toBe(0);
      expect((await state()).create_attempts).toBe(attempt);
      expect((await channelOf(token)).body.status).toBe('preparing');
      s.advance(delay / 1000);
    }
    expect(delays).toEqual([2, 4, 8, 16, 32, 60, 60, 60]);

    await s.fake.fault('none');
    expect(await s.runCreation()).toBe(1);
    expect((await channelOf(token)).body).toMatchObject({
      status: 'offline',
      server_url: SOURCE_URL,
    });
  });

  it('gives no stream to a channel disabled or suspended while preparing, until enabled', async () => {
    const op = await s.newOperator();
    const a = await s.newUser('disabled1');
    const b = await s.newUser('suspended1');
    const aId = a.userId;
    const bId = b.userId;

    // No SaaS call for a channel without a stream: the actions work while the SaaS is down.
    await s.fake.fault('unavailable');
    const dis = await admin(op, 'channels/disabled1/disable');
    expect(dis.status).toBe(200);
    expect(dis.body).toMatchObject({
      handle: 'disabled1',
      channel_disabled: true,
      suspended: false,
    });
    const sus = await admin(op, `users/${bId}/suspend`);
    expect(sus.status).toBe(200);
    expect(sus.body).toMatchObject({ suspended: true, channel_disabled: false });
    await s.fake.fault('none');

    expect(await s.runCreation()).toBe(0);
    expect(await streamIdOf(aId)).toBeNull();
    expect(await streamIdOf(bId)).toBeNull();
    // As the mock: preparing is reported before disabled (N4)
    expect((await channelOf(a.token)).body.status).toBe('preparing');
    // A suspended user has no session; the row is also untouched (no attempt was made).
    const untouched = await testDb.db.selectFrom('channels').select('create_attempts').execute();
    expect(untouched.map((r) => r.create_attempts)).toEqual([0, 0]);

    expect((await admin(op, 'channels/disabled1/enable')).status).toBe(200);
    expect(await s.runCreation()).toBe(1);
    expect(await streamIdOf(aId)).not.toBeNull();
    expect(await streamIdOf(bId)).toBeNull();
    expect((await channelOf(a.token)).body.status).toBe('offline');

    // Unsuspend, but the channel is also disabled: it keeps waiting.
    await admin(op, 'channels/suspended1/disable');
    expect((await admin(op, `users/${bId}/unsuspend`)).status).toBe(200);
    expect(await s.runCreation()).toBe(0);
    await admin(op, 'channels/suspended1/enable');
    expect(await s.runCreation()).toBe(1);
    const token = await s.login(b.email);
    expect((await channelOf(token)).body).toMatchObject({
      status: 'offline',
      server_url: SOURCE_URL,
    });
    // the fake stream of an enabled channel is enabled
    expect((await fakeStream(aId)).enabled).toBe(true);
  });

  it('does not create a stream for a user whose channel is locked or deleted (row lock + SKIP LOCKED)', async () => {
    const { token, userId } = await s.newUser('racer');
    let released!: () => void;
    const hold = new Promise<void>((r) => (released = r));
    let locked!: () => void;
    const isLocked = new Promise<void>((r) => (locked = r));
    // Another transaction owns the channel row (as a delete in progress would).
    const owner = testDb.db.transaction().execute(async (trx) => {
      await trx
        .selectFrom('channels')
        .selectAll()
        .where('user_id', '=', userId)
        .forUpdate()
        .execute();
      locked();
      await hold;
      await trx.deleteFrom('users').where('id', '=', userId).execute();
    });
    await isLocked;
    expect(await s.runCreation()).toBe(0); // skipped, not waited for
    released();
    await owner;
    expect(await s.runCreation()).toBe(0); // nothing left to create
    expect((await s.call('GET', `${V1}/me/channel`, { token })).status).toBe(401);
    const all = await s.fake.v1('GET', '/broadcasts');
    expect(all.status).toBe(200);
  });

  it('a delete that arrives during a creation waits for it, then removes the new stream', async () => {
    const { token, userId } = await s.newUser('midway');
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    let entered!: () => void;
    const inCreate = new Promise<void>((r) => (entered = r));
    let createdId: string | undefined;
    const slow: SaasClient = {
      ...s.saas,
      async createLiveStream(input) {
        entered();
        await gate;
        const stream = await s.saas.createLiveStream(input);
        createdId = stream.id;
        return stream;
      },
    };
    const job = runCreationOnce({
      config: s.config,
      db: testDb.db,
      saas: slow,
      clock: () => s.now(),
      log: s.app.log,
    });
    await inCreate;
    const del = s.call('POST', `${V1}/me/delete`, { token, body: { password: PASSWORD } });
    await new Promise((r) => setTimeout(r, 150)); // the delete is now waiting for the row lock
    release();
    expect(await job).toBe(1);
    expect((await del).status).toBe(204);
    expect(createdId).toBeDefined();
    expect((await s.fake.v1('GET', `/live-streams/${createdId}`)).status).toBe(404);
    expect(await testDb.db.selectFrom('channels').selectAll().execute()).toEqual([]);
    expect(
      await testDb.db.selectFrom('users').select('id').where('id', '=', userId).execute(),
    ).toEqual([]);
  });
});

// ---- creator view and PATCH ----

describe('GET and PATCH /v1/me/channel', () => {
  it('shows the stored broadcasts (10 newest first, replay null) and the status from them', async () => {
    const { token, userId } = await s.newCreator('viewer1');
    const base = Date.parse('2026-12-01T00:00:00Z');
    for (let i = 0; i < 12; i++) {
      await testDb.db
        .insertInto('broadcasts')
        .values({
          saas_broadcast_id: `bc_old${String(i).padStart(2, '0')}`,
          channel_user_id: userId,
          state: 'ended',
          renditions: 'source_only',
          started_at: new Date(base + i * 3600_000),
          ended_at: new Date(base + i * 3600_000 + 1800_000),
        })
        .execute();
    }
    const view = (await channelOf(token)).body;
    expect(view.status).toBe('offline');
    expect(view.recent_broadcasts).toHaveLength(10);
    expect(view.recent_broadcasts[0]).toEqual({
      started_at: new Date(base + 11 * 3600_000).toISOString(),
      ended_at: new Date(base + 11 * 3600_000 + 1800_000).toISOString(),
      state: 'ended',
      replay: null,
    });
    expect(view.recent_broadcasts[9].started_at).toBe(new Date(base + 2 * 3600_000).toISOString());

    const liveId = await goLive(userId);
    const live = (await channelOf(token)).body;
    expect(live.status).toBe('live');
    expect(live.current_broadcast_started_at).toBe(new Date(s.now()).toISOString());
    expect(live.recent_broadcasts[0]).toMatchObject({ state: 'live', ended_at: null });
    await testDb.db
      .updateTable('broadcasts')
      .set({ state: 'interrupted' })
      .where('saas_broadcast_id', '=', liveId)
      .execute();
    expect((await channelOf(token)).body.status).toBe('reconnecting');
  });

  it('stores title (null or empty → null) and save_replays without calling the SaaS', async () => {
    const { token } = await s.newCreator('titler');
    await s.fake.fault('unavailable');
    const patch = (body: unknown) => s.call('PATCH', `${V1}/me/channel`, { token, body });
    expect((await patch({ title: 'Hello', save_replays: true })).body).toMatchObject({
      title: 'Hello',
      save_replays: true,
    });
    expect((await channelOf(token)).body).toMatchObject({ title: 'Hello', save_replays: true });
    expect((await patch({ title: '   ' })).body.title).toBeNull();
    await patch({ title: 'Again' });
    expect((await patch({ title: null })).body.title).toBeNull();
    // the same quality mode is no change: no SaaS call
    expect((await patch({ quality_mode: 'source_only' })).status).toBe(200);
    expect((await patch({ title: 'x'.repeat(500) })).status).toBe(400);
  });

  it('quality change → PATCH renditions at the fake, new server_url, server_url_changed true', async () => {
    const { token, userId } = await s.newCreator('quality');
    const res = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { quality_mode: 'abr' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      quality_mode: 'abr',
      server_url: ABR_URL,
      server_url_changed: true,
      status: 'offline',
    });
    expect(await fakeStream(userId)).toMatchObject({ renditions: 'abr', ingest_url: ABR_URL });
    expect((await channelOf(token)).body).toMatchObject({
      server_url: ABR_URL,
      server_url_changed: true,
    });
    const back = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { quality_mode: 'source_only', title: 'T' },
    });
    expect(back.body).toMatchObject({ server_url: SOURCE_URL, title: 'T' });
    expect(await fakeStream(userId)).toMatchObject({ renditions: 'source_only' });
  });
});

// ---- stream key ----

describe('stream key', () => {
  it('equals the fake key; reset gives a new key and the old one is refused at publish', async () => {
    const { token, userId } = await s.newCreator('keyed');
    const first = await s.call('GET', `${V1}/me/channel/stream-key`, { token });
    expect(first.status).toBe(200);
    const key = (await fakeStream(userId)).stream_key as string;
    expect(first.body).toEqual({ stream_key: key });
    expect(key).toMatch(/^nxsk_/);

    const reset = await s.call('POST', `${V1}/me/channel/stream-key/reset`, { token });
    expect(reset.status).toBe(200);
    expect(reset.body.stream_key).not.toBe(key);
    expect(reset.body.stream_key).toBe((await fakeStream(userId)).stream_key);
    expect((await s.call('GET', `${V1}/me/channel/stream-key`, { token })).body).toEqual(
      reset.body,
    );
    expect((await s.fake.publish(key)).status).toBe(403);
    expect((await s.fake.publish(reset.body.stream_key)).status).toBe(200);

    // never stored by the starter
    const dump = JSON.stringify(await snapshot(userId));
    expect(dump).not.toContain('nxsk_');
  });
});

// ---- end broadcast ----

describe('end broadcast', () => {
  it('terminates at the fake, marks the stored broadcast ended, answers the creator channel', async () => {
    const { token, userId } = await s.newCreator('ender');
    const id = await goLive(userId);
    expect((await channelOf(token)).body.status).toBe('live');
    s.advance(600);
    const res = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'offline', current_broadcast_started_at: null });
    expect(res.body.recent_broadcasts[0]).toMatchObject({
      state: 'ended',
      ended_at: new Date(s.now()).toISOString(),
    });
    expect(await fakeBroadcast(id)).toMatchObject({ status: 'ended', end_reason: 'terminated' });
    // nothing open any more
    const again = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('not_live');
  });

  it('accepts a reconnecting (interrupted) broadcast; 409 not_live when offline or preparing', async () => {
    const { token, userId } = await s.newCreator('ender2');
    const offline = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(offline.status).toBe(409);
    expect(offline.body.code).toBe('not_live');
    const id = await goLive(userId, 'interrupted');
    expect((await channelOf(token)).body.status).toBe('reconnecting');
    expect((await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).status).toBe(200);
    expect((await fakeBroadcast(id)).status).toBe('ended');

    const prep = await s.newUser('preparing1');
    const res = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token: prep.token });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('not_live');
  });
});

// ---- operator actions ----

describe('suspend, unsuspend, disable, enable', () => {
  it('keep the fake stream enabled exactly when the channel is not effectively disabled', async () => {
    const op = await s.newOperator();
    const { userId, email } = await s.newCreator('flags');
    const check = async (res: { status: number; body: any }, d: boolean, su: boolean) => {
      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ id: userId, suspended: su, channel_disabled: d });
      expect((await fakeStream(userId)).enabled).toBe(!(d || su));
    };
    expect((await fakeStream(userId)).enabled).toBe(true);
    // (0,0) → (1,0) → (1,1) → (0,1) → (0,0)
    await check(await admin(op, 'channels/flags/disable'), true, false);
    await check(await admin(op, `users/${userId}/suspend`), true, true);
    await check(await admin(op, 'channels/flags/enable'), false, true);
    await check(await admin(op, `users/${userId}/unsuspend`), false, false);
    // the other order, and repeating an action is fine (idempotent)
    await check(await admin(op, `users/${userId}/suspend`), false, true);
    await check(await admin(op, `users/${userId}/suspend`), false, true);
    await check(await admin(op, 'channels/FLAGS/disable'), true, true);
    await check(await admin(op, `users/${userId}/unsuspend`), true, false);
    await check(await admin(op, 'channels/flags/enable'), false, false);
    expect(email).toBeDefined();
  });

  it('suspend revokes the sessions and refuses login; unsuspend allows it again', async () => {
    const op = await s.newOperator();
    const { userId, token, email } = await s.newCreator('sus');
    const second = await s.login(email);
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(200);
    await admin(op, `users/${userId}/suspend`);
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(401);
    expect((await s.call('GET', `${V1}/me`, { token: second })).status).toBe(401);
    expect((await snapshot(userId)).sessions).toEqual([]);
    const login = await s.call('POST', `${V1}/auth/login`, {
      body: { email, password: PASSWORD, session_transport: 'token' },
    });
    expect(login.status).toBe(403);
    expect(login.body.code).toBe('suspended');
    await admin(op, `users/${userId}/unsuspend`);
    expect((await channelOf(await s.login(email))).body.status).toBe('offline');
  });

  it('disable or suspend while live ends the stored broadcast and the fake broadcast', async () => {
    const op = await s.newOperator();
    const one = await s.newCreator('dlive');
    const two = await s.newCreator('slive');
    const b1 = await goLive(one.userId);
    const b2 = await goLive(two.userId);
    s.advance(30);

    const disabled = await admin(op, 'channels/dlive/disable');
    expect(disabled.status).toBe(200);
    expect(await fakeBroadcast(b1)).toMatchObject({
      status: 'ended',
      end_reason: 'channel_disabled',
    });
    const stored = await testDb.db
      .selectFrom('broadcasts')
      .selectAll()
      .where('saas_broadcast_id', '=', b1)
      .executeTakeFirstOrThrow();
    expect(stored).toMatchObject({ state: 'ended' });
    expect(stored.ended_at?.getTime()).toBe(s.now());
    expect((await channelOf(one.token)).body).toMatchObject({
      status: 'disabled',
      current_broadcast_started_at: null,
    });
    // publishing is denied while disabled, allowed again after enable
    const key = (await fakeStream(one.userId)).stream_key as string;
    expect((await s.fake.publish(key)).status).toBe(403);
    await admin(op, 'channels/dlive/enable');
    expect((await s.fake.publish(key)).status).toBe(200);
    expect((await channelOf(one.token)).body.status).toBe('offline'); // stored state is only the poller's

    await admin(op, `users/${two.userId}/suspend`);
    expect((await fakeBroadcast(b2)).status).toBe('ended');
    expect(
      (
        await testDb.db
          .selectFrom('broadcasts')
          .select('state')
          .where('saas_broadcast_id', '=', b2)
          .executeTakeFirstOrThrow()
      ).state,
    ).toBe('ended');
  });

  it('answers 404 for unknown targets, 403 for non-operators, 401 without a session', async () => {
    const op = await s.newOperator();
    const { token, userId } = await s.newCreator('plain');
    const actions = [
      `users/${userId}/suspend`,
      `users/${userId}/unsuspend`,
      'channels/plain/disable',
      'channels/plain/enable',
    ];
    for (const a of actions) {
      const denied = await admin(token, a);
      expect(denied.status, a).toBe(403);
      expect(denied.body.code).toBe('forbidden');
      expect((await s.call('POST', `${V1}/admin/${a}`)).status, a).toBe(401);
    }
    for (const a of [
      'users/00000000-0000-4000-8000-000000000000/suspend',
      'users/not-an-id/unsuspend',
      'channels/nobody/disable',
      'channels/nobody/enable',
    ]) {
      const res = await admin(op, a);
      expect(res.status, a).toBe(404);
      expect(res.body.code).toBe('not_found');
    }
    // an operator has no channel: its handle is null, so no channel answers to it
    expect((await fakeStream(userId)).enabled).toBe(true);
  });

  it('suspends a user without a channel (flags and sessions only)', async () => {
    const op = await s.newOperator();
    const unverified = 'unverified1';
    await s.signup(unverified);
    const token = await s.login(`${unverified}@example.com`);
    const id = (await s.call('GET', `${V1}/me`, { token })).body.id as string;
    const res = await admin(op, `users/${id}/suspend`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      suspended: true,
      channel_disabled: null,
      email_verified: false,
    });
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(401);
  });
});

// ---- delete account ----

describe('POST /v1/me/delete', () => {
  it('removes the fake stream and every row', async () => {
    const { token, userId } = await s.newCreator('goner');
    const id = (await streamIdOf(userId)) as string;
    await goLive(userId);
    await testDb.db
      .insertInto('covers')
      .values({
        id: '11111111-1111-4111-8111-111111111111',
        channel_user_id: userId,
        content_type: 'image/png',
        bytes: Buffer.from([1, 2, 3]),
      })
      .execute();
    const wrong = await s.call('POST', `${V1}/me/delete`, {
      token,
      body: { password: 'nope-nope-nope' },
    });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('invalid_password');
    expect((await s.fake.v1('GET', `/live-streams/${id}`)).status).toBe(200);

    const res = await s.call('POST', `${V1}/me/delete`, { token, body: { password: PASSWORD } });
    expect(res.status).toBe(204);
    expect((await s.fake.v1('GET', `/live-streams/${id}`)).status).toBe(404);
    const { db } = testDb;
    for (const table of [
      'users',
      'sessions',
      'channels',
      'broadcasts',
      'covers',
      'email_tokens',
    ] as const) {
      expect(await db.selectFrom(table).selectAll().execute(), table).toEqual([]);
    }
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(401);
  });

  it('works while the channel is preparing (no SaaS call) and for a user without a channel', async () => {
    const prep = await s.newUser('prepdel');
    await s.fake.fault('unavailable');
    const res = await s.call('POST', `${V1}/me/delete`, {
      token: prep.token,
      body: { password: PASSWORD },
    });
    expect(res.status).toBe(204);
    expect(await testDb.db.selectFrom('users').selectAll().execute()).toEqual([]);

    const op = await s.newOperator();
    const del = await s.call('POST', `${V1}/me/delete`, {
      token: op,
      body: { password: PASSWORD },
    });
    expect(del.status).toBe(204);
  });
});

// ---- SaaS failures (K9, BD9) ----

describe('a SaaS failure → 503 saas_unavailable and nothing changes in the starter', () => {
  type Action = (ctx: {
    token: string;
    op: string;
    userId: string;
  }) => ReturnType<TestServer['call']>;

  const actions: { name: string; prepare?: 'live' | 'suspended' | 'disabled'; run: Action }[] = [
    {
      name: 'stream key',
      run: ({ token }) => s.call('GET', `${V1}/me/channel/stream-key`, { token }),
    },
    {
      name: 'reset stream key',
      run: ({ token }) => s.call('POST', `${V1}/me/channel/stream-key/reset`, { token }),
    },
    {
      name: 'quality change (with a title in the same request)',
      run: ({ token }) =>
        s.call('PATCH', `${V1}/me/channel`, { token, body: { quality_mode: 'abr', title: 'New' } }),
    },
    {
      name: 'end broadcast',
      prepare: 'live',
      run: ({ token }) => s.call('POST', `${V1}/me/channel/end-broadcast`, { token }),
    },
    {
      name: 'suspend',
      prepare: 'live',
      run: ({ op, userId }) => admin(op, `users/${userId}/suspend`),
    },
    {
      name: 'unsuspend',
      prepare: 'suspended',
      run: ({ op, userId }) => admin(op, `users/${userId}/unsuspend`),
    },
    { name: 'disable', prepare: 'live', run: ({ op }) => admin(op, 'channels/victim/disable') },
    { name: 'enable', prepare: 'disabled', run: ({ op }) => admin(op, 'channels/victim/enable') },
    {
      name: 'delete account',
      run: ({ token }) =>
        s.call('POST', `${V1}/me/delete`, { token, body: { password: PASSWORD } }),
    },
  ];

  for (const action of actions) {
    it(action.name, async () => {
      const op = await s.newOperator();
      const { token, userId, email } = await s.newCreator('victim');
      const extraSession = await s.login(email);
      let broadcastId: string | undefined;
      if (action.prepare === 'live') broadcastId = await goLive(userId);
      if (action.prepare === 'suspended') await admin(op, `users/${userId}/suspend`);
      if (action.prepare === 'disabled') await admin(op, 'channels/victim/disable');
      const fakeBefore = await fakeStream(userId);
      const before = await snapshot(userId);

      await s.fake.fault('unavailable');
      const res = await action.run({ token, op, userId });
      await s.fake.fault('none');

      expect(res.status).toBe(503);
      expect(res.headers['content-type']).toContain('application/problem+json');
      expect(res.body).toMatchObject({ status: 503, code: 'saas_unavailable' });
      expect(await snapshot(userId)).toEqual(before);
      expect(await fakeStream(userId)).toEqual(fakeBefore);
      if (broadcastId) expect((await fakeBroadcast(broadcastId)).status).toBe('live');
      // the sessions survive: the user still gets in unless the account was suspended before
      if (action.prepare !== 'suspended') {
        expect((await s.call('GET', `${V1}/me`, { token: extraSession })).status).toBe(200);
      }

      // once the SaaS is back, the same action goes through
      const retry = await action.run({ token, op, userId });
      expect(retry.status, retry.raw).toBeLessThan(300);
    });
  }

  it('logs the SaaS status (and never a key)', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        lines.push(chunk.toString());
        cb();
      },
    });
    const logged = await makeServer(testDb, {}, { logger: { ...loggerOptions('info'), stream } });
    const { token } = await logged.newCreator('logged');
    const key = (await logged.call('GET', `${V1}/me/channel/stream-key`, { token })).body
      .stream_key;
    await logged.fake.fault('unavailable');
    expect((await logged.call('GET', `${V1}/me/channel/stream-key`, { token })).status).toBe(503);
    const out = lines.join('');
    expect(out).toContain('SaaS call failed');
    expect(out).toContain('"saasStatus":503');
    expect(out).not.toContain(key);
    expect(out).not.toContain(FAKE_API_KEY);
    expect(out).not.toContain('nxsk_');
    await logged.app.close();
  });

  it('a SaaS 404 (the stored id is unknown to the fake) is also 503; only DELETE 404 is done', async () => {
    const op = await s.newOperator();
    const { token, userId } = await s.newCreator('orphan');
    await goLive(userId);
    const other = await startFake(); // a fresh fake: it has never heard of the stored id
    const t = await makeServer(testDb, {}, {}, other);
    expect((await other.v1('GET', `/live-streams/${await streamIdOf(userId)}`)).status).toBe(404);
    const before = await snapshot(userId);

    const attempts = [
      t.call('GET', `${V1}/me/channel/stream-key`, { token }),
      t.call('POST', `${V1}/me/channel/stream-key/reset`, { token }),
      t.call('PATCH', `${V1}/me/channel`, { token, body: { quality_mode: 'abr' } }),
      t.call('POST', `${V1}/me/channel/end-broadcast`, { token }),
      t.call('POST', `${V1}/admin/users/${userId}/suspend`, { token: op }),
      t.call('POST', `${V1}/admin/channels/orphan/disable`, { token: op }),
      t.call('POST', `${V1}/admin/channels/orphan/enable`, { token: op }),
      t.call('POST', `${V1}/admin/users/${userId}/unsuspend`, { token: op }),
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.status, res.raw).toBe(503);
      expect(res.body.code).toBe('saas_unavailable');
    }
    expect(await snapshot(userId)).toEqual(before);

    const del = await t.call('POST', `${V1}/me/delete`, { token, body: { password: PASSWORD } });
    expect(del.status).toBe(204);
    expect(
      await testDb.db.selectFrom('users').select('id').where('id', '=', userId).execute(),
    ).toEqual([]);
    expect(await testDb.db.selectFrom('channels').selectAll().execute()).toEqual([]);
    await t.app.close();
    await other.close();
  });
});

// ---- guards ----

describe('guards on /v1/me/channel*', () => {
  const routes: [string, string, unknown?][] = [
    ['GET', '/me/channel'],
    ['PATCH', '/me/channel', { title: 'x' }],
    ['GET', '/me/channel/stream-key'],
    ['POST', '/me/channel/stream-key/reset'],
    ['POST', '/me/channel/end-broadcast'],
  ];

  it('401 without a session', async () => {
    for (const [method, url, body] of routes) {
      expect((await s.call(method, `${V1}${url}`, { body })).status, url).toBe(401);
    }
  });

  it('unverified → 403 email_not_verified (before body validation)', async () => {
    await s.signup('unver');
    const token = await s.login('unver@example.com');
    for (const [method, url, body] of routes) {
      const res = await s.call(method, `${V1}${url}`, { token, body });
      expect(res.status, url).toBe(403);
      expect(res.body.code).toBe('email_not_verified');
    }
    const invalid = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { quality_mode: 'bogus' },
    });
    expect(invalid.status).toBe(403);
  });

  it('operator → 404 (no channel)', async () => {
    const op = await s.newOperator();
    for (const [method, url, body] of routes) {
      const res = await s.call(method, `${V1}${url}`, { token: op, body });
      expect(res.status, url).toBe(404);
      expect(res.body.code).toBe('not_found');
    }
  });

  it('preparing → stream key 409 channel_preparing', async () => {
    const { token } = await s.newUser('waiting');
    for (const [method, url] of [
      ['GET', '/me/channel/stream-key'],
      ['POST', '/me/channel/stream-key/reset'],
    ] as const) {
      const res = await s.call(method, `${V1}${url}`, { token });
      expect(res.status, url).toBe(409);
      expect(res.body.code).toBe('channel_preparing');
    }
    expect((await channelOf(token)).body.status).toBe('preparing');
  });

  it('shows the channel as disabled to its owner while an operator disables it', async () => {
    const op = await s.newOperator();
    const { token } = await s.newCreator('shown');
    await admin(op, 'channels/shown/disable');
    expect((await channelOf(token)).body).toMatchObject({
      status: 'disabled',
      server_url: SOURCE_URL,
    });
  });
});
