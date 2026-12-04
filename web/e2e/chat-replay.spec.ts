import type { Page } from '@playwright/test';
import { expect, MOCK, test } from './helpers';

interface ReplayMessage {
  id: string;
  offset_ms: number;
  text: string;
}

/** A seeded ready replay of @streamer and its chat replay (read from the chat replay route). */
async function seededReplay(request: import('@playwright/test').APIRequestContext) {
  const list = (await (await request.get(`${MOCK}/v1/channels/streamer/replays`)).json()) as {
    data: { id: string; chat_replay_url: string | null; duration_secs: number }[];
  };
  const replay = list.data[0]!;
  expect(replay.chat_replay_url).toMatch(/^\/chat\/replays\//);
  const res = await request.get(`${MOCK}${replay.chat_replay_url}?from_ms=0&limit=200`);
  const body = (await res.json()) as { messages: ReplayMessage[]; next_from_ms: number | null };
  return { replay, messages: body.messages, more: body.next_from_ms !== null };
}

const shown = (page: Page, id: string) =>
  page.locator(`[data-testid="chat-message"][data-id="${id}"]`);

/** Pauses the video and moves the playhead, so the test controls `currentTime`. */
async function seek(page: Page, secs: number) {
  await page.getByTestId('replay-video').evaluate((v: HTMLVideoElement, t: number) => {
    v.pause();
    v.currentTime = t;
  }, secs);
}

test.describe('B4 chat replay', () => {
  test('B4 seek after a message → it is shown; seek back before it → it is not; seek far → refetch', async ({
    page,
    request,
  }) => {
    const { replay, messages } = await seededReplay(request);
    // A message at least 20 s in, and the last one (far from it).
    const mid = messages.find((m) => m.offset_ms >= 20_000)!;
    const late = messages.at(-1)!;
    expect(mid, 'a seeded message at >= 20 s').toBeTruthy();
    expect(late.offset_ms, 'the last message is far after it').toBeGreaterThan(
      mid.offset_ms + 120_000,
    );

    // Small pages, so the seeded chat needs several requests (paging and refetch are visible).
    await page.route(/\/chat\/replays\//, (route) => {
      const url = new URL(route.request().url());
      url.searchParams.set('limit', '5');
      return route.continue({ url: url.toString() });
    });
    const fetched: string[] = [];
    page.on('request', (r) => {
      if (r.url().includes('/chat/replays/'))
        fetched.push(new URL(r.url()).searchParams.get('from_ms')!);
    });
    await page.goto(`/@streamer/replays/${replay.id}`);
    await expect(page.getByTestId('chat-replay-panel')).toBeVisible();
    await expect(page.getByTestId('replay-video')).toBeVisible();
    await expect.poll(() => fetched.length).toBeGreaterThan(0);
    expect(fetched[0]).toBe('0');
    await seek(page, 1);
    await expect(shown(page, mid.id)).toHaveCount(0);

    // Forward, after the message: shown, as plain text with its position.
    await seek(page, mid.offset_ms / 1000 + 1);
    await expect(shown(page, mid.id)).toHaveCount(1);
    await expect(shown(page, mid.id).getByTestId('chat-message-text')).toHaveText(mid.text);
    await expect(shown(page, late.id)).toHaveCount(0);

    // Far forward: a new window is fetched just before the playhead; the message is shown.
    const before = fetched.length;
    await seek(page, late.offset_ms / 1000 + 1);
    await expect(shown(page, late.id)).toHaveCount(1);
    const expected = late.offset_ms + 1000 - 60_000; // window starts one minute before the playhead
    expect(fetched.slice(before).some((f) => Math.abs(Number(f) - expected) < 1500)).toBe(true);

    // Back before the first message: nothing from later is shown.
    await seek(page, mid.offset_ms / 1000 - 1);
    await expect(shown(page, mid.id)).toHaveCount(0);
    await expect(shown(page, late.id)).toHaveCount(0);

    // No message appears twice.
    await seek(page, mid.offset_ms / 1000 + 1);
    await expect(shown(page, mid.id)).toHaveCount(1);
    const ids = await page
      .getByTestId('chat-message')
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-id')));
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('B4 the chat replay follows playback without a seek', async ({ page, request }) => {
    const { replay, messages } = await seededReplay(request);
    const first = messages[0]!;
    await page.goto(`/@streamer/replays/${replay.id}`);
    await expect(page.getByTestId('chat-replay-panel')).toBeVisible();
    await seek(page, Math.max(0, first.offset_ms / 1000 - 3));
    await expect(shown(page, first.id)).toHaveCount(0);
    // Play across the message's offset.
    await page.getByTestId('replay-video').evaluate((v: HTMLVideoElement) => v.play());
    await expect(shown(page, first.id)).toHaveCount(1, { timeout: 20_000 });
  });
});
