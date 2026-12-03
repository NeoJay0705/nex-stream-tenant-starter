#!/usr/bin/env node
/* global document */
// Takes review screenshots with the installed Google Chrome (not committed anywhere).
// Needs the mock (`MOCK_DRIFT=0 pnpm --filter mock-server start`) and the dev server on :5173.
// Usage: node scripts/screenshots.mjs [outDir]   (default <tmpdir>/t3-shots)
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const out = resolve(process.argv[2] ?? join(tmpdir(), 't3-shots'));
const origin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const api = process.env.API_ORIGIN ?? 'http://localhost:4010';
mkdirSync(out, { recursive: true });

const sizes = { '1440x900': { width: 1440, height: 900 }, '360x780': { width: 360, height: 780 } };
const langs = { en: 'en', 'zh-TW': 'zh-TW' };

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required'],
});

for (const [lang, locale] of Object.entries(langs)) {
  for (const [sizeName, viewport] of Object.entries(sizes)) {
    await fetch(`${api}/dev/reset`, { method: 'POST' });
    const context = await browser.newContext({ locale, viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const shot = async (name, opts = {}) => {
      await page.waitForTimeout(700); // let the entrance animations finish
      await page.screenshot({ path: `${out}/${name}-${lang}-${sizeName}.png`, ...opts });
    };

    // home (let the previews start)
    await page.goto(origin + '/');
    await page.getByTestId('featured').waitFor();
    await page.waitForFunction(
      () => document.querySelector('[data-testid="featured-video"]')?.currentTime > 0.5,
      null,
      { timeout: 15000 },
    );
    await shot('home');
    await shot('home-full', { fullPage: true });

    // channel page (live)
    await page.goto(origin + '/@aurora');
    await page.getByTestId('channel-video').waitFor();
    await page.waitForFunction(
      () => document.querySelector('[data-testid="channel-video"]')?.currentTime > 1,
      null,
      { timeout: 15000 },
    );
    await shot('channel');

    await page.goto(origin + '/login');
    await page.getByTestId('login-page').waitFor();
    await shot('login');

    await page.goto(origin + '/signup');
    await page.getByTestId('signup-page').waitFor();
    await shot('signup');

    // settings (logged in as the seeded streamer)
    await page.goto(origin + '/login');
    await page.locator('input[name=email]').fill('streamer@example.com');
    await page.locator('input[name=password]').fill('Demo-Pass-1234');
    await page.locator('button[type=submit]').click();
    await page.getByTestId('account-menu-button').waitFor();
    await page.goto(origin + '/settings');
    await page.getByTestId('settings-page').waitFor();
    await shot('settings');
    await shot('settings-full', { fullPage: true });
    await context.close();
  }
}
await browser.close();
console.log(`screenshots written to ${out}`);
