import { Writable } from 'node:stream';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BuildOptions } from '../src/app.js';
import { loadChatSchema } from '../src/chat-schema.js';
import { configFromEnv } from '../src/config.js';
import type { Channel, ChatMessage, User } from '../src/domain.js';
import { DEMO_PASSWORD, sleep, makeServer, type TestServer } from './helpers.js';

const V1 = '/v1';
const validators = loadChatSchema(configFromEnv().chatSchemaPath);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Frame = Record<string, any>;

// ---- test client ------------------------------------------------------------

/** A real WebSocket client; every server frame is validated against the schema (B1). */
class Client {
  frames: Frame[] = [];
  invalid: { frame: unknown; errors: unknown }[] = [];
  closeCode: number | null = null;
  private cursor = 0;

  constructor(readonly ws: WebSocket) {
    ws.addEventListener('message', (ev) => {
      const frame = JSON.parse(String(ev.data)) as Frame;
      if (!validators.serverFrame(frame)) {
        this.invalid.push({ frame, errors: validators.serverFrame.errors });
      }
      this.frames.push(frame);
    });
    ws.addEventListener('close', (ev) => {
      this.closeCode = ev.code;
    });
  }

  static open(url: string): Promise<Client> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const client = new Client(ws);
      ws.addEventListener('open', () => resolve(client));
      ws.addEventListener('error', () => reject(new Error('websocket error')));
    });
  }

  send(frame: unknown): void {
    this.ws.send(typeof frame === 'string' ? frame : JSON.stringify(frame));
  }

  /** The next unconsumed frame that matches `pred` (frames before it are skipped). */
  async next(pred: (f: Frame) => boolean, timeoutMs = 3000): Promise<Frame> {
    const until = Date.now() + timeoutMs;
    for (;;) {
      while (this.cursor < this.frames.length) {
        const f = this.frames[this.cursor++] as Frame;
        if (pred(f)) return f;
      }
      if (Date.now() > until)
        throw new Error(`no matching frame; got ${JSON.stringify(this.frames)}`);
      await sleep(5);
    }
  }

  nextType(type: string, timeoutMs?: number): Promise<Frame> {
    return this.next((f) => f.type === type, timeoutMs);
  }

  /** Frames that arrive within `ms` and match `pred`. */
  async collect(ms: number, pred: (f: Frame) => boolean = () => true): Promise<Frame[]> {
    const start = this.frames.length;
    await sleep(ms);
    return this.frames.slice(start).filter(pred);
  }

  async closed(timeoutMs = 3000): Promise<number> {
    const until = Date.now() + timeoutMs;
    while (this.closeCode === null) {
      if (Date.now() > until) throw new Error('socket did not close');
      await sleep(5);
    }
    return this.closeCode;
  }
}

interface Env {
  s: TestServer;
  base: string;
  wsUrl: string;
  connect: (handle: string, session?: string) => Promise<{ client: Client; hello: Frame }>;
}

const servers: TestServer[] = [];
const clients: Client[] = [];

afterEach(async () => {
  vi.restoreAllMocks();
  for (const c of clients.splice(0)) {
    expect(c.invalid, 'every server frame must match the schema').toEqual([]);
    c.ws.close();
  }
  for (const s of servers.splice(0)) await s.app.close();
});

async function start(options: BuildOptions = {}): Promise<Env> {
  const s = await makeServer(options);
  servers.push(s);
  const base = await s.app.listen({ port: 0, host: '127.0.0.1' });
  const wsUrl = `${base.replace(/^http/, 'ws')}/chat/ws`;
  const rawConnect = async (token: string) => {
    const client = await Client.open(wsUrl);
    clients.push(client);
    client.send({ type: 'auth', token });
    return client;
  };
  return {
    s,
    base,
    wsUrl,
    connect: async (handle, session) => {
      const res = await s.call('POST', `${V1}/channels/${handle}/chat-token`, { token: session });
      expect(res.status, res.raw).toBe(200);
      const client = await rawConnect(res.body.token as string);
      return { client, hello: await client.nextType('hello') };
    },
  };
}

const login = (s: TestServer, who: string) => s.login(`${who}@example.com`, DEMO_PASSWORD);

function chan(s: TestServer, handle: string): Channel {
  const ch = s.domain.channels.get(handle);
  if (!ch) throw new Error(`no channel ${handle}`);
  return ch;
}

const asUser = (s: TestServer, handle: string): User => s.domain.userByHandle(handle) as User;

/** Posts and waits for the echo. */
async function say(client: Client, text: string): Promise<Frame> {
  client.send({ type: 'post', text });
  return client.next((f) => f.type === 'message' || f.type === 'error');
}

const messageOf = (s: TestServer, handle: string): ChatMessage[] => {
  const b = s.domain.openBroadcast(chan(s, handle));
  return b ? (s.domain.messages.get(b.id) ?? []) : [];
};

// ---- B1 (chat part) ---------------------------------------------------------

describe('B1: chat frames and chat replay are validated against the schema', () => {
  it('every server frame type is produced, and each matches the schema', async () => {
    const { s, connect } = await start();
    const mia = await login(s, 'chef_mia');
    const owner = await login(s, 'aurora');
    const { client: viewer, hello } = await connect('aurora', mia);
    const { client: ownerSock } = await connect('aurora', owner);
    expect(hello).toMatchObject({ type: 'hello', room: 'open', can_post: true });

    const seen = new Set<string>(['hello']);
    const posted = await say(viewer, 'hello world');
    seen.add(posted.type);
    viewer.send({ type: 'post', text: '   ' });
    seen.add((await viewer.nextType('error')).type);

    // Another message of the user, so that the account deletion below reaches the room.
    s.domain.postMessage(
      chan(s, 'aurora'),
      { userId: asUser(s, 'chef_mia').id, displayName: 'Chef Mia', role: 'viewer' },
      'one more',
    );

    // `deleted`
    const del = await s.call('DELETE', `${V1}/me/channel/chat/messages/${posted.id}`, {
      token: owner,
    });
    expect(del.status).toBe(204);
    seen.add((await viewer.nextType('deleted')).type);

    // `permissions`
    const user = asUser(s, 'chef_mia');
    await s.call('PUT', `${V1}/me/channel/chat/bans/${user.id}`, { token: owner });
    seen.add((await viewer.nextType('permissions')).type);

    // `room`
    await s.setState('aurora', 'offline');
    seen.add((await viewer.nextType('room')).type);

    // `user_messages_deleted`
    const del2 = await s.call('POST', `${V1}/me/delete`, {
      token: mia,
      body: { password: DEMO_PASSWORD },
    });
    expect(del2.status).toBe(204);
    await ownerSock.nextType('user_messages_deleted').then((f) => seen.add(f.type));

    expect([...seen].sort()).toEqual(
      [
        'deleted',
        'error',
        'hello',
        'message',
        'permissions',
        'room',
        'user_messages_deleted',
      ].sort(),
    );
    // The afterEach hook asserts that no received frame failed `ServerFrame`.
  });

  it('a frame that violates the schema is not sent: the socket closes with 1011 and it is logged', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        lines.push(chunk.toString());
        cb();
      },
    });
    const { s, connect } = await start({
      logger: { level: 'error', stream },
      // `display_name` must be a non-empty string.
      chatHooks: {
        frameHook: (f) => (f.type === 'message' ? { ...f, display_name: '' } : f),
      },
    });
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    client.send({ type: 'post', text: 'boom' });
    expect(await client.closed()).toBe(1011);
    expect(client.frames.some((f) => f.type === 'message')).toBe(false);
    expect(lines.join('')).toContain('does not match the chat protocol schema');
  });

  it('a chat replay response that violates the schema is a 500 problem and is logged', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        lines.push(chunk.toString());
        cb();
      },
    });
    const { s, base } = await start({
      logger: { level: 'error', stream },
      chatHooks: { replayHook: (b) => ({ ...b, next_from_ms: -1 }) },
    });
    const replay = [...s.domain.replays.values()][0];
    const res = await fetch(`${base}/chat/replays/${replay?.id}/messages`);
    expect(res.status).toBe(500);
    expect(res.headers.get('content-type')).toContain('application/problem+json');
    expect(await res.json()).toMatchObject({ status: 500, code: 'internal_error' });
    expect(lines.join('')).toContain('does not match the chat protocol schema');
  });
});

// ---- B3: permissions and room state ----------------------------------------------

describe('B3: can_post and room state in hello', () => {
  it('a guest gets can_post false with login_required, and cannot post', async () => {
    const { connect } = await start();
    const { client, hello } = await connect('aurora');
    expect(hello).toMatchObject({
      room: 'open',
      can_post: false,
      cannot_post_reason: 'login_required',
    });
    expect(await say(client, 'hi')).toEqual({ type: 'error', code: 'not_allowed' });
  });

  it('an unverified user gets email_not_verified', async () => {
    const { s, connect } = await start();
    const { client, hello } = await connect('aurora', await login(s, 'unverified'));
    expect(hello).toMatchObject({ can_post: false, cannot_post_reason: 'email_not_verified' });
    expect(await say(client, 'hi')).toMatchObject({ code: 'not_allowed' });
  });

  it('an operator gets operator', async () => {
    const { s, connect } = await start();
    const { client, hello } = await connect('aurora', await login(s, 'operator'));
    expect(hello).toMatchObject({ can_post: false, cannot_post_reason: 'operator' });
    expect(await say(client, 'hi')).toMatchObject({ code: 'not_allowed' });
  });

  it('a banned user gets banned; a verified viewer can post', async () => {
    const { s, connect } = await start();
    const owner = await login(s, 'aurora');
    await s.call('PUT', `${V1}/me/channel/chat/bans/${asUser(s, 'chef_mia').id}`, { token: owner });
    const mia = await login(s, 'chef_mia');
    const banned = await connect('aurora', mia);
    expect(banned.hello).toMatchObject({ can_post: false, cannot_post_reason: 'banned' });
    // The ban is per room.
    const other = await connect('pixel_pete', mia);
    expect(other.hello).toMatchObject({ can_post: true, cannot_post_reason: null });
  });

  it('the room is closed when the channel is offline, and a post gets room_closed', async () => {
    const { s, connect } = await start();
    const { client, hello } = await connect('trail_ben', await login(s, 'chef_mia'));
    expect(hello).toMatchObject({ room: 'closed', can_post: true, history: [] });
    expect(await say(client, 'anyone?')).toEqual({ type: 'error', code: 'room_closed' });
  });

  it('a disabled channel closes the room for open sockets; new connections get 4003', async () => {
    const { s, connect, wsUrl } = await start();
    const op = await login(s, 'operator');
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    const token = (await s.call('POST', `${V1}/channels/aurora/chat-token`)).body.token as string;
    const res = await s.call('POST', `${V1}/admin/channels/aurora/disable`, { token: op });
    expect(res.status).toBe(200);
    expect(await client.nextType('room')).toEqual({ type: 'room', state: 'closed' });
    expect(await say(client, 'still there?')).toEqual({ type: 'error', code: 'room_closed' });

    const late = await Client.open(wsUrl);
    clients.push(late);
    late.send({ type: 'auth', token });
    expect(await late.closed()).toBe(4003);
    expect((await s.call('POST', `${V1}/channels/aurora/chat-token`)).status).toBe(404);
  });

  it('a suspended owner closes the room, and the token of the channel is refused (4003)', async () => {
    const { s, connect, wsUrl } = await start();
    const op = await login(s, 'operator');
    const { client } = await connect('pixel_pete');
    const token = (await s.call('POST', `${V1}/channels/pixel_pete/chat-token`)).body
      .token as string;
    const owner = asUser(s, 'pixel_pete');
    await s.call('POST', `${V1}/admin/users/${owner.id}/suspend`, { token: op });
    expect(await client.nextType('room')).toEqual({ type: 'room', state: 'closed' });
    const late = await Client.open(wsUrl);
    clients.push(late);
    late.send({ type: 'auth', token });
    expect(await late.closed()).toBe(4003);
  });

  it('room frames follow the live state; reconnecting keeps the room open', async () => {
    const { s, connect } = await start();
    const { client } = await connect('aurora');
    await s.setState('aurora', 'reconnecting');
    expect(await client.collect(150, (f) => f.type === 'room')).toEqual([]);
    await s.setState('aurora', 'offline');
    expect(await client.nextType('room')).toEqual({ type: 'room', state: 'closed' });
    await s.setState('aurora', 'live');
    expect(await client.nextType('room')).toEqual({ type: 'room', state: 'open' });
    // The streamer ends the broadcast through REST.
    const owner = await login(s, 'aurora');
    await s.call('POST', `${V1}/me/channel/end-broadcast`, { token: owner });
    expect(await client.nextType('room')).toEqual({ type: 'room', state: 'closed' });
  });

  it('after suspension the renewed token gives can_post false (login_required)', async () => {
    const { s, connect } = await start();
    const op = await login(s, 'operator');
    const mia = await login(s, 'chef_mia');
    expect((await connect('aurora', mia)).hello.can_post).toBe(true);
    await s.call('POST', `${V1}/admin/users/${asUser(s, 'chef_mia').id}/suspend`, { token: op });
    const renewed = await connect('aurora', mia);
    expect(renewed.hello).toMatchObject({ can_post: false, cannot_post_reason: 'login_required' });
  });
});

// ---- B3: posting ------------------------------------------------------------------

describe('B3: posting rules', () => {
  it('stores and broadcasts a message to the room, the sender included; others rooms see nothing', async () => {
    const { s, connect } = await start();
    const { client: a } = await connect('aurora', await login(s, 'chef_mia'));
    const { client: b } = await connect('aurora');
    const { client: elsewhere } = await connect('pixel_pete');
    const echo = await say(a, 'hello room');
    expect(echo).toMatchObject({
      type: 'message',
      user_id: asUser(s, 'chef_mia').id,
      display_name: 'Chef Mia',
      role: 'viewer',
      text: 'hello room',
    });
    expect(echo.offset_ms).toBeGreaterThanOrEqual(0);
    expect((await b.nextType('message')).id).toBe(echo.id);
    expect(await elsewhere.collect(100, (f) => f.type === 'message')).toEqual([]);
    expect(messageOf(s, 'aurora').at(-1)?.id).toBe(echo.id);
  });

  it('owner messages have role streamer', async () => {
    const { s, connect } = await start();
    const { client } = await connect('aurora', await login(s, 'aurora'));
    expect(await say(client, 'welcome')).toMatchObject({
      role: 'streamer',
      display_name: 'Aurora Vale',
    });
  });

  it('display name is a snapshot from the token', async () => {
    const { s, connect } = await start();
    const mia = await login(s, 'chef_mia');
    const { client } = await connect('aurora', mia);
    asUser(s, 'chef_mia').displayName = 'Renamed';
    expect(await say(client, 'who am i')).toMatchObject({ display_name: 'Chef Mia' });
  });

  it('trims the text and turns newlines into single spaces', async () => {
    const { s, connect } = await start();
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    expect((await say(client, '  one\r\ntwo\nthree\rfour  \n')).text).toBe('one two three four');
  });

  it('empty (whitespace only) is rejected and does not use the rate budget', async () => {
    const { s, connect } = await start();
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    expect(await say(client, ' \r\n \t ')).toEqual({ type: 'error', code: 'empty' });
    expect(await say(client, 'now a real one')).toMatchObject({ type: 'message' });
  });

  it('too_long: 201 code points are rejected, 200 code points (emoji) are accepted', async () => {
    const { s, connect } = await start();
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    const emoji = '😀'; // one code point, two UTF-16 units
    expect(await say(client, emoji.repeat(201))).toEqual({ type: 'error', code: 'too_long' });
    await s.advance(1);
    const ok = await say(client, emoji.repeat(200));
    expect(ok).toMatchObject({ type: 'message' });
    expect([...ok.text]).toHaveLength(200);
  });

  it('rate limit: 1 post per second per user, with retry_after_ms', async () => {
    const { s, connect } = await start();
    const mia = await login(s, 'chef_mia');
    const { client } = await connect('aurora', mia);
    const { client: second } = await connect('pixel_pete', mia);
    expect(await say(client, 'first')).toMatchObject({ type: 'message' });
    const limited = await say(client, 'second');
    expect(limited).toMatchObject({ type: 'error', code: 'rate_limited' });
    expect(limited.retry_after_ms).toBeGreaterThan(0);
    expect(limited.retry_after_ms).toBeLessThanOrEqual(1000);
    // The limit is per user, not per socket or room.
    expect(await say(second, 'other room')).toMatchObject({ code: 'rate_limited' });
    expect(messageOf(s, 'aurora').filter((m) => m.text === 'second')).toEqual([]);
    await s.advance(1);
    expect(await say(client, 'third')).toMatchObject({ type: 'message' });
  });

  it('check order: room_closed, not_allowed, empty/too_long, rate_limited', async () => {
    const { s, connect } = await start();
    const mia = await login(s, 'chef_mia');
    // Guest on a closed room: room_closed before not_allowed.
    const guest = await connect('trail_ben');
    expect(await say(guest.client, '')).toMatchObject({ code: 'room_closed' });
    // Guest on an open room: not_allowed before empty.
    const guestOpen = await connect('aurora');
    expect(await say(guestOpen.client, '')).toMatchObject({ code: 'not_allowed' });
    // Viewer: empty before rate_limited.
    const { client } = await connect('aurora', mia);
    expect(await say(client, 'ok')).toMatchObject({ type: 'message' });
    expect(await say(client, '')).toMatchObject({ code: 'empty' });
    expect(await say(client, 'x'.repeat(201))).toMatchObject({ code: 'too_long' });
    expect(await say(client, 'fast')).toMatchObject({ code: 'rate_limited' });
  });

  it('ignores malformed and unknown frames and a second auth after hello', async () => {
    const { s, connect } = await start();
    const mia = await login(s, 'chef_mia');
    const { client } = await connect('aurora', mia);
    client.send('not json');
    client.send({ type: 'nope' });
    client.send({ type: 'post' });
    client.send({ type: 'post', text: 5 });
    client.send({ type: 'auth', token: 'whatever' });
    expect(await client.collect(150)).toEqual([]);
    expect(client.closeCode).toBeNull();
    expect(await say(client, 'still alive')).toMatchObject({ type: 'message' });
  });
});

// ---- B3: ban, unban, delete ------------------------------------------------------

describe('B3: moderation is pushed at once', () => {
  it('ban → permissions can_post false, post → not_allowed; unban → permissions can_post true', async () => {
    const { s, connect } = await start();
    const owner = await login(s, 'aurora');
    const mia = asUser(s, 'chef_mia');
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    const { client: other } = await connect('aurora', await login(s, 'pixel_pete'));
    expect(await say(client, 'before the ban')).toMatchObject({ type: 'message' });

    const ban = await s.call('PUT', `${V1}/me/channel/chat/bans/${mia.id}`, { token: owner });
    expect(ban.status).toBe(204);
    expect(await client.nextType('permissions')).toEqual({
      type: 'permissions',
      can_post: false,
      cannot_post_reason: 'banned',
    });
    await s.advance(1);
    expect(await say(client, 'after the ban')).toEqual({ type: 'error', code: 'not_allowed' });
    // A ban does not delete messages, and other users are not affected.
    expect(messageOf(s, 'aurora').some((m) => m.text === 'before the ban')).toBe(true);
    expect(other.frames.some((f) => f.type === 'permissions')).toBe(false);
    // A repeated ban changes nothing.
    await s.call('PUT', `${V1}/me/channel/chat/bans/${mia.id}`, { token: owner });
    expect(await client.collect(100, (f) => f.type === 'permissions')).toEqual([]);

    const unban = await s.call('DELETE', `${V1}/me/channel/chat/bans/${mia.id}`, {
      token: owner,
    });
    expect(unban.status).toBe(204);
    expect(await client.nextType('permissions')).toEqual({
      type: 'permissions',
      can_post: true,
      cannot_post_reason: null,
    });
    expect(await say(client, 'back again')).toMatchObject({ type: 'message' });
  });

  it('owner deletes a message → deleted to every socket of the room', async () => {
    const { s, connect } = await start();
    const owner = await login(s, 'aurora');
    const { client: mia } = await connect('aurora', await login(s, 'chef_mia'));
    const { client: guest } = await connect('aurora');
    const { client: elsewhere } = await connect('pixel_pete');
    const msg = await say(mia, 'to be deleted');
    await guest.nextType('message');
    const del = await s.call('DELETE', `${V1}/me/channel/chat/messages/${msg.id}`, {
      token: owner,
    });
    expect(del.status).toBe(204);
    expect(await mia.nextType('deleted')).toEqual({ type: 'deleted', id: msg.id });
    expect(await guest.nextType('deleted')).toEqual({ type: 'deleted', id: msg.id });
    expect(await elsewhere.collect(100, (f) => f.type === 'deleted')).toEqual([]);
    // A new connection no longer sees it in the history.
    const fresh = await connect('aurora');
    expect(fresh.hello.history.some((m: Frame) => m.id === msg.id)).toBe(false);
  });
});

// ---- B3: token lifetime and auth ---------------------------------------------------

describe('B3: token expiry and auth', () => {
  it('advancing /dev/clock by 5 minutes closes the socket with 4001', async () => {
    const { s, connect } = await start();
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    await s.advance(299);
    expect(await client.collect(100, (f) => f.type === 'error')).toEqual([]);
    expect(client.closeCode).toBeNull();
    await s.advance(2);
    expect(await client.closed()).toBe(4001);
  });

  it('the 1 s sweep closes an expired socket even without a dev route call', async () => {
    const { s, connect } = await start();
    const { client } = await connect('aurora');
    s.domain.config.clock.advance(301_000); // no `clock` event
    expect(await client.closed(2500)).toBe(4001);
  });

  it('an expired token in auth gives 4001, also after a newer token was issued', async () => {
    const { s, wsUrl } = await start();
    const old = (await s.call('POST', `${V1}/channels/aurora/chat-token`)).body.token as string;
    await s.advance(301);
    await s.call('POST', `${V1}/channels/aurora/chat-token`); // prunes the expired token
    const client = await Client.open(wsUrl);
    clients.push(client);
    client.send({ type: 'auth', token: old });
    expect(await client.closed()).toBe(4001);
  });

  it('a renewed token reconnects and history merges by id', async () => {
    const { s, connect } = await start();
    const mia = await login(s, 'chef_mia');
    const first = await connect('aurora', mia);
    const echo = await say(first.client, 'before expiry');
    await s.advance(301);
    expect(await first.client.closed()).toBe(4001);
    const second = await connect('aurora', mia);
    const ids = second.hello.history.map((m: Frame) => m.id);
    expect(ids.filter((id: string) => id === echo.id)).toHaveLength(1);
  });

  it('4002: no auth frame in time, a non-auth first frame, and a malformed first frame', async () => {
    const { wsUrl } = await start({ config: { chatAuthTimeoutMs: 150 } });
    const silent = await Client.open(wsUrl);
    clients.push(silent);
    expect(await silent.closed()).toBe(4002);

    for (const first of [{ type: 'post', text: 'hi' }, 'garbage', { type: 'auth' }]) {
      const c = await Client.open(wsUrl);
      clients.push(c);
      c.send(first);
      expect(await c.closed()).toBe(4002);
    }
  });

  it('4003: unknown token, deleted user, and a token whose channel became unavailable', async () => {
    const { s, wsUrl } = await start();
    const connectRaw = async (token: string) => {
      const c = await Client.open(wsUrl);
      clients.push(c);
      c.send({ type: 'auth', token });
      return c;
    };
    expect(await (await connectRaw('nope')).closed()).toBe(4003);

    const mia = await login(s, 'chef_mia');
    const userToken = (await s.call('POST', `${V1}/channels/aurora/chat-token`, { token: mia }))
      .body.token as string;
    await s.call('POST', `${V1}/me/delete`, { token: mia, body: { password: DEMO_PASSWORD } });
    expect(await (await connectRaw(userToken)).closed()).toBe(4003);

    const guestToken = (await s.call('POST', `${V1}/channels/pixel_pete/chat-token`)).body
      .token as string;
    const pete = await login(s, 'pixel_pete');
    await s.call('POST', `${V1}/me/delete`, { token: pete, body: { password: DEMO_PASSWORD } });
    expect(await (await connectRaw(guestToken)).closed()).toBe(4003);
  });
});

// ---- B3: history ------------------------------------------------------------------------

describe('B3: hello.history', () => {
  it('holds at most the 50 latest messages of the current broadcast, oldest first', async () => {
    const { s, connect } = await start();
    const ch = chan(s, 'chef_mia');
    const sender = {
      userId: asUser(s, 'chef_mia').id,
      displayName: 'Chef Mia',
      role: 'streamer' as const,
    };
    for (let i = 0; i < 55; i++) s.domain.postMessage(ch, sender, `m${i}`);
    const { hello } = await connect('chef_mia');
    expect(hello.history).toHaveLength(50);
    expect(hello.history.map((m: Frame) => m.text)).toEqual(
      Array.from({ length: 50 }, (_, i) => `m${i + 5}`),
    );
    const offsets = hello.history.map((m: Frame) => m.offset_ms);
    expect(offsets).toEqual([...offsets].sort((a: number, b: number) => a - b));
    // Messages of past broadcasts (seeded replays) are not in the history.
    const past = new Set(
      ch.broadcasts
        .filter((b) => b.endedAt !== null)
        .flatMap((b) => (s.domain.messages.get(b.id) ?? []).map((m) => m.id)),
    );
    expect(past.size).toBeGreaterThan(0);
    expect(hello.history.some((m: Frame) => past.has(m.id))).toBe(false);
  });

  it('is empty without a current broadcast, and for a new broadcast', async () => {
    const { s, connect } = await start();
    expect((await connect('trail_ben')).hello.history).toEqual([]);
    await s.setState('trail_ben', 'live');
    expect((await connect('trail_ben')).hello.history).toEqual([]);
  });
});

// ---- B3: account deletion -------------------------------------------------------------

describe('B3: account deletion', () => {
  it('sends user_messages_deleted to the rooms that held messages, then closes the user sockets with 4003', async () => {
    const { s, connect } = await start();
    const user = asUser(s, 'streamer');
    const session = await login(s, 'streamer');
    // Seeded replays hold messages of random accounts; keep this room free of the user's.
    for (const b of chan(s, 'chef_mia').broadcasts) {
      s.domain.messages.set(
        b.id,
        (s.domain.messages.get(b.id) ?? []).filter((m) => m.userId !== user.id),
      );
    }
    const own = await connect('aurora', session); // the user's own socket, in another room
    const { client: inPete } = await connect('pixel_pete');
    const { client: inAurora } = await connect('aurora');
    const { client: inOwnRoom } = await connect('streamer'); // the user's channel room (offline)
    const { client: untouched } = await connect('chef_mia'); // a room without messages of the user
    expect(await say(own.client, 'I was here')).toMatchObject({ type: 'message' });
    await s.advance(1);
    const petes = await connect('pixel_pete', session);
    expect(await say(petes.client, 'and here')).toMatchObject({ type: 'message' });

    const del = await s.call('POST', `${V1}/me/delete`, {
      token: session,
      body: { password: DEMO_PASSWORD },
    });
    expect(del.status).toBe(204);

    for (const c of [inPete, inAurora, inOwnRoom]) {
      expect(await c.nextType('user_messages_deleted')).toEqual({
        type: 'user_messages_deleted',
        user_id: user.id,
      });
    }
    expect(await own.client.closed()).toBe(4003);
    expect(await petes.client.closed()).toBe(4003);
    expect(await inOwnRoom.closed()).toBe(4003); // the sockets of the user's channel room
    expect(await untouched.collect(100, (f) => f.type === 'user_messages_deleted')).toEqual([]);
    expect(untouched.closeCode).toBeNull();
    expect(inPete.closeCode).toBeNull();
    expect(inAurora.closeCode).toBeNull();
  });
});

// ---- chat replay -------------------------------------------------------------------------

describe('B3: chat replay paging', () => {
  async function get(base: string, id: string, query = '') {
    const res = await fetch(`${base}/chat/replays/${id}/messages${query}`);
    const body = (await res.json()) as Frame;
    return { res, body };
  }

  /** A replay whose broadcast holds exactly these messages (offset, id). */
  function withMessages(s: TestServer, offsets: number[]) {
    const replay = [...s.domain.replays.values()].find((r) => r.handle === 'trail_ben');
    if (!replay) throw new Error('no replay');
    const list: ChatMessage[] = offsets.map((offsetMs, i) => ({
      id: `m${String(i).padStart(3, '0')}`,
      userId: asUser(s, 'trail_ben').id,
      displayName: 'Trail Ben',
      role: 'streamer',
      text: `t${i}`,
      sentAt: replay.startedAt + offsetMs,
      offsetMs,
    }));
    s.domain.messages.set(replay.broadcastId, list);
    return replay;
  }

  it('pages with an inclusive next_from_ms and covers every message exactly once', async () => {
    const { s, base } = await start();
    const replay = [...s.domain.replays.values()].find((r) => r.handle === 'trail_ben');
    const all = s.domain.messages.get(replay?.broadcastId ?? '') ?? [];
    expect(all.length).toBeGreaterThan(10);
    const got: Frame[] = [];
    let from = 0;
    for (let guard = 0; guard < 100; guard++) {
      const { res, body } = await get(base, replay?.id ?? '', `?from_ms=${from}&limit=7`);
      expect(res.status).toBe(200);
      expect(validators.chatReplayResponse(body), JSON.stringify(body)).toBe(true);
      got.push(...body.messages);
      if (body.next_from_ms === null) break;
      // Inclusive: the first message of the next page is at next_from_ms.
      expect(body.next_from_ms).toBeGreaterThanOrEqual(from);
      from = body.next_from_ms;
    }
    const expected = [...all].sort((a, b) => a.offsetMs - b.offsetMs || (a.id < b.id ? -1 : 1));
    expect(got.map((m) => m.id)).toEqual(expected.map((m) => m.id));
    expect(got[0]).toMatchObject({ role: expect.any(String), sent_at: expect.any(String) });
  });

  it('a page ends after the last message that shares its final offset_ms', async () => {
    const { s, base } = await start();
    const replay = withMessages(s, [10, 20, 20, 20, 30, 40, 40]);
    const ids = (b: Frame) => b.messages.map((m: Frame) => m.id);

    let r = (await get(base, replay.id, '?limit=1')).body;
    expect(ids(r)).toEqual(['m000']);
    expect(r.next_from_ms).toBe(20);

    r = (await get(base, replay.id, '?from_ms=20&limit=2')).body;
    expect(ids(r)).toEqual(['m001', 'm002', 'm003']); // longer than the limit
    expect(r.next_from_ms).toBe(30);

    r = (await get(base, replay.id, '?from_ms=20&limit=3')).body;
    expect(ids(r)).toEqual(['m001', 'm002', 'm003']);
    expect(r.next_from_ms).toBe(30);

    r = (await get(base, replay.id, '?from_ms=30&limit=1')).body;
    expect(ids(r)).toEqual(['m004']);
    expect(r.next_from_ms).toBe(40);

    r = (await get(base, replay.id, '?from_ms=40&limit=1')).body; // the rest, equal offsets
    expect(ids(r)).toEqual(['m005', 'm006']);
    expect(r.next_from_ms).toBeNull();

    r = (await get(base, replay.id, '?from_ms=41')).body;
    expect(r).toEqual({ messages: [], next_from_ms: null });
    // No overlap or gap: a page of exactly the remaining count ends with null.
    r = (await get(base, replay.id, '?from_ms=0&limit=7')).body;
    expect(r.messages).toHaveLength(7);
    expect(r.next_from_ms).toBeNull();
  });

  it('defaults: from_ms 0, limit 100', async () => {
    const { s, base } = await start();
    const replay = withMessages(
      s,
      Array.from({ length: 150 }, (_, i) => i),
    );
    const { body } = await get(base, replay.id);
    expect(body.messages).toHaveLength(100);
    expect(body.next_from_ms).toBe(100);
    expect(validators.chatReplayResponse(body)).toBe(true);
  });

  it('limit and from_ms bounds: 400 validation_failed problem+json', async () => {
    const { s, base } = await start();
    const replay = [...s.domain.replays.values()][0];
    for (const q of [
      '?limit=0',
      '?limit=201',
      '?limit=-1',
      '?limit=abc',
      '?limit=1.5',
      '?limit=',
      '?from_ms=-1',
      '?from_ms=abc',
      '?from_ms=1.5',
      '?from_ms=',
      '?from_ms=1&from_ms=2',
    ]) {
      const res = await fetch(`${base}/chat/replays/${replay?.id}/messages${q}`);
      expect(res.status, q).toBe(400);
      expect(res.headers.get('content-type'), q).toContain('application/problem+json');
      const body = (await res.json()) as Frame;
      expect(body, q).toMatchObject({ status: 400, code: 'validation_failed' });
      expect(body.errors.length, q).toBeGreaterThan(0);
    }
    const edge = await get(base, replay?.id ?? '', '?limit=200&from_ms=0');
    expect(edge.res.status).toBe(200);
    expect((await get(base, replay?.id ?? '', '?limit=1')).res.status).toBe(200);
  });

  it('404 problem+json: unknown, processing, failed, deleted, disabled and suspended', async () => {
    const { s, base } = await start();
    const check = async (id: string, label: string) => {
      const res = await fetch(`${base}/chat/replays/${id}/messages`);
      expect(res.status, label).toBe(404);
      expect(res.headers.get('content-type'), label).toContain('application/problem+json');
      expect(await res.json(), label).toMatchObject({ status: 404, code: 'not_found' });
    };
    await check('does-not-exist', 'unknown');

    // not ready: a fresh recorded broadcast of one minute → processing
    const owner = await login(s, 'aurora');
    await s.setState('aurora', 'offline'); // ends the seeded broadcast (a replay appears)
    const fresh = [...s.domain.replays.values()].find(
      (r) => r.handle === 'aurora' && r.state === 'processing',
    );
    expect(fresh).toBeDefined();
    await check(fresh?.id ?? '', 'processing');
    await s.advance(6);
    expect((await get(base, fresh?.id ?? '')).res.status).toBe(200);
    await s.call('POST', `/dev/replays/${fresh?.id}/state`, { body: { state: 'failed' } });
    await check(fresh?.id ?? '', 'failed');
    await s.call('POST', `/dev/replays/${fresh?.id}/state`, { body: { state: 'ready' } });
    expect((await get(base, fresh?.id ?? '')).res.status).toBe(200);

    // deleted through REST
    const del = await s.call('DELETE', `${V1}/me/channel/replays/${fresh?.id}`, { token: owner });
    expect(del.status).toBe(204);
    await check(fresh?.id ?? '', 'deleted');

    // disabled channel and suspended owner
    const op = await login(s, 'operator');
    const ben = [...s.domain.replays.values()].find((r) => r.handle === 'trail_ben');
    const kai = [...s.domain.replays.values()].find((r) => r.handle === 'quiet_kai');
    expect((await get(base, ben?.id ?? '')).res.status).toBe(200);
    await s.call('POST', `${V1}/admin/channels/trail_ben/disable`, { token: op });
    await check(ben?.id ?? '', 'disabled');
    await s.call('POST', `${V1}/admin/channels/trail_ben/enable`, { token: op });
    expect((await get(base, ben?.id ?? '')).res.status).toBe(200);
    await s.call('POST', `${V1}/admin/users/${asUser(s, 'quiet_kai').id}/suspend`, { token: op });
    await check(kai?.id ?? '', 'suspended');
  });
});

// ---- simulated chatters and reset ------------------------------------------------------

describe('simulated chatters and /dev/reset', () => {
  it('chatTick posts from seeded accounts in seeded live rooms only', async () => {
    const { s, connect } = await start();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { client } = await connect('aurora');
    const before = new Map([...s.domain.channels.keys()].map((h) => [h, messageOf(s, h).length]));
    s.chat.chatTick();
    const msg = await client.nextType('message');
    const chatterIds = new Set(s.domain.chatterIds);
    expect(chatterIds.has(msg.user_id)).toBe(true);
    for (const h of ['aurora', 'pixel_pete', 'chef_mia', 'lofi_luna']) {
      expect(messageOf(s, h).length, h).toBe((before.get(h) ?? 0) + 1);
    }
    for (const h of ['trail_ben', 'streamer']) expect(messageOf(s, h), h).toEqual([]);
    // A room that closed gets no chatter.
    const total = (h: string) =>
      chan(s, h).broadcasts.reduce((n, b) => n + (s.domain.messages.get(b.id)?.length ?? 0), 0);
    await s.setState('aurora', 'reconnecting');
    const quiet = total('aurora');
    await s.setState('aurora', 'offline');
    const closed = total('aurora');
    s.chat.chatTick();
    expect(total('aurora')).toBe(closed);
    expect(quiet).toBeGreaterThan(0);
  });

  it('chatTick skips a live room whose chatter pool is empty instead of throwing', async () => {
    const { s } = await start({ config: { drift: true } });
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const aurora = chan(s, 'aurora');
    // Every seeded chatter (the owner included, at domain level) is banned in this one live room.
    for (const id of s.domain.chatterIds) s.domain.banUser(aurora, id);
    expect(s.domain.roomOpen(aurora)).toBe(true);
    const before = messageOf(s, 'aurora').length;
    const other = messageOf(s, 'pixel_pete').length;
    expect(() => s.chat.chatTick()).not.toThrow();
    expect(messageOf(s, 'aurora').length).toBe(before);
    expect(messageOf(s, 'pixel_pete').length).toBe(other + 1); // the other rooms still chat
  });

  it('with MOCK_DRIFT on, chatters post by themselves; reset closes sockets and restarts them', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { s, connect } = await start({ config: { drift: true } });
    const { client } = await connect('aurora', await login(s, 'chef_mia'));
    const first = await client.nextType('message', 4000);
    expect(['viewer', 'streamer']).toContain(first.role);

    const reset = await s.call('POST', '/dev/reset');
    expect(reset.status).toBe(200);
    expect(await client.closed()).toBe(1012);

    const again = await connect('aurora');
    const second = await again.client.nextType('message', 4000);
    expect(second.id).not.toBe(first.id);
  });

  it('with MOCK_DRIFT=0 nobody chats; /dev/reset closes every socket, also before auth', async () => {
    const { s, connect, wsUrl } = await start();
    const { client } = await connect('aurora');
    const pending = await Client.open(wsUrl);
    clients.push(pending);
    expect(await client.collect(1300, (f) => f.type === 'message')).toEqual([]);
    expect((await s.call('POST', '/dev/reset')).status).toBe(200);
    expect(await client.closed()).toBe(1012);
    expect(await pending.closed()).toBe(1012);
    // The seed is back and a new token works after the reset.
    expect((await connect('aurora')).hello.room).toBe('open');
  });
});
