import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTestDb,
  JPEG,
  makeServer,
  multipartFile,
  PNG,
  WEBP,
  type TestDb,
  type TestServer,
} from './helpers.js';

const V1 = '/v1';

let testDb: TestDb;
let s: TestServer;
let token: string;
let userId: string;
beforeAll(async () => {
  testDb = await createTestDb();
  s = await makeServer(testDb);
  ({ token, userId } = await s.newCreator('covered'));
});
afterAll(async () => {
  await s.app.close();
  await testDb.drop();
});

const put = (data: Buffer, opts?: Parameters<typeof multipartFile>[1], who = token) =>
  s.call('PUT', `${V1}/me/channel/cover`, { token: who, ...multipartFile(data, opts) });
const coverCount = async () =>
  Number(
    (
      await testDb.db
        .selectFrom('covers')
        .select((eb) => eb.fn.countAll<string>().as('n'))
        .executeTakeFirstOrThrow()
    ).n,
  );

describe('PUT /v1/me/channel/cover (BD15)', () => {
  it('accepts JPEG, PNG and WebP by magic bytes (the declared type is ignored) and serves them', async () => {
    for (const [data, mime] of [
      [PNG, 'image/png'],
      [JPEG, 'image/jpeg'],
      [WEBP, 'image/webp'],
    ] as const) {
      const res = await put(data, { type: 'application/octet-stream', filename: 'x.bin' });
      expect(res.status, mime).toBe(200);
      expect(res.body.cover_url).toMatch(/^\/media\/covers\/[0-9a-f-]{36}$/);
      const served = await s.app.inject({ method: 'GET', url: res.body.cover_url as string });
      expect(served.statusCode).toBe(200);
      expect(served.headers['content-type']).toBe(mime);
      expect(served.headers['x-content-type-options']).toBe('nosniff');
      expect(served.headers['cache-control']).toContain('immutable');
      expect(served.rawPayload.equals(data)).toBe(true);
    }
    expect(await coverCount()).toBe(1); // each upload replaces the previous cover
  });

  it('replaces the previous cover: the old URL is gone, the new one is on the public view', async () => {
    const first = await put(PNG);
    const second = await put(JPEG);
    expect(second.body.cover_url).not.toBe(first.body.cover_url);
    expect((await s.app.inject({ method: 'GET', url: first.body.cover_url })).statusCode).toBe(404);
    expect((await s.app.inject({ method: 'GET', url: second.body.cover_url })).statusCode).toBe(
      200,
    );
    expect((await s.call('GET', `${V1}/channels/covered`)).body.cover_url).toBe(
      second.body.cover_url,
    );
    expect((await s.call('GET', `${V1}/me/channel`, { token })).body.cover_url).toBe(
      second.body.cover_url,
    );
    const search = await s.call('GET', `${V1}/search/channels?q=covered`);
    expect(search.body.data[0].cover_url).toBe(second.body.cover_url);
  });

  it('rejects a text file, a wrong field, a missing file and a body that is not multipart', async () => {
    const before = (await s.call('GET', `${V1}/me/channel`, { token })).body.cover_url;
    const text = await put(Buffer.from('GIF89a-not-allowed'), {
      type: 'image/png',
      filename: 'x.png',
    });
    expect(text.status).toBe(400);
    expect(text.body.code).toBe('validation_failed');
    expect(text.body.errors[0].field).toBe('file');
    expect((await put(Buffer.alloc(0))).status).toBe(400);
    expect((await put(PNG, { field: 'image' })).status).toBe(400);
    const json = await s.call('PUT', `${V1}/me/channel/cover`, { token, body: { a: 1 } });
    expect(json.status).toBe(400);
    expect(json.body.errors[0].field).toBe('file');
    expect((await s.call('PUT', `${V1}/me/channel/cover`, { token })).status).toBe(400);
    expect((await s.call('GET', `${V1}/me/channel`, { token })).body.cover_url).toBe(before);
  });

  it('accepts exactly 5 MB and rejects more', async () => {
    const limit = 5 * 1024 * 1024;
    const big = await put(Buffer.concat([PNG, Buffer.alloc(limit)]));
    expect(big.status).toBe(400);
    expect(big.body.code).toBe('validation_failed');
    expect(big.body.errors[0].field).toBe('file');
    const atLimit = await put(Buffer.concat([PNG, Buffer.alloc(limit - PNG.length)]));
    expect(atLimit.status).toBe(200);
  });

  it('follows the guards of /me/channel: 401, unverified 403, operator 404', async () => {
    const anonymous = await s.call('PUT', `${V1}/me/channel/cover`, multipartFile(PNG));
    expect(anonymous.status).toBe(401);
    const email = 'unverified@example.com';
    await s.signup('unverified');
    const unverified = await s.login(email);
    const forbidden = await put(PNG, {}, unverified);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body.code).toBe('email_not_verified');
    const op = await s.newOperator('coverops');
    expect((await put(PNG, {}, op)).status).toBe(404);
  });

  it('GET /media/covers/{id}: 404 for an unknown or malformed id, and covers go with the account', async () => {
    const own = await s.newCreator('shortlived');
    const up = await put(WEBP, {}, own.token);
    expect(up.status).toBe(200);
    const url = up.body.cover_url as string;
    expect((await s.app.inject({ method: 'GET', url })).statusCode).toBe(200);
    const unknown = await s.app.inject({
      method: 'GET',
      url: '/media/covers/11111111-1111-4111-8111-111111111111',
    });
    expect(unknown.statusCode).toBe(404);
    expect(unknown.headers['content-type']).toContain('application/problem+json');
    expect((await s.app.inject({ method: 'GET', url: '/media/covers/unknown' })).statusCode).toBe(
      404,
    );
    const del = await s.call('POST', `${V1}/me/delete`, {
      token: own.token,
      body: { password: 'Sup3r-secret-pw' },
    });
    expect(del.status).toBe(204);
    expect((await s.app.inject({ method: 'GET', url })).statusCode).toBe(404);
    expect(userId).toBeTruthy();
  });
});
