/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, formatSummary, runSeed } from '../src/seed.js';
import { createTestDb, makeServer, type TestDb, type TestServer } from './helpers.js';

const V1 = '/v1';
const LIVE = ['aurora', 'pixel_pete', 'chef_mia', 'lofi_luna'];

let testDb: TestDb;
let s: TestServer;
beforeEach(async () => {
  testDb = await createTestDb();
  s = await makeServer(testDb);
});
afterEach(async () => {
  await s.app.close();
  await testDb.drop();
});

const seed = (extra: { controlUrl?: string } = { controlUrl: s.fake.url }) =>
  runSeed({
    config: s.config,
    db: testDb.db,
    saas: s.saas,
    clock: () => s.now(),
    log: s.app.log,
    mailer: s.mailer,
    ...extra,
  });
const userCount = async () =>
  Number(
    (
      await testDb.db
        .selectFrom('users')
        .select((eb) => eb.fn.countAll<string>().as('n'))
        .executeTakeFirstOrThrow()
    ).n,
  );

describe('seed (BD16, K8)', () => {
  it('creates the demo accounts, channels and streams, publishes the four live channels; twice is the same', async () => {
    const first = await seed();
    expect(first).toMatchObject({
      existing: 0,
      streamsCreated: 9, // streamer and the eight demo channels
      published: LIVE,
      problems: [],
    });
    expect(first.created).toHaveLength(DEMO_ACCOUNTS.length);
    expect(await userCount()).toBe(11);

    const second = await seed();
    expect(second).toMatchObject({
      created: [],
      existing: 11,
      streamsCreated: 0,
      published: LIVE,
      problems: [],
    });
    expect(await userCount()).toBe(11);
    const channels = await testDb.db.selectFrom('channels').select('user_id').execute();
    expect(channels).toHaveLength(9);

    // The fake has one live stream per channel, and no more after the second run.
    await s.poll();
    const list = await s.call('GET', `${V1}/channels/live`);
    expect(list.status).toBe(200);
    expect(list.body.data.map((c: any) => c.handle)).toEqual([
      'aurora',
      'chef_mia',
      'lofi_luna',
      'pixel_pete',
    ]);
    expect(list.body.data.every((c: any) => c.viewer_count === 0)).toBe(true); // K8: no simulated viewers
    const broadcasts = await testDb.db.selectFrom('broadcasts').select('state').execute();
    expect(broadcasts).toHaveLength(4); // publishing twice joined the open broadcast
  });

  it('stores save_replays like the mock seed: true, except lofi_luna (N1)', async () => {
    await seed({});
    const rows = await testDb.db
      .selectFrom('channels')
      .innerJoin('users', 'users.id', 'channels.user_id')
      .select(['users.handle', 'channels.save_replays'])
      .execute();
    expect(rows).toHaveLength(9);
    for (const r of rows) expect(r.save_replays).toBe(r.handle !== 'lofi_luna');
  });

  it('makes the accounts of the mock seed: names, titles, roles and verification', async () => {
    await seed();
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const me = await s.call('GET', `${V1}/me`, { token: op });
    expect(me.body).toMatchObject({
      email: 'operator@example.com',
      role: 'operator',
      handle: null,
      display_name: 'Operator',
      email_verified: true,
    });
    expect((await s.call('GET', `${V1}/admin/users?q=aurora`, { token: op })).status).toBe(200);

    expect(await s.call('GET', `${V1}/channels/aurora`)).toMatchObject({
      body: {
        display_name: 'Aurora Vale',
        title: 'Northern lights, live from Tromsø',
        status: 'offline', // not published until the poller has seen it
      },
    });
    expect((await s.call('GET', `${V1}/channels/chef_mia`)).body.title).toBeNull();
    expect((await s.call('GET', `${V1}/channels/trail_ben`)).body).toMatchObject({
      display_name: 'Trail Ben',
      title: 'Morning hike',
      status: 'offline',
    });
    const streamer = await s.login('streamer@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', `${V1}/me/channel`, { token: streamer })).body.status).toBe(
      'offline',
    );

    // The unverified account has no channel; its verification mail works.
    const unverified = await s.login('unverified@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', `${V1}/me`, { token: unverified })).body).toMatchObject({
      handle: 'newbie',
      email_verified: false,
    });
    expect((await s.call('GET', `${V1}/channels/newbie`)).status).toBe(404);
    const verified = await s.call('POST', `${V1}/auth/verify-email`, {
      body: { token: s.linkToken('unverified@example.com', 'verify') },
    });
    expect(verified.status).toBe(204);
  });

  it('keeps what exists: an existing demo handle is not overwritten', async () => {
    await s.newCreator('aurora'); // the account exists already (as a creator who signed up)
    const run = await seed();
    expect(run.created).not.toContain('aurora@example.com');
    expect(run.existing).toBe(1);
    expect(await userCount()).toBe(11);
    // Kept as it was: the demo title was not applied
    expect((await s.call('GET', `${V1}/channels/aurora`)).body.title).toBeNull();
  });

  it('without FAKE_SAAS_CONTROL_URL nothing is published', async () => {
    const run = await seed({});
    expect(run).toMatchObject({ streamsCreated: 9, published: [], problems: [] });
    await s.poll();
    expect((await s.call('GET', `${V1}/channels/live`)).body.data).toEqual([]);
    expect(formatSummary(run, undefined).join('\n')).toContain('FAKE_SAAS_CONTROL_URL');
  });

  it('reports a SaaS outage as problems and a later run finishes the job', async () => {
    await s.fake.fault('unavailable');
    const failed = await seed();
    expect(failed.streamsCreated).toBe(0);
    expect(failed.published).toEqual([]);
    expect(failed.problems).toHaveLength(LIVE.length);
    expect(failed.created).toHaveLength(11); // the accounts exist already

    await s.fake.fault('none');
    s.advance(3600); // the creation backoff has passed
    const healed = await seed();
    expect(healed).toMatchObject({
      created: [],
      streamsCreated: 9,
      published: LIVE,
      problems: [],
    });
  });

  it('prints a short summary without secrets', async () => {
    const run = await seed();
    const text = formatSummary(run, s.fake.url).join('\n');
    expect(text).toContain('11 created');
    expect(text).toContain('@aurora');
    expect(text).toContain(DEMO_PASSWORD);
    expect(text).not.toMatch(/nxsk_/);
    expect(JSON.stringify(run)).not.toMatch(/nxsk_/);
  });
});
