import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, makeServer, type TestDb } from './helpers.js';

let testDb: TestDb;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(async () => {
  await testDb.drop();
});

describe('rate limit on /v1/auth/* (BD13)', () => {
  it('the 21st auth request within a minute is a 429 problem with Retry-After', async () => {
    const s = await makeServer(testDb, { rateLimitAuthPerMinute: 20 });
    const login = () =>
      s.call('POST', '/v1/auth/login', {
        body: {
          email: 'nobody@example.com',
          password: 'wrong-password',
          session_transport: 'token',
        },
      });
    for (let i = 1; i <= 20; i++) expect((await login()).status, `request ${i}`).toBe(401);
    const limited = await login();
    expect(limited.status).toBe(429);
    expect(limited.headers['content-type']).toContain('application/problem+json');
    expect(limited.body).toMatchObject({ status: 429, code: 'rate_limited' });
    const retryAfter = Number(limited.headers['retry-after']);
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
    await s.app.close();
  });

  it('all /v1/auth/* routes share one bucket per IP; other routes are not limited', async () => {
    const s = await makeServer(testDb, { rateLimitAuthPerMinute: 5 });
    const routes = [
      '/v1/auth/login',
      '/v1/auth/signup',
      '/v1/auth/verify-email',
      '/v1/auth/password-reset/request',
      '/v1/auth/password-reset/confirm',
    ];
    for (let i = 0; i < 5; i++) await s.call('POST', routes[i] as string, { body: {} });
    for (const route of routes) {
      expect((await s.call('POST', route, { body: {} })).status, route).toBe(429);
    }
    // resend-verification is limited too (it declares the 429)
    expect((await s.call('POST', '/v1/auth/resend-verification')).status).toBe(429);
    // /me and /features are not under /v1/auth
    expect((await s.call('GET', '/v1/features')).status).toBe(200);
    expect((await s.call('GET', '/v1/me')).status).toBe(401);
    await s.app.close();
  });
});

describe('logout is not rate limited (N2)', () => {
  it('logout declares no 429: it answers 401 however many requests came before', async () => {
    const s = await makeServer(testDb, { rateLimitAuthPerMinute: 2 });
    for (let i = 0; i < 5; i++) {
      expect((await s.call('POST', '/v1/auth/logout')).status, `logout ${i}`).toBe(401);
    }
    // and it does not use up the auth bucket
    expect((await s.call('POST', '/v1/auth/login', { body: {} })).status).toBe(400);
    expect((await s.call('POST', '/v1/auth/login', { body: {} })).status).toBe(400);
    expect((await s.call('POST', '/v1/auth/login', { body: {} })).status).toBe(429);
    await s.app.close();
  });
});

describe('rate limit on GET /v1/channels/live (BD13)', () => {
  it('the 601st request within a minute is a 429 problem with Retry-After', async () => {
    const s = await makeServer(testDb, { rateLimitLivePerMinute: 600 });
    for (let i = 1; i <= 600; i++) {
      const res = await s.call('GET', '/v1/channels/live');
      if (res.status !== 200) throw new Error(`request ${i} answered ${res.status}`);
    }
    const limited = await s.call('GET', '/v1/channels/live');
    expect(limited.status).toBe(429);
    expect(limited.headers['content-type']).toContain('application/problem+json');
    expect(limited.body).toMatchObject({ status: 429, code: 'rate_limited' });
    const retryAfter = Number(limited.headers['retry-after']);
    expect(Number.isInteger(retryAfter)).toBe(true);
    expect(retryAfter).toBeGreaterThan(0);
    expect(retryAfter).toBeLessThanOrEqual(60);
    await s.app.close();
  });

  it('is its own bucket: the other public routes and the auth routes are not affected', async () => {
    const s = await makeServer(testDb, { rateLimitLivePerMinute: 3 });
    for (let i = 0; i < 3; i++) expect((await s.call('GET', '/v1/channels/live')).status).toBe(200);
    expect((await s.call('GET', '/v1/channels/live')).status).toBe(429);
    expect((await s.call('GET', '/v1/channels/nobody')).status).toBe(404);
    expect((await s.call('GET', '/v1/search/channels?q=ab')).status).toBe(200);
    expect((await s.call('POST', '/v1/auth/login', { body: {} })).status).toBe(400);
    await s.app.close();
  });
});
