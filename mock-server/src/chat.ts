import { randomInt } from 'node:crypto';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import websocket from '@fastify/websocket';
import {
  SEED_CHAT_TEXTS,
  type Channel,
  type ChatMessage,
  type ChatToken,
  type Domain,
  type DomainEvents,
} from './domain.js';
import type { ChatValidators } from './chat-schema.js';

/** Chat WebSocket service of the mock (the SaaS role; contract: `api/chat-protocol.md`). */

export type CannotPostReason = 'login_required' | 'email_not_verified' | 'operator' | 'banned';
type RoomState = 'open' | 'closed';
type Permission = { can_post: true; reason: null } | { can_post: false; reason: CannotPostReason };

export const CLOSE = {
  tokenExpired: 4001,
  noAuth: 4002,
  forbidden: 4003,
  serverError: 1011,
  /** Mock only: `/dev/reset` closes every socket (clients reconnect with backoff). */
  restart: 1012,
} as const;

const OPEN = 1;
const HISTORY_MAX = 50;
const MAX_CODE_POINTS = 200;
const POST_INTERVAL_MS = 1000;
const SWEEP_MS = 1000;
const CHATTER_TICK_MS = 1000;
/** Per room and tick: one simulated post with this probability (about one per 4 s). */
const CHATTER_PROBABILITY = 0.25;

/** The part of a `ws` socket the service uses. */
export interface ChatSocket {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: string, listener: (...args: never[]) => void): unknown;
}

interface Session {
  token: ChatToken;
  room: RoomState;
  perm: Permission;
}

interface Conn {
  ws: ChatSocket;
  closed: boolean;
  authTimer: NodeJS.Timeout | null;
  session: Session | null;
}

export interface ChatOptions {
  validators: ChatValidators;
  /** Test hook: maps every outgoing frame before it is validated (to force a schema violation). */
  frameHook?: (frame: Record<string, unknown>) => Record<string, unknown>;
  /** Test hook: maps the chat replay response before it is validated. */
  replayHook?: (body: Record<string, unknown>) => Record<string, unknown>;
}

export function messageFrame(m: ChatMessage) {
  return {
    id: m.id,
    user_id: m.userId,
    display_name: m.displayName,
    role: m.role,
    text: m.text,
    sent_at: new Date(m.sentAt).toISOString(),
    offset_ms: m.offsetMs,
  };
}

/** Trims, turns each newline into a space. */
export function normalizeText(raw: string): string {
  return raw.trim().replace(/\r\n|\r|\n/g, ' ');
}

export class ChatService {
  private conns = new Set<Conn>();
  private lastPost = new Map<string, number>();
  private sweepTimer: NodeJS.Timeout | null = null;
  private chatterTimer: NodeJS.Timeout | null = null;

  constructor(
    private readonly domain: Domain,
    private readonly log: FastifyBaseLogger,
    private readonly opts: ChatOptions,
  ) {
    const on = <K extends keyof DomainEvents>(event: K, fn: (...args: DomainEvents[K]) => void) => {
      domain.events.on(event, ((...args: DomainEvents[K]) => {
        // A chat failure must never break the REST operation that caused the event.
        try {
          fn(...args);
        } catch (err) {
          this.log.error({ err, event }, 'chat event handler failed');
        }
      }) as never);
    };
    on('room', (ch) => this.onRoom(ch));
    on('message', (ch, msg) => {
      this.toRoom(ch.id, { type: 'message', ...messageFrame(msg) });
    });
    on('messageDeleted', (ch, id) => {
      this.toRoom(ch.id, { type: 'deleted', id });
    });
    on('permissions', (ch, userId) => this.onPermissions(ch, userId));
    on('userDeleted', (info) => this.onUserDeleted(info));
    on('clock', () => this.sweep());
    on('reset', () => {
      this.closeAll(CLOSE.restart, 'reset');
      this.lastPost.clear();
      this.startChatters();
    });
  }

  // ---- lifecycle ----------------------------------------------------------

  start(): void {
    this.sweepTimer ??= setInterval(() => this.sweep(), SWEEP_MS);
    this.sweepTimer.unref();
    this.startChatters();
  }

  stop(): void {
    if (this.sweepTimer) clearInterval(this.sweepTimer);
    this.sweepTimer = null;
    this.stopChatters();
    for (const conn of [...this.conns]) this.close(conn, CLOSE.restart, 'shutdown');
  }

  // ---- connections --------------------------------------------------------

  connect(ws: ChatSocket): void {
    const conn: Conn = { ws, closed: false, authTimer: null, session: null };
    this.conns.add(conn);
    conn.authTimer = setTimeout(
      () => this.close(conn, CLOSE.noAuth, 'no auth'),
      this.domain.config.chatAuthTimeoutMs,
    );
    conn.authTimer.unref();
    ws.on('message', (data: Buffer, isBinary: boolean) => this.onFrame(conn, data, isBinary));
    ws.on('close', () => this.drop(conn));
    ws.on('error', (err: Error) => {
      this.log.warn({ err }, 'chat socket error');
    });
  }

  private drop(conn: Conn): void {
    conn.closed = true;
    if (conn.authTimer) clearTimeout(conn.authTimer);
    conn.authTimer = null;
    this.conns.delete(conn);
  }

  private close(conn: Conn, code: number, reason: string): void {
    if (conn.closed) return;
    this.drop(conn);
    try {
      conn.ws.close(code, reason);
    } catch (err) {
      this.log.warn({ err }, 'chat socket close failed');
    }
  }

  private closeAll(code: number, reason: string): void {
    for (const conn of [...this.conns]) this.close(conn, code, reason);
  }

  /** Validates the frame against the schema and sends it; a mismatch closes the socket with 1011. */
  private send(conn: Conn, frame: Record<string, unknown>): boolean {
    if (conn.closed || conn.ws.readyState !== OPEN) return false;
    const out = this.opts.frameHook ? this.opts.frameHook(frame) : frame;
    const { serverFrame } = this.opts.validators;
    if (!serverFrame(out)) {
      this.log.error(
        { frameType: frame.type, mismatch: serverFrame.errors },
        'chat frame does not match the chat protocol schema',
      );
      this.close(conn, CLOSE.serverError, 'invalid server frame');
      return false;
    }
    conn.ws.send(JSON.stringify(out));
    return true;
  }

  private toRoom(channelId: string, frame: Record<string, unknown>): void {
    for (const conn of [...this.conns]) {
      if (conn.session?.token.channelId === channelId) this.send(conn, frame);
    }
  }

  // ---- client frames ------------------------------------------------------

  private onFrame(conn: Conn, data: Buffer, isBinary: boolean): void {
    if (conn.closed) return;
    const session = conn.session;
    if (session && session.token.expiresAt <= this.domain.now) {
      this.close(conn, CLOSE.tokenExpired, 'token expired');
      return;
    }
    let frame: unknown;
    if (!isBinary) {
      try {
        frame = JSON.parse(data.toString('utf8'));
      } catch {
        frame = undefined;
      }
    }
    const { authFrame, postFrame } = this.opts.validators;
    if (!session) {
      if (!authFrame(frame)) {
        this.close(conn, CLOSE.noAuth, 'the first frame must be auth');
        return;
      }
      this.authenticate(conn, (frame as { token: string }).token);
      return;
    }
    // After `hello`: malformed or unknown frames and a second `auth` are ignored.
    if (postFrame(frame)) this.handlePost(conn, session, (frame as { text: string }).text);
  }

  private authenticate(conn: Conn, tokenValue: string): void {
    const { domain } = this;
    const token = domain.chatTokens.get(tokenValue);
    if (!token) {
      const expired = domain.expiredChatTokens.has(tokenValue);
      return expired
        ? this.close(conn, CLOSE.tokenExpired, 'token expired')
        : this.close(conn, CLOSE.forbidden, 'invalid token');
    }
    if (token.expiresAt <= domain.now) return this.close(conn, CLOSE.tokenExpired, 'token expired');
    const ch = this.channelOf(token);
    if (!ch || ch.preparing || domain.effectiveDisabled(ch)) {
      return this.close(conn, CLOSE.forbidden, 'channel unavailable');
    }
    if (token.userId && !domain.users.has(token.userId)) {
      return this.close(conn, CLOSE.forbidden, 'user deleted');
    }
    if (conn.authTimer) clearTimeout(conn.authTimer);
    conn.authTimer = null;
    const perm = this.permission(token, ch);
    const room: RoomState = domain.roomOpen(ch) ? 'open' : 'closed';
    const current = domain.openBroadcast(ch);
    const stored = current ? (domain.messages.get(current.id) ?? []) : [];
    const history = stored.slice(-HISTORY_MAX).map(messageFrame);
    conn.session = { token, room, perm };
    this.send(conn, {
      type: 'hello',
      room,
      can_post: perm.can_post,
      cannot_post_reason: perm.reason,
      history,
    });
  }

  private handlePost(conn: Conn, session: Session, raw: string): void {
    const { domain } = this;
    const ch = this.channelOf(session.token);
    if (!ch) return this.close(conn, CLOSE.forbidden, 'channel unavailable');
    const error = (code: string, extra: Record<string, unknown> = {}): void => {
      this.send(conn, { type: 'error', code, ...extra });
    };

    // Check order (chat-protocol.md section 4): room_closed, not_allowed, empty/too_long, rate_limited.
    if (!domain.roomOpen(ch)) return error('room_closed');
    const perm = this.permission(session.token, ch);
    if (!perm.can_post) return error('not_allowed');
    const text = normalizeText(raw);
    const length = [...text].length;
    if (length < 1) return error('empty');
    if (length > MAX_CODE_POINTS) return error('too_long');
    const userId = session.token.userId as string; // can_post implies a user
    const now = domain.now;
    const last = this.lastPost.get(userId);
    if (last !== undefined && now - last < POST_INTERVAL_MS) {
      return error('rate_limited', { retry_after_ms: last + POST_INTERVAL_MS - now });
    }
    const stored = domain.postMessage(
      ch,
      { userId, displayName: session.token.displayName, role: session.token.role },
      text,
    );
    if (!stored) return error('room_closed');
    this.lastPost.set(userId, now);
    // `postMessage` emits `message`, which reaches every socket of the room, the sender included.
  }

  // ---- state ---------------------------------------------------------------

  private channelOf(token: ChatToken): Channel | undefined {
    const ch = this.domain.channels.get(token.handle);
    return ch && ch.id === token.channelId ? ch : undefined;
  }

  /** `can_post` and its reason, in the priority of chat-protocol.md section 5. */
  private permission(token: ChatToken, ch: Channel): Permission {
    if (!token.userId) return { can_post: false, reason: 'login_required' };
    const user = this.domain.users.get(token.userId);
    if (!user) return { can_post: false, reason: 'login_required' };
    if (user.role === 'operator') return { can_post: false, reason: 'operator' };
    if (!user.emailVerified) return { can_post: false, reason: 'email_not_verified' };
    if (this.domain.isBanned(ch, user.id)) return { can_post: false, reason: 'banned' };
    return { can_post: true, reason: null };
  }

  private onRoom(ch: Channel): void {
    const room: RoomState = this.domain.roomOpen(ch) ? 'open' : 'closed';
    for (const conn of [...this.conns]) {
      const s = conn.session;
      if (!s || s.token.channelId !== ch.id || s.room === room) continue;
      s.room = room;
      this.send(conn, { type: 'room', state: room });
    }
  }

  private onPermissions(ch: Channel, userId: string): void {
    for (const conn of [...this.conns]) {
      const s = conn.session;
      if (!s || s.token.channelId !== ch.id || s.token.userId !== userId) continue;
      const perm = this.permission(s.token, ch);
      if (perm.can_post === s.perm.can_post && perm.reason === s.perm.reason) continue;
      s.perm = perm;
      this.send(conn, {
        type: 'permissions',
        can_post: perm.can_post,
        cannot_post_reason: perm.reason,
      });
    }
  }

  private onUserDeleted(info: {
    userId: string;
    channelId: string | null;
    roomIds: string[];
  }): void {
    const rooms = new Set(info.roomIds);
    for (const conn of [...this.conns]) {
      if (conn.session && rooms.has(conn.session.token.channelId)) {
        this.send(conn, { type: 'user_messages_deleted', user_id: info.userId });
      }
    }
    for (const conn of [...this.conns]) {
      const t = conn.session?.token;
      if (t && (t.userId === info.userId || t.channelId === info.channelId)) {
        this.close(conn, CLOSE.forbidden, 'user deleted');
      }
    }
    this.lastPost.delete(info.userId);
  }

  /** Closes authenticated sockets whose token expired on the mock clock (`4001`). */
  sweep(): void {
    const now = this.domain.now;
    for (const conn of [...this.conns]) {
      if (conn.session && conn.session.token.expiresAt <= now) {
        this.close(conn, CLOSE.tokenExpired, 'token expired');
      }
    }
  }

  // ---- simulated chatters (chat-protocol.md section 4 of the design) ------------

  private startChatters(): void {
    this.stopChatters();
    if (!this.domain.config.drift) return;
    this.chatterTimer = setInterval(() => this.chatTick(), CHATTER_TICK_MS);
    this.chatterTimer.unref();
  }

  private stopChatters(): void {
    if (this.chatterTimer) clearInterval(this.chatterTimer);
    this.chatterTimer = null;
  }

  /** Seeded live rooms get a message from a seeded account every few seconds. */
  chatTick(): void {
    const { domain } = this;
    for (const ch of domain.channels.values()) {
      if (ch.simulatedViewers === null || ch.liveState !== 'live' || !domain.roomOpen(ch)) continue;
      if (Math.random() >= CHATTER_PROBABILITY) continue;
      const pool = domain.chatterIds
        .map((id) => domain.users.get(id))
        .filter((u) => u !== undefined && !u.suspended && !domain.isBanned(ch, u.id));
      // randomInt(0, 0) throws: with every chatter banned or suspended the room stays quiet.
      if (pool.length === 0) continue;
      const sender = pool[randomInt(0, pool.length)];
      if (!sender) continue;
      domain.postMessage(
        ch,
        {
          userId: sender.id,
          displayName: sender.displayName,
          role: sender.id === ch.userId ? 'streamer' : 'viewer',
        },
        SEED_CHAT_TEXTS[randomInt(0, SEED_CHAT_TEXTS.length)] as string,
      );
    }
  }
}

export async function registerChat(
  app: FastifyInstance,
  domain: Domain,
  opts: ChatOptions,
): Promise<ChatService> {
  const service = new ChatService(domain, app.log, opts);
  await app.register(websocket, { options: { maxPayload: 16 * 1024 } });
  // `ws` ships no types here, so the socket is typed by the part of it the service uses.
  app.get('/chat/ws', { websocket: true }, (socket: unknown) => {
    service.connect(socket as ChatSocket);
  });
  app.addHook('onReady', () => {
    service.start();
  });
  app.addHook('onClose', () => {
    service.stop();
  });
  return service;
}
