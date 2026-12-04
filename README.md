# nex-stream tenant starter (Nexlive)

A demo / template **tenant** of the nex-stream live-streaming SaaS. It shows how a tenant builds its own
product on the starter backend API: a web app and a mobile app (brand "Nexlive") where creators sign up,
get a channel and an ingest address, and viewers watch live channels.

The clients run against a **mock of the starter backend** (`mock-server/`, iterations 1 and 2) or against
the **real starter backend** (`backend/`, iteration 3); both implement the API contract in
[`api/openapi.yaml`](api/openapi.yaml), so switching is configuration only. The backend talks to the
SaaS S1 tenant API, played locally by a fake (`fake-saas/`). Replays, rewind and chat (iteration 2) are
only available against the mock: the backend reports `GET /v1/features` →
`{"replays_and_chat": false}` and the clients hide them. The live chat is a second, SaaS-side contract
([`api/chat-protocol.md`](api/chat-protocol.md)) that the mock plays in the same process.

| Part                   | What it is                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| Viewers                | Home with live channels, channel page with HLS playback, viewer count and live status                   |
| Replays and rewind     | Replays on the channel page, replay page (web and app); rewind in a live stream's DVR window (web only) |
| Live chat              | Chat beside the player (web and app): verified users post, guests read, the owner deletes and bans      |
| Search                 | Header search box (web and app): channels by handle, display name or title                              |
| Creators               | Sign up, verify email, dashboard, channel settings, Replays screen, banned users, setup guide           |
| Operators (web only)   | Operator console: find a user, disable / enable a channel, suspend / unsuspend an account               |
| Accounts and languages | Email + password, password reset, profile and language (zh-TW and English) in web and app               |

## Repository layout

| Path                          | Content                                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------------------------- |
| [`api/`](api)                 | `openapi.yaml` (the API contract, source of truth); `chat-protocol.md` + schema (the chat contract) |
| [`mock-server/`](mock-server) | Stateful in-memory mock of the starter backend (Fastify, validates the contract)                    |
| [`backend/`](backend)         | The real starter backend (Fastify, PostgreSQL, SMTP, SaaS S1 client and live-state poller)          |
| [`fake-saas/`](fake-saas)     | Fake of the SaaS S1 tenant API (in memory) with controls to publish and fault; local SaaS stand-in  |
| [`web/`](web)                 | React + Vite + TypeScript web app and its Playwright E2E tests                                      |
| [`app/`](app)                 | Flutter app for Android and iOS, with the generated Dart client in `app/packages/api_client`        |
| [`design/`](design)           | Design tokens (`tokens.json`), the source of the web CSS and the Dart theme                         |
| [`scripts/`](scripts)         | Token generator, test HLS generator, Dart client generator                                          |
| [`docs/`](docs)               | Requirements, design and task documents                                                             |

## Prerequisites

- **Node.js 22** and **corepack ≥ 0.36**, which provides the pnpm version pinned in `package.json`
  (`corepack enable`, then `pnpm` picks the pinned version).
- **FFmpeg** (`ffmpeg` on the `PATH`): the mock generates its demo HLS stream from it.
- **Google Chrome** for the web E2E tests (H.264 playback; Playwright uses the installed Chrome).
- **Docker**, only to regenerate the Dart client.
- **Flutter toolchain** (Flutter 3.50.1, JDK 21, Android SDK), only for `app/`.

## Quick start (mock + web)

```sh
pnpm install
pnpm --filter mock-server dev   # mock API on :4010 (generates demo HLS segments on first run)
pnpm --filter web dev           # web app on http://localhost:5173
```

The dev server proxies `/v1`, `/media` and `/chat` (the chat WebSocket and chat replay) to the mock. Open <http://localhost:4010/dev> for the mock's
dev page (mailbox with the verification and reset links, live / offline switches, reset).

**Demo accounts:** the seeded accounts (operator, unverified user, streamer, demo channels) and their
fake shared password are listed in [`mock-server/README.md`](mock-server/README.md#demo-accounts).
Sign-up works too: the verification mail appears in the dev page mailbox.

**Replays, chat and search (iteration 2):** every seeded channel has ready replays with a chat replay.
The seeded live channels run simulated chatters (`MOCK_DRIFT=0` turns them off). To try the chat, log in
as a seeded user (for example `streamer@example.com`) and open a live channel such as `/@aurora`; log in
as that channel's owner (`aurora@example.com`) to delete messages and ban users, and manage the list in
Channel settings → Banned users. Log out to read as a guest. The chat client lives in
[`web/src/chat/`](web/src/chat) (WebSocket, token renewal, reconnect, chat replay paging); the frames,
close codes and posting rules are in [`api/chat-protocol.md`](api/chat-protocol.md).

### From other devices on the LAN

To open the web app on a phone, listen on all interfaces and point the mail links at this machine's
LAN address:

```sh
WEB_ORIGIN=http://<lan-ip>:5173 pnpm --filter mock-server dev
pnpm --filter web dev:lan       # web app on port 5173, all interfaces
```

The mock always listens on all interfaces and has open dev routes and demo accounts; use this only on a
trusted network. See [`web/README.md`](web/README.md).

## Run against the backend

The real backend (`backend/`) stores its data in PostgreSQL, sends mail through SMTP and uses the SaaS S1
API, which locally is the fake (`fake-saas/`). The real SaaS is never contacted. Prerequisites: those of
the quick start and **Docker** (Postgres and Mailpit). Every value below is fake.

```sh
docker compose -f backend/compose.yaml up -d --wait   # Postgres :54329, Mailpit SMTP :1025 and UI :8025
pnpm --filter fake-saas start                         # fake SaaS on :4020 (own terminal)
cp backend/.env.example backend/.env                  # once; fake values that match the compose file
pnpm --filter backend start                           # backend on :4030 (own terminal)
API_ORIGIN=http://localhost:4030 pnpm --filter web dev   # web app on http://localhost:5173
```

- **Flutter:** `adb reverse tcp:4030 tcp:4030` and `adb reverse tcp:4020 tcp:4020` (the playback URLs
  point at the fake), then, from `app/`, `flutter run --dart-define=API_BASE_URL=http://localhost:4030`.
- **Demo data:** `FAKE_SAAS_CONTROL_URL=http://127.0.0.1:4020 pnpm --filter backend seed` creates the demo
  accounts of the mock (same fake password, see [`mock-server/README.md`](mock-server/README.md#demo-accounts))
  and publishes the four demo live channels. It is idempotent.
- **Operator:** `printf '%s\n' 'a-long-password' | pnpm --filter backend create-operator --email ops@example.com --display-name Ops`
  (the password is read from standard input).
- **Mail:** the verification and reset links arrive in Mailpit, <http://127.0.0.1:8025>.
- **Go live:** copy the stream key from the creator dashboard (Show) and publish it with the fake's
  control: `curl -s -X POST localhost:4020/_fake/publish -H 'content-type: application/json' -d '{"stream_key":"<key>"}'`.
  The backend polls the fake every 2 s, so the channel shows live within a few seconds. See
  [`fake-saas/README.md`](fake-saas/README.md) for `/_fake/disconnect` and `/_fake/fault`.
- **Hidden features:** against the backend replays, rewind and chat are not available and the clients
  hide them; they stay available against the mock.
- **Reset:** the fake keeps its state in memory. After restarting it the stored stream ids are unknown, so
  recreate the database too: `docker compose -f backend/compose.yaml down -v`, then `up -d --wait` again.
- **Smoke test:** `pnpm test:e2e:backend` recreates the compose services (`down -v`, `up -d --wait`),
  starts the fake (4020), the backend (4030, environment passed explicitly, no `.env` needed) and its own
  Vite server (5174), then runs the Playwright specs in `web/e2e-backend/` in Chrome: sign-up and mail,
  operator, publish and playback, End broadcast, seed. Stop anything on those ports first. The services stay
  up afterwards; stop them with `docker compose -f backend/compose.yaml down -v`.

Details: [`backend/README.md`](backend/README.md) and [`fake-saas/README.md`](fake-saas/README.md).

## The app (Flutter)

```sh
pnpm --filter mock-server dev   # API mock on :4010
cd app
adb reverse tcp:4010 tcp:4010   # Android emulator / device reaches the host mock
flutter run                     # API_BASE_URL defaults to http://localhost:4010
```

Point the app at another API origin (without `/v1`) with
`flutter run --dart-define=API_BASE_URL=<origin>`. Setup of the toolchain, checks and the app layout are
in [`app/README.md`](app/README.md). The app has no operator screens.

## Checks

From the repository root:

```sh
pnpm lint          # ESLint + Prettier in all packages, generated files up to date
pnpm typecheck     # tsc --noEmit in all packages
pnpm test          # Vitest: mock server contract tests, web unit tests
pnpm test:e2e      # Playwright in Chrome: starts the mock (MOCK_DRIFT=0, port 4010) and Vite (5173)
pnpm test:e2e:backend  # Playwright smoke run against the backend (needs Docker; see "Run against the backend")
pnpm lint:api      # Redocly lint of api/openapi.yaml
```

`pnpm test:e2e` uses ports 4010 and 5173 (it reuses a running dev server on 5173 but always starts its
own mock, so stop a running mock first). Tests share the mock's state and reset it before each test.

Flutter checks, from `app/`:

```sh
flutter analyze
dart format --set-exit-if-changed lib test
flutter test                              # includes the integration test (starts a mock on port 4011)
flutter test --exclude-tags integration   # without Node
flutter build apk --debug
```

## Regeneration scripts

Generated files are committed; run these after changing their sources.

| Command                              | Regenerates                                         | From                               |
| ------------------------------------ | --------------------------------------------------- | ---------------------------------- |
| `pnpm gen:api:web`                   | `web/src/api/schema.d.ts` (TypeScript API types)    | `api/openapi.yaml`                 |
| `scripts/gen-dart-client.sh`         | `app/packages/api_client` (needs Docker and `dart`) | `api/openapi.yaml`                 |
| `pnpm gen:tokens`                    | `web/src/styles/tokens.css`                         | `design/tokens.json`               |
| `node scripts/gen-tokens.mjs --dart` | `app/lib/theme/tokens.g.dart`                       | `design/tokens.json`               |
| `pnpm --filter mock-server gen:hls`  | Demo HLS segments of the mock (not committed)       | `scripts/gen-test-hls.sh` (FFmpeg) |

`pnpm lint` fails when a generated web file is stale.

## Documentation

- Requirements: [`docs/20261203-2340_tenant-starter-ui_requirements.md`](docs/20261203-2340_tenant-starter-ui_requirements.md)
- Design (decisions, API overview, acceptance tests): [`docs/20261204-0120_tenant-starter-ui_design.md`](docs/20261204-0120_tenant-starter-ui_design.md)
- Iteration 2 (replays, rewind, live chat, search): [requirements](docs/20261204-1410_tenant-starter-replay-chat-search_requirements.md), [design](docs/20261204-1500_tenant-starter-replay-chat-search_design.md)
- Iteration 3 (starter backend on the SaaS S1 API): [requirements](docs/20261204-2155_tenant-starter-backend-s1_requirements.md), [design](docs/20261204-2230_tenant-starter-backend-s1_design.md), [tasks](docs/20261204-2230_tenant-starter-backend-s1_tasks.md), [design review](docs/20261204-2300_tenant-starter-backend-s1_design-review.md)
- Chat contract (WebSocket frames, close codes, posting rules, chat replay): [`api/chat-protocol.md`](api/chat-protocol.md) with the JSON Schema [`api/chat-protocol.schema.json`](api/chat-protocol.schema.json)
- Tasks: [`docs/20261204-0120_tenant-starter-ui_tasks.md`](docs/20261204-0120_tenant-starter-ui_tasks.md)
- Reviews: [requirements](docs/20261204-0100_tenant-starter-ui_requirements-review.md), [design](docs/20261204-0130_tenant-starter-ui_design-review.md)
- Per package: [`web/README.md`](web/README.md), [`mock-server/README.md`](mock-server/README.md), [`backend/README.md`](backend/README.md), [`fake-saas/README.md`](fake-saas/README.md), [`app/README.md`](app/README.md)

## Notes

- All credentials, emails and hosts in the repository are fake (`example.com`); the mock keeps its state
  in memory only.
- The operator account is part of the mock seed. With the real backend it is created by a command
  (design decision U1, `create-operator`).
