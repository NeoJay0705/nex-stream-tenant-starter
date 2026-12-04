import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { inject } from 'vitest';
import { buildApp, type BuildOptions, type Backend } from '../src/app.js';
import { loadConfig, type Config } from '../src/config.js';
import { createDb, migrateToLatest, type Db } from '../src/db/index.js';
import { createMemoryMailer, type MemoryMailer } from '../src/mailer.js';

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

export function testConfig(overrides: Partial<Config> = {}, url = 'postgres://unused'): Config {
  return {
    ...loadConfig({
      DATABASE_URL: url,
      SCRYPT_N: String(2 ** 14),
      CONTRACT_CHECK_RESPONSES: '1',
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
  payload?: string;
  headers?: Record<string, string>;
}

export interface TestServer extends Backend {
  db: Db;
  mailer: MemoryMailer;
  config: Config;
  /** Moves the injected clock forward. */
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
  newUser(handle: string): Promise<{ email: string; token: string }>;
}

export async function makeServer(
  testDb: TestDb,
  overrides: Partial<Config> = {},
  options: BuildOptions = {},
): Promise<TestServer> {
  const config = testConfig(overrides, testDb.url);
  const mailer = createMemoryMailer();
  let nowMs = Date.parse('2027-01-01T00:00:00Z');
  const backend = await buildApp({ config, db: testDb.db, clock: () => nowMs, mailer }, options);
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
    return { email, token: await login(email) };
  };

  return {
    ...backend,
    db: testDb.db,
    mailer,
    config,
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
