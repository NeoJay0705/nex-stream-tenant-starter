# backend

The real tenant starter backend. It implements `api/openapi.yaml` on PostgreSQL and replaces
`mock-server/` with no client change. This part has the **accounts**: sign-up, email verification,
login (cookie or token), logout, password reset and change, `/v1/me`, the operator user search, and
`GET /v1/features`. Channel features (creator dashboard, public channels, search, operator
suspend/disable) come with the SaaS client in later tasks; until then those routes answer the generic
`404`. Replays, rewind and chat are not available against this backend: `GET /v1/features` returns
`{"replays_and_chat": false}` and their routes always answer `404 not_found`.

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

| Variable                     | Default                          | Meaning                                                                   |
| ---------------------------- | -------------------------------- | ------------------------------------------------------------------------- |
| `PORT`                       | `4030`                           | Listen port                                                               |
| `HOST`                       | `127.0.0.1`                      | Listen address (`0.0.0.0` for a phone on the LAN)                         |
| `DATABASE_URL`               | required                         | `postgres://…`                                                            |
| `SMTP_URL`                   | `smtp://127.0.0.1:1025`          | Mail server                                                               |
| `MAIL_FROM`                  | `Starter <no-reply@example.com>` | Sender address                                                            |
| `WEB_ORIGIN`                 | `http://localhost:5173`          | Origin of the web app: the links in the emails point here                 |
| `COOKIE_SECURE`              | `0`                              | `1` adds `Secure` to the `sid` cookie                                     |
| `LOG_LEVEL`                  | `info`                           | pino level; logs redact `authorization`, cookies, passwords, tokens, keys |
| `CONTRACT_CHECK_RESPONSES`   | `0`                              | `1` validates every response against the contract                         |
| `RATE_LIMIT_AUTH_PER_MINUTE` | `20`                             | `/v1/auth/*` requests per client IP and minute (shared bucket)            |
| `RATE_LIMIT_LIVE_PER_MINUTE` | `600`                            | `GET /v1/channels/live` per client IP and minute (used in a later task)   |
| `SCRYPT_N`                   | `131072` (2^17)                  | scrypt cost N; parameters are stored with each hash                       |
| `SAAS_BASE_URL`              | unset                            | SaaS S1 API (used in a later task)                                        |
| `SAAS_API_KEY`               | unset                            | SaaS API key; never logged                                                |

The rate limit is in memory and per process, keyed on the client IP (`127.0.0.1` behind the Vite
proxy, so every dev client shares one bucket).

## Test

```sh
pnpm --filter backend test        # needs Docker: one Postgres container, a fresh database per test file
pnpm --filter backend lint
pnpm --filter backend typecheck
```

Tests use an in-memory mailer, an injected clock and `CONTRACT_CHECK_RESPONSES=1`.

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
- `src/routes/`: handlers by `operationId`; `unavailable.ts` holds the always-404 operations.
- `src/contract.ts`: loads `api/openapi.yaml` into Ajv validators.
- `src/db/`: Kysely types and the migrations (`migrateToLatest`).
- `src/mailer.ts`, `src/mail-templates.ts`: SMTP and in-memory mailers, mail texts (`zh-TW` or English).
- `src/index.ts`: start-up (migrate, listen); `src/cli/create-operator.ts`.
