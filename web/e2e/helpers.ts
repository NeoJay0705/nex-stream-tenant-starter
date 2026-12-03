import {
  test as base,
  expect,
  request as pwRequest,
  type APIRequestContext,
  type Page,
} from '@playwright/test';

export const MOCK = 'http://localhost:4010';
export const PASSWORD = 'Demo-Pass-1234';

interface Mail {
  to: string;
  kind: 'verify' | 'reset';
  link: string;
  token: string;
  sent_at: string;
}

/** Every test starts from the seed: POST /dev/reset. */
export const test = base.extend<{ resetMock: void }>({
  resetMock: [
    async ({ request }, use) => {
      const res = await request.post(`${MOCK}/dev/reset`);
      expect(res.ok()).toBe(true);
      await use();
    },
    { auto: true },
  ],
});
export { expect };

export async function mailbox(request: APIRequestContext): Promise<Mail[]> {
  const res = await request.get(`${MOCK}/dev/mailbox`);
  return (await res.json()) as Mail[];
}

/** Newest mail of `kind` sent to `to` (waits for it). Returns the path + query of its link. */
export async function mailLink(
  request: APIRequestContext,
  to: string,
  kind: Mail['kind'],
): Promise<string> {
  let found: Mail | undefined;
  await expect
    .poll(async () => {
      found = (await mailbox(request)).filter((m) => m.to === to && m.kind === kind).at(-1);
      return found !== undefined;
    })
    .toBe(true);
  const url = new URL((found as Mail).link);
  return url.pathname + url.search;
}

export async function setState(
  request: APIRequestContext,
  handle: string,
  state: 'live' | 'reconnecting' | 'offline',
): Promise<void> {
  const res = await request.post(`${MOCK}/dev/channels/${handle}/state`, { data: { state } });
  expect(res.ok(), `set ${handle} → ${state}`).toBe(true);
}

export async function devChannels(request: APIRequestContext) {
  const res = await request.get(`${MOCK}/dev/channels`);
  return (await res.json()) as { handle: string; status: string; viewer_count: number }[];
}

/** An API session (cookie jar) for `email`, used to call the API without the UI. */
export async function apiSession(email: string, password = PASSWORD): Promise<APIRequestContext> {
  const ctx = await pwRequest.newContext({ baseURL: MOCK });
  const res = await ctx.post('/v1/auth/login', {
    data: { email, password, session_transport: 'cookie' },
  });
  expect(res.ok(), `API login ${email}`).toBe(true);
  return ctx;
}

export async function logIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  // Settled: either signed in (menu) or refused (error alert).
  await expect(page.getByTestId('account-menu-button').or(page.getByRole('alert'))).toBeVisible();
}

export async function expectLoggedIn(page: Page): Promise<void> {
  await expect(page.getByTestId('account-menu-button')).toBeVisible();
}

export async function logOut(page: Page): Promise<void> {
  await page.getByTestId('account-menu-button').click();
  await page.getByTestId('logout').click();
  await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
}

/** The channel page's video is really playing (not paused, time moving). */
export async function expectPlaying(page: Page): Promise<void> {
  const video = page.getByTestId('channel-video');
  await expect(video).toBeVisible();
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0.3), {
      timeout: 20_000,
    })
    .toBe(true);
}
