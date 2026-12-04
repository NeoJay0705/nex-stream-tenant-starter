import { describe, expect, it } from 'vitest';
import type { ChatMessage, ChatReplayResponse } from './protocol';
import {
  addPage,
  ChatReplayLoader,
  decideFetch,
  EMPTY_BUFFER,
  REPLAY_AHEAD_MS,
  REPLAY_LOOKBACK_MS,
  visibleAt,
  type ReplayBuffer,
} from './replay';

const msg = (id: string, offset: number): ChatMessage => ({
  id,
  user_id: 'u1',
  display_name: 'Ann',
  role: 'viewer',
  text: id,
  sent_at: '2026-12-04T10:00:00.000Z',
  offset_ms: offset,
});
const ids = (l: ChatMessage[]) => l.map((m) => m.id);

describe('decideFetch', () => {
  it('loads a window just before the playhead first (never before 0)', () => {
    expect(decideFetch(EMPTY_BUFFER, 0)).toEqual({ kind: 'reset', fromMs: 0 });
    expect(decideFetch(EMPTY_BUFFER, 200_000)).toEqual({
      kind: 'reset',
      fromMs: 200_000 - REPLAY_LOOKBACK_MS,
    });
  });
  const buf: ReplayBuffer = { windowStart: 100_000, nextFrom: 160_000, messages: [] };
  it('fetches the next page when the loaded range ends close ahead of the playhead', () => {
    expect(decideFetch(buf, 150_000)).toEqual({ kind: 'more', fromMs: 160_000 });
    expect(decideFetch(buf, 160_000 - REPLAY_AHEAD_MS - 1)).toEqual({ kind: 'none' });
  });
  it('a seek before the window resets it; a seek inside needs nothing', () => {
    expect(decideFetch(buf, 90_000)).toEqual({ kind: 'reset', fromMs: 30_000 });
    expect(decideFetch(buf, 105_000)).toEqual({ kind: 'none' });
  });
  it('a short forward seek past the end catches up page by page; a long one resets', () => {
    expect(decideFetch(buf, 200_000)).toEqual({ kind: 'more', fromMs: 160_000 });
    expect(decideFetch(buf, 160_000 + REPLAY_LOOKBACK_MS + 1)).toMatchObject({ kind: 'reset' });
  });
  it('does nothing once the last page is loaded', () => {
    expect(decideFetch({ ...buf, nextFrom: null }, 150_000)).toEqual({ kind: 'none' });
  });
});

describe('addPage / visibleAt', () => {
  it('de-duplicates by id, orders by offset, takes next_from_ms', () => {
    const b0: ReplayBuffer = { windowStart: 0, nextFrom: 0, messages: [] };
    const b1 = addPage(b0, { messages: [msg('a', 10), msg('b', 20)], next_from_ms: 20 });
    const b2 = addPage(b1, {
      messages: [msg('b', 20), msg('c', 20), msg('d', 30)],
      next_from_ms: null,
    });
    expect(ids(b2.messages)).toEqual(['a', 'b', 'c', 'd']);
    expect(b2.nextFrom).toBeNull();
  });
  it('shows messages with offset_ms <= position, the latest `max` of them', () => {
    const l = [msg('a', 10), msg('b', 20), msg('c', 20), msg('d', 30)];
    expect(ids(visibleAt(l, 9))).toEqual([]);
    expect(ids(visibleAt(l, 20))).toEqual(['a', 'b', 'c']);
    expect(ids(visibleAt(l, 1000))).toEqual(['a', 'b', 'c', 'd']);
    expect(ids(visibleAt(l, 1000, 2))).toEqual(['c', 'd']);
  });
});

describe('ChatReplayLoader', () => {
  /** A fake chat replay route: messages every 10 s, pages of 3. */
  const all = Array.from({ length: 30 }, (_, i) => msg(`m${i}`, i * 10_000));
  function server(calls: number[]) {
    return (from: number): Promise<ChatReplayResponse> => {
      calls.push(from);
      const rest = all.filter((m) => m.offset_ms >= from);
      const page = rest.slice(0, 3);
      const next = rest[3];
      return Promise.resolve({ messages: page, next_from_ms: next ? next.offset_ms : null });
    };
  }
  const settle = () => new Promise((r) => setTimeout(r, 0));

  it('loads ahead of the playhead and keeps filling until far enough ahead', async () => {
    const calls: number[] = [];
    const loader = new ChatReplayLoader(server(calls));
    loader.update(5_000);
    await settle();
    await settle();
    expect(calls[0]).toBe(0);
    expect(calls.length).toBeGreaterThan(1);
    const loaded = loader.getSnapshot().messages;
    expect(loaded.at(-1)!.offset_ms).toBeGreaterThanOrEqual(30_000);
    expect(new Set(ids(loaded)).size).toBe(loaded.length);
  });

  it('a seek far forward starts a new window; a seek back before it starts another', async () => {
    const calls: number[] = [];
    const loader = new ChatReplayLoader(server(calls));
    loader.update(0);
    await settle();
    await settle();
    calls.length = 0;
    loader.update(200_000);
    await settle();
    expect(calls[0]).toBe(200_000 - REPLAY_LOOKBACK_MS);
    expect(loader.getSnapshot().messages[0]!.offset_ms).toBeGreaterThanOrEqual(140_000);
    calls.length = 0;
    loader.update(20_000);
    await settle();
    expect(calls[0]).toBe(0);
    expect(ids(visibleAt(loader.getSnapshot().messages, 20_000))).toEqual(['m0', 'm1', 'm2']);
  });

  it('drops a response that arrives after a newer seek', async () => {
    const pending: ((r: ChatReplayResponse) => void)[] = [];
    const loader = new ChatReplayLoader(
      () => new Promise<ChatReplayResponse>((resolve) => pending.push(resolve)),
    );
    loader.update(0);
    loader.update(500_000); // seek while the first request is open
    pending[0]!({ messages: [msg('old', 0)], next_from_ms: null });
    await settle();
    expect(loader.getSnapshot().messages).toEqual([]);
    pending[1]!({ messages: [msg('new', 450_000)], next_from_ms: null });
    await settle();
    expect(ids(loader.getSnapshot().messages)).toEqual(['new']);
  });

  it('stops on an error until retry()', async () => {
    let calls = 0;
    const loader = new ChatReplayLoader(() => {
      calls++;
      return calls === 1
        ? Promise.reject(new Error('x'))
        : Promise.resolve({ messages: [msg('a', 0)], next_from_ms: null });
    });
    loader.update(0);
    await settle();
    expect(loader.getSnapshot().error).toBeTruthy();
    loader.update(1000);
    expect(calls).toBe(1);
    loader.retry();
    await settle();
    expect(loader.getSnapshot().error).toBeNull();
    expect(ids(loader.getSnapshot().messages)).toEqual(['a']);
  });
});
