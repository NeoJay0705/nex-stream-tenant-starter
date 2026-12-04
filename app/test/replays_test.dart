import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/channel/channel_screen.dart';
import 'package:nexlive/features/replay/replay_screen.dart';
import 'package:nexlive/ui/cover.dart';
import 'package:nexlive/ui/widgets.dart';
import 'package:video_player/video_player.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 3200);

List<Replay> _replays(int n, {String handle = 'aurora'}) => [
  for (var i = 0; i < n; i++)
    replayOf(
      id: 'r${i + 1}',
      handle: handle,
      title: i == 1 ? null : 'Show ${i + 1}',
      startedAt: DateTime.utc(2026, 12, 3 - i, 12),
      durationSecs: i == 0 ? 3723 : 1800,
    ),
];

Future<TestEnv> _pumpChannel(
  WidgetTester tester, {
  List<Replay>? replays,
  int pageSize = 20,
  String? coverUrl,
  PublicChannelStatus status = PublicChannelStatus.offline,
  Locale locale = const Locale('en'),
}) async {
  final env = TestEnv();
  env.channels.byHandle['aurora'] = publicChannel(status: status, coverUrl: coverUrl, viewers: 0);
  env.channels.replaysByHandle['aurora'] = replays ?? _replays(3);
  env.channels.replayPageSize = pageSize;
  await pumpScreen(
    tester,
    const ChannelScreen(handle: 'aurora'),
    env,
    size: _phone,
    locale: locale,
  );
  return env;
}

Future<TestEnv> _pumpReplay(
  WidgetTester tester, {
  String path = '/@aurora/replays/r1',
  List<Replay>? replays,
  Locale? locale,
}) async {
  final env = TestEnv(me: fakeMe());
  env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.offline, viewers: 0);
  env.channels.replaysByHandle['aurora'] = replays ?? _replays(3);
  await pumpApp(tester, env, size: _phone, initialLocale: locale);
  await goTo(tester, path);
  return env;
}

void main() {
  group('channel page: Replays section (Q3, R6, R14)', () {
    testWidgets('cards in the server order (newest first) with title snapshot, default title, date and duration', (
      tester,
    ) async {
      await _pumpChannel(tester);
      expect(find.text('Replays'), findsOneWidget);
      final cards = find.byWidgetPredicate((w) => w.key.toString().startsWith("[<'replay-card-"));
      expect(cards, findsNWidgets(3));
      double top(String id) => tester.getTopLeft(find.byKey(ValueKey('replay-card-$id'))).dy;
      expect(top('r1'), lessThan(top('r2')));
      expect(top('r2'), lessThan(top('r3')));

      final first = find.byKey(const ValueKey('replay-card-r1'));
      expect(find.descendant(of: first, matching: find.text('Show 1')), findsOneWidget);
      expect(find.descendant(of: first, matching: find.text('Dec 3, 2026')), findsOneWidget);
      expect(find.descendant(of: first, matching: find.text('1:02:03')), findsOneWidget);
      final second = find.byKey(const ValueKey('replay-card-r2'));
      expect(find.descendant(of: second, matching: find.text("Aurora's live")), findsOneWidget); // null title
      expect(find.descendant(of: second, matching: find.text('30:00')), findsOneWidget);
      expect(find.byKey(const ValueKey('replays-load-more')), findsNothing);
    });

    testWidgets('cards use the channel\'s current cover, else the generated one (R14)', (tester) async {
      await _pumpChannel(tester, coverUrl: '/media/covers/c1');
      final covers = tester.widgetList<ChannelCover>(
        find.descendant(of: find.byKey(const ValueKey('replays-section')), matching: find.byType(ChannelCover)),
      );
      expect(covers, hasLength(3));
      expect({for (final c in covers) c.coverUrl}, {'/media/covers/c1'});
    });

    testWidgets('without a cover the generated cover is used', (tester) async {
      await _pumpChannel(tester);
      final covers = tester.widgetList<ChannelCover>(
        find.descendant(of: find.byKey(const ValueKey('replays-section')), matching: find.byType(ChannelCover)),
      );
      expect({for (final c in covers) c.coverUrl}, {null});
    });

    testWidgets('load more follows next_cursor, 2 per page, until the end', (tester) async {
      final env = await _pumpChannel(tester, replays: _replays(5), pageSize: 2);
      expect(find.byKey(const ValueKey('replay-card-r2')), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-card-r3')), findsNothing);
      expect(env.channels.replayCursors, [null]);

      await tester.ensureVisible(find.byKey(const ValueKey('replays-load-more')));
      await tester.tap(find.byKey(const ValueKey('replays-load-more')));
      await tester.pumpAndSettle();
      expect(env.channels.replayCursors, [null, '2']);
      expect(find.byKey(const ValueKey('replay-card-r4')), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-card-r5')), findsNothing);

      await tester.ensureVisible(find.byKey(const ValueKey('replays-load-more')));
      await tester.tap(find.byKey(const ValueKey('replays-load-more')));
      await tester.pumpAndSettle();
      expect(env.channels.replayCursors, [null, '2', '4']);
      expect(find.byKey(const ValueKey('replay-card-r5')), findsOneWidget);
      expect(find.byKey(const ValueKey('replays-load-more')), findsNothing, reason: 'next_cursor is null');
      // Earlier cards stay, in order.
      double top(String id) => tester.getTopLeft(find.byKey(ValueKey('replay-card-$id'))).dy;
      expect(top('r1'), lessThan(top('r5')));
    });

    testWidgets('a failing load more keeps the list and shows the error', (tester) async {
      final env = await _pumpChannel(tester, replays: _replays(3), pageSize: 2);
      env.channels.replaysError = const ApiException();
      await tester.ensureVisible(find.byKey(const ValueKey('replays-load-more')));
      await tester.tap(find.byKey(const ValueKey('replays-load-more')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('replay-card-r1')), findsOneWidget);
      expect(find.byKey(const ValueKey('replays-load-more')), findsOneWidget);
      expect(find.byType(MessageBanner), findsOneWidget);
    });

    testWidgets('no replays: empty text', (tester) async {
      await _pumpChannel(tester, replays: []);
      expect(find.byKey(const ValueKey('replays-empty')), findsOneWidget);
      expect(find.text('No replays yet. Past broadcasts show up here.'), findsOneWidget);
    });

    testWidgets('a disabled channel has no Replays section and loads none', (tester) async {
      final env = await _pumpChannel(tester, status: PublicChannelStatus.disabled);
      expect(find.byKey(const ValueKey('replays-section')), findsNothing);
      expect(env.channels.replayCursors, isEmpty);
    });

    testWidgets('a live channel shows the section under the info', (tester) async {
      await _pumpChannel(tester, status: PublicChannelStatus.live);
      expect(find.byKey(const ValueKey('replays-section')), findsOneWidget);
    });

    testWidgets('tapping a card opens the replay page', (tester) async {
      final env = TestEnv(me: fakeMe());
      env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.offline, viewers: 0);
      env.channels.replaysByHandle['aurora'] = _replays(2);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/@aurora');
      await tester.tap(find.byKey(const ValueKey('replay-card-r2')));
      await tester.pumpAndSettle();
      expect(find.byType(ReplayScreen), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-page-title')), findsOneWidget);
    });

    testWidgets('Traditional Chinese texts', (tester) async {
      await _pumpChannel(tester, locale: const Locale('zh', 'TW'));
      expect(find.text('重播'), findsOneWidget);
      expect(find.textContaining('Aurora'), findsWidgets);
    });
  });

  group('replay page (Q3, E9)', () {
    testWidgets('renders the player, title, date, duration and channel link; no heartbeats', (tester) async {
      final env = await _pumpReplay(tester);
      expect(find.byType(ReplayScreen), findsOneWidget);
      expect(find.text('Show 1'), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-page-meta')), findsOneWidget);
      expect(
        tester
            .widget<Text>(find.byKey(const ValueKey('replay-page-meta')))
            .textSpan!
            .toPlainText(includeSemanticsLabels: false),
        'Dec 3, 2026 · 1:02:03',
      );
      expect(find.text('Aurora'), findsOneWidget);
      expect(find.text('@aurora'), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-play-pause')), findsOneWidget);
      expect(find.byType(VideoProgressIndicator), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-time')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-replay-slot')), findsOneWidget);

      expect(env.video.made, hasLength(1));
      expect(env.video.last.dataSource, 'http://localhost:4010/media/hls/replays/r1.m3u8');
      expect(env.video.last.plays, 1, reason: 'autoplay');
      expect(env.channels.heartbeats, isEmpty);
      await tester.pump(const Duration(seconds: 40));
      expect(env.channels.heartbeats, isEmpty, reason: 'replays send no heartbeats');
    });

    testWidgets('position and duration follow the player; the duration falls back to the API value', (tester) async {
      final env = await _pumpReplay(tester);
      String time() => tester.widget<Text>(find.byKey(const ValueKey('replay-time'))).data!;
      expect(time(), '0:00 / 30:00');
      env.video.last.moveTo(const Duration(minutes: 12, seconds: 5));
      await tester.pump();
      expect(time(), '12:05 / 30:00');
    });

    testWidgets('play / pause button, and a tap on the progress bar seeks', (tester) async {
      final env = await _pumpReplay(tester);
      final c = env.video.last;
      await tester.tap(find.byKey(const ValueKey('replay-play-pause')));
      await tester.pump();
      expect(c.value.isPlaying, isFalse);
      await tester.tap(find.byKey(const ValueKey('replay-play-pause')));
      await tester.pump();
      expect(c.value.isPlaying, isTrue);

      await tester.tap(find.byType(VideoProgressIndicator));
      await tester.pump();
      expect(c.seeks, hasLength(1));
      expect(c.seeks.single, greaterThan(const Duration(minutes: 10)));
      expect(c.seeks.single, lessThan(const Duration(minutes: 20)));
      expect(env.video.made, hasLength(1));
    });

    testWidgets('pause and play keep the position: the same controller, no recreation', (tester) async {
      final env = await _pumpReplay(tester);
      final c = env.video.last;
      c.moveTo(const Duration(minutes: 12, seconds: 30));
      await tester.tap(find.byKey(const ValueKey('replay-play-pause'))); // pause
      await tester.pump();
      await tester.tap(find.byKey(const ValueKey('replay-play-pause'))); // play
      await tester.pump();
      expect(env.video.made, hasLength(1));
      expect(c.disposed, isFalse);
      expect(c.value.position, const Duration(minutes: 12, seconds: 30));
      expect(c.value.isPlaying, isTrue);
      expect(c.seeks, isEmpty);
    });

    testWidgets('background then foreground keeps the position; play continues on the same controller', (tester) async {
      final env = await _pumpReplay(tester);
      final c = env.video.last;
      c.moveTo(const Duration(minutes: 7));
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
      await tester.pump();
      expect(c.value.isPlaying, isFalse, reason: 'paused in the background');
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.hidden);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pump();
      expect(c.value.isPlaying, isFalse, reason: 'no autoplay on return');
      expect(env.video.made, hasLength(1));

      await tester.tap(find.byKey(const ValueKey('replay-play-pause')));
      await tester.pump();
      expect(env.video.made, hasLength(1), reason: 'a replay player is never recreated');
      expect(c.disposed, isFalse);
      expect(c.value.position, const Duration(minutes: 7));
      expect(c.value.isPlaying, isTrue);
    });

    testWidgets('the channel link opens the channel; the player pauses under it and keeps its position', (
      tester,
    ) async {
      final env = await _pumpReplay(tester);
      final c = env.video.last;
      c.moveTo(const Duration(minutes: 3));
      await tester.tap(find.byKey(const ValueKey('replay-channel-link')));
      await tester.pumpAndSettle();
      expect(find.byType(ChannelScreen), findsOneWidget);
      expect(c.value.isPlaying, isFalse);
      expect(c.disposed, isFalse);
      expect(c.value.position, const Duration(minutes: 3));
    });

    testWidgets('an unknown replay is not found', (tester) async {
      await _pumpReplay(tester, path: '/@aurora/replays/ghost');
      expect(find.text('Replay not found'), findsOneWidget);
      expect(find.text("This replay doesn't exist, was deleted or isn't available right now."), findsOneWidget);
    });

    testWidgets('the handle of the URL must be the replay\'s channel', (tester) async {
      await _pumpReplay(tester, path: '/@pixel_pete/replays/r1');
      expect(find.text('Replay not found'), findsOneWidget);
    });

    testWidgets('a path without @ is not found', (tester) async {
      await _pumpReplay(tester, path: '/aurora/replays/r1');
      expect(find.text('Page not found'), findsOneWidget);
    });

    testWidgets('a network error offers a retry', (tester) async {
      final env = TestEnv(me: fakeMe());
      env.channels.replaysByHandle['aurora'] = _replays(1);
      env.channels.replaysError = const ApiException();
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/@aurora/replays/r1');
      expect(find.text("Couldn't load this replay"), findsOneWidget);
      env.channels.replaysError = null;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('replay-play-pause')), findsOneWidget);
    });

    testWidgets('Traditional Chinese: not found state', (tester) async {
      await _pumpReplay(tester, path: '/@aurora/replays/ghost', locale: const Locale('zh', 'TW'));
      expect(find.text('找不到重播'), findsOneWidget);
    });
  });
}
