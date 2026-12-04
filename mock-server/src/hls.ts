import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { Domain } from './domain.js';
import { SEGMENT_MS } from './domain.js';
import { makeProblem } from './problem.js';

const SEGMENT_SECS = SEGMENT_MS / 1000;
const LIVE_SEGMENTS = 6;
const DVR_MAX_MS = 30 * 60 * 1000;
const SEGMENT_RE = /^seg_\d+\.ts$/;
const PLAYLIST_RE = /^([A-Za-z0-9_-]+)\.m3u8$/;

/** Segment index of the mock-clock instant `ms` (absolute, 2 s per segment). */
export const segmentIndex = (ms: number): number => Math.floor(ms / SEGMENT_MS);

/**
 * Renders segments `first..last` (inclusive) of the endless timeline. Segment `k` is file
 * `k mod n`; a discontinuity precedes each segment with `k mod n = 0` and `k > 0` (a wrap).
 * Discontinuities before `first` have slid out and are counted in `DISCONTINUITY-SEQUENCE`.
 */
function render(
  files: string[],
  first: number,
  last: number,
  opts: { vod?: boolean; durations?: (k: number) => number } = {},
): string {
  const n = files.length;
  const discSeq = first >= 1 ? Math.floor((first - 1) / n) : 0;
  const lines = ['#EXTM3U', '#EXT-X-VERSION:3', `#EXT-X-TARGETDURATION:${SEGMENT_SECS}`];
  if (opts.vod) lines.push('#EXT-X-PLAYLIST-TYPE:VOD');
  lines.push(`#EXT-X-MEDIA-SEQUENCE:${first}`, `#EXT-X-DISCONTINUITY-SEQUENCE:${discSeq}`);
  for (let k = first; k <= last; k++) {
    if (k > 0 && k % n === 0) lines.push('#EXT-X-DISCONTINUITY');
    // The playlists live one level down (`/media/hls/{live,dvr,replays}/`), the segments in `/media/hls/`.
    lines.push(`#EXTINF:${SEGMENT_SECS.toFixed(3)},`, `../${files[k % n] as string}`);
  }
  if (opts.vod) lines.push('#EXT-X-ENDLIST');
  return `${lines.join('\n')}\n`;
}

/** Last 6 segments up to the current one. */
export function livePlaylist(files: string[], nowMs: number): string {
  const last = segmentIndex(nowMs);
  return render(files, last - (LIVE_SEGMENTS - 1), last);
}

/** From `max(start, now - 30 min)` to now, at least 6 segments, no ENDLIST. */
export function dvrPlaylist(files: string[], startMs: number, nowMs: number): string {
  const last = segmentIndex(nowMs);
  const from = segmentIndex(Math.max(startMs, nowMs - DVR_MAX_MS));
  return render(files, Math.min(from, last - (LIVE_SEGMENTS - 1)), last);
}

/** VOD of `durationSecs` (a whole number of segments), indexes 0..count-1. */
export function vodPlaylist(files: string[], durationSecs: number): string {
  const count = Math.max(1, Math.ceil(durationSecs / SEGMENT_SECS));
  return render(files, 0, count - 1, { vod: true });
}

function problem(reply: FastifyReply, status: number, code: string, detail: string) {
  return reply
    .code(status)
    .type('application/problem+json')
    .send(makeProblem(status, code, detail));
}

/**
 * Serves the demo media: per-channel live and DVR playlists and per-replay VOD playlists on the
 * mock clock (design E6), and the looping segments made by `scripts/gen-test-hls.sh`.
 * The media routes do not check whether the channel is disabled (R10).
 */
export function registerHls(app: FastifyInstance, dir: string, domain: Domain): void {
  const listSegments = async (): Promise<string[]> => {
    try {
      return (await readdir(dir)).filter((f) => SEGMENT_RE.test(f)).sort();
    } catch {
      return [];
    }
  };

  const playlist = async (
    reply: FastifyReply,
    build: (files: string[]) => string | null,
  ): Promise<FastifyReply> => {
    const files = await listSegments();
    if (files.length === 0) {
      return problem(
        reply,
        503,
        'hls_missing',
        'No HLS segments found; run scripts/gen-test-hls.sh.',
      );
    }
    const text = build(files);
    if (text === null) return problem(reply, 404, 'not_found', 'Playlist not found.');
    return reply
      .type('application/vnd.apple.mpegurl')
      .header('cache-control', 'no-store')
      .send(text);
  };

  const channelOf = (file: string) => {
    const name = PLAYLIST_RE.exec(file)?.[1];
    const ch = name ? domain.channels.get(name.toLowerCase()) : undefined;
    return ch && !ch.preparing ? ch : undefined;
  };

  app.get<{ Params: { file: string } }>('/media/hls/live/:file', (req, reply) => {
    const ch = channelOf(req.params.file);
    return playlist(reply, (files) => (ch ? livePlaylist(files, domain.now) : null));
  });

  app.get<{ Params: { file: string } }>('/media/hls/dvr/:file', (req, reply) => {
    const ch = channelOf(req.params.file);
    const current = ch ? domain.openBroadcast(ch) : null;
    return playlist(reply, (files) =>
      current?.recorded ? dvrPlaylist(files, current.startedAt, domain.now) : null,
    );
  });

  app.get<{ Params: { file: string } }>('/media/hls/replays/:file', (req, reply) => {
    const id = PLAYLIST_RE.exec(req.params.file)?.[1];
    const replay = id ? domain.replay(id) : undefined;
    return playlist(reply, (files) =>
      replay?.state === 'ready' ? vodPlaylist(files, replay.durationSecs) : null,
    );
  });

  app.get<{ Params: { file: string } }>('/media/hls/:file', async (req, reply) => {
    const { file } = req.params;
    if (!SEGMENT_RE.test(file)) return problem(reply, 404, 'not_found', 'Segment not found.');
    try {
      const data = await readFile(join(dir, file));
      return reply.type('video/mp2t').header('cache-control', 'public, max-age=3600').send(data);
    } catch {
      return problem(reply, 404, 'not_found', 'Segment not found.');
    }
  });
}
