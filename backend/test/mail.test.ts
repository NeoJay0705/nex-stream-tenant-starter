import { Writable } from 'node:stream';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loggerOptions } from '../src/logging.js';
import { createTestDb, makeServer, PASSWORD, type TestDb } from './helpers.js';

let testDb: TestDb;
beforeAll(async () => {
  testDb = await createTestDb();
});
afterAll(async () => {
  await testDb.drop();
});

describe('verification and reset mails (BD12)', () => {
  it('English account: English subject; the link verifies the account', async () => {
    const s = await makeServer(testDb);
    await s.signup('mail_en', { locale: 'en' });
    const [mail] = s.mailer.to('mail_en@example.com');
    expect(mail?.subject).toBe('Verify your email address');
    expect(mail?.text).toContain('Hi mail_en,');
    const link = /(http:\/\/\S+)/.exec(mail?.text ?? '')?.[1] ?? '';
    const url = new URL(link);
    expect(`${url.origin}${url.pathname}`).toBe('http://localhost:5173/verify-email');
    // The page of the web app posts the token of the link.
    const res = await s.call('POST', '/v1/auth/verify-email', {
      body: { token: url.searchParams.get('token') },
    });
    expect(res.status).toBe(204);
    const me = await s.call('GET', '/v1/me', { token: await s.login('mail_en@example.com') });
    expect(me.body.email_verified).toBe(true);
    await s.app.close();
  });

  it('zh-TW account: Traditional Chinese subject and text; other locales get English', async () => {
    const s = await makeServer(testDb);
    await s.signup('mail_tw', { locale: 'zh-TW' });
    await s.signup('mail_fr', { locale: 'fr' });
    const tw = s.mailer.to('mail_tw@example.com')[0];
    expect(tw?.subject).toBe('請驗證你的電子郵件地址');
    expect(tw?.text).toContain('驗證');
    expect(s.mailer.to('mail_fr@example.com')[0]?.subject).toBe('Verify your email address');

    await s.call('POST', '/v1/auth/password-reset/request', {
      body: { email: 'mail_tw@example.com' },
    });
    await s.call('POST', '/v1/auth/password-reset/request', {
      body: { email: 'mail_fr@example.com' },
    });
    const reset = s.mailer.to('mail_tw@example.com')[1];
    expect(reset?.subject).toBe('重設你的密碼');
    expect(s.mailer.to('mail_fr@example.com')[1]?.subject).toBe('Reset your password');

    // The locale of the account at send time counts (PATCH /me).
    const token = await s.login('mail_fr@example.com');
    await s.call('PATCH', '/v1/me', { token, body: { locale: 'zh-TW' } });
    await s.call('POST', '/v1/auth/resend-verification', { token });
    expect(s.mailer.to('mail_fr@example.com').at(-1)?.subject).toBe('請驗證你的電子郵件地址');
    await s.app.close();
  });

  it('reset link works and uses WEB_ORIGIN', async () => {
    const s = await makeServer(testDb, { webOrigin: 'https://web.example.com' });
    await s.signup('mail_reset');
    await s.call('POST', '/v1/auth/password-reset/request', {
      body: { email: 'mail_reset@example.com' },
    });
    const mail = s.mailer.to('mail_reset@example.com').at(-1);
    const link = new URL(/(https:\/\/\S+)/.exec(mail?.text ?? '')?.[1] ?? '');
    expect(`${link.origin}${link.pathname}`).toBe('https://web.example.com/reset-password');
    const done = await s.call('POST', '/v1/auth/password-reset/confirm', {
      body: { token: link.searchParams.get('token'), password: 'Brand-new-pw1' },
    });
    expect(done.status).toBe(204);
    await s.login('mail_reset@example.com', 'Brand-new-pw1');
    await s.app.close();
  });

  it('a send failure is logged, not returned; the user can resend', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        lines.push(chunk.toString());
        cb();
      },
    });
    const s = await makeServer(testDb, {}, { logger: { level: 'error', stream } });
    s.mailer.failNext();
    const res = await s.call('POST', '/v1/auth/signup', {
      body: {
        email: 'mail_fail@example.com',
        password: PASSWORD,
        handle: 'mail_fail',
        display_name: 'F',
        locale: 'en',
      },
    });
    expect(res.status).toBe(201);
    expect(s.mailer.to('mail_fail@example.com')).toHaveLength(0);
    expect(lines.join('')).toContain('sending the email failed');
    const token = await s.login('mail_fail@example.com');
    expect((await s.call('POST', '/v1/auth/resend-verification', { token })).status).toBe(204);
    expect(s.mailer.to('mail_fail@example.com')).toHaveLength(1);

    // Reset request: a failure is logged too and the answer stays 202.
    s.mailer.failNext();
    const reset = await s.call('POST', '/v1/auth/password-reset/request', {
      body: { email: 'mail_fail@example.com' },
    });
    expect(reset.status).toBe(202);
    await s.app.close();
  });
});

describe('logging', () => {
  it('redacts credentials, cookies, passwords, tokens and stream keys', async () => {
    const lines: string[] = [];
    const stream = new Writable({
      write(chunk: Buffer, _enc, cb) {
        lines.push(chunk.toString());
        cb();
      },
    });
    const s = await makeServer(testDb, {}, { logger: { ...loggerOptions('info'), stream } });
    s.app.log.info({
      req: { headers: { authorization: 'Bearer secret-bearer', cookie: 'sid=secret-cookie' } },
      res: { headers: { 'set-cookie': 'sid=secret-set-cookie' } },
      body: { password: 'secret-password', token: 'secret-token', stream_key: 'secret-key' },
      saas: { apiKey: 'secret-api-key' },
    });
    const out = lines.join('');
    for (const secret of [
      'secret-bearer',
      'secret-cookie',
      'secret-set-cookie',
      'secret-password',
      'secret-token',
      'secret-key',
      'secret-api-key',
    ]) {
      expect(out).not.toContain(secret);
    }
    expect(out).toContain('[redacted]');
    await s.app.close();
  });
});
