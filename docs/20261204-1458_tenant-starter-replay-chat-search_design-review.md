# Tenant starter replay, chat and search — Design and task review (round 1)

Reviewer: `review-agent-fable` (read-only). Documents: design and tasks `docs/20261204-1500_tenant-starter-replay-chat-search_{design,tasks}.md` (round 1). The main agent re-checked F1 (`web/node_modules/hls.js/src/controller/buffer-controller.ts`: the live seekable range is set only with `liveDurationInfinity`), F16 (`web/src/pages/Signup.tsx` already maps `handle_taken`) and F23 (`mock-server/test/contract.test.ts` requires exercised operations = contract; `web/package.json` lint checks the generated schema). All 27 findings accepted and applied in design / tasks round 2. Reviewer assessment of U1–U3: all sound.

| ID | Sev | Finding (short) | Applied in |
|---|---|---|---|
| F1 | high | hls.js default exposes `[0, duration]`, not the DVR window | E8, B5 |
| F2 | medium | Media clock, anchor and per-channel URLs undefined | E6 |
| F3 | low | DVR playlist of 0–1 segments at start; empty VOD | E6, E7 |
| F4 | medium | Deleted user can post until token expiry | §2 rules, §3 close `4003` |
| F5 | medium | S7 inputs not recorded | E1, §3 "S7 inputs" |
| F6 | low | Optional session undefined; B3 wording | E3, B3 |
| F7 | low | `client_id`, `posted`, `expires_at`, REST `can_post` unnecessary | §2, §3, E4 |
| F8 | low | Chat replay paging defined twice; edge duplicates | E12, §3 |
| F9 | low | Cascades for replay deletion, non-recorded messages, bans of deleted users | E5, §2 rules |
| F10 | low | `replay_id` alone cannot pick the link target | §2 `Broadcast.replay`, rules |
| F11 | low | E9 scope (live only) and autoplay on return | E9 |
| F12 | low | Safari native path has no hls instance | E8, N3 |
| F13 | low | `MOCK_HLS_URL` effect on rewind and replays | E6, §2 `rewind` |
| F14 | low | `/dev/reset` scope | §4 |
| F15 | low | Dev chat route unused | §4 (removed) |
| F16 | medium | New `handle_reserved` code needs client work | U1 (use `handle_taken`) |
| F17 | medium | No check for token renewal | B6, B8 |
| F18 | low | 200 chars, empty, streamer role unchecked | B3 |
| F19 | low | Playlist rules unchecked | B2 |
| F20 | low | B7 duplicates B2; header at 360 px | B7, B9 |
| F21 | low | Flutter chat replay sync and moderation tests | B8 |
| F22 | low | Count while rewound unchecked | B5 |
| F23 | medium | T1 cannot be a clean commit | Tasks T1 (gate) + T2a |
| F24 | low | T2 too large | Tasks T2a / T2b |
| F25 | medium | T7 read-only but must edit the T6b list | Tasks T6 |
| F26 | low | READMEs not updated | Tasks T2a, T4, T6 |
| F27 | low | T6 lacks analyze and APK build | Tasks T6 |
