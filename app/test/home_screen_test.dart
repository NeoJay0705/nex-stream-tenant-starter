import 'package:api_client/api_client.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/home/home_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 1600);

void main() {
  group('home', () {
    testWidgets('the featured card is hidden when nobody is live; an empty state is shown', (tester) async {
      final env = TestEnv();
      await pumpScreen(tester, const HomeScreen(), env, scaffold: true, size: _phone);
      expect(find.byType(FeaturedCard), findsNothing);
      expect(find.text('Featured'), findsNothing);
      expect(find.text('FEATURED'), findsNothing);
      expect(find.text('Nobody is live right now'), findsOneWidget);
      expect(find.byType(ChannelCard), findsNothing);
      expect(env.player.specs, isEmpty);
    });

    testWidgets('the first live channel is featured with a muted preview; every live channel gets a card', (
      tester,
    ) async {
      final env = TestEnv();
      env.channels.live = [
        publicChannel(handle: 'aurora', displayName: 'Aurora', title: 'Night drive', viewers: 1840),
        publicChannel(
          handle: 'chef_mia',
          displayName: 'Chef Mia',
          status: PublicChannelStatus.reconnecting,
          viewers: 85,
        ),
        publicChannel(handle: 'pixel_pete', displayName: 'Pixel Pete', viewers: 9, title: '   '),
      ];
      await pumpScreen(tester, const HomeScreen(), env, scaffold: true, size: _phone);

      expect(find.byType(FeaturedCard), findsOneWidget);
      expect(find.text('FEATURED'), findsOneWidget);
      // Featured preview: muted, no controls, URL resolved against the API origin.
      expect(env.player.specs, isNotEmpty);
      expect(env.player.specs.last.muted, isTrue);
      expect(env.player.specs.last.controls, isFalse);
      expect(env.player.specs.last.url, 'http://localhost:4010/media/hls/live.m3u8');

      expect(find.byType(ChannelCard), findsNWidgets(3));
      expect(find.text('Night drive'), findsNWidgets(2)); // featured + its card
      expect(find.text("Chef Mia's live"), findsOneWidget); // default title (null)
      expect(find.text("Pixel Pete's live"), findsOneWidget); // blank title counts as none
      expect(find.text('3 live'), findsOneWidget);
      expect(find.text('LIVE'), findsNWidgets(3)); // featured badge + two live cards
      expect(find.text('Reconnecting'), findsOneWidget);
      expect(find.text('1,840'), findsNWidgets(2)); // featured row + card pill
      expect(find.text('85'), findsOneWidget);
      expect(find.text('Chef Mia · @chef_mia'), findsOneWidget);
    });

    testWidgets('the featured card has no player without a playback URL', (tester) async {
      final env = TestEnv();
      env.channels.live = [publicChannel(playbackUrl: null)];
      await pumpScreen(tester, const HomeScreen(), env, scaffold: true, size: _phone);
      expect(find.byType(FeaturedCard), findsOneWidget);
      expect(env.player.specs, isEmpty);
    });

    testWidgets('a failed first load shows an error with retry; retry loads the list', (tester) async {
      final env = TestEnv();
      env.channels.liveError = const ApiException();
      await pumpScreen(tester, const HomeScreen(), env, scaffold: true, size: _phone);
      expect(find.text("Couldn't load live channels"), findsOneWidget);

      env.channels.liveError = null;
      env.channels.live = [publicChannel()];
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.byType(ChannelCard), findsOneWidget);
    });

    testWidgets('polls every 5 s while visible and keeps the last list when a poll fails', (tester) async {
      final env = TestEnv();
      env.channels.live = [publicChannel(handle: 'aurora', displayName: 'Aurora')];
      await pumpScreen(tester, const HomeScreen(), env, scaffold: true, size: _phone);
      expect(env.channels.liveCalls, 1);

      env.channels.live = [
        publicChannel(handle: 'aurora', displayName: 'Aurora'),
        publicChannel(handle: 'lofi_luna', displayName: 'Lofi Luna', viewers: 5),
      ];
      await tester.pump(const Duration(seconds: 5));
      await tester.pump();
      expect(env.channels.liveCalls, 2);
      expect(find.byType(ChannelCard), findsNWidgets(2));

      env.channels.liveError = const ApiException();
      await tester.pump(const Duration(seconds: 5));
      await tester.pump();
      expect(env.channels.liveCalls, 3);
      expect(find.byType(ChannelCard), findsNWidgets(2)); // stale data stays, no error screen
      expect(find.text("Couldn't load live channels"), findsNothing);

      // A live channel disappears: the next poll shows it.
      env.channels.liveError = null;
      env.channels.live = [];
      await tester.pump(const Duration(seconds: 5));
      await tester.pump();
      expect(find.byType(FeaturedCard), findsNothing);
      expect(find.text('Nobody is live right now'), findsOneWidget);
    });

    testWidgets('does not poll while the tab is hidden', (tester) async {
      final env = TestEnv();
      await pumpScreen(
        tester,
        const TickerMode(enabled: false, child: HomeScreen()),
        env,
        scaffold: true,
        size: _phone,
      );
      expect(env.channels.liveCalls, 1);
      await tester.pump(const Duration(seconds: 12));
      expect(env.channels.liveCalls, 1);
    });

    testWidgets('pull to refresh reloads the list', (tester) async {
      final env = TestEnv();
      env.channels.live = [publicChannel()];
      await pumpScreen(tester, const HomeScreen(), env, scaffold: true, size: _phone);
      expect(env.channels.liveCalls, 1);
      await tester.fling(find.byType(ListView), const Offset(0, 400), 1000);
      await tester.pumpAndSettle();
      expect(env.channels.liveCalls, 2);
    });

    testWidgets('a card opens the channel page', (tester) async {
      final env = TestEnv();
      env.channels.live = [publicChannel(handle: 'aurora', displayName: 'Aurora')];
      env.channels.byHandle['aurora'] = publicChannel(handle: 'aurora', displayName: 'Aurora');
      await pumpApp(tester, env, size: _phone);
      await tester.tap(find.byType(ChannelCard));
      await tester.pumpAndSettle();
      expect(find.text('@aurora'), findsWidgets);
      expect(find.byKey(const ValueKey('fake-player')), findsOneWidget);
    });
  });
}
