import { randomInt } from 'node:crypto';
import type { Config } from './config.js';
import { DEFAULT_HLS_URL } from './config.js';
import { ApiError, notFound } from './problem.js';
import { hashPasswordSync } from './passwords.js';
import { newId, newStreamKey, randomToken } from './tokens.js';

export type Role = 'user' | 'operator';
export type QualityMode = 'source_only' | 'abr';
export type LiveState = 'offline' | 'live' | 'reconnecting';
export type BroadcastState = 'live' | 'interrupted' | 'ended';
export type MailKind = 'verify' | 'reset';

export const INGEST_URLS: Record<QualityMode, string> = {
  source_only: 'rtmps://ingest.example.com/live',
  abr: 'rtmps://ingest-abr.example.com/live',
};

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
export const RESET_TTL_MS = 60 * 60 * 1000;
export const HEARTBEAT_WINDOW_MS = 35 * 1000;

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
}

const DEMO_CHANNELS: SeedChannel[] = [
  {
    handle: 'aurora',
    name: 'Aurora Vale',
    title: 'Northern lights, live from Tromsø',
    live: true,
    viewers: 1840,
  },
  {
    handle: 'pixel_pete',
    name: 'Pixel Pete',
    title: 'Speedrun practice: any% in under 40 minutes',
    live: true,
    viewers: 620,
  },
  { handle: 'chef_mia', name: 'Chef Mia', title: null, live: true, viewers: 215 },
  {
    handle: 'lofi_luna',
    name: 'Lofi Luna',
    title: 'Lo-fi beats to study to',
    live: true,
    viewers: 48,
  },
  { handle: 'trail_ben', name: 'Trail Ben', title: 'Morning hike', live: false, viewers: 120 },
  { handle: 'synth_sam', name: 'Synth Sam', title: 'Modular synth jam', live: false, viewers: 35 },
  { handle: 'quiet_kai', name: 'Quiet Kai', title: null, live: false, viewers: 9 },
  {
    handle: 'retro_rita',
    name: 'Retro Rita',
    title: 'Retro console Friday',
    live: false,
    viewers: 300,
  },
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
    const own = this.addChannel(streamer, false);
    own.streamKey = newStreamKey();
    own.broadcasts.push(
      {
        startedAt: now - 3 * 86_400_000,
        endedAt: now - 3 * 86_400_000 + 5_400_000,
        state: 'ended',
      },
      { startedAt: now - 86_400_000, endedAt: now - 86_400_000 + 2_700_000, state: 'ended' },
    );

    for (const demo of DEMO_CHANNELS) {
      const user = this.addUser({
        email: `${demo.handle}@example.com`,
        displayName: demo.name,
        role: 'user',
        handle: demo.handle,
        verified: true,
        hash,
      });
      const ch = this.addChannel(user, false);
      ch.streamKey = newStreamKey();
      ch.title = demo.title;
      ch.simulatedViewers = demo.viewers;
      if (demo.live) {
        ch.liveState = 'live';
        ch.broadcasts.push({
          startedAt: now - randomInt(10, 180) * 60_000,
          endedAt: null,
          state: 'live',
        });
      }
    }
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

  endCurrentBroadcast(ch: Channel): void {
    const current = ch.broadcasts.at(-1);
    if (current && current.endedAt === null) {
      current.endedAt = this.now;
      current.state = 'ended';
    }
    ch.liveState = 'offline';
  }

  /** Dev: moves a channel between live states, keeping broadcasts consistent. */
  setLiveState(ch: Channel, state: LiveState): void {
    if (ch.preparing) throw new ApiError(409, 'invalid_state', 'The channel is still preparing.');
    if (this.effectiveDisabled(ch))
      throw new ApiError(409, 'invalid_state', 'The channel is disabled.');
    const from = ch.liveState;
    if (from === state) return;
    if (state === 'live' && from === 'offline') {
      ch.broadcasts.push({ startedAt: this.now, endedAt: null, state: 'live' });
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
  }

  setSuspended(user: User, suspended: boolean): void {
    user.suspended = suspended;
    if (suspended) {
      this.revokeSessions(user.id);
      const ch = this.channelOf(user);
      if (ch) this.endCurrentBroadcast(ch);
    }
  }

  setChannelDisabled(ch: Channel, disabled: boolean): void {
    ch.disabled = disabled;
    if (disabled) this.endCurrentBroadcast(ch);
  }

  deleteUser(user: User): void {
    const ch = this.channelOf(user);
    if (ch) {
      this.endCurrentBroadcast(ch);
      if (ch.coverId) this.covers.delete(ch.coverId);
      this.channels.delete(ch.handle);
    }
    this.revokeSessions(user.id);
    for (const [token, entry] of this.emailTokens) {
      if (entry.userId === user.id) this.emailTokens.delete(token);
    }
    this.users.delete(user.id);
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

  publicView(ch: Channel) {
    const status = this.publicStatus(ch);
    const playing = status === 'live' || status === 'reconnecting';
    return {
      handle: ch.handle,
      display_name: this.ownerOf(ch).displayName,
      title: ch.title,
      cover_url: this.coverUrl(ch),
      status,
      viewer_count: this.viewerCount(ch),
      playback_url: playing ? (this.config.hlsUrl ?? DEFAULT_HLS_URL) : null,
    };
  }

  creatorView(ch: Channel) {
    const current = ch.broadcasts.at(-1);
    const open = current && current.endedAt === null ? current : null;
    return {
      status: ch.preparing ? 'preparing' : this.publicStatus(ch),
      title: ch.title,
      cover_url: this.coverUrl(ch),
      quality_mode: ch.qualityMode,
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
        })),
    };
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
      .sort(
        (a, b) =>
          b.viewer_count - a.viewer_count ||
          (a.handle < b.handle ? -1 : a.handle > b.handle ? 1 : 0),
      )
      .slice(0, 50);
  }
}
