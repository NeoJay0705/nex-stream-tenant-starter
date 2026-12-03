import {
  apiSession,
  expect,
  expectLoggedIn,
  logIn,
  logOut,
  mailbox,
  mailLink,
  PASSWORD,
  test,
} from './helpers';

const NEW_EMAIL = 'newcomer@example.com';

test.describe('A3 accounts and guards', () => {
  test('A3 sign up → mailbox link → verified; log out and log in', async ({ page, request }) => {
    await page.goto('/signup');
    await page.getByLabel('Email').fill(NEW_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Handle').fill('Newcomer_1');
    await page.getByLabel('Display name').fill('New Comer');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByTestId('signup-done')).toContainText(NEW_EMAIL);

    // The mock "sends" the email to its dev mailbox; open the link from it.
    const link = await mailLink(request, NEW_EMAIL, 'verify');
    expect(link).toMatch(/^\/verify-email\?token=/);
    await page.goto(link);
    await expect(page.getByTestId('verify-success')).toBeVisible();

    // The link is single use.
    await page.goto(link);
    await expect(page.getByTestId('verify-failed')).toBeVisible();

    // Log in (allowed once verified), see the creator area, log out.
    await logIn(page, NEW_EMAIL);
    await expectLoggedIn(page);
    await page.goto('/creator');
    await expect(page.getByTestId('creator-placeholder')).toBeVisible();
    await page.getByTestId('account-menu-button').click();
    await expect(page.getByTestId('menu-display-name')).toHaveText('New Comer');
    await page.keyboard.press('Escape');
    await logOut(page);
    await page.goto('/creator');
    await expect(page).toHaveURL(/\/login\?next=%2Fcreator/);
  });

  test('A3 sign up shows field and conflict errors', async ({ page }) => {
    await page.goto('/signup');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();

    // The seeded streamer already owns this handle and email.
    await page.getByLabel('Email').fill(NEW_EMAIL);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Handle').fill('Streamer');
    await page.getByLabel('Display name').fill('Copycat');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('That handle is already taken.')).toBeVisible();
  });

  test('A3 login errors are localized problem messages', async ({ page }) => {
    await logIn(page, 'streamer@example.com', 'wrong-password');
    await expect(page.getByRole('alert')).toHaveText('Wrong email or password.');
  });

  test('A3 password reset', async ({ page, request }) => {
    const email = 'streamer@example.com';
    await page.goto('/login');
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page.getByTestId('forgot-page')).toBeVisible();
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByTestId('forgot-done')).toContainText(email);

    const link = await mailLink(request, email, 'reset');
    expect(link).toMatch(/^\/reset-password\?token=/);
    await page.goto(link);
    await page.getByLabel('New password', { exact: true }).fill('Brand-New-Pass-1');
    await page.getByLabel('Confirm new password').fill('Brand-New-Pass-1');
    await page.getByRole('button', { name: 'Set new password' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByText('Password updated. Log in with your new password.')).toBeVisible();

    // Old password no longer works, the new one does; the link is single use.
    await logIn(page, email, PASSWORD);
    await expect(page.getByRole('alert')).toHaveText('Wrong email or password.');
    await logIn(page, email, 'Brand-New-Pass-1');
    await expectLoggedIn(page);
    await page.goto(link);
    await page.getByLabel('New password', { exact: true }).fill('Another-Pass-22');
    await page.getByLabel('Confirm new password').fill('Another-Pass-22');
    await page.getByRole('button', { name: 'Set new password' }).click();
    await expect(page.getByRole('alert')).toHaveText(
      'This link is invalid, expired or has already been used.',
    );
  });

  test('A3 guests are redirected to login from /settings and /creator', async ({ page }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/login\?next=%2Fsettings$/);
    await expect(page.getByTestId('login-page')).toBeVisible();
    await page.goto('/creator');
    await expect(page).toHaveURL(/\/login\?next=%2Fcreator$/);

    // After logging in the user lands on the page they asked for.
    await page.getByLabel('Email').fill('streamer@example.com');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL(/\/creator$/);
    await expect(page.getByTestId('creator-placeholder')).toBeVisible();
  });

  test('A3 unverified user at /creator sees the verify prompt and can resend', async ({
    page,
    request,
  }) => {
    const email = 'unverified@example.com';
    const before = (await mailbox(request)).filter((m) => m.to === email && m.kind === 'verify');
    await logIn(page, email);
    await page.goto('/creator');
    await expect(page.getByTestId('creator-verify')).toContainText(email);
    await page.getByRole('button', { name: 'Resend verification email' }).click();
    await expect(page.getByTestId('resend-ok')).toBeVisible();
    await expect
      .poll(async () => (await mailbox(request)).filter((m) => m.to === email).length)
      .toBe(before.length + 1);

    // Verifying with the new link unlocks the creator area.
    await page.goto(await mailLink(request, email, 'verify'));
    await expect(page.getByTestId('verify-success')).toBeVisible();
    await page.goto('/creator');
    await expect(page.getByTestId('creator-placeholder')).toBeVisible();
  });

  test('A3 non-operators get not-found at /admin; operators see no creator entry', async ({
    page,
  }) => {
    // guest
    await page.goto('/admin');
    await expect(page.getByTestId('not-found')).toBeVisible();

    // regular user
    await logIn(page, 'streamer@example.com');
    await expectLoggedIn(page);
    await page.goto('/admin');
    await expect(page.getByTestId('not-found')).toBeVisible();
    await expect(page.getByTestId('admin-placeholder')).toHaveCount(0);
    await page.getByTestId('account-menu-button').click();
    await expect(page.getByRole('menuitem', { name: 'My channel' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Operator console' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await logOut(page);

    // operator
    await logIn(page, 'operator@example.com');
    await expectLoggedIn(page);
    await page.goto('/admin');
    await expect(page.getByTestId('admin-placeholder')).toBeVisible();
    await page.getByTestId('account-menu-button').click();
    await expect(page.getByRole('menuitem', { name: 'Operator console' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'My channel' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.goto('/creator');
    await expect(page.getByTestId('not-found')).toBeVisible();

    // sanity: the API agrees the account is an operator
    const api = await apiSession('operator@example.com');
    expect(((await (await api.get('/v1/me')).json()) as { role: string }).role).toBe('operator');
    await api.dispose();
  });
});
