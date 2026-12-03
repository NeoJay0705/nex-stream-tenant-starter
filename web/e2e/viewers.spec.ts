import { devChannels, expect, expectPlaying, setState, test } from './helpers';

const card = (handle: string) => `[data-testid=channel-card][data-handle=${handle}]`;

test.describe('A6 viewer count and featured', () => {
  test('A6 two browser contexts playing the same channel → count 2 on the page and the card', async ({
    browser,
    request,
  }) => {
    await setState(request, 'streamer', 'live');
    const a = await browser.newContext();
    const b = await browser.newContext();
    const pageA = await a.newPage();
    const pageB = await b.newPage();
    try {
      await pageA.goto('/@streamer');
      await expectPlaying(pageA);
      await pageB.goto('/@streamer');
      await expectPlaying(pageB);

      // Heartbeats are sent at play start; the page polls every 5 s.
      for (const p of [pageA, pageB]) {
        await expect(p.getByTestId('channel-status').getByTestId('viewer-count')).toHaveAttribute(
          'data-count',
          '2',
          { timeout: 12_000 },
        );
      }

      // The home card (a third page of context A; the home preview sends no heartbeat).
      const home = await a.newPage();
      await home.goto('/');
      await expect(home.locator(card('streamer')).getByTestId('viewer-count')).toHaveAttribute(
        'data-count',
        '2',
        { timeout: 12_000 },
      );
      const stored = await pageA.evaluate(() => localStorage.getItem('nex.viewer_id'));
      expect(stored).toMatch(/^[0-9a-f-]{36}$/);
      const other = await pageB.evaluate(() => localStorage.getItem('nex.viewer_id'));
      expect(other).not.toBe(stored);
    } finally {
      await a.close();
      await b.close();
    }
  });

  test('A6 featured is the live channel with the most viewers and hidden when nobody is live', async ({
    page,
    request,
  }) => {
    const live = (await devChannels(request))
      .filter((c) => c.status === 'live')
      .sort((x, y) => y.viewer_count - x.viewer_count || x.handle.localeCompare(y.handle));
    expect(live.length).toBeGreaterThanOrEqual(2);
    const [top, second] = live;

    await page.goto('/');
    await expect(page.getByTestId('featured')).toHaveAttribute('data-handle', top!.handle);
    await expect(page.getByTestId('live-grid').locator('[data-testid=channel-card]')).toHaveCount(
      live.length,
    );

    // The most-watched channel ends: the next one becomes featured.
    await setState(request, top!.handle, 'offline');
    await expect(page.getByTestId('featured')).toHaveAttribute('data-handle', second!.handle, {
      timeout: 10_000,
    });

    // Nobody live: no featured card, the empty state shows.
    for (const c of live.slice(1)) await setState(request, c.handle, 'offline');
    await expect(page.getByTestId('featured')).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByTestId('home-empty')).toContainText('Nobody is live right now');
    await expect(page.getByTestId('channel-card')).toHaveCount(0);

    // It comes back as soon as someone goes live.
    await setState(request, 'streamer', 'live');
    await expect(page.getByTestId('featured')).toHaveAttribute('data-handle', 'streamer', {
      timeout: 10_000,
    });
  });

  test('A6 home preview plays muted and sends no heartbeat', async ({ page, request }) => {
    await page.goto('/');
    const video = page.getByTestId('featured-video');
    await expect(video).toBeVisible();
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.muted && v.currentTime > 0.3), {
        timeout: 20_000,
      })
      .toBe(true);
    const beats: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/heartbeat')) beats.push(r.url());
    });
    await page.waitForTimeout(1500);
    expect(beats).toEqual([]);
    const aurora = (await devChannels(request)).find((c) => c.handle === 'aurora');
    expect(aurora?.viewer_count).toBe(1840); // seeded simulated viewers only
  });

  test('A6 heartbeat at play start and every 15 s', async ({ page }) => {
    const beats: { at: number; body: unknown }[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/v1/channels/aurora/heartbeat')) {
        beats.push({ at: Date.now(), body: r.postDataJSON() });
      }
    });
    await page.goto('/@aurora');
    await expectPlaying(page);
    await expect.poll(() => beats.length, { timeout: 5_000 }).toBeGreaterThanOrEqual(1);
    await expect.poll(() => beats.length, { timeout: 25_000 }).toBeGreaterThanOrEqual(2);
    const gap = beats[1]!.at - beats[0]!.at;
    expect(gap).toBeGreaterThan(13_000);
    expect(gap).toBeLessThan(17_000);
    expect((beats[0]!.body as { viewer_id: string }).viewer_id).toMatch(/^[0-9a-f-]{36}$/);
  });
});
