import { expect, test } from './helpers';

test.describe('routes', () => {
  test('route: /@handle opens the channel page (handle is case-insensitive)', async ({ page }) => {
    await page.goto('/@streamer');
    await expect(page.getByTestId('channel-page')).toHaveAttribute('data-handle', 'streamer');
    await expect(page.getByTestId('channel-title')).toHaveText("Demo Streamer's live");
    await page.goto('/@Aurora');
    await expect(page.getByTestId('channel-page')).toHaveAttribute('data-handle', 'aurora');
  });

  test('route: /handle without @ is not found', async ({ page }) => {
    await page.goto('/streamer');
    await expect(page.getByTestId('not-found')).toContainText('Page not found');
    await expect(page.getByTestId('channel-page')).toHaveCount(0);
  });

  test('route: unknown handle is "channel not found"; unknown paths are not found', async ({
    page,
  }) => {
    await page.goto('/@nobody_here');
    await expect(page.getByTestId('not-found')).toContainText('Channel not found');
    await page.goto('/@');
    await expect(page.getByTestId('not-found')).toContainText('Page not found');
    await page.goto('/some/deep/path');
    await expect(page.getByTestId('not-found')).toContainText('Page not found');
  });

  test('route: home cards and the Watch button link to /@handle', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Watch now' }).click();
    await expect(page).toHaveURL(/\/@aurora$/);
    await page.goBack();
    await page.locator('[data-testid=channel-card][data-handle=pixel_pete]').click();
    await expect(page).toHaveURL(/\/@pixel_pete$/);
  });

  test('route: verify-email without a token and with a bad token', async ({ page }) => {
    await page.goto('/verify-email');
    await expect(page.getByTestId('verify-missing')).toBeVisible();
    await page.goto('/verify-email?token=nope');
    await expect(page.getByTestId('verify-failed')).toBeVisible();
    await page.goto('/reset-password');
    await expect(page.getByTestId('reset-missing')).toBeVisible();
  });
});
