import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config.js';

const base = { DATABASE_URL: 'postgres://u:p@127.0.0.1:5432/starter' };

describe('configuration', () => {
  it('has the documented defaults', () => {
    const c = loadConfig(base);
    expect(c).toMatchObject({
      port: 4030,
      host: '127.0.0.1',
      webOrigin: 'http://localhost:5173',
      cookieSecure: false,
      contractCheckResponses: false,
      rateLimitAuthPerMinute: 20,
      rateLimitLivePerMinute: 600,
      scryptN: 2 ** 17,
      saasBaseUrl: null,
      saasApiKey: null,
      logLevel: 'info',
    });
  });

  it('reads every value from the environment', () => {
    const c = loadConfig({
      ...base,
      PORT: '5000',
      HOST: '0.0.0.0',
      SMTP_URL: 'smtp://mail.invalid:25',
      MAIL_FROM: 'A <a@example.com>',
      WEB_ORIGIN: 'https://web.example.com/',
      COOKIE_SECURE: '1',
      LOG_LEVEL: 'debug',
      CONTRACT_CHECK_RESPONSES: '1',
      RATE_LIMIT_AUTH_PER_MINUTE: '7',
      RATE_LIMIT_LIVE_PER_MINUTE: '9',
      SCRYPT_N: '16384',
      SAAS_BASE_URL: 'http://127.0.0.1:4020/',
      SAAS_API_KEY: 'fake-key',
    });
    expect(c).toMatchObject({
      port: 5000,
      host: '0.0.0.0',
      smtpUrl: 'smtp://mail.invalid:25',
      webOrigin: 'https://web.example.com',
      cookieSecure: true,
      logLevel: 'debug',
      contractCheckResponses: true,
      rateLimitAuthPerMinute: 7,
      rateLimitLivePerMinute: 9,
      scryptN: 16384,
      saasBaseUrl: 'http://127.0.0.1:4020',
      saasApiKey: 'fake-key',
    });
  });

  it('fails fast and lists every problem', () => {
    expect(() => loadConfig({})).toThrow(/DATABASE_URL is required/);
    try {
      loadConfig({
        DATABASE_URL: 'mysql://x',
        PORT: 'abc',
        SMTP_URL: 'http://x',
        COOKIE_SECURE: 'yes',
        LOG_LEVEL: 'loud',
        RATE_LIMIT_AUTH_PER_MINUTE: '0',
        SCRYPT_N: '3000',
        SAAS_BASE_URL: 'not a url',
      });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(ConfigError);
      const problems = (err as ConfigError).problems.join('\n');
      for (const name of [
        'DATABASE_URL',
        'PORT',
        'SMTP_URL',
        'COOKIE_SECURE',
        'LOG_LEVEL',
        'RATE_LIMIT_AUTH_PER_MINUTE',
        'SCRYPT_N',
        'SAAS_BASE_URL',
      ]) {
        expect(problems, name).toContain(name);
      }
    }
  });
});
