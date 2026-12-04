import { expect, test } from './helpers';

test.describe('B7 search', () => {
  test('B7 header box → results → open a channel', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('search-input').fill('aur');
    await page.getByTestId('search-input').press('Enter');
    await expect(page).toHaveURL(/\/search\?q=aur$/);
    const results = page.getByTestId('search-results');
    await expect(results).toBeVisible();
    const card = results.locator('[data-testid="channel-card"][data-handle="aurora"]');
    await expect(card).toBeVisible();
    await expect(card).toHaveAttribute('data-status', 'live');
    await expect(card.getByTestId('viewer-count')).toBeVisible();
    // The box keeps the searched text on the results page.
    await expect(page.getByTestId('search-input')).toHaveValue('aur');

    await card.click();
    await expect(page).toHaveURL(/\/@aurora$/);
    await expect(page.getByTestId('channel-page')).toBeVisible();
  });

  test('B7 under 2 characters sends no search request and shows a hint', async ({ page }) => {
    const searches: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/search/channels')) searches.push(r.url());
    });
    await page.goto('/');
    const input = page.getByTestId('search-input');
    // Typing alone never searches.
    await input.pressSequentially('a');
    await page.waitForTimeout(500);
    await input.press('Enter');
    await expect(page).toHaveURL(/\/search\?q=a$/);
    await expect(page.getByTestId('search-hint')).toBeVisible();
    // Trimmed: a padded single character is still too short; an empty box too.
    await input.fill('  a  ');
    await input.press('Enter');
    await expect(page.getByTestId('search-hint')).toBeVisible();
    await input.fill('   ');
    await input.press('Enter');
    await expect(page.getByTestId('search-hint')).toBeVisible();
    await page.goto('/search?q=a');
    await expect(page.getByTestId('search-hint')).toBeVisible();
    await page.waitForTimeout(700);
    expect(searches).toEqual([]);

    // Two characters search.
    await input.fill('au');
    await input.press('Enter');
    await expect(page.getByTestId('search-results')).toBeVisible();
    expect(searches).toHaveLength(1);
  });

  test('B7 results: live first by viewers, offline after without a viewer count', async ({
    page,
  }) => {
    await page.goto('/search?q=er');
    const cards = page.getByTestId('channel-card');
    await expect(cards).toHaveCount(3);
    expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-handle')))).toEqual(
      ['aurora', 'pixel_pete', 'streamer'],
    );
    const live = cards.first();
    await expect(live.getByTestId('status-badge')).toHaveAttribute('data-status', 'live');
    await expect(live.getByTestId('viewer-count')).toHaveAttribute('data-count', '1840');
    const offline = cards.last();
    await expect(offline).toHaveAttribute('data-status', 'offline');
    await expect(offline.getByTestId('status-badge')).toHaveAttribute('data-status', 'offline');
    await expect(offline.getByTestId('viewer-count')).toHaveCount(0);
    await expect(page.getByTestId('search-count')).toHaveText('3 channels');

    // Case-insensitive; matches the stored title too.
    await page.getByTestId('search-input').fill('NORTHERN');
    await page.getByTestId('search-input').press('Enter');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('data-handle', 'aurora');
  });

  test('B7 no match shows the empty state', async ({ page }) => {
    await page.goto('/search?q=zzzz-nothing');
    await expect(page.getByTestId('search-empty')).toBeVisible();
    await expect(page.getByTestId('channel-card')).toHaveCount(0);
  });
});
