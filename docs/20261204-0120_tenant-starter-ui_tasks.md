# Tenant starter UI — Tasks (iteration 1)

Status: CONFIRMED by the user (round 2). Progress is tracked in the table below. Design: `docs/20261204-0120_tenant-starter-ui_design.md`.

Implementation agent: `system-execution-agent` (single mode, one task at a time). Each task is one commit after the main agent accepts it and runs the pre-commit security check. Done rule for every task: lint and typecheck clean (design §10). Deliverable 1a = T1–T5, 1b = T6–T8.

| Task | Scope | Depends on | Acceptance evidence |
|---|---|---|---|
| T1 Bootstrap and contract | `git init`, `.gitignore`, root pnpm workspace (corepack fix), Redocly config; `api/openapi.yaml` per design §3 | — | Redocly lint clean; TS types (`openapi-typescript`) and Dart client (`dart-dio`, Docker) generate without error into a temp dir (A1 part); main agent compares operations and rules with §3 |
| T2 Mock server | Design D3, D9–D11, §4; `scripts/gen-test-hls.sh` | T1 | Tests: every operation with Ajv response checks and the negative test (A1); A2; live playlist served and probed by `ffprobe` |
| T3 Web foundation and public | Vite app, tokens (`design/tokens.json`, `scripts/gen-tokens.mjs` → web), i18n, routing and guards, API client, auth screens, settings, home, channel page with player and heartbeats | T2 | Playwright on the mock (`channel: chrome`): A3, A5, A6, A7, A9, A10, A11; route test for `/@handle`; screenshots of home, channel page and auth screens in both languages |
| — User check 1 | Visual direction (§7) from the T3 screenshots | T3 | User approval or change list (applied before T4) |
| T4 Web creator | Dashboard, channel settings, setup guide | User check 1 | Playwright: A4, A11 on creator pages; screenshots |
| T5 Web operator and README | `/admin`; root `README.md` (run mock and web, demo credentials pointer) | T4 | Playwright: A8 |
| T6a Flutter toolchain | Flutter stable, JDK, Android SDK in the user home, no sudo | — | `flutter doctor` shows the Android toolchain OK |
| T6b Emulator | Emulator and system image; boot check | T6a, user enables SVM and joins the `kvm` group | Emulator boots; `adb devices` lists it |
| T7 Flutter foundation | `app/` project, generated `api_client`, tokens → Dart, i18n, auth screens, settings | T2, T6a, User check 1 | `flutter analyze` clean; widget tests; host `flutter test` drives signup → mailbox token → verify → login → `/me` against the mock; debug APK builds |
| T8 Flutter public and creator | Home, channel page with player and heartbeats, creator dashboard, channel settings, setup guide | T7, T6b | `integration_test` on the emulator: A12; screenshots |
| — User check 2 | Flutter screens (A13) | T8 | User approval or change list |
| T9 Review | `review-agent-neon` read-only: implementation versus requirements | T5, User check 2 | Findings resolved or decided with the user |

## Progress

| Task | State |
|---|---|
| T1 | Done (`dc92f1c`) |
| T2 | Done (`54b923f`, `0b5524b`) |
| T3 | Done (`014292d`) |
| T6a | Done (toolchain in the user home, outside the repo) |
| User check 1 | Approved by the user (visual direction, brand name "Nexlive") |
| T4 | Done (`06b5c46`) |
| T7 | Done (`7ba6438`) |
| T5 | Done (`10290d0`) |
| T8 | Stage 1 done (`5df6995`, fixes `4cc158e`): host tests, APK, on-device tests written. Stage 2 (on-device run of A12) deferred with T6b |
| T6b | Deferred by the user (2026-12-04): enabling SVM waits until it is needed. Restart: user enables SVM, then T6b, then T8 stage 2 (`app/README.md`, on-device tests) and a delta review if code changes. Until then A12 rests on host widget and mock integration tests; real HLS playback and the image picker on Android are unverified. Iteration 2 (requirements R12, D1; design §6) adds device-unverified items to this restart: Flutter VOD playback and seek on the replay screen (progress bar scrubbing, no position loss on pause, background or a covering route), chat replay sync with a real player position (`VideoPlayerController.position` updates and seeks), resume at the live edge after a pause or a return from the background (E9, R1), long-window live playback (sliding window of the mock live playlist), and the chat WebSocket on Android (`web_socket_channel` to the mock through `adb reverse`, `auth` first frame, `4001` renewal after 5 minutes, reconnect after a network change). Also unverified on a device: the search keyboard (search action, dismissal, layout with the keyboard open) and lifecycle events (pause and resume of live and replay players, chat reconnect after the app returns from the background). Until then B8 rests on host widget tests, the host mock integration tests and host screenshots |
| T9 | Done: 7 findings accepted and fixed (`7c15cb6`, `4cc158e`; `docs/20261204-1240_tenant-starter-ui_impl-review.md`) |
| User check 2 | Approved by the user (2026-12-04) on host-rendered Flutter screenshots; the user only reviews results, the main agent manages the rest |
| Iteration 1 | Done, except the deferred on-device run (T6b, T8 stage 2) |
