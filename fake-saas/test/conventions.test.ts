import { describe, expect, it } from 'vitest';
import { makeFake, isProblem, API_KEY } from './helpers.js';

describe('authentication', () => {
  it('answers 401 problem+json without, with a wrong or with a malformed key', async () => {
    const f = await makeFake();
    for (const authorization of [
      undefined,
      'Bearer wrong',
      `Basic ${API_KEY}`,
      'Bearer',
      API_KEY,
    ]) {
      const res = await f.raw(
        'GET',
        '/v1/broadcasts',
        undefined,
        authorization ? { authorization } : {},
      );
      isProblem(res, 401);
    }
    isProblem(await f.raw('POST', '/v1/live-streams', {}), 401);
  });

  it('accepts the key', async () => {
    const f = await makeFake();
    expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
  });
});

describe('rate limit', () => {
  it('answers 429 with Retry-After (whole seconds ≥ 1) when the bucket is empty', async () => {
    const f = await makeFake({ rateLimit: { perSec: 10, burst: 3 } });
    for (let i = 0; i < 3; i++) expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
    const res = await f.call('GET', '/v1/broadcasts');
    isProblem(res, 429);
    expect(res.headers['retry-after']).toBe('1');
  });

  it('refills perSec tokens per second on the injected clock, capped at burst', async () => {
    const f = await makeFake({ rateLimit: { perSec: 2, burst: 4 } });
    for (let i = 0; i < 4; i++) expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
    isProblem(await f.call('GET', '/v1/broadcasts'), 429);
    f.advance(0.5); // one token
    expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
    isProblem(await f.call('GET', '/v1/broadcasts'), 429);
    f.advance(3600); // capped at the burst
    for (let i = 0; i < 4; i++) expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
    isProblem(await f.call('GET', '/v1/broadcasts'), 429);
  });

  it('rounds Retry-After up for slow refill rates', async () => {
    const f = await makeFake({ rateLimit: { perSec: 0.25, burst: 1 } });
    expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
    const res = await f.call('GET', '/v1/broadcasts');
    isProblem(res, 429);
    expect(res.headers['retry-after']).toBe('4');
  });

  it('does not count unauthenticated requests, and defaults to 10/s burst 20', async () => {
    const f = await makeFake({ rateLimit: undefined });
    // `makeFake` spreads an explicit undefined over its own default, so the factory default applies.
    for (let i = 0; i < 50; i++) await f.raw('GET', '/v1/broadcasts');
    for (let i = 0; i < 20; i++) expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
    const res = await f.call('GET', '/v1/broadcasts');
    isProblem(res, 429);
    f.advance(0.1);
    expect((await f.call('GET', '/v1/broadcasts')).status).toBe(200);
    isProblem(await f.call('GET', '/v1/broadcasts'), 429);
  });
});

describe('problem+json', () => {
  it('is used for unknown routes, under /v1 too', async () => {
    const f = await makeFake();
    isProblem(await f.raw('GET', '/nope/nope/nope'), 404);
    isProblem(await f.call('GET', '/v1/nope'), 404);
    isProblem(await f.call('GET', '/v1/api-keys'), 404);
  });
});

describe('fault injection', () => {
  it('answers 503 problem+json on every /v1 route until the mode is none', async () => {
    const f = await makeFake();
    const s = await f.create();
    const set = (mode: string) => f.raw('POST', '/_fake/fault', { mode });
    expect((await set('unavailable')).status).toBe(200);
    for (const [method, url] of [
      ['GET', '/v1/broadcasts'],
      ['GET', `/v1/live-streams/${s.id}`],
      ['POST', '/v1/live-streams'],
      ['POST', `/v1/live-streams/${s.id}/terminate`],
      ['DELETE', `/v1/live-streams/${s.id}`],
    ] as const) {
      isProblem(await f.call(method, url, {}), 503);
    }
    // Controls keep working, so the fault can be cleared and the stream is still there.
    expect((await set('none')).status).toBe(200);
    expect((await f.call('GET', `/v1/live-streams/${s.id}`)).status).toBe(200);
  });

  it('rejects an unknown mode', async () => {
    const f = await makeFake();
    isProblem(await f.raw('POST', '/_fake/fault', { mode: 'slow' }), 400);
    isProblem(await f.raw('POST', '/_fake/fault', {}), 400);
  });
});
