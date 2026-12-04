#!/usr/bin/env node
// Review screenshots of the live chat, moderation, banned users and chat replay (T4, iteration 2)
// with the installed Google Chrome; not committed anywhere. Needs the mock
// (`MOCK_DRIFT=0 pnpm --filter mock-server start`, no simulated chatters) and the dev server on :5173.
// Usage: node scripts/screenshots-chat.mjs [outDir]   (default <tmpdir>/t4-chat-shots)
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

const out = resolve(process.argv[2] ?? join(tmpdir(), 't4-chat-shots'));
const origin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
const api = process.env.API_ORIGIN ?? 'http://localhost:4010';
mkdirSync(out, { recursive: true });

const sizes = { '1440x900': { width: 1440, height: 900 }, '360x780': { width: 360, height: 780 } };
const langs = ['en', 'zh-TW'];
const PASSWORD = 'Demo-Pass-1234';
const CHANNEL = 'aurora';
const OWNER = 'aurora@example.com';
const VIEWER = 'streamer@example.com'; // the verified user whose view is shown
const CHATTERS = [
  [
    'pixel_pete@example.com',
    { en: 'Great stream, the intro was awesome!', 'zh-TW': '直播太棒了，開場超讚！' },
  ],
  ['chef_mia@example.com', { en: 'What camera are you using?', 'zh-TW': '請問你用的是什麼相機？' }],
  [
    'lofi_luna@example.com',
    { en: 'Hello from the lofi room 👋', 'zh-TW': '從 lofi 聊天室來打招呼 👋' },
  ],
  [
    OWNER,
    {
      en: 'Thanks for joining everyone, questions are welcome.',
      'zh-TW': '謝謝大家來，歡迎提問。',
    },
  ],
];

const send = (path, body) =>
  fetch(`${api}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--autoplay-policy=no-user-gesture-required'],
});

async function session(lang, viewport, email) {
  const context = await browser.newContext({ locale: lang, viewport, deviceScaleFactor: 1 });
  if (email) {
    const res = await context.request.post(`${origin}/v1/auth/login`, {
      data: { email, password: PASSWORD, session_transport: 'cookie' },
    });
    if (!res.ok()) throw new Error(`login ${email}: ${res.status()}`);
  }
  const page = await context.newPage();
  return { context, page };
}

async function openChat(lang, viewport, email) {
  const s = await session(lang, viewport, email);
  await s.page.goto(`${origin}/@${CHANNEL}`);
  await s.page.locator('[data-testid=chat-panel][data-status=open]').waitFor();
  return s;
}

for (const lang of langs) {
  for (const [sizeName, viewport] of Object.entries(sizes)) {
    await fetch(`${api}/dev/reset`, { method: 'POST' });
    // Seeded broadcasts are 10–180 min old; one hour more makes the DVR window the full 30 min.
    await send('/dev/clock', { advance_secs: 3600 });

    // A few messages from other users (one per user: the rate limit is per user).
    let banId = '';
    for (const [email, texts] of CHATTERS) {
      const { context, page } = await openChat(lang, viewport, email);
      if (email === 'pixel_pete@example.com') {
        banId = (await (await context.request.get(`${origin}/v1/me`)).json()).id;
      }
      await page.getByTestId('chat-input').fill(texts[lang]);
      await page.getByTestId('chat-input').press('Enter');
      await page.locator('[data-testid=chat-message]').first().waitFor();
      await page.waitForTimeout(300);
      await context.close();
    }

    const shot = async (page, name, opts = {}) => {
      await page.waitForTimeout(900); // entrance animations, video first frame
      await page.screenshot({ path: `${out}/${name}-${lang}-${sizeName}.png`, ...opts });
    };
    const full = sizeName === '360x780';

    // Verified user: messages, composer with a draft and the counter
    const viewer = await openChat(lang, viewport, VIEWER);
    await viewer.page.locator('[data-testid=chat-message]').nth(3).waitFor();
    await viewer.page.getByTestId('chat-input').fill(lang === 'en' ? 'Hi everyone!' : '大家好！');
    await shot(viewer.page, 'chat', { fullPage: full });

    // Guest: log-in prompt
    const guest = await openChat(lang, viewport, null);
    await guest.page.locator('[data-testid=chat-message]').nth(3).waitFor();
    await shot(guest.page, 'chat-guest', { fullPage: full });
    await guest.context.close();

    // Owner: message menu open on a viewer's message
    const owner = await openChat(lang, viewport, OWNER);
    await owner.page.locator('[data-testid=chat-message]').nth(3).waitFor();
    await owner.page.getByTestId('chat-message-menu').first().click();
    await owner.page.getByTestId('chat-message-menu-items').waitFor();
    await shot(owner.page, 'chat-owner-menu', { fullPage: full });
    // Ban dialog
    await owner.page.getByTestId('chat-ban').click();
    await owner.page.getByTestId('chat-ban-dialog').waitFor();
    await shot(owner.page, 'chat-owner-ban-dialog');
    await owner.page.keyboard.press('Escape');

    // Banned note (pixel_pete is banned through the owner's API session)
    const banned = await openChat(lang, viewport, 'pixel_pete@example.com');
    const ban = await owner.context.request.put(`${origin}/v1/me/channel/chat/bans/${banId}`);
    if (ban.status() !== 204) throw new Error(`ban: ${ban.status()}`);
    await banned.page.getByTestId('chat-banned-note').waitFor();
    await shot(banned.page, 'chat-banned', { fullPage: full });
    await banned.context.close();

    // Channel settings → Banned users
    await owner.page.goto(`${origin}/creator/settings`);
    await owner.page.getByTestId('ban-row').first().waitFor();
    await shot(owner.page, 'settings-banned-users', { fullPage: true });
    await owner.context.close();

    // Closed room: the channel goes offline
    await send(`/dev/channels/${CHANNEL}/state`, { state: 'offline' });
    await viewer.page.getByTestId('chat-closed-note').waitFor();
    await shot(viewer.page, 'chat-closed', { fullPage: full });
    await viewer.context.close();
    await send(`/dev/channels/${CHANNEL}/state`, { state: 'live' });

    // Chat replay: the replay page with the playhead after a few messages
    const list = await (await fetch(`${api}/v1/channels/streamer/replays`)).json();
    const replay = list.data[0];
    const msgs = (await (await fetch(`${api}${replay.chat_replay_url}?from_ms=0&limit=200`)).json())
      .messages;
    const at = msgs[Math.min(msgs.length - 1, 9)].offset_ms / 1000 + 1;
    const rp = await session(lang, viewport, null);
    await rp.page.goto(`${origin}/@streamer/replays/${replay.id}`);
    await rp.page.getByTestId('chat-replay-panel').waitFor();
    await rp.page.getByTestId('replay-video').evaluate((v, t) => {
      v.pause();
      v.currentTime = t;
    }, at);
    await rp.page
      .locator('[data-testid=chat-replay-list] [data-testid=chat-message]')
      .nth(4)
      .waitFor();
    await shot(rp.page, 'replay-chat', { fullPage: full });
    await rp.context.close();
  }
}
await browser.close();
console.log(`screenshots written to ${out}`);
