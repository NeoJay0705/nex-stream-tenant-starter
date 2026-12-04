import { defineConfig } from '@playwright/test';
import { BACKEND_ENV, BACKEND_ORIGIN, FAKE_ORIGIN, WEB_ORIGIN, WEB_PORT } from './e2e-backend/env';

// Backend smoke run (BA7): the real starter backend (4030) on a fresh Postgres + Mailpit, the fake
// SaaS S1 API (4020) and its own Vite dev server (5174), in the installed Google Chrome.
// Start it with `pnpm test:e2e:backend`, which recreates the compose services first (fresh state).
// The mock E2E (playwright.config.ts) keeps 4010 and 5173.
export default defineConfig({
  testDir: 'e2e-backend',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 12_000 },
  reporter: [['list']],
  use: {
    baseURL: WEB_ORIGIN,
    channel: 'chrome',
    locale: 'en',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'pnpm --filter fake-saas start',
      cwd: '..',
      // Any /v1 route answers 401 without the key: the server is up.
      url: `${FAKE_ORIGIN}/v1/broadcasts`,
      env: { PORT: '4020' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'pnpm --filter backend start',
      cwd: '..',
      url: `${BACKEND_ORIGIN}/v1/features`,
      env: BACKEND_ENV,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `pnpm exec vite --port ${WEB_PORT}`,
      url: WEB_ORIGIN,
      env: { API_ORIGIN: 'http://localhost:4030' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
