import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEMO_PASSWORD, makeServer, PASSWORD } from './helpers.js';

describe('dev routes (D10)', () => {
  it('GET /dev/mailbox lists mails with link and raw token', async () => {
    const s = await makeServer();
    const res = await s.call('GET', '/dev/mailbox');
    expect(res.status).toBe(200);
    // The seeded unverified user has a pending verification mail.
    expect(res.body).toEqual([
      {
        to: 'unverified@example.com',
        kind: 'verify',
        link: expect.stringMatching(/^http:\/\/localhost:5173\/verify-email\?token=.+/) as string,
        token: expect.any(String) as string,
        sent_at: expect.any(String) as string,
      },
    ]);
    await s.app.close();
  });

  it('seeded verification mail works and creates the channel', async () => {
    const s = await makeServer();
    const mail = await s.mail('unverified@example.com', 'verify');
    expect(
      (await s.call('POST', '/v1/auth/verify-email', { body: { token: mail.token } })).status,
    ).toBe(204);
    await new Promise((r) => setTimeout(r, 120));
    const token = await s.login('unverified@example.com', DEMO_PASSWORD);
    expect((await s.call('GET', '/v1/me/channel', { token })).body.status).toBe('offline');
    await s.app.close();
  });

  it('state: offline→live starts a broadcast, live→reconnecting interrupts, →offline ends', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const recent = async () => (await s.call('GET', '/v1/me/channel', { token })).body;

    expect((await recent()).recent_broadcasts).toHaveLength(2); // seeded history
    expect((await s.setState('streamer', 'live')).status).toBe(200);
    let ch = await recent();
    expect(ch.status).toBe('live');
    expect(ch.recent_broadcasts).toHaveLength(3);
    expect(ch.recent_broadcasts[0]).toMatchObject({ state: 'live', ended_at: null });
    const startedAt = ch.recent_broadcasts[0].started_at;
    expect(ch.current_broadcast_started_at).toBe(startedAt);
    expect((await s.call('GET', '/v1/channels/streamer')).body.playback_url).toBe(
      '/media/hls/live.m3u8',
    );

    await s.setState('streamer', 'reconnecting');
    ch = await recent();
    expect(ch.status).toBe('reconnecting');
    expect(ch.recent_broadcasts[0]).toMatchObject({ state: 'interrupted', ended_at: null });
    expect((await s.call('GET', '/v1/channels/streamer')).body).toMatchObject({
      status: 'reconnecting',
      playback_url: '/media/hls/live.m3u8',
    });
    // reconnecting stays in the live list (the session is still open)
    const list = await s.call('GET', '/v1/channels/live');
    expect(list.body.data).toContainEqual(
      expect.objectContaining({ handle: 'streamer', status: 'reconnecting' }),
    );

    await s.setState('streamer', 'live'); // resumes the same broadcast
    ch = await recent();
    expect(ch.recent_broadcasts).toHaveLength(3);
    expect(ch.recent_broadcasts[0]).toMatchObject({ state: 'live', started_at: startedAt });

    await s.setState('streamer', 'offline');
    ch = await recent();
    expect(ch.status).toBe('offline');
    expect(ch.recent_broadcasts[0].state).toBe('ended');
    expect(ch.recent_broadcasts[0].ended_at).toEqual(expect.any(String));
    expect((await s.call('GET', '/v1/channels/streamer')).body.playback_url).toBeNull();
    await s.app.close();
  });

  it('state is refused for disabled or preparing channels and for bad input', async () => {
    const s = await makeServer({ config: { failChannelCreate: true } });
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    await s.call('POST', '/v1/admin/channels/trail_ben/disable', { token: op });
    const disabled = await s.setState('trail_ben', 'live');
    expect(disabled.status).toBe(409);
    expect((await s.setState('nobody', 'live')).status).toBe(404);
    expect((await s.setState('streamer', 'paused')).status).toBe(400);
    expect((await s.setState('streamer', 'reconnecting')).status).toBe(409); // not live yet
    await s.app.close();
  });

  it('POST /dev/clock validates input; POST /dev/reset restores the seed', async () => {
    const s = await makeServer();
    expect((await s.call('POST', '/dev/clock', { body: { advance_secs: -1 } })).status).toBe(400);
    expect((await s.call('POST', '/dev/clock', { body: {} })).status).toBe(400);
    const before = Date.now();
    const clock = await s.call('POST', '/dev/clock', { body: { advance_secs: 3600 } });
    expect(Date.parse(clock.body.now as string) - before).toBeGreaterThanOrEqual(3_599_000);

    await s.newStreamer('temp_user');
    await s.setState('aurora', 'offline');
    expect((await s.call('POST', '/dev/reset')).status).toBe(200);
    const login = await s.call('POST', '/v1/auth/login', {
      body: { email: 'temp_user@example.com', password: PASSWORD, session_transport: 'token' },
    });
    expect(login.status).toBe(401);
    expect((await s.call('GET', '/v1/channels/live')).body.data).toHaveLength(4);
    expect(Math.abs(s.domain.now - Date.now())).toBeLessThan(1000);
    expect((await s.call('GET', '/dev/mailbox')).body).toHaveLength(1);
    await s.app.close();
  });

  it('GET /dev serves the HTML page; GET /dev/channels lists channels', async () => {
    const s = await makeServer();
    const page = await s.app.inject({ method: 'GET', url: '/dev' });
    expect(page.statusCode).toBe(200);
    expect(page.headers['content-type']).toContain('text/html');
    expect(page.body).toContain('/dev/mailbox');
    expect(page.body).toContain('/dev/clock');
    const list = await s.call('GET', '/dev/channels');
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(9); // streamer + 8 demo channels;
    await s.app.close();
  });
});

describe('HLS playback (D11)', () => {
  const dirs: string[] = [];
  afterEach(() => {
    vi.useRealTimers();
    for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
  });

  function fakeSegments(n: number): string {
    const dir = mkdtempSync(join(tmpdir(), 'hls-'));
    dirs.push(dir);
    for (let i = 0; i < n; i++) {
      writeFileSync(join(dir, `seg_${String(i).padStart(3, '0')}.ts`), `segment-${i}`);
    }
    return dir;
  }

  it('serves a sliding live playlist without ENDLIST, with a discontinuity on each wrap', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2030-01-01T00:00:00Z') });
    const s = await makeServer({ config: { hlsDir: fakeSegments(3) } });

    const playlist = async () => {
      const res = await s.app.inject({ method: 'GET', url: '/media/hls/live.m3u8' });
      expect(res.statusCode).toBe(200);
      expect(res.headers['content-type']).toBe('application/vnd.apple.mpegurl');
      expect(res.headers['cache-control']).toBe('no-store');
      return res.body;
    };

    const at0 = await playlist();
    expect(at0).toContain('#EXT-X-MEDIA-SEQUENCE:0');
    expect(at0).not.toContain('#EXT-X-ENDLIST');
    expect(at0).not.toContain('#EXT-X-PLAYLIST-TYPE');
    expect(at0.match(/#EXTINF/g)).toHaveLength(6);
    expect(at0.match(/#EXT-X-DISCONTINUITY\n/g)).toHaveLength(1); // wrap at k=3

    vi.setSystemTime(new Date('2030-01-01T00:00:10Z')); // 5 segments later
    const at10 = await playlist();
    expect(at10).toContain('#EXT-X-MEDIA-SEQUENCE:5');
    expect(at10).toContain('#EXT-X-DISCONTINUITY-SEQUENCE:1');
    const uris = at10.split('\n').filter((l) => l.endsWith('.ts'));
    expect(uris).toEqual([
      'seg_002.ts',
      'seg_000.ts',
      'seg_001.ts',
      'seg_002.ts',
      'seg_000.ts',
      'seg_001.ts',
    ]);
    // discontinuities before seg_000 at k=6 and k=9
    expect(at10.match(/#EXT-X-DISCONTINUITY\n/g)).toHaveLength(2);
    expect(at10.indexOf('#EXT-X-DISCONTINUITY\n')).toBeLessThan(at10.indexOf('seg_000.ts'));

    const seg = await s.app.inject({ method: 'GET', url: '/media/hls/seg_001.ts' });
    expect(seg.statusCode).toBe(200);
    expect(seg.headers['content-type']).toBe('video/mp2t');
    expect(seg.body).toBe('segment-1');
    expect((await s.app.inject({ method: 'GET', url: '/media/hls/seg_999.ts' })).statusCode).toBe(
      404,
    );
    expect((await s.app.inject({ method: 'GET', url: '/media/hls/..%2Fsecret' })).statusCode).toBe(
      404,
    );
    await s.app.close();
  });

  it('answers 503 when no segments were generated', async () => {
    const s = await makeServer({ config: { hlsDir: fakeSegments(0) } });
    const res = await s.app.inject({ method: 'GET', url: '/media/hls/live.m3u8' });
    expect(res.statusCode).toBe(503);
    await s.app.close();
  });
});
