import 'package:api_client/api_client.dart';
import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart' show Override;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nexlive/app.dart';
import 'package:nexlive/core/channels/channels_repository.dart';
import 'package:nexlive/core/clock.dart';
import 'package:nexlive/core/cover_picker.dart';
import 'package:nexlive/core/key_value_store.dart';
import 'package:nexlive/core/locale.dart';
import 'package:nexlive/core/session/auth_repository.dart';
import 'package:nexlive/core/session/session_controller.dart';
import 'package:nexlive/l10n/app_localizations.dart';
import 'package:nexlive/features/chat/chat_repository.dart';
import 'package:nexlive/features/chat/chat_socket.dart';
import 'package:nexlive/features/player/stream_player.dart';
import 'package:nexlive/routing/router.dart';
import 'package:nexlive/theme/app_theme.dart';

import 'chat_fakes.dart';
import 'fakes.dart';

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
  TestEnv({
    this.me,
    MockAuthRepository? repo,
    FakeChannelsRepository? channels,
    FakePlayerHost? player,
    FakeChatRepository? chat,
    this.clock,
    this.playerBuilder,
    this.realSession = false,
    this.realPlayer = false,
  }) : repo = repo ?? MockAuthRepository(),
       channels = channels ?? FakeChannelsRepository(),
       player = player ?? FakePlayerHost(),
       chat = chat ?? FakeChatRepository(),
       store = MemoryKeyValueStore();

  final Me? me;

  /// The real [SessionController] on [repo] (login and logout run for real) instead of [FakeSession].
  final bool realSession;
  final MockAuthRepository repo;
  final FakeChannelsRepository channels;
  final FakePlayerHost player;

  /// The chat backend: the REST side (token, moderation, bans, chat replay) and the sockets.
  final FakeChatRepository chat;
  final FakeChatSockets sockets = FakeChatSockets();
  final DateTime Function()? clock;

  /// Keeps the app's own live player (on the fake controllers of [video]) instead of the placeholder (E9 tests).
  final bool realPlayer;
  final FakeVideoControllers video = FakeVideoControllers();

  /// Replaces the fake player (screenshots draw something that looks like video).
  final StreamPlayerBuilder? playerBuilder;
  final FakeCoverPicker picker = FakeCoverPicker();
  final MemoryKeyValueStore store;

  List<Override> get overrides => [
    keyValueStoreProvider.overrideWithValue(store),
    authRepositoryProvider.overrideWithValue(repo),
    channelsRepositoryProvider.overrideWithValue(channels),
    videoControllerFactoryProvider.overrideWithValue(video.create),
    chatRepositoryProvider.overrideWithValue(chat),
    chatSocketFactoryProvider.overrideWithValue(sockets.create),
    if (!realPlayer || playerBuilder != null)
      streamPlayerBuilderProvider.overrideWithValue(playerBuilder ?? player.build),
    coverPickerProvider.overrideWithValue(picker),
    if (clock != null) clockProvider.overrideWithValue(clock!),
    if (!realSession) sessionControllerProvider.overrideWith(() => FakeSession(me)),
  ];
}

/// The live badge pulses forever; tests ask for reduced motion so that `pumpAndSettle` can finish.
void reduceMotion(WidgetTester tester) {
  tester.platformDispatcher.accessibilityFeaturesTestValue = const FakeAccessibilityFeatures(disableAnimations: true);
  addTearDown(tester.platformDispatcher.clearAccessibilityFeaturesTestValue);
}

/// The whole app with a fake session.
Future<void> pumpApp(
  WidgetTester tester,
  TestEnv env, {
  Locale? initialLocale,
  Size size = const Size(800, 1600),
}) async {
  reduceMotion(tester);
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

/// A single screen inside the themed, localized app shell (English by default). [scaffold] wraps screens that
/// are only a body; [settle] false pumps a few frames instead of waiting (screens with a spinner never settle).
Future<void> pumpScreen(
  WidgetTester tester,
  Widget screen,
  TestEnv env, {
  bool scaffold = false,
  bool settle = true,
  Locale locale = const Locale('en'),
  Size size = const Size(800, 1600),
}) async {
  reduceMotion(tester);
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      retry: (_, _) => null,
      overrides: env.overrides,
      child: MaterialApp(
        theme: buildAppTheme(),
        locale: locale,
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        home: scaffold ? Scaffold(body: screen) : screen,
      ),
    ),
  );
  await settleFrames(tester, settle: settle);
}

Future<void> settleFrames(WidgetTester tester, {bool settle = true}) async {
  if (settle) {
    await tester.pumpAndSettle();
  } else {
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
  }
}

/// Navigates the running app (pumped with [pumpApp]) to [path].
Future<void> goTo(WidgetTester tester, String path) async {
  final container = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
  container.read(routerProvider).go(path);
  await tester.pumpAndSettle();
}

/// Like [goTo] but only pumps a few frames (for screens that wait on something and never settle).
Future<void> goToWithoutSettling(WidgetTester tester, String path) async {
  final container = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
  container.read(routerProvider).go(path);
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 50));
}
