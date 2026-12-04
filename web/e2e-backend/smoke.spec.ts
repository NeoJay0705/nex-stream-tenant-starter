import { spawn } from 'node:child_process';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { expectLoggedIn, expectPlaying, logIn, PASSWORD } from '../e2e/helpers';
import { BACKEND_ENV, FAKE_ORIGIN, MAILPIT, WEB_ORIGIN } from './env';

// BA7: web smoke run against the real starter backend, the fake SaaS and Mailpit. The steps share
// state (the user, its stream key, the broadcast), so they run in order and stop at the first failure.
test.describe.configure({ mode: 'serial' });

const RUN = Date.now().toString(36);
const HANDLE = `smoke_${RUN}`;
const EMAIL = `smoke-${RUN}@example.com`;
const OPERATOR = `ops-${RUN}@example.com`;
const OPERATOR_PASSWORD = 'Operator-Pass-1234';
const KEY_RE = /^nxsk_[A-Za-z0-9]{40}$/;
const REPO_ROOT = new URL('../../', import.meta.url).pathname;

let streamKey = '';

/** Runs `pnpm …` at the repository root with the backend environment; `stdin` is written to it. */
function pnpm(
  args: string[],
  extraEnv: Record<string, string> = {},
  stdin = '',
): Promise<{ code: number | null; output: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn('pnpm', args, {
      cwd: REPO_ROOT,
      env: { ...process.env, ...BACKEND_ENV, ...extraEnv },
    });
    let output = '';
    child.stdout.on('data', (d: Buffer) => (output += d.toString()));
    child.stderr.on('data', (d: Buffer) => (output += d.toString()));
    child.on('error', reject);
    child.on('close', (code) => resolve({ code, output }));
    child.stdin.end(stdin);
  });
}

/** The verification link in the newest mail to `to` (waits for it). */
async function verifyLink(request: APIRequestContext, to: string): Promise<string> {
  let link = '';
  await expect
    .poll(async () => {
      const res = await request.get(`${MAILPIT}/api/v1/search`, {
        params: { query: `to:${to}` },
      });
      const { messages } = (await res.json()) as { messages: { ID: string }[] | null };
      const id = messages?.[0]?.ID;
      if (!id) return '';
      const mail = (await (await request.get(`${MAILPIT}/api/v1/message/${id}`)).json()) as {
        Text: string;
      };
      link = /https?:\/\/[^\s<>"]*\/verify-email\?token=[^\s<>"]+/.exec(mail.Text)?.[0] ?? '';
      return link;
    })
    .not.toBe('');
  return link;
}

async function signedIn(page: Page, email: string): Promise<void> {
  await logIn(page, email);
  await expectLoggedIn(page);
}

test('BA7 1: sign up → mail in Mailpit → link → verified → dashboard offline with Server URL', async ({
  page,
  request,
}) => {
  await page.goto('/signup');
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Handle').fill(HANDLE);
  await page.getByLabel('Display name').fill('Smoke Test');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByTestId('signup-done')).toBeVisible();

  const link = await verifyLink(request, EMAIL);
  expect(link.startsWith(`${WEB_ORIGIN}/verify-email?token=`)).toBe(true);
  await page.goto(link);
  await expect(page.getByTestId('verify-success')).toBeVisible();

  await signedIn(page, EMAIL);
  await page.goto('/creator');
  // preparing (creation job, then the dashboard's 5 s poll) → offline
  await expect(page.getByTestId('creator-status')).toHaveAttribute('data-status', 'offline', {
    timeout: 30_000,
  });
  await expect(page.getByTestId('server-url-value')).toHaveText(/^rtmps:\/\/.+\/live$/);
  await expect(page.getByTestId('stream-key')).toHaveAttribute('data-shown', 'false');
  await page.getByTestId('stream-key-toggle').click();
  await expect(page.getByTestId('stream-key-value')).toHaveText(KEY_RE);
  streamKey = (await page.getByTestId('stream-key-value').textContent()) ?? '';
});

test('BA7 2: an operator made by create-operator logs in and reaches the console', async ({
  page,
}) => {
  const res = await pnpm(
    ['--filter', 'backend', 'create-operator', '--email', OPERATOR, '--display-name', 'Ops'],
    {},
    `${OPERATOR_PASSWORD}\n`,
  );
  expect(res.code, res.output).toBe(0);

  await logIn(page, OPERATOR, OPERATOR_PASSWORD);
  await expectLoggedIn(page);
  await page.goto('/admin');
  await expect(page.getByTestId('admin-page')).toBeVisible();
  await page.getByTestId('account-menu-button').click();
  await expect(page.getByRole('menuitem', { name: 'Operator console' })).toBeVisible();
});

test('BA7 3: publish → listed on home, plays cross-origin, replays / chat hidden', async ({
  page,
  request,
}) => {
  expect(streamKey, 'the stream key of step 1').toMatch(KEY_RE);
  const published = await request.post(`${FAKE_ORIGIN}/_fake/publish`, {
    data: { stream_key: streamKey },
  });
  expect(published.ok(), 'fake publish').toBe(true);

  // Home lists the channel within 10 s (the poller runs every 2 s, the home polls every 5 s).
  await page.goto('/');
  await expect(page.locator(`[data-testid=channel-card][data-handle=${HANDLE}]`)).toBeVisible({
    timeout: 10_000,
  });

  // The playback URL is the SaaS's (another origin than the app); the video plays.
  const channel = await page.request.get(`/v1/channels/${HANDLE}`);
  const { playback_url } = (await channel.json()) as { playback_url: string };
  expect(new URL(playback_url).origin).toBe('http://localhost:4020');
  await page.goto(`/@${HANDLE}`);
  await expect(page.getByTestId('channel-page')).toBeVisible();
  await expectPlaying(page);
  const video = page.getByTestId('channel-video');
  const t1 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  await page.waitForTimeout(3_000);
  const t2 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  expect(t2).toBeGreaterThan(t1 + 1.5);

  // Replays and chat are hidden against the backend.
  await expect(page.getByTestId('chat-panel')).toHaveCount(0);
  await expect(page.getByTestId('replays-section')).toHaveCount(0);
  await expect(page.getByTestId('rewind-bar')).toHaveCount(0);
  await page.goto(`/@${HANDLE}/replays/x`);
  await expect(page.getByTestId('replay-not-found')).toBeVisible();

  await signedIn(page, EMAIL);
  await page.goto('/creator');
  await expect(page.getByTestId('creator-page')).toBeVisible();
  await expect(page.getByTestId('creator-nav-dashboard')).toBeVisible();
  await expect(page.getByTestId('creator-nav-replays')).toHaveCount(0);
  await page.goto('/creator/settings');
  await expect(page.getByTestId('settings-title')).toBeVisible();
  await expect(page.getByTestId('creator-nav-replays')).toHaveCount(0);
  await expect(page.getByTestId('save-replays-switch')).toHaveCount(0);
  await expect(page.getByTestId('settings-replays')).toHaveCount(0);
  await expect(page.getByTestId('settings-bans')).toHaveCount(0);
});

test('BA7 4: End broadcast → offline, a Recent broadcasts row without a replay link', async ({
  page,
}) => {
  await signedIn(page, EMAIL);
  await page.goto('/creator');
  const status = page.getByTestId('creator-status');
  await expect(status).toHaveAttribute('data-status', 'live');
  await page.getByTestId('end-broadcast').click();
  await page.getByTestId('end-broadcast-confirm').click();
  await expect(status).toHaveAttribute('data-status', 'offline');
  const rows = page.getByTestId('recent-broadcast');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute('data-state', 'ended');
  await expect(page.getByTestId('recent-broadcast-link')).toHaveCount(0);
});

test('BA7 5: seed with the fake control → the four demo channels are live on home', async ({
  page,
}) => {
  const res = await pnpm(['--filter', 'backend', 'seed'], { FAKE_SAAS_CONTROL_URL: FAKE_ORIGIN });
  expect(res.code, res.output).toBe(0);

  await page.goto('/');
  for (const handle of ['aurora', 'pixel_pete', 'chef_mia', 'lofi_luna']) {
    await expect(page.locator(`[data-testid=channel-card][data-handle=${handle}]`)).toBeVisible({
      timeout: 10_000,
    });
  }
});
