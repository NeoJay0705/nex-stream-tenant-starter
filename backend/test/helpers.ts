import { randomBytes } from 'node:crypto';
import { buildFakeSaas } from 'fake-saas';
import type { FastifyInstance } from 'fastify';
import pg from 'pg';
import { inject } from 'vitest';
import { buildApp, type BuildOptions, type Backend } from '../src/app.js';
import { loadConfig, type Config } from '../src/config.js';
import { createDb, migrateToLatest, type Db } from '../src/db/index.js';
import { runCreationOnce } from '../src/creation.js';
import { pollOnce, type PollResult } from '../src/poller.js';
import { createOperator } from '../src/operators.js';
import { createMemoryMailer, type MemoryMailer } from '../src/mailer.js';
import { createSaasClient, type SaasClient } from '../src/saas/index.js';

export const PASSWORD = 'Sup3r-secret-pw';

export interface TestDb {
  db: Db;
  url: string;
  drop(): Promise<void>;
}

/** Creates a fresh, migrated database on the shared test server. */
export async function createTestDb(): Promise<TestDb> {
  const adminUrl = inject('pgAdminUrl');
  const name = `t_${randomBytes(6).toString('hex')}`;
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  const url = new URL(adminUrl);
  url.pathname = `/${name}`;
  const db = createDb(url.toString());
  await migrateToLatest(db);
  return {
    db,
    url: url.toString(),
    async drop() {
      await db.destroy();
      const a = new pg.Client({ connectionString: adminUrl });
      await a.connect();
      await a.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await a.end();
    },
  };
}

export const FAKE_API_KEY = 'test-fake-api-key';

export interface FakeSaasHandle {
  app: FastifyInstance;
  url: string;
  /** A call to an S1 route with the fake's API key. */
  v1(method: string, path: string, body?: unknown): Promise<{ status: number; body: any }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** A call to a `/_fake` control. */
  control(path: string, body: unknown): Promise<{ status: number; body: any }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** `/_fake/disconnect`: 200, or 404 / 409. */
  disconnect(streamKey: string): Promise<{ status: number; body: any }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  /** `/_fake/publish`: 200 `{live_stream_id, broadcast_id}`, or 403. */
  publish(streamKey: string): Promise<{ status: number; body: any }>; // eslint-disable-line @typescript-eslint/no-explicit-any
  fault(mode: 'none' | 'unavailable'): Promise<void>;
  close(): Promise<void>;
}

/**
 * Starts the fake S1 in process on a random port (the rate limit is lifted for the tests).
 * `clock` drives its reconnect window (default: the real clock).
 */
export async function startFake(clock?: () => number): Promise<FakeSaasHandle> {
  const app = buildFakeSaas({
    clock,
    apiKey: FAKE_API_KEY,
    publicBaseUrl: 'http://localhost:4020',
    rateLimit: { perSec: 100_000, burst: 100_000 },
  });
  await app.listen({ port: 0, host: '127.0.0.1' });
  const address = app.server.address();
  if (typeof address !== 'object' || address === null) throw new Error('fake has no address');
  const url = `http://127.0.0.1:${address.port}`;
  const send = async (path: string, method: string, body?: unknown, auth = false) => {
    const res = await fetch(`${url}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(auth ? { authorization: `Bearer ${FAKE_API_KEY}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : undefined };
  };
  return {
    app,
    url,
    v1: (method, path, body) => send(`/v1${path}`, method, body, true),
    control: (path, body) => send(`/_fake${path}`, 'POST', body),
    publish: (streamKey) => send('/_fake/publish', 'POST', { stream_key: streamKey }),
    disconnect: (streamKey) => send('/_fake/disconnect', 'POST', { stream_key: streamKey }),
    async fault(mode) {
      await send('/_fake/fault', 'POST', { mode });
    },
    close: () => app.close(),
  };
}

export function testConfig(overrides: Partial<Config> = {}, url = 'postgres://unused'): Config {
  return {
    ...loadConfig({
      DATABASE_URL: url,
      SCRYPT_N: String(2 ** 14),
      CONTRACT_CHECK_RESPONSES: '1',
      SAAS_BASE_URL: 'http://127.0.0.1:1',
      SAAS_API_KEY: FAKE_API_KEY,
      RATE_LIMIT_AUTH_PER_MINUTE: '100000',
    }),
    ...overrides,
  };
}

export interface Res {
  status: number;
  body: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  headers: Record<string, string | string[] | number | undefined>;
  raw: string;
}

export interface CallOptions {
  body?: unknown;
  token?: string;
  cookie?: string;
  payload?: string | Buffer;
  headers?: Record<string, string>;
}

export interface TestServer extends Backend {
  db: Db;
  mailer: MemoryMailer;
  config: Config;
  /** The fake S1 this server talks to. */
  fake: FakeSaasHandle;
  saas: SaasClient;
  /** One pass of the creation job (BD10) on the injected clock; returns the streams created. */
  runCreation(): Promise<number>;
  /** One pass of the live-state poller (BD8) on the injected clock. */
  poll(): Promise<PollResult>;
  /** Publishes on the fake with the stream key of the creator `token`; returns the broadcast id. */
  publishAs(token: string): Promise<string>;
  /** Moves the injected clock forward (the in-process fake shares it unless one was passed in). */
  advance(secs: number): void;
  now(): number;
  call(method: string, url: string, opts?: CallOptions): Promise<Res>;
  /** Logs in with `session_transport: token` and returns the token. */
  login(email: string, password?: string): Promise<string>;
  /** Signs up (locale `en` unless given) and returns the link of the verification mail. */
  signup(handle: string, extra?: { email?: string; locale?: string }): Promise<string>;
  /** The token in the link of the latest mail to `to` whose subject matches. */
  linkToken(to: string, kind: 'verify' | 'reset'): string;
  /** Signs up, verifies, and returns a session token. */
  newUser(handle: string): Promise<{ email: string; token: string; userId: string }>;
  /** `newUser` plus one creation pass: the channel is `offline`, its SaaS stream exists. */
  newCreator(handle: string): Promise<{ email: string; token: string; userId: string }>;
  /** An operator (made as the CLI does) and its session token. */
  newOperator(name?: string): Promise<string>;
}

export async function makeServer(
  testDb: TestDb,
  overrides: Partial<Config> = {},
  options: BuildOptions = {},
  /** Reuse a fake (it stays open); by default each server starts its own and closes it. */
  sharedFake?: FakeSaasHandle,
): Promise<TestServer> {
  let nowMs = Date.parse('2027-01-01T00:00:00Z');
  const clock = () => nowMs;
  const fake = sharedFake ?? (await startFake(clock));
  const config = testConfig({ saasBaseUrl: fake.url, ...overrides }, testDb.url);
  const mailer = createMemoryMailer();
  const saas = createSaasClient({ baseUrl: config.saasBaseUrl, apiKey: config.saasApiKey });
  const backend = await buildApp({ config, db: testDb.db, clock, mailer, saas }, options);
  if (!sharedFake) backend.app.addHook('onClose', () => fake.close());
  await backend.app.ready();

  const call: TestServer['call'] = async (method, url, opts = {}) => {
    const headers: Record<string, string> = { ...opts.headers };
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    if (opts.cookie) headers.cookie = opts.cookie;
    const res = await backend.app.inject({
      method: method as 'GET',
      url,
      headers,
      payload: opts.payload ?? (opts.body as object | undefined),
    });
    let body: unknown = undefined;
    if (res.body) {
      try {
        body = JSON.parse(res.body);
      } catch {
        body = undefined;
      }
    }
    return { status: res.statusCode, body, headers: res.headers, raw: res.body };
  };

  const login: TestServer['login'] = async (email, password = PASSWORD) => {
    const res = await call('POST', '/v1/auth/login', {
      body: { email, password, session_transport: 'token' },
    });
    if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status} ${res.raw}`);
    return res.body.token as string;
  };

  const linkToken: TestServer['linkToken'] = (to, kind) => {
    const path = kind === 'verify' ? 'verify-email' : 'reset-password';
    const mail = mailer
      .to(to)
      .filter((m) => m.text.includes(`/${path}?token=`))
      .at(-1);
    const token = mail && new RegExp(`/${path}\\?token=([A-Za-z0-9_-]+)`).exec(mail.text)?.[1];
    if (!token) throw new Error(`no ${kind} mail for ${to}`);
    return token;
  };

  const signup: TestServer['signup'] = async (handle, extra = {}) => {
    const email = extra.email ?? `${handle}@example.com`;
    const res = await call('POST', '/v1/auth/signup', {
      body: {
        email,
        password: PASSWORD,
        handle,
        display_name: handle,
        locale: extra.locale ?? 'en',
      },
    });
    if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${res.raw}`);
    return linkToken(email, 'verify');
  };

  const newUser: TestServer['newUser'] = async (handle) => {
    const email = `${handle}@example.com`;
    const token = await signup(handle);
    const verified = await call('POST', '/v1/auth/verify-email', { body: { token } });
    if (verified.status !== 204) throw new Error('verify failed');
    const session = await login(email);
    const me = await call('GET', '/v1/me', { token: session });
    return { email, token: session, userId: me.body.id as string };
  };

  const newCreator: TestServer['newCreator'] = async (handle) => {
    const user = await newUser(handle);
    const created = await runCreationOnce({
      config,
      db: testDb.db,
      saas,
      clock,
      log: backend.app.log,
    });
    if (created < 1) throw new Error('the creation job made no live stream');
    return user;
  };

  const newOperator: TestServer['newOperator'] = async (name = 'ops') => {
    const email = `${name}@example.com`;
    await createOperator(
      testDb.db,
      { email, displayName: name, password: PASSWORD },
      { scryptN: config.scryptN },
    );
    return login(email);
  };

  return {
    ...backend,
    db: testDb.db,
    mailer,
    config,
    fake,
    saas,
    runCreation: () =>
      runCreationOnce({ config, db: testDb.db, saas, clock, log: backend.app.log }),
    poll: () => pollOnce({ config, db: testDb.db, saas, clock, log: backend.app.log }),
    async publishAs(token) {
      const key = await call('GET', '/v1/me/channel/stream-key', { token });
      if (key.status !== 200) throw new Error(`stream key failed: ${key.status} ${key.raw}`);
      const pub = await fake.publish(key.body.stream_key as string);
      if (pub.status !== 200) throw new Error(`publish failed: ${pub.status}`);
      return pub.body.broadcast_id as string;
    },
    newCreator,
    newOperator,
    advance: (secs) => {
      nowMs += secs * 1000;
    },
    now: () => nowMs,
    call,
    login,
    signup,
    linkToken,
    newUser,
  };
}

/** The `sid=…` part of a `Set-Cookie` header. */
export function cookieOf(res: Res): string {
  return String(res.headers['set-cookie']).split(';')[0] as string;
}

/** A `multipart/form-data` body with one file part (the cover upload). */
export function multipartFile(
  data: Buffer,
  opts: { field?: string; filename?: string; type?: string } = {},
): { payload: Buffer; headers: Record<string, string> } {
  const boundary = '----testboundary7MA4YWxkTrZu0gW';
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${opts.field ?? 'file'}"; filename="${opts.filename ?? 'cover.png'}"\r\nContent-Type: ${opts.type ?? 'image/png'}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return {
    payload: Buffer.concat([head, data, tail]),
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

export const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(64, 1),
]);
export const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
export const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.from([0x40, 0, 0, 0]),
  Buffer.from('WEBP'),
  Buffer.alloc(64, 3),
]);
