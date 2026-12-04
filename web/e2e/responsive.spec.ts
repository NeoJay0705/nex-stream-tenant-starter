import type { Page } from '@playwright/test';
import { expect, logIn, test } from './helpers';

/** No horizontal overflow, and the header search box lies inside the 360 px viewport. */
async function expectFits(page: Page) {
  await page.waitForTimeout(500); // entrance animations
  const m = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    view: document.documentElement.clientWidth,
  }));
  expect(m.view).toBe(360);
  expect(m.doc).toBeLessThanOrEqual(m.view);
  expect(m.body).toBeLessThanOrEqual(m.view);
  const box = await page.getByTestId('search-input').boundingBox();
  expect(box).not.toBeNull();
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
  expect(box?.width).toBeGreaterThan(200);
}

// A11: no horizontal scroll at 360 px.
test.describe('A11 360 px width', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  for (const locale of ['en', 'zh-TW']) {
    test.describe(`locale ${locale}`, () => {
      test.use({ locale });

      for (const [name, path, ready] of [
        ['home', '/', 'featured'],
        ['channel page', '/@aurora', 'channel-page'],
        ['login', '/login', 'login-page'],
        ['signup', '/signup', 'signup-page'],
        ['search results', '/search?q=er', 'search-results'],
        ['search hint', '/search?q=a', 'search-hint'],
        ['search empty', '/search?q=zzzz-nothing', 'search-empty'],
      ] as const) {
        test(`A11 ${name} has no horizontal scroll (${locale})`, async ({ page }) => {
          await page.goto(path);
          await expect(page.getByTestId(ready)).toBeVisible();
          await expectFits(page);
        });
      }
    });
  }

  test('A11 settings has no horizontal scroll', async ({ page }) => {
    await logIn(page, 'streamer@example.com');
    await page.goto('/settings');
    await expect(page.getByTestId('settings-page')).toBeVisible();
    await page.waitForTimeout(500);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w).toBeLessThanOrEqual(360);
  });

  test('B9 channel page with rewind bar and replays has no horizontal scroll', async ({ page }) => {
    await page.goto('/@aurora');
    await expect(page.getByTestId('rewind-bar')).toBeVisible();
    await expect(page.getByTestId('replay-card').first()).toBeVisible();
    await expectFits(page);
  });

  for (const locale of ['en', 'zh-TW']) {
    test.describe(`replay page ${locale}`, () => {
      test.use({ locale });
      test(`B9 replay page has no horizontal scroll (${locale})`, async ({ page, request }) => {
        const list = (await (await request.get('/v1/channels/streamer/replays')).json()) as {
          data: { id: string }[];
        };
        await page.goto(`/@streamer/replays/${list.data[0]?.id}`);
        await expect(page.getByTestId('replay-page')).toBeVisible();
        await expectFits(page);
      });
    });
  }

  for (const [name, path, ready] of [
    ['creator replays', '/creator/replays', 'my-replay'],
    ['creator dashboard', '/creator', 'recent-broadcasts'],
    ['channel settings', '/creator/settings', 'settings-replays'],
  ] as const) {
    test(`B9 ${name} has no horizontal scroll`, async ({ page }) => {
      await logIn(page, 'streamer@example.com');
      await page.goto(path);
      await expect(page.getByTestId(ready).first()).toBeVisible();
      await expectFits(page);
    });
  }
});
