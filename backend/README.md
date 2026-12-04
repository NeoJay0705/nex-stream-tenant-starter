# backend

The real tenant starter backend. It implements the whole of `api/openapi.yaml` on PostgreSQL and
replaces `mock-server/` with no client change: **accounts** (sign-up, email verification, login with
cookie or token, logout, password reset and change, `/v1/me`, delete account), the **creator channel**
(`/v1/me/channel*`: dashboard, title and quality, cover, stream key, end broadcast), the **operator
actions** (user search, suspend, unsuspend, disable and enable channel), the **public routes** (live
list, channel page, search, heartbeat and viewer count) and `GET /v1/features`. The SaaS-backed ones
call the SaaS S1 API, and live state comes from polling it (below). Replays, rewind and chat are not
available against this backend: `GET /v1/features` returns `{"replays_and_chat": false}` and their
routes always answer `404 not_found`.

Stack: Node 22, TypeScript, Fastify 5, Kysely over `pg`, `nodemailer`, `@fastify/rate-limit`.
Requests are validated against `api/openapi.yaml` (400 `validation_failed`); with
`CONTRACT_CHECK_RESPONSES=1` responses are validated too (a mismatch is a logged 500).

## Prerequisites

- Node 22 and pnpm (`pnpm install` at the repository root).
- Docker (local Postgres and Mailpit; the tests start their own Postgres with Testcontainers).

## Run locally

```sh
docker compose -f backend/compose.yaml up -d --wait   # Postgres 16.4 on 127.0.0.1:54329, Mailpit SMTP 1025, UI/API 8025
cp backend/.env.example backend/.env                  # fake values that match the compose file
pnpm --filter fake-saas start                         # the fake SaaS on 127.0.0.1:4020 (own terminal)
pnpm --filter backend dev                             # or: start (no watch)
```

The backend runs the migrations at start and listens on `http://127.0.0.1:4030`. Emails go to Mailpit:
open <http://127.0.0.1:8025> or use its API (`/api/v1/search?query=to:<address>`, then
`/api/v1/message/{id}`, field `Text`). The web dev server reaches the backend with
`API_ORIGIN=http://localhost:4030`.

Stop with `docker compose -f backend/compose.yaml down` (`-v` also deletes the database).

## Environment

`backend/.env` is loaded when it exists; variables already in the environment win. The configuration is
validated at start and the process exits listing every problem.

| Variable                     | Default                          | Meaning                                                                         |
| ---------------------------- | -------------------------------- | ------------------------------------------------------------------------------- |
| `PORT`                       | `4030`                           | Listen port                                                                     |
| `HOST`                       | `127.0.0.1`                      | Listen address (`0.0.0.0` for a phone on the LAN)                               |
| `DATABASE_URL`               | required                         | `postgres://…`                                                                  |
| `SMTP_URL`                   | `smtp://127.0.0.1:1025`          | Mail server                                                                     |
| `MAIL_FROM`                  | `Starter <no-reply@example.com>` | Sender address                                                                  |
| `WEB_ORIGIN`                 | `http://localhost:5173`          | Origin of the web app: the links in the emails point here                       |
| `COOKIE_SECURE`              | `0`                              | `1` adds `Secure` to the `sid` cookie                                           |
| `LOG_LEVEL`                  | `info`                           | pino level; logs redact `authorization`, cookies, passwords, tokens, keys       |
| `CONTRACT_CHECK_RESPONSES`   | `0`                              | `1` validates every response against the contract                               |
| `RATE_LIMIT_AUTH_PER_MINUTE` | `20`                             | `/v1/auth/*` requests per client IP and minute (shared bucket)                  |
| `RATE_LIMIT_LIVE_PER_MINUTE` | `600`                            | `GET /v1/channels/live` per client IP and minute (own bucket)                   |
| `SCRYPT_N`                   | `131072` (2^17)                  | scrypt cost N; parameters are stored with each hash                             |
| `SAAS_BASE_URL`              | required                         | SaaS S1 API, for example `http://127.0.0.1:4020` (the fake)                     |
| `SAAS_API_KEY`               | required                         | SaaS API key, sent as `Authorization: Bearer`; never logged                     |
| `SAAS_RECONNECT_WINDOW_SECS` | `60`                             | `reconnect_window_secs` of every live stream the creation job makes (0 to 1800) |
| `POLL_INTERVAL_MS`           | `2000`                           | Milliseconds between two runs of the live-state poller                          |
| `SAAS_POLL_PAGE_SIZE`        | `100`                            | `limit` of the poller's broadcast list calls (1 to 100)                         |
| `FAKE_SAAS_CONTROL_URL`      | unset                            | Only read by `seed`: the fake's address, to publish the demo channels           |

The rate limit is in memory and per process, keyed on the client IP (`127.0.0.1` behind the Vite
proxy, so every dev client shares one bucket).

## SaaS and the fake

The backend talks to the SaaS only through `src/saas/` (typed S1 client: base URL and Bearer key from
the environment, 5 s timeout, `problem+json` errors as `SaasError` with the HTTP status). Locally the
SaaS is [`fake-saas/`](../fake-saas/README.md), which answers like the S1 tenant API;
`.env.example` holds its default address and key. The real SaaS is never contacted. Its
`/_fake/publish`, `/_fake/disconnect` and `/_fake/fault` controls stand in for an encoder and for
outages.

- **Creation job.** Verifying an email commits the user as verified and the channel as `preparing`
  (no SaaS stream). A job in the backend process (every 1 s; tests call `runCreationOnce()`) claims
  due `preparing` channels (`FOR UPDATE SKIP LOCKED`) whose user is not suspended and whose channel is
  not disabled, creates the live stream with the stored quality mode and `SAAS_RECONNECT_WINDOW_SECS`,
  stores its id, `ingest_url` and `playback_url`, and commits. On failure it retries with a delay of
  2 s doubling up to 60 s, for ever; the channel stays `preparing`. A disabled or suspended channel
  waits (and shows `disabled`) until it is enabled.
- **Actions.** Stream key, reset, quality change, end broadcast, suspend, unsuspend, disable, enable
  and delete account call the SaaS inside the database transaction that holds the channel row lock
  and commit only after the SaaS succeeded. Any SaaS failure (timeout, network, any 4xx or 5xx)
  answers `503 saas_unavailable`, changes nothing in the starter and logs the SaaS status; every action
  is idempotent, so the user retries. Only `DELETE` answering 404 counts as done. A channel still
  `preparing` has no stream: quality, title, flags and delete are stored or applied without a SaaS call,
  the stream key routes answer `409 channel_preparing`.
- **Stream keys** are never stored or logged by the starter; they are read from the SaaS on demand.
- The fake keeps its state in memory. After restarting it the stored stream ids are unknown (SaaS 404,
  so those actions answer 503). **Reset:** after a fake restart recreate the database with
  `docker compose -f backend/compose.yaml down -v` (then `up -d --wait` again, and `seed`).

## Live state: the poller

There are no webhooks, so state arrives by polling. A loop in the backend process (every
`POLL_INTERVAL_MS`, default 2 s; tests call `pollOnce()`) lists the S1 broadcasts with `status=live`
and `status=interrupted` (all pages, `SAAS_POLL_PAGE_SIZE` per page) and stores them in `broadcasts`
(state, renditions, `started_at`, `ended_at`). That is about one request per second, inside the S1
rate limit, and a state change reaches the clients within about 2 s plus their own polling.

- Broadcasts of a live stream that is not one of our channels are ignored.
- A stored open broadcast that is in neither list is read with `GET /broadcasts/{id}` and the status
  it returns is stored (so a broadcast that moved between the two list calls is not ended wrongly);
  a 404 means ended now. This is also how a broadcast whose reconnect window passed becomes `ended`
  (with the SaaS `ended_at`) and shows in Recent broadcasts.
- A SaaS error is logged and the stored state stays; the next tick retries.
- Each write holds the channel row lock, like the SaaS-backed actions, and a broadcast that an
  action ended locally is not reopened from a stale list: when a list says open, the broadcast is
  read again and what the SaaS answers is stored.
- `server_url_changed` (set when the quality mode changes) is cleared when a **new** broadcast of the
  channel is first stored with the renditions that equal the stored quality mode; the poll of the
  running old broadcast does not clear it.
- A broadcast that starts and ends between two polls (under 2 s) is not recorded.

## Public routes

- `GET /v1/channels/live`: channels that are `live` or `reconnecting` and not disabled (channel flag
  or suspended owner), by viewer count descending then handle, at most 50 (the first is the featured
  channel). Rate limit: `RATE_LIMIT_LIVE_PER_MINUTE` per client IP and minute, then `429 rate_limited`
  with `Retry-After`.
- `GET /v1/channels/{handle}`: 404 for an unknown handle, a `preparing` channel or a deleted account;
  status `disabled` when disabled or the owner is suspended; `playback_url` is the stored SaaS URL only
  while `live` or `reconnecting`, else `null`; `rewind` is always `false`.
- `GET /v1/search/channels?q=`: `q` trimmed, 2 to 50 characters (else 400); case-insensitive
  substring over handle, display name and stored title (`%`, `_` and `\` match literally); excludes
  `preparing` and disabled channels; on-air channels first by viewers then handle, the rest by handle;
  at most 50.
- `POST /v1/channels/{handle}/heartbeat`: 204; the same 404 rules as the channel page (a disabled
  channel still answers 204, as the mock). Viewer counts are in memory per channel: `viewer_id` →
  last seen; the count is the distinct ids seen in the last 35 s, `0` unless `live` or `reconnecting`.
  One process only; a restart resets the counts for at most 35 s.
- Covers: `PUT /v1/me/channel/cover` (multipart field `file`, JPEG, PNG or WebP by magic bytes, at
  most 5 MB, else 400) stores the image in the `covers` table (`bytea`) and replaces the previous one;
  `cover_url` is the relative `/media/covers/{id}`, served with the stored content type (404 when
  unknown).

## Seed (development only)

`seed` creates the demo accounts of `mock-server/README.md` ("Demo accounts": operator, `@newbie`
unverified, `@streamer`, four live and four offline demo channels with their display names and
titles) that do not exist yet; every password is the documented fake `Demo-Pass-1234`. It is
idempotent (a second run creates nothing and reports what exists). Verified users get their channel
and SaaS live stream through the creation function directly; no running backend is needed (the
database, the SaaS and, for the unverified account's mail, SMTP must be reachable). It does not make
simulated viewers, replays or chat (K8) and refuses to run with `NODE_ENV=production`.

```sh
# the fake and Postgres are running (see "Run locally"); publish the four demo live channels too:
FAKE_SAAS_CONTROL_URL=http://127.0.0.1:4020 pnpm --filter backend seed
```

With `FAKE_SAAS_CONTROL_URL` set it reads the stream keys of `aurora`, `pixel_pete`, `chef_mia` and
`lofi_luna` through the SaaS client and publishes them with the fake's `POST /_fake/publish`; the
running backend's poller lists them as live within a few seconds. Without it the accounts are made
and nothing is published. The command exits 1 and prints the problems when a step did not work (for
example the SaaS is down); running it again continues.

## Test

```sh
pnpm --filter backend test        # needs Docker: one Postgres container, a fresh database per test file
pnpm --filter backend lint
pnpm --filter backend typecheck
```

Tests use an in-memory mailer, an injected clock (shared with the in-process fake, so the reconnect
window ends by advancing it), `pollOnce()` instead of the loop (page size 2 where paging matters), `CONTRACT_CHECK_RESPONSES=1` and the fake SaaS
running in process on a random port (`buildFakeSaas` from the `fake-saas` workspace package, a
`devDependency`).

## Create an operator

Operators are made by command (verified, no handle, no channel). The password is read from standard
input, so it stays out of the shell history and the process list:

```sh
printf '%s\n' 'a-long-password' | pnpm --filter backend create-operator --email ops@example.com --display-name Ops
```

It refuses an email that already exists (exit code 1). The database must be reachable
(`DATABASE_URL`); the migrations are applied first.

## Layout

- `src/app.ts`: `buildApp({ config, db, clock, mailer }, options)`, the Fastify app factory; it opens and
  closes nothing it was given.
- `src/routes/`: handlers by `operationId`: `accounts.ts`, `creator.ts` (`/me/channel*`), `covers.ts`
  (cover upload and `/media/covers/{id}`), `public.ts` (live list, channel, search, heartbeat),
  `admin.ts` (operator actions), `saas-actions.ts` (row lock and SaaS-call helpers), `unavailable.ts`
  (always-404). Every operation of the contract has a handler (start-up refuses to run otherwise).
- `src/saas/`: the S1 client (`client.ts`, `types.ts`, `errors.ts`); `src/creation.ts`: the creation job;
  `src/poller.ts`: the live-state poller; `src/loop.ts`: the shared loop runner; `src/viewers.ts`:
  the viewer counts; `src/seed.ts`: the demo data.
- `src/contract.ts`: loads `api/openapi.yaml` into Ajv validators.
- `src/db/`: Kysely types and the migrations (`migrateToLatest`).
- `src/mailer.ts`, `src/mail-templates.ts`: SMTP and in-memory mailers, mail texts (`zh-TW` or English).
- `src/index.ts`: start-up (migrate, creation loop, poller, listen); `src/cli/create-operator.ts`,
  `src/cli/seed.ts`.
