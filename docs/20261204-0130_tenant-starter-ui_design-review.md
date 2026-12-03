# Tenant starter UI — Design and tasks review round 1 (evaluation)

Reviewed: frozen snapshots of the requirements (sha256 `2d17e40a…`), design (`186687cc…`) and tasks (`ec427a00…`). Reviewer: `review-agent-fable`, read-only. Verdict: ready after fixes (high 2, medium 12, low 12).
Main-agent checks: requirement IDs and quotes match the snapshots; D5 (React Router has no partial dynamic segments) matches known library behavior and gets a route test in T3; D10 is handled by choosing OpenAPI 3.0.3 and generating both clients in T1.

| ID | Finding (short) | Decision | Applied as |
|---|---|---|---|
| D1 (high) | 10 s poll cannot meet a 10 s bound | Accept | Design D8: poll 5 s, budget client 5 s + backend 5 s |
| D2 (high) | Suspended → 404 contradicts P8; flags undefined | Accept | §3 two flags, effective disabled, unsuspend clears own flag |
| D3 | `preparing` and operator channel behavior undefined | Accept | §3 rules |
| D4 | Session rules for signup / resend / verify | Accept | §3 Auth row |
| D5 | `/@:handle` route not supported | Accept | §5 `/:atHandle`; route test in T3 |
| D6 | URL hosts, cleartext, emulator vs device | Accept | Design D12 |
| D7 | Flutter tests cannot use HTML dev pages | Accept | Design D10 JSON routes |
| D8 | Viewer drift makes A6 flaky | Accept | D9, D10 `MOCK_DRIFT=0`, A6 two contexts |
| D9 | Response validation mechanism unclear | Accept | D3 Ajv + 500; negative test in A1 |
| D10 | Dart generator vs OpenAPI 3.1 | Accept | D2 OpenAPI 3.0.3; generation proven in T1 |
| D11 | Native picker in integration tests | Accept | D5 provider override |
| D12 | `Secure` cookie on localhost | Accept | D6 env flag |
| D13 | Paging, cover delete, mock 429, N3/N4 unverified | Accept | D2 single capped page; cover delete removed; mock 429 not enforced; N3 reduced to verified targets; N4 removed |
| D14 | Broadcast fields, quality enum, end-broadcast offline | Accept | §3 Creator row and rules |
| D15 | Font source | Accept | D14 |
| D16 | External VOD test stream | Accept | D11 local looping live playlist |
| D17 | 360 vs 390 px | Accept | A11 at 360 px |
| D18 | Body on DELETE | Accept | `POST /me/delete` |
| D19 | Missing acceptance (a–g) | Accept | A2 (API rules), A3 (guards), A4 (P15), A9 (settings), A12 (P8 on Flutter) |
| D20 | A14 not a requirement; A3 duplicates A2 | Accept | Global done rule; acceptance renumbered |
| D21 | T4 evidence needs T5 screens | Accept | Tasks re-cut: T3 public + auth, T4 creator |
| D22 | T8 blocked by KVM | Accept | T6a SDK (no KVM), T6b emulator; T7 host test against the mock |
| D23 | Visual check too late, Flutter unchecked | Accept | User check 1 after T3 (before T4 and T7); User check 2 after T8 |
| D24 | T1 evidence not producible | Accept | Bootstrap merged with the contract; tokens in T3 / T7; README in T5 |
| D25 | T3 mock evidence incomplete | Accept | A2 |
| D26 | Operator command deferred without confirmation | Accept | Design U1 for the user |

No finding rejected. Result: 9 tasks (T1–T5, T6a, T6b, T7, T8) + review T9, two user checks.
