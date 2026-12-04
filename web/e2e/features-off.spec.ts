import type { Page } from '@playwright/test';
import { expect, logInByApi, makeReplay, setReplayState, setState, test } from './helpers';

// K1: with `replays_and_chat: false` the client hides replays, chat and chat moderation.
const OWNER = 'aurora@example.com';
const HANDLE = 'aurora'; // seeded live channel that records

async function stubFeatures(page: Page, body: unknown = { replays_and_chat: false }, delay = 0) {
  await page.route('**/v1/features', async (route) => {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    await route.fulfill({ json: body });
  });
}

/** Requests to the replay and chat endpoints (API, chat WebSocket and chat replay). */
function watchHidden(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (r) => {
    const { pathname } = new URL(r.url());
    // Only API and chat paths: the page URL `/@handle/replays/:id` is not an endpoint.
    if (
      /^\/v1\/.*(\/chat-token$|\/replays(\/|$)|\/chat\/)/.test(pathname) ||
      pathname.startsWith('/chat/')
    )
      seen.push(`${r.method()} ${pathname}`);
  });
  // Vite's own HMR socket is not chat.
  page.on('websocket', (ws) => {
    if (new URL(ws.url()).pathname.startsWith('/chat/')) seen.push(`WS ${ws.url()}`);
  });
  return seen;
}

test.describe('K1 features off', () => {
  test('K1 channel page hides Replays and chat and fetches neither', async ({ page, request }) => {
    const replayId = await makeReplay(request, HANDLE);
    await setReplayState(request, replayId, 'ready');
    await setState(request, HANDLE, 'live'); // live again: chat is shown on a live channel
    await stubFeatures(page);
    const seen = watchHidden(page);
    await page.goto(`/@${HANDLE}`);
    await expect(page.getByTestId('channel-title')).toBeVisible();
    await expect(page.getByTestId('channel-video')).toBeVisible();
    await expect(page.getByTestId('chat-panel')).toHaveCount(0);
    await expect(page.getByTestId('replays-section')).toHaveCount(0);
    await page.waitForTimeout(1_000);
    expect(seen).toEqual([]);
  });

  test('K1 creator screens hide Replays nav, replay links, Save replays and Banned users', async ({
    page,
    request,
  }) => {
    const replayId = await makeReplay(request, HANDLE);
    await setReplayState(request, replayId, 'ready');
    await stubFeatures(page);
    const seen = watchHidden(page);
    await logInByApi(page, OWNER);

    await page.goto('/creator');
    await expect(page.getByTestId('creator-page')).toBeVisible();
    const rows = page.getByTestId('recent-broadcast');
    // K1: no replay state badge either (the row keeps its date, duration and state)
    await expect(rows.first()).toHaveAttribute('data-replay', 'none');
    await expect(page.getByTestId('recent-broadcast-replay')).toHaveCount(0);
    await expect(page.getByTestId('recent-broadcast-link')).toHaveCount(0);
    await expect(page.getByTestId('creator-nav-dashboard')).toBeVisible();
    await expect(page.getByTestId('creator-nav-replays')).toHaveCount(0);

    await page.goto('/creator/settings');
    await expect(page.getByTestId('settings-title')).toBeVisible();
    await expect(page.getByTestId('creator-nav-replays')).toHaveCount(0);
    await expect(page.getByTestId('save-replays-switch')).toHaveCount(0);
    await expect(page.getByTestId('settings-replays')).toHaveCount(0);
    await expect(page.getByTestId('settings-bans')).toHaveCount(0);

    await page.goto('/creator/replays');
    await expect(page.getByTestId('not-found')).toBeVisible();
    await expect(page.getByTestId('creator-replays-page')).toHaveCount(0);
    expect(seen).toEqual([]);
  });

  test('K1 the replay page is Not found (the chat replay with it) and fetches nothing', async ({
    page,
    request,
  }) => {
    const replayId = await makeReplay(request, HANDLE);
    await setReplayState(request, replayId, 'ready');
    await stubFeatures(page);
    const seen = watchHidden(page);
    await page.goto(`/@${HANDLE}/replays/${replayId}`);
    await expect(page.getByTestId('replay-not-found')).toBeVisible();
    await expect(page.getByTestId('replay-page')).toHaveCount(0);
    await expect(page.getByTestId('chat-replay-panel')).toHaveCount(0);
    await page.waitForTimeout(1_000);
    expect(seen).toEqual([]);
  });

  test('K1 a failed features request hides everything too', async ({ page }) => {
    await page.route('**/v1/features', (route) =>
      route.fulfill({ status: 500, json: { type: 'about:blank', title: 'x', status: 500 } }),
    );
    await page.goto(`/@${HANDLE}`);
    await expect(page.getByTestId('channel-title')).toBeVisible();
    await expect(page.getByTestId('chat-panel')).toHaveCount(0);
    await expect(page.getByTestId('replays-section')).toHaveCount(0);
  });

  test('K1 while features load the replay and creator Replays routes show loading, not Not found', async ({
    page,
    request,
  }) => {
    const replayId = await makeReplay(request, HANDLE);
    await setReplayState(request, replayId, 'ready');
    await stubFeatures(page, { replays_and_chat: true }, 1_500);
    await page.goto(`/@${HANDLE}/replays/${replayId}`);
    await expect(page.getByTestId('replay-loading')).toBeVisible();
    await expect(page.getByTestId('not-found')).toHaveCount(0);
    await expect(page.getByTestId('replay-page')).toBeVisible();

    await logInByApi(page, OWNER);
    await page.goto('/creator/replays');
    await expect(page.getByTestId('creator-loading')).toBeVisible();
    await expect(page.getByTestId('not-found')).toHaveCount(0);
    await expect(page.getByTestId('creator-replays-page')).toBeVisible();
    await expect(page.getByTestId('my-replay').first()).toBeVisible();
  });
});
