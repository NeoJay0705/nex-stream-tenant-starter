import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSaasClient, SaasError, type SaasClient } from '../src/saas/index.js';
import { FAKE_API_KEY, startFake, type FakeSaasHandle } from './helpers.js';

let fake: FakeSaasHandle;
let client: SaasClient;
beforeAll(async () => {
  fake = await startFake();
  client = createSaasClient({ baseUrl: fake.url, apiKey: FAKE_API_KEY });
});
afterAll(async () => {
  await fake.close();
});

async function failure(promise: Promise<unknown>): Promise<SaasError> {
  try {
    await promise;
  } catch (err) {
    expect(err).toBeInstanceOf(SaasError);
    return err as SaasError;
  }
  throw new Error('expected the call to fail');
}

describe('SaaS client', () => {
  it('maps the S1 routes the backend uses', async () => {
    const created = await client.createLiveStream({
      renditions: 'abr',
      reconnect_window_secs: 90,
    });
    expect(created).toMatchObject({
      renditions: 'abr',
      reconnect_window_secs: 90,
      enabled: true,
      status: 'idle',
      ingest_url: 'rtmps://ingest-abr.example.com/live',
    });
    expect(created.stream_key).toMatch(/^nxsk_/);
    expect(await client.getLiveStream(created.id)).toEqual(created);

    const patched = await client.setRenditions(created.id, 'source_only');
    expect(patched.ingest_url).toBe('rtmps://ingest.example.com/live');
    const reset = await client.resetStreamKey(created.id);
    expect(reset.stream_key).not.toBe(created.stream_key);
    expect((await client.disable(created.id)).enabled).toBe(false);
    expect((await client.enable(created.id)).enabled).toBe(true);
    expect((await client.terminate(created.id)).current_broadcast_id).toBeNull();

    const pub = await fake.publish(reset.stream_key);
    expect(pub.status).toBe(200);
    const live = await client.listBroadcasts({
      liveStreamId: created.id,
      status: 'live',
      limit: 5,
    });
    expect(live.next_cursor).toBeNull();
    expect(live.data.map((b) => b.id)).toEqual([pub.body.broadcast_id]);
    expect(await client.getBroadcast(pub.body.broadcast_id)).toMatchObject({
      live_stream_id: created.id,
      status: 'live',
    });
    await client.terminate(created.id);
    const ended = await client.listBroadcasts({ status: 'ended' });
    expect(ended.data.some((b) => b.id === pub.body.broadcast_id)).toBe(true);

    await client.deleteLiveStream(created.id);
    const gone = await failure(client.getLiveStream(created.id));
    expect(gone).toMatchObject({ kind: 'http', status: 404 });
    expect(gone.problem).toMatchObject({ title: 'Not Found' });
    expect((await failure(client.deleteLiveStream(created.id))).status).toBe(404);
  });

  it('sends the API key as a Bearer token, and a wrong key gives 401 without leaking it', async () => {
    const bad = createSaasClient({ baseUrl: fake.url, apiKey: 'wrong-secret-key' });
    const err = await failure(bad.getBroadcast('bc_x'));
    expect(err.status).toBe(401);
    expect(err.message).not.toContain('wrong-secret-key');
    expect(JSON.stringify(err.toLog())).not.toContain('wrong-secret-key');
  });

  it('turns 4xx and 5xx into SaasError with the status and the problem code', async () => {
    await fake.fault('unavailable');
    try {
      const err = await failure(client.listBroadcasts());
      expect(err).toMatchObject({ kind: 'http', status: 503 });
      expect(err.toLog()).toMatchObject({ saasStatus: 503 });
    } finally {
      await fake.fault('none');
    }
    const bad = await failure(client.listBroadcasts({ limit: 1000 }));
    expect(bad.status).toBe(400);
  });

  it('times out after the configured time and reports a network failure', async () => {
    const hangs: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason as Error));
      });
    const slow = createSaasClient({
      baseUrl: fake.url,
      apiKey: FAKE_API_KEY,
      timeoutMs: 50,
      fetch: hangs,
    });
    expect(await failure(slow.getLiveStream('ch_x'))).toMatchObject({
      kind: 'timeout',
      status: null,
    });
    const closed = createSaasClient({ baseUrl: 'http://127.0.0.1:1', apiKey: FAKE_API_KEY });
    expect(await failure(closed.getLiveStream('ch_x'))).toMatchObject({
      kind: 'network',
      status: null,
    });
  });

  it('rejects a 2xx answer that is not the S1 shape', async () => {
    const odd: typeof fetch = () =>
      Promise.resolve(new Response(JSON.stringify({ id: 1 }), { status: 200 }));
    const c = createSaasClient({ baseUrl: fake.url, apiKey: FAKE_API_KEY, fetch: odd });
    expect(await failure(c.getLiveStream('ch_x'))).toMatchObject({ kind: 'invalid_response' });
    expect(await failure(c.listBroadcasts())).toMatchObject({ kind: 'invalid_response' });
  });
});
