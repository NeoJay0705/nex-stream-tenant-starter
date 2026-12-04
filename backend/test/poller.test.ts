import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pollOnce } from '../src/poller.js';
import { SaasError, type SaasClient } from '../src/saas/index.js';
import { createTestDb, makeServer, type TestDb, type TestServer } from './helpers.js';

const V1 = '/v1';

let testDb: TestDb;
let s: TestServer;
beforeEach(async () => {
  testDb = await createTestDb();
  // Page size 2, so three live channels need two pages.
  s = await makeServer(testDb, { saasPollPageSize: 2 });
});
afterEach(async () => {
  await s.app.close();
  await testDb.drop();
});

const channel = async (handle: string) => (await s.call('GET', `${V1}/channels/${handle}`)).body;
const liveHandles = async (): Promise<string[]> =>
  ((await s.call('GET', `${V1}/channels/live`)).body.data as { handle: string }[]).map(
    (c) => c.handle,
  );
const stored = () => testDb.db.selectFrom('broadcasts').selectAll().orderBy('started_at').execute();
const serverUrlChanged = async (userId: string) =>
  (
    await testDb.db
      .selectFrom('channels')
      .select('server_url_changed')
      .where('user_id', '=', userId)
      .executeTakeFirstOrThrow()
  ).server_url_changed;

/** The poller over a SaaS client whose calls are changed by `patch`. */
const pollWith = (patch: Partial<SaasClient>) =>
  pollOnce({
    config: s.config,
    db: testDb.db,
    saas: { ...s.saas, ...patch },
    clock: () => s.now(),
    log: s.app.log,
  });

describe('poller (BD8, BA5)', () => {
  it('a published channel is live and listed after one poll', async () => {
    const { token } = await s.newCreator('aurora');
    expect((await channel('aurora')).status).toBe('offline');
    const broadcastId = await s.publishAs(token);
    // Nothing is known before the poll: the state arrives only by polling.
    expect((await channel('aurora')).status).toBe('offline');

    const result = await s.poll();
    expect(result).toEqual({ ok: true, listed: 1, reconciled: 0 });
    const view = await channel('aurora');
    expect(view).toMatchObject({ status: 'live', rewind: false, viewer_count: 0 });
    expect(view.playback_url).toMatch(/^http:\/\/localhost:4020\/.+\.m3u8$/);
    expect(await liveHandles()).toEqual(['aurora']);
    const rows = await stored();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      saas_broadcast_id: broadcastId,
      state: 'live',
      renditions: 'source_only',
      ended_at: null,
    });
    const mine = await s.call('GET', `${V1}/me/channel`, { token });
    expect(mine.body.status).toBe('live');
    expect(mine.body.current_broadcast_started_at).not.toBeNull();

    // A second poll changes nothing and does not duplicate the row.
    await s.poll();
    expect(await stored()).toHaveLength(1);
  });

  it('finds three live channels with page size 2 (all pages are read)', async () => {
    for (const h of ['one_ch', 'two_ch', 'three_ch']) {
      const { token } = await s.newCreator(h);
      await s.publishAs(token);
    }
    let listCalls = 0;
    const result = await pollWith({
      listBroadcasts: (params) => {
        listCalls += 1;
        expect(params?.limit).toBe(2);
        return s.saas.listBroadcasts(params);
      },
    });
    expect(result).toMatchObject({ ok: true, listed: 3 });
    // live: 2 pages (2 + 1), interrupted: 1 page
    expect(listCalls).toBe(3);
    expect((await liveHandles()).sort()).toEqual(['one_ch', 'three_ch', 'two_ch']);
  });

  it('disconnect is reconnecting; after the window the channel is offline with ended_at', async () => {
    const { token } = await s.newCreator('aurora');
    await s.publishAs(token);
    await s.poll();
    const key = (await s.call('GET', `${V1}/me/channel/stream-key`, { token })).body.stream_key;
    expect((await s.fake.disconnect(key)).status).toBe(200);
    const disconnectedAt = s.now();

    await s.poll();
    expect(await channel('aurora')).toMatchObject({ status: 'reconnecting' });
    expect((await channel('aurora')).playback_url).not.toBeNull();
    expect(await liveHandles()).toEqual(['aurora']);
    expect((await stored())[0]).toMatchObject({ state: 'interrupted', ended_at: null });

    s.advance(30);
    await s.poll();
    expect(await channel('aurora')).toMatchObject({ status: 'reconnecting' });

    s.advance(31); // 61 s after the disconnect; the window is 60 s
    const result = await s.poll();
    expect(result).toMatchObject({ ok: true, listed: 0, reconciled: 1 });
    const view = await channel('aurora');
    expect(view).toMatchObject({ status: 'offline', playback_url: null, viewer_count: 0 });
    expect(await liveHandles()).toEqual([]);
    const mine = await s.call('GET', `${V1}/me/channel`, { token });
    expect(mine.body.status).toBe('offline');
    expect(mine.body.recent_broadcasts).toHaveLength(1);
    expect(mine.body.recent_broadcasts[0]).toMatchObject({
      state: 'ended',
      ended_at: new Date(disconnectedAt).toISOString(), // the SaaS time, not the poll time
      replay: null,
    });
  });

  it('a reconnect inside the window keeps the same broadcast live again', async () => {
    const { token } = await s.newCreator('aurora');
    const id = await s.publishAs(token);
    await s.poll();
    const key = (await s.call('GET', `${V1}/me/channel/stream-key`, { token })).body.stream_key;
    await s.fake.disconnect(key);
    await s.poll();
    s.advance(10);
    await s.fake.publish(key);
    await s.poll();
    expect(await channel('aurora')).toMatchObject({ status: 'live' });
    const rows = await stored();
    expect(rows.map((r) => [r.saas_broadcast_id, r.state])).toEqual([[id, 'live']]);
  });

  it('server_url_changed stays true for the running broadcast and clears at the next with the new renditions', async () => {
    const { token, userId } = await s.newCreator('aurora');
    await s.publishAs(token);
    await s.poll();
    expect(await serverUrlChanged(userId)).toBe(false);

    const patched = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { quality_mode: 'abr' },
    });
    expect(patched.body.server_url_changed).toBe(true);
    await s.poll();
    await s.poll();
    expect(await serverUrlChanged(userId)).toBe(true); // still the old renditions

    expect((await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).status).toBe(200);
    await s.poll();
    expect(await serverUrlChanged(userId)).toBe(true); // no new broadcast yet

    await s.publishAs(token);
    await s.poll();
    expect(await serverUrlChanged(userId)).toBe(false);
    const rows = await stored();
    expect(rows.map((r) => [r.renditions, r.state])).toEqual([
      ['source_only', 'ended'],
      ['abr', 'live'],
    ]);
    const mine = await s.call('GET', `${V1}/me/channel`, { token });
    expect(mine.body).toMatchObject({ status: 'live', server_url_changed: false });
  });

  it('ignores the broadcasts of a live stream that is not one of our channels', async () => {
    await s.newCreator('ours');
    const foreign = await s.fake.v1('POST', '/live-streams', {});
    expect(foreign.status).toBe(201);
    expect((await s.fake.publish(foreign.body.stream_key)).status).toBe(200);

    const result = await s.poll();
    expect(result).toEqual({ ok: true, listed: 0, reconciled: 0 });
    expect(await stored()).toEqual([]);
    expect(await liveHandles()).toEqual([]);
  });

  it('a stored open broadcast that the SaaS no longer knows (404) ends at the clock time', async () => {
    const { userId } = await s.newCreator('aurora');
    await testDb.db
      .insertInto('broadcasts')
      .values({
        saas_broadcast_id: 'bc_gone',
        channel_user_id: userId,
        state: 'live',
        renditions: 'source_only',
        started_at: new Date(s.now() - 60_000),
      })
      .execute();
    expect(await channel('aurora')).toMatchObject({ status: 'live' });

    const result = await s.poll();
    expect(result).toMatchObject({ ok: true, reconciled: 1 });
    expect((await stored())[0]).toMatchObject({ state: 'ended', ended_at: new Date(s.now()) });
    expect(await channel('aurora')).toMatchObject({ status: 'offline' });
  });

  it('a broadcast that moved between the lists is read, not ended (GET returns its status)', async () => {
    const { token } = await s.newCreator('aurora');
    await s.publishAs(token);
    await s.poll();
    const key = (await s.call('GET', `${V1}/me/channel/stream-key`, { token })).body.stream_key;
    await s.fake.disconnect(key);
    // Both lists come back empty, as if the broadcast moved between the two calls.
    const result = await pollWith({
      listBroadcasts: () => Promise.resolve({ data: [], next_cursor: null }),
    });
    expect(result).toMatchObject({ ok: true, reconciled: 1 });
    expect((await stored())[0]).toMatchObject({ state: 'interrupted', ended_at: null });
    expect(await channel('aurora')).toMatchObject({ status: 'reconnecting' });
  });

  it('a SaaS error during a poll keeps the stored state; the next poll recovers', async () => {
    const { token } = await s.newCreator('aurora');
    await s.publishAs(token);
    await s.poll();
    expect(await channel('aurora')).toMatchObject({ status: 'live' });

    await s.fake.fault('unavailable');
    const failed = await s.poll();
    expect(failed.ok).toBe(false);
    expect(await channel('aurora')).toMatchObject({ status: 'live' });
    expect(await liveHandles()).toEqual(['aurora']);

    // The list works but the single read fails: the open broadcast is kept as it is.
    const readFails = await pollWith({
      listBroadcasts: () => Promise.resolve({ data: [], next_cursor: null }),
      getBroadcast: () => Promise.reject(new SaasError('network', null, null, 'down')),
    });
    expect(readFails.ok).toBe(false);
    expect((await stored())[0]).toMatchObject({ state: 'live', ended_at: null });

    await s.fake.fault('none');
    expect((await s.poll()).ok).toBe(true);
    expect(await channel('aurora')).toMatchObject({ status: 'live' });
  });

  it('does not undo a broadcast that an action ended, even from a list read before it', async () => {
    const { token } = await s.newCreator('aurora');
    const id = await s.publishAs(token);
    const staleList = await s.saas.listBroadcasts({ status: 'live' });
    expect(staleList.data.map((b) => b.id)).toEqual([id]);
    await s.poll();

    expect((await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).status).toBe(200);
    const result = await pollWith({
      listBroadcasts: (params) =>
        Promise.resolve(params?.status === 'live' ? staleList : { data: [], next_cursor: null }),
    });
    expect(result.ok).toBe(true);
    expect((await stored())[0]).toMatchObject({ state: 'ended' });
    expect((await stored())[0]?.ended_at).not.toBeNull();
    expect(await channel('aurora')).toMatchObject({ status: 'offline' });
  });

  it('stores what the SaaS says when it still reports an locally ended broadcast open', async () => {
    const { token, userId } = await s.newCreator('aurora');
    const id = await s.publishAs(token);
    await s.poll();
    await testDb.db
      .updateTable('broadcasts')
      .set({ state: 'ended', ended_at: new Date(s.now()) })
      .where('saas_broadcast_id', '=', id)
      .execute();
    expect(await channel('aurora')).toMatchObject({ status: 'offline' });

    await s.poll();
    expect(await channel('aurora')).toMatchObject({ status: 'live' });
    expect((await stored())[0]).toMatchObject({ state: 'live', ended_at: null });
    expect(await serverUrlChanged(userId)).toBe(false);
  });

  describe('a broadcast the list reports on a channel disabled meanwhile (N5)', () => {
    const staleLive = (list: Awaited<ReturnType<SaasClient['listBroadcasts']>>) => ({
      listBroadcasts: (params?: { status?: string }) =>
        Promise.resolve(params?.status === 'live' ? list : { data: [], next_cursor: null }),
    });
    const notFound = () => Promise.reject(new SaasError('http', 404, null, 'gone'));

    it.each([
      ['the channel is disabled', 'disable'],
      ['the owner is suspended', 'suspend'],
    ])('%s: the poll stores what the SaaS reports now, not the stale live row', async (_n, how) => {
      const { token, userId } = await s.newCreator('aurora');
      const op = await s.newOperator();
      await s.publishAs(token);
      const stale = await s.saas.listBroadcasts({ status: 'live' });
      expect(stale.data).toHaveLength(1);
      const path = how === 'disable' ? 'channels/aurora/disable' : `users/${userId}/suspend`;
      expect((await s.call('POST', `${V1}/admin/${path}`, { token: op })).status).toBe(200);

      const result = await pollWith(staleLive(stale));
      expect(result.ok).toBe(true);
      expect((await stored()).map((r) => r.state)).toEqual(['ended']); // not the stale 'live'
      expect(await liveHandles()).toEqual([]);
    });

    it('the SaaS no longer knows it (404): nothing is inserted and the poll is ok', async () => {
      const { token } = await s.newCreator('aurora');
      const op = await s.newOperator();
      await s.publishAs(token);
      const stale = await s.saas.listBroadcasts({ status: 'live' });
      await s.call('POST', `${V1}/admin/channels/aurora/disable`, { token: op });
      const result = await pollWith({ ...staleLive(stale), getBroadcast: notFound });
      expect(result.ok).toBe(true);
      expect(await stored()).toEqual([]);
    });

    it('an enabled channel still stores the list row without another read', async () => {
      const { token } = await s.newCreator('aurora');
      await s.publishAs(token);
      const result = await pollWith({
        getBroadcast: () => Promise.reject(new SaasError('network', null, null, 'must not read')),
      });
      expect(result).toMatchObject({ ok: true, listed: 1 });
      expect((await stored())[0]).toMatchObject({ state: 'live' });
    });
  });

  it('the creator view has no current broadcast on a disabled channel (N5)', async () => {
    const { token, userId } = await s.newCreator('aurora');
    await testDb.db
      .insertInto('broadcasts')
      .values({
        saas_broadcast_id: 'bc_open',
        channel_user_id: userId,
        state: 'live',
        renditions: 'source_only',
        started_at: new Date(s.now() - 60_000),
      })
      .execute();
    const live = await s.call('GET', `${V1}/me/channel`, { token });
    expect(live.body.status).toBe('live');
    expect(live.body.current_broadcast_started_at).not.toBeNull();
    await testDb.db.updateTable('channels').set({ disabled: true }).execute();
    const off = await s.call('GET', `${V1}/me/channel`, { token });
    expect(off.body).toMatchObject({ status: 'disabled', current_broadcast_started_at: null });
  });

  describe('a broadcast ended locally while the list still says open (N8, BD9)', () => {
    const endLocally = async (id: string) => {
      const endedAt = new Date(s.now() - 5_000);
      await testDb.db
        .updateTable('broadcasts')
        .set({ state: 'ended', ended_at: endedAt })
        .where('saas_broadcast_id', '=', id)
        .execute();
      return endedAt;
    };

    it('the re-read is 404: the stored row is unchanged and the poll is not failed', async () => {
      const { token } = await s.newCreator('aurora');
      const id = await s.publishAs(token);
      await s.poll();
      const endedAt = await endLocally(id);
      const result = await pollWith({
        getBroadcast: () => Promise.reject(new SaasError('http', 404, null, 'gone')),
      });
      expect(result.ok).toBe(true);
      expect((await stored())[0]).toMatchObject({ state: 'ended', ended_at: endedAt });
    });

    it('the re-read is ended: the local ended_at is kept', async () => {
      const { token } = await s.newCreator('aurora');
      const id = await s.publishAs(token);
      await s.poll();
      const endedAt = await endLocally(id);
      const real = await s.saas.getBroadcast(id);
      const result = await pollWith({
        getBroadcast: () =>
          Promise.resolve({ ...real, status: 'ended', ended_at: new Date(s.now()).toISOString() }),
      });
      expect(result.ok).toBe(true);
      expect((await stored())[0]).toMatchObject({ state: 'ended', ended_at: endedAt });
    });
  });

  it('an account deleted while its broadcast is open leaves no row and no error', async () => {
    const { token } = await s.newCreator('aurora');
    await s.publishAs(token);
    await s.poll();
    const del = await s.call('POST', `${V1}/me/delete`, {
      token,
      body: { password: 'Sup3r-secret-pw' },
    });
    expect(del.status).toBe(204);
    expect((await s.poll()).ok).toBe(true);
    expect(await stored()).toEqual([]);
    expect((await channel('aurora')).status).toBe(404);
  });
});
