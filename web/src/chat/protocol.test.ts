import { describe, expect, it } from 'vitest';
import { codePointLength, parseChatReplayResponse, parseServerFrame } from './protocol';
import { socketUrl } from './url';

const message = {
  id: 'm1',
  user_id: 'u1',
  display_name: 'Ann',
  role: 'viewer',
  text: '<b>hi</b> https://example.com',
  sent_at: '2026-12-04T10:00:00.000Z',
  offset_ms: 1200,
};

describe('parseServerFrame', () => {
  it('accepts every frame of the contract', () => {
    const frames: unknown[] = [
      { type: 'hello', room: 'open', can_post: true, cannot_post_reason: null, history: [message] },
      { type: 'hello', room: 'closed', can_post: false, cannot_post_reason: 'banned', history: [] },
      { type: 'message', ...message },
      { type: 'deleted', id: 'm1' },
      { type: 'user_messages_deleted', user_id: 'u1' },
      { type: 'room', state: 'closed' },
      { type: 'permissions', can_post: false, cannot_post_reason: 'login_required' },
      { type: 'error', code: 'rate_limited', retry_after_ms: 700 },
      { type: 'error', code: 'empty' },
    ];
    for (const f of frames)
      expect(parseServerFrame(JSON.stringify(f))?.type).toBe((f as { type: string }).type);
  });
  it('keeps the text as it is (no HTML handling)', () => {
    const f = parseServerFrame({ type: 'message', ...message });
    expect(f?.type === 'message' && f.text).toBe(message.text);
  });
  it('drops fields that are not part of a message', () => {
    const f = parseServerFrame({ type: 'message', ...message });
    expect(f && Object.keys(f).sort()).toEqual(['type', ...Object.keys(message)].sort());
  });
  it('rejects invalid frames', () => {
    const bad: unknown[] = [
      'not json',
      '[]',
      { type: 'nope' },
      { type: 'hello', room: 'open', can_post: true, cannot_post_reason: 'banned', history: [] },
      { type: 'hello', room: 'open', can_post: false, cannot_post_reason: null, history: [] },
      { type: 'hello', room: 'ajar', can_post: true, cannot_post_reason: null, history: [] },
      { type: 'hello', room: 'open', can_post: true, cannot_post_reason: null, history: [{}] },
      { type: 'message', ...message, role: 'admin' },
      { type: 'message', ...message, offset_ms: -1 },
      { type: 'message', ...message, offset_ms: 1.5 },
      { type: 'deleted' },
      { type: 'room', state: 'x' },
      { type: 'permissions', can_post: true, cannot_post_reason: 'operator' },
      { type: 'error', code: 'boom' },
    ];
    for (const f of bad)
      expect(parseServerFrame(typeof f === 'string' ? f : JSON.stringify(f))).toBeNull();
  });
});

describe('parseChatReplayResponse', () => {
  it('checks messages and next_from_ms', () => {
    expect(parseChatReplayResponse({ messages: [message], next_from_ms: 5000 })?.next_from_ms).toBe(
      5000,
    );
    expect(parseChatReplayResponse({ messages: [], next_from_ms: null })).not.toBeNull();
    expect(parseChatReplayResponse({ messages: [{}], next_from_ms: null })).toBeNull();
    expect(parseChatReplayResponse({ messages: [], next_from_ms: -1 })).toBeNull();
    expect(parseChatReplayResponse({ messages: [] })).toBeNull();
  });
});

describe('codePointLength', () => {
  it('counts Unicode code points, not UTF-16 units', () => {
    expect(codePointLength('abc')).toBe(3);
    expect(codePointLength('你好')).toBe(2);
    expect(codePointLength('😀😀')).toBe(2);
    expect('😀'.length).toBe(2);
  });
});

describe('socketUrl', () => {
  it('switches http to ws and https to wss, keeping the host', () => {
    expect(socketUrl('/chat/ws', 'http://localhost:5173')).toBe('ws://localhost:5173/chat/ws');
    expect(socketUrl('/chat/ws', 'https://api.example.com')).toBe('wss://api.example.com/chat/ws');
  });
});
