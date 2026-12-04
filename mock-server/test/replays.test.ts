import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Domain, User } from '../src/domain.js';
import { DEMO_PASSWORD, makeServer, PASSWORD, type TestServer } from './helpers.js';

const V1 = '/v1';

interface ReplayBody {
  id: string;
  handle: string;
  display_name: string;
  title: string | null;
  started_at: string;
  duration_secs: number;
  state: string;
  playback_url: string | null;
  chat_replay_url: string | null;
}

const chatter = (u: User) => ({
  userId: u.id,
  displayName: u.displayName,
  role: 'viewer' as const,
});

/** Starts a broadcast of `secs` seconds (mock clock) and ends it through the owner's API. */
async function broadcast(s: TestServer, handle: string, token: string, secs: number) {
  expect((await s.setState(handle, 'live')).status).toBe(200);
  await s.advance(secs);
  const res = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
  expect(res.status).toBe(200);
  return res.body.recent_broadcasts[0] as { replay: { id: string; state: string } | null };
}

function roomOf(s: TestServer, handle: string) {
  const ch = s.domain.channels.get(handle);
  if (!ch) throw new Error(`no channel ${handle}`);
  return ch;
}

function messageIds(domain: Domain): Set<string> {
  return new Set([...domain.messages.values()].flat().map((m) => m.id));
}

describe('B2: replay lifecycle (E7)', () => {
  it('a broadcast shorter than 2 s has no replay; its messages are dropped', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    await s.setState('streamer', 'live');
    const ch = roomOf(s, 'streamer');
    const b = s.domain.openBroadcast(ch);
    s.domain.postMessage(ch, chatter(s.domain.userByHandle('streamer') as User), 'short');
    expect(s.domain.messages.get(b?.id ?? '')).toHaveLength(1);
    const row = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(row.body.recent_broadcasts[0]).toMatchObject({ state: 'ended', replay: null });
    expect(s.domain.messages.has(b?.id ?? '')).toBe(false);
    const mine = await s.call('GET', `${V1}/me/channel/replays`, { token });
    expect(mine.body.data).toHaveLength(2); // the two seeded ones only
    await s.app.close();
  });

  it('processing → ready after 5 s on the mock clock; failed only via the dev route', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const row = await broadcast(s, 'streamer', token, 2);
    expect(row.replay).toMatchObject({ state: 'processing' });
    const id = row.replay?.id ?? '';

    const mine = await s.call('GET', `${V1}/me/channel/replays`, { token });
    expect(mine.body.data[0]).toMatchObject({
      id,
      state: 'processing',
      duration_secs: 2,
      playback_url: null,
      chat_replay_url: null,
    });
    // Not public while processing.
    expect((await s.call('GET', `${V1}/replays/${id}`)).status).toBe(404);
    const publicIds = (await s.call('GET', `${V1}/channels/streamer/replays`)).body.data.map(
      (r: ReplayBody) => r.id,
    );
    expect(publicIds).not.toContain(id);

    await s.advance(4);
    expect((await s.call('GET', `${V1}/replays/${id}`)).status).toBe(404);
    await s.advance(1);
    const ready = await s.call('GET', `${V1}/replays/${id}`);
    expect(ready.status).toBe(200);
    expect(ready.body).toMatchObject({
      id,
      handle: 'streamer',
      display_name: 'Demo Streamer',
      state: 'ready',
      playback_url: `/media/hls/replays/${id}.m3u8`,
      chat_replay_url: `/chat/replays/${id}/messages`,
    });
    const dash = await s.call('GET', `${V1}/me/channel`, { token });
    expect(dash.body.recent_broadcasts[0].replay).toEqual({ id, state: 'ready' });

    // failed via the dev route; the clock never turns it ready
    const failed = await s.call('POST', `/dev/replays/${id}/state`, { body: { state: 'failed' } });
    expect(failed.status).toBe(200);
    await s.advance(60);
    expect((await s.call('GET', `${V1}/replays/${id}`)).status).toBe(404);
    const mine2 = await s.call('GET', `${V1}/me/channel/replays`, { token });
    expect(mine2.body.data[0]).toMatchObject({ id, state: 'failed', playback_url: null });
    expect(
      (await s.call('GET', `${V1}/me/channel`, { token })).body.recent_broadcasts[0].replay,
    ).toEqual({
      id,
      state: 'failed',
    });
    // and back to ready
    await s.call('POST', `/dev/replays/${id}/state`, { body: { state: 'ready' } });
    expect((await s.call('GET', `${V1}/replays/${id}`)).status).toBe(200);

    // dev route input
    expect(
      (await s.call('POST', `/dev/replays/${id}/state`, { body: { state: 'x' } })).status,
    ).toBe(400);
    expect(
      (await s.call('POST', '/dev/replays/nope/state', { body: { state: 'ready' } })).status,
    ).toBe(404);
    const list = await s.call('GET', '/dev/replays');
    expect(list.body).toContainEqual({ id, handle: 'streamer', state: 'ready' });
    await s.app.close();
  });

  it('a processing replay turns ready on its own after 5 s without any dev call', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const row = await broadcast(s, 'streamer', token, 4);
    await s.advance(5);
    const mine = await s.call('GET', `${V1}/me/channel/replays`, { token });
    expect(mine.body.data[0]).toMatchObject({
      id: row.replay?.id,
      state: 'ready',
      duration_secs: 4,
    });
    await s.app.close();
  });

  it('save_replays applies at the next broadcast start only', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', `${V1}/me/channel`, { token })).body.save_replays).toBe(true);

    // Turned off during a recorded broadcast: this broadcast is still recorded.
    await s.setState('streamer', 'live');
    expect((await s.call('GET', `${V1}/channels/streamer`)).body.rewind).toBe(true);
    const off = await s.call('PATCH', `${V1}/me/channel`, { token, body: { save_replays: false } });
    expect(off.body.save_replays).toBe(false);
    expect((await s.call('GET', `${V1}/channels/streamer`)).body.rewind).toBe(true);
    await s.advance(2);
    const first = (await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).body
      .recent_broadcasts[0];
    expect(first.replay).toMatchObject({ state: 'processing' });

    // The next broadcast is not recorded, whatever happens to the flag while it runs.
    await s.setState('streamer', 'live');
    const pub = await s.call('GET', `${V1}/channels/streamer`);
    expect(pub.body).toMatchObject({
      rewind: false,
      playback_url: '/media/hls/live/streamer.m3u8',
    });
    await s.call('PATCH', `${V1}/me/channel`, { token, body: { save_replays: true } });
    expect((await s.call('GET', `${V1}/channels/streamer`)).body.rewind).toBe(false);
    const ch = roomOf(s, 'streamer');
    const b = s.domain.openBroadcast(ch);
    s.domain.postMessage(ch, chatter(s.domain.userByHandle('streamer') as User), 'gone soon');
    await s.advance(10);
    const second = (await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).body
      .recent_broadcasts[0];
    expect(second.replay).toBeNull();
    expect(s.domain.messages.has(b?.id ?? '')).toBe(false);

    // And the one after that is recorded again.
    await s.setState('streamer', 'live');
    expect((await s.call('GET', `${V1}/channels/streamer`)).body.rewind).toBe(true);
    await s.app.close();
  });

  it('rewind is false and live playback_url is MOCK_HLS_URL when it is set; replays stay local', async () => {
    const s = await makeServer({ config: { hlsUrl: 'https://cdn.example.com/x.m3u8' } });
    const live = await s.call('GET', `${V1}/channels/aurora`);
    expect(live.body).toMatchObject({
      rewind: false,
      playback_url: 'https://cdn.example.com/x.m3u8',
    });
    const replays = await s.call('GET', `${V1}/channels/aurora/replays`);
    expect(replays.body.data[0].playback_url).toMatch(/^\/media\/hls\/replays\//);
    expect((await s.call('GET', `${V1}/channels/trail_ben`)).body).toMatchObject({
      rewind: false,
      playback_url: null,
    });
    await s.app.close();
  });
});

describe('B2: seed (design §4)', () => {
  it('every seeded channel has 2–3 ready replays of 20–60 min with chat messages', async () => {
    const s = await makeServer();
    for (const handle of [
      'streamer',
      'aurora',
      'pixel_pete',
      'chef_mia',
      'lofi_luna',
      'trail_ben',
      'synth_sam',
      'quiet_kai',
      'retro_rita',
    ]) {
      const res = await s.call('GET', `${V1}/channels/${handle}/replays`);
      expect(res.status, handle).toBe(200);
      const data = res.body.data as ReplayBody[];
      expect(data.length, handle).toBeGreaterThanOrEqual(2);
      expect(data.length, handle).toBeLessThanOrEqual(3);
      const starts = data.map((r) => r.started_at);
      expect(starts).toEqual([...starts].sort().reverse()); // newest first
      for (const r of data) {
        expect(r.state).toBe('ready');
        expect(r.duration_secs).toBeGreaterThanOrEqual(20 * 60);
        expect(r.duration_secs).toBeLessThanOrEqual(60 * 60);
        const stored = s.domain.replays.get(r.id);
        const msgs = s.domain.messages.get(stored?.broadcastId ?? '') ?? [];
        expect(msgs.length).toBeGreaterThanOrEqual(20);
        const offsets = msgs.map((m) => m.offsetMs);
        expect(offsets).toEqual([...offsets].sort((a, b) => a - b));
        expect(Math.max(...offsets)).toBeLessThan(r.duration_secs * 1000);
        expect(Math.max(...offsets)).toBeGreaterThan((r.duration_secs * 1000) / 2); // spread out
      }
    }
    const flags: Record<string, boolean> = {};
    for (const c of s.domain.channels.values()) flags[c.handle] = c.saveReplays;
    expect(flags).toMatchObject({
      aurora: true,
      pixel_pete: true,
      chef_mia: true,
      lofi_luna: false,
    });
    await s.app.close();
  });

  it('/dev/reset clears replays, messages, bans and chat tokens and re-seeds', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const seededReplays = s.domain.replays.size;
    await broadcast(s, 'streamer', token, 4);
    const victim = s.domain.userByHandle('aurora') as User;
    await s.call('PUT', `${V1}/me/channel/chat/bans/${victim.id}`, { token });
    await s.call('POST', `${V1}/channels/aurora/chat-token`);
    expect(s.domain.replays.size).toBe(seededReplays + 1);
    expect(s.domain.bans.size).toBe(1);
    expect(s.domain.chatTokens.size).toBe(1);
    await s.call('POST', '/dev/reset');
    expect(s.domain.replays.size).toBe(seededReplays);
    expect(s.domain.bans.size).toBe(0);
    expect(s.domain.chatTokens.size).toBe(0);
    const again = await s.login('streamer@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', `${V1}/me/channel/chat/bans`, { token: again })).body.data).toEqual(
      [],
    );
    expect(
      (await s.call('GET', `${V1}/me/channel/replays`, { token: again })).body.data,
    ).toHaveLength(2);
    await s.app.close();
  });

  it('the /dev page lists replays with buttons for the state route', async () => {
    const s = await makeServer();
    const page = await s.app.inject({ method: 'GET', url: '/dev' });
    expect(page.body).toContain('/dev/replays');
    expect(page.body).toContain("'ready', 'failed'");
    await s.app.close();
  });
});

describe('B2: disabled and suspended hide replays and the chat token', () => {
  it('disabled channel and suspended owner: 404 on public replay routes and chat-token', async () => {
    const s = await makeServer();
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const replayId = (await s.call('GET', `${V1}/channels/trail_ben/replays`)).body.data[0].id;
    const visible = async () => ({
      list: (await s.call('GET', `${V1}/channels/trail_ben/replays`)).status,
      one: (await s.call('GET', `${V1}/replays/${replayId}`)).status,
      token: (await s.call('POST', `${V1}/channels/trail_ben/chat-token`)).status,
    });
    expect(await visible()).toEqual({ list: 200, one: 200, token: 200 });

    await s.call('POST', `${V1}/admin/channels/trail_ben/disable`, { token: op });
    expect(await visible()).toEqual({ list: 404, one: 404, token: 404 });
    await s.call('POST', `${V1}/admin/channels/trail_ben/enable`, { token: op });
    expect(await visible()).toEqual({ list: 200, one: 200, token: 200 });

    const userId = (s.domain.userByHandle('trail_ben') as User).id;
    await s.call('POST', `${V1}/admin/users/${userId}/suspend`, { token: op });
    expect(await visible()).toEqual({ list: 404, one: 404, token: 404 });
    await s.call('POST', `${V1}/admin/users/${userId}/unsuspend`, { token: op });
    expect(await visible()).toEqual({ list: 200, one: 200, token: 200 });

    // unknown handle and unknown replay
    expect((await s.call('GET', `${V1}/channels/nobody/replays`)).status).toBe(404);
    expect((await s.call('POST', `${V1}/channels/nobody/chat-token`)).status).toBe(404);
    expect((await s.call('GET', `${V1}/replays/nope`)).status).toBe(404);
    await s.app.close();
  });

  it('preparing channels have no replays and no chat token', async () => {
    const s = await makeServer({ config: { failChannelCreate: true } });
    const mail = await s.mail('unverified@example.com', 'verify');
    await s.call('POST', `${V1}/auth/verify-email`, { body: { token: mail.token } });
    expect((await s.call('GET', `${V1}/channels/newbie/replays`)).status).toBe(404);
    expect((await s.call('POST', `${V1}/channels/newbie/chat-token`)).status).toBe(404);
    await s.app.close();
  });
});

describe('B2: cascades', () => {
  it('replay deletion removes its messages and media; only the owner can delete', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hls-'));
    for (let i = 0; i < 3; i++) writeFileSync(join(dir, `seg_00${i}.ts`), 'x');
    const s = await makeServer({ config: { hlsDir: dir } });
    try {
      const token = await s.login('streamer@example.com', DEMO_PASSWORD);
      const other = await s.login('aurora@example.com', DEMO_PASSWORD);
      const mine = (await s.call('GET', `${V1}/me/channel/replays`, { token })).body
        .data as ReplayBody[];
      const target = mine[0] as ReplayBody;
      const bid = s.domain.replays.get(target.id)?.broadcastId ?? '';
      const msgId = s.domain.messages.get(bid)?.[0]?.id ?? '';
      expect(msgId).not.toBe('');
      const media = () => s.app.inject({ method: 'GET', url: target.playback_url as string });
      expect((await media()).statusCode).toBe(200);

      expect(
        (await s.call('DELETE', `${V1}/me/channel/replays/${target.id}`, { token: other })).status,
      ).toBe(404);
      expect((await s.call('DELETE', `${V1}/me/channel/replays/nope`, { token })).status).toBe(404);
      expect(
        (await s.call('DELETE', `${V1}/me/channel/replays/${target.id}`, { token })).status,
      ).toBe(204);

      expect(s.domain.messages.has(bid)).toBe(false);
      expect(messageIds(s.domain).has(msgId)).toBe(false);
      expect(
        (await s.call('DELETE', `${V1}/me/channel/chat/messages/${msgId}`, { token })).status,
      ).toBe(404);
      expect((await s.call('GET', `${V1}/replays/${target.id}`)).status).toBe(404);
      expect((await media()).statusCode).toBe(404);
      expect(
        (await s.call('DELETE', `${V1}/me/channel/replays/${target.id}`, { token })).status,
      ).toBe(404);
      const rows = (await s.call('GET', `${V1}/me/channel`, { token })).body.recent_broadcasts;
      expect(rows.filter((r: { replay: unknown }) => r.replay === null)).toHaveLength(1);
    } finally {
      await s.app.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('deleteChatMessage: only messages of the caller’s room', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const aurora = roomOf(s, 'aurora');
    const foreign = s.domain.postMessage(
      aurora,
      chatter(s.domain.userByHandle('streamer') as User),
      'hi',
    );
    expect(
      (await s.call('DELETE', `${V1}/me/channel/chat/messages/${foreign?.id}`, { token })).status,
    ).toBe(404);
    expect((await s.call('DELETE', `${V1}/me/channel/chat/messages/nope`, { token })).status).toBe(
      404,
    );
    const auroraToken = await s.login('aurora@example.com', DEMO_PASSWORD);
    expect(
      (
        await s.call('DELETE', `${V1}/me/channel/chat/messages/${foreign?.id}`, {
          token: auroraToken,
        })
      ).status,
    ).toBe(204);
    await s.app.close();
  });

  it('account deletion: replays, own-room messages, own messages elsewhere and ban entries', async () => {
    const s = await makeServer();
    const gone = await s.newStreamer('gone_user');
    const goneUser = s.domain.userByHandle('gone_user') as User;
    const goneRoom = roomOf(s, 'gone_user');
    const fan = await s.newStreamer('fan_user');
    const fanUser = s.domain.userByHandle('fan_user') as User;

    // gone_user records a broadcast with a message from the fan.
    await s.setState('gone_user', 'live');
    const goneBroadcast = s.domain.openBroadcast(goneRoom);
    const inOwnRoom = s.domain.postMessage(goneRoom, chatter(fanUser), 'hello gone')?.id ?? '';
    await s.advance(4);
    await s.call('POST', `${V1}/me/channel/end-broadcast`, { token: gone });
    const goneReplay = (await s.call('GET', `${V1}/me/channel/replays`, { token: gone })).body
      .data[0] as ReplayBody;
    // gone_user's message in aurora's live room, and a ban entry in the fan's room.
    const inAurora =
      s.domain.postMessage(roomOf(s, 'aurora'), chatter(goneUser), 'visitor')?.id ?? '';
    const keepInAurora =
      s.domain.postMessage(roomOf(s, 'aurora'), chatter(fanUser), 'stays')?.id ?? '';
    await s.call('PUT', `${V1}/me/channel/chat/bans/${goneUser.id}`, { token: fan });
    // The fan banned gone_user; gone_user banned nobody. Add a ban in gone_user's own room too.
    await s.call('PUT', `${V1}/me/channel/chat/bans/${fanUser.id}`, { token: gone });
    const seededBefore = s.domain.replays.size;

    const del = await s.call('POST', `${V1}/me/delete`, {
      token: gone,
      body: { password: PASSWORD },
    });
    expect(del.status).toBe(204);

    expect(s.domain.replays.size).toBe(seededBefore - 1);
    expect((await s.call('GET', `${V1}/replays/${goneReplay.id}`)).status).toBe(404);
    expect(
      (await s.call('GET', '/dev/replays')).body.map((r: { id: string }) => r.id),
    ).not.toContain(goneReplay.id);
    expect(s.domain.messages.has(goneBroadcast?.id ?? '')).toBe(false);
    const ids = messageIds(s.domain);
    expect(ids.has(inOwnRoom)).toBe(false);
    expect(ids.has(inAurora)).toBe(false);
    expect(ids.has(keepInAurora)).toBe(true);
    expect(s.domain.bans.get(roomOf(s, 'fan_user').id)?.has(goneUser.id) ?? false).toBe(false);
    expect((await s.call('GET', `${V1}/me/channel/chat/bans`, { token: fan })).body.data).toEqual(
      [],
    );
    expect([...s.domain.bans.keys()]).not.toContain(goneRoom.id);
    // Moderation on a message of the deleted room: gone with the account (aurora cannot find it either).
    const auroraToken = await s.login('aurora@example.com', DEMO_PASSWORD);
    expect(
      (await s.call('DELETE', `${V1}/me/channel/chat/messages/${inAurora}`, { token: auroraToken }))
        .status,
    ).toBe(404);
    await s.app.close();
  });

  it('deleting a seeded account removes its messages from other channels’ chat replays', async () => {
    const s = await makeServer();
    const token = await s.login('pixel_pete@example.com', DEMO_PASSWORD);
    const user = s.domain.userByHandle('pixel_pete') as User;
    const all = () => [...s.domain.messages.values()].flat();
    expect(all().some((m) => m.userId === user.id)).toBe(true);
    const mineReplay = (await s.call('GET', `${V1}/channels/pixel_pete/replays`)).body.data[0];
    expect(
      (await s.call('POST', `${V1}/me/delete`, { token, body: { password: DEMO_PASSWORD } }))
        .status,
    ).toBe(204);
    expect(all().some((m) => m.userId === user.id)).toBe(false);
    expect(all().length).toBeGreaterThan(0);
    expect((await s.call('GET', `${V1}/replays/${mineReplay.id}`)).status).toBe(404);
    expect((await s.call('GET', `${V1}/channels/pixel_pete/replays`)).status).toBe(404);
    await s.app.close();
  });
});

describe('B2: search (R11)', () => {
  const search = async (s: TestServer, q: string) =>
    s.call('GET', `${V1}/search/channels?q=${encodeURIComponent(q)}`);
  const handles = (res: { body: { data: { handle: string }[] } }) =>
    res.body.data.map((c) => c.handle);

  it('matches handle, display name and stored title, case-insensitively', async () => {
    const s = await makeServer();
    expect(handles(await search(s, 'AURO'))).toEqual(['aurora']); // handle + display name
    expect(handles(await search(s, 'vale'))).toEqual(['aurora']); // display name only
    expect(handles(await search(s, 'tromsø'))).toEqual(['aurora']); // title only
    expect(handles(await search(s, 'Retro'))).toEqual(['retro_rita']); // name; title too
    expect(handles(await search(s, 'speedrun'))).toEqual(['pixel_pete']);
    // chef_mia has no stored title: the default title never matches
    expect(handles(await search(s, 'default'))).toEqual([]);
    expect(handles(await search(s, 'chef'))).toEqual(['chef_mia']);
    const res = await search(s, '  aurora  '); // trimmed
    expect(res.body.next_cursor).toBeNull();
    expect(res.body.data[0]).toMatchObject({ handle: 'aurora', rewind: true });
    await s.app.close();
  });

  it('orders live and reconnecting by viewers first, then offline by handle', async () => {
    const s = await makeServer();
    // All channels match through the stored title; make the viewers distinct.
    for (const c of s.domain.channels.values())
      if (c.simulatedViewers !== null) c.title = 'zzmatch';
    roomOf(s, 'chef_mia').simulatedViewers = 5000;
    roomOf(s, 'pixel_pete').simulatedViewers = 100;
    await s.setState('chef_mia', 'reconnecting');
    const res = await search(s, 'zzmatch');
    const data = res.body.data as { handle: string; status: string; viewer_count: number }[];
    const live = data.filter((c) => c.status !== 'offline');
    expect(live.map((c) => c.handle).slice(0, 2)).toEqual(['chef_mia', 'aurora']);
    const firstOffline = data.findIndex((c) => c.status === 'offline');
    expect(data.slice(0, firstOffline).every((c) => c.status !== 'offline')).toBe(true);
    expect(data.slice(firstOffline).every((c) => c.status === 'offline')).toBe(true);
    const counts = live.map((c) => c.viewer_count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    const offline = data.slice(firstOffline).map((c) => c.handle);
    expect(offline).toEqual([...offline].sort());
    expect(data.length).toBeLessThanOrEqual(50);
    await s.app.close();
  });

  it('excludes preparing and disabled channels (and suspended owners)', async () => {
    const s = await makeServer({ config: { failChannelCreate: true } });
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const mail = await s.mail('unverified@example.com', 'verify');
    await s.call('POST', `${V1}/auth/verify-email`, { body: { token: mail.token } });
    expect(handles(await search(s, 'newbie'))).toEqual([]); // preparing
    await s.call('POST', `${V1}/admin/channels/synth_sam/disable`, { token: op });
    expect(handles(await search(s, 'synth'))).toEqual([]);
    await s.call('POST', `${V1}/admin/channels/synth_sam/enable`, { token: op });
    expect(handles(await search(s, 'synth'))).toEqual(['synth_sam']);
    await s.call(
      'POST',
      `${V1}/admin/users/${(s.domain.userByHandle('synth_sam') as User).id}/suspend`,
      {
        token: op,
      },
    );
    expect(handles(await search(s, 'synth'))).toEqual([]);
    await s.app.close();
  });

  it('400 validation_failed under 2 chars after trim, over 50, or without q', async () => {
    const s = await makeServer();
    for (const q of ['', 'a', '  a  ', '   ', 'x'.repeat(51)]) {
      const res = await search(s, q);
      expect(res.status, JSON.stringify(q)).toBe(400);
      expect(res.body.code).toBe('validation_failed');
      expect(res.body.errors[0].field).toBe('q');
    }
    expect((await s.call('GET', `${V1}/search/channels`)).status).toBe(400);
    expect((await search(s, 'ab')).status).toBe(200);
    expect((await search(s, 'x'.repeat(50))).status).toBe(200);
    expect((await search(s, ` ${'x'.repeat(50)} `)).status).toBe(200); // the limit is after the trim
    await s.app.close();
  });
});

describe('B2: reserved handle, bans, paging', () => {
  it('the handle live is reserved: 409 handle_taken in any case', async () => {
    const s = await makeServer();
    for (const handle of ['live', 'Live', 'LIVE']) {
      const res = await s.call('POST', `${V1}/auth/signup`, {
        body: {
          email: `${handle}@example.com`,
          password: PASSWORD,
          handle,
          display_name: 'L',
          locale: 'en',
        },
      });
      expect(res.status, handle).toBe(409);
      expect(res.body.code).toBe('handle_taken');
    }
    expect((await s.call('GET', `${V1}/channels/live`)).body.data).toHaveLength(4);
    await s.app.close();
  });

  it('ban: self is 400, unknown user 404, idempotent; unban idempotent; list newest first', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const me = s.domain.userByHandle('streamer') as User;
    const a = s.domain.userByHandle('aurora') as User;
    const b = s.domain.userByHandle('chef_mia') as User;
    const self = await s.call('PUT', `${V1}/me/channel/chat/bans/${me.id}`, { token });
    expect(self.status).toBe(400);
    expect(self.body.code).toBe('validation_failed');
    expect((await s.call('PUT', `${V1}/me/channel/chat/bans/nope`, { token })).status).toBe(404);
    expect((await s.call('DELETE', `${V1}/me/channel/chat/bans/nope`, { token })).status).toBe(404);

    expect((await s.call('PUT', `${V1}/me/channel/chat/bans/${a.id}`, { token })).status).toBe(204);
    await s.advance(1);
    expect((await s.call('PUT', `${V1}/me/channel/chat/bans/${b.id}`, { token })).status).toBe(204);
    await s.advance(1);
    expect((await s.call('PUT', `${V1}/me/channel/chat/bans/${a.id}`, { token })).status).toBe(204); // idempotent
    const list = await s.call('GET', `${V1}/me/channel/chat/bans`, { token });
    expect(list.body.data.map((x: { user_id: string }) => x.user_id)).toEqual([b.id, a.id]);
    expect(list.body.data[0].display_name).toBe('Chef Mia');
    expect(s.domain.isBanned(roomOf(s, 'streamer'), a.id)).toBe(true);
    expect(s.domain.isBanned(roomOf(s, 'aurora'), a.id)).toBe(false); // per room

    expect((await s.call('DELETE', `${V1}/me/channel/chat/bans/${a.id}`, { token })).status).toBe(
      204,
    );
    expect((await s.call('DELETE', `${V1}/me/channel/chat/bans/${a.id}`, { token })).status).toBe(
      204,
    );
    expect(
      (await s.call('GET', `${V1}/me/channel/chat/bans`, { token })).body.data.map(
        (x: { user_id: string }) => x.user_id,
      ),
    ).toEqual([b.id]);

    // auth and role rules
    expect((await s.call('GET', `${V1}/me/channel/chat/bans`)).status).toBe(401);
    const unverified = await s.login('unverified@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', `${V1}/me/channel/chat/bans`, { token: unverified })).status).toBe(
      403,
    );
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', `${V1}/me/channel/replays`, { token: op })).status).toBe(404);
    await s.app.close();
  });

  it('replay lists and ban lists page by 20 with cursors; an invalid cursor is 400', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const ch = roomOf(s, 'streamer');
    // 27 more ready replays (synthetic) → 29 in total, 20 + 9.
    for (let i = 0; i < 27; i++) {
      const id = `bulk-${String(i).padStart(2, '0')}`;
      s.domain.replays.set(id, {
        id,
        handle: 'streamer',
        channelId: ch.id,
        broadcastId: `bulk-b-${i}`,
        title: null,
        startedAt: s.domain.now - 3600_000 - i * 60_000,
        durationSecs: 60,
        state: 'ready',
        readyAt: 0,
      });
    }
    const page1 = await s.call('GET', `${V1}/channels/streamer/replays`);
    expect(page1.body.data).toHaveLength(20);
    expect(page1.body.next_cursor).toEqual(expect.any(String));
    const page2 = await s.call(
      'GET',
      `${V1}/channels/streamer/replays?cursor=${encodeURIComponent(page1.body.next_cursor)}`,
    );
    expect(page2.body.data).toHaveLength(9);
    expect(page2.body.next_cursor).toBeNull();
    const ids = [...page1.body.data, ...page2.body.data].map((r: ReplayBody) => r.id);
    expect(new Set(ids).size).toBe(29);
    const starts = [...page1.body.data, ...page2.body.data].map((r: ReplayBody) => r.started_at);
    expect(starts).toEqual([...starts].sort().reverse());
    const mine = await s.call('GET', `${V1}/me/channel/replays`, { token });
    expect(mine.body.data).toHaveLength(20);
    expect(mine.body.next_cursor).not.toBeNull();
    for (const url of [
      `${V1}/channels/streamer/replays?cursor=%21%21`,
      `${V1}/me/channel/replays?cursor=bm9wZQ`,
      `${V1}/me/channel/chat/bans?cursor=x`,
    ]) {
      const bad = await s.call('GET', url, { token });
      expect(bad.status, url).toBe(400);
      expect(bad.body.errors[0].field).toBe('cursor');
    }

    // Bans: 21 synthetic users.
    for (let i = 0; i < 21; i++) {
      const id = `ban-user-${String(i).padStart(2, '0')}`;
      s.domain.users.set(id, { ...(s.domain.userByHandle('aurora') as User), id, handle: null });
      s.domain.bansOf(ch).set(id, { userId: id, bannedAt: 1000 + i });
    }
    const bans1 = await s.call('GET', `${V1}/me/channel/chat/bans`, { token });
    expect(bans1.body.data).toHaveLength(20);
    expect(bans1.body.data[0].user_id).toBe('ban-user-20');
    const bans2 = await s.call(
      'GET',
      `${V1}/me/channel/chat/bans?cursor=${encodeURIComponent(bans1.body.next_cursor)}`,
      { token },
    );
    expect(bans2.body.data.map((b: { user_id: string }) => b.user_id)).toEqual(['ban-user-00']);
    expect(bans2.body.next_cursor).toBeNull();
    await s.app.close();
  });
});

describe('B2: chat token (E3)', () => {
  const info = (s: TestServer, token: string) => s.domain.chatTokens.get(token);

  it('no session or a revoked session gives a guest token; a session gives a user token', async () => {
    const s = await makeServer();
    const guest = await s.call('POST', `${V1}/channels/aurora/chat-token`);
    expect(guest.status).toBe(200);
    expect(guest.body.ws_url).toBe('/chat/ws');
    const aurora = roomOf(s, 'aurora');
    expect(info(s, guest.body.token)).toMatchObject({
      channelId: aurora.id,
      handle: 'aurora',
      userId: null,
      displayName: 'Guest',
      role: 'viewer',
    });
    expect(
      Math.abs((info(s, guest.body.token)?.expiresAt ?? 0) - s.domain.now - 5 * 60_000),
    ).toBeLessThan(1000);

    const viewer = await s.login('streamer@example.com', DEMO_PASSWORD);
    const user = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: viewer });
    const viewerUser = s.domain.userByHandle('streamer') as User;
    expect(info(s, user.body.token)).toMatchObject({
      userId: viewerUser.id,
      displayName: 'Demo Streamer',
      role: 'viewer',
    });
    expect(user.body.token).not.toBe(guest.body.token);

    // The owner of the room gets the streamer role.
    const owner = await s.login('aurora@example.com', DEMO_PASSWORD);
    const own = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: owner });
    expect(info(s, own.body.token)).toMatchObject({ role: 'streamer', displayName: 'Aurora Vale' });

    // Unverified users and operators get user tokens (they read only; the chat server decides).
    const unverified = await s.login('unverified@example.com', DEMO_PASSWORD);
    const unv = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: unverified });
    expect(info(s, unv.body.token)?.userId).toBe((s.domain.userByHandle('newbie') as User).id);
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const opTok = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: op });
    expect(info(s, opTok.body.token)?.userId).not.toBeNull();

    // Revoked session (logout) and an unknown bearer token: guest, never 401.
    await s.call('POST', `${V1}/auth/logout`, { token: viewer });
    const revoked = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: viewer });
    expect(revoked.status).toBe(200);
    expect(info(s, revoked.body.token)?.userId).toBeNull();
    const junk = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: 'junk' });
    expect(junk.status).toBe(200);
    expect(info(s, junk.body.token)?.userId).toBeNull();

    // Offline channels get a token as well; display name is a snapshot.
    const offline = await s.call('POST', `${V1}/channels/trail_ben/chat-token`);
    expect(offline.status).toBe(200);
    await s.app.close();
  });

  it('a suspended user has no session, so the next token is a guest token; tokens expire in 5 min', async () => {
    const s = await makeServer();
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const viewer = await s.login('chef_mia@example.com', DEMO_PASSWORD);
    const before = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: viewer });
    const mia = s.domain.userByHandle('chef_mia') as User;
    expect(info(s, before.body.token)?.userId).toBe(mia.id);
    await s.call('POST', `${V1}/admin/users/${mia.id}/suspend`, { token: op });
    const after = await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: viewer });
    expect(after.status).toBe(200);
    expect(info(s, after.body.token)?.userId).toBeNull();

    const issuedAt = info(s, after.body.token)?.expiresAt ?? 0;
    expect(Math.abs(issuedAt - s.domain.now - 5 * 60_000)).toBeLessThan(1000);
    await s.advance(301);
    // Expired tokens are cleaned up when the next one is issued.
    await s.call('POST', `${V1}/channels/aurora/chat-token`);
    expect(info(s, after.body.token)).toBeUndefined();
    await s.app.close();
  });
});
