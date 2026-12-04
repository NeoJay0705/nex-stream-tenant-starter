import { beforeEach, describe, expect, it } from 'vitest';
import { makeFake, isProblem, BASE_URL, T0, type Fake } from './helpers.js';

let f: Fake;
beforeEach(async () => {
  f = await makeFake();
});

const ID = /^ch_[0-9A-Za-z]{22}$/;

describe('POST /v1/live-streams', () => {
  it('creates with defaults (201) and every documented field', async () => {
    const res = await f.call('POST', '/v1/live-streams', {});
    expect(res.status).toBe(201);
    expect(res.headers['content-type']).toMatch(/^application\/json/);
    const s = res.body;
    expect(Object.keys(s).sort()).toEqual(
      [
        'id',
        'playback_id',
        'playback_url',
        'ingest_url',
        'stream_key',
        'renditions',
        'reconnect_window_secs',
        'enabled',
        'status',
        'current_broadcast_id',
        'created_at',
      ].sort(),
    );
    expect(s.id).toMatch(ID);
    expect(s.playback_id).toMatch(/^[0-9A-Za-z]{24}$/);
    expect(s.playback_url).toBe(`${BASE_URL}/${s.playback_id}.m3u8`);
    expect(s.ingest_url).toBe('rtmps://ingest.example.com/live');
    expect(s.stream_key).toMatch(/^nxsk_[0-9A-Za-z]{40}$/);
    expect(s.renditions).toBe('source_only');
    expect(s.reconnect_window_secs).toBe(60);
    expect(s.enabled).toBe(true);
    expect(s.status).toBe('idle');
    expect(s.current_broadcast_id).toBeNull();
    expect(s.created_at).toBe(new Date(T0).toISOString());
  });

  it('accepts an empty body and applies abr and the reconnect window', async () => {
    const res = await f.call('POST', '/v1/live-streams');
    expect(res.status).toBe(201);
    const abr = await f.create({ renditions: 'abr', reconnect_window_secs: 0 });
    expect(abr.renditions).toBe('abr');
    expect(abr.ingest_url).toBe('rtmps://ingest-abr.example.com/live');
    expect(abr.reconnect_window_secs).toBe(0);
    expect((await f.create({ reconnect_window_secs: 1800 })).reconnect_window_secs).toBe(1800);
  });

  it('answers 400 problem+json for unknown fields and invalid values', async () => {
    for (const body of [
      { nope: 1 },
      { renditions: 'hd' },
      { renditions: 5 },
      { reconnect_window_secs: -1 },
      { reconnect_window_secs: 1801 },
      { reconnect_window_secs: 1.5 },
      { reconnect_window_secs: '60' },
      [],
      'text',
    ]) {
      isProblem(await f.call('POST', '/v1/live-streams', JSON.stringify(body)), 400);
    }
  });

  it('answers 400 problem+json for malformed JSON, whatever the content type', async () => {
    for (const contentType of ['application/json', 'text/plain']) {
      const res = await f.raw('POST', '/v1/live-streams', '{not json', {
        authorization: 'Bearer test-api-key',
        'content-type': contentType,
      });
      isProblem(res, 400);
    }
    const res = await f.raw('POST', '/v1/live-streams', '{not json', {
      authorization: 'Bearer test-api-key',
    });
    isProblem(res, 400);
  });
});

describe('GET /v1/live-streams/{id}', () => {
  it('returns the live stream', async () => {
    const s = await f.create();
    const res = await f.call('GET', `/v1/live-streams/${s.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(s);
  });

  it('answers 404 problem+json for unknown and malformed ids', async () => {
    isProblem(await f.call('GET', '/v1/live-streams/ch_aaaaaaaaaaaaaaaaaaaaaa'), 404);
    isProblem(await f.call('GET', '/v1/live-streams/nope'), 404);
  });

  it('does not implement the list route', async () => {
    isProblem(await f.call('GET', '/v1/live-streams'), 404);
  });
});

describe('PATCH /v1/live-streams/{id}', () => {
  it('changes renditions and with them the ingest_url', async () => {
    const s = await f.create();
    const res = await f.call('PATCH', `/v1/live-streams/${s.id}`, { renditions: 'abr' });
    expect(res.status).toBe(200);
    expect(res.body.renditions).toBe('abr');
    expect(res.body.ingest_url).toBe('rtmps://ingest-abr.example.com/live');
    expect(res.body.stream_key).toBe(s.stream_key);
    const back = await f.call('PATCH', `/v1/live-streams/${s.id}`, { renditions: 'source_only' });
    expect(back.body.ingest_url).toBe('rtmps://ingest.example.com/live');
    expect((await f.call('GET', `/v1/live-streams/${s.id}`)).body.ingest_url).toBe(
      'rtmps://ingest.example.com/live',
    );
  });

  it('accepts an empty patch and rejects unknown fields, including reconnect_window_secs', async () => {
    const s = await f.create();
    expect((await f.call('PATCH', `/v1/live-streams/${s.id}`, {})).body).toEqual(s);
    isProblem(await f.call('PATCH', `/v1/live-streams/${s.id}`, { enabled: false }), 400);
    isProblem(await f.call('PATCH', `/v1/live-streams/${s.id}`, { reconnect_window_secs: 5 }), 400);
    isProblem(await f.call('PATCH', `/v1/live-streams/${s.id}`, { renditions: 'x' }), 400);
  });

  it('answers 404 for an unknown id', async () => {
    isProblem(
      await f.call('PATCH', '/v1/live-streams/ch_aaaaaaaaaaaaaaaaaaaaaa', { renditions: 'abr' }),
      404,
    );
  });
});

describe('DELETE /v1/live-streams/{id}', () => {
  it('answers 204, then 404 on every route of the stream', async () => {
    const s = await f.create();
    const res = await f.call('DELETE', `/v1/live-streams/${s.id}`);
    expect(res.status).toBe(204);
    expect(res.raw).toBe('');
    for (const [method, suffix] of [
      ['GET', ''],
      ['PATCH', ''],
      ['DELETE', ''],
      ['POST', '/reset-stream-key'],
      ['POST', '/enable'],
      ['POST', '/disable'],
      ['POST', '/terminate'],
    ] as const) {
      isProblem(await f.call(method, `/v1/live-streams/${s.id}${suffix}`, {}), 404);
    }
  });

  it('ends the open broadcast with channel_deleted and denies publishes', async () => {
    const s = await f.create();
    const bc = (await f.publish(s)).body.broadcast_id;
    expect((await f.call('DELETE', `/v1/live-streams/${s.id}`)).status).toBe(204);
    const ended = await f.call('GET', `/v1/broadcasts/${bc}`);
    expect(ended.body.status).toBe('ended');
    expect(ended.body.end_reason).toBe('channel_deleted');
    expect((await f.publish(s)).status).toBe(403);
  });
});

describe('actions', () => {
  it('reset-stream-key: 200 with a new key, id and the rest unchanged', async () => {
    const s = await f.create();
    const res = await f.call('POST', `/v1/live-streams/${s.id}/reset-stream-key`);
    expect(res.status).toBe(200);
    expect(res.body.stream_key).toMatch(/^nxsk_[0-9A-Za-z]{40}$/);
    expect(res.body.stream_key).not.toBe(s.stream_key);
    expect({ ...res.body, stream_key: s.stream_key }).toEqual(s);
  });

  it('enable and disable: 200 with `enabled` toggled', async () => {
    const s = await f.create();
    const off = await f.call('POST', `/v1/live-streams/${s.id}/disable`);
    expect(off.status).toBe(200);
    expect(off.body.enabled).toBe(false);
    expect(off.body.status).toBe('idle');
    const on = await f.call('POST', `/v1/live-streams/${s.id}/enable`);
    expect(on.status).toBe(200);
    expect(on.body.enabled).toBe(true);
  });

  it('terminate and disable with no open broadcast still answer 200', async () => {
    const s = await f.create();
    const t = await f.call('POST', `/v1/live-streams/${s.id}/terminate`);
    expect(t.status).toBe(200);
    expect(t.body.status).toBe('idle');
    expect(t.body.current_broadcast_id).toBeNull();
    expect((await f.call('POST', `/v1/live-streams/${s.id}/disable`)).status).toBe(200);
    // Idempotent.
    expect((await f.call('POST', `/v1/live-streams/${s.id}/disable`)).status).toBe(200);
    expect((await f.call('POST', `/v1/live-streams/${s.id}/terminate`)).status).toBe(200);
  });

  it('answers 404 for an unknown id', async () => {
    for (const a of ['reset-stream-key', 'enable', 'disable', 'terminate']) {
      isProblem(await f.call('POST', `/v1/live-streams/ch_aaaaaaaaaaaaaaaaaaaaaa/${a}`), 404);
    }
  });
});
