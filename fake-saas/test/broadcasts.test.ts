import { beforeEach, describe, expect, it } from 'vitest';
import { makeFake, isProblem, T0, type Fake } from './helpers.js';

let f: Fake;
beforeEach(async () => {
  f = await makeFake();
});

const BC = /^bc_[0-9A-Za-z]{22}$/;
const iso = (ms: number) => new Date(ms).toISOString();

/** Publishes, then terminates: one ended broadcast, one second apart per call. */
async function oneEnded(stream: { id: string; stream_key: string }): Promise<string> {
  f.advance(1);
  const bc = (await f.publish(stream)).body.broadcast_id as string;
  await f.call('POST', `/v1/live-streams/${stream.id}/terminate`);
  return bc;
}

describe('GET /v1/broadcasts/{id}', () => {
  it('returns every documented field of a live broadcast', async () => {
    const s = await f.create();
    const pub = await f.publish(s);
    expect(pub.status).toBe(200);
    const res = await f.call('GET', `/v1/broadcasts/${pub.body.broadcast_id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: pub.body.broadcast_id,
      live_stream_id: s.id,
      status: 'live',
      renditions: 'source_only',
      created_at: iso(T0),
      started_at: iso(T0),
      ended_at: null,
      end_reason: null,
    });
    expect(res.body.id).toMatch(BC);
  });

  it('answers 404 problem+json for unknown and malformed ids', async () => {
    isProblem(await f.call('GET', '/v1/broadcasts/bc_aaaaaaaaaaaaaaaaaaaaaa'), 404);
    isProblem(await f.call('GET', '/v1/broadcasts/nope'), 404);
  });

  it('keeps the renditions the broadcast started with when the stream changes later', async () => {
    const s = await f.create();
    const bc = (await f.publish(s)).body.broadcast_id;
    await f.call('PATCH', `/v1/live-streams/${s.id}`, { renditions: 'abr' });
    expect((await f.call('GET', `/v1/broadcasts/${bc}`)).body.renditions).toBe('source_only');
    await f.call('POST', `/v1/live-streams/${s.id}/terminate`);
    const next = (await f.publish(s)).body.broadcast_id;
    expect((await f.call('GET', `/v1/broadcasts/${next}`)).body.renditions).toBe('abr');
  });
});

describe('GET /v1/broadcasts', () => {
  it('is empty at first, and a broadcast is listed from `live` on', async () => {
    const s = await f.create();
    expect((await f.call('GET', '/v1/broadcasts')).body).toEqual({ data: [], next_cursor: null });
    const bc = (await f.publish(s)).body.broadcast_id;
    const res = await f.call('GET', '/v1/broadcasts');
    expect(res.status).toBe(200);
    expect(res.body.data.map((b: { id: string }) => b.id)).toEqual([bc]);
    expect(res.body.next_cursor).toBeNull();
  });

  it('lists newest first and filters by live_stream_id', async () => {
    const a = await f.create();
    const b = await f.create();
    const a1 = await oneEnded(a);
    const b1 = await oneEnded(b);
    const a2 = await oneEnded(a);
    const all = await f.call('GET', '/v1/broadcasts');
    expect(all.body.data.map((x: { id: string }) => x.id)).toEqual([a2, b1, a1]);
    const onlyA = await f.call('GET', `/v1/broadcasts?live_stream_id=${a.id}`);
    expect(onlyA.body.data.map((x: { id: string }) => x.id)).toEqual([a2, a1]);
    const none = await f.call('GET', '/v1/broadcasts?live_stream_id=ch_aaaaaaaaaaaaaaaaaaaaaa');
    expect(none.body.data).toEqual([]);
  });

  it('breaks created_at ties by id, descending, and pages across the tie', async () => {
    const streams = [await f.create(), await f.create(), await f.create()];
    const ids: string[] = [];
    for (const s of streams) ids.push((await f.publish(s)).body.broadcast_id); // same instant
    const expected = [...ids].sort().reverse();
    const p1 = await f.call('GET', '/v1/broadcasts?limit=2');
    expect(p1.body.data.map((x: { id: string }) => x.id)).toEqual(expected.slice(0, 2));
    const p2 = await f.call('GET', `/v1/broadcasts?limit=2&cursor=${p1.body.next_cursor}`);
    expect(p2.body.data.map((x: { id: string }) => x.id)).toEqual(expected.slice(2));
    expect(p2.body.next_cursor).toBeNull();
  });

  it('filters by status: live, interrupted, ended', async () => {
    const live = await f.create();
    const gone = await f.create();
    const ended = await f.create();
    const liveBc = (await f.publish(live)).body.broadcast_id;
    const goneBc = (await f.publish(gone)).body.broadcast_id;
    await f.disconnect(gone);
    const endedBc = (await f.publish(ended)).body.broadcast_id;
    await f.call('POST', `/v1/live-streams/${ended.id}/terminate`);
    const ids = async (status: string) =>
      (await f.call('GET', `/v1/broadcasts?status=${status}`)).body.data.map(
        (x: { id: string }) => x.id,
      );
    expect(await ids('live')).toEqual([liveBc]);
    expect(await ids('interrupted')).toEqual([goneBc]);
    expect(await ids('ended')).toEqual([endedBc]);
    const both = await f.call('GET', `/v1/broadcasts?status=ended&live_stream_id=${live.id}`);
    expect(both.body.data).toEqual([]);
  });

  it('pages with limit and cursor over more broadcasts than the page size', async () => {
    const s = await f.create();
    const created: string[] = [];
    for (let i = 0; i < 25; i++) created.push(await oneEnded(s));
    const expected = [...created].reverse();

    // Default page size is 20.
    const first = await f.call('GET', '/v1/broadcasts');
    expect(first.body.data).toHaveLength(20);
    expect(typeof first.body.next_cursor).toBe('string');
    const second = await f.call('GET', `/v1/broadcasts?cursor=${first.body.next_cursor}`);
    expect(second.body.data).toHaveLength(5);
    expect(second.body.next_cursor).toBeNull();
    expect([...first.body.data, ...second.body.data].map((b: { id: string }) => b.id)).toEqual(
      expected,
    );

    // limit=10 gives pages of 10, 10, 5; the last page has no cursor.
    const seen: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await f.call(
        'GET',
        `/v1/broadcasts?limit=10${cursor ? `&cursor=${cursor}` : ''}`,
      );
      expect(res.status).toBe(200);
      seen.push(...res.body.data.map((b: { id: string }) => b.id));
      cursor = res.body.next_cursor;
      pages++;
    } while (cursor);
    expect(pages).toBe(3);
    expect(seen).toEqual(expected);

    // Exactly one full page: no cursor.
    expect((await f.call('GET', '/v1/broadcasts?limit=25')).body.next_cursor).toBeNull();
    expect((await f.call('GET', '/v1/broadcasts?limit=24')).body.next_cursor).not.toBeNull();
  });

  it('uses a base64url cursor of the last (created_at in µs, id)', async () => {
    const s = await f.create();
    await oneEnded(s);
    const last = await oneEnded(s);
    const res = await f.call('GET', '/v1/broadcasts?limit=1');
    expect(Buffer.from(res.body.next_cursor, 'base64url').toString()).toBe(
      `${(T0 + 2000) * 1000}:${last}`,
    );
  });

  it('answers 400 problem+json for a bad status', async () => {
    for (const q of ['status=starting', 'status=aborted', 'status=', 'status=LIVE']) {
      isProblem(await f.call('GET', `/v1/broadcasts?${q}`), 400);
    }
  });

  it('answers 400 problem+json for a bad limit', async () => {
    for (const q of ['limit=0', 'limit=101', 'limit=-1', 'limit=abc', 'limit=', 'limit=1.5']) {
      isProblem(await f.call('GET', `/v1/broadcasts?${q}`), 400);
    }
    expect((await f.call('GET', '/v1/broadcasts?limit=1')).status).toBe(200);
    expect((await f.call('GET', '/v1/broadcasts?limit=100')).status).toBe(200);
  });

  it('answers 400 problem+json for a bad cursor, unknown or repeated parameters', async () => {
    for (const q of ['cursor=!!', 'cursor=bm8tY29sb24', 'cursor=', 'foo=1', 'limit=1&limit=2']) {
      isProblem(await f.call('GET', `/v1/broadcasts?${q}`), 400);
    }
  });
});
