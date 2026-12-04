import 'package:api_client/api_client.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/channel/channel_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 844);

void main() {
  group('channel page', () {
    testWidgets('live: player with sound and controls, info, viewer count', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel(title: 'Night drive', viewers: 2400);
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      final spec = env.player.specs.first;
      expect(spec.muted, isFalse);
      expect(spec.controls, isTrue);
      expect(spec.url, 'http://localhost:4010/media/hls/live.m3u8');
      expect(find.byKey(const ValueKey('fake-player')), findsOneWidget);
      expect(find.text('Night drive'), findsOneWidget);
      expect(find.text('Aurora · @aurora'), findsOneWidget);
      expect(find.text('LIVE'), findsOneWidget);
      expect(find.text('2,400'), findsOneWidget);
    });

    testWidgets('a handle in capitals is looked up in lower case', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel();
      await pumpScreen(tester, const ChannelScreen(handle: 'AURORA'), env, size: _phone);
      expect(find.text("Aurora's live"), findsOneWidget);
    });

    testWidgets('reconnecting: notice over the player, badge, count', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.reconnecting, viewers: 7);
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(find.text('Reconnecting…'), findsOneWidget);
      expect(find.text('Reconnecting'), findsOneWidget); // badge
      expect(find.text('7'), findsOneWidget);
    });

    testWidgets('offline: notice, no player, no viewer count', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.offline, viewers: 0);
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(find.text('Aurora is offline'), findsOneWidget);
      expect(find.text('Offline'), findsOneWidget);
      expect(env.player.specs, isEmpty);
      expect(find.byIcon(Icons.remove_red_eye_outlined), findsNothing);
      expect(env.channels.heartbeats, isEmpty);
    });

    testWidgets('disabled: unavailable page without a player', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.disabled, viewers: 0);
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(find.text('This channel is unavailable'), findsOneWidget);
      expect(find.text('Back to home'), findsOneWidget);
      expect(env.player.specs, isEmpty);
      expect(env.channels.heartbeats, isEmpty);
    });

    testWidgets('unknown channel: not found with the handle', (tester) async {
      final env = TestEnv();
      await pumpScreen(tester, const ChannelScreen(handle: 'ghost'), env, size: _phone);
      expect(find.text('Channel not found'), findsOneWidget);
      expect(find.text('There is no channel with the handle @ghost.'), findsOneWidget);
    });

    testWidgets('a network error offers a retry', (tester) async {
      final env = TestEnv();
      env.channels.channelError = const ApiException();
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(find.text("Couldn't load this channel"), findsOneWidget);
      env.channels.channelError = null;
      env.channels.byHandle['aurora'] = publicChannel();
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('fake-player')), findsOneWidget);
    });

    testWidgets('translations: the same page in Traditional Chinese', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.offline, viewers: 0);
      await pumpScreen(
        tester,
        const ChannelScreen(handle: 'aurora'),
        env,
        locale: const Locale('zh', 'TW'),
        size: _phone,
      );
      expect(find.textContaining('Aurora'), findsWidgets);
      expect(find.text('離線'), findsOneWidget);
    });
  });

  group('heartbeats (D9)', () {
    testWidgets('one at play start, then every 15 s, with the stored viewer id; none after leaving', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel();
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(env.channels.heartbeats, hasLength(1));
      final (handle, viewerId) = env.channels.heartbeats.single;
      expect(handle, 'aurora');
      expect(viewerId, matches(RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')));

      await tester.pump(const Duration(seconds: 14));
      expect(env.channels.heartbeats, hasLength(1));
      await tester.pump(const Duration(seconds: 1));
      expect(env.channels.heartbeats, hasLength(2));
      await tester.pump(const Duration(seconds: 15));
      expect(env.channels.heartbeats, hasLength(3));
      expect({for (final h in env.channels.heartbeats) h.$2}, {viewerId}); // the same id each time

      // Leaving the page stops the timer.
      await tester.pumpWidget(const SizedBox());
      await tester.pump(const Duration(seconds: 30));
      expect(env.channels.heartbeats, hasLength(3));
    });

    testWidgets('no heartbeat while the player is not playing', (tester) async {
      final env = TestEnv(player: FakePlayerHost(playing: false));
      env.channels.byHandle['aurora'] = publicChannel();
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      await tester.pump(const Duration(seconds: 40));
      expect(env.channels.heartbeats, isEmpty);
    });

    testWidgets('the channel going offline (polling) ends the heartbeats and shows the offline state', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel();
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(env.channels.heartbeats, hasLength(1));

      env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.offline, viewers: 0);
      await tester.pump(const Duration(seconds: 5));
      await tester.pump();
      expect(find.text('Aurora is offline'), findsOneWidget);
      await tester.pump(const Duration(seconds: 40));
      expect(env.channels.heartbeats, hasLength(1));
    });

    testWidgets('a channel that is deleted while open turns into not found', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel();
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      env.channels.byHandle.remove('aurora');
      await tester.pump(const Duration(seconds: 5));
      await tester.pump();
      expect(find.text('Channel not found'), findsOneWidget);
    });
  });
}
