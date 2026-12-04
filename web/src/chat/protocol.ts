// Wire types and runtime guards of the chat protocol (`api/chat-protocol.md`, `chat-protocol.schema.json`).
// A frame that fails its guard is ignored by the client (never trusted, never rendered).

export type CannotPostReason = 'login_required' | 'email_not_verified' | 'operator' | 'banned';
export type RoomState = 'open' | 'closed';
export type ChatErrorCode = 'rate_limited' | 'too_long' | 'empty' | 'room_closed' | 'not_allowed';

export interface ChatMessage {
  id: string;
  user_id: string;
  display_name: string;
  role: 'viewer' | 'streamer';
  text: string;
  sent_at: string;
  offset_ms: number;
}

export type ServerFrame =
  | {
      type: 'hello';
      room: RoomState;
      can_post: boolean;
      cannot_post_reason: CannotPostReason | null;
      history: ChatMessage[];
    }
  | ({ type: 'message' } & ChatMessage)
  | { type: 'deleted'; id: string }
  | { type: 'user_messages_deleted'; user_id: string }
  | { type: 'room'; state: RoomState }
  | { type: 'permissions'; can_post: boolean; cannot_post_reason: CannotPostReason | null }
  | { type: 'error'; code: ChatErrorCode; retry_after_ms?: number };

export interface ChatReplayResponse {
  messages: ChatMessage[];
  next_from_ms: number | null;
}

/** Close codes of the chat service and what the client does about each (section 2 of the contract). */
export const CLOSE = {
  tokenExpired: 4001,
  noAuth: 4002,
  forbidden: 4003,
} as const;

/** Text limit in Unicode code points (the server counts code points, not UTF-16 units). */
export const MAX_CODE_POINTS = 200;

export function codePointLength(text: string): number {
  return [...text].length;
}

const REASONS = ['login_required', 'email_not_verified', 'operator', 'banned'] as const;
const ERROR_CODES = ['rate_limited', 'too_long', 'empty', 'room_closed', 'not_allowed'] as const;

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === 'string';
const isId = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isRoom = (v: unknown): v is RoomState => v === 'open' || v === 'closed';

function isReason(v: unknown): v is CannotPostReason | null {
  return v === null || (REASONS as readonly unknown[]).includes(v);
}

/** `cannot_post_reason` is null if and only if `can_post` is true. */
function permissionOk(o: Record<string, unknown>): boolean {
  if (typeof o.can_post !== 'boolean' || !isReason(o.cannot_post_reason)) return false;
  return o.can_post === (o.cannot_post_reason === null);
}

export function isChatMessage(v: unknown): v is ChatMessage {
  return (
    isObject(v) &&
    isId(v.id) &&
    isId(v.user_id) &&
    isId(v.display_name) &&
    (v.role === 'viewer' || v.role === 'streamer') &&
    isString(v.text) &&
    isString(v.sent_at) &&
    typeof v.offset_ms === 'number' &&
    Number.isInteger(v.offset_ms) &&
    v.offset_ms >= 0
  );
}

/** Copies the contract fields only (a frame's `type` or unknown fields do not leak into a message). */
function pickMessage(o: ChatMessage): ChatMessage {
  return {
    id: o.id,
    user_id: o.user_id,
    display_name: o.display_name,
    role: o.role,
    text: o.text,
    sent_at: o.sent_at,
    offset_ms: o.offset_ms,
  };
}

/** The stored-message fields of a `message` frame (without `type`). */
export function toMessage(m: ChatMessage): ChatMessage {
  return pickMessage(m);
}

/** Parses one server text frame; null for anything that is not a valid frame of the contract. */
export function parseServerFrame(data: unknown): ServerFrame | null {
  let o: unknown = data;
  if (typeof data === 'string') {
    try {
      o = JSON.parse(data);
    } catch {
      return null;
    }
  }
  if (!isObject(o)) return null;
  switch (o.type) {
    case 'hello':
      if (
        isRoom(o.room) &&
        permissionOk(o) &&
        Array.isArray(o.history) &&
        o.history.every(isChatMessage)
      ) {
        return {
          type: 'hello',
          room: o.room,
          can_post: o.can_post as boolean,
          cannot_post_reason: o.cannot_post_reason as CannotPostReason | null,
          history: o.history.map(pickMessage),
        };
      }
      return null;
    case 'message':
      return isChatMessage(o) ? { type: 'message', ...pickMessage(o) } : null;
    case 'deleted':
      return isId(o.id) ? { type: 'deleted', id: o.id } : null;
    case 'user_messages_deleted':
      return isId(o.user_id) ? { type: 'user_messages_deleted', user_id: o.user_id } : null;
    case 'room':
      return isRoom(o.state) ? { type: 'room', state: o.state } : null;
    case 'permissions':
      return permissionOk(o)
        ? {
            type: 'permissions',
            can_post: o.can_post as boolean,
            cannot_post_reason: o.cannot_post_reason as CannotPostReason | null,
          }
        : null;
    case 'error': {
      if (!(ERROR_CODES as readonly unknown[]).includes(o.code)) return null;
      const code = o.code as ChatErrorCode;
      const retry = o.retry_after_ms;
      if (typeof retry === 'number' && Number.isFinite(retry) && retry >= 0) {
        return { type: 'error', code, retry_after_ms: retry };
      }
      return { type: 'error', code };
    }
    default:
      return null;
  }
}

export function parseChatReplayResponse(v: unknown): ChatReplayResponse | null {
  if (!isObject(v) || !Array.isArray(v.messages) || !v.messages.every(isChatMessage)) return null;
  const next = v.next_from_ms;
  if (next !== null && !(typeof next === 'number' && Number.isInteger(next) && next >= 0)) {
    return null;
  }
  return {
    messages: v.messages.map(pickMessage),
    next_from_ms: next,
  };
}
