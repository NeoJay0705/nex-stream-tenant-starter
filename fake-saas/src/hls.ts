import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { Domain } from './domain.js';
import { PROBLEM_TYPE, makeProblem } from './problem.js';

const SEGMENT_MS = 2000;
const LIVE_SEGMENTS = 6;
const SEGMENT_RE = /^seg_\d{3}\.ts$/;
const PLAYBACK_ID = '[0-9A-Za-z]{24}';
const PLAYLIST_RE = new RegExp(`^(${PLAYBACK_ID})\\.m3u8$`);
const PLAYBACK_ID_RE = new RegExp(`^${PLAYBACK_ID}$`);

/**
 * Sliding live playlist at clock time `nowMs`: the last 6 segments of an endless timeline of
 * 2 s segments, segment `k` being file `k mod n`. A discontinuity precedes each segment with
 * `k mod n = 0` and `k > 0` (a wrap); discontinuities that slid out count in DISCONTINUITY-SEQUENCE.
 * No ENDLIST. Segment URIs are relative to the playlist (`<playbackId>/seg_NNN.ts`).
 */
export function livePlaylist(files: string[], playbackId: string, nowMs: number): string {
  const n = files.length;
  const last = Math.floor(nowMs / SEGMENT_MS);
  const first = last - (LIVE_SEGMENTS - 1);
  const discSeq = first >= 1 ? Math.floor((first - 1) / n) : 0;
  const lines = [
    '#EXTM3U',
    '#EXT-X-VERSION:3',
    `#EXT-X-TARGETDURATION:${SEGMENT_MS / 1000}`,
    `#EXT-X-MEDIA-SEQUENCE:${first}`,
    `#EXT-X-DISCONTINUITY-SEQUENCE:${discSeq}`,
  ];
  for (let k = first; k <= last; k++) {
    if (k > 0 && k % n === 0) lines.push('#EXT-X-DISCONTINUITY');
    lines.push(`#EXTINF:${(SEGMENT_MS / 1000).toFixed(3)},`, `${playbackId}/${files[k % n]!}`);
  }
  return `${lines.join('\n')}\n`;
}

function problem(reply: FastifyReply, status: number, detail: string): FastifyReply {
  return reply
    .code(status)
    .header('access-control-allow-origin', '*')
    .type(PROBLEM_TYPE)
    .send(makeProblem(status, detail));
}

/** Playback routes (`/<pb>.m3u8`, `/<pb>/seg_NNN.ts`); served only while the broadcast is open. */
export function registerPlayback(
  app: FastifyInstance,
  dir: string,
  domain: Domain,
  clock: () => number,
): void {
  const listSegments = async (): Promise<string[]> => {
    try {
      return (await readdir(dir)).filter((f) => SEGMENT_RE.test(f)).sort();
    } catch {
      return [];
    }
  };
  const missing = (reply: FastifyReply) =>
    problem(reply, 503, 'No HLS segments found; run scripts/gen-test-hls.sh.');

  app.get<{ Params: { file: string } }>('/:file', async (req, reply) => {
    const id = PLAYLIST_RE.exec(req.params.file)?.[1];
    if (!id || !domain.playableStream(id)) return problem(reply, 404, 'Not found');
    const files = await listSegments();
    if (files.length === 0) return missing(reply);
    return reply
      .header('access-control-allow-origin', '*')
      .header('cache-control', 'no-store')
      .type('application/vnd.apple.mpegurl')
      .send(livePlaylist(files, id, clock()));
  });

  app.get<{ Params: { pb: string; seg: string } }>('/:pb/:seg', async (req, reply) => {
    const { pb, seg } = req.params;
    if (!PLAYBACK_ID_RE.test(pb) || !SEGMENT_RE.test(seg) || !domain.playableStream(pb)) {
      return problem(reply, 404, 'Not found');
    }
    try {
      const data = await readFile(join(dir, seg));
      return reply
        .header('access-control-allow-origin', '*')
        .header('cache-control', 'public, max-age=3600')
        .type('video/mp2t')
        .send(data);
    } catch {
      return (await listSegments()).length === 0
        ? missing(reply)
        : problem(reply, 404, 'Not found');
    }
  });
}
