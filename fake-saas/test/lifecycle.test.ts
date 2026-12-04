import { beforeEach, describe, expect, it } from 'vitest';
import { makeFake, isProblem, T0, type Fake } from './helpers.js';

let f: Fake;
beforeEach(async () => {
  f = await makeFake();
});

const iso = (ms: number) => new Date(ms).toISOString();
const stream = async (id: string) => (await f.call('GET', `/v1/live-streams/${id}`)).body;
const broadcast = async (id: string) => (await f.call('GET', `/v1/broadcasts/${id}`)).body;

describe('publish', () => {
  it('starts a live broadcast and makes the stream active', async () => {
    const s = await f.create();
    const res = await f.publish(s);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ live_stream_id: s.id, broadcast_id: expect.stringMatching(/^bc_/) });
    const after = await stream(s.id);
    expect(after.status).toBe('active');
    expect(after.current_broadcast_id).toBe(res.body.broadcast_id);
    expect((await broadcast(res.body.broadcast_id)).status).toBe('live');
  });

  it('joins the open broadcast when published again', async () => {
    const s = await f.create();
    const a = (await f.publish(s)).body.broadcast_id;
    expect((await f.publish(s)).body.broadcast_id).toBe(a);
  });

  it('answers 403 problem+json for an unknown key', async () => {
    isProblem(await f.raw('POST', '/_fake/publish', { stream_key: 'nxsk_unknown' }), 403);
  });

  it('answers 400 problem+json without a stream_key', async () => {
    isProblem(await f.raw('POST', '/_fake/publish', {}), 400);
    isProblem(await f.raw('POST', '/_fake/publish'), 400);
  });

  it('needs no API key', async () => {
    const s = await f.create();
    const res = await f.raw('POST', '/_fake/publish', { stream_key: s.stream_key });
    expect(res.status).toBe(200);
  });
});

describe('disconnect and the reconnect window', () => {
  it('moves live → interrupted; the stream stays active', async () => {
    const s = await f.create({ reconnect_window_secs: 30 });
    const bc = (await f.publish(s)).body.broadcast_id;
    f.advance(5);
    const res = await f.disconnect(s);
    expect(res.status).toBe(200);
    expect(res.body.broadcast_id).toBe(bc);
    const b = await broadcast(bc);
    expect(b.status).toBe('interrupted');
    expect(b.ended_at).toBeNull();
    const after = await stream(s.id);
    expect(after.status).toBe('active');
    expect(after.current_broadcast_id).toBe(bc);
  });

  it('a publish inside the window rejoins the same broadcast', async () => {
    const s = await f.create({ reconnect_window_secs: 30 });
    const bc = (await f.publish(s)).body.broadcast_id;
    await f.disconnect(s);
    f.advance(29.9);
    expect((await broadcast(bc)).status).toBe('interrupted');
    expect((await f.publish(s)).body.broadcast_id).toBe(bc);
    const b = await broadcast(bc);
    expect(b.status).toBe('live');
    expect(b.started_at).toBe(iso(T0));
    // A later disconnect starts a new window.
    f.advance(100);
    await f.disconnect(s);
    f.advance(29);
    expect((await broadcast(bc)).status).toBe('interrupted');
  });

  it('the broadcast ends after the window: grace_expired, ended_at = disconnect time', async () => {
    const s = await f.create({ reconnect_window_secs: 30 });
    const bc = (await f.publish(s)).body.broadcast_id;
    f.advance(10);
    await f.disconnect(s);
    f.advance(30);
    const b = await broadcast(bc);
    expect(b.status).toBe('ended');
    expect(b.end_reason).toBe('grace_expired');
    expect(b.ended_at).toBe(iso(T0 + 10_000));
    const after = await stream(s.id);
    expect(after.status).toBe('idle');
    expect(after.current_broadcast_id).toBe(bc);
    // The next publish is a new broadcast.
    const next = (await f.publish(s)).body.broadcast_id;
    expect(next).not.toBe(bc);
    expect((await stream(s.id)).current_broadcast_id).toBe(next);
  });

  it('is settled lazily on every access, whichever route reads first', async () => {
    const s = await f.create({ reconnect_window_secs: 5 });
    const bc = (await f.publish(s)).body.broadcast_id;
    await f.disconnect(s);
    f.advance(60);
    const list = await f.call('GET', '/v1/broadcasts?status=ended');
    expect(list.body.data.map((b: { id: string }) => b.id)).toEqual([bc]);
    expect((await f.call('GET', '/v1/broadcasts?status=interrupted')).body.data).toEqual([]);
  });

  it('a window of 0 ends the broadcast at once', async () => {
    const s = await f.create({ reconnect_window_secs: 0 });
    const bc = (await f.publish(s)).body.broadcast_id;
    f.advance(3);
    await f.disconnect(s);
    const b = await broadcast(bc);
    expect(b.status).toBe('ended');
    expect(b.end_reason).toBe('grace_expired');
    expect(b.ended_at).toBe(iso(T0 + 3000));
    expect((await stream(s.id)).status).toBe('idle');
    expect((await f.publish(s)).body.broadcast_id).not.toBe(bc);
  });

  it('answers 404 for an unknown key and 409 when nothing is live', async () => {
    const s = await f.create();
    isProblem(await f.raw('POST', '/_fake/disconnect', { stream_key: 'nxsk_unknown' }), 404);
    isProblem(await f.disconnect(s), 409); // never published
    await f.publish(s);
    expect((await f.disconnect(s)).status).toBe(200);
    isProblem(await f.disconnect(s), 409); // already interrupted
    isProblem(await f.raw('POST', '/_fake/disconnect', {}), 400);
  });
});

describe('terminate', () => {
  it('ends the open broadcast as terminated; the next publish is a new broadcast', async () => {
    const s = await f.create();
    const bc = (await f.publish(s)).body.broadcast_id;
    f.advance(7);
    const res = await f.call('POST', `/v1/live-streams/${s.id}/terminate`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('idle');
    expect(res.body.current_broadcast_id).toBe(bc);
    const b = await broadcast(bc);
    expect(b.status).toBe('ended');
    expect(b.end_reason).toBe('terminated');
    expect(b.ended_at).toBe(iso(T0 + 7000));
    const next = (await f.publish(s)).body.broadcast_id;
    expect(next).not.toBe(bc);
    expect((await broadcast(next)).status).toBe('live');
    expect((await stream(s.id)).current_broadcast_id).toBe(next);
  });

  it('also ends an interrupted broadcast at once', async () => {
    const s = await f.create();
    const bc = (await f.publish(s)).body.broadcast_id;
    await f.disconnect(s);
    await f.call('POST', `/v1/live-streams/${s.id}/terminate`);
    const b = await broadcast(bc);
    expect(b.status).toBe('ended');
    expect(b.end_reason).toBe('terminated');
  });
});

describe('disable and enable', () => {
  it('disable ends the broadcast (channel_disabled) and denies publishes until enable', async () => {
    const s = await f.create();
    const bc = (await f.publish(s)).body.broadcast_id;
    const res = await f.call('POST', `/v1/live-streams/${s.id}/disable`);
    expect(res.body.enabled).toBe(false);
    expect(res.body.status).toBe('idle');
    const b = await broadcast(bc);
    expect(b.status).toBe('ended');
    expect(b.end_reason).toBe('channel_disabled');
    isProblem(await f.publish(s), 403);
    isProblem(await f.publish(s), 403);
    await f.call('POST', `/v1/live-streams/${s.id}/enable`);
    const again = await f.publish(s);
    expect(again.status).toBe(200);
    expect(again.body.broadcast_id).not.toBe(bc);
  });

  it('a publish is also denied when disabled before the first broadcast', async () => {
    const s = await f.create();
    await f.call('POST', `/v1/live-streams/${s.id}/disable`);
    isProblem(await f.publish(s), 403);
  });
});

describe('reset-stream-key', () => {
  it('denies the old key and accepts the new one', async () => {
    const s = await f.create();
    const reset = await f.call('POST', `/v1/live-streams/${s.id}/reset-stream-key`);
    isProblem(await f.publish(s), 403);
    expect((await f.publish(reset.body)).status).toBe(200);
  });

  it('keeps the current connection running', async () => {
    const s = await f.create();
    const bc = (await f.publish(s)).body.broadcast_id;
    await f.call('POST', `/v1/live-streams/${s.id}/reset-stream-key`);
    expect((await broadcast(bc)).status).toBe('live');
    expect((await stream(s.id)).status).toBe('active');
  });
});
