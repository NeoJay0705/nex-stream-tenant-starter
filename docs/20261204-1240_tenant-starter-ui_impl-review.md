# Tenant starter UI — Implementation review round 1 (T9, evaluation)

Reviewed: HEAD `1c6756c`. Reviewer: `review-agent-neon`, read-only. Verdict: changes required (high 2, medium 3, low 2).
Main-agent checks: N1 (`MyChannelNotifier` does not depend on the session), N2 (web has no 401 session clear; `WithChannel` renders stale data first) and N5 (`a12_test.dart` names vs seed `Aurora Vale` / `Demo Streamer`) confirmed in the code.

| ID | Finding (short) | Decision | Correction |
|---|---|---|---|
| N1 (high) | Flutter: stale channel and stream key of the previous user after logout / account switch | Accept | Channel state depends on the session; creator widgets keyed by user; key cleared on hide / dispose |
| N2 (high) | Web: a revoked session (suspend) leaves the user on a stale dashboard | Accept | Any 401 clears the session cache; guards redirect to login |
| N3 | Flutter: home preview keeps decoding behind other tabs / pages | Accept | Pause when the route or tab is not visible (`TickerMode`) |
| N4 | Both: password reset success leaves a revoked session cached | Accept | Clear the session before going to login |
| N5 | Flutter on-device tests use wrong seed names; A12 gaps | Accept | Fix names; add preparing, cover on home card, featured, resend assertions |
| N6 | Web: no unit test for unknown error codes; viewer id regenerates when storage fails | Accept | Unit tests; module-level fallback id |
| N7 | Flutter: guests cannot switch language (P5) | Accept | Language switch reachable by guests |

Delta review after the corrections: the main agent re-runs all checks; findings N1–N7 must each have a test.

## Correction result (main-agent verification)

- Web (N2, N4, N6): unit 19/19, E2E 61/61 (new `web/e2e/session.spec.ts`); the N2/N4 tests and the viewer-id test fail with the fix reverted.
- App (N1, N3, N4, N5, N7): `flutter analyze` clean, `flutter test` 117 pass, debug APK builds; N1/N3/N4/N7 tests fail with the fix reverted. N5 compiles; it runs in T8 stage 2.
- Accepted limitation: a stream key that the user copied to the system clipboard stays there after logout (an explicit user action; the app cannot own the clipboard).
