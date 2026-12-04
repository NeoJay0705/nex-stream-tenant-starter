import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nexlive/core/key_value_store.dart';
import 'package:nexlive/core/session/session_controller.dart';
import 'package:nexlive/features/creator/channel_settings_screen.dart';
import 'package:nexlive/features/creator/dashboard_screen.dart';
import 'package:nexlive/features/creator/guide_screen.dart';
import 'package:nexlive/routing/router.dart';
import 'package:nexlive/ui/panels.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

Me _me(String id, String handle, String name) => Me(
  id: id,
  email: '$handle@example.com',
  emailVerified: true,
  handle: handle,
  displayName: name,
  locale: 'en',
  role: Role.user,
);

/// Channels of two accounts: what the API answers depends on whose token is current ([active]).
class _TwoUsersChannels extends FakeChannelsRepository {
  String active = 'A';
  final Map<String, CreatorChannel> byUser = {
    'A': creatorChannel(title: 'Channel of A'),
    'B': creatorChannel(title: 'Channel of B'),
  };
  final Map<String, String> keys = {'A': 'nxsk_key_of_A_0001', 'B': 'nxsk_key_of_B_0002'};

  @override
  Future<CreatorChannel> myChannel() async => byUser[active]!;

  @override
  Future<String> streamKey() async {
    keyCalls++;
    return keys[active]!;
  }
}

ProviderContainer _container(WidgetTester tester) =>
    ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));

void main() {
  group('N1 stream key and channel never leak to the next account', () {
    testWidgets('A shows and copies the key, logs out, B logs in: B never sees A’s channel or key', (tester) async {
      final clipboard = ClipboardRecorder()..install(tester.binding);
      final channels = _TwoUsersChannels();
      final env = TestEnv(realSession: true, channels: channels);
      final a = _me('uA', 'alpha', 'Alpha');
      final b = _me('uB', 'bravo', 'Bravo');
      when(() => env.repo.restore()).thenAnswer((_) async => a);
      when(() => env.repo.logout()).thenAnswer((_) async {});
      when(() => env.repo.login(any(), any())).thenAnswer((_) async {
        channels.active = 'B';
        return b;
      });
      await pumpApp(tester, env);

      // A: open the creator branch, show and copy the key.
      await tester.tap(find.text('My channel'));
      await tester.pumpAndSettle();
      expect(find.text('Channel of A'), findsNothing); // the dashboard shows status, the title is on settings
      await tester.tap(find.byKey(const ValueKey('stream-key-toggle')));
      await tester.pumpAndSettle();
      expect(find.text('nxsk_key_of_A_0001'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('stream-key-copy')));
      await tester.pumpAndSettle();
      expect(clipboard.texts.last, 'nxsk_key_of_A_0001');

      // A logs out through Settings (the router goes home; the creator branch stays in the IndexedStack).
      await tester.tap(find.text('Settings').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Log out'));
      await tester.pumpAndSettle();
      expect(_container(tester).read(sessionControllerProvider).value, isNull);
      expect(find.text('nxsk_key_of_A_0001', skipOffstage: false), findsNothing);

      // B logs in.
      await _container(tester).read(sessionControllerProvider.notifier).login('bravo@example.com', 'pw');
      await tester.pumpAndSettle();
      expect(find.text('nxsk_key_of_A_0001', skipOffstage: false), findsNothing);

      // B opens the creator branch: masked key, and a key request answers with B's key only.
      await tester.tap(find.text('My channel'));
      await tester.pumpAndSettle();
      expect(find.text('Creator dashboard'), findsOneWidget);
      expect(find.byKey(const ValueKey('stream-key-value')), findsOneWidget);
      expect(find.text('nxsk_key_of_A_0001', skipOffstage: false), findsNothing);
      expect(find.text('••••••••••••••••••••'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('stream-key-copy')));
      await tester.pumpAndSettle();
      expect(clipboard.texts.last, 'nxsk_key_of_B_0002');
      await tester.tap(find.byKey(const ValueKey('stream-key-toggle')));
      await tester.pumpAndSettle();
      expect(find.text('nxsk_key_of_B_0002'), findsOneWidget);
      expect(find.text('nxsk_key_of_A_0001', skipOffstage: false), findsNothing);

      // B's channel settings show B's title only.
      _container(tester).read(routerProvider).go('/creator/settings');
      await tester.pumpAndSettle();
      expect(find.text('Channel of A', skipOffstage: false), findsNothing);
      expect(tester.widget<TextField>(find.byKey(const ValueKey('title-field'))).controller!.text, 'Channel of B');
    });

    testWidgets('hiding the key forgets it: copying afterwards asks the server again', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'streamer'));
      ClipboardRecorder().install(tester.binding);
      await pumpApp(tester, env);
      await tester.tap(find.text('My channel'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('stream-key-toggle')));
      await tester.pumpAndSettle();
      expect(env.channels.keyCalls, 1);
      await tester.tap(find.byKey(const ValueKey('stream-key-toggle'))); // hide
      await tester.pumpAndSettle();
      expect(find.text('nxsk_fake_key_0001'), findsNothing);
      await tester.tap(find.byKey(const ValueKey('stream-key-copy')));
      await tester.pumpAndSettle();
      expect(env.channels.keyCalls, 2);
    });

    testWidgets('creator pages are empty for a guest and never request the channel', (tester) async {
      for (final screen in const [DashboardScreen(), ChannelSettingsScreen(), GuideScreen()]) {
        final env = TestEnv();
        await pumpScreen(tester, screen, env, scaffold: true);
        expect(find.byKey(const ValueKey('stream-key-value'), skipOffstage: false), findsNothing);
        expect(find.byType(Panel), findsNothing);
        expect(env.channels.myCalls, 0);
        expect(env.channels.keyCalls, 0);
      }
    });
  });

  group('N4 password reset', () {
    testWidgets('a successful reset clears the local session before the login screen', (tester) async {
      final env = TestEnv(realSession: true);
      when(() => env.repo.restore()).thenAnswer((_) async => _me('uA', 'alpha', 'Alpha'));
      when(() => env.repo.confirmPasswordReset(any(), any())).thenAnswer((_) async {});
      when(() => env.repo.clearSession()).thenAnswer((_) async {});
      await pumpApp(tester, env);
      expect(_container(tester).read(sessionControllerProvider).value?.id, 'uA');

      _container(tester).read(routerProvider).go('/reset-password?token=tok123');
      await tester.pumpAndSettle();
      await tester.enterText(find.widgetWithText(TextFormField, 'New password'), 'Brand-New-Pass-9');
      await tester.tap(find.text('Set new password'));
      await tester.pumpAndSettle();

      verify(() => env.repo.confirmPasswordReset('tok123', 'Brand-New-Pass-9')).called(1);
      verify(() => env.repo.clearSession()).called(1);
      expect(_container(tester).read(sessionControllerProvider).value, isNull);
      // The login screen is shown (a signed-in user would have been redirected away from it).
      expect(find.text('Welcome back'), findsOneWidget);
    });
  });

  group('N7 guests can switch the language', () {
    testWidgets('a guest switches to zh-TW and back: the UI changes, the choice is saved, no PATCH /me', (
      tester,
    ) async {
      final env = TestEnv(realSession: true);
      when(() => env.repo.restore()).thenAnswer((_) async => null);
      await pumpApp(tester, env);
      expect(find.text('Log in'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('language-menu')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('language-zh-TW')));
      await tester.pumpAndSettle();
      expect(find.text('登入'), findsOneWidget);
      expect(find.text('Log in'), findsNothing);
      expect(env.store.values[StoreKeys.locale], 'zh-TW');

      await tester.tap(find.byKey(const ValueKey('language-menu')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('language-en')));
      await tester.pumpAndSettle();
      expect(find.text('Log in'), findsOneWidget);
      expect(env.store.values[StoreKeys.locale], 'en');
      verifyNever(
        () => env.repo.updateMe(
          displayName: any(named: 'displayName'),
          locale: any(named: 'locale'),
        ),
      );
    });

    testWidgets('a logged-in user switching from the app bar is also saved on the account (PATCH /me)', (tester) async {
      final env = TestEnv(realSession: true);
      final a = _me('uA', 'alpha', 'Alpha');
      when(() => env.repo.restore()).thenAnswer((_) async => a);
      when(() => env.repo.updateMe(locale: any(named: 'locale'))).thenAnswer((_) async => a);
      await pumpApp(tester, env);
      await tester.tap(find.byKey(const ValueKey('language-menu')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('language-zh-TW')));
      await tester.pumpAndSettle();
      verify(() => env.repo.updateMe(locale: 'zh-TW')).called(1);
    });
  });
}
