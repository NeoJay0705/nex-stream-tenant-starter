# Tenant starter backend (S1) — Tasks (iteration 3)

Status: CONFIRMED (round 3, 2026-12-04, with the design). Review round 1 applied: `docs/20261204-2300_tenant-starter-backend-s1_design-review.md`. Design: `docs/20261204-2230_tenant-starter-backend-s1_design.md`.

Implementation agent: `system-execution-agent`. Single mode, except the parallel tasks marked below (disjoint files, no change to `pnpm-lock.yaml`, `pnpm-workspace.yaml` or generated output). A task running in parallel proves its evidence with `pnpm --filter <package>` (or `flutter` in `app/`); the main agent runs the root-wide `pnpm lint`, `pnpm typecheck` and `pnpm test` before each commit. Each task is one commit after the main agent accepts it and runs the pre-commit security check. Done rule: lint and typecheck clean (design §7). Deliverable 3a = T1–T4b, 3b = T5–T6, then T7 and T8.

| Task | Scope | Depends on | Acceptance evidence |
|---|---|---|---|
| T1 Contract and mock | Design §2 in `api/openapi.yaml`; mock `GET /v1/features` (`true`); regenerate `web/src/api/schema.d.ts` and `app/packages/api_client` | — | BA1 |
| T2 Fake S1 | `fake-saas/` package (design §3) with an exported app factory and clock; HLS generation into `fake-saas/media/hls`; root files: `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `.gitignore`, `eslint.config.mjs` if needed; README | — (parallel with T1: T1 touches none of these files) | BA2 |
| T3 Backend accounts | `backend/` skeleton (BD1–BD4, BD6, BD11–BD13, BD17, BD18), `compose.yaml`, migrations of §4.1, auth / me (without delete) / admin user search routes, mail, auth rate limit, `create-operator`, `features`, S4 / S7 routes 404, README | T1, T2 (lockfile order) | BA3 for these operations; BA6 auth-route half |
| T4a Backend SaaS actions | SaaS client (BD7), creation job (BD10), creator routes, operator suspend / disable / enable routes, delete account (§4.2, BD9) | T3 | BA4; BA3 for these operations |
| T4b Backend live state and public | Poller (BD8), public routes, viewer count (BD14), covers (BD15), live-list rate limit, `seed` (BD16) | T4a | BA5; rest of BA3; BA6 live-list half; a `seed` test against the in-process fake (idempotent, four live channels) |
| T5 Web hiding | `useFeatures()` and the hiding of design §5; Playwright spec on the mock with the flag stubbed false | T1 (parallel with T3–T4b and T6: only `web/src` and `web/e2e`) | BA8 web part; existing web E2E pass |
| T6 Flutter hiding | Feature provider and the hiding of design §5; widget tests | T1 (parallel with T3–T5: only `app/`) | BA8 Flutter part; `flutter analyze`, `dart format`, `flutter test` |
| T7 Web smoke | Playwright config (own Vite port 5174, `reuseExistingServer: false`, starts fake S1 and backend, fresh database) and specs for BA7; `pnpm test:e2e:backend`; root README section "Run against the backend" | T4b, T5 | BA7 |
| T8 Review | `review-agent-neon` read-only: implementation versus requirements | T6, T7 | Findings resolved or decided with the user |

Order: T1 ∥ T2 → T3 → T4a → T4b → T7; T5 and T6 after T1, alongside T3–T4b; T8 last.

## Progress

| Task | State |
|---|---|
| — | Not started |
