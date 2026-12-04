import { advanceClock, devChannels, expect, expectPlaying, MOCK, test } from './helpers';

// aurora records (rewind true, DVR window of up to 30 min); lofi_luna plays without rewind (mock README).
test.describe('B5 rewind', () => {
  test('B5 seek to the bar start, the window slides, playback continues behind live; LIVE returns; the viewer still counts', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    // The seeded broadcast of aurora started 10–180 min ago. Move the clock so that the broadcast is
    // older than 30 min for certain: the window is then full length and slides with real time.
    await advanceClock(request, 3600);
    const baseline = (await devChannels(request)).find((c) => c.handle === 'aurora')
      ?.viewer_count as number;

    const heartbeats: number[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/channels/aurora/heartbeat')) heartbeats.push(Date.now());
    });
    await page.goto('/@aurora');
    await expectPlaying(page);
    const video = page.getByTestId('channel-video');
    const bar = page.getByTestId('rewind-bar');
    const seek = page.getByTestId('rewind-seek');
    const behindLabel = page.getByTestId('rewind-behind');
    await expect(bar).toBeVisible();
    await expect(seek).toBeEnabled();
    // At the live edge: no "behind" label.
    await expect(bar).toHaveAttribute('data-behind', /^[0-4]$/);
    await expect(behindLabel).toHaveText('');

    // The seekable window is the DVR window (about 30 min), not [0, duration].
    const win = await video.evaluate((v: HTMLVideoElement) => ({
      start: v.seekable.start(0),
      end: v.seekable.end(v.seekable.length - 1),
      duration: v.duration,
    }));
    expect(win.duration).toBe(Infinity);
    expect(win.end - win.start).toBeGreaterThan(1500);

    // Seek to the bar start (keyboard Home on the slider).
    const heartbeatsBefore = heartbeats.length;
    await seek.focus();
    await seek.press('Home');
    await expect(bar).toHaveAttribute('data-behind', /^(1[5-9]\d\d)$/);
    await expect(behindLabel).toHaveText(/^\u221229:\d\d$|^\u221230:\d\d$/);
    // Playback resumes behind live.
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => !v.paused && v.readyState >= 3), {
        timeout: 20_000,
      })
      .toBe(true);
    const t1 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
    const end1 = await video.evaluate((v: HTMLVideoElement) =>
      v.seekable.end(v.seekable.length - 1),
    );

    // Wait for the window to slide (>= 6 s of real time).
    await page.waitForTimeout(7_000);
    const t2 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
    const end2 = await video.evaluate((v: HTMLVideoElement) =>
      v.seekable.end(v.seekable.length - 1),
    );
    expect(end2 - end1).toBeGreaterThan(5); // the window really slid
    expect(t2 - t1).toBeGreaterThan(4); // playing, not stalled
    expect(end2 - t2).toBeGreaterThan(1500); // no jump back to the live edge
    expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
    expect(Number(await bar.getAttribute('data-behind'))).toBeGreaterThan(1500);
    await expect(behindLabel).toHaveText(/^\u2212(29|30):\d\d$/);

    // Heartbeats continue while rewound; the viewer is still counted.
    await expect
      .poll(() => heartbeats.length, { timeout: 20_000 })
      .toBeGreaterThan(heartbeatsBefore + 0);
    await expect
      .poll(
        async () => (await devChannels(request)).find((c) => c.handle === 'aurora')?.viewer_count,
      )
      .toBe(baseline + 1);
    await expect(page.getByTestId('channel-status').getByTestId('viewer-count')).toHaveAttribute(
      'data-count',
      String(baseline + 1),
    );

    // LIVE returns to the edge.
    await page.getByTestId('rewind-live').click();
    await expect(bar).toHaveAttribute('data-behind', /^[0-4]$/);
    await expect(behindLabel).toHaveText('');
    await expect(page.getByTestId('rewind-live')).toHaveAttribute('aria-pressed', 'true');
    const live = await video.evaluate((v: HTMLVideoElement) => ({
      gap: v.seekable.end(v.seekable.length - 1) - v.currentTime,
      paused: v.paused,
    }));
    expect(live.gap).toBeLessThan(15);
    expect(live.paused).toBe(false);
  });

  test('B5 a live channel that is not recorded has no rewind bar', async ({ page, request }) => {
    const api = (await (await request.get(`${MOCK}/v1/channels/lofi_luna`)).json()) as {
      status: string;
      rewind: boolean;
    };
    expect(api.status).toBe('live');
    expect(api.rewind).toBe(false);
    await page.goto('/@lofi_luna');
    await expectPlaying(page);
    await expect(page.getByTestId('rewind-bar')).toHaveCount(0);
  });

  test('B5 an offline channel has no rewind bar', async ({ page }) => {
    await page.goto('/@trail_ben');
    await expect(page.getByTestId('channel-page')).toBeVisible();
    await expect(page.getByTestId('rewind-bar')).toHaveCount(0);
  });
});
