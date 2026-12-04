# Tenant starter replay, chat and search — Requirements review (round 1)

Reviewer: `review-agent-fable` (read-only). Document: `docs/20261204-1410_tenant-starter-replay-chat-search_requirements.md` (status round 3). The main agent re-checked the evidence of F1 (`app/lib/features/player/stream_player.dart` pause button and background pause; `ExoPlayerEventListener.kt` behind-live-window handling), F6 (`api/openapi.yaml` `recent_broadcasts` `maxItems: 10`) and F9 (S7 R10.2 is **(A)**). All findings accepted; the changes are R1–R14 in the requirements document. Items that change an agreed choice or add risk are marked "user" and are confirmed in the final confirmation.

| ID | Severity | Finding (short) | Decision | Change |
|---|---|---|---|---|
| F1 | high | Flutter pause / background with a 30 min window leaves the viewer behind live with no way back (D2 has no "LIVE" on Flutter) | Accept (user) | R1 |
| F2 | medium | Chat closed when offline / disabled cannot be enforced by the client; S7 has no room close | Accept | R2 |
| F3 | medium | Suspended or deleted users keep posting until the chat token expires; S7 has no revocation | Accept (user) | R3 |
| F4 | medium | Chat replay alignment by `PROGRAM-DATE-TIME` is not available in `video_player`; Q15 covers only live chat | Accept | R4 |
| F5 | medium | Q7 assumes a sliding-window DVR playlist; S4 may choose time-shifted requests | Accept (user) | R5 |
| F6 | medium | Replays exceed the 10 recent broadcasts and the 50-item page; no place to manage all replays | Accept | R6 |
| F7 | medium | Unban needs a banned-users list; ban effect undefined | Accept | R7 |
| F8 | medium | Account deletion scope for chat messages and replays is ambiguous | Accept (user) | R8 |
| F9 | low | G3 omits that the token model R10.2 is (A); the Q15 risk is wider | Accept (user) | R9 |
| F10 | low | Without S2, a hidden replay's media URL still plays | Accept | R10 |
| F11 | low | Search: name sort, `reconnecting`, `preparing`, null title undefined | Accept | R11 |
| F12 | low | D1 does not list what stays unverified on a device | Accept | R12 |
| F13 | low | G6 and Q8 are superseded by G9 and D2 | Accept | R13 |
| F14 | low | Cover snapshot per broadcast is unnecessary | Accept (user) | R14 |
