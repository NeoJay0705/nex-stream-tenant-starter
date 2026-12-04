import {
  apiSession,
  expect,
  logIn,
  logInByApi,
  mailbox,
  makePng,
  MOCK,
  PASSWORD,
  setChannelDisabled,
  setState,
  test,
} from './helpers';

const STREAMER = 'streamer@example.com';
const KEY_RE = /^nxsk_[A-Za-z0-9]{40}$/;

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test.describe('A4 creator dashboard', () => {
  test('A4 P2: sign up → verify → dashboard shows preparing, then offline', async ({
    page,
    request,
  }) => {
    const email = 'fresh@example.com';
    await page.goto('/signup');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Handle').fill('fresh_one');
    await page.getByLabel('Display name').fill('Fresh One');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByTestId('signup-done')).toBeVisible();

    // Log in while unverified: the creator area asks to verify first (P1).
    await logIn(page, email);
    await page.goto('/creator');
    await expect(page.getByTestId('creator-verify')).toBeVisible();

    // Verify with the mailbox token (API call, so the 2 s preparing window is not lost to UI steps).
    const mail = (await mailbox(request))
      .filter((m) => m.to === email && m.kind === 'verify')
      .at(-1);
    const res = await request.post(`${MOCK}/v1/auth/verify-email`, {
      data: { token: mail?.token },
    });
    expect(res.ok()).toBe(true);
    await page.reload();

    const status = page.getByTestId('creator-status');
    await expect(status).toHaveAttribute('data-status', 'preparing');
    await expect(page.getByTestId('creator-status-title')).toHaveText('Preparing your channel…');
    // While preparing: no Server URL, stream key or preview.
    await expect(page.getByTestId('server-url')).toHaveCount(0);
    await expect(page.getByTestId('stream-key')).toHaveCount(0);
    await expect(page.getByTestId('preview-channel')).toHaveCount(0);

    await expect(status).toHaveAttribute('data-status', 'offline'); // polled every 5 s
    await expect(page.getByTestId('server-url-value')).toHaveText(
      'rtmps://ingest.example.com/live',
    );
    await expect(page.getByTestId('stream-key')).toBeVisible();
    await expect(page.getByTestId('server-url-changed')).toHaveCount(0);
    await page.getByTestId('preview-channel').click();
    await expect(page).toHaveURL(/\/@fresh_one$/);
    await expect(page.getByTestId('channel-page')).toBeVisible();
  });

  test('A4 stream key: hidden by default, show / copy / reset', async ({ page }) => {
    const keyRequests: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/me/channel/stream-key')) keyRequests.push(`${r.method()} ${r.url()}`);
    });
    await logIn(page, STREAMER);
    await page.goto('/creator');

    const key = page.getByTestId('stream-key');
    const value = page.getByTestId('stream-key-value');
    await expect(page.getByTestId('creator-status')).toHaveAttribute('data-status', 'offline');
    await expect(key).toHaveAttribute('data-shown', 'false');
    await expect(value).not.toContainText('nxsk_');
    await page.waitForTimeout(500);
    expect(keyRequests, 'the key is not fetched while hidden').toEqual([]);

    // Show
    await page.getByTestId('stream-key-toggle').click();
    await expect(value).toHaveText(KEY_RE);
    await expect(key).toHaveAttribute('data-shown', 'true');
    const first = (await value.textContent()) ?? '';

    // Copy (clipboard read with granted permissions)
    await page.getByTestId('stream-key-copy').click();
    await expect(page.getByTestId('stream-key-copy')).toHaveAttribute('data-state', 'copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(first);
    await page.getByTestId('server-url-copy').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'rtmps://ingest.example.com/live',
    );

    // Hide again, then copy while hidden: copies the real key without revealing it
    await page.getByTestId('stream-key-toggle').click();
    await expect(key).toHaveAttribute('data-shown', 'false');
    await page.evaluate(() => navigator.clipboard.writeText('x'));
    await page.getByTestId('stream-key-copy').click();
    await expect(page.getByTestId('stream-key-copy')).toHaveAttribute('data-state', 'copied');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(first);
    await expect(key).toHaveAttribute('data-shown', 'false');

    // Reset: confirm dialog explains the old key stops working; cancel changes nothing
    await page.getByTestId('stream-key-reset').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('The old key stops working for new publishes');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    expect(keyRequests.some((r) => r.startsWith('POST'))).toBe(false);

    await page.getByTestId('stream-key-reset').click();
    await page.getByTestId('stream-key-reset-confirm').click();
    await expect(dialog).toHaveCount(0);
    await expect(value).toHaveText(KEY_RE);
    const second = (await value.textContent()) ?? '';
    expect(second).not.toBe(first);

    // The server agrees
    const api = await apiSession(STREAMER);
    const res = await api.get('/v1/me/channel/stream-key');
    expect(((await res.json()) as { stream_key: string }).stream_key).toBe(second);
    await api.dispose();
  });

  test('A4 P7: quality change → Server URL changed notice until the next live start', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator/settings');

    // Source-only is the default; both modes show their note; the warning is always visible.
    await expect(page.getByTestId('quality-source_only')).toHaveAttribute('aria-checked', 'true');
    await expect(page.getByText('H.264 video + AAC audio only, no transcoding.')).toBeVisible();
    await expect(
      page.getByText('Any codec; viewers on slow networks get lower qualities.'),
    ).toBeVisible();
    await expect(page.getByTestId('quality-warning')).toContainText(
      'applies to your next broadcast and changes your Server URL',
    );
    await expect(page.getByTestId('quality-save')).toBeDisabled();

    await page.getByTestId('quality-abr').click();
    await page.getByTestId('quality-save').click();
    await expect(page.getByTestId('quality-saved')).toContainText(
      'rtmps://ingest-abr.example.com/live',
    );

    await page.getByTestId('creator-nav-dashboard').click();
    const notice = page.getByTestId('server-url-changed');
    await expect(notice).toContainText('Server URL changed — update it in your encoder');
    await expect(page.getByTestId('server-url-changed-value')).toHaveText(
      'rtmps://ingest-abr.example.com/live',
    );
    await expect(page.getByTestId('server-url-value')).toHaveText(
      'rtmps://ingest-abr.example.com/live',
    );
    await page.getByTestId('server-url-changed-copy').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'rtmps://ingest-abr.example.com/live',
    );

    // Survives a reload; cleared once the next broadcast starts.
    await page.reload();
    await expect(notice).toBeVisible();
    await setState(request, 'streamer', 'live');
    await expect(page.getByTestId('creator-status')).toHaveAttribute('data-status', 'live');
    await expect(notice).toHaveCount(0);
  });

  test('A4 P9: live status with ticking duration; End broadcast asks to stop the encoder', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator');
    await expect(page.getByTestId('end-broadcast')).toHaveCount(0);

    await setState(request, 'streamer', 'live');
    const status = page.getByTestId('creator-status');
    await expect(status).toHaveAttribute('data-status', 'live');
    const duration = page.getByTestId('live-duration');
    await expect(duration).toHaveText(/^\d\d:\d\d:\d\d$/);
    const t0 = (await duration.textContent()) ?? '';
    await expect(duration).not.toHaveText(t0); // ticking

    // Reconnecting keeps the button and the duration.
    await setState(request, 'streamer', 'reconnecting');
    await expect(status).toHaveAttribute('data-status', 'reconnecting');
    await expect(page.getByTestId('end-broadcast')).toBeVisible();
    await expect(duration).toBeVisible();
    await setState(request, 'streamer', 'live');
    await expect(status).toHaveAttribute('data-status', 'live');

    await page.getByTestId('end-broadcast').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('stop your encoder');
    await expect(dialog).toContainText('a reconnect starts a new broadcast');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(status).toHaveAttribute('data-status', 'live');

    await page.getByTestId('end-broadcast').click();
    await page.getByTestId('end-broadcast-confirm').click();
    await expect(status).toHaveAttribute('data-status', 'offline');
    await expect(page.getByTestId('end-broadcast')).toHaveCount(0);
    await expect(page.getByTestId('live-duration')).toHaveCount(0);
  });

  test('A4 P15: a recent-broadcast row appears after a broadcast ends', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator');
    const rows = page.getByTestId('recent-broadcast');
    await expect(rows).toHaveCount(2); // the seeded history
    await expect(rows.first()).toHaveAttribute('data-state', 'ended');

    await setState(request, 'streamer', 'live');
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toHaveAttribute('data-state', 'live');
    await setState(request, 'streamer', 'offline');
    await expect(rows.first()).toHaveAttribute('data-state', 'ended');
    await expect(rows).toHaveCount(3);
    await expect(rows.first().getByTestId('recent-broadcast-duration')).toHaveText(
      /^\d\d:\d\d:\d\d$/,
    );
  });

  test('A4 P8: operator disables the channel → disabled banner, no end button', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator');
    await setState(request, 'streamer', 'live');
    await expect(page.getByTestId('creator-status')).toHaveAttribute('data-status', 'live');

    await setChannelDisabled('streamer', true);
    const status = page.getByTestId('creator-status');
    await expect(status).toHaveAttribute('data-status', 'disabled');
    await expect(status).toContainText('Disabled by operator');
    await expect(status).toContainText('Publishing is denied');
    await expect(page.getByTestId('end-broadcast')).toHaveCount(0);

    await setChannelDisabled('streamer', false);
    await expect(status).toHaveAttribute('data-status', 'offline');
  });

  test('A4 zh-TW dashboard', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'zh-TW' });
    const page = await context.newPage();
    await logInByApi(page, STREAMER);
    await page.goto('/creator');
    await expect(page.getByTestId('creator-status-title')).toHaveText('目前離線');
    await expect(page.getByTestId('preview-channel')).toHaveText('預覽我的頻道');
    await context.close();
  });
});

test.describe('A4 channel settings (C14, P13)', () => {
  test('A4 title and cover show on the home card and the channel page', async ({
    page,
    request,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator/settings');

    // Default title shown as the localized placeholder
    const title = page.getByLabel('Channel title');
    await expect(title).toHaveValue('');
    await expect(title).toHaveAttribute('placeholder', "Demo Streamer's live");
    await expect(page.getByTestId('cover-preview')).toHaveAttribute('data-source', 'generated');

    await title.fill('Midnight Jam Session');
    await page.getByRole('button', { name: 'Save changes' }).first().click();
    await expect(page.getByTestId('title-saved')).toBeVisible();

    // Client-side checks: wrong type and over 5 MB never reach the server
    const input = page.getByTestId('cover-input');
    let uploads = 0;
    page.on('request', (r) => {
      if (r.method() === 'PUT' && r.url().includes('/me/channel/cover')) uploads++;
    });
    await input.setInputFiles({
      name: 'notes.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('hello'),
    });
    await expect(page.getByText('Use a JPEG, PNG or WebP image.')).toBeVisible();
    await expect(page.getByTestId('cover-upload')).toBeDisabled();
    await input.setInputFiles({
      name: 'huge.png',
      mimeType: 'image/png',
      buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
    });
    await expect(page.getByText('The image is larger than 5 MB.')).toBeVisible();
    await expect(page.getByTestId('cover-upload')).toBeDisabled();

    // A valid PNG made at runtime: preview, then upload
    await input.setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: makePng() });
    await expect(page.getByTestId('cover-preview')).toHaveAttribute('data-source', 'new');
    await expect(page.getByTestId('cover-preview').locator('img')).toBeVisible();
    await page.getByTestId('cover-upload').click();
    await expect(page.getByTestId('cover-saved')).toBeVisible();
    await expect(page.getByTestId('cover-preview')).toHaveAttribute('data-source', 'current');
    expect(uploads).toBe(1);

    // Visible to viewers on the home card and the channel page
    await setState(request, 'streamer', 'live');
    await page.goto('/');
    const card = page.locator('[data-testid=channel-card][data-handle=streamer]');
    await expect(card.getByTestId('card-title')).toHaveText('Midnight Jam Session');
    await expect(card.locator('img')).toHaveAttribute('src', /\/media\/covers\//);
    await expect
      .poll(() => card.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth))
      .toBeGreaterThan(0);
    await page.goto('/@streamer');
    await expect(page.getByTestId('channel-title')).toHaveText('Midnight Jam Session');

    // Emptying the title restores the default
    await page.goto('/creator/settings');
    await expect(page.getByLabel('Channel title')).toHaveValue('Midnight Jam Session');
    await page.getByLabel('Channel title').fill('');
    await page.getByRole('button', { name: 'Save changes' }).first().click();
    await expect(page.getByTestId('title-saved')).toBeVisible();
    await page.goto('/');
    await expect(
      page.locator('[data-testid=channel-card][data-handle=streamer]').getByTestId('card-title'),
    ).toHaveText("Demo Streamer's live");
  });
});

test.describe('A4 setup guide (C4, P14)', () => {
  test('A4 guide shows the real values with copy, codec rule and the abr note', async ({
    page,
  }) => {
    await logIn(page, STREAMER);
    await page.goto('/creator/guide');
    const api = await apiSession(STREAMER);
    const real = (
      (await (await api.get('/v1/me/channel/stream-key')).json()) as {
        stream_key: string;
      }
    ).stream_key;
    await api.dispose();

    // OBS tab (default)
    await expect(page.getByTestId('guide-tab-obs')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('server-url-value')).toHaveText(
      'rtmps://ingest.example.com/live',
    );
    await page.getByTestId('server-url-copy').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      'rtmps://ingest.example.com/live',
    );
    await expect(page.getByTestId('guide-stream-key')).toHaveAttribute('data-shown', 'false');
    await page.getByTestId('guide-stream-key-toggle').click();
    await expect(page.getByTestId('guide-stream-key-value')).toHaveText(real);
    await page.getByTestId('guide-stream-key-copy').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(real);
    await expect(page.getByTestId('guide-panel-obs')).toContainText('Custom…');
    await expect(page.getByTestId('guide-panel-obs')).toContainText('Recommended encoder settings');

    // Larix tab (keyboard works too): full URL = Server URL + key
    await page.getByTestId('guide-tab-obs').focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('guide-tab-larix')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('guide-full-url')).toHaveAttribute('data-shown', 'false');
    await page.getByTestId('guide-full-url-copy').click();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `rtmps://ingest.example.com/live/${real}`,
    );
    await page.getByTestId('guide-full-url-toggle').click();
    await expect(page.getByTestId('guide-full-url-value')).toHaveText(
      `rtmps://ingest.example.com/live/${real}`,
    );

    // P14: codec rule and the test-environment note
    const rule = page.getByTestId('guide-codec-rule');
    await expect(rule).toContainText('H.264 video and AAC audio');
    await expect(rule).toContainText('Your channel uses: Original quality only.');
    await expect(page.getByTestId('guide-abr-note')).toContainText(
      'Multiple qualities may be unavailable in test environments',
    );
  });
});

// A11: creator pages at 360 px, in both languages, in their widest states.
test.describe('A11 creator pages at 360 px', () => {
  test.use({ viewport: { width: 360, height: 780 } });

  for (const locale of ['en', 'zh-TW']) {
    test.describe(`locale ${locale}`, () => {
      test.use({ locale });

      test(`A11 dashboard, settings and guide have no horizontal scroll (${locale})`, async ({
        page,
        request,
      }) => {
        const noScroll = async (ready: string) => {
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
        };

        // quality change → notice; reveal the key so the longest strings are on screen
        const api = await apiSession(STREAMER);
        const res = await api.patch('/v1/me/channel', { data: { quality_mode: 'abr' } });
        expect(res.ok()).toBe(true);
        await api.dispose();
        await logInByApi(page, STREAMER);

        await page.goto('/creator');
        await expect(page.getByTestId('server-url-changed')).toBeVisible();
        await page.getByTestId('stream-key-toggle').click();
        await expect(page.getByTestId('stream-key-value')).toHaveText(KEY_RE);
        await noScroll('creator-page');

        await page.getByTestId('stream-key-reset').click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await noScroll('creator-page');
        await page.getByRole('dialog').getByRole('button').first().click();

        await setState(request, 'streamer', 'live');
        await expect(page.getByTestId('creator-status')).toHaveAttribute('data-status', 'live');
        await noScroll('creator-page');

        await page.goto('/creator/settings');
        await noScroll('channel-settings-page');
        await page.getByTestId('cover-input').setInputFiles({
          name: 'a-rather-long-file-name-for-a-cover-image-0123456789.png',
          mimeType: 'image/png',
          buffer: makePng(),
        });
        await expect(page.getByTestId('cover-preview')).toHaveAttribute('data-source', 'new');
        await noScroll('channel-settings-page');

        await page.goto('/creator/guide');
        await page.getByTestId('guide-stream-key-toggle').click();
        await expect(page.getByTestId('guide-stream-key-value')).toHaveText(KEY_RE);
        await noScroll('guide-page');
        await page.getByTestId('guide-tab-larix').click();
        await page.getByTestId('guide-full-url-toggle').click();
        await expect(page.getByTestId('guide-full-url-value')).toContainText('nxsk_');
        await noScroll('guide-page');
      });
    });
  }
});
