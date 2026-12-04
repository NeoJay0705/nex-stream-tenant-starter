import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeFake, isProblem, T0, type Fake } from './helpers.js';

let f: Fake;
beforeEach(async () => {
  f = await makeFake();
});

const lines = (res: { raw: string }) => res.raw.trim().split('\n');

describe('playlist', () => {
  it('is 404 problem+json for a stream that never published, with CORS', async () => {
    const s = await f.create();
    const res = await f.raw('GET', `/${s.playback_id}.m3u8`);
    isProblem(res, 404);
    expect(res.headers['access-control-allow-origin']).toBe('*');
  });

  it('is 404 for unknown and malformed playback ids', async () => {
    isProblem(await f.raw('GET', '/aaaaaaaaaaaaaaaaaaaaaaaa.m3u8'), 404);
    isProblem(await f.raw('GET', '/short.m3u8'), 404);
    isProblem(await f.raw('GET', '/vod.m3u8'), 404);
  });

  it('is a live sliding playlist with CORS while the broadcast is live', async () => {
    const s = await f.create();
    await f.publish(s);
    const res = await f.raw('GET', new URL(s.playback_url).pathname);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/vnd\.apple\.mpegurl/);
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.raw).not.toContain('#EXT-X-ENDLIST');
    expect(res.raw).not.toContain('#EXT-X-PLAYLIST-TYPE');
    const l = lines(res);
    expect(l[0]).toBe('#EXTM3U');
    expect(l).toContain('#EXT-X-TARGETDURATION:2');
    const uris = l.filter((x) => !x.startsWith('#'));
    expect(uris).toHaveLength(6);
    // Relative URIs `<playback_id>/seg_NNN.ts`, consecutive segments of the timeline.
    const last = Math.floor(T0 / 2000);
    expect(uris).toEqual(
      [-5, -4, -3, -2, -1, 0].map(
        (d) => `${s.playback_id}/seg_${String((last + d) % 20).padStart(3, '0')}.ts`,
      ),
    );
    expect(l).toContain(`#EXT-X-MEDIA-SEQUENCE:${last - 5}`);
  });

  it('slides with the clock', async () => {
    const s = await f.create();
    await f.publish(s);
    const seq = (res: { raw: string }) => Number(/#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(res.raw)![1]);
    const a = seq(await f.raw('GET', `/${s.playback_id}.m3u8`));
    f.advance(1.9);
    const sameWindow = Math.floor((f.now - 1900) / 2000) === Math.floor(f.now / 2000);
    const b = seq(await f.raw('GET', `/${s.playback_id}.m3u8`));
    expect(b - a).toBe(sameWindow ? 0 : 1);
    f.advance(10);
    expect(seq(await f.raw('GET', `/${s.playback_id}.m3u8`))).toBe(b + 5);
  });

  it('puts EXT-X-DISCONTINUITY at each wrap of the 20-segment set', async () => {
    const s = await f.create();
    await f.publish(s);
    // Last segment = 3000 (a multiple of 20): the wrap is the last entry of the playlist.
    f.now = 3000 * 2000;
    let l = lines(await f.raw('GET', `/${s.playback_id}.m3u8`));
    expect(l).toContain('#EXT-X-DISCONTINUITY-SEQUENCE:149');
    let at = l.indexOf('#EXT-X-DISCONTINUITY');
    expect(at).toBe(l.length - 3);
    expect(l[at + 2]).toBe(`${s.playback_id}/seg_000.ts`);
    expect(l.filter((x) => x === '#EXT-X-DISCONTINUITY')).toHaveLength(1);
    // Two segments later the tag is in the middle; once it slid out, the sequence counts it.
    f.now = 3002 * 2000;
    l = lines(await f.raw('GET', `/${s.playback_id}.m3u8`));
    at = l.indexOf('#EXT-X-DISCONTINUITY');
    expect(l[at + 2]).toBe(`${s.playback_id}/seg_000.ts`);
    expect(l).toContain('#EXT-X-DISCONTINUITY-SEQUENCE:149');
    f.now = 3006 * 2000;
    l = lines(await f.raw('GET', `/${s.playback_id}.m3u8`));
    expect(l).not.toContain('#EXT-X-DISCONTINUITY');
    expect(l).toContain('#EXT-X-DISCONTINUITY-SEQUENCE:150');
  });

  it('is served while interrupted and 404 after the window, terminate, disable and delete', async () => {
    const s = await f.create({ reconnect_window_secs: 10 });
    const url = `/${s.playback_id}.m3u8`;
    await f.publish(s);
    await f.disconnect(s);
    expect((await f.raw('GET', url)).status).toBe(200);
    f.advance(10);
    isProblem(await f.raw('GET', url), 404);

    await f.publish(s);
    expect((await f.raw('GET', url)).status).toBe(200);
    await f.call('POST', `/v1/live-streams/${s.id}/terminate`);
    isProblem(await f.raw('GET', url), 404);

    await f.publish(s);
    await f.call('POST', `/v1/live-streams/${s.id}/disable`);
    isProblem(await f.raw('GET', url), 404);

    await f.call('POST', `/v1/live-streams/${s.id}/enable`);
    await f.publish(s);
    expect((await f.raw('GET', url)).status).toBe(200);
    await f.call('DELETE', `/v1/live-streams/${s.id}`);
    isProblem(await f.raw('GET', url), 404);
  });

  it('answers 503 problem+json when the segments are missing', async () => {
    const empty = await makeFake({ hlsDir: mkdtempSync(join(tmpdir(), 'fake-saas-empty-')) });
    const s = await empty.create();
    await empty.publish(s);
    const pl = await empty.raw('GET', `/${s.playback_id}.m3u8`);
    isProblem(pl, 503);
    expect(pl.headers['access-control-allow-origin']).toBe('*');
    isProblem(await empty.raw('GET', `/${s.playback_id}/seg_000.ts`), 503);
  });
});

describe('segments', () => {
  it('are served as video/mp2t with CORS while the broadcast is open', async () => {
    const s = await f.create();
    await f.publish(s);
    const res = await f.app.inject({ method: 'GET', url: `/${s.playback_id}/seg_003.ts` });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('video/mp2t');
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect([...res.rawPayload]).toEqual([0x47, 3]);
  });

  it('resolve from the playlist URIs', async () => {
    const s = await f.create();
    await f.publish(s);
    const pl = await f.raw('GET', `/${s.playback_id}.m3u8`);
    for (const uri of lines(pl).filter((x) => !x.startsWith('#'))) {
      const res = await f.app.inject({ method: 'GET', url: `/${uri}` });
      expect(res.statusCode).toBe(200);
    }
  });

  it('are 404 when offline, for a missing segment and for bad names', async () => {
    const s = await f.create();
    isProblem(await f.raw('GET', `/${s.playback_id}/seg_000.ts`), 404);
    await f.publish(s);
    isProblem(await f.raw('GET', `/${s.playback_id}/seg_099.ts`), 404);
    isProblem(await f.raw('GET', `/${s.playback_id}/other.ts`), 404);
    isProblem(await f.raw('GET', `/aaaaaaaaaaaaaaaaaaaaaaaa/seg_000.ts`), 404);
    await f.call('POST', `/v1/live-streams/${s.id}/terminate`);
    isProblem(await f.raw('GET', `/${s.playback_id}/seg_000.ts`), 404);
  });
});
