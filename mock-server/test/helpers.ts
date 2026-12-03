import { buildApp, type BuildOptions, type MockServer } from '../src/app.js';
import { DEMO_PASSWORD, type MailMessage } from '../src/domain.js';

export const PASSWORD = 'Sup3r-secret-pw';
export { DEMO_PASSWORD };

export interface Res {
  status: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  headers: Record<string, string | string[] | number | undefined>;
  raw: string;
}

export interface CallOptions {
  body?: unknown;
  token?: string;
  cookie?: string;
  payload?: Buffer | string;
  headers?: Record<string, string>;
}

export interface TestServer extends MockServer {
  call(method: string, url: string, opts?: CallOptions): Promise<Res>;
  /** Logs in with `session_transport: token` and returns the token. */
  login(email: string, password?: string): Promise<string>;
  /** Latest mail for `to` of `kind`. */
  mail(to: string, kind: MailMessage['kind']): Promise<MailMessage>;
  /** Signs up, verifies and waits until the channel is created. Returns a session token. */
  newStreamer(handle: string, email?: string): Promise<string>;
  advance(secs: number): Promise<void>;
  setState(handle: string, state: string): Promise<Res>;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function makeServer(options: BuildOptions = {}): Promise<TestServer> {
  const s = await buildApp({
    ...options,
    config: { channelCreateDelayMs: 40, drift: false, ...options.config },
  });
  await s.app.ready();

  const call: TestServer['call'] = async (method, url, opts = {}) => {
    const headers: Record<string, string> = { ...opts.headers };
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    if (opts.cookie) headers.cookie = opts.cookie;
    const res = await s.app.inject({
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

  const mail: TestServer['mail'] = async (to, kind) => {
    const res = await call('GET', '/dev/mailbox');
    const found = (res.body as MailMessage[]).filter((m) => m.to === to && m.kind === kind).at(-1);
    if (!found) throw new Error(`no ${kind} mail for ${to}`);
    return found;
  };

  const newStreamer: TestServer['newStreamer'] = async (
    handle,
    email = `${handle}@example.com`,
  ) => {
    const signup = await call('POST', '/v1/auth/signup', {
      body: { email, password: PASSWORD, handle, display_name: handle, locale: 'en' },
    });
    if (signup.status !== 201) throw new Error(`signup failed: ${signup.status} ${signup.raw}`);
    const { token } = await mail(email, 'verify');
    const verified = await call('POST', '/v1/auth/verify-email', { body: { token } });
    if (verified.status !== 204) throw new Error('verify failed');
    const session = await login(email);
    for (let i = 0; i < 100; i++) {
      const ch = await call('GET', '/v1/me/channel', { token: session });
      if (ch.body?.status !== 'preparing') return session;
      await sleep(20);
    }
    throw new Error('channel stayed preparing');
  };

  return {
    ...s,
    call,
    login,
    mail,
    newStreamer,
    advance: async (secs) => {
      const r = await call('POST', '/dev/clock', { body: { advance_secs: secs } });
      if (r.status !== 200) throw new Error('clock failed');
    },
    setState: (handle, state) => call('POST', `/dev/channels/${handle}/state`, { body: { state } }),
  };
}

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
