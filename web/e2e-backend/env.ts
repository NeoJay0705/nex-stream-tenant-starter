// Addresses and environment of the backend smoke run (BA7). Every value is fake (backend/.env.example);
// the environment is passed explicitly, so no `backend/.env` file is needed.
export const WEB_PORT = 5174;
export const WEB_ORIGIN = `http://localhost:${WEB_PORT}`;
export const FAKE_ORIGIN = 'http://127.0.0.1:4020';
export const BACKEND_ORIGIN = 'http://127.0.0.1:4030';
export const MAILPIT = 'http://127.0.0.1:8025';

/** The values of `backend/.env.example`, with `WEB_ORIGIN` of the smoke run's Vite server. */
export const BACKEND_ENV: Record<string, string> = {
  PORT: '4030',
  HOST: '127.0.0.1',
  DATABASE_URL: 'postgres://starter:starter-dev-password@127.0.0.1:54329/starter',
  SMTP_URL: 'smtp://127.0.0.1:1025',
  MAIL_FROM: 'Starter <no-reply@example.com>',
  WEB_ORIGIN,
  COOKIE_SECURE: '0',
  LOG_LEVEL: 'info',
  CONTRACT_CHECK_RESPONSES: '0',
  RATE_LIMIT_AUTH_PER_MINUTE: '20',
  RATE_LIMIT_LIVE_PER_MINUTE: '600',
  SCRYPT_N: '131072',
  SAAS_BASE_URL: FAKE_ORIGIN,
  SAAS_API_KEY: 'nxs_fake_not-a-real-key-for-local-development-only',
  SAAS_RECONNECT_WINDOW_SECS: '60',
  POLL_INTERVAL_MS: '2000',
  SAAS_POLL_PAGE_SIZE: '100',
};
