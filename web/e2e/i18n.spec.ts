import { expect, logIn, test } from './helpers';

test.describe('A10 browser locale zh-TW', () => {
  test.use({ locale: 'zh-TW' });
  test('A10 shows Chinese', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '正在直播' })).toBeVisible();
    await expect(page.getByRole('link', { name: '登入', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
    await expect(page.locator('[data-testid=channel-card][data-handle=chef_mia]')).toContainText(
      'Chef Mia 的直播', // default title is localized
    );
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: '歡迎回來' })).toBeVisible();
    await page.goto('/@nobody');
    await expect(page.getByTestId('not-found')).toContainText('找不到頻道');
  });
});

test.describe('A10 browser locale zh-CN', () => {
  test.use({ locale: 'zh-CN' });
  test('A10 any zh* locale maps to zh-TW', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: '正在直播' })).toBeVisible();
  });
});

test.describe('A10 browser locale en', () => {
  test.use({ locale: 'en-US' });
  test('A10 shows English', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Live now' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Log in', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('[data-testid=channel-card][data-handle=chef_mia]')).toContainText(
      "Chef Mia's live",
    );
  });
});

test.describe('A10 other browser locale', () => {
  test.use({ locale: 'fr-FR' });
  test('A10 falls back to English', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Live now' })).toBeVisible();
  });
});

test.describe('A10 switching', () => {
  test.use({ locale: 'en-US' });

  test('A10 header switch persists across reloads and beats the browser locale', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Live now' })).toBeVisible();
    await page.getByRole('button', { name: '中文' }).click();
    await expect(page.getByRole('heading', { name: '正在直播' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('nex.locale'))).toBe('zh-TW');

    await page.reload();
    await expect(page.getByRole('heading', { name: '正在直播' })).toBeVisible();
    await page.goto('/signup');
    await expect(page.getByRole('heading', { name: '建立你的帳號' })).toBeVisible();

    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  });

  test('A10 settings language picker switches and persists', async ({ page }) => {
    await logIn(page, 'streamer@example.com');
    await page.goto('/settings');
    await page.getByRole('radio', { name: '繁體中文' }).click();
    await expect(page.getByRole('heading', { name: '設定', level: 1 })).toBeVisible();
    await expect(page.getByRole('radio', { name: '繁體中文' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.reload();
    await expect(page.getByRole('heading', { name: '設定', level: 1 })).toBeVisible();
  });
});
