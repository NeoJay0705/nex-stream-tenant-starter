import {
  parseServerFrame,
  toMessage,
  type CannotPostReason,
  type ChatErrorCode,
  type ChatMessage,
  type RoomState,
} from './protocol';
import {
  appendMessage,
  backoffMs,
  closeAction,
  mergeHistory,
  removeMessage,
  removeUserMessages,
} from './state';
import { socketUrl } from './url';

/** `connecting`: first connection; `open`: after `hello`; `reconnecting`: after a loss; `unavailable`: no retry. */
export type ChatStatus = 'connecting' | 'open' | 'reconnecting' | 'unavailable';

export interface ChatNotice {
  code: ChatErrorCode;
  retryAfterMs: number | null;
  /** Grows with every notice, so an identical one can be told apart (restarts a timer). */
  seq: number;
}

export interface ChatState {
  status: ChatStatus;
  /** Null until the first `hello`. */
  room: RoomState | null;
  canPost: boolean;
  reason: CannotPostReason | null;
  messages: ChatMessage[];
  notice: ChatNotice | null;
}

export interface ChatToken {
  ws_url: string;
  token: string;
}

/** The part of the browser `WebSocket` the client uses (tests pass a fake). */
export interface SocketLike {
  onopen: (() => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onerror: (() => void) | null;
  send(data: string): void;
  close(code?: number): void;
}

export interface ChatClientDeps {
  fetchToken: () => Promise<ChatToken>;
  /** True when a failed token request means the chat is gone for good (404): no retry. */
  isUnavailable: (error: unknown) => boolean;
  createSocket: (url: string) => SocketLike;
  origin: string;
  random?: () => number;
}

const INITIAL: ChatState = {
  status: 'connecting',
  room: null,
  canPost: false,
  reason: null,
  messages: [],
  notice: null,
};

/**
 * One chat connection of one channel (React-free). Gets a token, opens the socket, sends `auth` first,
 * folds the frames into an immutable `ChatState`, renews the token on `4001`, reconnects with backoff
 * on `4002` / `1011` / `1012` / abnormal closes and stops on `4003`.
 */
export class ChatClient {
  private state: ChatState = INITIAL;
  private readonly listeners = new Set<() => void>();
  private ws: SocketLike | null = null;
  private helloSeen = false;
  private everOpen = false;
  private running = false;
  private generation = 0;
  private attempt = 0;
  private renewals = 0;
  private noticeSeq = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly deps: ChatClientDeps) {}

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): ChatState => this.state;

  start(): void {
    if (this.running) return;
    this.running = true;
    void this.connect();
  }

  stop(): void {
    this.running = false;
    this.generation++;
    clearTimeout(this.timer);
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null;
      ws.close(1000);
    }
  }

  /** Sends a post; false when the socket is not ready (nothing was sent). The server judges the text. */
  post(text: string): boolean {
    if (!this.ws || !this.helloSeen) return false;
    this.ws.send(JSON.stringify({ type: 'post', text }));
    if (this.state.notice) this.set({ notice: null });
    return true;
  }

  /** Local removal after the owner's REST delete (the `deleted` frame does the same for everyone). */
  removeMessage(id: string): void {
    this.set({ messages: removeMessage(this.state.messages, id) });
  }

  dismissNotice(): void {
    if (this.state.notice) this.set({ notice: null });
  }

  private set(patch: Partial<ChatState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  private async connect(): Promise<void> {
    const gen = ++this.generation;
    this.helloSeen = false;
    this.set({ status: this.everOpen ? 'reconnecting' : 'connecting' });
    let token: ChatToken;
    try {
      token = await this.deps.fetchToken();
    } catch (error) {
      if (gen !== this.generation) return;
      if (this.deps.isUnavailable(error)) this.set({ status: 'unavailable', room: 'closed' });
      else this.scheduleReconnect();
      return;
    }
    if (gen !== this.generation) return;
    let ws: SocketLike;
    try {
      ws = this.deps.createSocket(socketUrl(token.ws_url, this.deps.origin));
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      if (gen === this.generation) ws.send(JSON.stringify({ type: 'auth', token: token.token }));
    };
    ws.onmessage = (ev) => {
      if (gen === this.generation) this.onFrame(ev.data);
    };
    ws.onclose = (ev) => {
      if (gen === this.generation) this.onClose(ev.code);
    };
    ws.onerror = () => undefined; // `close` follows with the code
  }

  private scheduleReconnect(): void {
    const delay = backoffMs(this.attempt++, (this.deps.random ?? Math.random)());
    this.set({ status: this.everOpen ? 'reconnecting' : 'connecting' });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.running) void this.connect();
    }, delay);
  }

  private onClose(code: number): void {
    this.ws = null;
    this.helloSeen = false;
    const action = closeAction(code, this.renewals);
    if (action === 'stop') {
      this.set({ status: 'unavailable', room: 'closed' });
    } else if (action === 'renew') {
      this.renewals++;
      void this.connect();
    } else {
      this.renewals = 0;
      this.scheduleReconnect();
    }
  }

  private onFrame(data: unknown): void {
    const frame = parseServerFrame(data);
    if (!frame) return;
    switch (frame.type) {
      case 'hello':
        this.helloSeen = true;
        this.everOpen = true;
        this.attempt = 0;
        this.renewals = 0;
        this.set({
          status: 'open',
          room: frame.room,
          canPost: frame.can_post,
          reason: frame.cannot_post_reason,
          messages: mergeHistory(this.state.messages, frame.history),
        });
        break;
      case 'message': {
        this.set({ messages: appendMessage(this.state.messages, toMessage(frame)) });
        break;
      }
      case 'deleted':
        this.set({ messages: removeMessage(this.state.messages, frame.id) });
        break;
      case 'user_messages_deleted':
        this.set({ messages: removeUserMessages(this.state.messages, frame.user_id) });
        break;
      case 'room':
        this.set({ room: frame.state });
        break;
      case 'permissions':
        this.set({ canPost: frame.can_post, reason: frame.cannot_post_reason });
        break;
      case 'error':
        this.set({
          notice: {
            code: frame.code,
            retryAfterMs: frame.retry_after_ms ?? null,
            seq: ++this.noticeSeq,
          },
        });
        break;
    }
  }
}
