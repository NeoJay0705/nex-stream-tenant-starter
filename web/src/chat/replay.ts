import { ApiError } from '../api/errors';
import { parseChatReplayResponse, type ChatMessage, type ChatReplayResponse } from './protocol';

/** Page size of the chat replay requests (contract: 1 to 200, default 100). */
export const REPLAY_PAGE_LIMIT = 100;
/** Fetch the next page when the loaded range ends less than this far ahead of the playhead. */
export const REPLAY_AHEAD_MS = 30_000;
/** After a seek the window starts this far before the playhead, so the chat has recent context. */
export const REPLAY_LOOKBACK_MS = 60_000;
/** Messages shown at most (the latest ones at the playhead). */
export const REPLAY_VISIBLE_MAX = 200;

/** `GET {chat_replay_url}?from_ms=&limit=`; the URL is a path relative to the API origin. */
export async function fetchChatReplayPage(
  url: string,
  fromMs: number,
  limit = REPLAY_PAGE_LIMIT,
): Promise<ChatReplayResponse> {
  const target = new URL(url, window.location.origin);
  target.searchParams.set('from_ms', String(Math.max(0, Math.floor(fromMs))));
  target.searchParams.set('limit', String(limit));
  let res: Response;
  try {
    res = await fetch(target);
  } catch {
    throw new ApiError(0);
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, typeof body === 'object' && body ? body : {});
  }
  const parsed = parseChatReplayResponse(body);
  if (!parsed) throw new ApiError(500);
  return parsed;
}

/**
 * The loaded part of a chat replay: messages with `offset_ms` in `[windowStart, nextFrom)`, where
 * `nextFrom` is the inclusive start of the next page (null: nothing left, the window reaches the end).
 */
export interface ReplayBuffer {
  /** Null before the first load. */
  windowStart: number | null;
  nextFrom: number | null;
  messages: ChatMessage[];
}

export const EMPTY_BUFFER: ReplayBuffer = { windowStart: null, nextFrom: null, messages: [] };

export type ReplayDecision =
  { kind: 'reset'; fromMs: number } | { kind: 'more'; fromMs: number } | { kind: 'none' };

/**
 * What to fetch for a playhead position. A first load, a seek before the window and a seek more than
 * `REPLAY_LOOKBACK_MS` past its end start a new window just before the playhead; otherwise the next
 * page is fetched while the loaded range ends less than `REPLAY_AHEAD_MS` ahead (this also catches up
 * page by page after a short forward seek). A seek inside the window needs no request.
 */
export function decideFetch(buf: ReplayBuffer, positionMs: number): ReplayDecision {
  const pos = Math.max(0, Math.floor(positionMs));
  const fresh: ReplayDecision = { kind: 'reset', fromMs: Math.max(0, pos - REPLAY_LOOKBACK_MS) };
  if (buf.windowStart === null || pos < buf.windowStart) return fresh;
  if (buf.nextFrom === null) return { kind: 'none' };
  if (pos - buf.nextFrom > REPLAY_LOOKBACK_MS) return fresh;
  if (buf.nextFrom - pos < REPLAY_AHEAD_MS) return { kind: 'more', fromMs: buf.nextFrom };
  return { kind: 'none' };
}

/** Adds a page: de-duplicated by id, ordered by `offset_ms` (stable, so page order breaks ties). */
export function addPage(buf: ReplayBuffer, page: ChatReplayResponse): ReplayBuffer {
  const ids = new Set(buf.messages.map((m) => m.id));
  const fresh = page.messages.filter((m) => !ids.has(m.id));
  const messages = [...buf.messages, ...fresh].sort((a, b) => a.offset_ms - b.offset_ms);
  return { windowStart: buf.windowStart, nextFrom: page.next_from_ms, messages };
}

/** Messages already posted at the playhead (`offset_ms <= position`), the latest `max` of them. */
export function visibleAt(
  messages: ChatMessage[],
  positionMs: number,
  max = REPLAY_VISIBLE_MAX,
): ChatMessage[] {
  let end = 0;
  while (end < messages.length && (messages[end] as ChatMessage).offset_ms <= positionMs) end++;
  return messages.slice(Math.max(0, end - max), end);
}

export interface ReplaySnapshot {
  messages: ChatMessage[];
  loading: boolean;
  error: unknown;
}

/**
 * Follows a playhead: `update(positionMs)` is called as the video plays or seeks; the loader fetches
 * pages ahead of it (and starts a new window after a seek out of the loaded range). Stale responses
 * (from before a seek) are dropped. React-free; `fetchPage` is injected.
 */
export class ChatReplayLoader {
  private buf: ReplayBuffer = EMPTY_BUFFER;
  private snapshot: ReplaySnapshot = { messages: [], loading: true, error: null };
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private inflight = false;
  private failed = false;
  private position = 0;

  constructor(private readonly fetchPage: (fromMs: number) => Promise<ChatReplayResponse>) {}

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = (): ReplaySnapshot => this.snapshot;

  /** Forgets the error and loads again from the current position. */
  retry(): void {
    this.failed = false;
    this.snapshot = { ...this.snapshot, error: null, loading: true };
    this.emit();
    this.update(this.position);
  }

  update(positionMs: number): void {
    this.position = positionMs;
    if (this.failed) return;
    const decision = decideFetch(this.buf, positionMs);
    if (decision.kind === 'none') return;
    if (decision.kind === 'more' && this.inflight) return;
    if (decision.kind === 'reset') {
      this.generation++;
      this.buf = {
        windowStart: decision.fromMs,
        nextFrom: decision.fromMs,
        messages: [],
      };
      this.snapshot = { messages: [], loading: true, error: null };
      this.emit();
    }
    this.load(decision.fromMs);
  }

  private load(fromMs: number): void {
    const gen = this.generation;
    this.inflight = true;
    this.fetchPage(fromMs).then(
      (page) => {
        if (gen !== this.generation) return;
        this.inflight = false;
        this.buf = addPage(this.buf, page);
        this.snapshot = { messages: this.buf.messages, loading: false, error: null };
        this.emit();
        this.update(this.position); // keep filling until the range is far enough ahead
      },
      (error: unknown) => {
        if (gen !== this.generation) return;
        this.inflight = false;
        this.failed = true;
        this.snapshot = { ...this.snapshot, loading: false, error };
        this.emit();
      },
    );
  }

  private emit(): void {
    this.listeners.forEach((l) => l());
  }
}
