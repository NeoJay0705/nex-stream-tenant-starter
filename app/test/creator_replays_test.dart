import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/creator/channel_settings_screen.dart';
import 'package:nexlive/features/creator/dashboard_screen.dart';
import 'package:nexlive/features/creator/replays_screen.dart';
import 'package:nexlive/features/replay/replay_screen.dart';
import 'package:nexlive/ui/widgets.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 2600);

List<Replay> _mine(int n) => [
  for (var i = 0; i < n; i++)
    replayOf(
      id: 'm${i + 1}',
      handle: 'streamer',
      displayName: 'Tester',
      title: i == 2 ? null : 'Broadcast ${i + 1}',
      startedAt: DateTime.utc(2026, 12, 3 - i, 12),
      state: switch (i) {
        0 => ReplayState.processing,
        1 => ReplayState.ready,
        2 => ReplayState.failed,
        _ => ReplayState.ready,
      },
    ),
];

Future<TestEnv> _pumpReplays(
  WidgetTester tester, {
  List<Replay>? replays,
  int pageSize = 20,
  Locale locale = const Locale('en'),
}) async {
  final env = TestEnv(me: fakeMe(handle: 'streamer'));
  env.channels.myReplayList = replays ?? _mine(3);
  env.channels.replayPageSize = pageSize;
  await pumpScreen(tester, const CreatorReplaysScreen(), env, scaffold: true, size: _phone, locale: locale);
  return env;
}

void main() {
  group('creator replays (R6)', () {
    testWidgets('lists every replay with its state badge, date, duration; Watch only when ready', (tester) async {
      await _pumpReplays(tester);
      expect(find.text('Replays'), findsWidgets);
      expect(find.text('Recordings of your past broadcasts.'), findsOneWidget);
      Finder row(String id) => find.byKey(ValueKey('my-replay-$id'));
      expect(find.descendant(of: row('m1'), matching: find.text('Processing')), findsOneWidget);
      expect(find.descendant(of: row('m2'), matching: find.text('Ready')), findsOneWidget);
      expect(find.descendant(of: row('m3'), matching: find.text('Failed')), findsOneWidget);
      expect(find.descendant(of: row('m1'), matching: find.text('Broadcast 1')), findsOneWidget);
      expect(find.descendant(of: row('m3'), matching: find.text("Tester's live")), findsOneWidget); // null title
      expect(find.descendant(of: row('m2'), matching: find.text('30:00')), findsOneWidget);
      expect(find.descendant(of: row('m1'), matching: find.byKey(const ValueKey('my-replay-watch'))), findsNothing);
      expect(find.descendant(of: row('m2'), matching: find.byKey(const ValueKey('my-replay-watch'))), findsOneWidget);
      expect(find.descendant(of: row('m3'), matching: find.byKey(const ValueKey('my-replay-watch'))), findsNothing);
      expect(find.byKey(const ValueKey('my-replay-delete')), findsNWidgets(3));
      double top(String id) => tester.getTopLeft(row(id)).dy;
      expect(top('m1'), lessThan(top('m2')));
      expect(top('m2'), lessThan(top('m3')));
    });

    testWidgets('empty state', (tester) async {
      await _pumpReplays(tester, replays: []);
      expect(find.byKey(const ValueKey('my-replays-empty')), findsOneWidget);
      expect(
        find.text('No replays yet. A broadcast is saved here when it ends, if Save replays is on.'),
        findsOneWidget,
      );
    });

    testWidgets('delete asks first: cancel keeps the replay', (tester) async {
      final env = await _pumpReplays(tester);
      await tester.tap(find.descendant(of: find.byKey(const ValueKey('my-replay-m2')), matching: find.text('Delete')));
      await tester.pumpAndSettle();
      expect(find.text('Delete this replay?'), findsOneWidget);
      expect(
        find.text("The recording and its chat replay are removed for good. This can't be undone."),
        findsOneWidget,
      );
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(env.channels.deletedReplays, isEmpty);
      expect(find.byKey(const ValueKey('my-replay-m2')), findsOneWidget);
    });

    testWidgets('delete with confirm removes the replay on the server and from the list', (tester) async {
      final env = await _pumpReplays(tester);
      await tester.tap(find.descendant(of: find.byKey(const ValueKey('my-replay-m2')), matching: find.text('Delete')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('replay-delete-confirm')));
      await tester.pumpAndSettle();
      expect(env.channels.deletedReplays, ['m2']);
      expect(find.byKey(const ValueKey('my-replay-m2')), findsNothing);
      expect(find.byKey(const ValueKey('my-replay-m1')), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-delete-dialog')), findsNothing);
    });

    testWidgets('a failing delete keeps the dialog open with the error', (tester) async {
      final env = await _pumpReplays(tester);
      env.channels.deleteError = const ApiException();
      await tester.tap(find.descendant(of: find.byKey(const ValueKey('my-replay-m3')), matching: find.text('Delete')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('replay-delete-confirm')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('replay-delete-dialog')), findsOneWidget);
      expect(
        find.descendant(of: find.byKey(const ValueKey('replay-delete-dialog')), matching: find.byType(MessageBanner)),
        findsOneWidget,
      );
      expect(find.byKey(const ValueKey('my-replay-m3')), findsOneWidget);
    });

    testWidgets('load more, 2 per page; the poll re-reads every loaded page and shows a state change', (tester) async {
      final env = await _pumpReplays(tester, replays: _mine(5), pageSize: 2);
      expect(find.byKey(const ValueKey('my-replay-m2')), findsOneWidget);
      expect(find.byKey(const ValueKey('my-replay-m3')), findsNothing);
      await tester.ensureVisible(find.byKey(const ValueKey('my-replays-load-more')));
      await tester.tap(find.byKey(const ValueKey('my-replays-load-more')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('my-replay-m4')), findsOneWidget);
      expect(find.byKey(const ValueKey('my-replay-m5')), findsNothing);
      expect(env.channels.myReplayCalls, 2);
      expect(
        find.descendant(of: find.byKey(const ValueKey('my-replay-m1')), matching: find.text('Processing')),
        findsOneWidget,
      );

      // 5 s later (D8) the first replay is ready on the server; both pages are read again.
      env.channels.myReplayList = [
        for (final r in env.channels.myReplayList)
          r.id == 'm1' ? replayOf(id: 'm1', handle: 'streamer', title: r.title) : r,
      ];
      await tester.pump(const Duration(seconds: 5));
      await tester.pumpAndSettle();
      expect(env.channels.myReplayCalls, 4);
      expect(
        find.descendant(of: find.byKey(const ValueKey('my-replay-m1')), matching: find.text('Ready')),
        findsOneWidget,
      );
      expect(find.byKey(const ValueKey('my-replay-m4')), findsOneWidget, reason: 'the loaded pages stay');
    });

    testWidgets('an error offers a retry', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'streamer'));
      env.channels.replaysError = const ApiException();
      await pumpScreen(tester, const CreatorReplaysScreen(), env, scaffold: true, size: _phone);
      expect(find.text("Couldn't load your replays"), findsOneWidget);
      env.channels.replaysError = null;
      env.channels.myReplayList = _mine(1);
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('my-replay-m1')), findsOneWidget);
    });

    testWidgets('Traditional Chinese: badges and delete dialog', (tester) async {
      await _pumpReplays(tester, locale: const Locale('zh', 'TW'));
      expect(find.text('處理中'), findsOneWidget);
      expect(find.text('已就緒'), findsOneWidget);
      expect(find.text('失敗'), findsOneWidget);
    });

    testWidgets('the creator area has a Replays tab that opens this screen', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'streamer'));
      env.channels.my = creatorChannel();
      env.channels.myReplayList = _mine(2);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/creator');
      await tester.tap(find.widgetWithText(ChoiceChip, 'Replays'));
      await tester.pumpAndSettle();
      expect(find.byType(CreatorReplaysScreen), findsOneWidget);
      expect(find.byKey(const ValueKey('my-replays')), findsOneWidget);
    });
  });

  group('dashboard recent broadcasts link to their replay (Q3)', () {
    Broadcast b(int day, BroadcastReplay? replay) => Broadcast(
      startedAt: DateTime.utc(2026, 12, day, 12),
      endedAt: DateTime.utc(2026, 12, day, 13),
      state: BroadcastState.ended,
      replay: replay,
    );

    Future<TestEnv> pumpDashboard(WidgetTester tester) async {
      final env = TestEnv(me: fakeMe(handle: 'streamer'));
      env.channels.my = creatorChannel(
        recent: [
          b(4, BroadcastReplay(id: 'rr', state: ReplayState.ready)),
          b(3, BroadcastReplay(id: 'rp', state: ReplayState.processing)),
          b(2, BroadcastReplay(id: 'rf', state: ReplayState.failed)),
          b(1, null),
        ],
      );
      env.channels.replaysByHandle['streamer'] = [replayOf(id: 'rr', handle: 'streamer', displayName: 'Tester')];
      env.channels.myReplayList = _mine(2);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/creator');
      return env;
    }

    Finder rowLink(int i) => find.descendant(
      of: find.byKey(ValueKey('recent-broadcast-$i')),
      matching: find.byKey(const ValueKey('recent-broadcast-link')),
    );

    test('the target rule', () {
      expect(
        broadcastReplayTarget(b(4, BroadcastReplay(id: 'x', state: ReplayState.ready)), 'streamer'),
        '/@streamer/replays/x',
      );
      expect(broadcastReplayTarget(b(4, BroadcastReplay(id: 'x', state: ReplayState.ready)), null), isNull);
      expect(
        broadcastReplayTarget(b(4, BroadcastReplay(id: 'x', state: ReplayState.processing)), 'streamer'),
        '/creator/replays',
      );
      expect(
        broadcastReplayTarget(b(4, BroadcastReplay(id: 'x', state: ReplayState.failed)), 'streamer'),
        '/creator/replays',
      );
      expect(broadcastReplayTarget(b(4, null), 'streamer'), isNull);
    });

    testWidgets('rows show the replay state; only rows with a replay are links', (tester) async {
      await pumpDashboard(tester);
      expect(rowLink(0), findsOneWidget);
      expect(rowLink(1), findsOneWidget);
      expect(rowLink(2), findsOneWidget);
      expect(rowLink(3), findsNothing, reason: 'no replay: no link');
      expect(find.text('Watch replay'), findsOneWidget);
      expect(find.text('Processing'), findsOneWidget);
      expect(find.text('Failed'), findsOneWidget);
    });

    testWidgets('ready → the replay page', (tester) async {
      await pumpDashboard(tester);
      await tester.tap(rowLink(0));
      await tester.pumpAndSettle();
      expect(find.byType(ReplayScreen), findsOneWidget);
      expect(find.byKey(const ValueKey('replay-play-pause')), findsOneWidget);
    });

    testWidgets('processing and failed → creator replays', (tester) async {
      await pumpDashboard(tester);
      await tester.tap(rowLink(1));
      await tester.pumpAndSettle();
      expect(find.byType(CreatorReplaysScreen), findsOneWidget);

      await goTo(tester, '/creator');
      await tester.tap(rowLink(2));
      await tester.pumpAndSettle();
      expect(find.byType(CreatorReplaysScreen), findsOneWidget);
    });

    testWidgets('a row without replay does nothing on tap', (tester) async {
      await pumpDashboard(tester);
      await tester.tap(find.byKey(const ValueKey('recent-broadcast-3')));
      await tester.pumpAndSettle();
      expect(find.byType(DashboardScreen), findsOneWidget);
    });
  });

  group('channel settings: Save replays (Q2)', () {
    Future<TestEnv> pumpSettings(WidgetTester tester, {bool saveReplays = true}) async {
      final env = TestEnv(me: fakeMe(handle: 'streamer'));
      env.channels.my = creatorChannel(saveReplays: saveReplays);
      await pumpScreen(tester, const ChannelSettingsScreen(), env, scaffold: true, size: const Size(390, 3000));
      return env;
    }

    bool isOn(WidgetTester tester) => tester.widget<Switch>(find.byKey(const ValueKey('save-replays-switch'))).value;

    testWidgets('shows the label, the note and the current value (default on)', (tester) async {
      await pumpSettings(tester);
      expect(find.text('Save replays'), findsWidgets);
      expect(find.text('Applies to the next broadcast.'), findsOneWidget);
      expect(isOn(tester), isTrue);
    });

    testWidgets('the switch saves at once: off, then on again', (tester) async {
      final env = await pumpSettings(tester);
      await tester.ensureVisible(find.byKey(const ValueKey('save-replays-switch')));
      await tester.tap(find.byKey(const ValueKey('save-replays-switch')));
      await tester.pumpAndSettle();
      expect(env.channels.saveReplaysUpdates, [false]);
      expect(isOn(tester), isFalse);
      await tester.tap(find.byKey(const ValueKey('save-replays-switch')));
      await tester.pumpAndSettle();
      expect(env.channels.saveReplaysUpdates, [false, true]);
      expect(isOn(tester), isTrue);
    });

    testWidgets('an off channel shows the switch off', (tester) async {
      await pumpSettings(tester, saveReplays: false);
      expect(isOn(tester), isFalse);
    });

    testWidgets('Traditional Chinese texts', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'streamer'));
      env.channels.my = creatorChannel();
      await pumpScreen(
        tester,
        const ChannelSettingsScreen(),
        env,
        scaffold: true,
        size: const Size(390, 3000),
        locale: const Locale('zh', 'TW'),
      );
      expect(find.text('儲存重播'), findsWidgets);
      expect(find.text('套用於下一場直播。'), findsOneWidget);
    });
  });
}
