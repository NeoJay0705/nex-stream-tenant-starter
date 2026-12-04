# Tenant starter replay, chat and search — Requirements (iteration 2)

Status: CONFIRMED (round 5, 2026-12-04): the user agreed to R1–R14 and the target name "replay-chat-search". Round 1: the user agreed to Q1–Q16 and accepted the Q15 risk. Round 2: D1 = defer device runs (no SVM, no phone). Round 3: the user agreed to D2 (Q8 outcome). Round 4: review round 1 (`docs/20261204-1440_tenant-starter-replay-chat-search_requirements-review.md`, F1–F14 accepted) → R1–R14 in §5; items marked "user" were confirmed in round 5. Design: `docs/20261204-1500_tenant-starter-replay-chat-search_design.md`. Origin: iteration 1 requirements C8 (`docs/20261203-2340_tenant-starter-ui_requirements.md`): "Iteration 2: replays/rewind (S4), chat (S7), public search". Iteration 1 rules (C1–C18, P1–P15) and design (`docs/20261204-0120_tenant-starter-ui_design.md`) stay valid unless changed here.

## 1. Request

- Add replays and rewind, live chat and public search to the web app and the Flutter app.
- The user confirmed (2026-12-04) that the next step is the requirements of iteration 2, starting from C8.

## 2. Facts checked

| # | Fact | Source |
|---|---|---|
| G1 | S4 and S7 have requirements only (no design); their **(A)** items are confirmed when the slice starts. S4 depends on S1, S2, S3; S7 depends on S2, S4. C8 puts S2 after iteration 2 | `nex-stream` `docs/stream-platform_requirements.md` §6, S4, S7 requirements |
| G2 | S4: a live stream with `record: true` is recorded; DVR (rewind) works during the live broadcast only if recorded; DVR is bounded (window decided in the S4 design); after the broadcast one asset per broadcast is playable as VOD. Asset states ready / failed (webhooks and API). Tenant API: list, get, delete assets, update policy; retention is **(A)** | S4 R5.2, R7, R8 |
| G3 | S7: one chat room per channel over WebSocket from the viewer to the SaaS chat service. **(A)** Viewer token signed by the tenant (S2 keys), one channel, user id, display name, role; without a user id the viewer reads only. Tenant moderation through the API: delete a message, mute or ban a user in a room. Messages are stored and replayed with the VOD of the broadcast. Per-user rate limit is **(A)** | S7 R10.1–R10.5 |
| G4 | Iteration 1 conflicts with G3: C7 says "the real backend replaces the mock with no client change", and iteration 1 clients talk only to the starter backend. With G3 the clients talk to a second service (SaaS chat) whose protocol is not defined yet | C7, F3, G3 |
| G5 | The mock serves one short looping sliding-window live playlist (D11); rewind needs a longer window, replays need VOD playlists | design D11 |
| G6 | (Superseded by G9.) Flutter `video_player` 2.14.1: Android reports a duration only when ExoPlayer knows it; iOS reads the asset duration, which is indefinite for live HLS; the plugin has no seekable-range API. Rewind on Flutter is therefore not proven possible with the current player | `video_player_android` `ExoPlayerEventListener.kt`, `video_player_avfoundation` `VideoPlayer.swift` |
| G7 | Android on-device runs are deferred (SVM); playback, seeking and WebSocket on Android can be checked only on the emulator or a physical device; iOS needs a Mac or CI | iteration 1 tasks T6b, C12 |
| G8 | Iteration 1 has no way to find an offline channel except its URL: home lists only live channels | requirements §5, design §3 |
| G9 | Source reading (round 2), `video_player` 2.14.1: Android sends the duration once at initialization; for a live window ExoPlayer gives the window length and a position inside the window, and `seekTo` seeks inside it, so a fixed-size sliding window looks usable. iOS reports an indefinite duration for live (mapped to "unset"), the position is the item time, and only buffered ranges are exposed, not the seekable range, so the live edge and the window start are unknown. VOD (replays) has a normal duration on both | `ExoPlayerEventListener.kt`, `VideoPlayer.kt`, `VideoPlayer.swift` |

## 3. Agreed in round 1 (Q1–Q16)

Root:
- Q1 Same approach as iteration 1: extend the API contract and the mock; no real backend; deliver 2a (contract + mock + web) then 2b (Flutter).

Replays (S4):
- Q2 Recording: a "Save replays" switch in Channel settings, default on, applied to the next broadcast (like quality mode, P7).
- Q3 Where: channel page "Replays" list (newest first, ready only); replay page `/@handle/replays/<id>` with the player. Dashboard "Recent broadcasts" rows link to their replay. Home unchanged.
- Q4 Replay card: cover (channel cover at broadcast start, else generated), title at broadcast start, date, duration. Changed by R14.
- Q5 Streamer: sees processing / ready / failed in the dashboard and can delete a replay. No visibility (needs S2) and no retention ((A)) in iteration 2.
- Q6 Effects of iteration 1 rules: disabled channel or suspended account → replays and chat unavailable to the public; account deletion (P3) deletes replays and chat messages.

Rewind (DVR):
- Q7 On a live recorded channel the viewer can seek back inside the window and return with "LIVE"; the window comes from the playlist (mock: 30 min). The viewer still counts as watching (heartbeats continue).
- Q8 (Superseded by D2.) Flutter rewind depends on G6: first a feasibility check on the player; if `video_player` cannot do it, either change the player or keep rewind web-only in iteration 2. Outcome: D2 (§4).

Chat (S7):
- Q9 Who: guests and unverified users read; verified users post; operators do not post.
- Q10 Where: channel page, side panel on wide web screens, under the player on phones and Flutter. Open while live or reconnecting; offline → closed with a note.
- Q11 Message: text only, ≤ 200 characters, links shown as plain text; the channel owner has a "Streamer" badge.
- Q12 Moderation: the channel owner deletes messages and bans / unbans users in their own room (web and Flutter). No mute, no operator chat tools in iteration 2. Store report / block stays as C17.
- Q13 Rate: one message per second per user; a "slow down" notice.
- Q14 Chat replay: the replay page shows the chat of that broadcast in time with playback.
- Q15 Transport (G4): the starter backend issues a chat token and URL; the client opens the WebSocket to that URL (the SaaS model, G3). The mock implements a chat protocol that this iteration defines and documents; it becomes the starter's input to the S7 design. Accepted risk: if S7 adopts a different protocol, the chat client code changes (exception to C7).

Search:
- Q16 One search box (web header, Flutter home icon) → results page; matches handle, display name and title, case-insensitive substring, ≥ 2 characters; channels only (live and offline, not disabled); live first by viewers, then offline by name; up to 50 results.

## 4. Decisions and open items

Decided in round 2:
- D1 Device runs of iteration 2 on Android are deferred like iteration 1 (T6b); Flutter acceptance rests on host widget and mock integration tests (chat WebSocket included). iOS stays C12.

Decided in round 3:
- D2 Q8 outcome (G9; no device to prove any option): Flutter rewind waits for a device and joins the deferred T6b work; in iteration 2 Flutter plays live without rewind and plays replays; web has rewind. Rejected alternatives: rewind on `video_player` (Android plausible, iOS has no live edge, nothing provable) and a player change (large, also unprovable).

Open:
- None (round 5 confirmed the whole document).

## 5. Changes from review round 1 (R1–R14)

- R1 (F1, user) Flutter: pressing play after a pause, and returning from the background, resumes at the live edge (Flutter has no rewind, D2).
- R2 (F2) Posting is allowed only while the channel is live or reconnecting and not disabled; the chat server enforces it (mock; recorded as an S7 input). The client shows the closed state.
- R3 (F3, user) Loss of the right to post (suspension, account deletion, email not verified) takes effect within 5 minutes: the chat token lives at most 5 minutes, the connection ends at expiry and the client renews the token through the starter backend, which refuses those users. S7 input: the chat service ends a connection when its token expires. A ban (R7) takes effect at once.
- R4 (F4) Chat replay alignment uses each message's offset on the replay's media timeline, provided with the chat replay (S7 input; no program date-time in the client). The chat replay is fetched from a URL issued by the starter backend, like Q15, and is covered by the Q15 risk.
- R5 (F5, user) Rewind assumes a sliding-window DVR playlist read by a standard HLS player. Accepted risk: if the S4 design chooses time-shifted requests, the web rewind code changes (exception to C7, like Q15).
- R6 (F6) Creator area gets a "Replays" screen (web and Flutter): every replay of the channel with processing / ready / failed and delete, newest first, "load more" paging. Dashboard recent-broadcast rows link to their replay. The public Replays list on the channel page also pages with "load more".
- R7 (F7) Ban = the user cannot post in that room until unbanned and can still read. Channel settings get a "Banned users" list with unban (web and Flutter). S7 inputs: unban and a list of banned users.
- R8 (F8, user) Account deletion (P3) deletes the user's channel replays, the chat messages in the user's room, and the messages the user posted in other rooms (also removed from their chat replays). S7 input: delete all messages of one user.
- R9 (F9, user) The Q15 risk covers the whole chat access model: the token issue in the starter contract may change too, not only the WebSocket protocol, because S7 R10.2 is (A).
- R10 (F10) Q6 hides the replays of a disabled channel and their URLs in the starter API only; the media URL already handed out keeps playing until S2 (signed playback) exists.
- R11 (F11) Search: `reconnecting` counts as live; `preparing` channels are excluded; offline channels sort by handle; only stored titles match (the default title is not stored).
- R12 (F12) Unverified on a device in iteration 2 (added to the deferred T6b restart): Flutter VOD playback and seek, chat replay sync with a real player position, resume at the live edge (R1), long-window live playback, chat WebSocket on Android.
- R13 (F13) G6 and Q8 are marked superseded.
- R14 (F14, user) Replay cards use the current channel cover (else generated), not a cover snapshot; the title snapshot stays.
