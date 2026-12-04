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
