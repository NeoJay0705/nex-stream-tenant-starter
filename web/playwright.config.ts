import { defineConfig } from '@playwright/test';

const WEB = 'http://localhost:5173';
const MOCK = 'http://localhost:4010';

// E2E runs against the real mock server (deterministic: MOCK_DRIFT=0) and the Vite dev server,
// in the installed Google Chrome (H.264 playback for A7; headless Chromium lacks it).
// Tests share the mock's in-memory state, so they run serially and reset it before each test.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 12_000 },
  reporter: [['list']],
  use: {
    baseURL: WEB,
    channel: 'chrome',
    locale: 'en',
    actionTimeout: 15_000,
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'pnpm --filter mock-server start',
      cwd: '..',
      url: `${MOCK}/dev/channels`,
      env: { MOCK_DRIFT: '0', PORT: '4010', WEB_ORIGIN: WEB },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'pnpm dev',
      url: WEB,
      reuseExistingServer: true,
      timeout: 60_000,
    },
  ],
});
