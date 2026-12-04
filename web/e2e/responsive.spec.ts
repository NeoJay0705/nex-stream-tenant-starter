import type { Page } from '@playwright/test';
import { apiSession, expect, logIn, logInByApi, revealRewindBar, test } from './helpers';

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
    await expect(page.getByTestId('rewind-bar')).toBeAttached();
    await revealRewindBar(page);
    // The overlay lies on the video: play, mute, LIVE, the label and fullscreen on one row, the
    // slider on its own line; everything inside the video width.
    const box = async (id: string) => page.getByTestId(id).boundingBox();
    const stage = await box('stage');
    const seek = await box('rewind-seek');
    const bar = await box('rewind-bar');
    expect(seek?.width ?? 0).toBeGreaterThan(200);
    for (const id of [
      'rewind-seek',
      'rewind-play',
      'rewind-mute',
      'rewind-live',
      'rewind-behind',
      'rewind-fullscreen',
    ]) {
      const b = await box(id);
      expect(b?.x ?? -1, id).toBeGreaterThanOrEqual(stage?.x ?? 0);
      expect((b?.x ?? 0) + (b?.width ?? 0), id).toBeLessThanOrEqual(
        (stage?.x ?? 0) + (stage?.width ?? 0),
      );
      expect(b?.y ?? -1, id).toBeGreaterThanOrEqual(stage?.y ?? 0);
      expect((b?.y ?? 0) + (b?.height ?? 0), id).toBeLessThanOrEqual(
        (stage?.y ?? 0) + (stage?.height ?? 0),
      );
    }
    expect((bar?.x ?? 0) + (bar?.width ?? 0)).toBeLessThanOrEqual(
      (stage?.x ?? 0) + (stage?.width ?? 0),
    );
    await expect(page.getByTestId('replay-card').first()).toBeVisible();
    await expect(page.getByTestId('chat-panel')).toHaveAttribute('data-status', 'open');
    await expectFits(page);
  });

  for (const locale of ['en', 'zh-TW']) {
    test.describe(`channel chat ${locale}`, () => {
      test.use({ locale });
      test(`B9 channel page with chat, long messages and the owner menu has no horizontal scroll (${locale})`, async ({
        page,
        browser,
      }) => {
        // Another user posts an unbreakable 200-character message and a long sentence.
        const other = await browser.newContext({ locale });
        try {
          const poster = await other.newPage();
          await logInByApi(poster, 'streamer@example.com');
          await poster.goto('/@aurora');
          await expect(poster.getByTestId('chat-panel')).toHaveAttribute('data-status', 'open');
          await poster.getByTestId('chat-input').fill('W'.repeat(200));
          await poster.getByTestId('chat-input').press('Enter');
          await poster.waitForTimeout(1100);
          await poster.getByTestId('chat-input').fill('long words '.repeat(18).trim());
          await poster.getByTestId('chat-input').press('Enter');

          // The owner (menu button on each message) at 360 px.
          await logInByApi(page, 'aurora@example.com');
          await page.goto('/@aurora');
          await expect(page.getByTestId('chat-message')).toHaveCount(2);
          await page.getByTestId('chat-message-menu').first().click();
          await expect(page.getByTestId('chat-message-menu-items')).toBeVisible();
          await expectFits(page);
          const chat = await page.getByTestId('chat-panel').boundingBox();
          expect(chat?.x).toBeGreaterThanOrEqual(0);
          expect((chat?.x ?? 0) + (chat?.width ?? 0)).toBeLessThanOrEqual(360);
          // Guest view of the same chat (prompt instead of the composer).
          const guest = await browser.newContext({ locale, viewport: { width: 360, height: 780 } });
          try {
            const g = await guest.newPage();
            await g.goto('/@aurora');
            await expect(g.getByTestId('chat-login-prompt')).toBeVisible();
            await expectFits(g);
          } finally {
            await guest.close();
          }
        } finally {
          await other.close();
        }
      });
    });
  }

  for (const locale of ['en', 'zh-TW']) {
    test.describe(`replay page ${locale}`, () => {
      test.use({ locale });
      test(`B9 replay page has no horizontal scroll (${locale})`, async ({ page, request }) => {
        const list = (await (await request.get('/v1/channels/streamer/replays')).json()) as {
          data: { id: string }[];
        };
        await page.goto(`/@streamer/replays/${list.data[0]?.id}`);
        await expect(page.getByTestId('replay-page')).toBeVisible();
        await expect(page.getByTestId('chat-replay-panel')).toBeVisible();
        // Play to the end of the chat: the panel is full of messages.
        await page.getByTestId('replay-video').evaluate((v: HTMLVideoElement) => {
          v.pause();
          v.currentTime = 24 * 3600;
        });
        await expect(
          page.getByTestId('chat-replay-list').getByTestId('chat-message').first(),
        ).toBeVisible();
        await expectFits(page);
      });
    });
  }

  test('B9 channel settings with banned users has no horizontal scroll', async ({ page }) => {
    const owner = await apiSession('streamer@example.com');
    for (const email of ['aurora@example.com', 'pixel_pete@example.com']) {
      const user = await apiSession(email);
      const me = (await (await user.get('/v1/me')).json()) as { id: string };
      expect((await owner.put(`/v1/me/channel/chat/bans/${me.id}`)).status()).toBe(204);
      await user.dispose();
    }
    await owner.dispose();
    await logIn(page, 'streamer@example.com');
    await page.goto('/creator/settings');
    await expect(page.getByTestId('ban-row')).toHaveCount(2);
    await expectFits(page);
  });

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
