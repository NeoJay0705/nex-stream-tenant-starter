/** Types of the SaaS S1 tenant API that the starter uses (design §3; S1 design §4.1). */

export type Renditions = 'source_only' | 'abr';
export type SaasBroadcastStatus = 'live' | 'interrupted' | 'ended';

export interface LiveStream {
  id: string;
  playback_id: string;
  playback_url: string;
  ingest_url: string;
  /** A secret: the starter never stores or logs it. */
  stream_key: string;
  renditions: Renditions;
  reconnect_window_secs: number;
  enabled: boolean;
  status: 'idle' | 'active';
  current_broadcast_id: string | null;
  created_at: string;
}

export interface SaasBroadcast {
  id: string;
  live_stream_id: string;
  status: SaasBroadcastStatus;
  renditions: Renditions;
  created_at: string;
  started_at: string | null;
  ended_at: string | null;
  end_reason: string | null;
}

export interface BroadcastPage {
  data: SaasBroadcast[];
  next_cursor: string | null;
}

export interface CreateLiveStreamInput {
  renditions: Renditions;
  reconnect_window_secs: number;
}

export interface ListBroadcastsParams {
  liveStreamId?: string;
  status?: SaasBroadcastStatus;
  /** 1 to 100. */
  limit?: number;
  cursor?: string;
}

/** The S1 tenant API as the backend uses it (BD7). Nothing else knows SaaS URLs. */
export interface SaasClient {
  createLiveStream(input: CreateLiveStreamInput): Promise<LiveStream>;
  getLiveStream(id: string): Promise<LiveStream>;
  setRenditions(id: string, renditions: Renditions): Promise<LiveStream>;
  /** Resolves on 204; a 404 is thrown as `SaasError` (the caller decides that it means "done"). */
  deleteLiveStream(id: string): Promise<void>;
  resetStreamKey(id: string): Promise<LiveStream>;
  enable(id: string): Promise<LiveStream>;
  disable(id: string): Promise<LiveStream>;
  terminate(id: string): Promise<LiveStream>;
  listBroadcasts(params?: ListBroadcastsParams): Promise<BroadcastPage>;
  getBroadcast(id: string): Promise<SaasBroadcast>;
}
