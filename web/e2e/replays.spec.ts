import type { Page } from '@playwright/test';
import {
  advanceClock,
  apiSession,
  devReplays,
  expect,
  logIn,
  makeReplay,
  MOCK,
  setReplayState,
  setState,
  test,
} from './helpers';

const STREAMER = 'streamer@example.com';

/** The video of the replay page is really playing and its time moves. */
async function expectReplayPlaying(page: Page) {
  const video = page.getByTestId('replay-video');
  await expect(video).toBeVisible();
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.currentTime > 0.3), {
      timeout: 20_000,
    })
    .toBe(true);
  const t1 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  await page.waitForTimeout(2_500);
  const t2 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  expect(t2).toBeGreaterThan(t1 + 1);
  expect(await video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
}

test.describe('B4 public replays', () => {
  test('B4 channel page lists ready replays newest first; a card opens the replay page and it plays', async ({
    page,
    request,
  }) => {
    const heartbeats: string[] = [];
    page.on('request', (r) => {
      if (/\/v1\/channels\/[^/]+\/heartbeat/.test(r.url())) heartbeats.push(r.url());
    });
    const api = (await (await request.get(`${MOCK}/v1/channels/streamer/replays`)).json()) as {
      data: { id: string; started_at: string }[];
      next_cursor: string | null;
    };
    expect(api.data.length).toBeGreaterThanOrEqual(2);

    await page.goto('/@streamer');
    const cards = page.getByTestId('replay-card');
    await expect(cards).toHaveCount(api.data.length);
    // Same order as the API (newest first), each card with title, date and duration.
    expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-id')))).toEqual(
      api.data.map((r) => r.id),
    );
    const first = cards.first();
    await expect(first.getByTestId('replay-title')).not.toBeEmpty();
    await expect(first.getByTestId('replay-date')).not.toBeEmpty();
    await expect(first.getByTestId('replay-duration')).toHaveText(/^\d+:\d\d(:\d\d)?$/);
    await expect(page.getByTestId('replays-load-more')).toHaveCount(0);

    await first.click();
    await expect(page).toHaveURL(new RegExp(`/@streamer/replays/${api.data[0]?.id}$`));
    await expect(page.getByTestId('replay-page')).toBeVisible();
    await expect(page.getByTestId('replay-page-title')).not.toBeEmpty();
    await expect(page.getByTestId('replay-page-duration')).toHaveText(/^\d+:\d\d(:\d\d)?$/);
    await expectReplayPlaying(page);
    // Heartbeats are live-only: none on a replay.
    expect(heartbeats).toEqual([]);

    await page.getByTestId('replay-channel-link').click();
    await expect(page).toHaveURL(/\/@streamer$/);
    await expect(page.getByTestId('channel-page')).toBeVisible();
  });

  test('B4 replay page: unknown replay and a wrong handle are not found', async ({
    page,
    request,
  }) => {
    await page.goto('/@streamer/replays/does-not-exist');
    await expect(page.getByTestId('replay-not-found')).toBeVisible();

    const api = (await (await request.get(`${MOCK}/v1/channels/streamer/replays`)).json()) as {
      data: { id: string }[];
    };
    await page.goto(`/@aurora/replays/${api.data[0]?.id}`);
    await expect(page.getByTestId('replay-not-found')).toBeVisible();
    await page.goto(`/streamer/replays/${api.data[0]?.id}`);
    await expect(page.getByTestId('not-found')).toBeVisible();
  });

  test('B4 a channel without replays shows the empty state', async ({ page }) => {
    // Delete every replay of a seeded offline channel through its own API session.
    const ctx = await apiSession('trail_ben@example.com');
    const mine = (await (await ctx.get('/v1/me/channel/replays')).json()) as {
      data: { id: string }[];
    };
    expect(mine.data.length).toBeGreaterThan(0);
    for (const r of mine.data) {
      expect((await ctx.delete(`/v1/me/channel/replays/${r.id}`)).status()).toBe(204);
    }
    await ctx.dispose();
    await page.goto('/@trail_ben');
    await expect(page.getByTestId('replays-empty')).toBeVisible();
    await expect(page.getByTestId('replay-card')).toHaveCount(0);
  });

  test('B4 more than 20 replays: "load more" appears and loads the rest (channel page)', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const before = (await devReplays(request)).filter((r) => r.handle === 'streamer').length;
    for (let i = 0; i < 21; i++) await makeReplay(request, 'streamer');
    await advanceClock(request, 10); // all of them become ready
    const total = before + 21;

    await page.goto('/@streamer');
    const cards = page.getByTestId('replay-card');
    await expect(cards).toHaveCount(20);
    const more = page.getByTestId('replays-load-more');
    await expect(more).toBeVisible();
    await more.click();
    await expect(cards).toHaveCount(total);
    await expect(more).toHaveCount(0);
    // No duplicates across pages.
    const ids = await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
    expect(new Set(ids).size).toBe(total);
  });
});

test.describe('B4 creator replays', () => {
  test('B4 a processing replay becomes ready; failed shows a badge; delete removes it', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    const id = await makeReplay(request, 'streamer');
    await page.goto('/creator/replays');
    const row = page.locator(`[data-testid="my-replay"][data-id="${id}"]`);
    await expect(row).toHaveAttribute('data-state', 'processing');
    await expect(row.getByTestId('my-replay-state')).toHaveText('Processing');
    // Newest first.
    await expect(page.getByTestId('my-replay').first()).toHaveAttribute('data-id', id);
    // Not on the public channel page yet.
    await expect(row.getByTestId('my-replay-watch')).toHaveCount(0);

    await advanceClock(request, 6);
    await expect(row).toHaveAttribute('data-state', 'ready'); // polled every 5 s
    await expect(row.getByTestId('my-replay-state')).toHaveText('Ready');
    await expect(row.getByTestId('my-replay-watch')).toHaveAttribute(
      'href',
      `/@streamer/replays/${id}`,
    );

    // A second one fails (dev route).
    const failedId = await makeReplay(request, 'streamer');
    await setReplayState(request, failedId, 'failed');
    const failed = page.locator(`[data-testid="my-replay"][data-id="${failedId}"]`);
    await expect(failed).toHaveAttribute('data-state', 'failed');
    await expect(failed.getByTestId('my-replay-state')).toHaveText('Failed');
    await expect(failed.getByTestId('my-replay-watch')).toHaveCount(0);

    // Delete asks first; cancel keeps it, confirm removes it.
    await failed.getByTestId('my-replay-delete').click();
    await expect(page.getByTestId('replay-delete-dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(failed).toBeVisible();
    await failed.getByTestId('my-replay-delete').click();
    await page.getByTestId('replay-delete-confirm').click();
    await expect(failed).toHaveCount(0);
    expect((await devReplays(request)).some((r) => r.id === failedId)).toBe(false);
    await expect(row).toBeVisible();

    // Deleted replays are gone for the public too.
    await page.goto('/@streamer');
    await expect(page.locator(`[data-testid="replay-card"][data-id="${id}"]`)).toBeVisible();
    await page.goto(`/@streamer/replays/${failedId}`);
    await expect(page.getByTestId('replay-not-found')).toBeVisible();
  });

  test('B4 creator navigation links to Replays', async ({ page }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator');
    await page.getByTestId('creator-nav-replays').click();
    await expect(page).toHaveURL(/\/creator\/replays$/);
    await expect(page.getByTestId('creator-replays-page')).toBeVisible();
    await expect(page.getByTestId('my-replay').first()).toBeVisible();
  });

  test('B4 more than 20 replays: "load more" appears and loads the rest (creator Replays)', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const before = (await devReplays(request)).filter((r) => r.handle === 'streamer').length;
    for (let i = 0; i < 21; i++) await makeReplay(request, 'streamer');
    const total = before + 21;
    await logIn(page, STREAMER);
    await page.goto('/creator/replays');
    const rows = page.getByTestId('my-replay');
    await expect(rows).toHaveCount(20);
    const more = page.getByTestId('my-replays-load-more');
    await more.click();
    await expect(rows).toHaveCount(total);
    await expect(more).toHaveCount(0);
  });

  test('B4 dashboard recent-broadcast rows link by replay state', async ({ page, request }) => {
    await logIn(page, STREAMER);
    const id = await makeReplay(request, 'streamer');
    await page.goto('/creator');
    const rows = page.getByTestId('recent-broadcast');
    // Newest first: processing → creator Replays.
    const newest = rows.first();
    await expect(newest).toHaveAttribute('data-replay', 'processing');
    // Features on: the replay state badge shows (N6).
    await expect(newest.getByTestId('recent-broadcast-replay')).toHaveAttribute(
      'data-replay-state',
      'processing',
    );
    await expect(newest.getByTestId('recent-broadcast-link')).toHaveAttribute(
      'href',
      '/creator/replays',
    );

    // ready → the replay page.
    await advanceClock(request, 6);
    await expect(newest).toHaveAttribute('data-replay', 'ready'); // polled every 5 s
    await expect(newest.getByTestId('recent-broadcast-link')).toHaveAttribute(
      'href',
      `/@streamer/replays/${id}`,
    );
    await newest.getByTestId('recent-broadcast-link').click();
    await expect(page).toHaveURL(new RegExp(`/@streamer/replays/${id}$`));
    await expect(page.getByTestId('replay-page')).toBeVisible();

    // failed → creator Replays.
    const failedId = await makeReplay(request, 'streamer');
    await setReplayState(request, failedId, 'failed');
    await page.goto('/creator');
    await expect(rows.first()).toHaveAttribute('data-replay', 'failed');
    await rows.first().getByTestId('recent-broadcast-link').click();
    await expect(page).toHaveURL(/\/creator\/replays$/);
  });

  test('B4 save replays switch: a broadcast with it off has no replay and no link', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator/settings');
    const sw = page.getByTestId('save-replays-switch');
    await expect(sw).toHaveAttribute('aria-checked', 'true'); // default from the server
    await expect(page.getByTestId('settings-replays')).toContainText(
      'Applies to the next broadcast.',
    );
    await sw.click();
    await expect(sw).toHaveAttribute('aria-checked', 'false');
    const mine = await (await page.context().request.get('/v1/me/channel')).json();
    expect((mine as { save_replays: boolean }).save_replays).toBe(false);
    await page.reload();
    await expect(page.getByTestId('save-replays-switch')).toHaveAttribute('aria-checked', 'false');

    const before = (await devReplays(request)).length;
    await setState(request, 'streamer', 'live');
    await advanceClock(request, 4);
    await setState(request, 'streamer', 'offline');
    expect((await devReplays(request)).length).toBe(before);

    await page.goto('/creator');
    const newest = page.getByTestId('recent-broadcast').first();
    await expect(newest).toHaveAttribute('data-state', 'ended');
    await expect(newest).toHaveAttribute('data-replay', 'none');
    await expect(newest.getByTestId('recent-broadcast-link')).toHaveCount(0);

    // Back on: persists.
    await page.goto('/creator/settings');
    await page.getByTestId('save-replays-switch').click();
    await expect(page.getByTestId('save-replays-switch')).toHaveAttribute('aria-checked', 'true');
  });
});
