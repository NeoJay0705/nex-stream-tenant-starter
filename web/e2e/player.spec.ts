import { expect, expectPlaying, test } from './helpers';

test('A7 channel page: video currentTime advances', async ({ page }) => {
  await page.goto('/@aurora');
  await expectPlaying(page);
  const video = page.getByTestId('channel-video');
  const t1 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  await page.waitForTimeout(3_000);
  const t2 = await video.evaluate((v: HTMLVideoElement) => v.currentTime);
  expect(t2).toBeGreaterThan(t1 + 1.5);
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(false);
  expect(await video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
});
