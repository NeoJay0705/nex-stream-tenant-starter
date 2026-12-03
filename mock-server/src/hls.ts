import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { makeProblem } from './problem.js';

const SEGMENT_SECS = 2;
const WINDOW = 6;
const SEGMENT_RE = /^seg_\d+\.ts$/;

/**
 * Serves a looping live playlist over the segments made by `scripts/gen-test-hls.sh`.
 * Segment `k` of the endless timeline is file `k mod N`; a discontinuity marks each wrap.
 */
export function registerHls(app: FastifyInstance, dir: string): void {
  const epoch = Date.now();

  const listSegments = async (): Promise<string[]> => {
    try {
      return (await readdir(dir)).filter((f) => SEGMENT_RE.test(f)).sort();
    } catch {
      return [];
    }
  };

  app.get('/media/hls/live.m3u8', async (_req, reply) => {
    const files = await listSegments();
    if (files.length === 0) {
      return reply
        .code(503)
        .type('application/problem+json')
        .send(
          makeProblem(503, 'hls_missing', 'No HLS segments found; run scripts/gen-test-hls.sh.'),
        );
    }
    const n = files.length;
    const first = Math.floor((Date.now() - epoch) / (SEGMENT_SECS * 1000));
    // Discontinuities sit on segments with k % n === 0 and k > 0; those before `first` have slid out.
    const discSeq = first >= 1 ? Math.floor((first - 1) / n) : 0;
    const lines = [
      '#EXTM3U',
      '#EXT-X-VERSION:3',
      `#EXT-X-TARGETDURATION:${SEGMENT_SECS}`,
      `#EXT-X-MEDIA-SEQUENCE:${first}`,
      `#EXT-X-DISCONTINUITY-SEQUENCE:${discSeq}`,
    ];
    for (let k = first; k < first + WINDOW; k++) {
      if (k > 0 && k % n === 0) lines.push('#EXT-X-DISCONTINUITY');
      lines.push(`#EXTINF:${SEGMENT_SECS.toFixed(3)},`, files[k % n] as string);
    }
    return reply
      .type('application/vnd.apple.mpegurl')
      .header('cache-control', 'no-store')
      .send(`${lines.join('\n')}\n`);
  });

  app.get<{ Params: { file: string } }>('/media/hls/:file', async (req, reply) => {
    const { file } = req.params;
    if (!SEGMENT_RE.test(file)) {
      return reply
        .code(404)
        .type('application/problem+json')
        .send(makeProblem(404, 'not_found', 'Segment not found.'));
    }
    try {
      const data = await readFile(join(dir, file));
      return reply.type('video/mp2t').header('cache-control', 'public, max-age=3600').send(data);
    } catch {
      return reply
        .code(404)
        .type('application/problem+json')
        .send(makeProblem(404, 'not_found', 'Segment not found.'));
    }
  });
}
