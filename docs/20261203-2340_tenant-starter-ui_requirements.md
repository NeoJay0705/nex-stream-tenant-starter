# Tenant starter UI — Requirements (iteration 1)

Status: CONFIRMED (round 6). The user agreed to P1–P15; for P7 the main agent chose option A (keep the streamer choice of C15 and remind about the Server URL) over B (tenant-wide fixed quality mode), as A follows from confirmed C15. Design: `docs/20261204-0120_tenant-starter-ui_design.md`. Review round 1: `docs/20261204-0100_tenant-starter-ui_requirements-review.md` (findings R1–R14, U1–U5).

## 1. Request (as stated by the user)

- This repository is a demo tenant of the `nex-stream` SaaS: web frontend, Flutter app, backend that calls the SaaS.
- The SaaS API is not finished; UI/UX progress must not be blocked by the SaaS.

## 2. Facts checked

| # | Fact | Source |
|---|---|---|
| F1 | A tenant is a live-streaming platform. The tenant manages its own users; the SaaS does not | `nex-stream` `docs/stream-platform_requirements.md` R1.1, §7 |
| F2 | Integration: one API key + REST + webhooks + any standard HLS player; no SDK | R1.2 |
| F3 | The API key and viewer-token signing stay in the tenant backend. Web and Flutter never call the SaaS REST API | R1.2, R3.3, S2 R6.2 |
| F4 | The SaaS is delivered in slices S1–S7. S1 (channels, publish, public live playback, broadcast state) has a draft API design with routes implemented; S2–S7 have requirements only | overview §6, S1 design §4.1 |
| F5 | Ingest is RTMPS with ingest URL + stream key, used by third-party software (OBS on desktop, apps such as Larix on phones) | S1 R4.1 |
| F6 | This machine: Linux x86_64, Node 22, pnpm, Docker, FFmpeg. No Flutter SDK, JDK, Android SDK or Xcode. No `/dev/kvm`: the CPU supports AMD-V but SVM appears disabled in the BIOS | local check |
| F7 | A public test HLS stream is reachable (HTTP 200): `https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8`. FFmpeg can also generate one locally | local check |
| F8 | The SaaS live stream has no title, cover, thumbnail or live viewer count. S5 gives viewer sessions for billing, not a real-time count | S1 design §4.1, S5 R11.1 |
| F9 | S1 live stream fields: `playback_url`, `ingest_url`, `stream_key`, `renditions` (`source_only` / `abr`), `reconnect_window_secs`, `enabled`, `status`; actions: reset stream key, enable/disable, terminate; broadcast list. A `renditions` change applies to the next broadcast and changes `ingest_url`; a publish to the wrong URL is denied. After `terminate`, a reconnect starts a new broadcast; only `disable` denies later publishes | S1 design D4, §4.1, §4.4, §11 |
| F10 | `source_only` accepts only H.264 + AAC. In non-prod, `abr` may be unavailable while the transcoding pool is at zero. Tenant API rate limit default 10/s, burst 20 | S1 R4.4, overview R12.4, S1 design §4.1 |

SaaS slices in plain terms: S1 live channels and watching; S2 members-only or paid; S3 status notifications to the tenant backend; S4 rewind and replays; S5 usage reports; S6 ads; S7 chat.

## 3. Confirmed by the user

- C1 Purpose: both a showcase demo and a template that tenants fork.
- C2 Roles: viewer, streamer, tenant operator. Real accounts and login.
- C3 Platforms: web in React; Flutter for iOS and Android.
- C4 Streamers publish with third-party software; the app shows the ingest URL, the stream key and a setup guide.
- C5 UI languages: Traditional Chinese and English, built so more can be added. Visual style: premium and desirable.
- C6 The UI must not wait for the SaaS.
- C7 UI-phase deliverable (main agent decision, delegated by the user): runnable React and Flutter frontends against a shared mock server that implements the starter backend API contract (OpenAPI). The real backend replaces the mock later with no client change.
- C8 Iteration 1: S1 features + accounts, the three roles, i18n, visual style. Iteration 2: replays/rewind (S4), chat (S7), public search. Later: members-only/paid (S2), ads, usage reports.
- C9 Accounts: open sign-up with email and password; password reset by email; no Google/Apple login. Operator accounts are created by a command.
- C10 Every user account has exactly one channel; the same account watches and streams. (When the channel is created: P2.)
- C11 The operator UI is web only; Flutter serves viewers and streamers.
- C12 iOS shares the Flutter code and is verified later on a Mac or CI.
- C13 Guests can browse and watch; login is needed for the creator area and settings.
- C14 Streamers upload a cover image. Live viewer count from player heartbeats to the starter backend.
- C15 Quality mode chosen by the streamer, default "original only".
- C16 Email verification at sign-up is required.
- C17 Store submission is out of scope for iteration 1. Before submission: in-app report, block and terms acceptance (store UGC rules; to be checked against current store rules then).
- C18 Android verification (main agent prepares, user helps with privileged steps): the main agent installs Flutter SDK, JDK, Android SDK and emulator in the user home; the user enables SVM in the BIOS before deliverable 1b. Fallback: physical device over adb. Not needed for deliverable 1a.

## 4. Confirmed in round 6 (proposals P1–P15)

From round 4:
- P1 Before verification the user can log in and watch; the creator area is locked until the email is verified; the link can be resent and expires.
- P2 The channel is created when the email is verified. Unverified and operator accounts have no channel. If creation fails, the backend retries and the dashboard shows "preparing". `/@handle` without a channel → not found.
- P3 Delete account in Settings (web + Flutter): deletes the account and its channel; a live broadcast ends.
- P4 In the UI phase emails are not sent; the mock server shows them on a local dev mailbox page.
- P5 Web is responsive; the language follows the browser/device locale, falls back to English, and can be switched; channel URL `/@handle`.
- P6 Iteration 1 is delivered as 1a (API contract + mock server + React web, three roles) and 1b (Flutter app, viewer and streamer).

From review round 1:
- P7 (R1) A quality mode change applies to the next broadcast and changes the Server URL; the UI tells the streamer to update the encoder. Quality mode is set only in Channel settings.
- P8 (R4) Disabled channel: the dashboard shows "disabled by operator", publishing is denied, the channel page shows unavailable; enable reverses it. Suspended account: login refused, sessions ended, channel disabled; unsuspend reverses both.
- P9 (R5) Creator "End broadcast" ends the broadcast and tells the streamer to stop the encoder (a reconnect starts a new broadcast). The operator uses disable / enable only.
- P10 (R6) A live-state change is shown within 10 s; only the backend reads the SaaS.
- P11 (R8) Handle set at sign-up: unique (case-insensitive), `a–z 0–9 _`, 3–20 characters, not changeable in iteration 1.
- P12 (R10) Featured = the live channel with the most current viewers; hidden when nobody is live.
- P13 (R12, U1) Default title "<display name>'s live"; default cover and avatar generated; no avatar upload. Viewer count shown on cards and the channel page.
- P14 (R14) The setup guide states H.264 + AAC for "original only" and that multi-quality may be unavailable in non-prod.
- P15 (U4) Broadcast history is the "Recent broadcasts" list in the dashboard, not a separate screen.

## 5. Screens (iteration 1, assuming §4)

| Area | Screen | Web | Flutter |
|---|---|---|---|
| Public | Home: featured live (muted preview), live now (cover, viewer count) | ✓ | ✓ |
| Public | Channel page `/@handle`: player, channel info, offline / unavailable states | ✓ | ✓ |
| Account | Sign up (email, password, handle, display name), verify email, log in, forgot / reset password | ✓ | ✓ |
| Account | Settings: display name, password, language, delete account | ✓ | ✓ |
| Creator | Dashboard: status, Server URL, stream key (show, copy, reset), end broadcast, recent broadcasts | ✓ | ✓ |
| Creator | Setup guide (OBS, Larix) | ✓ | ✓ |
| Creator | Channel settings: title, cover, quality mode | ✓ | ✓ |
| Operator | Users and channels: find by handle or email, status, disable / enable channel, suspend / unsuspend account | ✓ | — |

```text
Home (web)
┌──────────────────────────────────────────────────────────┐
│ LOGO   Home                              [中/EN] [Avatar] │
├──────────────────────────────────────────────────────────┤
│ ┌──────────────────────────────┐  Featured               │
│ │  ▶ muted live preview        │  @handle  ● LIVE  👁 1.2k│
│ │                              │  Title                  │
│ └──────────────────────────────┘  [Watch]                │
│ Live now                                                  │
│ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐                       │
│ │cover │ │cover │ │cover │ │cover │                       │
│ │●LIVE │ │●LIVE │ │●LIVE │ │●LIVE │                       │
│ │👁 320│ │👁 85 │ │👁 41 │ │👁 9  │                       │
│ └──────┘ └──────┘ └──────┘ └──────┘                       │
│ @a title  @b title  @c title  @d title                    │
└──────────────────────────────────────────────────────────┘

Creator dashboard
┌──────────────────────────────────────────────────────────┐
│ Status: ● LIVE  00:42:13        [End broadcast]          │
│ (or ○ Offline / ◐ Reconnecting… / ⏳ Preparing /          │
│     ⛔ Disabled by operator / ✉ Verify your email)         │
│ Server URL  rtmps://ingest…/live            [Copy]       │
│ Stream key  ••••••••••••       [Show] [Copy] [Reset]     │
│ [Setup guide: OBS | Larix]     [Preview my channel]      │
│ Recent broadcasts: date · duration · state               │
└──────────────────────────────────────────────────────────┘
```
