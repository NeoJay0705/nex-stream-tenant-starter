# Tenant starter backend (S1) — Design (iteration 3)

Status: CONFIRMED (round 3, 2026-12-04: the user delegated the remaining choices to the main agent; no conflict with the requirements and no cost item). Review round 1 applied: `docs/20261204-2300_tenant-starter-backend-s1_design-review.md` (F1–F25). Requirements: `docs/20261204-2155_tenant-starter-backend-s1_requirements.md` (K1–K10). Tasks: `docs/20261204-2230_tenant-starter-backend-s1_tasks.md`.
References: iteration 1 design `docs/20261204-0120_tenant-starter-ui_design.md` (cited "it1 D8" etc.), iteration 2 design `docs/20261204-1500_tenant-starter-replay-chat-search_design.md`, SaaS S1 design `nex-stream` `docs/stream-platform_S1-live-core_design.md` §4.1 (cited "S1 §4.1").

## 1. Decisions

| ID | Decision | Requirement | Reason |
|---|---|---|---|
| BD1 | Two new workspace packages: `backend/` (the starter backend) and `fake-saas/` (the fake S1). Both TypeScript on Node 22 + Fastify 5, like `mock-server/`. Neither imports code from `mock-server/` | K2, K3 | Same toolchain as the repository; the mock is a dev tool that may be removed later, the backend is what tenants fork |
| BD2 | Storage: PostgreSQL 16.4. Queries with Kysely 0.29 over `pg`; schema by Kysely migrations run at start-up | K2 | Mature, typed without code generation, migrations built in |
| BD3 | Local services in `backend/compose.yaml`: `postgres:16.4` and `axllent/mailpit:v1.34.1` (SMTP 1025, web UI and API 8025), ports bound to `127.0.0.1` | K5, K6 | Verified locally: Mailpit receives SMTP and its API returns the message text (`/api/v1/search`, `/api/v1/message/{id}`) |
| BD4 | Backend tests start their own Postgres with `@testcontainers/postgresql` 12.2 (verified here with `postgres:16.4`) and the fake S1 in process on a random port (the fake exports an app factory); mail goes to an in-memory transport. The backend takes an injectable clock, and exposes `pollOnce()` and `runCreationOnce()` so tests drive the loops without waiting | K7 | `pnpm test` stays one command (Docker is already a prerequisite); token expiry, the 35 s heartbeat window and the reconnect window are tested without real waits |
| BD5 | Contract flag `GET /v1/features` → `{replays_and_chat: boolean}`. Backend `false`, mock `true`. When false, the replay, chat-token, chat-moderation and creator-replay routes answer 404 `not_found` (already in the contract for each of them) | K1 | One flag, because K1 hides replays, rewind and chat together; 404 needs no new response |
| BD6 | Requests are validated against `api/openapi.yaml` with Ajv (400 `validation_failed`, like the mock). Responses are validated in tests (and when `CONTRACT_CHECK_RESPONSES=1`) | K2 | The contract stays the source of truth; production does not pay for response checks |
| BD7 | The backend calls the SaaS only through `backend/src/saas/` (typed S1 client: base URL, `Authorization: Bearer <key>`, 5 s timeout, problem+json parsing). Nothing else in the backend knows SaaS URLs | K3, F3 | Connecting the real SaaS later changes configuration and this module only |
| BD8 | Live state: a poller (every 2 s) lists S1 broadcasts with `status=live` and `status=interrupted` (all pages; page size from configuration, default 100) and stores them. A stored open broadcast that is in neither list is read with `GET /broadcasts/{id}`; the returned status is stored (so a broadcast that moved between the two list calls is not ended wrongly); 404 → stored as `ended` now. Broadcasts of an unknown `live_stream_id` are ignored. Errors are logged and retried at the next tick | K4, P10 | 2 s + client 5 s ≤ 10 s (it1 D8); about 1 request/s, inside 10/s burst 20 (H4). A broadcast that starts and ends between two polls (< 2 s) is not recorded |
| BD9 | SaaS-backed actions call the SaaS inside the database transaction that holds the channel row lock (`FOR UPDATE`) and commit only after the SaaS succeeded. Any non-success answer (timeout, network, any 4xx or 5xx) → 503 `saas_unavailable`, nothing changes in the starter, and a log line with the SaaS status. Only exception: `DELETE` answering 404 counts as done. Actions that end a broadcast (terminate, disable, suspend, delete) also mark the stored open broadcast `ended` at local time in the same transaction (the poller later corrects times) | K9 | No partial state in the starter; every action is idempotent, so a retry converges; the UI shows the end at once without a second SaaS call |
| BD10 | Channel creation (P2): verification commits the user as verified and the channel as `preparing`. A job (every 1 s) claims `preparing` channels with `next_attempt_at ≤ now` and that are not effectively disabled (`FOR UPDATE SKIP LOCKED`), creates the S1 live stream (`renditions` = stored quality mode, `reconnect_window_secs` from configuration, default 60) inside that transaction, stores it and commits; on failure backoff 2 s doubling to 60 s, forever. An effectively disabled channel waits in `preparing` until it is enabled | K9, P2, P8 | Verification never fails because of the SaaS; the lock serializes with delete, quality change and disable; a disabled or suspended channel never gets an enabled SaaS stream |
| BD11 | Sessions: 32 random bytes (base64url) as the token; the database stores its SHA-256; no expiry (as the mock), revoked by logout, password change / reset, suspension and deletion. Cookie `sid` `HttpOnly; SameSite=Lax; Path=/`, `Secure` when `COOKIE_SECURE=1` (it1 D6). Passwords: Node `crypto.scrypt`, N = 2^17, r = 8, p = 1, `maxmem` 256 MiB (OWASP), parameters stored with the hash; tests configure N = 2^14 | K2, it1 N2 | A database leak does not expose live sessions; stored parameters allow a later change |
| BD12 | Email tokens: 32 random bytes, SHA-256 stored, verify 24 h, reset 1 h, single use (it1 §3). Mail over SMTP with `nodemailer` 10.6 (`SMTP_URL`), subject and text in the user's locale (`zh-TW`, else English); link `${WEB_ORIGIN}/verify-email?token=…` / `/reset-password?token=…` like the mock. Sent after commit; a send failure is logged and the user can resend (P1) or request again | K5, C5 | Same links as the mock, so clients need no change |
| BD13 | Rate limit: `@fastify/rate-limit` 11.3, in memory, per client IP: `/v1/auth/*` 20 requests per minute, `GET /v1/channels/live` 600 per minute; 429 problem `rate_limited` with `Retry-After` (seconds). Limits from configuration | K10 | Mature plugin; one process (§6). The live-list default allows about 50 polling viewers behind one address. Behind the Vite proxy every client is `127.0.0.1` (dev only) |
| BD14 | Viewer count (it1 D9): heartbeats kept in memory per channel (`viewer_id` → last seen); count = distinct ids in the last 35 s, `0` unless live or reconnecting | K2 | One process (§6); a restart resets counts for at most 35 s |
| BD15 | Covers: stored in Postgres (`bytea`, ≤ 5 MB, JPEG/PNG/WebP by magic bytes), served at `/media/covers/{id}` (relative `cover_url`, as the mock) | K2 | No extra storage service locally; the Vite proxy already forwards `/media` |
| BD16 | Commands (`pnpm --filter backend <cmd>`): `create-operator --email <e> --display-name <n>` (password read from stdin, U1); `seed` (dev only, idempotent: creates the mock's demo accounts with the fake password of `mock-server/README.md` that do not exist yet, verified, runs the creation function itself, then, with `FAKE_SAAS_CONTROL_URL` set, reads the four demo live channels' stream keys through the SaaS client and publishes them through the fake's controls) | U1, K8 | Operator by command (C9); a demo without simulated viewers |
| BD17 | Configuration by environment variables, `backend/.env.example` and `fake-saas` README with fake values only; the SaaS API key is never logged or returned | K3 | Fork-friendly; F3 |
| BD18 | Ports and addresses: mock 4010 (unchanged), fake S1 4020, backend 4030; backend and fake listen on `127.0.0.1` unless `HOST` is set (for example `0.0.0.0` for a phone on the LAN). The web dev server targets the backend with the existing `API_ORIGIN=http://localhost:4030`; Flutter with `--dart-define=API_BASE_URL=http://localhost:4030` (+ `adb reverse` of 4030 and 4020) | K2, C7 | No client code change for the switch; the fake's unauthenticated controls are not exposed by default |

## 2. Contract changes (`api/openapi.yaml`)

- `GET /features` (tag Channels, `security: []`) → 200 `Features {replays_and_chat: boolean}` (required, no other fields). Description: covers replays, rewind, chat and chat replay; false means those routes answer 404 and clients hide the features (K1).
- New response `SaasUnavailable` (503 problem, code `saas_unavailable`) on: `getStreamKey`, `resetStreamKey`, `updateMyChannel`, `endBroadcast`, `deleteAccount`, `suspendUser`, `unsuspendUser`, `disableChannel`, `enableChannel`. `ErrorCode` lists `saas_unavailable`. The mock never returns it; clients already show an unknown code as a generic error of its status (checked by review: web and Flutter fall back to a generic message).
- `TooManyRequests` description: the backend enforces it on the auth routes and the live list; the mock does not.
- `info.description`: the backend and the mock both implement the contract; `features` tells whether the SaaS-backed replays and chat exist.
- Regenerated: `web/src/api/schema.d.ts`, `app/packages/api_client`.

## 3. Fake S1 (`fake-saas/`)

Implements, as S1 §4.1 documents them (H3: design text plus `services/backend/src/live_streams.rs`, `broadcasts.rs`, `pagination.rs` of `nex-stream`), only the S1 routes and fields the backend uses. Not implemented (decision F1): live stream list, API key routes, `PATCH` of `reconnect_window_secs`.

| Route | Behaviour |
|---|---|
| `POST /v1/live-streams` | 201 live stream; body `renditions` (`source_only` default, `abr`), `reconnect_window_secs` (0–1800, default 60); unknown fields → 400 |
| `GET /v1/live-streams/{id}` | 200; unknown or deleted → 404 |
| `PATCH /v1/live-streams/{id}` | `renditions`; a change changes `ingest_url` (applies to the next broadcast); unknown fields → 400 |
| `DELETE /v1/live-streams/{id}` | 204; ends the broadcast; later 404 |
| `POST …/{id}/reset-stream-key`, `/enable`, `/disable`, `/terminate` | 200 live stream. `terminate`: ends the current broadcast (`terminated`). `disable`: same, later publishes denied until `enable`. With no open broadcast both still answer 200 |
| `GET /v1/broadcasts` | `live_stream_id`, `status` (`live`/`interrupted`/`ended`, else 400), `limit` 1–100 default 20 (else 400), `cursor`; newest first by `(created_at, id)`; `{data, next_cursor}` |
| `GET /v1/broadcasts/{id}` | 200 broadcast; 404 |

- Live stream fields: `id` (`ch_…`), `playback_id`, `playback_url` (`<FAKE_PUBLIC_BASE_URL>/<pb>.m3u8`), `ingest_url` (`rtmps://ingest.example.com/live` or `rtmps://ingest-abr.example.com/live`), `stream_key` (`nxsk_` + 40 base62), `renditions`, `reconnect_window_secs`, `enabled`, `status` (`idle`/`active`), `current_broadcast_id`, `created_at`. Broadcast fields: `id` (`bc_…`), `live_stream_id`, `status`, `renditions`, `created_at`, `started_at`, `ended_at`, `end_reason`.
- Conventions: `Authorization: Bearer <FAKE_API_KEY>` else 401; token bucket (default 10/s, burst 20) → 429 with `Retry-After`; every error `application/problem+json`; in-memory state; the app factory takes a clock (tests end the reconnect window without waiting).
- Controls outside the S1 API, under `/_fake` (they stand in for an encoder and the engine): `POST /_fake/publish {stream_key}` (403 when the key is unknown or old, or the stream is disabled or deleted; otherwise joins the open broadcast or starts a new `live` one), `POST /_fake/disconnect {stream_key}` (`live → interrupted`, ends after `reconnect_window_secs`), `POST /_fake/fault {mode: "none" | "unavailable"}` (`unavailable`: every `/v1` call answers 503).
- Playback: `GET /<pb>.m3u8` is a sliding live playlist over the demo segments (made by `scripts/gen-test-hls.sh fake-saas/media/hls`, gitignored) while the broadcast is `live` or `interrupted`, else 404; segments under `/<pb>/…`. CORS `Access-Control-Allow-Origin: *` on playback routes (the real Shield lacks it, H6).

## 4. Backend

### 4.1 Data model

| Table | Columns |
|---|---|
| `users` | `id` (uuid), `email` (unique, lowercased), `password_hash`, `handle` (unique, null for operators), `display_name`, `locale`, `role`, `email_verified`, `suspended`, `created_at` |
| `sessions` | `token_sha256` (pk), `user_id`, `created_at` |
| `email_tokens` | `token_sha256` (pk), `user_id`, `kind` (`verify`/`reset`), `expires_at`, `used_at` |
| `channels` | `user_id` (pk), `title`, `cover_id`, `quality_mode`, `save_replays`, `disabled`, `saas_live_stream_id`, `ingest_url`, `playback_url`, `server_url_changed`, `create_attempts`, `next_attempt_at` |
| `broadcasts` | `saas_broadcast_id` (pk), `channel_user_id`, `state` (`live`/`interrupted`/`ended`), `renditions`, `started_at`, `ended_at` |
| `covers` | `id`, `channel_user_id`, `content_type`, `bytes` |

`users` deletion cascades to every other row. A channel is `preparing` while `saas_live_stream_id` is null.

### 4.2 Contract operations

Every iteration 1 rule of it1 §3 holds as in the mock (handles, tokens, sessions, roles, flags, statuses, 403 / 404 / 409 cases). Search escapes `%`, `_` and `\` in `q` (handles contain `_`). Specific to the backend:

| Operation | SaaS (BD9 unless noted) | Starter |
|---|---|---|
| `verifyEmail` | none (BD10 job later) | verified; channel `preparing` |
| `getMyChannel` | none | `status` from flags and the stored broadcast (`live` / `interrupted` → `live` / `reconnecting`), `server_url` = stored `ingest_url`, `recent_broadcasts` ≤ 10 from `broadcasts` with `replay: null`, `save_replays` stored and unused |
| `updateMyChannel` | `quality_mode` changed → `PATCH renditions` | store; new `ingest_url`; `server_url_changed = true`, cleared by the poller when a new broadcast of the channel appears whose `renditions` equals the stored quality mode |
| `getStreamKey` / `resetStreamKey` | `GET` / `reset-stream-key` | the key is never stored by the starter |
| `endBroadcast` | `terminate` | 409 `not_live` when the stored state is not live / reconnecting; stored broadcast `ended` (BD9) |
| `suspendUser` / `disableChannel` | `disable` when the channel becomes effectively disabled | flags; suspend revokes sessions; stored broadcast `ended` |
| `unsuspendUser` / `enableChannel` | `enable` only when both flags are clear | flags |
| `deleteAccount` | `DELETE` (404 = done) | delete user (cascade) |
| `getChannel`, `listLiveChannels`, `searchChannels`, `sendHeartbeat` | none | stored state, BD14 counts; `playback_url` = stored SaaS URL when live / reconnecting, else null; `rewind: false` |
| replays, chat token, bans, chat messages | none | 404 `not_found` (BD5) |
| `getFeatures` | none | `{replays_and_chat: false}` |

A channel in `preparing` has no SaaS stream: SaaS-backed routes answer as the mock does (stream key 409 `channel_preparing`, `PATCH` stored and applied at creation, disable / suspend / enable / unsuspend only stored, BD10).

### 4.3 Loops

One process runs the BD8 poll (2 s) and the BD10 creation job (1 s); tests call `pollOnce()` and `runCreationOnce()` instead (BD4).

## 5. Clients (K1)

- Web: `useFeatures()` (TanStack Query, `staleTime: Infinity`). While loading, sections are not rendered and the replay and creator-Replays routes show their loading state; with `replays_and_chat: false` or on error: the channel page Replays section, the creator Replays route and nav item, replay links in Recent broadcasts, "Save replays" in Channel settings, the chat panel and Banned users are hidden, and `/@handle/replays/:id` and the creator Replays route render Not found. Rewind already follows `rewind`.
- Flutter: a Riverpod provider over `GET /features` with the same rule and items (creator Replays tile, replays section, replay route, Save replays, Banned users, chat panel).
- No other client change; the switch to the backend is configuration only (BD18).

## 6. Non-functional

- Load: no target (it1 N1). One backend process: the loops, viewer counts and rate-limit buckets are in memory and assume one instance. Several instances need shared counters and a single poller (out of scope).
- Freshness: ≤ 2 s backend + ≤ 5 s client (BD8).
- Security: hashed session and email tokens, scrypt passwords, `sid` cookie rules; cross-site requests carry no session cookie (`SameSite=Lax`) and the backend sends no CORS headers (the web uses it same-origin through the proxy); rate limits (BD13); SaaS key only in the environment; logs redact `authorization`, `cookie`, passwords, tokens and stream keys; backend and fake bind `127.0.0.1` by default (BD18).

## 7. Acceptance

Global done rule for every task: lint and typecheck clean, pre-commit security check passed.

| ID | Check | Requirement | Why it stays (why not delete) |
|---|---|---|---|
| BA1 | Redocly lint clean; web types and Dart client regenerated (web lint staleness check passes); mock test: `GET /v1/features` → `true`; existing mock tests pass | K1 | Clients and backend share the new flag; without it the swap cannot hide features |
| BA2 | Fake S1 tests for each route of §3 against S1 §4.1: fields, status codes, 400 on unknown fields and bad `status` / `limit`, 401, 429 with `Retry-After`, problem+json; broadcast list `status` filter and cursor paging; terminate / disable with no broadcast → 200; state rules: publish → `live` / `active`; disconnect → `interrupted`, reconnect inside the window keeps the broadcast, `ended` after the window; `terminate` → `ended`, next publish = new broadcast; `disable` → `ended` and publish denied until `enable`; reset → old key denied; `renditions` change → new `ingest_url`; `DELETE` → 404; playlist served while live with CORS, 404 when offline | K3 | The only check that the fake follows the S1 documents rather than the backend's reading of them (the accepted risk); limited to what the backend uses |
| BA3 | Backend contract tests: every operation called at least once with response validation on, and these rule cases: it1 A1 negative case; token expiry and single use; handle 409 / case / format / reserved `live`; `/admin/*` 403; disabled vs suspended flags; end-broadcast 409; 35 s heartbeat window; password change revokes other sessions, reset revokes all; suspend revokes sessions and login → 403; unverified → 403 on `/me/channel*`, operator → 404; `preparing` → public 404 and stream key 409; resend for a verified account → 204 without mail; delete account → channel 404; cookie and token transports; cover magic bytes and 5 MB limit; verification and reset mails with working links and the locale subject; search order and filters (Q16, R11) and `q` with `_` or `%`; `rewind: false`; `features` false and the S4 / S7 routes 404; a second app on the same database keeps the session and the channel | K2, K1, K5 | Proves the backend is a drop-in replacement for the mock; the smoke run covers none of these rules |
| BA4 | SaaS mapping and failures against the fake: verify → live stream created (`preparing` → `offline`); fault `unavailable` → stays `preparing`, then `offline` after it clears; a channel disabled or suspended while `preparing` gets no SaaS stream until enabled; quality change → `PATCH` and new `server_url`; end broadcast → `terminate`; disable / suspend / unsuspend / enable → fake `enabled` equals "not effectively disabled"; delete → fake 404; each SaaS-backed action with fault `unavailable`, and one with a SaaS 404 (fake restarted), → 503 `saas_unavailable` and unchanged starter state | K3, K9, H9, P8 | Each line is one mapping of H9 or the K9 / P8 rule; none is covered elsewhere |
| BA5 | Poller (page size 2 in the test): fake publish → public `live` and the channel in the live list after one poll (bound: 2 s interval); disconnect → `reconnecting`; window end → `offline` and a Recent broadcasts row with `ended_at`; `server_url_changed` cleared only by a broadcast with the new renditions; 3 live channels are all found | K4, P10, P7, P15 | State arrives only by polling (no webhooks); this is the freshness bound |
| BA6 | 429 problem `rate_limited` with `Retry-After` past the limit on one auth route and on the live list | K10 | Explicit requirement; the mock never enforces it |
| BA7 | Web smoke (Playwright, Chrome) against compose (fresh database per run) + fake S1 + backend + its own Vite on port 5174 (`API_ORIGIN` to the backend, `WEB_ORIGIN` matching): (1) sign up → mail in Mailpit → link → verified → dashboard `offline` with Server URL, show stream key; (2) operator made by `create-operator` logs in and reaches the operator console; (3) fake publish with that key → home lists the channel within 10 s, channel page video time advances (cross-origin SaaS playback URL), no chat panel, no Replays section, `/@handle/replays/x` not found, Channel settings without Save replays and Banned users, creator nav without Replays; (4) end broadcast → offline, Recent broadcasts row without a replay link; (5) `seed` then four demo channels live on home | K7, K1, K5, U1, K8 | The only end-to-end proof of the swap: cookies through the proxy, SMTP links, SaaS playback URL in the browser, hiding |
| BA8 | Existing web E2E (mock, flag true) and Flutter host tests pass; one web Playwright spec on the mock with `/v1/features` stubbed to false asserts the K1 list; Flutter widget tests with the flag false assert the same list and the replay route not found | K1, K7 | Hiding must not break the mock mode; Flutter has no run against the backend (no device, D1 of iteration 2) |

Removed on purpose: a separate check of seed and operator command (inside BA7), a password-reset and an operator-disable smoke (BA3, BA4 and it1 A8 on the mock cover them), Flutter against the backend (no device; contract equality is BA3), a debug APK build (no native change).

## 8. Risks

| Risk | Handling |
|---|---|
| The fake differs from the real S1 (accepted, requirements §3) | BA2 against the S1 documents; the SaaS client is isolated (BD7) |
| SaaS succeeded but the starter commit failed (BD9) | Logged; the action is idempotent and the user or operator retries; the poller corrects broadcast state |
| A lost create response leaves an orphan live stream in the SaaS (BD10 retries; S1 has no idempotency key) | Accepted for the demo; logged with the attempt; the poller ignores its broadcasts; noted for the real SaaS iteration |
| A transaction stays open during a SaaS call (≤ 5 s timeout) | Fine at no load target (§6) |
| The fake is in memory and the backend database persists: after a fake restart the stored live streams are unknown (SaaS 404) | Local demo: recreate the database (documented); BA4 checks the 503 answer |
| Rate limits keyed on `127.0.0.1` behind the Vite proxy | Dev only; limits configurable; the smoke uses few auth calls |
| Dart client regeneration needs Docker and `dart` | As in iterations 1 and 2 (`scripts/gen-dart-client.sh`) |
