# fake-saas

A fake of the **nex-stream SaaS S1 tenant API**, so the starter backend can be developed and tested
without the SaaS. It follows the S1 design (§4.1 "Conventions": status codes, `problem+json`, lists
and cursors, token bucket) and the S1 handlers, **not** the running SaaS. State is in memory; a
restart forgets everything. The real SaaS is never contacted.

Design: `docs/20261204-2230_tenant-starter-backend-s1_design.md` §3.

## Run

```sh
pnpm --filter fake-saas start   # makes the demo HLS segments if missing (needs ffmpeg), then serves
pnpm --filter fake-saas dev     # same, restarting on changes
pnpm --filter fake-saas gen:hls # (re)make fake-saas/media/hls (gitignored)
pnpm --filter fake-saas test
```

Defaults bind `127.0.0.1:4020`.

| Variable               | Default                                              | Meaning                                    |
| ---------------------- | ---------------------------------------------------- | ------------------------------------------ |
| `PORT`                 | `4020`                                               | Listen port                                |
| `HOST`                 | `127.0.0.1`                                          | Listen address (`0.0.0.0` for a LAN phone) |
| `FAKE_API_KEY`         | `nxs_fake_not-a-real-key-for-local-development-only` | The one accepted Bearer token              |
| `FAKE_PUBLIC_BASE_URL` | `http://localhost:4020`                              | Base of `playback_url`                     |

All values are fake. The controls below have no authentication, which is why the default host is
loopback.

From another workspace package (the backend's tests) import the factory; it runs from TypeScript
source under tsx or vitest:

```ts
import { buildFakeSaas } from 'fake-saas';

const app = buildFakeSaas({
  apiKey: 'test-key',
  publicBaseUrl: 'http://localhost:4020',
  clock: () => now, // epoch ms, default Date.now
  rateLimit: { perSec: 10, burst: 20 }, // the default
  hlsDir: '/path/to/segments', // default fake-saas/media/hls
});
await app.listen({ port: 0, host: '127.0.0.1' });
```

## S1 routes

`Authorization: Bearer <FAKE_API_KEY>` is required (else 401). One token bucket for the key
(default 10 per second, burst 20); when empty: 429 with `Retry-After` (whole seconds, at least 1).
Every error, including JSON parse errors and unknown routes, is `application/problem+json`.

| Route                                                                           | Result                                                                                                                                 |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /v1/live-streams`                                                         | 201; `renditions` `source_only` (default) or `abr`, `reconnect_window_secs` 0–1800 (default 60); unknown fields 400                    |
| `GET /v1/live-streams/{id}`                                                     | 200; unknown or deleted 404                                                                                                            |
| `PATCH /v1/live-streams/{id}`                                                   | only `renditions`; a change changes `ingest_url`; unknown fields 400                                                                   |
| `DELETE /v1/live-streams/{id}`                                                  | 204; ends the broadcast; later 404                                                                                                     |
| `POST /v1/live-streams/{id}/reset-stream-key`, `enable`, `disable`, `terminate` | 200 with the live stream (also with no open broadcast)                                                                                 |
| `GET /v1/broadcasts?live_stream_id=&status=&limit=&cursor=`                     | `{data, next_cursor}`, newest first by `(created_at, id)`; `status` `live`/`interrupted`/`ended`, `limit` 1–100 (default 20), else 400 |
| `GET /v1/broadcasts/{id}`                                                       | 200; unknown 404                                                                                                                       |

Fields: live stream `id` (`ch_…`), `playback_id`, `playback_url`, `ingest_url`, `stream_key`
(`nxsk_…`), `renditions`, `reconnect_window_secs`, `enabled`, `status` (`idle`/`active`),
`current_broadcast_id`, `created_at`; broadcast `id` (`bc_…`), `live_stream_id`, `status`,
`renditions`, `created_at`, `started_at`, `ended_at`, `end_reason` (`terminated`,
`channel_disabled`, `channel_deleted`, `grace_expired`).

`ingest_url` is `rtmps://ingest.example.com/live` (`source_only`) or
`rtmps://ingest-abr.example.com/live` (`abr`).

Broadcast lifecycle (lazy, evaluated against the clock on every access; no timers): a publish starts
a `live` broadcast; a disconnect makes it `interrupted` for `reconnect_window_secs`; a publish
inside the window rejoins the same broadcast; after the window it is `ended` (`grace_expired`,
`ended_at` = disconnect time; window 0 ends at once). `terminate` ends the open broadcast
(`terminated`); `disable` ends it (`channel_disabled`) and denies publishes until `enable`.

## Controls (outside S1, no authentication)

They stand in for an encoder and the engine.

```sh
KEY=$(curl -s -X POST localhost:4020/v1/live-streams \
  -H "Authorization: Bearer $FAKE_API_KEY" -H 'content-type: application/json' \
  -d '{"renditions":"abr"}' | jq -r .stream_key)

# 200 {live_stream_id, broadcast_id}; 403 when the key is unknown or replaced by a reset,
# or the stream is disabled or deleted
curl -s -X POST localhost:4020/_fake/publish -H 'content-type: application/json' \
  -d "{\"stream_key\":\"$KEY\"}"

# live -> interrupted (200); 404 unknown key; 409 when the broadcast is not live
curl -s -X POST localhost:4020/_fake/disconnect -H 'content-type: application/json' \
  -d "{\"stream_key\":\"$KEY\"}"

# every /v1 route answers 503 until the mode is "none"
curl -s -X POST localhost:4020/_fake/fault -H 'content-type: application/json' \
  -d '{"mode":"unavailable"}'
curl -s -X POST localhost:4020/_fake/fault -H 'content-type: application/json' \
  -d '{"mode":"none"}'
```

(`FAKE_API_KEY` is the default key above unless you set the variable.)

## Playback

`GET /<playback_id>.m3u8` is a live sliding playlist (last 6 segments of the looping 20-segment set
made by `scripts/gen-test-hls.sh`, timeline from the clock, `EXT-X-DISCONTINUITY` at each wrap, no
`ENDLIST`) while the broadcast is `live` or `interrupted`; otherwise 404. Segment URIs are relative
(`<playback_id>/seg_NNN.ts`) and served at `/<playback_id>/seg_NNN.ts` (`video/mp2t`), under the
same rule. 503 when the segments are missing (run `pnpm --filter fake-saas gen:hls`).

```sh
ffprobe -v error -show_entries format=format_name "$PLAYBACK_URL"
```

## Known differences from the real SaaS

- Playlist and segments send `Access-Control-Allow-Origin: *`; the real Shield does not (design H6).
- Not implemented on purpose: live stream list (`GET /v1/live-streams`), API key routes,
  `PATCH` of `reconnect_window_secs` (400 as an unknown field).
- One tenant, one API key, in-memory state, no key format check (any string is accepted as
  `FAKE_API_KEY`), `playback_url` from `FAKE_PUBLIC_BASE_URL` (HTTP by default).
- Playback ignores which rendition was published: one demo video for every stream.
- `/_fake/disconnect` also accepts a key replaced by a reset (the connection that used it).
- A body is read as JSON whatever the content type, as S1 does; an empty body means no fields.
