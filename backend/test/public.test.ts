/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mergeSearchRows } from '../src/routes/public.js';
import { newId } from '../src/tokens.js';
import { createTestDb, makeServer, PASSWORD, type TestDb, type TestServer } from './helpers.js';

const V1 = '/v1';
const VIEWER_A = '11111111-1111-4111-8111-111111111111';
const VIEWER_B = '22222222-2222-4222-8222-222222222222';

let testDb: TestDb;
let s: TestServer;
beforeEach(async () => {
  // Public lists read the whole database, so each test has its own.
  testDb = await createTestDb();
  s = await makeServer(testDb);
});
afterEach(async () => {
  await s.app.close();
  await testDb.drop();
});

// ---- helpers ----

const view = async (handle: string) => (await s.call('GET', `${V1}/channels/${handle}`)).body;
const liveList = async (): Promise<any[]> =>
  (await s.call('GET', `${V1}/channels/live`)).body.data as any[];
const handlesOf = (items: any[]) => items.map((c) => c.handle as string);
const beat = (handle: string, viewerId: string) =>
  s.call('POST', `${V1}/channels/${handle}/heartbeat`, { body: { viewer_id: viewerId } });
const search = async (q: string): Promise<any[]> => {
  const res = await s.call('GET', `${V1}/search/channels?q=${encodeURIComponent(q)}`);
  expect(res.status, res.raw).toBe(200);
  expect(res.body.next_cursor).toBeNull();
  return res.body.data as any[];
};

/** A creator whose channel is on air after one poll (poll yourself when you make several). */
async function creator(
  handle: string,
  opts: { displayName?: string; title?: string; live?: boolean } = {},
) {
  const user = await s.newCreator(handle);
  if (opts.displayName) {
    const res = await s.call('PATCH', `${V1}/me`, {
      token: user.token,
      body: { display_name: opts.displayName },
    });
    expect(res.status).toBe(200);
  }
  if (opts.title) {
    const res = await s.call('PATCH', `${V1}/me/channel`, {
      token: user.token,
      body: { title: opts.title },
    });
    expect(res.status).toBe(200);
  }
  if (opts.live) await s.publishAs(user.token);
  return user;
}

/** Channel rows made without the SaaS (for volume): `live` adds an open stored broadcast. */
async function insertChannel(handle: string, live: boolean) {
  const id = newId();
  await testDb.db
    .insertInto('users')
    .values({
      id,
      email: `${handle}@example.com`,
      password_hash: 'x',
      handle,
      display_name: handle,
      locale: 'en',
      role: 'user',
      email_verified: true,
      created_at: new Date(s.now()),
    })
    .execute();
  await testDb.db
    .insertInto('channels')
    .values({
      user_id: id,
      title: null,
      cover_id: null,
      saas_live_stream_id: `ch_${handle}`,
      ingest_url: 'rtmps://ingest.example.com/live',
      playback_url: `http://localhost:4020/${handle}.m3u8`,
      next_attempt_at: new Date(s.now()),
    })
    .execute();
  if (live) {
    await testDb.db
      .insertInto('broadcasts')
      .values({
        saas_broadcast_id: `bc_${handle}`,
        channel_user_id: id,
        state: 'live',
        renditions: 'source_only',
        started_at: new Date(s.now()),
      })
      .execute();
  }
  return id;
}

describe('GET /v1/channels/{handle}', () => {
  it('shows the public fields; playback_url only while on air; rewind is false', async () => {
    const { token } = await creator('aurora', { displayName: 'Aurora Vale', title: 'Lights' });
    expect(await view('aurora')).toEqual({
      handle: 'aurora',
      display_name: 'Aurora Vale',
      title: 'Lights',
      cover_url: null,
      status: 'offline',
      viewer_count: 0,
      playback_url: null,
      rewind: false,
    });
    await s.publishAs(token);
    await s.poll();
    const live = await view('AURORA'); // the handle is case-insensitive
    expect(live).toMatchObject({ handle: 'aurora', status: 'live', rewind: false });
    const stream = await testDb.db
      .selectFrom('channels')
      .select('playback_url')
      .executeTakeFirstOrThrow();
    expect(live.playback_url).toBe(stream.playback_url);
    expect(live.playback_url).toMatch(/\.m3u8$/);

    await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(await view('aurora')).toMatchObject({
      status: 'offline',
      playback_url: null,
      rewind: false,
    });
  });

  it('a null title stays null (the client renders the default)', async () => {
    await creator('quiet');
    expect((await view('quiet')).title).toBeNull();
  });

  it('is 404 for an unknown handle, a preparing channel and a deleted account', async () => {
    expect((await s.call('GET', `${V1}/channels/nobody`)).status).toBe(404);
    expect((await s.call('GET', `${V1}/channels/%00`)).status).toBe(404);

    const prep = await s.newUser('prepping'); // verified, the creation job has not run
    const res = await s.call('GET', `${V1}/channels/prepping`);
    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toContain('application/problem+json');
    expect((await beat('prepping', VIEWER_A)).status).toBe(404);
    expect(await liveList()).toEqual([]);
    expect(await search('prepping')).toEqual([]);
    expect(await s.runCreation()).toBe(1);
    expect((await view('prepping')).status).toBe('offline');
    expect(prep.userId).toBeTruthy();

    const { token } = await creator('goner', { live: true });
    await s.poll();
    expect((await view('goner')).status).toBe('live');
    const del = await s.call('POST', `${V1}/me/delete`, { token, body: { password: PASSWORD } });
    expect(del.status).toBe(204);
    expect((await s.call('GET', `${V1}/channels/goner`)).status).toBe(404);
    expect((await beat('goner', VIEWER_A)).status).toBe(404);
    expect(handlesOf(await liveList())).not.toContain('goner');
    expect(await search('goner')).toEqual([]);
  });

  it('an operator has no channel: its handle is null, so nothing matches', async () => {
    await s.newOperator('ops');
    expect((await s.call('GET', `${V1}/channels/ops`)).status).toBe(404);
  });
});

describe('viewer count (BD14)', () => {
  it('counts distinct viewer_ids of the last 35 s on the injected clock; 0 when offline', async () => {
    const { token } = await creator('watched', { live: true });
    await s.poll();
    const count = async () => (await view('watched')).viewer_count;

    expect(await count()).toBe(0);
    expect((await beat('watched', VIEWER_A)).status).toBe(204);
    expect((await beat('watched', VIEWER_B)).status).toBe(204);
    expect(await count()).toBe(2);
    // The same id in another case, or again, does not add.
    await beat('watched', VIEWER_A.toUpperCase());
    await beat('WATCHED', VIEWER_A);
    expect(await count()).toBe(2);
    expect((await liveList()).find((c) => c.handle === 'watched').viewer_count).toBe(2);

    s.advance(20);
    await beat('watched', VIEWER_A);
    s.advance(16); // B was seen 36 s ago, A 16 s ago
    expect(await count()).toBe(1);
    s.advance(19); // A was seen 35 s ago
    expect(await count()).toBe(0);

    await beat('watched', VIEWER_A);
    await beat('watched', VIEWER_B);
    expect(await count()).toBe(2);
    await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(await count()).toBe(0); // offline: heartbeats do not count
    expect((await beat('watched', VIEWER_A)).status).toBe(204);
    expect(await count()).toBe(0);
  });

  it('counts viewers of a reconnecting channel; each channel has its own viewers', async () => {
    const a = await creator('chan_a', { live: true });
    await creator('chan_b', { live: true });
    await s.poll();
    await beat('chan_a', VIEWER_A);
    await beat('chan_b', VIEWER_A);
    await beat('chan_b', VIEWER_B);
    const key = (await s.call('GET', `${V1}/me/channel/stream-key`, { token: a.token })).body
      .stream_key;
    await s.fake.disconnect(key);
    await s.poll();
    expect(await view('chan_a')).toMatchObject({ status: 'reconnecting', viewer_count: 1 });
    expect(await view('chan_b')).toMatchObject({ status: 'live', viewer_count: 2 });
  });

  it('rejects a viewer_id that is not a uuid and unknown body fields', async () => {
    await creator('watched');
    expect((await beat('watched', 'not-a-uuid')).status).toBe(400);
    const extra = await s.call('POST', `${V1}/channels/watched/heartbeat`, {
      body: { viewer_id: VIEWER_A, more: 1 },
    });
    expect(extra.status).toBe(400);
    expect((await s.call('POST', `${V1}/channels/watched/heartbeat`)).status).toBe(400);
  });
});

describe('GET /v1/channels/live', () => {
  it('lists live and reconnecting channels by viewers (desc) then handle; the first is featured', async () => {
    const aaa = await creator('aaa_ch', { live: true });
    await creator('bbb_ch', { live: true });
    await creator('ccc_ch', { live: true });
    await creator('ddd_ch', { live: true });
    await creator('off_ch'); // offline: not listed
    await s.poll();
    for (const [handle, viewers] of [
      ['ccc_ch', 3],
      ['aaa_ch', 1],
      ['bbb_ch', 1],
      ['ddd_ch', 2],
    ] as const) {
      for (let i = 0; i < viewers; i++) await beat(handle, newId());
    }
    const list = await liveList();
    expect(handlesOf(list)).toEqual(['ccc_ch', 'ddd_ch', 'aaa_ch', 'bbb_ch']);
    expect(list.map((c) => c.viewer_count)).toEqual([3, 2, 1, 1]);
    expect(list[0]).toMatchObject({ status: 'live', rewind: false });

    // A reconnecting channel keeps its place.
    const key = (await s.call('GET', `${V1}/me/channel/stream-key`, { token: aaa.token })).body
      .stream_key;
    await s.fake.disconnect(key);
    await s.poll();
    const after = await liveList();
    expect(handlesOf(after)).toEqual(['ccc_ch', 'ddd_ch', 'aaa_ch', 'bbb_ch']);
    expect(after[2]).toMatchObject({ status: 'reconnecting' });
    expect(after[2].playback_url).not.toBeNull();
  });

  it('returns at most 50, ties by handle, with next_cursor null', async () => {
    for (let i = 0; i < 51; i++) await insertChannel(`ch_${String(i).padStart(2, '0')}`, true);
    await insertChannel('offline_one', false);
    const res = await s.call('GET', `${V1}/channels/live`);
    expect(res.status).toBe(200);
    expect(res.body.next_cursor).toBeNull();
    const handles = handlesOf(res.body.data);
    expect(handles).toHaveLength(50);
    expect(handles[0]).toBe('ch_00');
    expect(handles[49]).toBe('ch_49');
  });

  it('leaves out channels that are disabled or whose owner is suspended', async () => {
    const op = await s.newOperator('ops');
    const a = await creator('flag_a', { live: true });
    await creator('flag_b', { live: true });
    await creator('flag_c', { live: true });
    await s.poll();
    expect(handlesOf(await liveList()).sort()).toEqual(['flag_a', 'flag_b', 'flag_c']);

    expect(
      (await s.call('POST', `${V1}/admin/channels/flag_a/disable`, { token: op })).status,
    ).toBe(200);
    // The flags alone exclude a channel, whatever the stored broadcast says.
    await testDb.db
      .updateTable('users')
      .set({ suspended: true })
      .where('handle', '=', 'flag_b')
      .execute();
    expect(handlesOf(await liveList())).toEqual(['flag_c']);
    expect(a.userId).toBeTruthy();
  });
});

describe('disabled and suspended channels', () => {
  it('shows disabled with no playback and no viewers; heartbeat still 204 (as the mock)', async () => {
    const op = await s.newOperator('ops');
    const owner = await creator('flagged', { title: 'Visible', live: true });
    await s.poll();
    await beat('flagged', VIEWER_A);
    expect(await view('flagged')).toMatchObject({ status: 'live', viewer_count: 1 });

    // Channel flag
    await s.call('POST', `${V1}/admin/channels/flagged/disable`, { token: op });
    expect(await view('flagged')).toMatchObject({
      status: 'disabled',
      viewer_count: 0,
      playback_url: null,
      title: 'Visible',
      rewind: false,
    });
    expect(await liveList()).toEqual([]);
    expect(await search('flagged')).toEqual([]);
    expect((await beat('flagged', VIEWER_B)).status).toBe(204);
    await s.call('POST', `${V1}/admin/channels/flagged/enable`, { token: op });
    expect((await view('flagged')).status).toBe('offline'); // the action ended the broadcast (BD9)
    expect(await search('flagged')).toHaveLength(1);

    // Suspension
    await s.call('POST', `${V1}/admin/users/${owner.userId}/suspend`, { token: op });
    expect((await view('flagged')).status).toBe('disabled');
    expect(await search('flagged')).toEqual([]);
    // Both flags: unsuspending alone does not show the channel.
    await s.call('POST', `${V1}/admin/channels/flagged/disable`, { token: op });
    await s.call('POST', `${V1}/admin/users/${owner.userId}/unsuspend`, { token: op });
    expect((await view('flagged')).status).toBe('disabled');
    await s.call('POST', `${V1}/admin/channels/flagged/enable`, { token: op });
    expect((await view('flagged')).status).toBe('offline');
  });
});

describe('GET /v1/search/channels', () => {
  it('merging the two queries keeps a channel found by both once, as the on-air row (N3)', () => {
    const onAir: { user_id: string; open_state: string | null }[] = [
      { user_id: 'a', open_state: 'live' },
    ];
    const rest = [
      { user_id: 'a', open_state: null }, // went on air between the queries
      { user_id: 'b', open_state: null },
    ];
    expect(mergeSearchRows(onAir, rest)).toEqual([
      { user_id: 'a', open_state: 'live' },
      { user_id: 'b', open_state: null },
    ]);
    expect(mergeSearchRows([], rest)).toEqual(rest);
  });

  it('matches handle, display name and stored title, case-insensitively, after a trim', async () => {
    await creator('aurora', { displayName: 'Aurora Vale', title: 'Northern lights' });
    await creator('pixel_pete', { displayName: 'Pixel Pete', title: 'Speedrun practice' });
    await creator('chef_mia', { displayName: 'Chef Mia' }); // no stored title
    expect(handlesOf(await search('AUR'))).toEqual(['aurora']);
    expect(handlesOf(await search('  aur  '))).toEqual(['aurora']);
    expect(handlesOf(await search('vale'))).toEqual(['aurora']); // display name
    expect(handlesOf(await search('SPEEDRUN'))).toEqual(['pixel_pete']); // title
    expect(handlesOf(await search('mia'))).toEqual(['chef_mia']);
    // The default title ("Chef Mia's live") is not stored, so it never matches.
    expect(await search("mia's live")).toEqual([]);
    expect(await search('zzz')).toEqual([]);
    const hit = (await search('pixel'))[0];
    expect(hit).toEqual({
      handle: 'pixel_pete',
      display_name: 'Pixel Pete',
      title: 'Speedrun practice',
      cover_url: null,
      status: 'offline',
      viewer_count: 0,
      playback_url: null,
      rewind: false,
    });
  });

  it('puts live and reconnecting channels first by viewers, then the others by handle', async () => {
    const mk = async (h: string, live: boolean) => creator(h, { displayName: 'Match', live });
    const c = await mk('m_c', true);
    await mk('m_b', true);
    await mk('m_z', false);
    await mk('m_a', false);
    await mk('m_d', true);
    await s.poll();
    await beat('m_b', newId());
    await beat('m_b', newId());
    await beat('m_d', newId());
    const key = (await s.call('GET', `${V1}/me/channel/stream-key`, { token: c.token })).body
      .stream_key;
    await s.fake.disconnect(key);
    await s.poll();
    const found = await search('match');
    expect(handlesOf(found)).toEqual(['m_b', 'm_d', 'm_c', 'm_a', 'm_z']);
    expect(found.map((x) => x.status)).toEqual([
      'live',
      'live',
      'reconnecting',
      'offline',
      'offline',
    ]);
  });

  it('keeps preparing and disabled channels out and returns at most 50', async () => {
    const op = await s.newOperator('ops');
    await creator('hidden_ch', { displayName: 'Needle' });
    await s.newUser('prep_ch'); // preparing
    await testDb.db
      .updateTable('users')
      .set({ display_name: 'Needle' })
      .where('handle', '=', 'prep_ch')
      .execute();
    await s.call('POST', `${V1}/admin/channels/hidden_ch/disable`, { token: op });
    expect(await search('needle')).toEqual([]);

    for (let i = 0; i < 52; i++)
      await insertChannel(`bulk_${String(i).padStart(2, '0')}`, i % 2 === 0);
    const found = await search('bulk_');
    expect(found).toHaveLength(50);
    // 26 live channels (all with 0 viewers) by handle, then the offline ones by handle
    expect(found[0].handle).toBe('bulk_00');
    expect(found[25].handle).toBe('bulk_50');
    expect(found[25].status).toBe('live');
    expect(found[26]).toMatchObject({ handle: 'bulk_01', status: 'offline' });
    expect(found[49].handle).toBe('bulk_47');
  });

  it('matches %, _ and \\ literally', async () => {
    await creator('under_score', { displayName: 'One' });
    await creator('underxscore', { displayName: 'Two' });
    await creator('pct_real', { displayName: 'Three', title: '100% real' });
    await creator('pct_fake', { displayName: 'Four', title: '100 real' });
    await creator('back_sl', { displayName: 'Five', title: String.raw`back\slash` });
    await creator('back_x', { displayName: 'Six', title: 'backkslash' });
    expect(handlesOf(await search('r_s'))).toEqual(['under_score']);
    expect(handlesOf(await search('0% r'))).toEqual(['pct_real']);
    expect(handlesOf(await search(String.raw`k\s`))).toEqual(['back_sl']);
    expect(await search('%%')).toEqual([]);
    expect(await search('__')).toEqual([]);
  });

  it('needs 2 to 50 characters after the trim', async () => {
    for (const q of ['', ' ', 'a', ' a ', 'x'.repeat(51), ` ${'x'.repeat(51)} `]) {
      const res = await s.call('GET', `${V1}/search/channels?q=${encodeURIComponent(q)}`);
      expect(res.status, JSON.stringify(q)).toBe(400);
      expect(res.body).toMatchObject({ code: 'validation_failed' });
      expect(res.body.errors[0].field).toBe('q');
    }
    expect((await s.call('GET', `${V1}/search/channels`)).status).toBe(400);
    expect(await search('ab')).toEqual([]);
    expect(await search('x'.repeat(50))).toEqual([]);
    expect(await search(` ${'x'.repeat(50)} `)).toEqual([]);
    expect(await search('😀😀')).toEqual([]); // two characters, as the mock counts them
    expect(await search('a\u0000b')).toEqual([]); // no stored text has a NUL
  });
});
