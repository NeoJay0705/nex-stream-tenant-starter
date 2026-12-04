import type { Page } from '@playwright/test';
import {
  advanceClock,
  devChannels,
  expect,
  expectPlaying,
  MOCK,
  revealRewindBar,
  test,
} from './helpers';

/** Computed opacity / pointer-events of the overlay: the user-visible effect of `data-visible`. */
const overlayStyle = (page: Page) =>
  page.getByTestId('rewind-bar').evaluate((el) => {
    const s = getComputedStyle(el);
    const row = getComputedStyle(el.querySelector('.rewind-row') as Element);
    return { opacity: Number(s.opacity), rowEvents: row.pointerEvents };
  });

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
    await revealRewindBar(page);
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

    // LIVE returns to the edge (the overlay hid itself meanwhile: hover shows it again).
    await revealRewindBar(page);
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

  test('B5 a rewind channel has one seek UI: no native controls; the bar plays, pauses, mutes', async ({
    page,
  }) => {
    await page.goto('/@aurora');
    await expectPlaying(page);
    const video = page.getByTestId('channel-video');
    const play = page.getByTestId('rewind-play');
    const mute = page.getByTestId('rewind-mute');
    await revealRewindBar(page);
    await expect(page.getByTestId('rewind-bar')).toBeVisible();
    // No native controls (they would add a second timeline), also not through the autoplay fallback.
    await expect(video).not.toHaveAttribute('controls', /.*/);
    expect(await video.evaluate((v: HTMLVideoElement) => v.controls)).toBe(false);
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect(play).toHaveAccessibleName('Pause');

    // Pause stops playback; play resumes it.
    await play.click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await expect(play).toHaveAttribute('aria-pressed', 'false');
    await expect(play).toHaveAccessibleName('Play');
    const t1 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
    await page.waitForTimeout(1_500);
    expect(await video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeCloseTo(t1, 1);
    await revealRewindBar(page);
    await play.click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
    await expect(play).toHaveAttribute('aria-pressed', 'true');
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 20_000 })
      .toBeGreaterThan(t1 + 0.5);

    // Mute toggles video.muted (autoplay may have started muted: toggle both ways).
    await revealRewindBar(page);
    const before = await video.evaluate((v: HTMLVideoElement) => v.muted);
    await expect(mute).toHaveAttribute('aria-pressed', String(before));
    await mute.click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(!before);
    await expect(mute).toHaveAttribute('aria-pressed', String(!before));
    await expect(mute).toHaveAccessibleName(before ? 'Mute' : 'Unmute');
    await mute.click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(before);
  });

  test('B5 the fullscreen button fullscreens the player (video and bar) and exits again', async ({
    page,
  }) => {
    await page.goto('/@aurora');
    await expectPlaying(page);
    const fs = page.getByTestId('rewind-fullscreen');
    await revealRewindBar(page);
    await expect(fs).toHaveAttribute('aria-pressed', 'false');
    await expect(fs).toHaveAccessibleName('Enter full screen');
    await fs.click();
    // Asserted for real: document.fullscreenElement is the player shell holding the video and the bar.
    await expect
      .poll(() =>
        page.evaluate(() => {
          const el = document.fullscreenElement;
          return (
            el !== null &&
            el.contains(document.querySelector('[data-testid="channel-video"]')) &&
            el.contains(document.querySelector('[data-testid="rewind-bar"]'))
          );
        }),
      )
      .toBe(true);
    await expect(fs).toHaveAttribute('aria-pressed', 'true');
    await expect(fs).toHaveAccessibleName('Exit full screen');
    await revealRewindBar(page);
    await fs.click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    await expect(fs).toHaveAttribute('aria-pressed', 'false');
  });

  test('B5 a live channel that is not recorded keeps the native controls', async ({ page }) => {
    await page.goto('/@lofi_luna');
    await expectPlaying(page);
    await expect(page.getByTestId('channel-video')).toHaveAttribute('controls', '');
    await expect(page.getByTestId('rewind-play')).toHaveCount(0);
  });

  test('B5 an offline channel has no rewind bar', async ({ page }) => {
    await page.goto('/@trail_ben');
    await expect(page.getByTestId('channel-page')).toBeVisible();
    await expect(page.getByTestId('rewind-bar')).toHaveCount(0);
  });

  test('B5 the overlay is hidden while playing without pointer activity; the 3 s hover timeout hides it again', async ({
    page,
  }) => {
    await page.goto('/@aurora');
    await expectPlaying(page);
    const bar = page.getByTestId('rewind-bar');
    // No pointer activity: hidden once playing (a moment after the play starts), controls stay in the DOM.
    await expect(bar).toHaveAttribute('data-visible', 'false');
    await expect.poll(() => overlayStyle(page)).toEqual({ opacity: 0, rowEvents: 'none' });
    await expect(page.getByTestId('rewind-play')).toHaveCount(1);
    // The overlay sits on the video (inside the stage), not below it.
    const box = async (id: string) => page.getByTestId(id).boundingBox();
    const stage = await box('stage');
    const barBox = await box('rewind-bar');
    expect(barBox?.y ?? 0).toBeGreaterThanOrEqual(stage?.y ?? 0);
    expect((barBox?.y ?? 0) + (barBox?.height ?? 0)).toBeLessThanOrEqual(
      (stage?.y ?? 0) + (stage?.height ?? 0) + 1,
    );

    // Hover / move over the player shows it.
    await revealRewindBar(page);
    await expect.poll(() => overlayStyle(page)).toEqual({ opacity: 1, rowEvents: 'auto' });
    // Moving keeps it up beyond 3 s ...
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(1_000);
      await revealRewindBar(page);
    }
    await expect(bar).toHaveAttribute('data-visible', 'true');
    // ... and it hides after > 3 s without movement while the pointer stays over the player.
    await page.waitForTimeout(3_300);
    await expect(bar).toHaveAttribute('data-visible', 'false');
    await expect.poll(() => overlayStyle(page)).toEqual({ opacity: 0, rowEvents: 'none' });
    // Leaving the player hides it at once.
    await revealRewindBar(page);
    await page.mouse.move(5, 5);
    await expect(bar).toHaveAttribute('data-visible', 'false', { timeout: 1_000 });
  });

  test('B5 the overlay stays visible while paused and while keyboard focus is in the bar', async ({
    page,
  }) => {
    await page.goto('/@aurora');
    await expectPlaying(page);
    const bar = page.getByTestId('rewind-bar');
    const video = page.getByTestId('channel-video');
    await expect(bar).toHaveAttribute('data-visible', 'false');

    // Keyboard: Tab into the player shows the bar and keeps it there past the timeout.
    await page.keyboard.press('Tab');
    await page.getByTestId('rewind-play').focus();
    await page.keyboard.press('Tab'); // to the mute button: real keyboard focus in the bar
    await expect(page.getByTestId('rewind-mute')).toBeFocused();
    await expect(bar).toHaveAttribute('data-visible', 'true');
    await page.waitForTimeout(3_800);
    await expect(bar).toHaveAttribute('data-visible', 'true');
    // Focus leaves the bar: it hides again.
    await page.getByTestId('rewind-mute').blur();
    await expect(bar).toHaveAttribute('data-visible', 'false');

    // Paused: stays visible (also outside a hover), the play button is reachable.
    await revealRewindBar(page);
    await page.getByTestId('rewind-play').click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
    await page.getByTestId('rewind-play').blur();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(3_800);
    await expect(bar).toHaveAttribute('data-visible', 'true');
    await expect.poll(() => overlayStyle(page)).toEqual({ opacity: 1, rowEvents: 'auto' });
    // Resuming starts the countdown again.
    await page.getByTestId('rewind-play').click();
    await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
    await page.getByTestId('rewind-play').blur();
    await page.mouse.move(5, 5);
    await expect(bar).toHaveAttribute('data-visible', 'false', { timeout: 6_000 });
  });

  test('B5 the overlay stays visible while the slider is dragged', async ({ page }) => {
    await page.goto('/@aurora');
    await expectPlaying(page);
    const bar = page.getByTestId('rewind-bar');
    await revealRewindBar(page);
    const seek = await page.getByTestId('rewind-seek').boundingBox();
    expect(seek).not.toBeNull();
    const y = (seek?.y ?? 0) + (seek?.height ?? 0) / 2;
    await page.mouse.move((seek?.x ?? 0) + (seek?.width ?? 0) * 0.5, y);
    await page.mouse.down();
    await page.waitForTimeout(3_800); // longer than the hide timeout, with the button held
    await expect(bar).toHaveAttribute('data-visible', 'true');
    await page.mouse.up();
    await expect(bar).toHaveAttribute('data-visible', 'true');
  });

  test('B5 fullscreen: the overlay auto-hides and shows on pointer movement too', async ({
    page,
  }) => {
    await page.goto('/@aurora');
    await expectPlaying(page);
    await revealRewindBar(page);
    await page.getByTestId('rewind-fullscreen').click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    const bar = page.getByTestId('rewind-bar');
    await expect(bar).toHaveAttribute('data-visible', 'false', { timeout: 6_000 });
    await page.mouse.move(300, 300);
    await page.mouse.move(340, 320);
    await expect(bar).toHaveAttribute('data-visible', 'true');
    await expect(bar).toHaveAttribute('data-visible', 'false', { timeout: 6_000 });
    await page.keyboard.press('Escape');
  });
});

// Touch: a tap on the video shows the overlay, a tap on a control never toggles it.
test.describe('B5 rewind overlay on touch', () => {
  test.use({
    viewport: { width: 360, height: 780 },
    hasTouch: true,
    isMobile: true,
  });

  test('B5 a tap on the video shows the overlay, it hides after 3 s, a tap on the video hides it', async ({
    page,
  }) => {
    await page.goto('/@aurora');
    await expectPlaying(page);
    const bar = page.getByTestId('rewind-bar');
    const stage = page.getByTestId('stage');
    await expect(bar).toHaveAttribute('data-visible', 'false');
    await expect.poll(() => overlayStyle(page)).toEqual({ opacity: 0, rowEvents: 'none' });

    await stage.tap({ position: { x: 100, y: 40 } });
    await expect(bar).toHaveAttribute('data-visible', 'true');
    await expect.poll(() => overlayStyle(page)).toEqual({ opacity: 1, rowEvents: 'auto' });
    // No pointer movement on touch keeps it up: it hides after > 3 s.
    await page.waitForTimeout(3_300);
    await expect(bar).toHaveAttribute('data-visible', 'false');

    // Show again; a tap on the video area (not a control) while shown hides it at once.
    await stage.tap({ position: { x: 100, y: 40 } });
    await expect(bar).toHaveAttribute('data-visible', 'true');
    await stage.tap({ position: { x: 100, y: 40 } });
    await expect(bar).toHaveAttribute('data-visible', 'false', { timeout: 1_000 });

    // A tap on a control does not toggle the overlay (mute toggles, the bar stays up).
    await stage.tap({ position: { x: 100, y: 40 } });
    await expect(bar).toHaveAttribute('data-visible', 'true');
    const mute = page.getByTestId('rewind-mute');
    const before = await mute.getAttribute('aria-pressed');
    await mute.tap();
    await expect(mute).not.toHaveAttribute('aria-pressed', before ?? '');
    await page.waitForTimeout(500);
    await expect(bar).toHaveAttribute('data-visible', 'true');
    // The tap restarted the countdown: it hides ~3 s after the last tap.
    await expect(bar).toHaveAttribute('data-visible', 'false', { timeout: 6_000 });
  });
});
