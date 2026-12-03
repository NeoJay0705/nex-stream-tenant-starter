import { expect, logIn, test } from './helpers';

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
      ] as const) {
        test(`A11 ${name} has no horizontal scroll (${locale})`, async ({ page }) => {
          await page.goto(path);
          await expect(page.getByTestId(ready)).toBeVisible();
          await page.waitForTimeout(500); // entrance animations
          const m = await page.evaluate(() => ({
            doc: document.documentElement.scrollWidth,
            body: document.body.scrollWidth,
            view: document.documentElement.clientWidth,
          }));
          expect(m.view).toBe(360);
          expect(m.doc).toBeLessThanOrEqual(m.view);
          expect(m.body).toBeLessThanOrEqual(m.view);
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
});
