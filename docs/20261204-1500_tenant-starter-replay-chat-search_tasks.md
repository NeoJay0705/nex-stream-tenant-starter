# Tenant starter replay, chat and search — Tasks (iteration 2)

Status: CONFIRMED by the user (round 2, design review F23–F27 applied). Design: `docs/20261204-1500_tenant-starter-replay-chat-search_design.md`.

Implementation agent: `system-execution-agent` (single mode, one task at a time). Each committed task is one commit after the main agent accepts it and runs the pre-commit security check. Done rule: lint and typecheck clean (design §9). Deliverable 2a = T1–T4, 2b = T5–T6.

| Task | Scope | Depends on | Acceptance evidence |
|---|---|---|---|
| T1 Contracts (gate, no commit) | `api/openapi.yaml` additions (§2, U1); `api/chat-protocol.md` with "S7 inputs" and `api/chat-protocol.schema.json` (§3) | — | Redocly lint clean; schema compiles with Ajv; main agent compares with §2–§3 before T2a starts |
| T2a Mock REST and media | Commit with T1 files: all new REST operations (chat token and moderation on mock state), replays, playlists (E6), search, U1, seed, reset, dev route; regenerate web types and the Dart client; mock README | T1 | B1 (REST part), B2 |
| T3 Web replays, rewind, search | Routes, Replays lists, replay page (without chat replay), creator Replays, Save replays, rewind bar (E8), search | T2a | Playwright: B4 (without the chat replay step), B5, B7, B9; screenshots |
| T2b Mock chat | `/chat/ws`, chat replay route, frame validation, sweep, chatters | T3 | B1 (chat part), B3 |
| T4 Web chat | `web/src/chat/`, live panel, moderation, Banned users, chat replay; root README | T2b | Playwright: B6, B4 chat replay step, B9; screenshots |
| — User check 1 | Web screenshots of the new screens | T4 | Approval or change list |
| T5 Flutter replays and search | Search, replays, replay page, creator Replays, Save replays, E9 | User check 1 | B8 (these parts); `flutter analyze`; debug APK builds |
| T6 Flutter chat | `app/lib/features/chat/` (adds `web_socket_channel`), panel, moderation, Banned users, chat replay; R12 items into the T6b row of `docs/20261204-0120_tenant-starter-ui_tasks.md` and `app/README.md` | T5 | B8 (chat parts, host integration test); `flutter analyze`; debug APK builds; screenshots |
| — User check 2 | Flutter screenshots | T6 | Approval or change list |
| T7 Review | `review-agent-neon` read-only: implementation versus requirements | User check 2 | Findings resolved or decided with the user |

## Progress

| Task | State |
|---|---|
| T1 | Accepted (gate): Redocly lint, TS types, Dart client, Ajv schema compile; committed with T2a |
| T2a | Done (`404b440`): mock 68 tests, web unit and E2E 61, Flutter 117 host tests, ffprobe on DVR and VOD |
| T3 | Done (`e741930`): web unit 22, E2E 89 (28 new: B4 without chat replay, B5, B7, B9); main agent re-ran the new specs (16 passed) and checked screenshots |
| T2b | Done (`bf3079a`): mock 108 tests (40 chat: B1 chat part, B3), E2E 89; main agent WebSocket smoke (streamer and unverified) |
| T4 | Done (`f9d07a9`): web unit 64, E2E 104 (B6, B4 chat replay step, B9); main agent re-ran the chat specs (12 passed) and checked screenshots |
| User check 1 | Approved by the user (2026-12-04) after two changes: one seek control on rewind channels (`a8987b4`) and YouTube-style auto-hiding overlay controls (`ce53eb9`) |
| T5 | Done (`64210f3`): Flutter 181 host tests (incl. mock integration), analyze, format, debug APK; main agent re-ran all |
| T6 | Done (`5b28c53`): Flutter 264 host tests, analyze, format, debug APK; T6b row and `app/README.md` list the device-unverified items; main agent re-ran all |
| User check 2 | Approved by the user (2026-12-04) on host-rendered Flutter screenshots, as is (Flutter live controls unchanged) |
| T7 | Done: `review-agent-neon` findings N1–N4 accepted and fixed (`docs/20261204-2055_tenant-starter-replay-chat-search_impl-review.md`, fix commit after it); mock 109, web unit 64, E2E 114, Flutter 265 host tests |
| Iteration 2 | Done, except the device runs deferred with T6b (R12 items listed in `docs/20261204-0120_tenant-starter-ui_tasks.md` and `app/README.md`) and iOS (C12) |
