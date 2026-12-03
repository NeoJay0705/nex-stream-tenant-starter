import { expect, expectLoggedIn, logIn, logOut, PASSWORD, test } from './helpers';

const EMAIL = 'streamer@example.com';

test.describe('A9 settings', () => {
  test('A9 change display name', async ({ page }) => {
    await logIn(page, EMAIL);
    await expectLoggedIn(page);
    await page.goto('/settings');
    const name = page.getByLabel('Display name');
    await expect(name).toHaveValue('Demo Streamer');
    await name.fill('Renamed Streamer');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByTestId('profile-saved')).toBeVisible();

    await page.getByTestId('account-menu-button').click();
    await expect(page.getByTestId('menu-display-name')).toHaveText('Renamed Streamer');
    await page.keyboard.press('Escape');

    // Persisted on the server: visible on the public channel page, and after a reload.
    await page.goto('/@streamer');
    await expect(page.getByTestId('channel-display-name')).toHaveText('Renamed Streamer');
    await page.goto('/settings');
    await expect(page.getByLabel('Display name')).toHaveValue('Renamed Streamer');
  });

  test('A9 change password', async ({ page }) => {
    await logIn(page, EMAIL);
    await page.goto('/settings');

    // wrong current password → localized problem message
    await page.getByLabel('Current password').fill('not-my-password');
    await page.getByLabel('New password').fill('Changed-Pass-9');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByRole('alert')).toHaveText('That password is not correct.');

    // too short → field message
    await page.getByLabel('Current password').fill(PASSWORD);
    await page.getByLabel('New password').fill('short');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Use at least 8 characters.')).toBeVisible();

    await page.getByLabel('New password').fill('Changed-Pass-9');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByTestId('password-changed')).toBeVisible();

    // The current session stays; the new password works for a fresh login, the old one does not.
    await expectLoggedIn(page);
    await logOut(page);
    await expect(page).toHaveURL(/\/$/); // logging out of a guarded page lands on home
    await logIn(page, EMAIL, PASSWORD);
    await expect(page.getByRole('alert')).toHaveText('Wrong email or password.');
    await logIn(page, EMAIL, 'Changed-Pass-9');
    await expectLoggedIn(page);
  });

  test('A9 delete account → its channel page shows not-found', async ({ page }) => {
    await page.goto('/@streamer');
    await expect(page.getByTestId('channel-page')).toBeVisible();

    await logIn(page, EMAIL);
    await page.goto('/settings');
    await page.getByTestId('delete-account').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // wrong password keeps the account
    await dialog.getByLabel('Password').fill('nope-nope-nope');
    await dialog.getByRole('button', { name: 'Delete forever' }).click();
    await expect(dialog.getByRole('alert')).toHaveText('That password is not correct.');

    // cancel closes the dialog
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByTestId('delete-account').click();
    await page.getByRole('dialog').getByLabel('Password').fill(PASSWORD);
    await page.getByRole('dialog').getByRole('button', { name: 'Delete forever' }).click();

    // logged out and back home
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();

    await page.goto('/@streamer');
    await expect(page.getByTestId('not-found')).toContainText('Channel not found');

    // the account is gone
    await logIn(page, EMAIL);
    await expect(page.getByRole('alert')).toHaveText('Wrong email or password.');
  });
});
