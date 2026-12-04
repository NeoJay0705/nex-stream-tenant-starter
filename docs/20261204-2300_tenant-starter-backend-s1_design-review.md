# Tenant starter backend (S1) — Design review round 1

Reviewer: `review-agent-fable` (read-only) on design round 1 and tasks round 1. Verdict: not ready until F3–F8, F15, F19, F22 and F23 are applied. The main agent evaluated every finding against the requirements (`docs/20261204-2155_tenant-starter-backend-s1_requirements.md`); none conflicts with a requirement or adds cost, so no user decision is needed. Applied in design round 2 and tasks round 2.

Reviewer confirmations: §3 matches the S1 source (routes, fields, status codes, list rules, end reasons); no client change beyond K1 is needed (both clients fall back to a generic error for unknown codes; absolute `playback_url` works; `API_ORIGIN` exists).

| ID | Sev | Finding | Decision | Applied in |
|---|---|---|---|---|
| F1 | low | Fake omits the S1 live stream list although K3 says "implements that API" | Accept as a recorded narrowing (only what the backend uses) | Design §3 |
| F2 | low | Items without a requirement | Accept, see "Removed" below | BD9, BD11, BD13, §3, §4.3 |
| F3 | high | A channel disabled or suspended while `preparing` gets an enabled SaaS stream (P8) | Accept: the creation job skips effectively disabled channels; BA4 case | BD10, BA4 |
| F4 | medium | Creation job without the channel row lock | Accept: `FOR UPDATE SKIP LOCKED`, SaaS call inside the transaction | BD10 |
| F5 | medium | SaaS 4xx answers undefined | Accept: any non-success → 503 `saas_unavailable`, except `DELETE` 404; BA4 case | BD9, BA4 |
| F6 | medium | Poller race between two lists, 404 on read, orphan streams | Accept | BD8 |
| F7 | medium | scrypt N = 2^15, r = 8 exceeds Node's default `maxmem` (reviewer reproduced) | Accept: OWASP N = 2^17 with `maxmem` 256 MiB; tests N = 2^14 | BD11 |
| F8 | medium | No injectable clock or manual ticks; tests would wait | Accept: clock, `pollOnce()`, `runCreationOnce()`, reconnect window from configuration | BD4, BD10, §3 |
| F9 | low | Stored broadcast stays live after disable/suspend; second SaaS call in end-broadcast | Accept: mark ended locally in the same transaction | BD9, §4.2 |
| F10 | low | `server_url_changed` cleared by a broadcast that started before the change | Accept: clear only when the broadcast's `renditions` equals the stored mode | §4.2, BA5 |
| F11 | low | Replay route flashes Not found while the flag loads | Accept | §5 |
| F12 | low | Live-list limit 120/min too low for polling viewers behind one address | Accept: 600/min | BD13 |
| F13 | low | Listen address unstated; §6 "JSON-only bodies" wrong | Accept: `127.0.0.1` default, `HOST` override; wording fixed | BD18, §6 |
| F14 | low | Seed flow unclear | Accept | BD16 |
| F15 | medium | BA3 misses it1 rules covered by web E2E before | Accept: cases enumerated | BA3 |
| F16 | low | BA2 misses list filter, paging, no-op actions, playlist | Accept | BA2 |
| F17 | low | BA4 lacks F3/F5 cases; BA5 never pages | Accept | BA4, BA5 |
| F18 | low | BA7 step 5 duplicates; locale subject; rewind unchecked; repeat runs | Accept: step removed, locale subject and `rewind: false` in BA3, fresh database per run | BA3, BA7 |
| F19 | medium | T3 evidence BA6 needs a T4 route | Accept: BA6 split | Tasks T3, T4b |
| F20 | low | T4 too large; seed without evidence | Accept: T4a / T4b, seed test | Tasks |
| F21 | low | T2 misses factory export, root files, HLS step | Accept | Tasks T2 |
| F22 | medium | Root-wide checks break parallel tasks | Accept: per-package evidence; root checks by the main agent before commit | Tasks |
| F23 | medium | Web hiding first exercised at T7 | Accept: stubbed-flag Playwright spec on the mock in T5 | BA8, Tasks T5 |
| F24 | low | Smoke could reuse a mock-mode Vite | Accept: port 5174, no reuse | BA7, Tasks T7 |
| F25 | low | Debug APK not needed for K1 | Accept: removed | Tasks T6 |

Removed (from F2 and the "unnecessary items" list): session idle expiry and hourly cleanup; poller 429 pause and `Retry-After` on 503; second SaaS call in end-broadcast; `TRUST_PROXY`; fake `PATCH reconnect_window_secs` and `/_fake/reset`; the second feature flag (one flag `replays_and_chat`, because K1 hides them together); BA7 operator-disable step and locale subject; T6 debug APK.
Added (from "missing items"): reviewer's optional persistence case (a second app on the same database keeps session and channel) in BA3, because K2 asks for persistent storage.
