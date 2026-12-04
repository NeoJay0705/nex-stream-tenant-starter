import { describe, expect, it } from 'vitest';
import type { ChatMessage } from './protocol';
import {
  appendMessage,
  backoffMs,
  closeAction,
  MAX_MESSAGES,
  MAX_RENEWALS,
  mergeHistory,
  removeMessage,
  removeUserMessages,
} from './state';

const msg = (id: string, offset: number, user = 'u1'): ChatMessage => ({
  id,
  user_id: user,
  display_name: 'Ann',
  role: 'viewer',
  text: `text ${id}`,
  sent_at: '2026-12-04T10:00:00.000Z',
  offset_ms: offset,
});
const ids = (l: ChatMessage[]) => l.map((m) => m.id);

describe('closeAction (close codes)', () => {
  it('renews on 4001, but not forever', () => {
    expect(closeAction(4001)).toBe('renew');
    expect(closeAction(4001, MAX_RENEWALS - 1)).toBe('renew');
    expect(closeAction(4001, MAX_RENEWALS)).toBe('backoff');
  });
  it('stops on 4003', () => {
    expect(closeAction(4003)).toBe('stop');
  });
  it('backs off on 4002, 1011, 1012 and abnormal closes', () => {
    for (const code of [4002, 1011, 1012, 1006, 1001]) expect(closeAction(code)).toBe('backoff');
  });
});

describe('backoffMs', () => {
  it('doubles from 1 s and is capped at 30 s (no jitter at random = 1)', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 10].map((a) => backoffMs(a, 1))).toEqual([
      1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000,
    ]);
  });
  it('jitters between half and the full delay', () => {
    expect(backoffMs(2, 0)).toBe(2000);
    expect(backoffMs(2, 0.5)).toBe(3000);
  });
});

describe('message list', () => {
  it('append de-duplicates by id', () => {
    const l = appendMessage([msg('a', 1)], msg('b', 2));
    expect(ids(appendMessage(l, msg('b', 2)))).toEqual(['a', 'b']);
  });
  it('keeps at most MAX_MESSAGES (drops the oldest)', () => {
    let l: ChatMessage[] = [];
    for (let i = 0; i < MAX_MESSAGES + 5; i++) l = appendMessage(l, msg(`m${i}`, i));
    expect(l).toHaveLength(MAX_MESSAGES);
    expect(l[0]?.id).toBe('m5');
  });
  it('removes one message or all of a user', () => {
    const l = [msg('a', 1, 'x'), msg('b', 2, 'y'), msg('c', 3, 'x')];
    expect(ids(removeMessage(l, 'b'))).toEqual(['a', 'c']);
    expect(removeMessage(l, 'zzz')).toBe(l);
    expect(ids(removeUserMessages(l, 'x'))).toEqual(['b']);
    expect(removeUserMessages(l, 'nobody')).toBe(l);
  });
});

describe('mergeHistory (reconnect)', () => {
  it('never duplicates a message held and in the history', () => {
    const held = [msg('a', 1), msg('b', 2), msg('c', 3)];
    expect(ids(mergeHistory(held, [msg('b', 2), msg('c', 3), msg('d', 4)]))).toEqual([
      'a',
      'b',
      'c',
      'd',
    ]);
  });
  it('keeps older held messages the history no longer holds', () => {
    const held = [msg('a', 1), msg('b', 2)];
    expect(ids(mergeHistory(held, [msg('c', 10), msg('d', 11)]))).toEqual(['a', 'b', 'c', 'd']);
  });
  it('drops a held message inside the history range that the history lacks (deleted meanwhile)', () => {
    const held = [msg('a', 1), msg('b', 2), msg('c', 3)];
    expect(ids(mergeHistory(held, [msg('a', 1), msg('c', 3)]))).toEqual(['a', 'c']);
  });
  it('an empty history (no current broadcast) clears the list', () => {
    expect(mergeHistory([msg('a', 1)], [])).toEqual([]);
  });
});
