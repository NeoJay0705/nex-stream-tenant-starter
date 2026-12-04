import { randomInt } from 'node:crypto';
import { EventEmitter } from 'node:events';
import type { Config } from './config.js';
import { ApiError, notFound } from './problem.js';
import { hashPasswordSync } from './passwords.js';
import { newId, newStreamKey, randomToken } from './tokens.js';

export type Role = 'user' | 'operator';
export type QualityMode = 'source_only' | 'abr';
export type LiveState = 'offline' | 'live' | 'reconnecting';
export type BroadcastState = 'live' | 'interrupted' | 'ended';
export type MailKind = 'verify' | 'reset';
export type ReplayState = 'processing' | 'ready' | 'failed';
export type ChatRole = 'viewer' | 'streamer';

export const INGEST_URLS: Record<QualityMode, string> = {
  source_only: 'rtmps://ingest.example.com/live',
  abr: 'rtmps://ingest-abr.example.com/live',
};

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;
export const HEARTBEAT_WINDOW_MS = 35 * 1000;

/** A replay becomes `ready` this long after its broadcast ended (mock clock). */
export const REPLAY_PROCESSING_MS = 5000;
/** Media segment length; replay durations are whole segments. */
export const SEGMENT_MS = 2000;
export const CHAT_TOKEN_TTL_MS = 5 * 60 * 1000;

/** Events the chat service (WebSocket layer) listens to; the domain does not know the sockets. */
export interface DomainEvents {
  /** The live state, disabled flag or owner suspension of a channel may have changed. */
  room: [ch: Channel];
  message: [ch: Channel, msg: ChatMessage];
  messageDeleted: [ch: Channel, id: string];
  /** A ban or unban in the room of `ch` for `userId`. */
  permissions: [ch: Channel, userId: string];
  /** An account was deleted; `roomIds` are the channels whose rooms held messages of the user. */
  userDeleted: [info: { userId: string; channelId: string | null; roomIds: string[] }];
  /** The mock clock advanced. */
  clock: [];
  /** The seed was restored. */
  reset: [];
}

export const DEMO_PASSWORD = 'Demo-Pass-1234';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  handle: string | null;
  displayName: string;
  locale: string;
  role: Role;
  suspended: boolean;
}

export interface Broadcast {
  id: string;
  /** Recording flag, copied from the channel's `saveReplays` at the broadcast start. */
  recorded: boolean;
  /** Channel title at the broadcast start (snapshot); null means the default title. */
  title: string | null;
  startedAt: number;
  endedAt: number | null;
  state: BroadcastState;
}

export interface Channel {
  id: string;
  userId: string;
  handle: string;
  /** True until the (simulated) channel creation finished. */
  preparing: boolean;
  streamKey: string | null;
  title: string | null;
  coverId: string | null;
  qualityMode: QualityMode;
  /** Applies to the next broadcast start only. */
  saveReplays: boolean;
  serverUrlChanged: boolean;
  /** The channel's own flag (operator disable); independent of the user's `suspended`. */
  disabled: boolean;
  liveState: LiveState;
  /** Oldest first. */
  broadcasts: Broadcast[];
  /** Simulated viewers of seeded channels; null for real accounts. */
  simulatedViewers: number | null;
  heartbeats: Map<string, number>;
}

export interface Replay {
  id: string;
  handle: string;
  channelId: string;
  broadcastId: string;
  title: string | null;
  startedAt: number;
  durationSecs: number;
  state: ReplayState;
  /** A `processing` replay turns `ready` once the mock clock reaches this time. */
  readyAt: number;
}

export interface ChatMessage {
  id: string;
  userId: string;
  displayName: string;
  role: ChatRole;
  text: string;
  /** Mock-clock ms (absolute). */
  sentAt: number;
  /** Mock-clock ms since the start of the message's broadcast. */
  offsetMs: number;
}

export interface ChatBan {
  userId: string;
  bannedAt: number;
}

export interface ChatToken {
  channelId: string;
  handle: string;
  /** Null for a guest. */
  userId: string | null;
  displayName: string;
  role: ChatRole;
  expiresAt: number;
}

interface EmailToken {
  kind: MailKind;
  userId: string;
  expiresAt: number;
  used: boolean;
}

export interface MailMessage {
  to: string;
  kind: MailKind;
  link: string;
  token: string;
  sent_at: string;
}

export interface Cover {
  mime: string;
  data: Buffer;
}

interface SeedChannel {
  handle: string;
  name: string;
  title: string | null;
  live: boolean;
  viewers: number;
  /** `save_replays` of the channel (and so `recorded` of its live broadcast). */
  replays: boolean;
}

const DEMO_CHANNELS: SeedChannel[] = [
  {
    handle: 'aurora',
    name: 'Aurora Vale',
    title: 'Northern lights, live from Tromsø',
    live: true,
    viewers: 1840,
    replays: true,
  },
  {
    handle: 'pixel_pete',
    name: 'Pixel Pete',
    title: 'Speedrun practice: any% in under 40 minutes',
    live: true,
    viewers: 620,
    replays: true,
  },
  {
    handle: 'chef_mia',
    name: 'Chef Mia',
    title: null,
    live: true,
    viewers: 215,
    replays: true,
  },
  {
    handle: 'lofi_luna',
    name: 'Lofi Luna',
    title: 'Lo-fi beats to study to',
    live: true,
    viewers: 48,
    replays: false,
  },
  {
    handle: 'trail_ben',
    name: 'Trail Ben',
    title: 'Morning hike',
    live: false,
    viewers: 120,
    replays: true,
  },
  {
    handle: 'synth_sam',
    name: 'Synth Sam',
    title: 'Modular synth jam',
    live: false,
    viewers: 35,
    replays: true,
  },
  {
    handle: 'quiet_kai',
    name: 'Quiet Kai',
    title: null,
    live: false,
    viewers: 9,
    replays: true,
  },
  {
    handle: 'retro_rita',
    name: 'Retro Rita',
    title: 'Retro console Friday',
    live: false,
    viewers: 300,
    replays: true,
  },
];

export const SEED_CHAT_TEXTS = [
  'Hello from the chat!',
  'This is great',
  'Wow, did you see that?',
  'Love the music',
  'First time here, nice stream',
  'Can you show that again?',
  'Haha, that was funny',
  'Greetings from Berlin',
  'Greetings from Taipei',
  'GG!',
  'What settings are you using?',
  'Turn it up a little please',
  'Best stream of the week',
  'I am learning so much',
  'Thanks for streaming today',
  'Clean!',
];

let seedPasswordHash: string | null = null;
function seedHash(): string {
  seedPasswordHash ??= hashPasswordSync(DEMO_PASSWORD);
  return seedPasswordHash;
}

export class Domain {
  users = new Map<string, User>();
  channels = new Map<string, Channel>(); // by handle
  sessions = new Map<string, string>(); // token → user id
  emailTokens = new Map<string, EmailToken>();
  covers = new Map<string, Cover>();
  mailbox: MailMessage[] = [];
  replays = new Map<string, Replay>(); // by replay id
  /** Chat messages per broadcast id, ordered by `offsetMs`. */
  messages = new Map<string, ChatMessage[]>();
  /** Bans per room (channel id), by banned user id. */
  bans = new Map<string, Map<string, ChatBan>>();
  chatTokens = new Map<string, ChatToken>();
  /** Tokens removed because they expired: a late `auth` gets `4001`, an unknown token `4003`. */
  expiredChatTokens = new Set<string>();
  /** Ids of the seeded accounts that the simulated chatters post as. */
  chatterIds: string[] = [];
  readonly events = new EventEmitter<DomainEvents>();
  private timers = new Set<NodeJS.Timeout>();
  private driftTimer: NodeJS.Timeout | null = null;

  constructor(readonly config: Config) {
    this.seed();
  }

  get now(): number {
    return this.config.clock.now();
  }

  // ---- lifecycle ----------------------------------------------------------

  /** Restores the seed (also clears sessions, tokens, mailbox and the mock clock). */
  reset(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    this.config.clock.reset();
    this.seed();
    this.events.emit('reset');
  }

  startDrift(): void {
    if (!this.config.drift || this.driftTimer) return;
    this.driftTimer = setInterval(() => this.drift(), 10_000);
    this.driftTimer.unref();
  }

  stop(): void {
    for (const t of this.timers) clearTimeout(t);
    this.timers.clear();
    if (this.driftTimer) clearInterval(this.driftTimer);
    this.driftTimer = null;
  }

  drift(): void {
    for (const ch of this.channels.values()) {
      if (ch.simulatedViewers === null) continue;
      const step = Math.max(1, Math.round(ch.simulatedViewers * 0.08));
      const next = ch.simulatedViewers + randomInt(-step, step + 1);
      ch.simulatedViewers = Math.min(2000, Math.max(5, next));
    }
  }

  private seed(): void {
    this.users.clear();
    this.channels.clear();
    this.sessions.clear();
    this.emailTokens.clear();
    this.covers.clear();
    this.mailbox = [];
    this.replays.clear();
    this.messages.clear();
    this.bans.clear();
    this.chatTokens.clear();
    this.expiredChatTokens.clear();
    const hash = seedHash();
    const now = this.now;

    this.addUser({
      email: 'operator@example.com',
      displayName: 'Operator',
      role: 'operator',
      handle: null,
      verified: true,
      hash,
    });
    const unverified = this.addUser({
      email: 'unverified@example.com',
      displayName: 'New Viewer',
      role: 'user',
      handle: 'newbie',
      verified: false,
      hash,
    });
    this.sendMail(unverified, 'verify');

    const streamer = this.addUser({
      email: 'streamer@example.com',
      displayName: 'Demo Streamer',
      role: 'user',
      handle: 'streamer',
      verified: true,
      hash,
    });
    const demoUsers = DEMO_CHANNELS.map((demo) =>
      this.addUser({
        email: `${demo.handle}@example.com`,
        displayName: demo.name,
        role: 'user',
        handle: demo.handle,
        verified: true,
        hash,
      }),
    );
    // Seeded chat messages are posted by these (real) accounts, so account deletion cascades work.
    const chatters = [streamer, ...demoUsers];
    this.chatterIds = chatters.map((u) => u.id);

    const own = this.addChannel(streamer, false);
    own.streamKey = newStreamKey();
    this.seedPastBroadcast(own, now - 3 * 86_400_000, 55 * 60_000, chatters);
    this.seedPastBroadcast(own, now - 86_400_000, 45 * 60_000, chatters);

    DEMO_CHANNELS.forEach((demo, i) => {
      const user = demoUsers[i] as User;
      const ch = this.addChannel(user, false);
      ch.streamKey = newStreamKey();
      ch.title = demo.title;
      ch.simulatedViewers = demo.viewers;
      ch.saveReplays = demo.replays;
      // 2 or 3 past broadcasts of 20 to 60 minutes, oldest first.
      const count = 2 + (i % 2);
      for (let j = count; j >= 1; j--) {
        const minutes = 20 + ((i * 7 + j * 13) % 41);
        this.seedPastBroadcast(
          ch,
          now - j * 86_400_000 - i * 3_600_000,
          minutes * 60_000,
          chatters,
        );
      }
      if (demo.live) {
        ch.liveState = 'live';
        ch.broadcasts.push({
          id: newId(),
          recorded: ch.saveReplays,
          title: ch.title,
          startedAt: now - randomInt(10, 180) * 60_000,
          endedAt: null,
          state: 'live',
        });
      }
    });
  }

  /** An ended, recorded broadcast with a `ready` replay and chat replay messages. */
  private seedPastBroadcast(ch: Channel, startedAt: number, durationMs: number, chatters: User[]) {
    const endedAt = startedAt + durationMs;
    const b: Broadcast = {
      id: newId(),
      recorded: true,
      title: ch.title,
      startedAt,
      endedAt,
      state: 'ended',
    };
    ch.broadcasts.push(b);
    const replayId = newId();
    this.replays.set(replayId, {
      id: replayId,
      handle: ch.handle,
      channelId: ch.id,
      broadcastId: b.id,
      title: b.title,
      startedAt,
      durationSecs: durationMs / 1000,
      state: 'ready',
      readyAt: endedAt + REPLAY_PROCESSING_MS,
    });
    const count = 24 + randomInt(0, 17);
    const list: ChatMessage[] = [];
    for (let i = 0; i < count; i++) {
      const offsetMs = Math.min(
        durationMs - 1,
        Math.floor(((i + 0.5) / count) * durationMs) + randomInt(0, 20_000),
      );
      const sender = chatters[randomInt(0, chatters.length)] as User;
      const owner = sender.id === ch.userId;
      list.push({
        id: newId(),
        userId: sender.id,
        displayName: sender.displayName,
        role: owner ? 'streamer' : 'viewer',
        text: SEED_CHAT_TEXTS[randomInt(0, SEED_CHAT_TEXTS.length)] as string,
        sentAt: startedAt + offsetMs,
        offsetMs,
      });
    }
    list.sort((a, c) => a.offsetMs - c.offsetMs);
    this.messages.set(b.id, list);
  }

  private addUser(o: {
    email: string;
    displayName: string;
    role: Role;
    handle: string | null;
    verified: boolean;
    hash: string;
  }): User {
    const user: User = {
      id: newId(),
      email: o.email,
      passwordHash: o.hash,
      emailVerified: o.verified,
      handle: o.handle,
      displayName: o.displayName,
      locale: 'en',
      role: o.role,
      suspended: false,
    };
    this.users.set(user.id, user);
    return user;
  }

  private addChannel(user: User, preparing: boolean): Channel {
    if (!user.handle) throw new Error('channel needs a handle');
    const ch: Channel = {
      id: newId(),
      userId: user.id,
      handle: user.handle,
      preparing,
      streamKey: null,
      title: null,
      coverId: null,
      qualityMode: 'source_only',
      saveReplays: true,
      serverUrlChanged: false,
      disabled: false,
      liveState: 'offline',
      broadcasts: [],
      simulatedViewers: null,
      heartbeats: new Map(),
    };
    this.channels.set(ch.handle, ch);
    return ch;
  }

  // ---- lookups ------------------------------------------------------------

  userByEmail(email: string): User | undefined {
    const e = email.trim().toLowerCase();
    return [...this.users.values()].find((u) => u.email === e);
  }

  userByHandle(handle: string): User | undefined {
    const h = handle.toLowerCase();
    return [...this.users.values()].find((u) => u.handle === h);
  }

  channelOf(user: User): Channel | undefined {
    return user.handle ? this.channels.get(user.handle) : undefined;
  }

  ownerOf(ch: Channel): User {
    const user = this.users.get(ch.userId);
    if (!user) throw new Error('channel without owner');
    return user;
  }

  /** A channel visible to the public: exists and finished preparing. */
  publicChannel(handle: string): Channel {
    const ch = this.channels.get(handle.toLowerCase());
    if (!ch || ch.preparing) throw notFound('Channel');
    return ch;
  }

  /** A channel that is public and not disabled (channel flag or suspended owner), else 404. */
  enabledChannel(handle: string): Channel {
    const ch = this.publicChannel(handle);
    if (this.effectiveDisabled(ch)) throw notFound('Channel');
    return ch;
  }

  // ---- sessions -----------------------------------------------------------

  createSession(user: User): string {
    const token = randomToken();
    this.sessions.set(token, user.id);
    return token;
  }

  userForSession(token: string): User | undefined {
    const id = this.sessions.get(token);
    const user = id ? this.users.get(id) : undefined;
    if (!user || user.suspended) return undefined;
    return user;
  }

  revokeSessions(userId: string, except?: string): void {
    for (const [token, id] of this.sessions) {
      if (id === userId && token !== except) this.sessions.delete(token);
    }
  }

  // ---- email tokens and mail ---------------------------------------------

  sendMail(user: User, kind: MailKind): void {
    const token = randomToken();
    const ttl = kind === 'verify' ? VERIFY_TTL_MS : RESET_TTL_MS;
    this.emailTokens.set(token, { kind, userId: user.id, expiresAt: this.now + ttl, used: false });
    const path = kind === 'verify' ? 'verify-email' : 'reset-password';
    this.mailbox.push({
      to: user.email,
      kind,
      link: `${this.config.webOrigin}/${path}?token=${token}`,
      token,
      sent_at: new Date(this.now).toISOString(),
    });
  }

  /** Marks the token used and returns its user; null when unknown, expired, used or of another kind. */
  consumeToken(token: string, kind: MailKind): User | null {
    const entry = this.emailTokens.get(token);
    if (!entry || entry.kind !== kind || entry.used || entry.expiresAt <= this.now) return null;
    const user = this.users.get(entry.userId);
    if (!user) return null;
    entry.used = true;
    return user;
  }

  // ---- channel lifecycle --------------------------------------------------

  verifyEmail(user: User): void {
    if (user.emailVerified) return;
    user.emailVerified = true;
    if (user.role === 'operator' || !user.handle) return;
    const ch = this.addChannel(user, true);
    if (this.config.failChannelCreate) return;
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (this.channels.get(ch.handle) === ch && ch.preparing) {
        ch.streamKey = newStreamKey();
        ch.preparing = false;
      }
    }, this.config.channelCreateDelayMs);
    timer.unref();
    this.timers.add(timer);
  }

  effectiveDisabled(ch: Channel): boolean {
    return ch.disabled || this.ownerOf(ch).suspended;
  }

  /** public + creator status resolution. */
  publicStatus(ch: Channel): 'offline' | 'live' | 'reconnecting' | 'disabled' {
    return this.effectiveDisabled(ch) ? 'disabled' : ch.liveState;
  }

  openBroadcast(ch: Channel): Broadcast | null {
    const current = ch.broadcasts.at(-1);
    return current && current.endedAt === null ? current : null;
  }

  startBroadcast(ch: Channel): Broadcast {
    const b: Broadcast = {
      id: newId(),
      recorded: ch.saveReplays,
      title: ch.title,
      startedAt: this.now,
      endedAt: null,
      state: 'live',
    };
    ch.broadcasts.push(b);
    return b;
  }

  endCurrentBroadcast(ch: Channel): void {
    const current = this.openBroadcast(ch);
    if (current) {
      current.endedAt = this.now;
      current.state = 'ended';
      // A recorded broadcast of at least one segment gets a replay and keeps its chat messages;
      // otherwise the messages are dropped.
      const secs =
        (Math.floor((current.endedAt - current.startedAt) / SEGMENT_MS) * SEGMENT_MS) / 1000;
      if (current.recorded && secs >= SEGMENT_MS / 1000) {
        const id = newId();
        this.replays.set(id, {
          id,
          handle: ch.handle,
          channelId: ch.id,
          broadcastId: current.id,
          title: current.title,
          startedAt: current.startedAt,
          durationSecs: secs,
          state: 'processing',
          readyAt: current.endedAt + REPLAY_PROCESSING_MS,
        });
      } else {
        this.messages.delete(current.id);
      }
    }
    ch.liveState = 'offline';
    this.events.emit('room', ch);
  }

  // ---- replays ------------------------------------------------------------

  /** Turns `processing` replays whose time has come into `ready` (evaluated on access). */
  private refreshReplays(): void {
    const now = this.now;
    for (const r of this.replays.values()) {
      if (r.state === 'processing' && r.readyAt <= now) r.state = 'ready';
    }
  }

  replay(id: string): Replay | undefined {
    this.refreshReplays();
    return this.replays.get(id);
  }

  replaysOfChannel(ch: Channel): Replay[] {
    this.refreshReplays();
    return [...this.replays.values()].filter((r) => r.channelId === ch.id);
  }

  replayOfBroadcast(b: Broadcast): Replay | undefined {
    this.refreshReplays();
    return [...this.replays.values()].find((r) => r.broadcastId === b.id);
  }

  setReplayState(r: Replay, state: 'ready' | 'failed'): void {
    r.state = state;
  }

  deleteReplay(r: Replay): void {
    this.replays.delete(r.id);
    this.messages.delete(r.broadcastId);
  }

  replayView(r: Replay) {
    const ready = r.state === 'ready';
    return {
      id: r.id,
      handle: r.handle,
      display_name: this.ownerOfReplay(r).displayName,
      title: r.title,
      started_at: new Date(r.startedAt).toISOString(),
      duration_secs: r.durationSecs,
      state: r.state,
      playback_url: ready ? `/media/hls/replays/${r.id}.m3u8` : null,
      chat_replay_url: ready ? `/chat/replays/${r.id}/messages` : null,
    };
  }

  private ownerOfReplay(r: Replay): User {
    const ch = this.channels.get(r.handle);
    if (!ch) throw new Error('replay without channel');
    return this.ownerOf(ch);
  }

  // ---- chat state ---------------------------------------------------------

  /** Stores a message in the channel's current broadcast; null when the channel has none. */
  postMessage(
    ch: Channel,
    sender: { userId: string; displayName: string; role: ChatRole },
    text: string,
  ): ChatMessage | null {
    const b = this.openBroadcast(ch);
    if (!b) return null;
    const now = this.now;
    const msg: ChatMessage = {
      id: newId(),
      userId: sender.userId,
      displayName: sender.displayName,
      role: sender.role,
      text,
      sentAt: now,
      offsetMs: Math.max(0, now - b.startedAt),
    };
    const list = this.messages.get(b.id) ?? [];
    list.push(msg);
    this.messages.set(b.id, list);
    this.events.emit('message', ch, msg);
    return msg;
  }

  /** Deletes a message of one of the channel's broadcasts; false when it is not there. */
  deleteMessage(ch: Channel, id: string): boolean {
    for (const b of ch.broadcasts) {
      const list = this.messages.get(b.id);
      const idx = list ? list.findIndex((m) => m.id === id) : -1;
      if (list && idx >= 0) {
        list.splice(idx, 1);
        this.events.emit('messageDeleted', ch, id);
        return true;
      }
    }
    return false;
  }

  bansOf(ch: Channel): Map<string, ChatBan> {
    let m = this.bans.get(ch.id);
    if (!m) {
      m = new Map();
      this.bans.set(ch.id, m);
    }
    return m;
  }

  /** Bans `userId` in the room of `ch` (idempotent) and pushes the change to open sockets. */
  banUser(ch: Channel, userId: string): void {
    const bans = this.bansOf(ch);
    if (bans.has(userId)) return;
    bans.set(userId, { userId, bannedAt: this.now });
    this.events.emit('permissions', ch, userId);
  }

  unbanUser(ch: Channel, userId: string): void {
    if (this.bansOf(ch).delete(userId)) this.events.emit('permissions', ch, userId);
  }

  isBanned(ch: Channel, userId: string): boolean {
    return this.bans.get(ch.id)?.has(userId) ?? false;
  }

  issueChatToken(ch: Channel, user: User | null): { token: string; info: ChatToken } {
    const now = this.now;
    for (const [t, info] of this.chatTokens) {
      if (info.expiresAt <= now) {
        this.chatTokens.delete(t);
        this.expiredChatTokens.add(t);
      }
    }
    const info: ChatToken = {
      channelId: ch.id,
      handle: ch.handle,
      userId: user ? user.id : null,
      displayName: user ? user.displayName : 'Guest',
      role: user && user.id === ch.userId ? 'streamer' : 'viewer',
      expiresAt: now + CHAT_TOKEN_TTL_MS,
    };
    const token = randomToken();
    this.chatTokens.set(token, info);
    return { token, info };
  }

  /** Dev: moves a channel between live states, keeping broadcasts consistent. */
  setLiveState(ch: Channel, state: LiveState): void {
    if (ch.preparing) throw new ApiError(409, 'invalid_state', 'The channel is still preparing.');
    if (this.effectiveDisabled(ch))
      throw new ApiError(409, 'invalid_state', 'The channel is disabled.');
    const from = ch.liveState;
    if (from === state) return;
    if (state === 'live' && from === 'offline') {
      this.startBroadcast(ch);
      ch.serverUrlChanged = false;
    } else if (state === 'live' && from === 'reconnecting') {
      const current = ch.broadcasts.at(-1);
      if (current) current.state = 'live';
    } else if (state === 'reconnecting' && from === 'live') {
      const current = ch.broadcasts.at(-1);
      if (current) current.state = 'interrupted';
    } else if (state === 'offline') {
      this.endCurrentBroadcast(ch);
      return;
    } else {
      throw new ApiError(409, 'invalid_state', `Cannot go from ${from} to ${state}.`);
    }
    ch.liveState = state;
    this.events.emit('room', ch);
  }

  setSuspended(user: User, suspended: boolean): void {
    user.suspended = suspended;
    if (suspended) this.revokeSessions(user.id);
    const ch = this.channelOf(user);
    if (suspended && ch) this.endCurrentBroadcast(ch);
    if (ch) this.events.emit('room', ch);
  }

  setChannelDisabled(ch: Channel, disabled: boolean): void {
    ch.disabled = disabled;
    if (disabled) this.endCurrentBroadcast(ch);
    this.events.emit('room', ch);
  }

  /** True while the room accepts posts: channel live or reconnecting and not disabled. */
  roomOpen(ch: Channel): boolean {
    return (
      !ch.preparing &&
      !this.effectiveDisabled(ch) &&
      (ch.liveState === 'live' || ch.liveState === 'reconnecting')
    );
  }

  deleteUser(user: User): void {
    const ch = this.channelOf(user);
    // Rooms that hold messages of the user (also the user's own room), for the socket notice.
    const roomIds: string[] = [];
    for (const room of this.channels.values()) {
      const held = room.broadcasts.some((b) =>
        this.messages.get(b.id)?.some((m) => m.userId === user.id),
      );
      if (held) roomIds.push(room.id);
    }
    if (ch) {
      this.endCurrentBroadcast(ch);
      if (ch.coverId) this.covers.delete(ch.coverId);
      // The channel's replays and its room's messages and bans.
      for (const r of [...this.replays.values()])
        if (r.channelId === ch.id) this.replays.delete(r.id);
      for (const b of ch.broadcasts) this.messages.delete(b.id);
      this.bans.delete(ch.id);
      this.channels.delete(ch.handle);
    }
    // The user's messages in other rooms and their ban entries.
    for (const [bid, list] of this.messages) {
      const kept = list.filter((m) => m.userId !== user.id);
      if (kept.length !== list.length) this.messages.set(bid, kept);
    }
    for (const room of this.bans.values()) room.delete(user.id);
    for (const [t, info] of this.chatTokens) {
      if (info.userId === user.id || info.channelId === ch?.id) this.chatTokens.delete(t);
    }
    this.revokeSessions(user.id);
    for (const [token, entry] of this.emailTokens) {
      if (entry.userId === user.id) this.emailTokens.delete(token);
    }
    this.users.delete(user.id);
    this.events.emit('userDeleted', { userId: user.id, channelId: ch?.id ?? null, roomIds });
  }

  // ---- viewers ------------------------------------------------------------

  recordHeartbeat(ch: Channel, viewerId: string): void {
    const now = this.now;
    for (const [id, seen] of ch.heartbeats) {
      if (now - seen >= HEARTBEAT_WINDOW_MS) ch.heartbeats.delete(id);
    }
    ch.heartbeats.set(viewerId, now);
  }

  viewerCount(ch: Channel): number {
    if (this.effectiveDisabled(ch) || ch.liveState === 'offline') return 0;
    const now = this.now;
    let n = ch.simulatedViewers ?? 0;
    for (const seen of ch.heartbeats.values()) {
      if (now - seen < HEARTBEAT_WINDOW_MS) n++;
    }
    return n;
  }

  // ---- views --------------------------------------------------------------

  me(user: User) {
    return {
      id: user.id,
      email: user.email,
      email_verified: user.emailVerified,
      handle: user.handle,
      display_name: user.displayName,
      locale: user.locale,
      role: user.role,
    };
  }

  adminUser(user: User) {
    const ch = this.channelOf(user);
    return {
      id: user.id,
      email: user.email,
      email_verified: user.emailVerified,
      handle: user.handle,
      display_name: user.displayName,
      role: user.role,
      suspended: user.suspended,
      channel_disabled: ch ? ch.disabled : null,
    };
  }

  private coverUrl(ch: Channel): string | null {
    return ch.coverId ? `/media/covers/${ch.coverId}` : null;
  }

  /** True while the current broadcast is recorded and the playlist is the local DVR. */
  private rewind(ch: Channel): boolean {
    const status = this.publicStatus(ch);
    if (status !== 'live' && status !== 'reconnecting') return false;
    return !this.config.hlsUrl && (this.openBroadcast(ch)?.recorded ?? false);
  }

  private playbackUrl(ch: Channel): string | null {
    const status = this.publicStatus(ch);
    if (status !== 'live' && status !== 'reconnecting') return null;
    if (this.config.hlsUrl) return this.config.hlsUrl;
    return this.rewind(ch)
      ? `/media/hls/dvr/${ch.handle}.m3u8`
      : `/media/hls/live/${ch.handle}.m3u8`;
  }

  publicView(ch: Channel) {
    const status = this.publicStatus(ch);
    return {
      handle: ch.handle,
      display_name: this.ownerOf(ch).displayName,
      title: ch.title,
      cover_url: this.coverUrl(ch),
      status,
      viewer_count: this.viewerCount(ch),
      playback_url: this.playbackUrl(ch),
      rewind: this.rewind(ch),
    };
  }

  private replayRef(b: Broadcast): { id: string; state: ReplayState } | null {
    const r = this.replayOfBroadcast(b);
    return r ? { id: r.id, state: r.state } : null;
  }

  creatorView(ch: Channel) {
    const open = this.openBroadcast(ch);
    return {
      status: ch.preparing ? 'preparing' : this.publicStatus(ch),
      title: ch.title,
      cover_url: this.coverUrl(ch),
      quality_mode: ch.qualityMode,
      save_replays: ch.saveReplays,
      server_url: ch.preparing ? null : INGEST_URLS[ch.qualityMode],
      server_url_changed: ch.serverUrlChanged,
      current_broadcast_started_at: open ? new Date(open.startedAt).toISOString() : null,
      recent_broadcasts: ch.broadcasts
        .slice(-10)
        .reverse()
        .map((b) => ({
          started_at: new Date(b.startedAt).toISOString(),
          ended_at: b.endedAt === null ? null : new Date(b.endedAt).toISOString(),
          state: b.state,
          replay: this.replayRef(b),
        })),
    };
  }

  /** Search (design §2): substring over handle, display name and stored title. */
  searchChannels(q: string) {
    const needle = q.toLowerCase();
    return [...this.channels.values()]
      .filter((ch) => {
        if (ch.preparing || this.effectiveDisabled(ch)) return false;
        return [ch.handle, this.ownerOf(ch).displayName, ch.title ?? ''].some((v) =>
          v.toLowerCase().includes(needle),
        );
      })
      .map((ch) => this.publicView(ch))
      .sort((a, b) => {
        const aLive = a.status === 'live' || a.status === 'reconnecting';
        const bLive = b.status === 'live' || b.status === 'reconnecting';
        if (aLive !== bLive) return aLive ? -1 : 1;
        if (aLive) return b.viewer_count - a.viewer_count || cmp(a.handle, b.handle);
        return cmp(a.handle, b.handle);
      })
      .slice(0, 50);
  }

  liveChannels() {
    return [...this.channels.values()]
      .filter((ch) => {
        if (ch.preparing) return false;
        const status = this.publicStatus(ch);
        // A reconnecting channel keeps its open session, so it stays listed.
        return status === 'live' || status === 'reconnecting';
      })
      .map((ch) => this.publicView(ch))
      .sort((a, b) => b.viewer_count - a.viewer_count || cmp(a.handle, b.handle))
      .slice(0, 50);
  }
}

function cmp(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
