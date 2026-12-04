#!/usr/bin/env node
/* global document */
// Review screenshots of search, replays and rewind (T3, iteration 2) with the installed Google
// Chrome; not committed anywhere. Needs the mock (`MOCK_DRIFT=0 pnpm --filter mock-server start`)
// and the dev server on :5173.
// Usage: node scripts/screenshots-replays.mjs [outDir]   (default <tmpdir>/t3-replay-shots)
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const out = resolve(process.argv[2] ?? join(tmpdir(), 't3-replay-shots'));
const origin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const api = process.env.API_ORIGIN ?? 'http://localhost:4010';
mkdirSync(out, { recursive: true });

const sizes = { '1440x900': { width: 1440, height: 900 }, '360x780': { width: 360, height: 780 } };
const langs = ['en', 'zh-TW'];

const send = (path, body) =>
  fetch(`${api}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Live → 4 s of mock time → offline: a new `processing` replay of `handle`. Returns its id. */
async function makeReplay(handle) {
  const before = new Set((await (await fetch(`${api}/dev/replays`)).json()).map((r) => r.id));
  await send(`/dev/channels/${handle}/state`, { state: 'live' });
  await send('/dev/clock', { advance_secs: 4 });
  await send(`/dev/channels/${handle}/state`, { state: 'offline' });
  const all = await (await fetch(`${api}/dev/replays`)).json();
  return all.find((r) => r.handle === handle && !before.has(r.id)).id;
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required'],
});

for (const lang of langs) {
  for (const [sizeName, viewport] of Object.entries(sizes)) {
    await fetch(`${api}/dev/reset`, { method: 'POST' });
    // Seeded broadcasts are 10–180 min old; one hour more makes the DVR window the full 30 min.
    await send('/dev/clock', { advance_secs: 3600 });
    const context = await browser.newContext({ locale: lang, viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const shot = async (name, opts = {}) => {
      await page.waitForTimeout(700); // entrance animations
      await page.screenshot({ path: `${out}/${name}-${lang}-${sizeName}.png`, ...opts });
    };

    // search: results (live first, then offline), hint, empty
    await page.goto(origin + '/');
    await page.getByTestId('search-input').fill('er');
    await page.getByTestId('search-input').press('Enter');
    await page.getByTestId('search-results').waitFor();
    await shot('search-results', { fullPage: true });
    await page.getByTestId('search-input').fill('a');
    await page.getByTestId('search-input').press('Enter');
    await page.getByTestId('search-hint').waitFor();
    await shot('search-hint');
    await page.getByTestId('search-input').fill('zzzz-nothing');
    await page.getByTestId('search-input').press('Enter');
    await page.getByTestId('search-empty').waitFor();
    await shot('search-empty');

    // channel page, rewound by a few minutes: rewind bar with the "behind live" label + replays list
    await page.goto(origin + '/@aurora');
    await page.getByTestId('rewind-bar').waitFor({ state: 'attached' });
    const stage = page.getByTestId('stage');
    // The overlay auto-hides: hover the player (as a user would) to show it.
    const reveal = () => stage.hover({ position: { x: 60, y: 40 } });
    await page.waitForFunction(
      () => document.querySelector('[data-testid="channel-video"]')?.currentTime > 1,
      null,
      { timeout: 15000 },
    );
    await reveal();
    await page.getByTestId('rewind-bar').and(page.locator('[data-visible=true]')).waitFor();
    await shot('channel-rewind-live'); // at the live edge: no label
    const seek = page.getByTestId('rewind-seek');
    await seek.focus();
    await seek.press('Home');
    await page.waitForFunction(
      () => {
        const v = document.querySelector('[data-testid="channel-video"]');
        return v && !v.paused && v.readyState >= 3;
      },
      null,
      { timeout: 15000 },
    );
    await page.waitForTimeout(2500);
    await reveal();
    await shot('channel-rewind');
    // no pointer activity for > 3 s and no focus in the bar: the overlay is hidden
    await seek.blur();
    await page.mouse.move(2, 2);
    await page.waitForTimeout(3500);
    await shot('channel-rewind-hidden');
    await shot('channel-replays', { fullPage: true });

    // replay page
    await page.goto(origin + '/@streamer');
    await page.getByTestId('replay-card').first().click();
    await page.getByTestId('replay-page').waitFor();
    await page.waitForFunction(
      () => document.querySelector('[data-testid="replay-video"]')?.currentTime > 2,
      null,
      { timeout: 15000 },
    );
    await shot('replay');

    // creator (streamer): a processing and a failed replay, dashboard rows, Replays, settings
    await page.goto(origin + '/login');
    await page.locator('input[name=email]').fill('streamer@example.com');
    await page.locator('input[name=password]').fill('Demo-Pass-1234');
    await page.locator('button[type=submit]').click();
    await page.getByTestId('account-menu-button').waitFor();
    const failed = await makeReplay('streamer');
    await send(`/dev/replays/${failed}/state`, { state: 'failed' });
    await makeReplay('streamer'); // stays processing for 5 s of real time
    await page.goto(origin + '/creator/replays');
    await page.getByTestId('my-replay').first().waitFor();
    await shot('creator-replays', { fullPage: true });
    await page.getByTestId('my-replay-delete').first().click();
    await page.getByTestId('replay-delete-dialog').waitFor();
    await shot('creator-replays-delete');
    await page.keyboard.press('Escape');
    await page.goto(origin + '/creator');
    await page.getByTestId('recent-broadcast').first().waitFor();
    await shot('creator-dashboard', { fullPage: true });
    await page.goto(origin + '/creator/settings');
    await page.getByTestId('save-replays-switch').waitFor();
    await shot('settings-save-replays', { fullPage: true });
    await context.close();
  }
}
await browser.close();
console.log(`screenshots written to ${out}`);
