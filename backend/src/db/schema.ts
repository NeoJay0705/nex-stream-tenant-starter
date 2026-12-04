import type { ColumnType, Generated, Insertable, Selectable } from 'kysely';

/** Timestamps are `timestamptz`; the application always writes values of the injected clock. */
type Timestamp = ColumnType<Date, Date | string, Date | string>;

export interface UsersTable {
  id: Generated<string>;
  /** Lowercased and trimmed by the application; the database enforces it. */
  email: string;
  password_hash: string;
  /** Lowercased; null for operators. */
  handle: string | null;
  display_name: string;
  locale: string;
  role: 'user' | 'operator';
  email_verified: Generated<boolean>;
  suspended: Generated<boolean>;
  created_at: Timestamp;
}

export interface SessionsTable {
  /** SHA-256 (hex) of the session token. */
  token_sha256: string;
  user_id: string;
  created_at: Timestamp;
}

export interface EmailTokensTable {
  /** SHA-256 (hex) of the token. */
  token_sha256: string;
  user_id: string;
  kind: 'verify' | 'reset';
  expires_at: Timestamp;
  used_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
}

export interface ChannelsTable {
  user_id: string;
  title: string | null;
  cover_id: string | null;
  quality_mode: Generated<'source_only' | 'abr'>;
  save_replays: Generated<boolean>;
  disabled: Generated<boolean>;
  /** Null while the channel is `preparing` (the SaaS live stream is not created yet). */
  saas_live_stream_id: string | null;
  ingest_url: string | null;
  playback_url: string | null;
  server_url_changed: Generated<boolean>;
  create_attempts: Generated<number>;
  next_attempt_at: Timestamp;
}

export interface BroadcastsTable {
  saas_broadcast_id: string;
  channel_user_id: string;
  state: 'live' | 'interrupted' | 'ended';
  renditions: 'source_only' | 'abr';
  started_at: Timestamp;
  ended_at: ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
}

export interface CoversTable {
  id: string;
  channel_user_id: string;
  content_type: string;
  bytes: Buffer;
}

export interface Database {
  users: UsersTable;
  sessions: SessionsTable;
  email_tokens: EmailTokensTable;
  channels: ChannelsTable;
  broadcasts: BroadcastsTable;
  covers: CoversTable;
}

export type UserRow = Selectable<UsersTable>;
export type NewUser = Insertable<UsersTable>;
