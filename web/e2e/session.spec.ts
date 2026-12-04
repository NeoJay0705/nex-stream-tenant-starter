import {
  apiSession,
  expect,
  expectLoggedIn,
  logIn,
  mailLink,
  PASSWORD,
  setChannelDisabled,
  test,
} from './helpers';

const STREAMER = 'streamer@example.com';

test.describe('N2 session loss and N4 password reset', () => {
  test('N2 suspend while on /creator → login page within 10 s, no navigation by the test', async ({
    page,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator');
    await expect(page.getByTestId('creator-status')).toBeVisible();

    const operator = await apiSession('operator@example.com');
    const found = await operator.get('/v1/admin/users', { params: { q: 'streamer' } });
    expect(found.ok()).toBe(true);
    const user = ((await found.json()) as { data: { id: string; email: string }[] }).data.find(
      (u) => u.email === STREAMER,
    );
    const res = await operator.post(`/v1/admin/users/${user?.id}/suspend`);
    expect(res.ok(), 'operator suspend').toBe(true);
    await operator.dispose();

    // From here on the test only observes: the app must notice the revoked session itself.
    await expect(page).toHaveURL(/\/login\?next=%2Fcreator$/, { timeout: 10_000 });
    await expect(page.getByTestId('login-page')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
    await expect(page.getByTestId('account-menu-button')).toHaveCount(0);
  });

  test('N2 P8 operator disables the channel → dashboard shows the banner without reload', async ({
    page,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator');
    await expect(page.getByTestId('creator-status')).toHaveAttribute('data-status', 'offline');
    await page.evaluate(() => {
      (window as unknown as { __alive: boolean }).__alive = true;
    });

    await setChannelDisabled('streamer', true);
    await expect(page.getByTestId('creator-status')).toHaveAttribute('data-status', 'disabled', {
      timeout: 10_000,
    });
    await expect(page.getByTestId('creator-status')).toContainText('Disabled by operator');
    // The page was not reloaded (the marker set before the change is still there).
    expect(await page.evaluate(() => (window as unknown as { __alive?: boolean }).__alive)).toBe(
      true,
    );
  });

  test('N4 reset in a signed-in browser ends on /login as a guest; new password works', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    await expectLoggedIn(page);

    // Request the reset in the same (signed-in) context.
    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill(STREAMER);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByTestId('forgot-done')).toContainText(STREAMER);
    const link = await mailLink(request, STREAMER, 'reset');

    await page.goto(link);
    await page.getByLabel('New password', { exact: true }).fill('Brand-New-Pass-1');
    await page.getByLabel('Confirm new password').fill('Brand-New-Pass-1');
    await page.getByRole('button', { name: 'Set new password' }).click();

    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('login-page')).toBeVisible();
    await expect(page.getByText('Password updated. Log in with your new password.')).toBeVisible();
    await expect(page.getByTestId('account-menu-button')).toHaveCount(0);
    // Still on /login a moment later: the guest guard did not bounce us back.
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/login$/);

    await logIn(page, STREAMER, PASSWORD);
    await expect(page.getByRole('alert')).toHaveText('Wrong email or password.');
    await logIn(page, STREAMER, 'Brand-New-Pass-1');
    await expectLoggedIn(page);
  });
});

test.describe('user-scoped caches end with the session', () => {
  test('creator A logs out, creator B logs in on the same page: none of A’s replays or bans show', async ({
    page,
  }) => {
    const A = 'aurora@example.com';
    const B = 'pixel_pete@example.com';
    const titlesOf = async (email: string) => {
      const api = await apiSession(email);
      const body = (await (await api.get('/v1/me/channel/replays')).json()) as {
        data: { title: string }[];
      };
      await api.dispose();
      return body.data.map((r) => r.title);
    };
    const bTitles = await titlesOf(B);
    const aOnly = (await titlesOf(A)).filter((t) => !bTitles.includes(t));
    expect(aOnly.length).toBeGreaterThan(0);

    // A bans a user, so A has a ban to leak.
    const owner = await apiSession(A);
    const victim = await apiSession(STREAMER);
    const victimMe = (await (await victim.get('/v1/me')).json()) as {
      id: string;
      display_name: string;
    };
    await victim.dispose();
    expect((await owner.put(`/v1/me/channel/chat/bans/${victimMe.id}`)).status()).toBe(204);
    await owner.dispose();

    // A looks at Replays and Banned users.
    await logIn(page, A);
    await page.getByTestId('account-menu-button').click();
    await page.getByRole('menuitem', { name: /my channel/i }).click();
    await page.getByTestId('creator-nav-replays').click();
    await expect(
      page.getByTestId('my-replay-title').filter({ hasText: aOnly[0] }).first(),
    ).toBeVisible();
    await page.getByTestId('creator-nav-settings').click();
    await expect(
      page.getByTestId('ban-name').filter({ hasText: victimMe.display_name }),
    ).toBeVisible();

    // Log out, then log B in without a reload (the query cache lives on).
    await page.getByTestId('account-menu-button').click();
    await page.getByTestId('logout').click();
    await page.getByRole('link', { name: 'Log in', exact: true }).click();
    // B's lists arrive late: whatever shows before that must not be A's.
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    for (const url of ['**/v1/me/channel/replays*', '**/v1/me/channel/chat/bans*']) {
      await page.route(url, async (route) => {
        await gate;
        await route.continue();
      });
    }
    await page.getByLabel('Email').fill(B);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expectLoggedIn(page);

    const noneOfA = async () => {
      for (const title of aOnly) {
        await expect(page.getByTestId('my-replay-title').filter({ hasText: title })).toHaveCount(0);
      }
      await expect(
        page.getByTestId('ban-name').filter({ hasText: victimMe.display_name }),
      ).toHaveCount(0);
      await expect(page.getByTestId('ban-row')).toHaveCount(0);
    };
    await page.getByTestId('account-menu-button').click();
    await page.getByRole('menuitem', { name: /my channel/i }).click();
    await page.getByTestId('creator-nav-replays').click();
    await expect(page.getByTestId('creator-replays-page')).toBeVisible();
    await noneOfA(); // before the (held) response arrives
    await page.getByTestId('creator-nav-settings').click();
    await expect(page.getByTestId('settings-bans')).toBeVisible();
    await noneOfA();

    release();
    await expect(page.getByTestId('bans-empty')).toBeVisible();
    await page.getByTestId('creator-nav-replays').click();
    await expect(page.getByTestId('my-replay').first()).toBeVisible();
    await expect(
      page.getByTestId('my-replay-title').filter({ hasText: bTitles[0] }).first(),
    ).toBeVisible();
    await noneOfA();
  });
});
