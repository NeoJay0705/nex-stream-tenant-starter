@Tags(['integration'])
library;

import 'dart:async';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/channels/channels_repository.dart';
import 'package:nexlive/core/session/session_controller.dart';
import 'package:nexlive/features/chat/chat_client.dart';
import 'package:nexlive/features/chat/chat_protocol.dart';
import 'package:nexlive/features/chat/chat_providers.dart';
import 'package:nexlive/features/chat/chat_repository.dart';

import 'app_harness.dart';
import 'mock_server.dart';

/// Host integration tests of the chat against the real mock (port 4011): chat token → WebSocket (`auth` first frame)
/// → `hello` → post → own `message`; a guest cannot post; token renewal after the 5 minute expiry; the chat replay
/// route. `@aurora` is live in the seed; `@streamer` signs in as a verified viewer there.
void main() {
  late MockServer mock;
  final instances = <AppInstance>[];

  setUpAll(() async {
    HttpOverrides.global = null;
    mock = await MockServer.start();
  });

  tearDownAll(() async {
    await mock.stop();
  });

  setUp(() async {
    await mock.reset();
  });

  tearDown(() {
    for (final i in instances) {
      i.dispose();
    }
    instances.clear();
  });

  AppInstance newInstall() {
    final app = AppInstance(mock);
    instances.add(app);
    return app;
  }

  Future<AppInstance> signedIn() async {
    final app = newInstall();
    await app.container.read(sessionControllerProvider.notifier).login('streamer@example.com', kDemoPassword);
    return app;
  }

  /// Opens the chat of [handle] through the same provider the channel page uses, and records every state.
  (List<ChatState> states, ChatController Function() controller) openChat(AppInstance app, String handle) {
    final provider = chatControllerProvider(handle);
    final states = <ChatState>[];
    app.container.listen(provider, (_, next) => states.add(next), fireImmediately: true);
    return (states, () => app.container.read(provider.notifier));
  }

  Future<T> waitFor<T>(
    T? Function() probe, {
    String what = 'condition',
    Duration timeout = const Duration(seconds: 15),
  }) async {
    final end = DateTime.now().add(timeout);
    while (DateTime.now().isBefore(end)) {
      final v = probe();
      if (v != null) return v;
      await Future<void>.delayed(const Duration(milliseconds: 50));
    }
    throw TimeoutException('timed out waiting for $what');
  }

  group('chat against the mock', () {
    test('a verified user: token → WebSocket → hello → post → receives their own message', () async {
      final app = await signedIn();
      final (states, controller) = openChat(app, 'aurora');

      final hello = await waitFor(() => states.where((s) => s.status == ChatStatus.open).firstOrNull, what: 'hello');
      expect(hello.room, RoomState.open);
      expect(hello.canPost, isTrue);
      expect(hello.reason, isNull);

      final text = 'hello from flutter ${DateTime.now().microsecondsSinceEpoch}';
      expect(controller().post(text), isTrue);
      final mine = await waitFor(
        () => states.last.messages.where((m) => m.text == text).firstOrNull,
        what: 'own message',
      );
      expect(mine.isStreamer, isFalse, reason: 'on someone else\'s channel the user is a viewer');
      expect(mine.offsetMs, greaterThanOrEqualTo(0));
      expect(mine.userId, isNotEmpty);
      expect(states.last.messages.where((m) => m.id == mine.id), hasLength(1), reason: 'no duplicate of the echo');
    });

    test('a guest gets can_post: false (login_required) and no post goes out', () async {
      final app = newInstall();
      final (states, controller) = openChat(app, 'aurora');
      final hello = await waitFor(() => states.where((s) => s.status == ChatStatus.open).firstOrNull, what: 'hello');
      expect(hello.canPost, isFalse);
      expect(hello.reason, CannotPostReason.loginRequired);
      expect(hello.room, RoomState.open);

      // The server judges a post of a guest: `not_allowed`.
      expect(controller().post('can I?'), isTrue);
      final notice = await waitFor(() => states.last.notice, what: 'error frame');
      expect(notice.code, ChatErrorCode.notAllowed);
      expect(states.last.messages.where((m) => m.text == 'can I?'), isEmpty);
    });

    test('the token expires after 5 minutes: 4001 → a new token, a new socket, still open and able to post', () async {
      final app = await signedIn();
      final (states, controller) = openChat(app, 'aurora');
      await waitFor(() => states.where((s) => s.status == ChatStatus.open).firstOrNull, what: 'hello');
      final before = states.length;

      await mock.dev.advanceClock(301); // the token lives 5 minutes on the mock clock
      await waitFor(
        () => states.skip(before).where((s) => s.status == ChatStatus.reconnecting).firstOrNull,
        what: 'the 4001 close',
      );
      await waitFor(() => states.last.status == ChatStatus.open ? true : null, what: 'hello after renewal');

      final text = 'after renewal ${DateTime.now().microsecondsSinceEpoch}';
      expect(controller().post(text), isTrue);
      await waitFor(() => states.last.messages.where((m) => m.text == text).firstOrNull, what: 'own message');
      final ids = [for (final m in states.last.messages) m.id];
      expect(ids.toSet(), hasLength(ids.length), reason: 'history merged without duplicates');
    });

    test('an unknown channel is unavailable (404 token): no retry', () async {
      final app = newInstall();
      final (states, _) = openChat(app, 'nobody_here');
      await waitFor(() => states.where((s) => s.status == ChatStatus.unavailable).firstOrNull, what: 'unavailable');
    });

    test('the chat replay route serves validated pages by from_ms', () async {
      final app = newInstall();
      final repo = app.container.read(chatRepositoryProvider);
      final replays = (await app.container.read(channelsRepositoryProvider).channelReplays('aurora')).data;
      final replay = replays.firstWhere((r) => r.chatReplayUrl != null);
      final first = await repo.replayPage(replay.chatReplayUrl!, 0, limit: 5);
      expect(first.messages, isNotEmpty);
      final offsets = [for (final m in first.messages) m.offsetMs];
      expect(offsets, [...offsets]..sort());
      final next = first.nextFromMs;
      if (next != null) {
        final second = await repo.replayPage(replay.chatReplayUrl!, next, limit: 5);
        expect(second.messages.first.offsetMs, greaterThanOrEqualTo(next), reason: 'from_ms is inclusive');
      }
    });
  });
}
