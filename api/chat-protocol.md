# Chat protocol

Contract of the live chat service used by the web and Flutter clients. The service is SaaS-side; the mock server plays it in the same process as the starter API. Frames and the chat replay response are defined in [`chat-protocol.schema.json`](chat-protocol.schema.json) (JSON Schema 2020-12). The REST side (token, moderation, replays) is in [`openapi.yaml`](openapi.yaml). Chat paths live under `/chat/*`, outside `/v1`.

## 1. Transport and auth

- WebSocket, one JSON object per text frame. Every frame has a `type`.
- The client calls `POST /v1/channels/{handle}/chat-token` and gets `{ws_url, token}`. `ws_url` is a path relative to the API origin (for example `/chat/ws`); the client builds the socket URL from the API origin and switches `http` to `ws` (`https` to `wss`).
- The token is never in the URL. The first client frame must be `auth {token}`, sent within 10 s of the connection; otherwise the server closes with `4002`. A frame other than `auth` first is also `4002`.
- The token is opaque to the client. It identifies one channel and one user (or a guest) with a display name and a role, as snapshots at issue time. It lives 5 minutes on the mock clock. A guest token has no user id and cannot post.
- Expiry: the server checks the token on every frame and by a 1 s sweep, and closes with `4001` when it has expired (an expired token in `auth` also gives `4001`). The client requests a new token, reconnects and merges the new `hello.history` with what it has by message id.
- After `hello`, the server ignores malformed or unknown client frames and a second `auth`.

## 2. Close codes

| Code | Meaning | Client action |
| --- | --- | --- |
| `4001` | Token expired | Get a new token, reconnect now |
| `4002` | No `auth` frame in 10 s, or first frame was not `auth` | Treat as a failed connection; reconnect with backoff |
| `4003` | Token invalid, channel unavailable (unknown, `preparing`, disabled, owner suspended, deleted) or the user was deleted | Do not retry |
| `1011` | Server error (the mock closes with it when one of its own frames fails the schema) | Reconnect with backoff |

## 3. Frames

Client to server:

| Frame | Fields |
| --- | --- |
| `auth` | `token` |
| `post` | `text` (raw; see section 4) |

Server to client:

| Frame | Fields | When |
| --- | --- | --- |
| `hello` | `room` (`open`/`closed`), `can_post`, `cannot_post_reason` (`login_required`, `email_not_verified`, `operator`, `banned`, or null), `history` | Once, after a valid `auth`. `history`: up to 50 latest messages of the current broadcast, oldest first; empty when there is no current broadcast |
| `message` | `id`, `user_id`, `display_name`, `role` (`viewer`/`streamer`), `text`, `sent_at`, `offset_ms` | A message was stored; also sent to the sender |
| `deleted` | `id` | The owner deleted a message |
| `user_messages_deleted` | `user_id` | All messages of a user were deleted (account deletion); clients remove every message with that `user_id` |
| `room` | `state` (`open`/`closed`) | The room state changed |
| `permissions` | `can_post`, `cannot_post_reason` | The posting right of this socket's user changed (ban, unban) |
| `error` | `code`, `retry_after_ms` (only for `rate_limited`) | A `post` was rejected: `rate_limited`, `too_long`, `empty`, `room_closed`, `not_allowed` |

`cannot_post_reason` is null if and only if `can_post` is true. `display_name` and `role` of a message are snapshots from the token of its sender.

## 4. Posting rules

- Text: the server trims it, replaces newlines (`\r\n`, `\r`, `\n`) with a single space each, and requires 1 to 200 Unicode code points. Empty gives `empty`, longer gives `too_long`. Text is plain text; clients must not render HTML or detect links.
- Rate: 1 post per second per user. A faster post gets `error rate_limited` with `retry_after_ms` and is not stored.
- Check order for `post`: `room_closed` (room closed), `not_allowed` (`can_post` false), `empty` / `too_long`, `rate_limited`. Rejected posts do not use the rate budget.
- A stored post is sent as `message` to every socket of the room, the sender included. Clients de-duplicate by `id`.

## 5. Permissions and room state

The chat server is the only source of `can_post`, `cannot_post_reason` and the room state; clients must not infer them.

- `can_post` is true only for a verified user who is not an operator and not banned in this room. It does not depend on the room state: a post on a closed room is rejected with `room_closed`. Reason priority: `login_required` (guest), `operator`, `email_not_verified`, `banned`.
- The room is `open` only while the channel is `live` or `reconnecting` and not disabled (channel flag or suspended owner); otherwise `closed`. The server sends `room` on each change. A user on a closed room reads only.
- The channel owner posts with `role: streamer`; everyone else with `viewer`.
- Ban and unban (REST, owner) apply at once: the server pushes `permissions` to the user's open sockets and checks the ban on every `post`. A ban does not delete messages.
- A user who becomes suspended has no session, so the next token is a guest token. The loss of the right to post is bounded by the 5 minute token lifetime.
- When a channel becomes disabled (or its owner suspended) the server sends `room {closed}` on open sockets; new tokens and connections are refused (`4003`). When an account is deleted, the server sends `user_messages_deleted {user_id}` to the open sockets of every room that held messages of that user, then closes the user's own sockets and the sockets of the user's channel room with `4003`.

## 6. Message storage and offsets

- Messages are stored per broadcast. A reconnecting channel stays in the same broadcast.
- `offset_ms` is the mock-clock time in milliseconds from the broadcast start to the message (`>= 0`); it aligns with the replay's media timeline (`video.currentTime`, player position).
- A recorded broadcast keeps its messages for its replay; a non-recorded broadcast drops them when it ends. Deleting a replay deletes its messages. A deleted message disappears from the chat replay.
- `hello.history` is read from the current broadcast only.

## 7. Chat replay

Request: `GET {chat_replay_url}?from_ms=&limit=`. `chat_replay_url` is the path relative to the API origin in `Replay.chat_replay_url` (for example `/chat/replays/{id}/messages`); no session needed.

- `from_ms`: integer `>= 0`, default 0. `limit`: integer 1 to 200, default 100.
- Response (`ChatReplayResponse`): `{messages[], next_from_ms|null}`. `messages` are those with `offset_ms >= from_ms`, ordered by `offset_ms`, then `id`. A page holds at least `limit` messages when more exist: it ends only after the last message that shares its final `offset_ms`, so it can be longer than `limit`.
- `next_from_ms` is the `offset_ms` of the first message not returned and is **inclusive**: the next request uses `from_ms = next_from_ms`. It is null when no message is left. Clients de-duplicate by `id` (a seek or a refetch can overlap).
- Errors are RFC 9457 `application/problem+json` like the REST API: 400 `validation_failed` for an invalid `from_ms` or `limit`; 404 `not_found` for an unknown, deleted or not-`ready` replay, a disabled channel or a suspended owner.

## 8. S7 inputs

What the starter needs from the future SaaS chat service (S7), as recorded by this contract:

- Posting only while the room is open (R2); the service must know the room state of the channel.
- The connection ends at token expiry (R3): `4001`, 5 minute tokens.
- Chat replay by media offset (R4): each message carries `offset_ms` on the media timeline of its broadcast, and the replay is served by `from_ms` paging.
- Moderation through the tenant API (R7): ban, unban, list banned users and delete a message in a room, effective at once for open sockets.
- Delete all messages of a user and close their sockets (R8), with a `user_messages_deleted` notice to open sockets.
- The token model may change (R9): the token shape, its issue path and the first-frame `auth` are the starter's proposal, not a given.
- Per-user rate limit (1 post per second) and message size (200 code points) are the starter's proposal.
