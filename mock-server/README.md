# Mock server

Stateful, in-memory mock of the starter backend. It implements every operation of
[`api/openapi.yaml`](../api/openapi.yaml) (base path `/v1`) so that the web and Flutter clients
can be built and tested against the contract only. The real backend replaces it later.

- Every JSON request is validated against the contract (invalid → `400` problem
  `validation_failed` with `errors[]`).
- Every JSON response is validated against the contract with Ajv (OpenAPI `nullable` honored).
  A mismatch returns a `500` problem (`internal_error`) and is logged.
- Unknown `/v1` routes return a `404` problem.
- State lives in memory; a restart (or `POST /dev/reset`) restores the seed.
- Iteration 2 adds replays, rewind (DVR), search, chat tokens and chat moderation over REST, and plays
  the SaaS chat service in the same process: the WebSocket `/chat/ws`, the chat replay route
  `/chat/replays/{id}/messages` and simulated chatters (contract: `api/chat-protocol.md` and
  `api/chat-protocol.schema.json`, outside `/v1`).

## Run

Requires Node 22, pnpm and FFmpeg (only to generate the demo HLS segments).

```sh
pnpm install
pnpm --filter mock-server dev     # generates segments if missing, then runs with watch
pnpm --filter mock-server start   # same without watch (use this for E2E runs)
```

The server listens on `0.0.0.0:4010`. Open <http://localhost:4010/dev> for the dev page.

## Scripts

| Script                                | What it does                                                          |
| ------------------------------------- | --------------------------------------------------------------------- |
| `pnpm --filter mock-server dev`       | `scripts/gen-test-hls.sh --if-missing`, then `tsx watch src/index.ts` |
| `pnpm --filter mock-server start`     | `scripts/gen-test-hls.sh --if-missing`, then `tsx src/index.ts`       |
| `pnpm --filter mock-server gen:hls`   | Regenerates the HLS segments (`mock-server/media/hls/`, gitignored)   |
| `pnpm --filter mock-server test`      | Vitest (`fastify.inject`, real WebSocket for chat, `MOCK_DRIFT=0`)    |
| `pnpm --filter mock-server typecheck` | `tsc --noEmit`                                                        |
| `pnpm --filter mock-server lint`      | ESLint and Prettier check                                             |

From the repository root, `pnpm lint`, `pnpm typecheck` and `pnpm test` run across all packages.

## Environment variables

| Variable                   | Default                 | Meaning                                                                                |
| -------------------------- | ----------------------- | -------------------------------------------------------------------------------------- |
| `PORT`                     | `4010`                  | Listen port (host is always `0.0.0.0`)                                                 |
| `WEB_ORIGIN`               | `http://localhost:5173` | Origin of the mail links: `${WEB_ORIGIN}/verify-email?token=…`, `/reset-password`      |
| `COOKIE_SECURE`            | unset                   | `1` adds `Secure` to the `sid` cookie (off by default: `http://localhost`)             |
| `MOCK_FAIL_CHANNEL_CREATE` | unset                   | `1` keeps new channels in `preparing` forever                                          |
| `MOCK_DRIFT`               | on                      | `0` stops the 10 s drift of simulated viewer counts and the simulated chatters (tests) |
| `MOCK_HLS_URL`             | unset                   | Overrides the live `playback_url` (and `rewind` becomes `false`); replays stay local   |
| `LOG_LEVEL`                | `info`                  | Fastify (pino) log level                                                               |

## Demo accounts

All emails use `example.com`; the password of every seeded account is `Demo-Pass-1234`
(fake credentials, in-memory only).

| Account                                                            | Role / state                                                      |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| `operator@example.com`                                             | operator (no handle, no channel)                                  |
| `unverified@example.com` (`@newbie`)                               | user, email not verified; its verification mail is in the mailbox |
| `streamer@example.com` (`@streamer`)                               | verified user, offline channel, two past broadcasts               |
| `aurora`, `pixel_pete`, `chef_mia`, `lofi_luna` `@example.com`     | demo channels, **live**, simulated viewers 5–2000                 |
| `trail_ben`, `synth_sam`, `quiet_kai`, `retro_rita` `@example.com` | demo channels, offline                                            |

**Replays and chat (seed)**: every seeded channel (`streamer` and the eight demo channels) has 2 or 3
`ready` replays of 20–60 minutes, each with 24–40 stored chat messages whose `offset_ms` are spread over
the duration (posted by the seeded accounts). The live channels record (`save_replays: true`) except
`lofi_luna`, which plays without rewind.

## Behavior notes

- **Sessions**: opaque and server-side. `session_transport: cookie` sets `sid`
  (`HttpOnly; SameSite=Lax`, `Secure` only with `COOKIE_SECURE=1`); `token` returns a token for
  `Authorization: Bearer`. Suspend, password reset and logout revoke sessions; a password change
  revokes the other sessions.
- **Passwords** are hashed with `crypto.scrypt`.
- **Channel creation**: a channel is `preparing` for 2 s (real time) after the email is verified.
  Stream-key routes return `409 channel_preparing`, the public channel `404`.
- **Tokens**: verification links 24 h, reset links 1 h, single use; they use the mock clock.
- **Ingest URLs**: `rtmps://ingest.example.com/live` (`source_only`),
  `rtmps://ingest-abr.example.com/live` (`abr`). Stream key: `nxsk_` + 40 base62 characters.
- **Viewer count**: distinct `viewer_id` heartbeats in the last 35 s (mock clock) plus the simulated
  viewers of seeded channels; `0` unless the channel is live or reconnecting.
- **Live list** (`GET /v1/channels/live`): channels with status `live` or `reconnecting` (the session is still open).
- **Features** (`GET /v1/features`): always `{"replays_and_chat": true}`.
- **Disable / suspend** end a live broadcast. A broadcast is not resumed by enable / unsuspend.
- **Covers**: `PUT /v1/me/channel/cover`, JPEG/PNG/WebP by magic bytes, at most 5 MB, kept in
  memory and served at `/media/covers/{id}` (`cover_url` is that relative path).
- **Playback** (E6): one timeline on the mock clock. Segment `k = floor(mockNow / 2 s)` is file
  `seg_(k mod 20).ts` (made by `scripts/gen-test-hls.sh`: H.264 + AAC test pattern and tone, 20
  segments), with `EXT-X-DISCONTINUITY` on each wrap. The mock clock is the real clock plus the
  offset of `POST /dev/clock`, so playback moves with real time. Playlists reference segments as
  `../seg_NNN.ts` (served at `/media/hls/{file}`). Without segments the playlists answer `503`.
  - `/media/hls/live/{handle}.m3u8`: the last 6 segments, no `EXT-X-ENDLIST`. Any existing, non-preparing
    channel, live or not.
  - `/media/hls/dvr/{handle}.m3u8`: from `max(broadcast start, now − 30 min)` to now, at least 6
    segments, no `EXT-X-ENDLIST`. Only while the current broadcast is recorded; otherwise `404`.
  - `/media/hls/replays/{id}.m3u8`: VOD (`EXT-X-PLAYLIST-TYPE:VOD`, `EXT-X-ENDLIST`) of `duration_secs`
    (sum of `EXTINF`); `ready` replays only, deleted or unknown → `404`.
  - Media routes do not check disabled channels.
  - `playback_url` of a live or reconnecting channel is the DVR URL when the current broadcast is
    recorded (and `rewind` is `true`), else the live URL. With `MOCK_HLS_URL` set it is that URL and
    `rewind` is `false`. `playback_url` of a replay is always the local VOD URL.
- **Replays** (E7): when a recorded broadcast of at least 2 s ends, a replay is created `processing`
  and turns `ready` 5 s later on the mock clock (evaluated on access; `POST /dev/clock` moves it).
  `failed` is only set through the dev route. `duration_secs` is the broadcast length rounded down to a
  whole number of 2 s segments. The title is a snapshot at the broadcast start. A broadcast shorter
  than 2 s has no replay (`Broadcast.replay: null`).
- **`save_replays`** (default `true`, `GET`/`PATCH /v1/me/channel`) is read when a broadcast starts; a
  change does not affect the running broadcast.
- **Chat state**: messages are stored per broadcast with `offset_ms`; a non-recorded broadcast (or one
  without a replay) drops its messages when it ends. Bans are per room. Chat tokens
  (`POST /v1/channels/{handle}/chat-token`, optional session) live 5 min on the mock clock and carry the
  channel, user id (null for a guest), display name and role.
- **Chat WebSocket** (`/chat/ws`, `@fastify/websocket`; `api/chat-protocol.md` sections 1–5): the first
  frame must be `auth {token}` (the token of `POST /v1/channels/{handle}/chat-token`) within 10 s (real
  time), else close `4002`. Unknown token, unavailable channel (unknown, preparing, disabled, owner
  suspended, deleted) or deleted user → `4003`; expired token → `4001`. Then `hello` (room state,
  `can_post` and its reason, up to 50 latest messages of the current broadcast). A `post` is checked in
  the order `room_closed`, `not_allowed`, `empty`/`too_long`, `rate_limited` (1 post/s per user on the
  mock clock, `retry_after_ms`); a stored message is sent to every socket of the room, the sender
  included. Pushes: `deleted` (owner deletes a message), `permissions` (ban or unban), `room` (live
  state change, end-broadcast, disable/enable, suspend/unsuspend), `user_messages_deleted` and `4003`
  closes (account deletion). The token is checked on every frame and by a 1 s sweep on the mock clock;
  `POST /dev/clock` also sweeps at once, so advancing 5 minutes closes the socket with `4001`. Malformed
  or unknown frames and a second `auth` after `hello` are ignored.
  - Every outgoing frame is validated with Ajv (`ajv/dist/2020`) against
    `api/chat-protocol.schema.json`; a mismatch is logged and the socket closes with `1011` (the frame
    is not sent).
  - **Chat replay** (`GET /chat/replays/{id}/messages?from_ms=&limit=`, `from_ms` ≥ 0 default 0,
    `limit` 1–200 default 100): ordered by `offset_ms` then id; `next_from_ms` is inclusive and a page
    ends after the last message sharing its final `offset_ms`. `400 validation_failed` for invalid
    parameters (checked first), `404 not_found` for an unknown, deleted, not-`ready` replay, a disabled
    channel or a suspended owner; problem+json like `/v1`. The response is validated against
    `ChatReplayResponse` (a mismatch is a logged `500` problem).
  - **Simulated chatters**: unless `MOCK_DRIFT=0`, every second each seeded live room posts a message
    with probability 1/4 (about one per 4 s) from a random seeded account (not banned, not suspended;
    the room owner posts as `streamer`). They stop when the room closes.
  - **`/dev/reset`** closes every chat socket (also those that have not authenticated) with `1012`,
    restores the seed and restarts the chatters.
- **Hidden**: a disabled channel or suspended owner → `404` on the public replay routes and on
  `chat-token`.
- **Cascades**: account deletion removes the channel's replays, its room's messages, the user's messages in
  other rooms and the user's ban entries; deleting a replay removes its messages.
- **Search** (`GET /v1/search/channels?q=`): case-insensitive substring over handle, display name and the
  stored title; `q` is trimmed and must have 2–50 characters (else `400`). Excludes `preparing` and
  disabled channels. `live`/`reconnecting` first by viewers, then offline by handle; at most 50.
- **Paging**: public replays, own replays and banned users use opaque keyset cursors, 20 per page; an
  invalid cursor is `400`.
- **Reserved handle**: `live` → `409 handle_taken` at sign-up.

## Dev routes (outside the contract)

| Route                               | Purpose                                                                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /dev`                          | HTML page: buttons per channel and per replay, mailbox with clickable links, clock, reset                                                                     |
| `GET /dev/mailbox`                  | JSON list `{to, kind: verify\|reset, link, token, sent_at}`                                                                                                   |
| `GET /dev/channels`                 | JSON list `{handle, status, viewer_count}`                                                                                                                    |
| `GET /dev/replays`                  | JSON list `{id, handle, state}`                                                                                                                               |
| `POST /dev/replays/{id}/state`      | `{state: ready\|failed}` sets the replay state (`404` unknown, `400` other values)                                                                            |
| `POST /dev/channels/{handle}/state` | `{state: live\|reconnecting\|offline}`; `409` for disabled or preparing channels                                                                              |
| `POST /dev/clock`                   | `{advance_secs}` advances the mock clock (token expiry, heartbeat window, timestamps; sweeps chat sockets)                                                    |
| `POST /dev/reset`                   | Restores the seed (also resets sessions, mailbox, replays, messages, bans, chat tokens and the mock clock), closes all chat sockets and restarts the chatters |

State transitions: offline → live starts a broadcast (`started_at`, clears `server_url_changed`);
live → reconnecting sets the broadcast `interrupted`; reconnecting → live resumes it; any → offline
ends it (`ended_at`). Anything else (for example offline → reconnecting) is `409`.
