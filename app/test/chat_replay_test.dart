import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/chat/chat_protocol.dart';

import 'helpers/chat_fakes.dart';
import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 1700);
const _url = '/chat/replays/r1/messages';

/// A chat replay route with messages at 20 s, 40 s, 900 s, 1500 s and 1520 s; pages of two.
final _all = [
  chatMessage('m1', name: 'Ann', text: 'early words', offsetMs: 20000),
  chatMessage('m2', name: 'Bob', text: 'middle words', offsetMs: 40000),
  chatMessage('m3', name: 'Cy', text: 'late words', offsetMs: 900000),
  chatMessage('m4', name: 'Di', text: 'far words', offsetMs: 1500000),
  chatMessage('m5', name: 'Ed', text: 'farther words', offsetMs: 1520000),
];

Future<ChatReplayPage> _server(String url, int from) async {
  final rest = _all.where((m) => m.offsetMs >= from).toList();
  return ChatReplayPage(messages: rest.take(2).toList(), nextFromMs: rest.length > 2 ? rest[2].offsetMs : null);
}

Future<TestEnv> _pumpReplay(
  WidgetTester tester, {
  String? chatUrl = _url,
  Future<ChatReplayPage> Function(String, int) handler = _server,
}) async {
  final env = TestEnv(me: fakeMe());
  env.channels.replaysByHandle['aurora'] = [replayOf(id: 'r1', durationSecs: 1800, chatReplayUrl: chatUrl)];
  env.chat.replayHandler = handler;
  await pumpApp(tester, env, size: _phone);
  await goTo(tester, '/@aurora/replays/r1');
  return env;
}

/// The replay player reports a new position (a real player does while playing and after a seek).
Future<void> _moveTo(WidgetTester tester, TestEnv env, Duration position) async {
  env.video.last.moveTo(position);
  await tester.pump();
  await tester.pump();
}

Finder _text(String s) => find.textContaining(s);

void main() {
  group('chat replay panel', () {
    testWidgets('hidden when the replay has no chat replay URL (no request)', (tester) async {
      final env = await _pumpReplay(tester, chatUrl: null);
      expect(find.byKey(const ValueKey('chat-replay-panel')), findsNothing);
      expect(find.byKey(const ValueKey('chat-replay-slot')), findsOneWidget);
      expect(env.chat.replayCalls, isEmpty);
      expect(find.byKey(const ValueKey('replay-play-pause')), findsOneWidget, reason: 'the player is still there');
    });

    testWidgets('a message is hidden before its offset and shown after; seeking back hides it again', (tester) async {
      final env = await _pumpReplay(tester);
      expect(find.byKey(const ValueKey('chat-replay-panel')), findsOneWidget);
      expect(env.chat.replayCalls.first, (_url, 0), reason: 'the first window starts at the position');

      // Position 0: nothing is visible yet; the panel says so once the first page is in.
      expect(_text('early words'), findsNothing);
      expect(find.byKey(const ValueKey('chat-replay-empty')), findsOneWidget);

      await _moveTo(tester, env, const Duration(seconds: 19, milliseconds: 900));
      expect(_text('early words'), findsNothing, reason: 'offset 20 s, position 19.9 s');
      await _moveTo(tester, env, const Duration(seconds: 20));
      expect(_text('early words'), findsOneWidget, reason: 'offset_ms <= position');
      expect(_text('0:20  Ann'), findsOneWidget, reason: 'the message shows its offset');
      expect(_text('middle words'), findsNothing);

      await _moveTo(tester, env, const Duration(seconds: 45));
      expect(_text('early words'), findsOneWidget);
      expect(_text('middle words'), findsOneWidget);

      // Seek back inside the loaded window: no new request, the later message is hidden again.
      final calls = env.chat.replayCalls.length;
      await _moveTo(tester, env, const Duration(seconds: 30));
      expect(_text('early words'), findsOneWidget);
      expect(_text('middle words'), findsNothing);
      expect(env.chat.replayCalls.length, calls);

      await _moveTo(tester, env, Duration.zero);
      expect(_text('early words'), findsNothing);
    });

    testWidgets('a seek far from the loaded window fetches a new one; a seek back refetches', (tester) async {
      final env = await _pumpReplay(tester);
      await _moveTo(tester, env, const Duration(seconds: 45));
      expect(_text('middle words'), findsOneWidget);
      env.chat.replayCalls.clear();

      await _moveTo(tester, env, const Duration(seconds: 1510)); // far forward: past the loaded range
      expect(env.chat.replayCalls.first, (_url, 1510000 - 60000), reason: 'a window just before the new position');
      expect(_text('far words'), findsOneWidget);
      expect(_text('farther words'), findsNothing, reason: 'offset 1520 s, position 1510 s');
      expect(_text('middle words'), findsNothing, reason: 'the old window is dropped');

      env.chat.replayCalls.clear();
      await _moveTo(tester, env, const Duration(seconds: 41)); // far back again
      expect(env.chat.replayCalls.first, (_url, 0), reason: 'a seek before the window refetches');
      expect(_text('early words'), findsOneWidget);
      expect(_text('middle words'), findsOneWidget);
      expect(_text('far words'), findsNothing);
    });

    testWidgets('overlapping pages are de-duplicated by id', (tester) async {
      final env = TestEnv(me: fakeMe());
      env.channels.replaysByHandle['aurora'] = [replayOf(id: 'r1', chatReplayUrl: _url)];
      // Every page repeats the previous message (the contract allows overlap after a seek).
      env.chat.replayHandler = (url, from) async => from == 0
          ? ChatReplayPage(messages: [_all[0], _all[1]], nextFromMs: 40000)
          : ChatReplayPage(messages: [_all[1], _all[2]], nextFromMs: null);
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/@aurora/replays/r1');
      await _moveTo(tester, env, const Duration(seconds: 30)); // the next page starts at 40 s again: m2 twice
      await _moveTo(tester, env, const Duration(seconds: 1000));
      expect(find.byKey(const ValueKey('chat-message-m1')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-message-m2')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-message-m3')), findsOneWidget);
    });

    testWidgets('a failed request shows an error with a retry', (tester) async {
      final env = await _pumpReplay(tester, handler: (_, _) async => throw const ApiException());
      expect(find.byKey(const ValueKey('chat-replay-error')), findsOneWidget);
      env.chat.replayHandler = _server;
      await tester.tap(
        find.descendant(of: find.byKey(const ValueKey('chat-replay-error')), matching: find.byType(OutlinedButton)),
      );
      await tester.pump();
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-replay-error')), findsNothing);
      await _moveTo(tester, env, const Duration(seconds: 21));
      expect(_text('early words'), findsOneWidget);
    });
  });
}
