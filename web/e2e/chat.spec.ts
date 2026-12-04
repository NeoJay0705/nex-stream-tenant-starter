import type { Browser, BrowserContext, Page } from '@playwright/test';
import {
  advanceClock,
  apiSession,
  expect,
  logInByApi,
  MOCK,
  PASSWORD,
  setChannelDisabled,
  setState,
  test,
} from './helpers';

// Seeded live channel with no simulated chatters (E2E runs the mock with MOCK_DRIFT=0).
const HANDLE = 'aurora';
const OWNER = 'aurora@example.com';
const A = 'streamer@example.com'; // verified user
const B = 'pixel_pete@example.com'; // verified user
const UNVERIFIED = 'unverified@example.com';
const OPERATOR = 'operator@example.com';

const opened: BrowserContext[] = [];
test.afterEach(async () => {
  await Promise.all(opened.splice(0).map((c) => c.close()));
});

/** A separate browser context (own session) on the channel page with the chat connected. */
async function chatPage(
  browser: Browser,
  email: string | null,
  path = `/@${HANDLE}`,
): Promise<Page> {
  const context = await browser.newContext();
  opened.push(context);
  const page = await context.newPage();
  if (email) await logInByApi(page, email);
  await page.goto(path);
  await expect(page.getByTestId('chat-panel')).toHaveAttribute('data-status', 'open');
  return page;
}

const messageWith = (page: Page, text: string) =>
  page.getByTestId('chat-message').filter({ hasText: text });

async function post(page: Page, text: string) {
  await page.getByTestId('chat-input').fill(text);
  await page.getByTestId('chat-input').press('Enter');
}

async function displayName(page: Page): Promise<string> {
  const res = await page.context().request.get('/v1/me');
  return ((await res.json()) as { display_name: string }).display_name;
}

test.describe('B6 live chat', () => {
  test('B6 a post reaches the other user as plain text; guest, unverified and operator cannot post', async ({
    browser,
  }) => {
    const a = await chatPage(browser, A);
    const b = await chatPage(browser, B);
    const guest = await chatPage(browser, null);
    const unverified = await chatPage(browser, UNVERIFIED);
    const operator = await chatPage(browser, OPERATOR);

    // The composer is there for A and B only.
    await expect(a.getByTestId('chat-input')).toBeEnabled();
    await expect(b.getByTestId('chat-input')).toBeEnabled();
    await expect(a.getByTestId('chat-empty')).toBeVisible();

    const text = '<img src=x onerror=alert(1)> https://example.com **hi**';
    await post(a, text);
    for (const page of [a, b, guest, unverified, operator]) {
      const row = messageWith(page, 'onerror=alert(1)');
      await expect(row).toHaveCount(1);
      await expect(row.getByTestId('chat-message-text')).toHaveText(text); // literal text
      await expect(row.getByTestId('chat-message-author')).toHaveText(await displayName(a));
      // Plain text: no element or link was made from the text.
      await expect(page.getByTestId('chat-list').locator('img, a')).toHaveCount(0);
    }
    await expect(a.getByTestId('chat-input')).toHaveValue('');
    // Nobody but the owner has the message menu.
    await expect(b.getByTestId('chat-message-menu')).toHaveCount(0);

    // Guest: log-in prompt with a link, no composer.
    await expect(guest.getByTestId('chat-login-prompt')).toBeVisible();
    await expect(guest.getByTestId('chat-login-link')).toHaveAttribute(
      'href',
      `/login?next=${encodeURIComponent(`/@${HANDLE}`)}`,
    );
    await expect(guest.getByTestId('chat-input')).toHaveCount(0);
    // Unverified: verify prompt. Operator: read-only note.
    await expect(unverified.getByTestId('chat-verify-prompt')).toBeVisible();
    await expect(unverified.getByTestId('chat-verify-link')).toHaveAttribute(
      'href',
      '/verify-email',
    );
    await expect(unverified.getByTestId('chat-input')).toHaveCount(0);
    await expect(operator.getByTestId('chat-operator-note')).toBeVisible();
    await expect(operator.getByTestId('chat-input')).toHaveCount(0);
    // A new reader gets the history of the current broadcast.
    const late = await chatPage(browser, null);
    await expect(messageWith(late, 'onerror=alert(1)')).toHaveCount(1);
  });

  test('B6 the owner deletes a message and bans a user; unbanning from Channel settings lets them post', async ({
    browser,
  }) => {
    const a = await chatPage(browser, A);
    const b = await chatPage(browser, B);
    const owner = await chatPage(browser, OWNER);
    const aName = await displayName(a);

    // The owner posts as the streamer: badge; the others have no menu on it.
    await post(owner, 'welcome from the owner');
    await expect(
      messageWith(b, 'welcome from the owner').getByTestId('chat-badge-streamer'),
    ).toBeVisible();
    await expect(
      messageWith(b, 'welcome from the owner').getByTestId('chat-message-menu'),
    ).toHaveCount(0);

    // Delete: gone for everyone.
    await post(a, 'delete me');
    await expect(messageWith(b, 'delete me')).toHaveCount(1);
    const row = messageWith(owner, 'delete me');
    await expect(row).toHaveCount(1);
    await row.getByTestId('chat-message-menu').click();
    await expect(owner.getByTestId('chat-ban')).toBeVisible();
    await owner.getByTestId('chat-delete').click();
    for (const page of [owner, a, b]) await expect(messageWith(page, 'delete me')).toHaveCount(0);

    // Ban (with confirm): A reads but cannot post.
    await a.waitForTimeout(1100); // A's rate budget
    await post(a, 'one more');
    await expect(messageWith(owner, 'one more')).toHaveCount(1);
    await messageWith(owner, 'one more').getByTestId('chat-message-menu').click();
    await owner.getByTestId('chat-ban').click();
    await expect(owner.getByTestId('chat-ban-dialog')).toBeVisible();
    await owner.getByTestId('chat-ban-confirm').click();
    await expect(owner.getByTestId('chat-mod-notice')).toContainText(aName);
    await expect(a.getByTestId('chat-banned-note')).toBeVisible();
    await expect(a.getByTestId('chat-input')).toHaveCount(0);
    await expect(messageWith(a, 'one more')).toHaveCount(1); // the ban does not delete messages
    // B is not affected.
    await expect(b.getByTestId('chat-input')).toBeEnabled();

    // Unban from Channel settings → "Banned users".
    await owner.goto('/creator/settings');
    const ban = owner.getByTestId('ban-row').filter({ hasText: aName });
    await expect(ban).toHaveCount(1);
    await ban.getByTestId('ban-unban').click();
    await expect(owner.getByTestId('ban-row')).toHaveCount(0);
    await expect(owner.getByTestId('bans-empty')).toBeVisible();
    await expect(a.getByTestId('chat-input')).toBeEnabled();
    await expect(a.getByTestId('chat-banned-note')).toHaveCount(0);
    await post(a, 'back again');
    await expect(messageWith(b, 'back again')).toHaveCount(1);
  });

  test('B6 the owner deletes their own message (delete only, no ban); another viewer sees it vanish', async ({
    browser,
  }) => {
    const b = await chatPage(browser, B);
    const owner = await chatPage(browser, OWNER);
    await post(owner, 'my own words');
    await expect(messageWith(b, 'my own words')).toHaveCount(1);

    const row = messageWith(owner, 'my own words');
    await row.getByTestId('chat-message-menu').click();
    await expect(owner.getByTestId('chat-delete')).toBeVisible();
    await expect(owner.getByTestId('chat-ban')).toHaveCount(0);
    await owner.getByTestId('chat-delete').click();
    for (const page of [owner, b]) await expect(messageWith(page, 'my own words')).toHaveCount(0);
  });

  test('B6 channel offline → closed note and disabled composer; live again → open', async ({
    browser,
    request,
  }) => {
    const a = await chatPage(browser, A);
    const guest = await chatPage(browser, null);
    await expect(a.getByTestId('chat-closed-note')).toHaveCount(0);
    await setState(request, HANDLE, 'offline');
    await expect(a.getByTestId('chat-closed-note')).toBeVisible();
    await expect(a.getByTestId('chat-panel')).toHaveAttribute('data-room', 'closed');
    await expect(a.getByTestId('chat-input')).toBeDisabled();
    await expect(a.getByTestId('chat-send')).toBeDisabled();
    await expect(guest.getByTestId('chat-closed-note')).toBeVisible();
    await setState(request, HANDLE, 'live');
    await expect(a.getByTestId('chat-closed-note')).toHaveCount(0);
    await expect(a.getByTestId('chat-input')).toBeEnabled();
    await post(a, 'live again');
    await expect(messageWith(a, 'live again')).toHaveCount(1);
  });

  test('B6 two quick posts → "slow down" notice with retry', async ({ browser }) => {
    const a = await chatPage(browser, A);
    const b = await chatPage(browser, B);
    await post(a, 'first');
    await post(a, 'second');
    const notice = a.getByTestId('chat-notice');
    await expect(notice).toHaveAttribute('data-code', 'rate_limited');
    await expect(notice).toContainText('Slow down');
    await expect(messageWith(b, 'first')).toHaveCount(1);
    await expect(messageWith(b, 'second')).toHaveCount(0);
    // "Send again" after the wait is stored.
    await a.waitForTimeout(1100);
    await a.getByTestId('chat-retry').click();
    await expect(messageWith(b, 'second')).toHaveCount(1);
    await expect(notice).toHaveCount(0);
  });

  test('B6 the counter counts code points; too long cannot be sent', async ({ browser }) => {
    const a = await chatPage(browser, A);
    const input = a.getByTestId('chat-input');
    await input.fill('😀😀😀');
    await expect(a.getByTestId('chat-counter')).toHaveText('3/200');
    await input.fill('x'.repeat(200));
    await expect(a.getByTestId('chat-counter')).toHaveText('200/200');
    await expect(a.getByTestId('chat-send')).toBeEnabled();
    await input.fill('😀'.repeat(200)); // 400 UTF-16 units, 200 code points: allowed
    await expect(a.getByTestId('chat-send')).toBeEnabled();
    await input.fill('x'.repeat(201));
    await expect(a.getByTestId('chat-counter')).toHaveText('201/200');
    await expect(a.getByTestId('chat-send')).toBeDisabled();
    await input.press('Enter');
    await expect(a.getByTestId('chat-message')).toHaveCount(0);
    await input.fill('   ');
    await expect(a.getByTestId('chat-send')).toBeDisabled();
  });

  test('B6 advancing the mock clock by 300 s: the client reconnects, a post succeeds, nothing is duplicated', async ({
    browser,
    request,
  }) => {
    const a = await chatPage(browser, A);
    const b = await chatPage(browser, B);
    const sockets = { a: 0, b: 0 };
    a.on('websocket', () => sockets.a++);
    b.on('websocket', () => sockets.b++);

    await post(a, 'before expiry');
    await expect(messageWith(b, 'before expiry')).toHaveCount(1);
    await expect(messageWith(a, 'before expiry')).toHaveCount(1);

    await advanceClock(request, 300); // the chat tokens expire: close 4001, renew, reconnect
    await expect.poll(() => sockets.a).toBe(1);
    await expect.poll(() => sockets.b).toBe(1);
    await expect(a.getByTestId('chat-panel')).toHaveAttribute('data-status', 'open');
    await expect(b.getByTestId('chat-panel')).toHaveAttribute('data-status', 'open');

    await post(a, 'after renewal');
    for (const page of [a, b]) {
      await expect(messageWith(page, 'after renewal')).toHaveCount(1);
      await expect(messageWith(page, 'before expiry')).toHaveCount(1); // history merged, not doubled
      const ids = await page
        .getByTestId('chat-message')
        .evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
      expect(new Set(ids).size).toBe(ids.length);
    }
    // The post of a verified user still works after the renewal for the other user too.
    await b.waitForTimeout(100);
    await post(b, 'b after renewal');
    await expect(messageWith(a, 'b after renewal')).toHaveCount(1);
  });

  test('B6 a mock restart (close 1012) is answered by reconnecting with a new token', async ({
    browser,
    request,
  }) => {
    const a = await chatPage(browser, A);
    let sockets = 0;
    a.on('websocket', () => sockets++);
    expect((await request.post(`${MOCK}/dev/reset`)).ok()).toBe(true);
    await expect.poll(() => sockets, { timeout: 15_000 }).toBe(1); // reconnect after the backoff
    await expect(a.getByTestId('chat-panel')).toHaveAttribute('data-status', 'open');
    // The reset also ended A's session: the new token is a guest token (the server decides).
    await expect(a.getByTestId('chat-login-prompt')).toBeVisible();
    await expect(a.getByTestId('chat-input')).toHaveCount(0);
  });

  test('B6 Banned users: more than 20 bans page with "load more"; newest first', async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const owner = await apiSession(OWNER);
    const names: string[] = [];
    for (let i = 0; i < 22; i++) {
      const handle = `banned_${String(i).padStart(2, '0')}`;
      const email = `${handle}@example.com`;
      const res = await request.post('/v1/auth/signup', {
        data: { email, password: PASSWORD, handle, display_name: `Banned ${i}`, locale: 'en' },
      });
      expect(res.status(), `sign up ${handle}`).toBe(201);
      const user = await apiSession(email);
      const me = (await (await user.get('/v1/me')).json()) as { id: string };
      await user.dispose();
      expect((await owner.put(`/v1/me/channel/chat/bans/${me.id}`)).status()).toBe(204);
      names.push(`Banned ${i}`);
    }
    await owner.dispose();

    await logInByApi(page, OWNER);
    await page.goto('/creator/settings');
    const rows = page.getByTestId('ban-row');
    await expect(rows).toHaveCount(20);
    await expect(rows.first().getByTestId('ban-name')).toHaveText('Banned 21'); // newest first
    await page.getByTestId('bans-load-more').click();
    await expect(rows).toHaveCount(22);
    await expect(page.getByTestId('bans-load-more')).toHaveCount(0);
    await expect(rows.last().getByTestId('ban-name')).toHaveText('Banned 0');
    await rows.first().getByTestId('ban-unban').click();
    await expect(rows).toHaveCount(21);
    await expect(page.getByTestId('ban-name').filter({ hasText: /^Banned 21$/ })).toHaveCount(0);
  });

  test('B6 a disabled channel has no chat panel', async ({ page }) => {
    await setChannelDisabled(HANDLE, true);
    await page.goto(`/@${HANDLE}`);
    await expect(page.getByTestId('channel-unavailable')).toBeVisible();
    await expect(page.getByTestId('chat-panel')).toHaveCount(0);
  });

  test('B6 layout: chat right of the player from 1024 px, below the channel info under it', async ({
    browser,
  }) => {
    for (const [width, side] of [
      [1280, true],
      [1024, true],
      [800, false],
    ] as const) {
      const context = await browser.newContext({ viewport: { width, height: 900 } });
      opened.push(context);
      const page = await context.newPage();
      await page.goto(`/@${HANDLE}`);
      await expect(page.getByTestId('chat-panel')).toBeVisible();
      const stage = (await page.getByTestId('stage').boundingBox())!;
      const info = (await page.getByTestId('channel-title').boundingBox())!;
      const chat = (await page.getByTestId('chat-panel').boundingBox())!;
      if (side) {
        expect(chat.x).toBeGreaterThanOrEqual(stage.x + stage.width);
        expect(chat.y).toBeLessThan(stage.y + stage.height);
      } else {
        expect(chat.y).toBeGreaterThanOrEqual(info.y + info.height);
        expect(chat.width).toBeGreaterThan(width * 0.8);
      }
      expect(chat.height).toBeGreaterThan(300);
    }
  });
});
