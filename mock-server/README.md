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
| `pnpm --filter mock-server test`      | Vitest (`fastify.inject`, `MOCK_DRIFT=0`)                             |
| `pnpm --filter mock-server typecheck` | `tsc --noEmit`                                                        |
| `pnpm --filter mock-server lint`      | ESLint and Prettier check                                             |

From the repository root, `pnpm lint`, `pnpm typecheck` and `pnpm test` run across all packages.

## Environment variables

| Variable                   | Default                 | Meaning                                                                           |
| -------------------------- | ----------------------- | --------------------------------------------------------------------------------- |
| `PORT`                     | `4010`                  | Listen port (host is always `0.0.0.0`)                                            |
| `WEB_ORIGIN`               | `http://localhost:5173` | Origin of the mail links: `${WEB_ORIGIN}/verify-email?token=…`, `/reset-password` |
| `COOKIE_SECURE`            | unset                   | `1` adds `Secure` to the `sid` cookie (off by default: `http://localhost`)        |
| `MOCK_FAIL_CHANNEL_CREATE` | unset                   | `1` keeps new channels in `preparing` forever                                     |
| `MOCK_DRIFT`               | on                      | `0` stops the 10 s drift of simulated viewer counts (tests)                       |
| `MOCK_HLS_URL`             | unset                   | Overrides `playback_url` of live/reconnecting channels                            |
| `LOG_LEVEL`                | `info`                  | Fastify (pino) log level                                                          |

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
- **Disable / suspend** end a live broadcast. A broadcast is not resumed by enable / unsuspend.
- **Covers**: `PUT /v1/me/channel/cover`, JPEG/PNG/WebP by magic bytes, at most 5 MB, kept in
  memory and served at `/media/covers/{id}` (`cover_url` is that relative path).
- **Playback**: `/media/hls/live.m3u8` is a looping live playlist (real time, 6 × 2 s window, no
  `EXT-X-ENDLIST`, `EXT-X-DISCONTINUITY` on each wrap) over `seg_*.ts` made by
  `scripts/gen-test-hls.sh` (H.264 + AAC test pattern and tone, 20 segments). Without segments it
  answers `503`.

## Dev routes (outside the contract)

| Route                               | Purpose                                                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------- |
| `GET /dev`                          | HTML page: buttons per channel, mailbox with clickable links, clock, reset            |
| `GET /dev/mailbox`                  | JSON list `{to, kind: verify\|reset, link, token, sent_at}`                           |
| `GET /dev/channels`                 | JSON list `{handle, status, viewer_count}`                                            |
| `POST /dev/channels/{handle}/state` | `{state: live\|reconnecting\|offline}`; `409` for disabled or preparing channels      |
| `POST /dev/clock`                   | `{advance_secs}` advances the mock clock (token expiry, heartbeat window, timestamps) |
| `POST /dev/reset`                   | Restores the seed (also resets sessions, mailbox and the mock clock)                  |

State transitions: offline → live starts a broadcast (`started_at`, clears `server_url_changed`);
live → reconnecting sets the broadcast `interrupted`; reconnecting → live resumes it; any → offline
ends it (`ended_at`). Anything else (for example offline → reconnecting) is `409`.
