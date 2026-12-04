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
dart format --set-exit-if-changed lib test
flutter test                              # includes test/integration (starts the mock on port 4011)
flutter test --exclude-tags integration   # without Node
flutter build apk --debug
```

The integration test needs Node 22 and `pnpm install` at the repository root. It starts
`mock-server` on port 4011 (or reuses `MOCK_BASE_URL`), signs up, reads the verification token
from `/dev/mailbox`, verifies, logs in with the token transport, reads `/me` and logs out.

## Layout

| Path | Content |
|---|---|
| `lib/core` | config, secure storage, API providers (Dio + bearer interceptor), auth repository, session, locale, error mapping |
| `lib/features` | account screens, settings, shell, placeholders for T8 (Home, Channel, Creator) |
| `lib/routing` | go_router with the guards (`guardRedirect`) |
| `lib/theme` | `tokens.g.dart` (generated: `node scripts/gen-tokens.mjs --dart`) and the dark Material 3 theme |
| `lib/l10n` | ARB files (`app_en.arb`, `app_zh_TW.arb`) and generated `AppLocalizations` (`flutter gen-l10n`) |
| `packages/api_client` | generated Dart client (`scripts/gen-dart-client.sh`) |
| `assets/fonts` | Inter (OFL), Latin subset |

`app_zh.arb` is only the fallback that `gen-l10n` requires next to `app_zh_TW.arb`; the app never selects bare `zh`.
After changing an ARB file, run `flutter gen-l10n` and commit the generated files.
