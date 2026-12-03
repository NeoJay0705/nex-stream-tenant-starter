import { apiSession, devChannels, expect, setState, test } from './helpers';

test.describe('A5 live state is visible within 10 s', () => {
  test('A5 state change via /dev shows on home and on the channel page', async ({
    page,
    request,
  }) => {
    // streamer starts offline: not on home, offline on the channel page
    await page.goto('/');
    await expect(page.getByTestId('featured')).toBeVisible();
    await expect(page.locator('[data-testid=channel-card][data-handle=streamer]')).toHaveCount(0);
    const channel = await page.context().newPage();
    await channel.goto('/@streamer');
    await expect(channel.getByTestId('channel-status')).toHaveAttribute('data-status', 'offline');

    await setState(request, 'streamer', 'live');
    await expect(page.locator('[data-testid=channel-card][data-handle=streamer]')).toBeVisible({
      timeout: 10_000,
    });
    await expect(channel.getByTestId('channel-status')).toHaveAttribute('data-status', 'live', {
      timeout: 10_000,
    });
    await expect(channel.getByTestId('channel-video')).toBeVisible();

    await setState(request, 'streamer', 'offline');
    await expect(page.locator('[data-testid=channel-card][data-handle=streamer]')).toHaveCount(0, {
      timeout: 10_000,
    });
    await expect(channel.getByTestId('channel-status')).toHaveAttribute('data-status', 'offline', {
      timeout: 10_000,
    });
  });

  test('A5 reconnecting state on the channel page', async ({ page, request }) => {
    await page.goto('/@aurora');
    await expect(page.getByTestId('channel-status')).toHaveAttribute('data-status', 'live');
    await setState(request, 'aurora', 'reconnecting');
    await expect(page.getByTestId('channel-status')).toHaveAttribute(
      'data-status',
      'reconnecting',
      { timeout: 10_000 },
    );
    await expect(page.getByTestId('channel-reconnecting')).toContainText('Reconnecting…');
    await expect(page.getByTestId('status-badge')).toHaveText('Reconnecting');
    // back to live
    await setState(request, 'aurora', 'live');
    await expect(page.getByTestId('channel-status')).toHaveAttribute('data-status', 'live', {
      timeout: 10_000,
    });
    await expect(page.getByTestId('channel-reconnecting')).toHaveCount(0);
  });

  test('A5 offline page', async ({ page }) => {
    await page.goto('/@streamer');
    await expect(page.getByTestId('channel-status')).toHaveAttribute('data-status', 'offline');
    await expect(page.getByTestId('stage')).toContainText('Demo Streamer is offline');
    await expect(page.getByTestId('channel-video')).toHaveCount(0);
  });

  test('A5 disabled channel shows the unavailable page', async ({ page, request }) => {
    const channels = await devChannels(request);
    expect(channels.find((c) => c.handle === 'aurora')?.status).toBe('live');

    await page.goto('/@aurora');
    await expect(page.getByTestId('channel-status')).toHaveAttribute('data-status', 'live');

    // The operator disables the channel through the API with a seeded operator session.
    const operator = await apiSession('operator@example.com');
    const res = await operator.post('/v1/admin/channels/aurora/disable');
    expect(res.ok()).toBe(true);

    // The open page notices within 10 s, a fresh load shows it straight away.
    await expect(page.getByTestId('channel-unavailable')).toContainText(
      'This channel is unavailable',
      { timeout: 10_000 },
    );
    await expect(page.getByTestId('channel-video')).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('channel-unavailable')).toBeVisible();

    // Not on the live list any more.
    await page.goto('/');
    await expect(page.locator('[data-testid=channel-card][data-handle=aurora]')).toHaveCount(0);
    await operator.dispose();
  });
});
