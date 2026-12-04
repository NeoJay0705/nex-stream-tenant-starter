import { type Kysely, sql } from 'kysely';

/** Design §4.1. Everything that belongs to a user is removed with the user (`ON DELETE CASCADE`). */
export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createTable('users')
    .addColumn('id', 'uuid', (c) => c.primaryKey().defaultTo(sql`gen_random_uuid()`))
    .addColumn('email', 'text', (c) => c.notNull().unique())
    .addColumn('password_hash', 'text', (c) => c.notNull())
    .addColumn('handle', 'text', (c) => c.unique())
    .addColumn('display_name', 'text', (c) => c.notNull())
    .addColumn('locale', 'text', (c) => c.notNull())
    .addColumn('role', 'text', (c) => c.notNull().defaultTo('user'))
    .addColumn('email_verified', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('suspended', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('created_at', 'timestamptz', (c) => c.notNull())
    .addCheckConstraint('users_email_lowercase', sql`email = lower(email)`)
    .addCheckConstraint('users_handle_lowercase', sql`handle IS NULL OR handle = lower(handle)`)
    .addCheckConstraint('users_role_valid', sql`role IN ('user', 'operator')`)
    .execute();

  await db.schema
    .createTable('sessions')
    .addColumn('token_sha256', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('created_at', 'timestamptz', (c) => c.notNull())
    .execute();
  await db.schema.createIndex('sessions_user_id_idx').on('sessions').column('user_id').execute();

  await db.schema
    .createTable('email_tokens')
    .addColumn('token_sha256', 'text', (c) => c.primaryKey())
    .addColumn('user_id', 'uuid', (c) => c.notNull().references('users.id').onDelete('cascade'))
    .addColumn('kind', 'text', (c) => c.notNull())
    .addColumn('expires_at', 'timestamptz', (c) => c.notNull())
    .addColumn('used_at', 'timestamptz')
    .addCheckConstraint('email_tokens_kind_valid', sql`kind IN ('verify', 'reset')`)
    .execute();
  await db.schema
    .createIndex('email_tokens_user_id_idx')
    .on('email_tokens')
    .column('user_id')
    .execute();

  await db.schema
    .createTable('channels')
    .addColumn('user_id', 'uuid', (c) => c.primaryKey().references('users.id').onDelete('cascade'))
    .addColumn('title', 'text')
    .addColumn('cover_id', 'uuid')
    .addColumn('quality_mode', 'text', (c) => c.notNull().defaultTo('source_only'))
    .addColumn('save_replays', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('disabled', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('saas_live_stream_id', 'text')
    .addColumn('ingest_url', 'text')
    .addColumn('playback_url', 'text')
    .addColumn('server_url_changed', 'boolean', (c) => c.notNull().defaultTo(false))
    .addColumn('create_attempts', 'integer', (c) => c.notNull().defaultTo(0))
    .addColumn('next_attempt_at', 'timestamptz', (c) => c.notNull())
    .addCheckConstraint('channels_quality_valid', sql`quality_mode IN ('source_only', 'abr')`)
    .execute();
  await db.schema
    .createIndex('channels_next_attempt_idx')
    .on('channels')
    .column('next_attempt_at')
    .where(sql.ref('saas_live_stream_id'), 'is', null)
    .execute();

  await db.schema
    .createTable('broadcasts')
    .addColumn('saas_broadcast_id', 'text', (c) => c.primaryKey())
    .addColumn('channel_user_id', 'uuid', (c) =>
      c.notNull().references('users.id').onDelete('cascade'),
    )
    .addColumn('state', 'text', (c) => c.notNull())
    .addColumn('renditions', 'text', (c) => c.notNull())
    .addColumn('started_at', 'timestamptz', (c) => c.notNull())
    .addColumn('ended_at', 'timestamptz')
    .addCheckConstraint('broadcasts_state_valid', sql`state IN ('live', 'interrupted', 'ended')`)
    .addCheckConstraint('broadcasts_renditions_valid', sql`renditions IN ('source_only', 'abr')`)
    .execute();
  await db.schema
    .createIndex('broadcasts_channel_idx')
    .on('broadcasts')
    .columns(['channel_user_id', 'started_at'])
    .execute();

  await db.schema
    .createTable('covers')
    .addColumn('id', 'uuid', (c) => c.primaryKey())
    .addColumn('channel_user_id', 'uuid', (c) =>
      c.notNull().references('users.id').onDelete('cascade'),
    )
    .addColumn('content_type', 'text', (c) => c.notNull())
    .addColumn('bytes', 'bytea', (c) => c.notNull())
    .execute();
  await db.schema
    .createIndex('covers_channel_idx')
    .on('covers')
    .column('channel_user_id')
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  for (const table of ['covers', 'broadcasts', 'channels', 'email_tokens', 'sessions', 'users']) {
    await db.schema.dropTable(table).execute();
  }
}
