import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildFakeSaas, type FakeSaasOptions } from '../src/app.js';

export const API_KEY = 'test-api-key';
export const BASE_URL = 'http://play.test';
export const T0 = Date.UTC(2026, 11, 4, 12, 0, 0);

export interface Res {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  headers: Record<string, string | string[] | number | undefined>;
  raw: string;
}

export interface Fake {
  app: FastifyInstance;
  now: number;
  /** Moves the injected clock forward. */
  advance(secs: number): void;
  /** Authenticated request to the S1 API. */
  call(method: string, url: string, body?: unknown): Promise<Res>;
  /** Request without credentials (controls, playback). */
  raw(method: string, url: string, body?: unknown, headers?: Record<string, string>): Promise<Res>;
  /** Creates a live stream; returns its body. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  create(body?: unknown): Promise<any>;
  /** Publishes with the stream's current key. */
  publish(stream: { stream_key: string }): Promise<Res>;
  disconnect(stream: { stream_key: string }): Promise<Res>;
}

/** Twenty dummy segment files, so playback tests need no ffmpeg. */
export function makeHlsDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'fake-saas-hls-'));
  for (let i = 0; i < 20; i++) {
    writeFileSync(join(dir, `seg_${String(i).padStart(3, '0')}.ts`), Buffer.from([0x47, i]));
  }
  return dir;
}

export async function makeFake(options: Partial<FakeSaasOptions> = {}): Promise<Fake> {
  const fake: Fake = {
    now: T0,
    advance(secs) {
      fake.now += secs * 1000;
    },
  } as Fake;
  fake.app = buildFakeSaas({
    apiKey: API_KEY,
    publicBaseUrl: BASE_URL,
    clock: () => fake.now,
    hlsDir: makeHlsDir(),
    // Plenty of tokens, so only the rate-limit tests hit the limit.
    rateLimit: { perSec: 1000, burst: 1000 },
    ...options,
  });
  await fake.app.ready();

  fake.raw = async (method, url, body, headers) => {
    const res = await fake.app.inject({
      method: method as 'GET',
      url,
      headers,
      payload: body as object | string | undefined,
    });
    let parsed: unknown;
    try {
      parsed = res.body ? JSON.parse(res.body) : undefined;
    } catch {
      parsed = undefined;
    }
    return { status: res.statusCode, body: parsed, headers: res.headers, raw: res.body };
  };
  fake.call = (method, url, body) =>
    fake.raw(method, url, body, { authorization: `Bearer ${API_KEY}` });
  fake.create = async (body) => {
    const res = await fake.call('POST', '/v1/live-streams', body ?? {});
    if (res.status !== 201) throw new Error(`create failed: ${res.status} ${res.raw}`);
    return res.body;
  };
  fake.publish = (s) => fake.raw('POST', '/_fake/publish', { stream_key: s.stream_key });
  fake.disconnect = (s) => fake.raw('POST', '/_fake/disconnect', { stream_key: s.stream_key });
  return fake;
}

export const isProblem = (res: Res, status: number): void => {
  if (res.status !== status) throw new Error(`expected ${status}, got ${res.status}: ${res.raw}`);
  if (!String(res.headers['content-type']).startsWith('application/problem+json')) {
    throw new Error(`not problem+json: ${String(res.headers['content-type'])}`);
  }
  if (res.body?.status !== status || typeof res.body?.title !== 'string') {
    throw new Error(`bad problem body: ${res.raw}`);
  }
};
