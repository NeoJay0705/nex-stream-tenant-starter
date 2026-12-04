import { describe, expect, it } from 'vitest';
import {
  DEMO_PASSWORD,
  makeServer,
  multipartFile,
  PASSWORD,
  PNG,
  sleep,
  JPEG,
  WEBP,
} from './helpers.js';

const V1 = '/v1';
const VIEWER_A = '11111111-1111-4111-8111-111111111111';
const VIEWER_B = '22222222-2222-4222-8222-222222222222';

describe('A2: tokens', () => {
  it('verification links expire after 24 h and are single use', async () => {
    const s = await makeServer();
    const mk = async (handle: string) => {
      await s.call('POST', `${V1}/auth/signup`, {
        body: {
          email: `${handle}@example.com`,
          password: PASSWORD,
          handle,
          display_name: handle,
          locale: 'en',
        },
      });
      return s.mail(`${handle}@example.com`, 'verify');
    };
    const early = await mk('early_bird');
    const late = await mk('late_bird');
    await s.advance(24 * 3600 - 60);
    const ok = await s.call('POST', `${V1}/auth/verify-email`, { body: { token: early.token } });
    expect(ok.status).toBe(204);
    const reuse = await s.call('POST', `${V1}/auth/verify-email`, { body: { token: early.token } });
    expect(reuse.status).toBe(400);
    expect(reuse.body.code).toBe('token_invalid');
    await s.advance(61);
    const expired = await s.call('POST', `${V1}/auth/verify-email`, {
      body: { token: late.token },
    });
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe('token_invalid');
    const unknown = await s.call('POST', `${V1}/auth/verify-email`, { body: { token: 'nope' } });
    expect(unknown.body.code).toBe('token_invalid');
    await s.app.close();
  });

  it('reset links expire after 1 h, are single use, and revoke all sessions', async () => {
    const s = await makeServer();
    const email = 'streamer@example.com';
    const session = await s.login(email, DEMO_PASSWORD);

    await s.call('POST', `${V1}/auth/password-reset/request`, { body: { email } });
    const first = await s.mail(email, 'reset');
    expect(first.link).toBe(`http://localhost:5173/reset-password?token=${first.token}`);
    await s.advance(3600 + 1);
    const expired = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: first.token, password: PASSWORD },
    });
    expect(expired.status).toBe(400);
    expect(expired.body.code).toBe('token_invalid');

    await s.call('POST', `${V1}/auth/password-reset/request`, { body: { email } });
    const second = await s.mail(email, 'reset');
    await s.advance(3599);
    const short = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: second.token, password: 'short' },
    });
    expect(short.status).toBe(400);
    expect(short.body.code).toBe('validation_failed');
    const done = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: second.token, password: PASSWORD },
    });
    expect(done.status).toBe(204);
    const reuse = await s.call('POST', `${V1}/auth/password-reset/confirm`, {
      body: { token: second.token, password: PASSWORD },
    });
    expect(reuse.body.code).toBe('token_invalid');

    expect((await s.call('GET', `${V1}/me`, { token: session })).status).toBe(401);
    expect((await s.login(email, PASSWORD)).length).toBeGreaterThan(10);
    // Unknown emails get 202 too, and no mail.
    const before = s.domain.mailbox.length;
    const unknownMail = await s.call('POST', `${V1}/auth/password-reset/request`, {
      body: { email: 'nobody@example.com' },
    });
    expect(unknownMail.status).toBe(202);
    expect(s.domain.mailbox.length).toBe(before);
    await s.app.close();
  });

  it('mail links use WEB_ORIGIN', async () => {
    const s = await makeServer({ config: { webOrigin: 'https://web.example.com' } });
    await s.call('POST', `${V1}/auth/signup`, {
      body: {
        email: 'origin@example.com',
        password: PASSWORD,
        handle: 'origin',
        display_name: 'O',
        locale: 'en',
      },
    });
    const m = await s.mail('origin@example.com', 'verify');
    expect(m.link).toBe(`https://web.example.com/verify-email?token=${m.token}`);
    await s.app.close();
  });
});

describe('A2: handles and sign-up', () => {
  it('handle is unique and case-insensitive (409), stored lowercase, format is 400', async () => {
    const s = await makeServer();
    const body = (handle: string, email: string) => ({
      email,
      password: PASSWORD,
      handle,
      display_name: 'N',
      locale: 'en',
    });
    const first = await s.call('POST', `${V1}/auth/signup`, {
      body: body('Mixed_Case1', 'one@example.com'),
    });
    expect(first.status).toBe(201);
    for (const h of ['mixed_case1', 'MIXED_CASE1', 'aurora']) {
      const dup = await s.call('POST', `${V1}/auth/signup`, { body: body(h, 'two@example.com') });
      expect(dup.status, h).toBe(409);
      expect(dup.body.code).toBe('handle_taken');
    }
    const email = await s.call('POST', `${V1}/auth/signup`, {
      body: body('fresh_one', 'ONE@example.com'),
    });
    expect(email.status).toBe(409);
    expect(email.body.code).toBe('email_taken');

    const token = await s.login('one@example.com');
    const me = await s.call('GET', `${V1}/me`, { token });
    expect(me.body).toMatchObject({
      handle: 'mixed_case1',
      email_verified: false,
      role: 'user',
    });

    for (const h of ['ab', 'has-dash', 'a'.repeat(21), 'sp ace', 'ünï']) {
      const bad = await s.call('POST', `${V1}/auth/signup`, { body: body(h, 'three@example.com') });
      expect(bad.status, h).toBe(400);
      expect(bad.body.code).toBe('validation_failed');
      expect(bad.body.errors.map((e: { field: string }) => e.field)).toContain('handle');
    }
    await s.app.close();
  });

  it('login works before verification and rejects wrong credentials', async () => {
    const s = await makeServer();
    expect((await s.login('unverified@example.com', DEMO_PASSWORD)).length).toBeGreaterThan(10);
    const wrong = await s.call('POST', `${V1}/auth/login`, {
      body: {
        email: 'unverified@example.com',
        password: 'wrong-password',
        session_transport: 'token',
      },
    });
    expect(wrong.status).toBe(401);
    expect(wrong.body.code).toBe('invalid_credentials');
    const unknown = await s.call('POST', `${V1}/auth/login`, {
      body: { email: 'nobody@example.com', password: 'wrong-password', session_transport: 'token' },
    });
    expect(unknown.status).toBe(401);
    await s.app.close();
  });
});

describe('A2: sessions', () => {
  it('cookie is HttpOnly + SameSite=Lax, Secure only with COOKIE_SECURE', async () => {
    const creds = {
      email: 'streamer@example.com',
      password: DEMO_PASSWORD,
      session_transport: 'cookie',
    };
    const plain = await makeServer();
    const a = await plain.call('POST', `${V1}/auth/login`, { body: creds });
    const cookieA = String(a.headers['set-cookie']);
    expect(cookieA).toMatch(/^sid=[^;]+;/);
    expect(cookieA).toContain('HttpOnly');
    expect(cookieA).toContain('SameSite=Lax');
    expect(cookieA).not.toContain('Secure');
    const secure = await makeServer({ config: { cookieSecure: true } });
    const b = await secure.call('POST', `${V1}/auth/login`, { body: creds });
    expect(String(b.headers['set-cookie'])).toContain('Secure');
    await plain.app.close();
    await secure.app.close();
  });

  it('token transport: bearer works, no cookie is set, logout revokes server-side', async () => {
    const s = await makeServer();
    const res = await s.call('POST', `${V1}/auth/login`, {
      body: { email: 'streamer@example.com', password: DEMO_PASSWORD, session_transport: 'token' },
    });
    expect(res.headers['set-cookie']).toBeUndefined();
    const token = res.body.token as string;
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(200);
    expect((await s.call('GET', `${V1}/me`)).status).toBe(401);
    expect((await s.call('GET', `${V1}/me`, { token: 'bogus' })).body.code).toBe('unauthenticated');
    expect((await s.call('POST', `${V1}/auth/logout`, { token })).status).toBe(204);
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(401);
    await s.app.close();
  });

  it('changing the password revokes the other sessions, not the current one', async () => {
    const s = await makeServer();
    const a = await s.login('streamer@example.com', DEMO_PASSWORD);
    const b = await s.login('streamer@example.com', DEMO_PASSWORD);
    const wrong = await s.call('POST', `${V1}/me/password`, {
      token: a,
      body: { current_password: 'not-it-at-all', new_password: PASSWORD },
    });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('invalid_password');
    const short = await s.call('POST', `${V1}/me/password`, {
      token: a,
      body: { current_password: DEMO_PASSWORD, new_password: 'short' },
    });
    expect(short.body.code).toBe('validation_failed');
    const ok = await s.call('POST', `${V1}/me/password`, {
      token: a,
      body: { current_password: DEMO_PASSWORD, new_password: PASSWORD },
    });
    expect(ok.status).toBe(204);
    expect((await s.call('GET', `${V1}/me`, { token: a })).status).toBe(200);
    expect((await s.call('GET', `${V1}/me`, { token: b })).status).toBe(401);
    await s.login('streamer@example.com', PASSWORD);
    await s.app.close();
  });

  it('PATCH /me updates display name and locale; passwords are not stored in clear', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const res = await s.call('PATCH', `${V1}/me`, {
      token,
      body: { display_name: 'Renamed', locale: 'zh-TW' },
    });
    expect(res.body).toMatchObject({ display_name: 'Renamed', locale: 'zh-TW' });
    const pub = await s.call('GET', `${V1}/channels/streamer`);
    expect(pub.body.display_name).toBe('Renamed');
    expect((await s.call('PATCH', `${V1}/me`, { token, body: {} })).status).toBe(400);
    for (const u of s.domain.users.values()) {
      expect(u.passwordHash).toMatch(/^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
      expect(u.passwordHash).not.toContain(DEMO_PASSWORD);
    }
    await s.app.close();
  });
});

describe('A2: operator rules', () => {
  it('/admin/* is 403 for a normal user and 401 without a session', async () => {
    const s = await makeServer();
    const user = await s.login('streamer@example.com', DEMO_PASSWORD);
    const requests: [string, string][] = [
      ['GET', `${V1}/admin/users?q=aurora`],
      ['POST', `${V1}/admin/users/some-id/suspend`],
      ['POST', `${V1}/admin/users/some-id/unsuspend`],
      ['POST', `${V1}/admin/channels/aurora/disable`],
      ['POST', `${V1}/admin/channels/aurora/enable`],
    ];
    for (const [method, url] of requests) {
      const res = await s.call(method, url, { token: user });
      expect(res.status, url).toBe(403);
      expect(res.body.code).toBe('forbidden');
      expect((await s.call(method, url)).status, url).toBe(401);
    }
    await s.app.close();
  });

  it('operator has no handle and no channel; finds users by exact handle or email', async () => {
    const s = await makeServer();
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const me = await s.call('GET', `${V1}/me`, { token: op });
    expect(me.body).toMatchObject({ role: 'operator', handle: null, email_verified: true });
    for (const [m, u] of [
      ['GET', `${V1}/me/channel`],
      ['PATCH', `${V1}/me/channel`],
      ['GET', `${V1}/me/channel/stream-key`],
      ['POST', `${V1}/me/channel/end-broadcast`],
    ] as const) {
      const res = await s.call(m, u, {
        token: op,
        body: m === 'PATCH' ? { title: 'x' } : undefined,
      });
      expect(res.status, u).toBe(404);
    }
    const byHandle = await s.call('GET', `${V1}/admin/users?q=AURORA`, { token: op });
    expect(byHandle.body.data).toHaveLength(1);
    expect(byHandle.body.data[0]).toMatchObject({
      handle: 'aurora',
      suspended: false,
      channel_disabled: false,
      role: 'user',
    });
    const byEmail = await s.call('GET', `${V1}/admin/users?q=aurora@example.com`, { token: op });
    expect(byEmail.body.data).toHaveLength(1);
    expect((await s.call('GET', `${V1}/admin/users?q=aur`, { token: op })).body.data).toEqual([]);
    const operator = await s.call('GET', `${V1}/admin/users?q=operator@example.com`, { token: op });
    expect(operator.body.data[0]).toMatchObject({ handle: null, channel_disabled: null });
    expect((await s.call('POST', `${V1}/admin/users/nope/suspend`, { token: op })).status).toBe(
      404,
    );
    expect((await s.call('POST', `${V1}/admin/channels/nope/disable`, { token: op })).status).toBe(
      404,
    );
    await s.app.close();
  });

  it('disabled and suspended are independent flags; unsuspend keeps an operator disable', async () => {
    const s = await makeServer();
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const streamer = await s.login('streamer@example.com', DEMO_PASSWORD);
    const userId = (
      (await s.call('GET', `${V1}/admin/users?q=streamer`, { token: op })).body as {
        data: { id: string }[];
      }
    ).data[0]?.id as string;

    const publicStatus = async () => (await s.call('GET', `${V1}/channels/streamer`)).body.status;
    const creatorStatus = async (token: string) =>
      (await s.call('GET', `${V1}/me/channel`, { token })).body.status;
    expect(await publicStatus()).toBe('offline');

    // Operator disable
    const disabled = await s.call('POST', `${V1}/admin/channels/streamer/disable`, { token: op });
    expect(disabled.body).toMatchObject({ suspended: false, channel_disabled: true });
    expect(await publicStatus()).toBe('disabled');
    expect(await creatorStatus(streamer)).toBe('disabled');

    // Suspend on top
    const suspended = await s.call('POST', `${V1}/admin/users/${userId}/suspend`, { token: op });
    expect(suspended.body).toMatchObject({ suspended: true, channel_disabled: true });
    const login = await s.call('POST', `${V1}/auth/login`, {
      body: { email: 'streamer@example.com', password: DEMO_PASSWORD, session_transport: 'token' },
    });
    expect(login.status).toBe(403);
    expect(login.body.code).toBe('suspended');
    const old = await s.call('GET', `${V1}/me`, { token: streamer });
    expect(old.status).toBe(401);

    // Unsuspend keeps the operator disable
    const unsuspended = await s.call('POST', `${V1}/admin/users/${userId}/unsuspend`, {
      token: op,
    });
    expect(unsuspended.body).toMatchObject({ suspended: false, channel_disabled: true });
    expect(await publicStatus()).toBe('disabled');
    const back = await s.login('streamer@example.com', DEMO_PASSWORD);
    expect(await creatorStatus(back)).toBe('disabled');

    // Enable clears only the channel flag
    const enabled = await s.call('POST', `${V1}/admin/channels/streamer/enable`, { token: op });
    expect(enabled.body).toMatchObject({ suspended: false, channel_disabled: false });
    expect(await publicStatus()).toBe('offline');

    // Suspend alone disables effectively; enable does not undo it
    await s.call('POST', `${V1}/admin/users/${userId}/suspend`, { token: op });
    expect(await publicStatus()).toBe('disabled');
    const enableAgain = await s.call('POST', `${V1}/admin/channels/streamer/enable`, { token: op });
    expect(enableAgain.body).toMatchObject({ suspended: true, channel_disabled: false });
    expect(await publicStatus()).toBe('disabled');
    await s.call('POST', `${V1}/admin/users/${userId}/unsuspend`, { token: op });
    expect(await publicStatus()).toBe('offline');
    await s.app.close();
  });

  it('disabling a live channel ends its broadcast and removes it from the live list', async () => {
    const s = await makeServer();
    const op = await s.login('operator@example.com', DEMO_PASSWORD);
    const before = await s.call('GET', `${V1}/channels/live`);
    expect(before.body.data.map((c: { handle: string }) => c.handle)).toContain('chef_mia');
    await s.call('POST', `${V1}/admin/channels/chef_mia/disable`, { token: op });
    const after = await s.call('GET', `${V1}/channels/live`);
    expect(after.body.data.map((c: { handle: string }) => c.handle)).not.toContain('chef_mia');
    const ch = await s.call('GET', `${V1}/channels/chef_mia`);
    expect(ch.body).toMatchObject({ status: 'disabled', playback_url: null, viewer_count: 0 });
    await s.app.close();
  });
});

describe('A2: creator rules', () => {
  it('unverified users get 403 email_not_verified on /me/channel*', async () => {
    const s = await makeServer();
    const token = await s.login('unverified@example.com', DEMO_PASSWORD);
    for (const [m, u] of [
      ['GET', `${V1}/me/channel`],
      ['PATCH', `${V1}/me/channel`],
      ['PUT', `${V1}/me/channel/cover`],
      ['GET', `${V1}/me/channel/stream-key`],
      ['POST', `${V1}/me/channel/stream-key/reset`],
      ['POST', `${V1}/me/channel/end-broadcast`],
    ] as const) {
      const res = await s.call(m, u, { token, body: m === 'PATCH' ? { title: 'x' } : undefined });
      expect(res.status, u).toBe(403);
      expect(res.body.code).toBe('email_not_verified');
    }
    expect((await s.call('GET', `${V1}/channels/newbie`)).status).toBe(404);
    // Resend creates a new mail for unverified; none for verified accounts.
    const count = s.domain.mailbox.length;
    expect((await s.call('POST', `${V1}/auth/resend-verification`, { token })).status).toBe(204);
    expect(s.domain.mailbox.length).toBe(count + 1);
    const verified = await s.login('streamer@example.com', DEMO_PASSWORD);
    expect(
      (await s.call('POST', `${V1}/auth/resend-verification`, { token: verified })).status,
    ).toBe(204);
    expect(s.domain.mailbox.length).toBe(count + 1);
    await s.app.close();
  });

  it('preparing → offline after verification; stream key 409 while preparing', async () => {
    const s = await makeServer({ config: { channelCreateDelayMs: 300 } });
    const email = 'prep@example.com';
    await s.call('POST', `${V1}/auth/signup`, {
      body: { email, password: PASSWORD, handle: 'prep', display_name: 'Prep', locale: 'en' },
    });
    await s.call('POST', `${V1}/auth/verify-email`, {
      body: { token: (await s.mail(email, 'verify')).token },
    });
    const token = await s.login(email);

    const preparing = await s.call('GET', `${V1}/me/channel`, { token });
    expect(preparing.body).toMatchObject({
      status: 'preparing',
      server_url: null,
      quality_mode: 'source_only',
      server_url_changed: false,
      current_broadcast_started_at: null,
      recent_broadcasts: [],
    });
    for (const [m, u] of [
      ['GET', `${V1}/me/channel/stream-key`],
      ['POST', `${V1}/me/channel/stream-key/reset`],
    ] as const) {
      const res = await s.call(m, u, { token });
      expect(res.status).toBe(409);
      expect(res.body.code).toBe('channel_preparing');
    }
    expect((await s.call('GET', `${V1}/channels/prep`)).status).toBe(404);
    expect((await s.setState('prep', 'live')).status).toBe(409);
    expect((await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).status).toBe(409);
    // Title and quality are stored while preparing and applied when the channel is created.
    const patched = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { title: 'Stored title', quality_mode: 'abr' },
    });
    expect(patched.status).toBe(200);
    expect(patched.body).toMatchObject({ status: 'preparing', server_url: null });

    await sleep(380);
    const ready = await s.call('GET', `${V1}/me/channel`, { token });
    expect(ready.body).toMatchObject({
      status: 'offline',
      title: 'Stored title',
      quality_mode: 'abr',
      server_url: 'rtmps://ingest-abr.example.com/live',
      server_url_changed: false,
    });
    const key = await s.call('GET', `${V1}/me/channel/stream-key`, { token });
    expect(key.body.stream_key).toMatch(/^nxsk_[0-9A-Za-z]{40}$/);
    expect((await s.call('GET', `${V1}/channels/prep`)).status).toBe(200);
    await s.app.close();
  });

  it('channel creation takes 2 s of real time by default', async () => {
    const s = await makeServer({ config: { channelCreateDelayMs: 2000 } });
    const t0 = Date.now();
    const token = await s.newStreamer('slowpoke');
    expect(Date.now() - t0).toBeGreaterThanOrEqual(1900);
    expect(Date.now() - t0).toBeLessThan(3500);
    expect((await s.call('GET', `${V1}/me/channel`, { token })).body.status).toBe('offline');
    await s.app.close();
  });

  it('MOCK_FAIL_CHANNEL_CREATE keeps the channel preparing', async () => {
    const s = await makeServer({ config: { failChannelCreate: true, channelCreateDelayMs: 20 } });
    await s.call('POST', `${V1}/auth/signup`, {
      body: {
        email: 'fail@example.com',
        password: PASSWORD,
        handle: 'failing',
        display_name: 'F',
        locale: 'en',
      },
    });
    await s.call('POST', `${V1}/auth/verify-email`, {
      body: { token: (await s.mail('fail@example.com', 'verify')).token },
    });
    const token = await s.login('fail@example.com');
    await sleep(120);
    expect((await s.call('GET', `${V1}/me/channel`, { token })).body.status).toBe('preparing');
    await s.app.close();
  });

  it('stream key: format, owner only, reset changes it', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const a = (await s.call('GET', `${V1}/me/channel/stream-key`, { token })).body.stream_key;
    expect(a).toMatch(/^nxsk_[0-9A-Za-z]{40}$/);
    const b = (await s.call('POST', `${V1}/me/channel/stream-key/reset`, { token })).body
      .stream_key;
    expect(b).toMatch(/^nxsk_[0-9A-Za-z]{40}$/);
    expect(b).not.toBe(a);
    expect((await s.call('GET', `${V1}/me/channel/stream-key`, { token })).body.stream_key).toBe(b);
    // never in public views
    const pub = await s.call('GET', `${V1}/channels/streamer`);
    expect(pub.raw).not.toContain('nxsk_');
    expect((await s.call('GET', `${V1}/me/channel/stream-key`)).status).toBe(401);
    await s.app.close();
  });

  it('end-broadcast is 409 when offline; ends a live or reconnecting broadcast', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const offline = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(offline.status).toBe(409);
    expect(offline.body.code).toBe('not_live');

    await s.setState('streamer', 'live');
    const live = await s.call('GET', `${V1}/me/channel`, { token });
    expect(live.body.status).toBe('live');
    expect(live.body.current_broadcast_started_at).toEqual(expect.any(String));
    expect(live.body.recent_broadcasts[0]).toMatchObject({ ended_at: null, state: 'live' });

    const ended = await s.call('POST', `${V1}/me/channel/end-broadcast`, { token });
    expect(ended.status).toBe(200);
    expect(ended.body.status).toBe('offline');
    expect(ended.body.current_broadcast_started_at).toBeNull();
    expect(ended.body.recent_broadcasts[0]).toMatchObject({ state: 'ended' });
    expect(ended.body.recent_broadcasts[0].ended_at).toEqual(expect.any(String));
    expect((await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).status).toBe(409);

    await s.setState('streamer', 'live');
    await s.setState('streamer', 'reconnecting');
    expect((await s.call('POST', `${V1}/me/channel/end-broadcast`, { token })).status).toBe(200);
    await s.app.close();
  });

  it('quality change returns the new server_url and server_url_changed until the next live', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const initial = await s.call('GET', `${V1}/me/channel`, { token });
    expect(initial.body).toMatchObject({
      quality_mode: 'source_only',
      server_url: 'rtmps://ingest.example.com/live',
      server_url_changed: false,
    });
    const same = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { quality_mode: 'source_only' },
    });
    expect(same.body.server_url_changed).toBe(false);

    const changed = await s.call('PATCH', `${V1}/me/channel`, {
      token,
      body: { quality_mode: 'abr' },
    });
    expect(changed.body).toMatchObject({
      quality_mode: 'abr',
      server_url: 'rtmps://ingest-abr.example.com/live',
      server_url_changed: true,
    });
    expect((await s.call('GET', `${V1}/me/channel`, { token })).body.server_url_changed).toBe(true);
    // A title change does not clear it.
    const titled = await s.call('PATCH', `${V1}/me/channel`, { token, body: { title: 'New' } });
    expect(titled.body).toMatchObject({ title: 'New', server_url_changed: true });
    const cleared = await s.call('PATCH', `${V1}/me/channel`, { token, body: { title: '' } });
    expect(cleared.body.title).toBeNull();

    await s.setState('streamer', 'live');
    const live = await s.call('GET', `${V1}/me/channel`, { token });
    expect(live.body).toMatchObject({
      status: 'live',
      server_url_changed: false,
      server_url: 'rtmps://ingest-abr.example.com/live',
    });
    await s.app.close();
  });

  it('deleting the account while live ends the broadcast; the channel is then 404', async () => {
    const s = await makeServer();
    const token = await s.newStreamer('goner');
    await s.setState('goner', 'live');
    expect((await s.call('GET', `${V1}/channels/goner`)).body.status).toBe('live');
    const live = await s.call('GET', `${V1}/channels/live`);
    expect(live.body.data.map((c: { handle: string }) => c.handle)).toContain('goner');

    const wrong = await s.call('POST', `${V1}/me/delete`, {
      token,
      body: { password: 'not-the-one' },
    });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('invalid_password');
    const ch = s.domain.channels.get('goner');
    expect(ch?.liveState).toBe('live');

    const del = await s.call('POST', `${V1}/me/delete`, { token, body: { password: PASSWORD } });
    expect(del.status).toBe(204);
    expect(ch?.broadcasts.at(-1)).toMatchObject({ state: 'ended' });
    expect(ch?.broadcasts.at(-1)?.endedAt).not.toBeNull();
    expect((await s.call('GET', `${V1}/channels/goner`)).status).toBe(404);
    const after = await s.call('GET', `${V1}/channels/live`);
    expect(after.body.data.map((c: { handle: string }) => c.handle)).not.toContain('goner');
    expect((await s.call('GET', `${V1}/me`, { token })).status).toBe(401);
    const relogin = await s.call('POST', `${V1}/auth/login`, {
      body: { email: 'goner@example.com', password: PASSWORD, session_transport: 'token' },
    });
    expect(relogin.status).toBe(401);
    await s.app.close();
  });

  it('cover upload: magic bytes, size limit, relative URL served from memory', async () => {
    const s = await makeServer();
    const token = await s.login('streamer@example.com', DEMO_PASSWORD);
    const put = (data: Buffer, opts?: Parameters<typeof multipartFile>[1]) =>
      s.call('PUT', `${V1}/me/channel/cover`, { token, ...multipartFile(data, opts) });

    for (const [data, mime] of [
      [PNG, 'image/png'],
      [JPEG, 'image/jpeg'],
      [WEBP, 'image/webp'],
    ] as const) {
      // The declared type is ignored: the magic bytes decide.
      const res = await put(data, { type: 'application/octet-stream' });
      expect(res.status, mime).toBe(200);
      expect(res.body.cover_url).toMatch(/^\/media\/covers\/[0-9a-f-]{36}$/);
      const served = await s.app.inject({ method: 'GET', url: res.body.cover_url as string });
      expect(served.statusCode).toBe(200);
      expect(served.headers['content-type']).toBe(mime);
      expect(served.rawPayload.equals(data)).toBe(true);
    }
    expect(s.domain.covers.size).toBe(1); // the previous cover is replaced

    const gif = await put(Buffer.from('GIF89a-not-allowed'), {
      type: 'image/png',
      filename: 'x.png',
    });
    expect(gif.status).toBe(400);
    expect(gif.body.code).toBe('validation_failed');
    expect(gif.body.errors[0].field).toBe('file');

    const big = await put(Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]));
    expect(big.status).toBe(400);
    expect(big.body.code).toBe('validation_failed');

    const atLimit = await put(Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024 - PNG.length)]));
    expect(atLimit.status).toBe(200);

    const wrongField = await put(PNG, { field: 'image' });
    expect(wrongField.status).toBe(400);
    const notMultipart = await s.call('PUT', `${V1}/me/channel/cover`, { token, body: { a: 1 } });
    expect(notMultipart.status).toBe(400);

    const pub = await s.call('GET', `${V1}/channels/streamer`);
    expect(pub.body.cover_url).toMatch(/^\/media\/covers\//);
    expect((await s.app.inject({ method: 'GET', url: '/media/covers/unknown' })).statusCode).toBe(
      404,
    );
    await s.app.close();
  });
});

describe('A2: viewers and heartbeats (D9)', () => {
  it('counts distinct viewer_ids of the last 35 s on the mock clock', async () => {
    const s = await makeServer();
    await s.newStreamer('watched');
    await s.setState('watched', 'live');
    const count = async () => (await s.call('GET', `${V1}/channels/watched`)).body.viewer_count;
    const beat = (id: string) =>
      s.call('POST', `${V1}/channels/watched/heartbeat`, { body: { viewer_id: id } });

    expect(await count()).toBe(0);
    expect((await beat(VIEWER_A)).status).toBe(204);
    expect((await beat(VIEWER_B)).status).toBe(204);
    expect(await count()).toBe(2);
    await beat(VIEWER_A); // same id again does not add
    expect(await count()).toBe(2);
    const list = await s.call('GET', `${V1}/channels/live`);
    expect(
      list.body.data.find((c: { handle: string }) => c.handle === 'watched').viewer_count,
    ).toBe(2);

    await s.advance(20);
    await beat(VIEWER_A);
    await s.advance(16); // B last seen 36 s ago, A 16 s ago
    expect(await count()).toBe(1);
    await s.advance(19); // A last seen 35 s ago
    expect(await count()).toBe(0);
    await s.app.close();
  });

  it('404 for unknown, preparing and deleted channels; 204 otherwise', async () => {
    const s = await makeServer({ config: { failChannelCreate: true } });
    const beat = (h: string) =>
      s.call('POST', `${V1}/channels/${h}/heartbeat`, { body: { viewer_id: VIEWER_A } });
    expect((await beat('nobody')).status).toBe(404);
    expect((await beat('aurora')).status).toBe(204);
    await s.call('POST', `${V1}/auth/signup`, {
      body: {
        email: 'p@example.com',
        password: PASSWORD,
        handle: 'prepping',
        display_name: 'P',
        locale: 'en',
      },
    });
    await s.call('POST', `${V1}/auth/verify-email`, {
      body: { token: (await s.mail('p@example.com', 'verify')).token },
    });
    expect((await beat('prepping')).status).toBe(404);
    await s.app.close();
  });

  it('seeded live channels have simulated viewers; featured is the highest count', async () => {
    const s = await makeServer();
    const res = await s.call('GET', `${V1}/channels/live`);
    const data = res.body.data as { handle: string; viewer_count: number; playback_url: string }[];
    expect(data).toHaveLength(4);
    expect(data[0]?.handle).toBe('aurora');
    const counts = data.map((c) => c.viewer_count);
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
    for (const c of data) {
      expect(c.viewer_count).toBeGreaterThanOrEqual(5);
      expect(c.viewer_count).toBeLessThanOrEqual(2000);
      // Recorded broadcasts play the DVR playlist; lofi_luna has save_replays off.
      expect(c.playback_url).toBe(
        c.handle === 'lofi_luna'
          ? '/media/hls/live/lofi_luna.m3u8'
          : `/media/hls/dvr/${c.handle}.m3u8`,
      );
    }
    expect(res.body.next_cursor).toBeNull();
    const offline = await s.call('GET', `${V1}/channels/trail_ben`);
    expect(offline.body).toMatchObject({ status: 'offline', viewer_count: 0, playback_url: null });
    // Ties sort by handle: make two channels equal.
    for (const c of s.domain.channels.values())
      if (c.simulatedViewers !== null) c.simulatedViewers = 7;
    const tied = await s.call('GET', `${V1}/channels/live`);
    expect(tied.body.data.map((c: { handle: string }) => c.handle)).toEqual([
      'aurora',
      'chef_mia',
      'lofi_luna',
      'pixel_pete',
    ]);
    await s.app.close();
  });

  it('drift moves simulated viewers within 5..2000; MOCK_HLS_URL overrides the playback URL', async () => {
    const s = await makeServer({ config: { hlsUrl: 'https://cdn.example.com/x.m3u8' } });
    for (let i = 0; i < 50; i++) s.domain.drift();
    for (const c of s.domain.channels.values()) {
      if (c.simulatedViewers === null) continue;
      expect(c.simulatedViewers).toBeGreaterThanOrEqual(5);
      expect(c.simulatedViewers).toBeLessThanOrEqual(2000);
    }
    const ch = await s.call('GET', `${V1}/channels/aurora`);
    expect(ch.body.playback_url).toBe('https://cdn.example.com/x.m3u8');
    await s.app.close();
  });
});
