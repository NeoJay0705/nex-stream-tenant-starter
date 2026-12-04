#!/usr/bin/env node
// Review screenshots of the operator console (search result with a live user, suspend dialog) in
// both languages at 1440×900, with the installed Google Chrome; not committed anywhere.
// Needs the mock (`MOCK_DRIFT=0 pnpm --filter mock-server start`) and the dev server on :5173.
// Usage: node scripts/screenshots-admin.mjs [outDir]   (default <tmpdir>/t5-shots)
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const out = resolve(process.argv[2] ?? join(tmpdir(), 't5-shots'));
const origin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const api = process.env.API_ORIGIN ?? 'http://localhost:4010';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
for (const lang of ['en', 'zh-TW']) {
  await fetch(`${api}/dev/reset`, { method: 'POST' });
  await fetch(`${api}/dev/channels/aurora/state`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ state: 'live' }),
  }).catch(() => undefined); // already live in the seed (409)
  const context = await browser.newContext({
    locale: lang,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const login = await context.request.post(`${origin}/v1/auth/login`, {
    data: {
      email: 'operator@example.com',
      password: 'Demo-Pass-1234',
      session_transport: 'cookie',
    },
  });
  if (!login.ok()) throw new Error('login failed');
  await page.goto(`${origin}/admin`);
  await page.getByTestId('admin-q').fill('aurora@example.com');
  await page.getByTestId('admin-search-button').click();
  await page.getByTestId('admin-user').waitFor();
  await page.waitForTimeout(700); // entrance animations
  await page.screenshot({ path: `${out}/admin-result-${lang}-1440x900.png`, fullPage: true });
  await page.getByTestId('admin-suspend').click();
  await page.getByTestId('admin-dialog').waitFor();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/admin-suspend-dialog-${lang}-1440x900.png` });
  await context.close();
}
await browser.close();
console.log(`screenshots in ${out}`);
