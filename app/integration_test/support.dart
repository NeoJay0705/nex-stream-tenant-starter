import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/app.dart';
import 'package:nexlive/core/channels/channels_repository.dart';
import 'package:nexlive/core/config.dart';
import 'package:nexlive/core/cover_picker.dart';
import 'package:nexlive/core/key_value_store.dart';
import 'package:nexlive/core/locale.dart';
import 'package:nexlive/features/player/stream_player.dart';
import 'package:nexlive/l10n/app_localizations.dart';
import 'package:nexlive/routing/router.dart';
import 'package:video_player/video_player.dart';

import '../test/support/dev_api.dart';

/// The mock server as seen from the device: `adb reverse tcp:4010 tcp:4010` makes `localhost` reach the host.
/// Override with `--dart-define=API_BASE_URL=...` (an emulator without adb reverse can use `http://10.0.2.2:4010`).
const String kMockUrl = kApiBaseUrl;

const String kPassword = 'Demo-Pass-1234';

DevApi get dev => DevApi(kMockUrl);

/// One app "install": the real app on the real API, with an in-memory store, so every test starts as a new install.
class Install {
  Install(this.tester, {this.picker, this.locale = kLocaleEn});

  final WidgetTester tester;
  final CoverPicker? picker;

  /// The saved language choice; null follows the device language.
  final Locale? locale;

  /// Every controller the HLS player created, oldest first (the last one belongs to the visible player).
  final List<VideoPlayerController> controllers = [];

  late final ProviderContainer container;

  Future<void> start() async {
    await tester.pumpWidget(
      ProviderScope(
        retry: (_, _) => null,
        overrides: [
          apiBaseUrlProvider.overrideWithValue(kMockUrl),
          keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
          initialLocalePreferenceProvider.overrideWithValue(locale),
          if (picker != null) coverPickerProvider.overrideWithValue(picker!),
          streamPlayerBuilderProvider.overrideWithValue(
            (context, spec) => HlsPlayerView(key: ValueKey(spec.url), spec: spec, onController: controllers.add),
          ),
        ],
        child: const NexliveApp(),
      ),
    );
    container = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
    await pumpFor(tester, const Duration(milliseconds: 500));
  }

  AppLocalizations get l => AppLocalizations.of(tester.element(find.byType(Scaffold).first));

  /// Navigates like a deep link / the system back stack would.
  Future<void> go(String path) async {
    container.read(routerProvider).go(path);
    await pumpFor(tester, const Duration(milliseconds: 400));
  }

  String get location => container.read(routerProvider).state.uri.toString();

  /// A second viewer on another install: sends a heartbeat with its own viewer id.
  Future<void> otherViewerBeats(String handle) async {
    final other = ProviderContainer(
      retry: (_, _) => null,
      overrides: [
        apiBaseUrlProvider.overrideWithValue(kMockUrl),
        keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
      ],
    );
    try {
      await other.read(channelsRepositoryProvider).heartbeat(handle, 'b0b0b0b0-0000-4000-8000-000000000002');
    } finally {
      other.dispose();
    }
  }
}

/// Pumps frames for [duration] of real time (polling timers and network calls never let the tree settle).
Future<void> pumpFor(
  WidgetTester tester,
  Duration duration, {
  Duration step = const Duration(milliseconds: 100),
}) async {
  final end = DateTime.now().add(duration);
  do {
    await tester.pump(step);
  } while (DateTime.now().isBefore(end));
}

/// Pumps until [finder] matches (or, with [absent], stops matching); fails after [timeout].
Future<void> pumpUntil(
  WidgetTester tester,
  Finder finder, {
  bool absent = false,
  Duration timeout = const Duration(seconds: 10),
  String? reason,
}) async {
  final end = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 100));
    if (finder.evaluate().isEmpty == absent) return;
  }
  fail(
    '${reason ?? finder.describeMatch(Plurality.many)} ${absent ? 'did not disappear' : 'did not appear'} within ${timeout.inSeconds} s',
  );
}

Finder field(String label) => find.widgetWithText(TextFormField, label);

Future<void> typeInto(WidgetTester tester, String label, String text) async {
  final f = field(label);
  await tester.ensureVisible(f);
  await tester.enterText(f, text);
  await tester.pump();
}

/// Taps the first (or, with [last], the last) widget showing [text].
Future<void> tapText(WidgetTester tester, String text, {bool last = false}) async {
  final all = find.text(text);
  final target = last ? all.last : all.first;
  await tester.ensureVisible(target);
  await tester.pump(const Duration(milliseconds: 100));
  await tester.tap(target);
  await tester.pump(const Duration(milliseconds: 300));
}

Future<void> tapKey(WidgetTester tester, String key) async {
  final f = find.byKey(ValueKey(key));
  await tester.ensureVisible(f);
  await tester.pump(const Duration(milliseconds: 100));
  await tester.tap(f);
  await tester.pump(const Duration(milliseconds: 300));
}

/// Logs in through the login screen.
Future<void> loginThroughUi(Install app, WidgetTester tester, String email, [String password = kPassword]) async {
  await app.go('/login');
  await typeInto(tester, app.l.fieldEmail, email);
  await typeInto(tester, app.l.fieldPassword, password);
  await tapText(tester, app.l.loginSubmit);
}
