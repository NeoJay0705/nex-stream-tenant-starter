import { newId, newPlaybackId, newStreamKey } from './ids.js';
import { HttpProblem, notFound } from './problem.js';

export type Renditions = 'source_only' | 'abr';
export type BroadcastStatus = 'live' | 'interrupted' | 'ended';
export type EndReason = 'terminated' | 'channel_disabled' | 'channel_deleted' | 'grace_expired';

export const INGEST_URLS: Record<Renditions, string> = {
  source_only: 'rtmps://ingest.example.com/live',
  abr: 'rtmps://ingest-abr.example.com/live',
};

export interface Settings {
  renditions?: Renditions;
  reconnect_window_secs?: number;
}

interface StreamRecord {
  id: string;
  playbackId: string;
  /** Current key first; the others were replaced by a reset (kept only so `disconnect` works). */
  keys: string[];
  renditions: Renditions;
  reconnectWindowSecs: number;
  enabled: boolean;
  deleted: boolean;
  createdAt: number;
  currentBroadcastId: string | null;
}

interface BroadcastRecord {
  id: string;
  liveStreamId: string;
  status: BroadcastStatus;
  renditions: Renditions;
  createdAt: number;
  startedAt: number;
  endedAt: number | null;
  endReason: EndReason | null;
  /** Epoch ms of the disconnect and of the end of the reconnect window; set while `interrupted`. */
  interruptedAt: number | null;
  graceUntil: number | null;
}

export interface LiveStreamView {
  id: string;
  playback_id: string;
  playback_url: string;
  ingest_url: string;
  stream_key: string;
  renditions: Renditions;
  reconnect_window_secs: number;
  enabled: boolean;
  status: 'idle' | 'active';
  current_broadcast_id: string | null;
  created_at: string;
}

export interface BroadcastView {
  id: string;
  live_stream_id: string;
  status: BroadcastStatus;
  renditions: Renditions;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  end_reason: EndReason | null;
}

const iso = (ms: number): string => new Date(ms).toISOString();

/**
 * In-memory state of the fake S1 tenant (one tenant). Broadcast lifecycle is lazy: every public
 * method first settles the broadcasts whose reconnect window has passed, against the clock.
 */
export class Domain {
  private readonly streams = new Map<string, StreamRecord>();
  private readonly broadcasts = new Map<string, BroadcastRecord>();

  constructor(
    private readonly clock: () => number,
    private readonly publicBaseUrl: string,
  ) {}

  private settle(): number {
    const now = this.clock();
    for (const b of this.broadcasts.values()) {
      if (b.status === 'interrupted' && b.graceUntil !== null && b.graceUntil <= now) {
        b.status = 'ended';
        b.endReason = 'grace_expired';
        b.endedAt = b.interruptedAt;
        b.interruptedAt = null;
        b.graceUntil = null;
      }
    }
    return now;
  }

  private stream(id: string): StreamRecord {
    const s = this.streams.get(id);
    if (!s || s.deleted) throw notFound();
    return s;
  }

  private current(s: StreamRecord): BroadcastRecord | null {
    return s.currentBroadcastId ? (this.broadcasts.get(s.currentBroadcastId) ?? null) : null;
  }

  private open(s: StreamRecord): BroadcastRecord | null {
    const b = this.current(s);
    return b && b.status !== 'ended' ? b : null;
  }

  private end(s: StreamRecord, reason: EndReason, now: number): void {
    const b = this.open(s);
    if (!b) return;
    b.status = 'ended';
    b.endReason = reason;
    b.endedAt = now;
    b.interruptedAt = null;
    b.graceUntil = null;
  }

  private view(s: StreamRecord): LiveStreamView {
    return {
      id: s.id,
      playback_id: s.playbackId,
      playback_url: `${this.publicBaseUrl.replace(/\/+$/, '')}/${s.playbackId}.m3u8`,
      ingest_url: INGEST_URLS[s.renditions],
      stream_key: s.keys[0]!,
      renditions: s.renditions,
      reconnect_window_secs: s.reconnectWindowSecs,
      enabled: s.enabled,
      status: this.open(s) ? 'active' : 'idle',
      current_broadcast_id: s.currentBroadcastId,
      created_at: iso(s.createdAt),
    };
  }

  private broadcastView(b: BroadcastRecord): BroadcastView {
    return {
      id: b.id,
      live_stream_id: b.liveStreamId,
      status: b.status,
      renditions: b.renditions,
      created_at: iso(b.createdAt),
      started_at: iso(b.startedAt),
      ended_at: b.endedAt === null ? null : iso(b.endedAt),
      end_reason: b.endReason,
    };
  }

  // ---- S1 live streams ----

  create(settings: Settings): LiveStreamView {
    const now = this.settle();
    const s: StreamRecord = {
      id: newId('ch'),
      playbackId: newPlaybackId(),
      keys: [newStreamKey()],
      renditions: settings.renditions ?? 'source_only',
      reconnectWindowSecs: settings.reconnect_window_secs ?? 60,
      enabled: true,
      deleted: false,
      createdAt: now,
      currentBroadcastId: null,
    };
    this.streams.set(s.id, s);
    return this.view(s);
  }

  get(id: string): LiveStreamView {
    this.settle();
    return this.view(this.stream(id));
  }

  update(id: string, settings: Settings): LiveStreamView {
    this.settle();
    const s = this.stream(id);
    if (settings.renditions !== undefined) s.renditions = settings.renditions;
    return this.view(s);
  }

  resetStreamKey(id: string): LiveStreamView {
    this.settle();
    const s = this.stream(id);
    s.keys.unshift(newStreamKey());
    return this.view(s);
  }

  enable(id: string): LiveStreamView {
    this.settle();
    const s = this.stream(id);
    s.enabled = true;
    return this.view(s);
  }

  disable(id: string): LiveStreamView {
    const now = this.settle();
    const s = this.stream(id);
    this.end(s, 'channel_disabled', now);
    s.enabled = false;
    return this.view(s);
  }

  terminate(id: string): LiveStreamView {
    const now = this.settle();
    const s = this.stream(id);
    this.end(s, 'terminated', now);
    return this.view(s);
  }

  delete(id: string): void {
    const now = this.settle();
    const s = this.stream(id);
    this.end(s, 'channel_deleted', now);
    s.enabled = false;
    s.deleted = true;
  }

  // ---- S1 broadcasts ----

  getBroadcast(id: string): BroadcastView {
    this.settle();
    const b = this.broadcasts.get(id);
    if (!b) throw notFound();
    return this.broadcastView(b);
  }

  /** Newest first by `(created_at, id)`; `after` is the last item of the previous page. */
  listBroadcasts(query: {
    liveStreamId?: string;
    status?: BroadcastStatus;
    limit: number;
    after?: { createdAt: number; id: string };
  }): { items: BroadcastView[]; last: BroadcastRecord | null; hasMore: boolean } {
    this.settle();
    const after = query.after;
    const rows = [...this.broadcasts.values()]
      .filter((b) => query.liveStreamId === undefined || b.liveStreamId === query.liveStreamId)
      .filter((b) => query.status === undefined || b.status === query.status)
      .filter(
        (b) =>
          !after ||
          b.createdAt < after.createdAt ||
          (b.createdAt === after.createdAt && b.id < after.id),
      )
      .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
    const page = rows.slice(0, query.limit);
    return {
      items: page.map((b) => this.broadcastView(b)),
      last: page[page.length - 1] ?? null,
      hasMore: rows.length > query.limit,
    };
  }

  // ---- controls (outside S1) ----

  publish(streamKey: string): { live_stream_id: string; broadcast_id: string } {
    const now = this.settle();
    const s = [...this.streams.values()].find((x) => x.keys[0] === streamKey);
    if (!s || s.deleted || !s.enabled) {
      throw new HttpProblem(403, 'publish denied');
    }
    let b = this.open(s);
    if (b) {
      b.status = 'live';
      b.interruptedAt = null;
      b.graceUntil = null;
    } else {
      b = {
        id: newId('bc'),
        liveStreamId: s.id,
        status: 'live',
        renditions: s.renditions,
        createdAt: now,
        startedAt: now,
        endedAt: null,
        endReason: null,
        interruptedAt: null,
        graceUntil: null,
      };
      this.broadcasts.set(b.id, b);
      s.currentBroadcastId = b.id;
    }
    return { live_stream_id: s.id, broadcast_id: b.id };
  }

  disconnect(streamKey: string): { live_stream_id: string; broadcast_id: string } {
    const now = this.settle();
    const s = [...this.streams.values()].find((x) => x.keys.includes(streamKey));
    if (!s || s.deleted) throw notFound('unknown stream key');
    const b = this.open(s);
    if (!b || b.status !== 'live') throw new HttpProblem(409, 'no live broadcast to disconnect');
    if (s.reconnectWindowSecs === 0) {
      b.status = 'ended';
      b.endReason = 'grace_expired';
      b.endedAt = now;
    } else {
      b.status = 'interrupted';
      b.interruptedAt = now;
      b.graceUntil = now + s.reconnectWindowSecs * 1000;
    }
    return { live_stream_id: s.id, broadcast_id: b.id };
  }

  /** Playback: the stream with this playback id when it is not deleted and its broadcast is open. */
  playableStream(playbackId: string): boolean {
    this.settle();
    const s = [...this.streams.values()].find((x) => x.playbackId === playbackId);
    return !!s && !s.deleted && this.open(s) !== null;
  }
}
