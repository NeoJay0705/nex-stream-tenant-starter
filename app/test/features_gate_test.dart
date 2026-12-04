import 'dart:async';

import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/common/info_views.dart';
import 'package:nexlive/features/creator/channel_settings_screen.dart';
import 'package:nexlive/features/creator/dashboard_screen.dart';
import 'package:nexlive/features/creator/replays_screen.dart';
import 'package:nexlive/features/replay/replay_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

// K1: with `replays_and_chat: false` (or an error, or while loading) replays, chat and their moderation are hidden
// and no replay or chat request is made.

const _phone = Size(390, 3000);

enum _Flag { on, off, error }

TestEnv _env({_Flag flag = _Flag.off, Completer<void>? wait}) {
  final env = TestEnv(me: fakeMe(handle: 'streamer'));
  env.channels.replaysAndChatOn = flag == _Flag.on;
  if (flag == _Flag.error) env.channels.featuresError = const ApiException(status: 500, code: 'internal');
  env.channels.featuresWait = wait?.future;
  env.channels.byHandle['aurora'] = publicChannel(viewers: 3);
  env.channels.replaysByHandle['aurora'] = [replayOf(id: 'r1', chatReplayUrl: '/chat/replay/r1')];
  env.channels.myReplayList = [replayOf(id: 'm1', handle: 'streamer', displayName: 'Tester')];
  env.channels.my = creatorChannel(
    recent: [
      Broadcast(
        startedAt: DateTime.utc(2026, 12, 4, 12),
        endedAt: DateTime.utc(2026, 12, 4, 13),
        state: BroadcastState.ended,
        replay: BroadcastReplay(id: 'r1', state: ReplayState.ready),
      ),
    ],
  );
  return env;
}

void _expectNoReplayOrChatRequests(TestEnv env) {
  expect(env.chat.tokenCalls, 0, reason: 'chat token');
  expect(env.sockets.made, isEmpty, reason: 'chat WebSocket');
  expect(env.chat.banCursors, isEmpty, reason: 'bans');
  expect(env.chat.replayCalls, isEmpty, reason: 'chat replay');
  expect(env.channels.replayCursors, isEmpty, reason: 'channel replays list');
  expect(env.channels.replayCalls, 0, reason: 'replay');
  expect(env.channels.myReplayCalls, 0, reason: 'creator replays list');
}

Finder _tab(String label) => find.widgetWithText(ChoiceChip, label);

void main() {
  group('K1 channel page', () {
    for (final flag in [_Flag.off, _Flag.error]) {
      testWidgets('flag $flag: no replays section, no chat panel, no requests', (tester) async {
        final env = _env(flag: flag);
        await pumpApp(tester, env, size: _phone);
        await goTo(tester, '/@aurora');
        expect(find.byKey(const ValueKey('chat-panel')), findsNothing);
        expect(find.byKey(const ValueKey('replays-section')), findsNothing);
        expect(find.text('Live chat'), findsNothing);
        expect(find.text('Replays'), findsNothing);
        expect(find.textContaining('@aurora'), findsWidgets);
        _expectNoReplayOrChatRequests(env);
      });
    }

    testWidgets('flag true: unchanged', (tester) async {
      final env = _env(flag: _Flag.on);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/@aurora');
      expect(find.byKey(const ValueKey('chat-panel')), findsOneWidget);
      expect(find.byKey(const ValueKey('replays-section')), findsOneWidget);
      expect(env.chat.tokenCalls, 1);
    });

    testWidgets('while loading the gated items are hidden, then they appear', (tester) async {
      final wait = Completer<void>();
      final env = _env(flag: _Flag.on, wait: wait);
      await pumpApp(tester, env, size: _phone);
      await goToWithoutSettling(tester, '/@aurora');
      expect(find.textContaining('@aurora'), findsWidgets);
      expect(find.byKey(const ValueKey('chat-panel')), findsNothing);
      expect(find.byKey(const ValueKey('replays-section')), findsNothing);
      _expectNoReplayOrChatRequests(env);
      wait.complete();
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('chat-panel')), findsOneWidget);
      expect(find.byKey(const ValueKey('replays-section')), findsOneWidget);
    });

    testWidgets('fetched once per run; an error is retried on the next access', (tester) async {
      final env = _env(flag: _Flag.error);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/@aurora');
      expect(find.byKey(const ValueKey('chat-panel')), findsNothing);
      expect(env.channels.featuresCalls, 1);

      env.channels.featuresError = null;
      env.channels.replaysAndChatOn = true;
      await goTo(tester, '/');
      await goTo(tester, '/@aurora');
      expect(find.byKey(const ValueKey('chat-panel')), findsOneWidget);
      expect(env.channels.featuresCalls, 2);

      await goTo(tester, '/');
      await goTo(tester, '/@aurora');
      expect(find.byKey(const ValueKey('chat-panel')), findsOneWidget);
      expect(env.channels.featuresCalls, 2, reason: 'kept after a success');
    });
  });

  group('K1 replay route', () {
    for (final flag in [_Flag.off, _Flag.error]) {
      testWidgets('flag $flag: not found, nothing requested (no replay, no chat replay)', (tester) async {
        final env = _env(flag: flag);
        await pumpApp(tester, env, size: _phone);
        await goTo(tester, '/@aurora/replays/r1');
        expect(find.byType(NotFoundScreen), findsOneWidget);
        expect(find.text('Replay not found'), findsOneWidget);
        expect(find.byType(ReplayView), findsNothing);
        expect(find.byKey(const ValueKey('chat-replay-panel')), findsNothing);
        _expectNoReplayOrChatRequests(env);
      });
    }

    testWidgets('while loading: the loading state, nothing requested', (tester) async {
      final wait = Completer<void>();
      final env = _env(flag: _Flag.on, wait: wait);
      await pumpApp(tester, env, size: _phone);
      await goToWithoutSettling(tester, '/@aurora/replays/r1');
      expect(find.byType(ReplayScreen), findsOneWidget);
      expect(find.byType(NotFoundScreen), findsNothing);
      expect(find.bySemanticsLabel('Loading…'), findsOneWidget);
      _expectNoReplayOrChatRequests(env);
      wait.complete();
      await tester.pumpAndSettle();
      expect(find.byType(ReplayView), findsOneWidget);
    });

    testWidgets('flag true: the replay page works', (tester) async {
      final env = _env(flag: _Flag.on);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/@aurora/replays/r1');
      expect(find.byType(ReplayView), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-replay-panel')), findsOneWidget);
    });
  });

  group('K1 creator', () {
    for (final flag in [_Flag.off, _Flag.error]) {
      testWidgets('flag $flag: no Replays tab, no replay links, no replay state in recent broadcasts', (tester) async {
        final env = _env(flag: flag);
        await pumpApp(tester, env, size: _phone);
        await goTo(tester, '/creator');
        expect(find.byType(DashboardScreen), findsOneWidget);
        expect(find.byKey(const ValueKey('recent-broadcast-0')), findsOneWidget);
        expect(_tab('Replays'), findsNothing);
        expect(_tab('Channel settings'), findsOneWidget);
        expect(find.byKey(const ValueKey('recent-broadcast-link')), findsNothing);
        expect(find.text('Watch replay'), findsNothing);
        _expectNoReplayOrChatRequests(env);
      });

      testWidgets('flag $flag: the creator replays route is not found', (tester) async {
        final env = _env(flag: flag);
        await pumpApp(tester, env, size: _phone);
        await goTo(tester, '/creator/replays');
        expect(find.byType(NotFoundScreen), findsOneWidget);
        expect(find.text('Page not found'), findsOneWidget);
        expect(find.byType(CreatorReplaysScreen), findsOneWidget);
        expect(find.byKey(const ValueKey('my-replay-m1')), findsNothing);
        _expectNoReplayOrChatRequests(env);
      });

      testWidgets('flag $flag: settings has no Save replays and no Banned users', (tester) async {
        final env = _env(flag: flag);
        await pumpApp(tester, env, size: _phone);
        await goTo(tester, '/creator/settings');
        expect(find.byType(ChannelSettingsScreen), findsOneWidget);
        expect(find.byKey(const ValueKey('quality-abr')), findsOneWidget);
        expect(find.byKey(const ValueKey('save-replays-switch')), findsNothing);
        expect(find.text('Save replays'), findsNothing);
        expect(find.text('Banned users'), findsNothing);
        expect(_tab('Replays'), findsNothing);
        _expectNoReplayOrChatRequests(env);
      });
    }

    testWidgets('while loading: the creator replays route shows loading and requests nothing', (tester) async {
      final wait = Completer<void>();
      final env = _env(flag: _Flag.on, wait: wait);
      await pumpApp(tester, env, size: _phone);
      await goToWithoutSettling(tester, '/creator/replays');
      expect(find.byType(NotFoundScreen), findsNothing);
      expect(find.bySemanticsLabel('Loading…'), findsWidgets);
      expect(_tab('Replays'), findsNothing);
      _expectNoReplayOrChatRequests(env);
      wait.complete();
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('my-replay-m1')), findsOneWidget);
    });

    testWidgets('flag true: Replays tab, links, Save replays and Banned users are shown', (tester) async {
      final env = _env(flag: _Flag.on);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/creator');
      expect(_tab('Replays'), findsOneWidget);
      expect(find.byKey(const ValueKey('recent-broadcast-link')), findsOneWidget);
      await goTo(tester, '/creator/settings');
      expect(find.byKey(const ValueKey('save-replays-switch')), findsOneWidget);
      expect(find.text('Banned users'), findsOneWidget);
    });
  });
}
