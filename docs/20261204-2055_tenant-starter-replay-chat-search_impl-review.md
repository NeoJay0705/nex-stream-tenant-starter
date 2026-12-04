# Tenant starter replay, chat and search — Implementation review (T7)

Reviewer: `review-agent-neon` (read-only), implementation `907dff5..542db4f` versus `docs/20261204-1410_tenant-starter-replay-chat-search_requirements.md`. Coverage: every Q/D/R item OK except the items below. Reviewer checks: Redocly lint, lint, typecheck, mock 108 and web 64 unit tests, `flutter analyze`, format, `flutter test` 264, security greps. The main agent re-checked each finding in the code (`web/src/auth/useAuth.ts` `useLogout`, `web/src/pages/Settings.tsx` account deletion, `web/src/components/ChatPanel.tsx` `moderate`, `mock-server/src/chat.ts` `chatTick`, `README.md` feature table).

| ID | Sev | Finding | Decision | Reason |
|---|---|---|---|---|
| N1 | medium | Web keeps `myReplays` and `chatBans` caches across logout and account deletion; deletion leaves replay and search caches stale | Accept | C2 real accounts: one account must not see another account's data |
| N2 | low | Owner cannot delete their own chat messages in the UI (web, Flutter) | Accept | Q12 "the channel owner deletes messages" is not limited to others' messages; only self-ban is invalid |
| N3 | low | Mock chatters crash on an empty sender pool (`randomInt(0, 0)`) | Accept | The demo mock must not crash after moderation |
| N4 | low | Root README marks chat and search as web only | Accept | Docs must match the delivered scope |

Fixes: one correction task (see tasks progress).
