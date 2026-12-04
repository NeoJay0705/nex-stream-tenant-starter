import { CLOSE, type ChatMessage } from './protocol';

/** Messages kept in memory per room; older ones scroll out of the list for good. */
export const MAX_MESSAGES = 300;

/** What to do when the socket closes (section 2 of `api/chat-protocol.md`). */
export type CloseAction = 'renew' | 'backoff' | 'stop';

/** Consecutive `4001` renewals without a `hello` before the client backs off instead of looping. */
export const MAX_RENEWALS = 3;

export function closeAction(code: number, renewalsInRow = 0): CloseAction {
  if (code === CLOSE.forbidden) return 'stop';
  if (code === CLOSE.tokenExpired) return renewalsInRow < MAX_RENEWALS ? 'renew' : 'backoff';
  // 4002, 1011, 1012 (mock restart), 1006 (abnormal) and anything else: reconnect with backoff.
  return 'backoff';
}

export const BACKOFF_BASE_MS = 1000;
export const BACKOFF_MAX_MS = 30_000;

/** Delay before reconnect attempt `attempt` (0-based): 1 s, 2 s, 4 s … capped at 30 s, with jitter in [½, 1]. */
export function backoffMs(attempt: number, random: number = Math.random()): number {
  const base = Math.min(BACKOFF_MAX_MS, BACKOFF_BASE_MS * 2 ** Math.max(0, attempt));
  return Math.round(base * (0.5 + 0.5 * Math.min(1, Math.max(0, random))));
}

function cap(list: ChatMessage[]): ChatMessage[] {
  return list.length > MAX_MESSAGES ? list.slice(list.length - MAX_MESSAGES) : list;
}

/** A new message: appended, unless one with the same id is already there (clients de-duplicate by id). */
export function appendMessage(list: ChatMessage[], m: ChatMessage): ChatMessage[] {
  return list.some((x) => x.id === m.id) ? list : cap([...list, m]);
}

/**
 * Merges the `hello.history` of a (re)connection into the messages already held, by id.
 * - history ids are never duplicated;
 * - older messages not in the history stay (the history holds only the latest 50);
 * - a held message not older than the history's start but absent from it is gone (deleted while
 *   disconnected), and an empty history means the room has no current broadcast: nothing is kept.
 */
export function mergeHistory(held: ChatMessage[], history: ChatMessage[]): ChatMessage[] {
  const first = history[0];
  if (!first) return [];
  const ids = new Set(history.map((m) => m.id));
  const older = held.filter((m) => !ids.has(m.id) && m.offset_ms <= first.offset_ms);
  return cap([...older, ...history]);
}

export function removeMessage(list: ChatMessage[], id: string): ChatMessage[] {
  return list.some((m) => m.id === id) ? list.filter((m) => m.id !== id) : list;
}

export function removeUserMessages(list: ChatMessage[], userId: string): ChatMessage[] {
  return list.some((m) => m.user_id === userId) ? list.filter((m) => m.user_id !== userId) : list;
}
