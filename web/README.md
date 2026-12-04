# web

React + Vite + TypeScript tenant starter app (design D4). It talks to the API of `api/openapi.yaml`
(the mock server in `mock-server/` for now) through the dev server proxy (`/v1`, `/media`, and `/chat` with WebSocket support for the live chat and the chat replay).

```sh
pnpm install
pnpm --filter mock-server dev   # API on :4010
pnpm --filter web dev           # app on :5173
```

From other devices on the LAN (for example a phone), listen on all interfaces and point the
mail links at this machine's LAN address:

```sh
WEB_ORIGIN=http://<lan-ip>:5173 pnpm --filter mock-server dev
pnpm --filter web dev:lan       # app on <lan-ip>:5173
```

The mock always listens on all interfaces; only use this on a trusted network (dev routes and demo
accounts are open).

| Script                         | What it does                                                           |
| ------------------------------ | ---------------------------------------------------------------------- |
| `pnpm --filter web gen:api`    | Regenerates `src/api/schema.d.ts` from `api/openapi.yaml` (committed)  |
| `pnpm --filter web gen:tokens` | Regenerates `src/styles/tokens.css` from `design/tokens.json`          |
| `pnpm --filter web lint`       | ESLint, Prettier, and a check that the generated files are fresh       |
| `pnpm --filter web typecheck`  | `tsc --noEmit`                                                         |
| `pnpm --filter web test`       | Vitest unit tests (locale key sets, D7 cover)                          |
| `pnpm --filter web test:e2e`   | Playwright in Google Chrome; starts the mock (`MOCK_DRIFT=0`) and Vite |

`scripts/screenshots.mjs [dir]` takes review screenshots of the public and settings pages, and
`scripts/screenshots-creator.mjs [dir]` those of the creator pages (dashboard states, settings,
guide), `scripts/screenshots-admin.mjs [dir]` those of the operator console, `scripts/screenshots-replays.mjs [dir]` those of search, replays and rewind, and `scripts/screenshots-chat.mjs [dir]` those of the live chat, moderation, banned users and chat replay; all need the mock (`MOCK_DRIFT=0`) and the dev server running.

The chat client (token, WebSocket, reconnect, chat replay paging) is in `src/chat/`; its contract is `api/chat-protocol.md`.
