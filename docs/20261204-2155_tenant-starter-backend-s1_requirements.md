# Tenant starter backend (S1) — Requirements (iteration 3)

Status: CONFIRMED (round 3, 2026-12-04: the user moved on to the design). Target name: "backend-s1". Design: `docs/20261204-2230_tenant-starter-backend-s1_design.md`.
Round 1 → 2: the user confirmed the main agent's reading of the round 1 rule and chose K1 = B.
Origin: iteration 1 C7 ("the real backend replaces the mock later with no client change", `docs/20261203-2340_tenant-starter-ui_requirements.md`), iteration 2 Q1/Q15/R5/R9 (`docs/20261204-1410_tenant-starter-replay-chat-search_requirements.md`). Iteration 1 and 2 rules stay valid unless changed here.

## 0. In plain terms

- We build the real starter backend: real accounts in a database, real emails, the operator command, channels, viewer count, search and the operator tools, as in iteration 1.
- The backend talks to the SaaS only through the documented S1 API. In this iteration it talks to a **fake SaaS** that answers like that API; the real SaaS is not started or connected. Later, connecting the real SaaS means changing an address and a key (plus fixing any differences found then).
- Replays, rewind and chat need SaaS parts (S4, S7) that have no API yet. Against the real backend the web and the app **hide** them; against the mock they keep working as today.
- Everything runs locally; no cloud cost.

```text
Channel page (web), backend with replays / rewind / chat unavailable
┌──────────────────────────────────────────────────────────┐
│ LOGO   Home   [Search]                   [中/EN] [Avatar] │
├──────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────────────┐                  │
│ │  ▶ live player (no rewind controls)   │  (no chat panel)│
│ └──────────────────────────────────────┘                  │
│ @handle  ● LIVE  👁 12   Title                             │
│ (no "Replays" list)                                        │
└──────────────────────────────────────────────────────────┘
Creator: no "Replays" screen, no replay links in Recent broadcasts,
no "Save replays" switch, no "Banned users" in Channel settings.
```

## 1. Request (as stated by the user)

- Round 0: front-end work seems done; start the real starter backend for the S1 scope, with the SaaS mocked first; the web and Flutter clients use that backend instead of `mock-server/`.
- Round 1: whether or not the SaaS is built, follow only the SaaS API; do not start or connect to the real SaaS. The main agent decides from the requirements; the user decides only conflicts with requirements and cost items.
- Round 2: the user confirmed the reading of round 1 and chose K1 = B.

## 2. Facts checked

| # | Fact | Source |
|---|---|---|
| H1 | Iterations 1 and 2 are done except device runs (T6b, Android) and iOS (C12); these do not block a backend | `docs/20261204-0120_tenant-starter-ui_tasks.md`, `docs/20261204-1500_tenant-starter-replay-chat-search_tasks.md` |
| H2 | The SaaS S1 is implemented (T1–T7, local compose stack); S1 design and tasks are still marked DRAFT. Not used in this iteration (round 1) | `nex-stream` git log, `deploy/local/README.md` |
| H3 | The SaaS has no machine-readable API spec. The S1 tenant API is defined by S1 design §4.1 (routes, fields, conventions) and its handlers (`services/backend/src/live_streams.rs`, `broadcasts.rs`) | `nex-stream` file search |
| H4 | S1 tenant API: `Bearer` API key; live streams (create, get, list, patch `renditions`, delete, reset-stream-key, enable, disable, terminate); broadcasts list with `live_stream_id` and `status` filters, and get; rate limit 10/s burst 20 with 429 + `Retry-After`; no webhooks (S3) | S1 design §4.1, `broadcasts.rs` |
| H5 | The starter contract contains iteration 2 parts that need S4 / S7, which have no SaaS API: replays, rewind, chat token, chat bans and messages, `save_replays`, `recent_broadcasts[].replay`. Search, viewer count, accounts and operator routes need no SaaS | `api/openapi.yaml` |
| H6 | The S1 Shield sends no CORS headers; hls.js on another origin needs them. Relevant only when the real SaaS is connected | `nex-stream` source search |
| H7 | Web E2E and Flutter integration tests drive the mock through its `/dev` routes | `web/e2e/helpers.ts`, `app/test/support/dev_api.dart` |
| H8 | The contract allows absolute `playback_url` / `cover_url`; the clients resolve both | `api/openapi.yaml` line 19, `app/lib/core/config.dart` |
| H9 | The S1 API covers every SaaS need of iteration 1 (iteration 1 design §3 mapping): verify email → create live stream; Server URL / stream key → `ingest_url` / `stream_key`; reset; quality → `renditions`; end broadcast → `terminate`; disabled → `disable` / `enable`; delete account → `DELETE`; live / reconnecting ← broadcast `live` / `interrupted`; recent broadcasts ← broadcasts list | iteration 1 design §3, H4 |

## 3. Confirmed requirements

Root:
- K2 Scope: the starter backend implements `api/openapi.yaml` with persistent storage, real email sending, the operator command (U1) and every iteration 1 rule (C1–C18, P1–P15), plus search (Q16, R11) and viewer count (C14, D9). Clients keep their code (C7), except K1.

SaaS:
- K3 The backend calls the SaaS only through the S1 tenant API (H3, H4), over HTTP, with base URL and API key from configuration. In this iteration it talks to a **fake S1** process that implements that API as documented (routes, fields, problem+json, Bearer key, 429 + `Retry-After`). The fake also has controls outside the S1 API to simulate a publish (live, reconnecting, offline) and serves a demo HLS stream at `playback_url`. The real SaaS is not started or connected.
- K9 (from K3, P2) A failed or refused SaaS call does not lose a user action: channel creation after verification is retried (dashboard "preparing", P2); other creator and operator actions report an error and change nothing in the starter. The fake can be told to fail, to check this.
- K4 Live state without webhooks: the backend polls the S1 API so a state change reaches clients within 10 s (P10, D8), within the rate limit (H4).

Replays, rewind and chat (K1 = B, user, round 2):
- K1 The backend reports replays, rewind and chat as unavailable through the contract; the mock reports them available. When unavailable, web and Flutter hide: the channel page Replays list, the replay page (its URL shows "not found"), the creator Replays screen, replay links in Recent broadcasts, "Save replays" in Channel settings, Banned users, the chat panel and the rewind controls. The backend answers the S4 / S7 routes with an error. This is a client change and an exception to C7, like Q15 and R5.

Accounts and security:
- K5 Email: sent over SMTP; locally a mail catcher replaces the mock mailbox (P4 applies only to the mock).
- K10 (from N2 of iteration 1 design §9) The backend enforces 429 with `Retry-After` on the auth routes and `GET /channels/live`, which the mock does not.

Environment and tests:
- K6 Runs locally only in this iteration (no cloud resources, no cost).
- K7 The mock stays: existing client tests (H7) and the full iteration 2 demo keep using it. The backend gets its own API tests against the contract, plus a smoke run of the web client against backend + fake S1. Flutter is checked with host tests of K1 (no device, as D1 of iteration 2).
- K8 No simulated viewers or chatters in the backend; local demo data comes from a seed command and the fake's publish controls.

Accepted risk (round 1 rule): the S1 API is DRAFT and the fake follows its documents, not the running SaaS. Differences appear only when the real SaaS is connected (later iteration); the SaaS client code changes then. H6 (CORS) is one known item for that iteration.

## 4. Out of scope

- Connecting or starting the real SaaS; cloud deployment; load or scale targets (no change from iteration 1 N1 until the design proposes otherwise).
- S4 / S7 features against the backend (K1); members-only or paid (S2), ads, usage reports (C8).
- Store submission items (C17).

## 5. Delivery

One iteration, two deliverables: 3a fake S1 + starter backend (K2–K10); 3b contract flag and client hiding in web and Flutter (K1). 3a does not depend on 3b; the web smoke run (K7) needs both.

## 6. Open

- None.
