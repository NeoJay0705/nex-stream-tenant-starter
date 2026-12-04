import type { Browser, Page } from '@playwright/test';
import { expect, logIn, logInByApi, setState, test } from './helpers';

const STREAMER = 'streamer@example.com';

async function operatorPage(browser: Browser, locale = 'en'): Promise<Page> {
  const context = await browser.newContext({ locale });
  const page = await context.newPage();
  await logInByApi(page, 'operator@example.com');
  await page.goto('/admin');
  await expect(page.getByTestId('admin-page')).toBeVisible();
  return page;
}

async function search(page: Page, q: string): Promise<void> {
  await page.getByTestId('admin-q').fill(q);
  await page.getByTestId('admin-search-button').click();
}

async function act(page: Page, button: string): Promise<void> {
  await page.getByTestId(button).click();
  await expect(page.getByTestId('admin-dialog')).toBeVisible();
  await page.getByTestId('admin-confirm').click();
  await expect(page.getByTestId('admin-dialog')).toHaveCount(0);
}

const card = (page: Page) => page.getByTestId('admin-user');

/** A signed-in browser of the streamer, on `path`. */
async function streamerPage(browser: Browser, path: string): Promise<Page> {
  const context = await browser.newContext({ locale: 'en' });
  const page = await context.newPage();
  await logInByApi(page, STREAMER);
  await page.goto(path);
  return page;
}

test.describe('A8 operator console (C9, C11, P8)', () => {
  test('A8 finds a user by handle and by email; shows the account state', async ({ browser }) => {
    const op = await operatorPage(browser);
    await expect(op.getByTestId('admin-idle')).toBeVisible();

    await search(op, 'streamer');
    await expect(card(op)).toHaveCount(1);
    await expect(op.getByTestId('admin-email')).toHaveText('streamer@example.com');
    await expect(op.getByTestId('admin-handle')).toHaveText('streamer');
    await expect(op.getByTestId('admin-role')).toHaveText('User');
    await expect(op.getByTestId('admin-verified')).toHaveText('Yes');
    await expect(op.getByTestId('admin-suspended')).toHaveText('No');
    await expect(op.getByTestId('admin-channel-state')).toHaveText('Enabled');
    await expect(op.getByTestId('admin-view-channel')).toHaveAttribute('href', '/@streamer');

    // By email, and a leading @ on a handle is accepted.
    await search(op, 'unverified@example.com');
    await expect(op.getByTestId('admin-handle')).toHaveText('newbie');
    await expect(op.getByTestId('admin-verified')).toHaveText('No');
    await search(op, '@Streamer');
    await expect(op.getByTestId('admin-email')).toHaveText('streamer@example.com');

    // Operator account: no handle, no channel; own account cannot be suspended here.
    await search(op, 'operator@example.com');
    await expect(op.getByTestId('admin-role')).toHaveText('Operator');
    await expect(op.getByTestId('admin-channel-state')).toHaveText('No channel');
    await expect(op.getByTestId('admin-view-channel')).toHaveCount(0);
    await expect(op.getByTestId('admin-suspend')).toHaveCount(0);

    // Not found (exact match only).
    await search(op, 'stream');
    await expect(op.getByTestId('admin-empty')).toContainText('No account matches "stream"');
    await expect(card(op)).toHaveCount(0);
    await op.context().close();
  });

  test('A8 dialog explains the effects and can be cancelled', async ({ browser }) => {
    const op = await operatorPage(browser);
    await search(op, 'streamer');
    await op.getByTestId('admin-disable-channel').click();
    await expect(op.getByTestId('admin-effects')).toContainText('A live broadcast ends');
    await expect(op.getByTestId('admin-effects')).toContainText("can't publish");
    await op.getByRole('button', { name: 'Cancel' }).click();
    await expect(op.getByTestId('admin-dialog')).toHaveCount(0);
    await expect(op.getByTestId('admin-channel-state')).toHaveText('Enabled');

    await op.getByTestId('admin-suspend').click();
    const effects = op.getByTestId('admin-effects');
    await expect(effects).toContainText('sessions end');
    await expect(effects).toContainText('Logging in is refused');
    await expect(effects).toContainText('live broadcast ends');
    await op.keyboard.press('Escape');
    await expect(op.getByTestId('admin-dialog')).toHaveCount(0);
    await expect(op.getByTestId('admin-suspended')).toHaveText('No');
    await op.context().close();
  });

  test('A8 disable → creator banner and unavailable page; enable → both recover', async ({
    browser,
    request,
  }) => {
    await setState(request, 'streamer', 'live');
    const creator = await streamerPage(browser, '/creator');
    const status = creator.getByTestId('creator-status');
    await expect(status).toHaveAttribute('data-status', 'live');
    const viewer = await browser.newPage();
    await viewer.goto('/@streamer');
    await expect(viewer.getByTestId('channel-page')).toBeVisible();

    const op = await operatorPage(browser);
    await search(op, 'streamer@example.com');
    await act(op, 'admin-disable-channel');
    await expect(op.getByTestId('admin-done')).toContainText('disabled');
    await expect(op.getByTestId('admin-channel-state')).toHaveText('Disabled by operator');
    await expect(op.getByTestId('admin-suspended')).toHaveText('No');

    // The disable ended the live broadcast; the dashboard and the public page poll every 5 s.
    await expect(status).toHaveAttribute('data-status', 'disabled');
    await expect(status).toContainText('Disabled by operator');
    await expect(status).toContainText('Publishing is denied');
    await expect(viewer.getByTestId('channel-unavailable')).toBeVisible();
    await expect(viewer.getByTestId('channel-unavailable')).toContainText(
      'This channel is unavailable',
    );
    // The operator's link goes to the same unavailable page.
    await op.getByTestId('admin-view-channel').click();
    await expect(op.getByTestId('channel-unavailable')).toBeVisible();
    await op.goBack();

    // Enable: the channel is back, and the ended broadcast is not resumed (offline).
    await search(op, 'streamer@example.com');
    await act(op, 'admin-enable-channel');
    await expect(op.getByTestId('admin-channel-state')).toHaveText('Enabled');
    await expect(status).toHaveAttribute('data-status', 'offline');
    await expect(viewer.getByTestId('channel-unavailable')).toHaveCount(0);
    await expect(viewer.getByTestId('channel-status')).toBeVisible();

    await op.context().close();
    await creator.context().close();
    await viewer.close();
  });

  test('A8 suspend ends the session and refuses login; unsuspend allows login again', async ({
    browser,
    request,
  }) => {
    await setState(request, 'streamer', 'live');
    const creator = await streamerPage(browser, '/creator');
    await expect(creator.getByTestId('creator-status')).toHaveAttribute('data-status', 'live');
    const viewer = await browser.newPage();
    await viewer.goto('/@streamer');
    await expect(viewer.getByTestId('channel-page')).toBeVisible();

    const op = await operatorPage(browser);
    await search(op, 'streamer');
    await act(op, 'admin-suspend');
    await expect(op.getByTestId('admin-suspended')).toHaveText('Yes');
    await expect(op.getByTestId('admin-unsuspend')).toBeVisible();
    // Only the account is suspended; the channel's own flag is untouched.
    await expect(op.getByTestId('admin-channel-state')).toContainText('Enabled');
    await expect(op.getByTestId('admin-channel-state')).toContainText('suspended');
    await expect(viewer.getByTestId('channel-unavailable')).toBeVisible();

    // The existing session is gone: the next request is unauthenticated.
    const me = await creator.context().request.get('/v1/me');
    expect(me.status()).toBe(401);
    await creator.goto('/settings');
    await expect(creator).toHaveURL(/\/login/);
    await expect(creator.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
    await expect(creator.getByTestId('account-menu-button')).toHaveCount(0);

    // Login is refused with the suspended message.
    await logIn(creator, STREAMER);
    await expect(creator.getByRole('alert')).toContainText('This account is suspended.');
    await expect(creator.getByTestId('account-menu-button')).toHaveCount(0);

    // Unsuspend: login works again; the channel is available (not live: broadcast not resumed).
    await search(op, 'streamer');
    await act(op, 'admin-unsuspend');
    await expect(op.getByTestId('admin-suspended')).toHaveText('No');
    await expect(op.getByTestId('admin-suspend')).toBeVisible();
    await logIn(creator, STREAMER);
    await expect(creator.getByTestId('account-menu-button')).toBeVisible();
    await creator.goto('/creator');
    await expect(creator.getByTestId('creator-status')).toHaveAttribute('data-status', 'offline');
    await expect(viewer.getByTestId('channel-unavailable')).toHaveCount(0);

    await op.context().close();
    await creator.context().close();
    await viewer.close();
  });

  test('A8 unsuspend does not clear an operator channel disable (P8)', async ({ browser }) => {
    const op = await operatorPage(browser);
    await search(op, 'streamer');
    await act(op, 'admin-disable-channel');
    await act(op, 'admin-suspend');
    await expect(op.getByTestId('admin-suspended')).toHaveText('Yes');
    await expect(op.getByTestId('admin-channel-state')).toContainText('Disabled by operator');

    await op.getByTestId('admin-unsuspend').click();
    await expect(op.getByTestId('admin-effects')).toContainText('stays disabled until you enable');
    await op.getByTestId('admin-confirm').click();
    await expect(op.getByTestId('admin-dialog')).toHaveCount(0);
    await expect(op.getByTestId('admin-suspended')).toHaveText('No');
    await expect(op.getByTestId('admin-channel-state')).toHaveText('Disabled by operator');

    // The streamer can log in again but the channel is still disabled; the public page too.
    const creator = await streamerPage(browser, '/creator');
    await expect(creator.getByTestId('creator-status')).toHaveAttribute('data-status', 'disabled');
    await creator.goto('/@streamer');
    await expect(creator.getByTestId('channel-unavailable')).toBeVisible();

    // A fresh search shows the same state, and enabling recovers the channel.
    await op.reload();
    await expect(op.getByTestId('admin-channel-state')).toHaveText('Disabled by operator');
    await act(op, 'admin-enable-channel');
    await creator.goto('/creator');
    await expect(creator.getByTestId('creator-status')).toHaveAttribute('data-status', 'offline');

    await op.context().close();
    await creator.context().close();
  });

  test('A8 zh-TW operator console', async ({ browser }) => {
    const op = await operatorPage(browser, 'zh-TW');
    await expect(op.getByRole('heading', { level: 1 })).toHaveText('管理員後台');
    await search(op, 'streamer');
    await expect(op.getByTestId('admin-channel-state')).toHaveText('已啟用');
    await op.getByTestId('admin-suspend').click();
    await expect(op.getByTestId('admin-effects')).toContainText('登入會被拒絕');
    await op.getByRole('button', { name: '取消' }).click();
    await search(op, 'nobody@example.com');
    await expect(op.getByTestId('admin-empty')).toContainText('找不到符合');
    await op.context().close();
  });

  test.describe('360 px', () => {
    for (const locale of ['en', 'zh-TW']) {
      test(`A8 operator console has no horizontal scroll (${locale})`, async ({ browser }) => {
        const context = await browser.newContext({ locale, viewport: { width: 360, height: 780 } });
        const page = await context.newPage();
        await logInByApi(page, 'operator@example.com');
        await page.goto('/admin');
        const noScroll = async () => {
          await page.waitForTimeout(500); // entrance animations
          const m = await page.evaluate(() => ({
            doc: document.documentElement.scrollWidth,
            body: document.body.scrollWidth,
            view: document.documentElement.clientWidth,
          }));
          expect(m.view).toBe(360);
          expect(m.doc).toBeLessThanOrEqual(m.view);
          expect(m.body).toBeLessThanOrEqual(m.view);
        };
        await expect(page.getByTestId('admin-idle')).toBeVisible();
        await noScroll();
        await search(page, 'streamer@example.com');
        await expect(page.getByTestId('admin-user')).toBeVisible();
        await noScroll();
        await page.getByTestId('admin-suspend').click();
        await expect(page.getByTestId('admin-dialog')).toBeVisible();
        await noScroll();
        const box = await page.getByTestId('admin-dialog').boundingBox();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
        await context.close();
      });
    }
  });
});
