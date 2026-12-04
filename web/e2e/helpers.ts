import { crc32, deflateSync } from 'node:zlib';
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

/** Signs in without the form (language independent): the API call sets the session cookie. */
export async function logInByApi(page: Page, email: string, password = PASSWORD): Promise<void> {
  const res = await page.context().request.post('/v1/auth/login', {
    data: { email, password, session_transport: 'cookie' },
  });
  expect(res.ok(), `API login ${email}`).toBe(true);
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

/** A small valid PNG made at runtime (no binary fixtures): a solid color or a gradient. */
export function makePng(width = 16, height = 9, [r, g, b] = [255, 61, 127]): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(data.length, 0);
    head.write(type, 4, 'ascii');
    const tail = Buffer.alloc(4);
    tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), data])), 0);
    return Buffer.concat([head, data, tail]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const rows: number[] = [];
  for (let y = 0; y < height; y++) {
    rows.push(0); // filter: none
    for (let x = 0; x < width; x++) rows.push(r, g, Math.min(255, b + x * 8));
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(Buffer.from(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Operator API session (cookie) → disable or enable a channel. */
export async function setChannelDisabled(handle: string, disabled: boolean): Promise<void> {
  const operator = await apiSession('operator@example.com');
  const res = await operator.post(
    `/v1/admin/channels/${handle}/${disabled ? 'disable' : 'enable'}`,
  );
  expect(res.ok(), `operator ${disabled ? 'disable' : 'enable'} ${handle}`).toBe(true);
  await operator.dispose();
}

/** Advances the mock clock (replay lifecycle, heartbeat window, DVR window). */
export async function advanceClock(request: APIRequestContext, secs: number): Promise<void> {
  const res = await request.post(`${MOCK}/dev/clock`, { data: { advance_secs: secs } });
  expect(res.ok(), `advance clock by ${secs} s`).toBe(true);
}

export async function devReplays(request: APIRequestContext) {
  const res = await request.get(`${MOCK}/dev/replays`);
  return (await res.json()) as { id: string; handle: string; state: string }[];
}

export async function setReplayState(
  request: APIRequestContext,
  id: string,
  state: 'ready' | 'failed',
): Promise<void> {
  const res = await request.post(`${MOCK}/dev/replays/${id}/state`, { data: { state } });
  expect(res.ok(), `replay ${id} → ${state}`).toBe(true);
}

/**
 * Makes one new replay of `handle` (which must record): live, 4 s of mock time, offline. The replay
 * starts `processing`. Returns its id.
 */
export async function makeReplay(request: APIRequestContext, handle: string): Promise<string> {
  const before = new Set((await devReplays(request)).map((r) => r.id));
  await setState(request, handle, 'live');
  await advanceClock(request, 4);
  await setState(request, handle, 'offline');
  const created = (await devReplays(request)).filter(
    (r) => r.handle === handle && !before.has(r.id),
  );
  expect(created, `a new replay of ${handle}`).toHaveLength(1);
  return (created[0] as { id: string }).id;
}

let revealNudge = 0;

/** Moves the mouse over the player (as a user would) so the auto-hiding rewind overlay shows. */
export async function revealRewindBar(page: Page): Promise<void> {
  revealNudge = (revealNudge % 20) + 1;
  await page.getByTestId('stage').hover({ position: { x: 40 + revealNudge * 3, y: 30 } });
  await expect(page.getByTestId('rewind-bar')).toHaveAttribute('data-visible', 'true');
}
