// On-device acceptance A12 (design §acceptance): the same behavior on Android as on the web.
//   A3 (no admin), A4 (cover via picker override), A5–A7, A9, A10 and the suspend / disable effects, the latter
//   driven through the operator API with the seeded operator.
//
// Needs the mock server (`MOCK_DRIFT=0`) reachable at localhost:4010 from the device (`adb reverse tcp:4010
// tcp:4010`); see app/README.md. Run: `flutter test integration_test -d <device>`.
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/cover_picker.dart' show PickedImage;
import 'package:nexlive/features/home/home_screen.dart';
import 'package:nexlive/features/player/stream_player.dart';
import 'package:nexlive/ui/channel_widgets.dart';
import 'package:nexlive/ui/format.dart' show formatCount;

import '../test/helpers/fakes.dart' show FakeCoverPicker, kPngBytes;
import 'support.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  setUp(() async {
    await dev.reset();
  });

  group('A3 account entry and guards, no admin', () {
    testWidgets('guest is sent to log in; signup → mailbox → verify → log in → log out', (tester) async {
      final app = Install(tester);
      await app.start();
      await app.go('/creator');
      expect(app.location, startsWith('/login'));

      await app.go('/signup');
      await typeInto(tester, app.l.fieldEmail, 'newcomer@example.com');
      await typeInto(tester, app.l.fieldPassword, 'Newcomer-Pass-1');
      await typeInto(tester, app.l.fieldHandle, 'newcomer');
      await typeInto(tester, app.l.fieldDisplayName, 'New Comer');
      await tapText(tester, app.l.signupSubmit);
      await pumpUntil(tester, find.text(app.l.signupDoneTitle));

      // Unverified: logged in, but the creator area is locked (P1).
      await loginThroughUi(app, tester, 'newcomer@example.com', 'Newcomer-Pass-1');
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorVerifyTitle));

      // Resend verification mail: the notice shows and a second verify mail is in the mailbox.
      final before = (await dev.mailbox()).where((m) => m['to'] == 'newcomer@example.com' && m['kind'] == 'verify');
      await tapText(tester, app.l.verifyResend);
      await pumpUntil(tester, find.text(app.l.verifyResent), reason: 'resend notice');
      final after = (await dev.mailbox()).where((m) => m['to'] == 'newcomer@example.com' && m['kind'] == 'verify');
      expect(after.length, before.length + 1, reason: 'a new verification mail was sent');

      final token = await dev.mailToken('newcomer@example.com', 'verify');
      await app.go('/verify-email');
      await typeInto(tester, app.l.verifyTokenLabel, token);
      await tapText(tester, app.l.verifySubmit);
      await pumpUntil(tester, find.text(app.l.verifySuccessTitle));

      // Preparing (about 2 s after the verification), then offline with the Server URL (A4 start).
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorStatusPreparingTitle), reason: 'preparing status');
      expect(find.byKey(const ValueKey('server-url-value')), findsNothing);
      expect(find.byKey(const ValueKey('stream-key-value')), findsNothing);
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle), reason: 'offline status');
      expect(find.byKey(const ValueKey('server-url-value')), findsOneWidget);

      await app.go('/settings');
      await tapText(tester, app.l.navLogout);
      await pumpUntil(tester, find.text(app.l.navLogin).first);
      await app.go('/creator');
      expect(app.location, startsWith('/login'));
    });

    testWidgets('password reset from the mailbox, then log in with the new password', (tester) async {
      final app = Install(tester);
      await app.start();
      await app.go('/forgot-password');
      await typeInto(tester, app.l.fieldEmail, 'streamer@example.com');
      await tapText(tester, app.l.forgotSubmit);
      await pumpUntil(tester, find.text(app.l.forgotDoneTitle));

      final token = await dev.mailToken('streamer@example.com', 'reset');
      await app.go('/reset-password');
      await typeInto(tester, app.l.resetTokenLabel, token);
      await typeInto(tester, app.l.fieldNewPassword, 'Brand-New-Pass-9');
      await tapText(tester, app.l.resetSubmit);
      await pumpUntil(tester, find.text(app.l.loginNotice), reason: 'login notice after the reset');

      await loginThroughUi(app, tester, 'streamer@example.com', 'Brand-New-Pass-9');
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle));
    });

    testWidgets('an operator has no creator entry and no admin screen on the phone', (tester) async {
      final app = Install(tester);
      await app.start();
      await loginThroughUi(app, tester, 'operator@example.com');
      await app.go('/');
      await pumpUntil(tester, find.text(app.l.navSettings));
      expect(find.text(app.l.navCreator), findsNothing);
      await app.go('/admin');
      await pumpUntil(tester, find.text(app.l.notFoundTitle));
    });
  });

  group('A4 creator', () {
    testWidgets('key show / copy / reset, quality change notice, title, cover via picker, end broadcast', (
      tester,
    ) async {
      final picker = FakeCoverPicker()..next = PickedImage.memory('cover.png', kPngBytes);
      final app = Install(tester, picker: picker);
      await app.start();
      await loginThroughUi(app, tester, 'streamer@example.com');
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle));

      // Stream key: hidden, shown, copied, reset (confirm).
      await tapKey(tester, 'stream-key-toggle');
      await pumpUntil(tester, find.textContaining('nxsk_'));
      final before = tester.widget<Text>(find.textContaining('nxsk_').first).data;
      await tapKey(tester, 'stream-key-copy');
      expect((await Clipboard.getData(Clipboard.kTextPlain))?.text, before);
      await tapKey(tester, 'stream-key-reset');
      await tapKey(tester, 'stream-key-reset-confirm');
      await pumpUntil(tester, find.text(before!), absent: true, reason: 'the old stream key');
      expect(find.textContaining('nxsk_'), findsOneWidget);

      // Title and cover.
      await app.go('/creator/settings');
      await pumpUntil(tester, find.byKey(const ValueKey('title-field')));
      await tester.enterText(find.byKey(const ValueKey('title-field')), 'Android night stream');
      await tapText(tester, app.l.commonSave);
      await pumpUntil(tester, find.text(app.l.commonSaved));
      await tapKey(tester, 'cover-choose');
      expect(picker.calls, 1);
      await tapText(tester, app.l.chCoverUpload);
      await pumpUntil(tester, find.text(app.l.chCoverSaved), reason: 'cover saved');

      // Quality change: warning, then the new Server URL on the dashboard.
      await tapKey(tester, 'quality-abr');
      expect(find.byKey(const ValueKey('quality-warning')), findsOneWidget);
      await tapText(tester, app.l.commonSave, last: true);
      await pumpUntil(tester, find.byKey(const ValueKey('quality-saved')));
      await app.go('/creator');
      await pumpUntil(tester, find.byKey(const ValueKey('server-url-changed')));
      expect(find.textContaining('ingest-abr'), findsWidgets);

      // The title shows on the home card once live; end the broadcast with the encoder warning.
      await dev.setState('streamer', 'live');
      await pumpUntil(tester, find.text(app.l.creatorStatusLiveTitle));
      await app.go('/');
      await pumpUntil(tester, find.text('Android night stream'));
      // The uploaded cover (picker override) is the image of the home card, not the generated gradient.
      final streamerCard = find.ancestor(of: find.textContaining('@streamer'), matching: find.byType(ChannelCard));
      final uploadedCover = find.descendant(
        of: streamerCard,
        matching: find.byWidgetPredicate(
          (w) => w is Image && w.image is NetworkImage && (w.image as NetworkImage).url.contains('/media/covers/'),
        ),
      );
      await pumpUntil(tester, uploadedCover, reason: 'the uploaded cover on the home card');
      await app.go('/creator');
      await pumpUntil(tester, find.byKey(const ValueKey('end-broadcast')));
      await tapKey(tester, 'end-broadcast');
      expect(find.text(app.l.creatorEndEncoder), findsOneWidget);
      await tapKey(tester, 'end-broadcast-confirm');
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle));
      await pumpUntil(tester, find.byKey(const ValueKey('recent-broadcast-0')), reason: 'recent broadcast row');
    });
  });

  group('A5–A7 viewing', () {
    testWidgets('A5: a /dev state change shows on home and on the channel page within 10 s', (tester) async {
      final app = Install(tester);
      await app.start();
      await pumpUntil(tester, find.textContaining('@aurora').first);
      expect(find.byType(FeaturedCard), findsOneWidget);

      // Featured: the live channel with the most viewers (seed, MOCK_DRIFT=0: aurora 1840, pixel_pete 620, ...).
      Finder inFeatured(Finder f) => find.descendant(of: find.byType(FeaturedCard), matching: f);
      expect(inFeatured(find.text('Aurora Vale')), findsOneWidget);
      expect(inFeatured(find.textContaining('@aurora')), findsOneWidget);
      expect(inFeatured(find.text(formatCount(1840, 'en'))), findsOneWidget);

      await dev.setState('aurora', 'offline');
      await pumpUntil(tester, find.textContaining('@aurora'), absent: true, reason: '@aurora on home');
      // The next highest count takes over.
      await pumpUntil(tester, inFeatured(find.textContaining('@pixel_pete')), reason: 'pixel_pete featured next');
      expect(inFeatured(find.text(formatCount(620, 'en'))), findsOneWidget);

      await app.go('/@aurora');
      await pumpUntil(tester, find.text(app.l.channelOfflineTitle('Aurora Vale')));
      await dev.setState('aurora', 'live');
      await pumpUntil(tester, find.byType(HlsPlayerView), reason: 'player after going live');
      await dev.setState('aurora', 'reconnecting');
      await pumpUntil(tester, find.text(app.l.channelReconnectingTitle));
      await dev.setState('aurora', 'offline');
      await pumpUntil(tester, find.text(app.l.channelOfflineTitle('Aurora Vale')));

      await app.go('/@nobody-here');
      await pumpUntil(tester, find.text(app.l.channelNotFoundTitle));
    });

    testWidgets('A6: two viewers → count 2 on the page and the card; nobody live hides the featured card', (
      tester,
    ) async {
      await dev.setState('streamer', 'live');
      final app = Install(tester);
      await app.start();
      await app.go('/@streamer');
      // The device's own heartbeat needs a playing video; the second viewer is another install.
      await pumpUntil(tester, find.byType(HlsPlayerView));
      await app.otherViewerBeats('streamer');
      final countOnPage = find.descendant(of: find.byType(ViewerCount), matching: find.text('2'));
      await pumpUntil(tester, countOnPage, timeout: const Duration(seconds: 25), reason: 'viewer count 2 on the page');

      await app.go('/');
      final countOnCard = find.descendant(
        of: find.ancestor(of: find.textContaining('@streamer'), matching: find.byType(ChannelCard)),
        matching: find.text('2'),
      );
      await pumpUntil(tester, countOnCard, reason: 'viewer count 2 on the card');

      for (final h in ['aurora', 'pixel_pete', 'chef_mia', 'lofi_luna', 'streamer']) {
        await dev.setState(h, 'offline');
      }
      await pumpUntil(tester, find.text(app.l.homeEmptyTitle));
      expect(find.text(app.l.homeFeatured), findsNothing);
    });

    testWidgets('A7: the video position advances on the channel page', (tester) async {
      final app = Install(tester);
      await app.start();
      await app.go('/@aurora');
      await pumpUntil(tester, find.byType(HlsPlayerView));
      final deadline = DateTime.now().add(const Duration(seconds: 30));
      while ((app.controllers.isEmpty || !app.controllers.last.value.isPlaying) && DateTime.now().isBefore(deadline)) {
        await pumpFor(tester, const Duration(milliseconds: 300));
      }
      expect(app.controllers, isNotEmpty);
      final controller = app.controllers.last;
      expect(controller.value.isPlaying, isTrue, reason: 'the player started');
      final start = controller.value.position;
      await pumpFor(tester, const Duration(seconds: 4));
      expect(controller.value.position, greaterThan(start), reason: 'playback position advances');
    });
  });

  group('A9 settings', () {
    testWidgets('display name, password, delete account → channel 404', (tester) async {
      final app = Install(tester);
      await app.start();
      await loginThroughUi(app, tester, 'streamer@example.com');
      await app.go('/settings');

      await typeInto(tester, app.l.fieldDisplayName, 'Renamed Streamer');
      await tapText(tester, app.l.settingsDisplayNameSave);
      await pumpUntil(tester, find.text(app.l.commonSaved));

      await typeInto(tester, app.l.fieldCurrentPassword, kPassword);
      await typeInto(tester, app.l.fieldNewPassword, 'Changed-Pass-42');
      await typeInto(tester, app.l.fieldConfirmPassword, 'Changed-Pass-42');
      await tapText(tester, app.l.settingsPasswordSubmit);
      await pumpUntil(tester, find.text(app.l.settingsPasswordChanged));

      await tapText(tester, app.l.settingsDeleteButton);
      await pumpUntil(tester, find.text(app.l.settingsDeleteTitle));
      await tester.enterText(
        find.descendant(of: find.byType(AlertDialog), matching: find.byType(TextFormField)),
        'Changed-Pass-42',
      );
      await tester.pump();
      await tapText(tester, app.l.settingsDeleteConfirm);
      await pumpUntil(tester, find.text(app.l.settingsDeleteTitle), absent: true, reason: 'delete dialog');

      await app.go('/@streamer');
      await pumpUntil(tester, find.text(app.l.channelNotFoundTitle));
    });
  });

  group('A10 locale', () {
    testWidgets('switching the language changes the interface; the device locale is followed', (tester) async {
      final app = Install(tester);
      await app.start();
      await loginThroughUi(app, tester, 'streamer@example.com');
      await app.go('/settings');
      final english = app.l.settingsLanguage;
      await tapText(tester, app.l.languageZhTw);
      await pumpUntil(tester, find.text(english), absent: true, reason: 'English interface');
      expect(app.l.settingsLanguage, isNot(english));
      expect(app.l.navLogout, '登出');
      await tapText(tester, app.l.languageEnglish);
      await pumpUntil(tester, find.text(english));
    });

    testWidgets('no saved choice: the device language decides', (tester) async {
      tester.platformDispatcher.localesTestValue = const [Locale('zh', 'TW')];
      addTearDown(tester.platformDispatcher.clearLocalesTestValue);
      final app = Install(tester, locale: null);
      await app.start();
      expect(app.l.localeName, 'zh_TW');
      tester.platformDispatcher.localesTestValue = const [Locale('fr', 'FR')];
      await pumpFor(tester, const Duration(milliseconds: 500));
      expect(app.l.localeName, 'en'); // unsupported languages fall back to English
    });
  });

  group('operator effects, driven through the operator API', () {
    testWidgets('disable → creator status disabled and public page unavailable; enable restores both', (tester) async {
      final app = Install(tester);
      await app.start();
      await loginThroughUi(app, tester, 'streamer@example.com');
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle));

      final operator = await dev.operatorLogin();
      await operator.disableChannel('streamer');
      await pumpUntil(tester, find.text(app.l.creatorStatusDisabledTitle), reason: 'creator status disabled');
      await app.go('/@streamer');
      await pumpUntil(tester, find.text(app.l.channelUnavailableTitle));

      await operator.enableChannel('streamer');
      await pumpUntil(tester, find.text(app.l.channelOfflineTitle('Demo Streamer')));
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle));
    });

    testWidgets('suspend → the session ends and login is refused; unsuspend → login works', (tester) async {
      final app = Install(tester);
      await app.start();
      await loginThroughUi(app, tester, 'streamer@example.com');
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle));

      final operator = await dev.operatorLogin();
      final user = await operator.find('streamer@example.com');
      await operator.suspend(user.id);
      await pumpUntil(tester, find.text(app.l.loginSubmit), reason: 'log-in screen after the session ended');
      expect(app.location, startsWith('/login'));

      await typeInto(tester, app.l.fieldEmail, 'streamer@example.com');
      await typeInto(tester, app.l.fieldPassword, kPassword);
      await tapText(tester, app.l.loginSubmit);
      await pumpUntil(tester, find.text(app.l.errorCodeSuspended));

      await operator.unsuspend(user.id);
      await tapText(tester, app.l.loginSubmit);
      await pumpUntil(tester, find.text(app.l.errorCodeSuspended), absent: true);
      await app.go('/creator');
      await pumpUntil(tester, find.text(app.l.creatorStatusOfflineTitle));
    });
  });
}
