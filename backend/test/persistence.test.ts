import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/db/index.js';
import { createTestDb, makeServer, PASSWORD, type TestDb } from './helpers.js';

let testDb: TestDb;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(async () => {
  await testDb.drop();
});

describe('persistence', () => {
  it('a second app instance on the same database accepts the session of the first', async () => {
    const first = await makeServer(testDb);
    const { email, token } = await first.newUser('persisted');
    const cookieLogin = await first.call('POST', '/v1/auth/login', {
      body: { email, password: PASSWORD, session_transport: 'cookie' },
    });
    const cookie = String(cookieLogin.headers['set-cookie']).split(';')[0] as string;
    await first.app.close();

    // A new pool, as after a restart of the process.
    const db = createDb(testDb.url);
    const second = await makeServer({ ...testDb, db });
    const me = await second.call('GET', '/v1/me', { token });
    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ handle: 'persisted', email_verified: true });
    expect((await second.call('GET', '/v1/me', { cookie })).status).toBe(200);
    // Logging out on the second instance ends the session for everybody.
    expect((await second.call('POST', '/v1/auth/logout', { token })).status).toBe(204);
    expect((await second.call('GET', '/v1/me', { token })).status).toBe(401);
    await second.app.close();
    await db.destroy();
  });

  it('migrating twice is a no-op, and deleting a user cascades to every table', async () => {
    const { migrateToLatest } = await import('../src/db/index.js');
    expect(await migrateToLatest(testDb.db)).toEqual([]);

    const s = await makeServer(testDb);
    await s.newUser('cascaded');
    const user = await testDb.db
      .selectFrom('users')
      .select('id')
      .where('handle', '=', 'cascaded')
      .executeTakeFirstOrThrow();
    await testDb.db
      .insertInto('covers')
      .values({
        id: '22222222-2222-4222-8222-222222222222',
        channel_user_id: user.id,
        content_type: 'image/png',
        bytes: Buffer.from([1, 2, 3]),
      })
      .execute();
    await testDb.db
      .insertInto('broadcasts')
      .values({
        saas_broadcast_id: 'bc_1',
        channel_user_id: user.id,
        state: 'live',
        renditions: 'abr',
        started_at: new Date(s.now()),
      })
      .execute();
    await s.call('POST', '/v1/auth/password-reset/request', {
      body: { email: 'cascaded@example.com' },
    });
    await testDb.db.deleteFrom('users').where('id', '=', user.id).execute();
    for (const table of ['sessions', 'email_tokens', 'channels', 'broadcasts', 'covers'] as const) {
      const rows = await testDb.db.selectFrom(table).selectAll().execute();
      const owner = (r: object) =>
        'user_id' in r ? r.user_id : 'channel_user_id' in r ? r.channel_user_id : null;
      expect(
        rows.filter((r) => owner(r) === user.id),
        table,
      ).toEqual([]);
    }
    await s.app.close();
  });

  it('rejects duplicate emails and handles in the database itself', async () => {
    const s = await makeServer(testDb);
    await s.newUser('dupe_a');
    const row = (email: string, handle: string | null) => ({
      email,
      password_hash: 'x',
      handle,
      display_name: 'D',
      locale: 'en',
      role: 'user' as const,
      created_at: new Date(s.now()),
    });
    await expect(
      testDb.db.insertInto('users').values(row('dupe_a@example.com', 'dupe_b')).execute(),
    ).rejects.toMatchObject({ code: '23505' });
    await expect(
      testDb.db.insertInto('users').values(row('dupe_b@example.com', 'dupe_a')).execute(),
    ).rejects.toMatchObject({ code: '23505' });
    await expect(
      testDb.db.insertInto('users').values(row('Upper@example.com', 'dupe_c')).execute(),
    ).rejects.toMatchObject({ code: '23514' });
    await s.app.close();
  });
});

describe('create-operator', () => {
  const run = (args: string[], stdin: string, databaseUrl = testDb.url) =>
    new Promise<{ code: number | null; out: string }>((resolve) => {
      const script = fileURLToPath(new URL('../src/cli/create-operator.ts', import.meta.url));
      const child = spawn(process.execPath, ['--import', 'tsx', script, ...args], {
        env: {
          PATH: process.env.PATH,
          DATABASE_URL: databaseUrl,
          SCRYPT_N: String(2 ** 14),
          // required by the configuration, not used by the command
          SAAS_BASE_URL: 'http://127.0.0.1:1',
          SAAS_API_KEY: 'unused-fake-key',
        },
        cwd: fileURLToPath(new URL('..', import.meta.url)),
      });
      let out = '';
      child.stdout.on('data', (d: Buffer) => (out += d.toString()));
      child.stderr.on('data', (d: Buffer) => (out += d.toString()));
      child.on('close', (code) => resolve({ code, out }));
      child.stdin.end(stdin);
    });

  it('creates an operator who can log in; GET /me has role operator and no handle', async () => {
    const created = await run(
      ['--email', 'Ops@Example.com', '--display-name', 'Ops'],
      'Operator-pass-1\n',
    );
    expect(created.out).toContain('Operator ops@example.com created.');
    expect(created.code).toBe(0);

    const s = await makeServer(testDb);
    const token = await s.login('ops@example.com', 'Operator-pass-1');
    const me = await s.call('GET', '/v1/me', { token });
    expect(me.body).toMatchObject({
      email: 'ops@example.com',
      display_name: 'Ops',
      role: 'operator',
      handle: null,
      email_verified: true,
    });
    const found = await s.call('GET', '/v1/admin/users?q=ops@example.com', { token });
    expect(found.status).toBe(200);
    const channels = await testDb.db.selectFrom('channels').select('user_id').execute();
    expect(channels.map((c) => c.user_id)).not.toContain(me.body.id);
    await s.app.close();
  });

  it('refuses an existing email (any case) and a short password', async () => {
    const again = await run(
      ['--email', 'OPS@example.com', '--display-name', 'Other'],
      'Operator-pass-2\n',
    );
    expect(again.code).toBe(1);
    expect(again.out).toContain('already exists');
    const taken = await run(
      ['--email', 'persisted@example.com', '--display-name', 'X'],
      'Operator-pass-2\n',
    );
    expect(taken.code).toBe(1);
    const short = await run(['--email', 'new-ops@example.com', '--display-name', 'X'], 'short\n');
    expect(short.code).toBe(2);
    const missing = await run(['--display-name', 'X'], 'Operator-pass-2\n');
    expect(missing.code).toBe(2);
  });
});
