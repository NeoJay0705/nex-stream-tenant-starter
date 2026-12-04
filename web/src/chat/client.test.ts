import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatClient, type SocketLike } from './client';

class FakeSocket implements SocketLike {
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  sent: Record<string, unknown>[] = [];
  closed: number | undefined;
  constructor(readonly url: string) {}
  send(data: string) {
    this.sent.push(JSON.parse(data) as Record<string, unknown>);
  }
  close(code?: number) {
    this.closed = code;
  }
  // test helpers
  open() {
    this.onopen?.();
  }
  frame(f: Record<string, unknown>) {
    this.onmessage?.({ data: JSON.stringify(f) });
  }
  drop(code: number) {
    this.onclose?.({ code });
  }
}

const message = (id: string, offset: number) => ({
  type: 'message',
  id,
  user_id: 'u1',
  display_name: 'Ann',
  role: 'viewer',
  text: id,
  sent_at: '2026-12-04T10:00:00.000Z',
  offset_ms: offset,
});
const hello = (history: Record<string, unknown>[] = []) => ({
  type: 'hello',
  room: 'open',
  can_post: true,
  cannot_post_reason: null,
  history,
});

function setup(fetchToken?: () => Promise<{ ws_url: string; token: string }>) {
  const sockets: FakeSocket[] = [];
  let n = 0;
  const tokens = vi.fn(
    fetchToken ?? (() => Promise.resolve({ ws_url: '/chat/ws', token: `t${++n}` })),
  );
  const client = new ChatClient({
    fetchToken: tokens,
    isUnavailable: (e) => e instanceof Error && e.message === 'gone',
    createSocket: (url) => {
      const s = new FakeSocket(url);
      sockets.push(s);
      return s;
    },
    origin: 'http://localhost:5173',
    random: () => 1,
  });
  return { client, sockets, tokens };
}
const flush = () => vi.advanceTimersByTimeAsync(0);

describe('ChatClient', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('opens ws://…/chat/ws, sends auth first (token not in the URL) and reads hello', async () => {
    const { client, sockets } = setup();
    client.start();
    await flush();
    const s = sockets[0] as FakeSocket;
    expect(s.url).toBe('ws://localhost:5173/chat/ws');
    expect(s.url).not.toContain('t1');
    s.open();
    expect(s.sent).toEqual([{ type: 'auth', token: 't1' }]);
    s.frame(hello([message('a', 1)]));
    expect(client.getSnapshot()).toMatchObject({ status: 'open', room: 'open', canPost: true });
    expect(client.getSnapshot().messages.map((m) => m.id)).toEqual(['a']);
    expect(client.post('hi')).toBe(true);
    expect(s.sent[1]).toEqual({ type: 'post', text: 'hi' });
  });

  it('does not post before hello', async () => {
    const { client, sockets } = setup();
    client.start();
    await flush();
    sockets[0]?.open();
    expect(client.post('hi')).toBe(false);
  });

  it('applies message, deleted, user_messages_deleted, room, permissions and error frames', async () => {
    const { client, sockets } = setup();
    client.start();
    await flush();
    const s = sockets[0] as FakeSocket;
    s.open();
    s.frame(hello());
    s.frame(message('a', 1));
    s.frame(message('a', 1)); // echo / overlap: no duplicate
    s.frame({ ...message('b', 2), user_id: 'u2' });
    expect(client.getSnapshot().messages.map((m) => m.id)).toEqual(['a', 'b']);
    s.frame({ type: 'deleted', id: 'a' });
    expect(client.getSnapshot().messages.map((m) => m.id)).toEqual(['b']);
    s.frame({ type: 'user_messages_deleted', user_id: 'u2' });
    expect(client.getSnapshot().messages).toEqual([]);
    s.frame({ type: 'room', state: 'closed' });
    expect(client.getSnapshot().room).toBe('closed');
    s.frame({ type: 'permissions', can_post: false, cannot_post_reason: 'banned' });
    expect(client.getSnapshot()).toMatchObject({ canPost: false, reason: 'banned' });
    s.frame({ type: 'error', code: 'rate_limited', retry_after_ms: 500 });
    expect(client.getSnapshot().notice).toMatchObject({ code: 'rate_limited', retryAfterMs: 500 });
    s.frame({ type: 'junk' }); // ignored
    expect(client.getSnapshot().status).toBe('open');
  });

  it('4001: gets a new token and reconnects at once; history merges without duplicates', async () => {
    const { client, sockets, tokens } = setup();
    client.start();
    await flush();
    const first = sockets[0] as FakeSocket;
    first.open();
    first.frame(hello([message('a', 1), message('b', 2)]));
    first.drop(4001);
    await flush(); // no timer advance: immediate
    expect(tokens).toHaveBeenCalledTimes(2);
    const second = sockets[1] as FakeSocket;
    second.open();
    expect(second.sent[0]).toEqual({ type: 'auth', token: 't2' });
    second.frame(hello([message('b', 2), message('c', 3)]));
    expect(client.getSnapshot().messages.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  it('4003 stops: no new token, no new socket', async () => {
    const { client, sockets, tokens } = setup();
    client.start();
    await flush();
    sockets[0]?.open();
    sockets[0]?.frame(hello());
    sockets[0]?.drop(4003);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(client.getSnapshot().status).toBe('unavailable');
    expect(tokens).toHaveBeenCalledTimes(1);
    expect(sockets).toHaveLength(1);
  });

  it.each([4002, 1011, 1012, 1006])('%i reconnects with backoff (1 s, then 2 s)', async (code) => {
    const { client, sockets } = setup();
    client.start();
    await flush();
    sockets[0]?.open();
    sockets[0]?.drop(code); // before hello: the attempt counter is not reset
    expect(client.getSnapshot().status).toBe('connecting');
    await vi.advanceTimersByTimeAsync(999);
    expect(sockets).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(sockets).toHaveLength(2);
    sockets[1]?.drop(code);
    await vi.advanceTimersByTimeAsync(1999);
    expect(sockets).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(sockets).toHaveLength(3);
  });

  it('shows "reconnecting" after a loss and resets the backoff on hello', async () => {
    const { client, sockets } = setup();
    client.start();
    await flush();
    sockets[0]?.open();
    sockets[0]?.frame(hello());
    sockets[0]?.drop(1006);
    expect(client.getSnapshot().status).toBe('reconnecting');
    await vi.advanceTimersByTimeAsync(1000);
    sockets[1]?.open();
    sockets[1]?.frame(hello());
    expect(client.getSnapshot().status).toBe('open');
    sockets[1]?.drop(1006);
    await vi.advanceTimersByTimeAsync(1000); // back to 1 s
    expect(sockets).toHaveLength(3);
  });

  it('a failed token request retries with backoff; an unavailable channel (404) does not', async () => {
    let calls = 0;
    const retry = setup(() => {
      calls++;
      return calls === 1
        ? Promise.reject(new Error('net'))
        : Promise.resolve({ ws_url: '/chat/ws', token: 'x' });
    });
    retry.client.start();
    await flush();
    expect(retry.sockets).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(retry.sockets).toHaveLength(1);

    const gone = setup(() => Promise.reject(new Error('gone')));
    gone.client.start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(gone.client.getSnapshot().status).toBe('unavailable');
    expect(gone.tokens).toHaveBeenCalledTimes(1);
  });

  it('stop() closes the socket and ignores later events', async () => {
    const { client, sockets, tokens } = setup();
    client.start();
    await flush();
    const s = sockets[0] as FakeSocket;
    s.open();
    s.frame(hello());
    client.stop();
    expect(s.closed).toBe(1000);
    s.drop(1006);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(tokens).toHaveBeenCalledTimes(1);
  });
});
