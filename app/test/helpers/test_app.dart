import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nexlive/app.dart';
import 'package:nexlive/core/key_value_store.dart';
import 'package:nexlive/core/locale.dart';
import 'package:nexlive/core/session/auth_repository.dart';
import 'package:nexlive/core/session/session_controller.dart';
import 'package:nexlive/l10n/app_localizations.dart';
import 'package:nexlive/theme/app_theme.dart';

class MockAuthRepository extends Mock implements AuthRepository {}

Me fakeMe({bool verified = true, Role role = Role.user, String? handle = 'tester'}) => Me(
  id: 'u1',
  email: 'tester@example.com',
  emailVerified: verified,
  handle: role == Role.user ? handle : null,
  displayName: 'Tester',
  locale: 'en',
  role: role,
);

/// A session that starts as [me] (null: guest) without touching the network.
class FakeSession extends SessionController {
  FakeSession(this.me);

  final Me? me;

  @override
  Future<Me?> build() async => me;

  @override
  Future<void> syncLocale(String tag) async {}
}

class TestEnv {
  TestEnv({this.me, MockAuthRepository? repo}) : repo = repo ?? MockAuthRepository(), store = MemoryKeyValueStore();

  final Me? me;
  final MockAuthRepository repo;
  final MemoryKeyValueStore store;

  List<Override> get overrides => [
    keyValueStoreProvider.overrideWithValue(store),
    authRepositoryProvider.overrideWithValue(repo),
    sessionControllerProvider.overrideWith(() => FakeSession(me)),
  ];
}

/// The whole app with a fake session.
Future<void> pumpApp(
  WidgetTester tester,
  TestEnv env, {
  Locale? initialLocale,
  Size size = const Size(800, 1600),
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      retry: (_, _) => null,
      overrides: [...env.overrides, initialLocalePreferenceProvider.overrideWithValue(initialLocale)],
      child: const NexliveApp(),
    ),
  );
  await tester.pumpAndSettle();
}

/// A single screen inside the themed, localized app shell (English).
Future<void> pumpScreen(WidgetTester tester, Widget screen, TestEnv env) async {
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      retry: (_, _) => null,
      overrides: env.overrides,
      child: MaterialApp(
        theme: buildAppTheme(),
        locale: const Locale('en'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        home: screen,
      ),
    ),
  );
  await tester.pumpAndSettle();
}
