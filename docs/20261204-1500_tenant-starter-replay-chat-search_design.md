# Tenant starter replay, chat and search — Design (iteration 2)

Status: CONFIRMED by the user (round 2, 2026-12-04), including U1–U3. Round 1 review (`docs/20261204-1458_tenant-starter-replay-chat-search_design-review.md`, F1–F27 accepted) is applied. Requirements: `docs/20261204-1410_tenant-starter-replay-chat-search_requirements.md` (Q1–Q16, D1, D2, R1–R14; CONFIRMED). Iteration 1 design `docs/20261204-0120_tenant-starter-ui_design.md` (D1–D14, §3 rules) stays valid unless changed here. Tasks: `docs/20261204-1500_tenant-starter-replay-chat-search_tasks.md`.

User confirmation items:
- U1 Existing defect: the handle `live` is allowed (P11), but `GET /v1/channels/live` is the live list, so `@live` can never load. Fix: reserve `live`; sign-up returns the existing 409 `handle_taken` (no client change). New public routes avoid `/channels/<word>`.
- U2 Non-functional §8.
- U3 Two user checks of screenshots, as in iteration 1 (web, then Flutter).

## 1. Decisions

| ID | Decision | Requirement | Reason |
|---|---|---|---|
| E1 | REST additions go into `api/openapi.yaml` (D2 conventions). The chat service is a second, SaaS-side contract: `api/chat-protocol.md` (rules, and a section "S7 inputs") + `api/chat-protocol.schema.json` (JSON Schema of every WebSocket frame and the chat replay response). The mock plays both roles in one process; chat paths live under `/chat/*`, outside `/v1` | Q15, R2–R9 | REST stays client↔starter; the chat contract is the starter's input to the S7 design and is validated like D3 |
| E2 | Chat transport: WebSocket. The token is sent in the first frame (`auth`), not in the URL. `ws_url` is a path relative to the API origin; clients switch `http`→`ws`. Vite proxies `/chat` with `ws: true` | Q15 | No token in access logs; same-origin dev setup (D12) |
| E3 | Chat token from `POST /v1/channels/{handle}/chat-token`, optional session: a valid session gives a user token, no session (or a revoked one) gives a guest token. Lifetime 5 min on the mock clock; the chat server closes the socket with `4001` at expiry; the client requests a new token, reconnects and merges history by message id | Q9, R3 | Bounds loss of the posting right to 5 min |
| E4 | The chat server is the only source of `can_post`, `cannot_post_reason` (`login_required`, `email_not_verified`, `operator`, `banned`) and the room state (`hello`, `permissions`, `room` frames). Room `open` only while the channel is `live` or `reconnecting` and not disabled | Q9, Q10, R2, R7 | Enforcement on the server (R2) |
| E5 | Messages are stored per broadcast with `offset_ms` = mock-clock time since the broadcast start. Recorded broadcast: kept for its replay; non-recorded: dropped when the broadcast ends. Chat replay = messages of the replay's broadcast ordered by `offset_ms` | Q14, R4 | Position alignment with `video.currentTime` / `VideoPlayerController.position` on VOD |
| E6 | Mock media clock: segment index `k = floor(mockNow / 2 s)` (absolute, on the mock clock), file `k mod 20`, discontinuity on each wrap. Routes per channel and replay: `/media/hls/live/{handle}.m3u8` (not recorded: last 6 segments), `/media/hls/dvr/{handle}.m3u8` (recorded: from `max(broadcast start, now − 30 min)` to now, at least 6 segments, no `ENDLIST`), `/media/hls/replays/{id}.m3u8` (VOD, `ENDLIST`, segments covering the broadcast, total = `duration_secs`). Media routes do not check disabled (R10); a deleted replay → 404. With `MOCK_HLS_URL` set, live `playback_url` uses it and `rewind` is false; replays stay local | Q3, Q7, R5, R10 | One clock for media, broadcasts and chat offsets; standard playlists only |
| E7 | Replay lifecycle: created `processing` when a recorded broadcast of at least one segment (2 s) ends; `ready` 5 s later on the mock clock; `failed` only through a dev route. `save_replays` applies at the next broadcast start | Q2, Q5 | Deterministic tests with `/dev/clock` |
| E8 | Web rewind, only when `rewind: true`: hls.js with `liveDurationInfinity: true` so `video.seekable` is the sliding window; a custom bar over `seekable`; "LIVE" seeks to `hls.liveSyncPosition` (native HLS path: `seekable` end); the label shows the time behind live. Heartbeats continue while playing | Q7 | Default hls.js config exposes `[0, duration]`, not the window (`buffer-controller.ts`) |
| E9 | Flutter (R1), live players only: the channel player recreates its controller when play is pressed after a pause or after a return from the background (playback restarts at the live edge; no autoplay on return, as in iteration 1); the home preview recreates on return to the foreground. Replay players keep their position and use a scrubbable progress bar | R1, D2 | No live-edge API on iOS (G9); recreate is platform-neutral |
| E10 | Flutter chat: `web_socket_channel` behind a Riverpod provider (widget tests use a fake); a host integration test uses the mock | Q15, D1 | Testable without a device |
| E11 | Chat text is rendered as plain text everywhere (no HTML, no link detection) | Q11 | No injection |
| E12 | REST lists with paging use the D2 cursor, page size 20: public replays, creator replays, banned users. Chat replay pages by `from_ms` (§3). Search returns one page of ≤ 50 | R6, Q16 | "Load more" with the existing list shape |

## 2. API contract additions (`/v1`)

| Area | Operations |
|---|---|
| Search | `GET /search/channels?q=` (2–50 chars after trim, else 400): `PublicChannel` items; ≤ 50, `next_cursor: null` |
| Public replays | `GET /channels/{handle}/replays?cursor=` (ready only, newest first); `GET /replays/{id}` → `Replay` (ready only, else 404) |
| Creator replays | `GET /me/channel/replays?cursor=` (all states); `DELETE /me/channel/replays/{id}` → 204 |
| Channel settings | `GET` / `PATCH /me/channel` gain `save_replays` (default `true`); `Broadcast` gains `replay: {id, state} | null` |
| Public channel | `PublicChannel` gains `rewind` (true while the current broadcast is recorded and no `MOCK_HLS_URL`) |
| Chat | `POST /channels/{handle}/chat-token` (optional session, E3) → `{ws_url, token}` |
| Moderation (owner) | `GET /me/channel/chat/bans?cursor=` → `{user_id, display_name, banned_at}`; `PUT` / `DELETE /me/channel/chat/bans/{user_id}` → 204; `DELETE /me/channel/chat/messages/{id}` → 204 |

`Replay`: `id, handle, display_name, title|null` (snapshot at broadcast start), `started_at, duration_secs, state: processing|ready|failed`, `playback_url|null` (null unless ready), `chat_replay_url|null`. Cards use the channel's current cover or the generated one (R14).

Rules:
- Dashboard recent-broadcast rows: `replay.state = ready` → replay page; `processing` / `failed` → creator Replays (Q3).
- Disabled channel or suspended owner: public replay routes, `chat-token` and the chat replay URL → 404 (Q6, R10).
- Account deletion (P3, R8): deletes the channel's replays, its room's messages, the user's messages in other rooms and their ban entries; open sockets get `user_messages_deleted {user_id}`; the user's sockets close with `4003`.
- Deleting a replay deletes its chat messages.
- Search (Q16, R11): case-insensitive substring over handle, display name and stored title; excludes `preparing` and disabled; `live` and `reconnecting` first by `viewer_count` desc, then offline by handle.
- Ban / unban apply at once (pushed `permissions`); an owner cannot ban themselves (400).
- Handle `live` is reserved (U1).

## 3. Chat protocol (`api/chat-protocol.md`, summary)

Client → server: `auth {token}` (first frame within 10 s, else close `4002`); `post {text}`.
Server → client:
- `hello {room: open|closed, can_post, cannot_post_reason|null, history[≤ 50 of the current broadcast]}`
- `message {id, user_id, display_name, role: viewer|streamer, text, sent_at, offset_ms}` (also echoed to the sender)
- `deleted {id}`; `user_messages_deleted {user_id}`; `room {state}`; `permissions {can_post, cannot_post_reason|null}`
- `error {code: rate_limited|too_long|empty|room_closed|not_allowed, retry_after_ms?}`

Close codes: `4001` token expired (renew), `4002` no auth, `4003` token invalid, channel unavailable or user deleted (no retry). Text: trimmed, newlines → spaces, 1–200 Unicode code points. Rate: 1 post per second per user. Display name and role are snapshots from the token.

Chat replay: `GET {chat_replay_url}?from_ms=&limit=` → `{messages[], next_from_ms|null}`; messages with `offset_ms ≥ from_ms`; `next_from_ms` is inclusive; clients de-duplicate by id.

"S7 inputs" section: post only while the room is open (R2); close at token expiry (R3); chat replay by media offset (R4); ban, unban, list bans, delete a message (R7); delete all messages of a user and close their sockets (R8); token model may change (R9).

## 4. Mock server

- New state: replays, messages per broadcast, bans per room, chat tokens, sockets. `/dev/reset` also clears these, closes all sockets and restarts the simulated chatters.
- Seed: each seeded channel gets 2–3 ready replays (20–60 min) with chat replay messages; seeded live channels have `save_replays: true` except one (a live channel without rewind); simulated chatters post every few seconds in seeded live rooms unless `MOCK_DRIFT=0`.
- Ajv checks every outgoing chat frame and chat replay response against `api/chat-protocol.schema.json`; a mismatch is logged and the socket closes with `1011` (D3).
- `@fastify/websocket` for `/chat/ws`. Expiry and bans are checked on each frame and by a 1 s sweep on the mock clock.
- Dev route (D10): `POST /dev/replays/{id}/state {ready|failed}`; the `/dev` page lists replays.

## 5. Web

- Routes: `/search?q=`, `/:atHandle/replays/:id`, `/creator/replays`. Header search box (Enter → `/search`). Channel settings: "Save replays" switch with "applies to the next broadcast"; "Banned users" list with unban.
- Channel page: chat panel (right of the player ≥ 1024 px, below the channel info otherwise); Replays list with "load more"; rewind bar (E8).
- Replay page: player with native controls; title, date, duration; chat replay panel following `currentTime` (fetches ahead by `from_ms`, refetches on seek).
- Creator: Replays screen (state badges, delete with confirm); recent-broadcast rows per §2; owner message menu: delete, ban.
- Chat code in `web/src/chat/`; rewind code in the player component.

## 6. Flutter app

Same screens and rules as §5; routes `/search`, `/:atHandle/replays/:id`, `/creator/replays`; search icon on Home. Live player per E9 (no rewind, D2). Chat per E10, code in `app/lib/features/chat/`. Device-unverified items (R12) are added to the T6b row of `docs/20261204-0120_tenant-starter-ui_tasks.md` and to `app/README.md`.

## 7. i18n

New keys in both languages, same names in web JSON and Flutter ARB; the existing key-set equality tests cover them.

## 8. Non-functional (to confirm, U2)

- N1 No load or scale target: one mock process, in memory. Chat scale belongs to the SaaS chat service (SaaS R12.1); the starter backend only issues tokens and proxies moderation.
- N2 Security: short-lived chat token sent in the first frame (E2, E3); posting rights enforced by the server (E4); plain-text rendering (E11); stream key rules unchanged.
- N3 Verified on Google Chrome (desktop and 360 px); the Safari native path (E8) is not verified; Flutter on the host only (D1).

## 9. Acceptance

Global done rule: lint and typecheck clean, pre-commit security check passed. Each row states why it stays.

| ID | Check | Requirement | Why it stays |
|---|---|---|---|
| B1 | Redocly lint; TS and Dart clients regenerate; mock tests call every operation with Ajv checks; chat frames and chat replay validated against the schema, one negative test each | Q15, R4 | Proves both contracts bind the clients |
| B2 | Mock rule tests: replay lifecycle (≥ 1 segment, processing → ready, failed), `save_replays` at the next broadcast, dashboard `replay` field; disabled / suspended hide replays, chat token and chat replay; account deletion and replay deletion cascades; search rules (R11, 400 under 2 chars); `live` handle → 409; playlist text: not-recorded 6 segments, DVR start and 30 min bound and ≥ 6 segments, VOD `ENDLIST` and length = `duration_secs` | Q2–Q7, R5, R8, R10, R11, U1 | Rules and media the UI tests cannot check cheaply |
| B3 | Mock chat tests: guest / unverified / operator / banned get `can_post: false`; room closed when offline or disabled; rate limit; `too_long`, `empty`; owner messages have `role: streamer`; ban and unban at once; expiry closes `4001`; after suspension a renewed token has `can_post: false`; account deletion closes the user's sockets | Q9–Q13, R2, R3, R7, R8 | Server-side enforcement is the requirement |
| B4 | Web E2E replays: list → replay page, video time advances; seek → chat replay shows the message at that offset; creator Replays: processing → ready, failed, delete; dashboard row link; "load more" | Q3, Q5, Q14, R6 | Core replay flow |
| B5 | Web E2E rewind: after the window has slid, seek to the bar start and play without a jump to live; "behind live" shown; LIVE returns to the edge; viewer count holds while rewound; a non-recorded channel has no bar | Q7 | Catches the `seekable` defect (E8) and the counting rule |
| B6 | Web E2E chat (two contexts): post seen by the other; guest and unverified prompts; owner deletes → gone for the other; ban → cannot post, unban from the list → can post; offline → closed; rate-limit notice; advance `/dev/clock` 5 min → reconnect, a post succeeds, no duplicated history | Q9–Q13, R2, R3, R7 | Chat UX end to end, including renewal |
| B7 | Web E2E search: header box → results → open a channel; under 2 chars sends no request | Q16 | Entry point; ordering rules are in B2 |
| B8 | Flutter host: widget tests for search, replays, creator replays, banned users, chat panel (fake socket: owner delete and ban, `4001` → renew), chat replay sync (fake position), E9 recreate (fake controller); host integration test on the mock: chat token → WebSocket → post → receive, and replay list | Q3–Q16, R1, D1 | Only Flutter evidence without a device |
| B9 | i18n key sets equal; new web pages and the header search box at 360 px without horizontal scroll | C5, P5 | i18n and responsive |
| B10 | User approves screenshots: web, then Flutter (U3) | C5 | Style is a user judgement |

## 10. Risks

| Risk | Handling |
|---|---|
| S7 chooses another chat protocol or token model (Q15, R9) | Chat code isolated in `web/src/chat/` and `app/lib/features/chat/` |
| S4 chooses time-shifted DVR (R5) | Rewind code isolated in the web player component |
| `@fastify/websocket` or `web_socket_channel` version issues | Newest versions that pass lint and tests, pinned in the task that adds them |
