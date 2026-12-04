#!/usr/bin/env node
// Review screenshots of the creator pages (dashboard states, settings, guide) with the installed
// Google Chrome; not committed anywhere. Needs the mock (`MOCK_DRIFT=0 pnpm --filter mock-server start`)
// and the dev server on :5173.
// Usage: node scripts/screenshots-creator.mjs [outDir]   (default <tmpdir>/t4-shots)
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const out = resolve(process.argv[2] ?? join(tmpdir(), 't4-shots'));
const origin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const api = process.env.API_ORIGIN ?? 'http://localhost:4010';
mkdirSync(out, { recursive: true });

const sizes = { '1440x900': { width: 1440, height: 900 }, '360x780': { width: 360, height: 780 } };
const langs = ['en', 'zh-TW'];

const browser = await chromium.launch({ channel: 'chrome' });

for (const lang of langs) {
  for (const [sizeName, viewport] of Object.entries(sizes)) {
    await fetch(`${api}/dev/reset`, { method: 'POST' });
    const context = await browser.newContext({ locale: lang, viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const shot = async (name, opts = {}) => {
      await page.waitForTimeout(700); // entrance animations
      await page.screenshot({
        path: `${out}/${name}-${lang}-${sizeName}.png`,
        fullPage: true,
        ...opts,
      });
    };
    const send = (path, body) =>
      fetch(`${api}${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });

    // Sign in without the form (works in both languages).
    const login = await context.request.post(`${origin}/v1/auth/login`, {
      data: {
        email: 'streamer@example.com',
        password: 'Demo-Pass-1234',
        session_transport: 'cookie',
      },
    });
    if (!login.ok()) throw new Error('login failed');

    // dashboard: offline
    await page.goto(origin + '/creator');
    await page.getByTestId('creator-status').waitFor();
    await shot('dashboard-offline');

    // quality change → "Server URL changed" notice
    await context.request.patch(`${origin}/v1/me/channel`, { data: { quality_mode: 'abr' } });
    await page.goto(origin + '/creator');
    await page.getByTestId('server-url-changed').waitFor();
    await shot('dashboard-url-changed');

    // live (the next broadcast start clears the notice)
    await send('/dev/channels/streamer/state', { state: 'live' });
    await page.goto(origin + '/creator');
    await page.locator('[data-testid=creator-status][data-status=live]').waitFor();
    await page.waitForTimeout(2200); // let the duration tick
    await shot('dashboard-live');

    // end-broadcast dialog (live)
    await page.getByTestId('end-broadcast').click();
    await page.getByRole('dialog').waitFor();
    await shot('dashboard-end-dialog', { fullPage: false });
    await page.keyboard.press('Escape');
    await send('/dev/channels/streamer/state', { state: 'offline' });

    // settings (with a generated cover preview chosen)
    await page.goto(origin + '/creator/settings');
    await page.getByTestId('channel-settings-page').waitFor();
    await shot('settings');

    // guide: OBS and Larix, key shown
    await page.goto(origin + '/creator/guide');
    await page.getByTestId('guide-page').waitFor();
    await page.getByTestId('guide-stream-key-toggle').click();
    await page.getByTestId('guide-stream-key-value').filter({ hasText: 'nxsk_' }).waitFor();
    await shot('guide-obs');
    await page.getByTestId('guide-tab-larix').click();
    await page.getByTestId('guide-full-url-toggle').click();
    await page.getByTestId('guide-full-url-value').filter({ hasText: 'nxsk_' }).waitFor();
    await shot('guide-larix');
    await context.close();
  }
}
await browser.close();
console.log(`screenshots written to ${out}`);
