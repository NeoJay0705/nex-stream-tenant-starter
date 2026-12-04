# Nexlive app (Flutter)

Android and iOS app of the tenant starter (package `nexlive`, application id / bundle id `com.example.nexlive`).
Design: `docs/20261204-0120_tenant-starter-ui_design.md` (§1 D5–D7, D12, D14; §6; §8).

## Run

```sh
source <flutter-env>                      # Flutter 3.50.1, JDK 21, Android SDK
pnpm --filter mock-server dev             # API mock on :4010 (from the repository root)
adb reverse tcp:4010 tcp:4010             # emulator and device reach the host mock
flutter run                               # --dart-define=API_BASE_URL=http://localhost:4010 is the default
```

`API_BASE_URL` is the API origin (without `/v1`). Cleartext HTTP is allowed only by the debug and profile
Android manifests (`android/app/src/{debug,profile}/AndroidManifest.xml`), not by the release manifest.
iOS allows plain HTTP only to local-network hosts (`NSAllowsLocalNetworking`).

## Checks

```sh
flutter analyze
dart format --set-exit-if-changed lib test integration_test
flutter test                              # includes test/integration (starts the mock on port 4011)
flutter test --exclude-tags integration   # without Node
flutter build apk --debug
```

The host integration tests (`test/integration`, tag `integration`) need Node 22 and `pnpm install` at the repository root. It starts
`mock-server` on port 4011 (or reuses `MOCK_BASE_URL`), signs up, reads the verification token
from `/dev/mailbox`, verifies, logs in with the token transport, reads `/me` and logs out.

## On-device acceptance (A12)

`integration_test/a12_test.dart` runs the app on Android against the mock server: A3 without admin, A4 (cover
through the picker override), A5–A7 (state change visible within 10 s, count 2 with two viewers, the video
position advances), A9, A10, and the suspend / disable effects, driven through the operator API with the seeded
operator. It needs a device or emulator (it is not part of `flutter test`).

```sh
source <flutter-env>
MOCK_DRIFT=0 pnpm --filter mock-server dev   # from the repository root; stable counts, port 4010
adb reverse tcp:4010 tcp:4010                # the device reaches the host mock as localhost:4010
flutter test integration_test -d <device>    # see `adb devices`; another origin: --dart-define=API_BASE_URL=...
```

The tests reset the mock (`POST /dev/reset`) before each test, so run them against a mock nobody else uses.
`flutter analyze` compiles them on the host.

## Replays, search and live resume (iteration 2)

Routes: `/search` (search icon on Home), `/:atHandle/replays/:id`, `/creator/replays`. Lists with paging use the API cursor
("Load more", 20 per page); the creator replays list re-reads every 5 s while visible.

Every `video_player` controller comes from `videoControllerFactoryProvider` (`lib/features/player/stream_player.dart`);
widget tests override it with fake controllers. Live players (design E9, R1): pressing play after a pause, or after the
app came back from the background (no autoplay on return), disposes the controller and creates a new one, so playback
restarts at the live edge; the muted home preview is recreated and plays again on return to the foreground. The replay
player never recreates its controller: pause, background and a route over it keep the position. Flutter has no rewind (D2).

## Preview screenshots

`tool/preview_shots.sh [output-dir] [cjk-font-file]` renders the main screens with widget tests (fake data,
a placeholder instead of video) at 390×844 logical px in English and Traditional Chinese into
`output-dir` (default `<tmp>/t8-shots`). Inter is bundled; the CJK font is searched in the system font folders
or given as the second argument (`PREVIEW_CJK_FONT`). The test (`test/preview/screenshots_test.dart`) is skipped
unless `PREVIEW_SHOTS=1`, so plain `flutter test` does not write files.

## Layout

| Path | Content |
|---|---|
| `lib/core` | config, secure storage, API providers (Dio + bearer interceptor), auth repository, session, locale, error mapping |
| `lib/core/channels` | channels repository (public, creator, heartbeat), viewer id (random UUID stored once per install) |
| `lib/core` (more) | `cover_picker.dart` (`image_picker` behind `coverPickerProvider`, client-side type and size checks), `clock.dart` |
| `lib/features` | account screens, settings, shell with the bottom navigation, `home`, `channel` (with its Replays section), `search`, `replay` (replay page), `replays` (shared cards and paging widgets), `player` (`video_player`: live HLS player and replay player), `creator` (dashboard, channel settings, setup guide, replays), `common` |
| `lib/ui` | shared widgets: generated cover (same algorithm as `web/src/lib/cover.ts`), LIVE badge, viewer count, 5 s visible poller |
| `lib/routing` | go_router with the guards (`guardRedirect`) |
| `lib/theme` | `tokens.g.dart` (generated: `node scripts/gen-tokens.mjs --dart`) and the dark Material 3 theme |
| `lib/l10n` | ARB files (`app_en.arb`, `app_zh_TW.arb`) and generated `AppLocalizations` (`flutter gen-l10n`) |
| `packages/api_client` | generated Dart client (`scripts/gen-dart-client.sh`) |
| `assets/fonts` | Inter (OFL), Latin subset |

`app_zh.arb` is only the fallback that `gen-l10n` requires next to `app_zh_TW.arb`; the app never selects bare `zh`.
After changing an ARB file, run `flutter gen-l10n` and commit the generated files.
