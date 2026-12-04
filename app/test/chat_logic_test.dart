import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/features/chat/chat_client.dart';
import 'package:nexlive/features/chat/chat_protocol.dart';
import 'package:nexlive/features/chat/chat_replay.dart';
import 'package:nexlive/features/chat/chat_state.dart';

import 'helpers/chat_fakes.dart';

List<String> ids(List<ChatMessage> l) => [for (final m in l) m.id];

void main() {
  group('closeAction (close codes)', () {
    test('4001 renews at once, but not forever', () {
      expect(closeAction(4001), CloseAction.renew);
      expect(closeAction(4001, kChatMaxRenewals - 1), CloseAction.renew);
      expect(closeAction(4001, kChatMaxRenewals), CloseAction.backoff);
    });

    test('4003 stops', () => expect(closeAction(4003), CloseAction.stop));

    test('4002, 1011, 1012 and abnormal closes back off', () {
      for (final code in [4002, 1011, 1012, 1006, 1001, null]) {
        expect(closeAction(code), CloseAction.backoff, reason: '$code');
      }
    });
  });

  group('backoffMs', () {
    test('doubles from 1 s and is capped at 30 s (no jitter at random = 1)', () {
      expect([0, 1, 2, 3, 4, 5, 6, 10, 100].map((a) => backoffMs(a, 1)), [
        1000,
        2000,
        4000,
        8000,
        16000,
        30000,
        30000,
        30000,
        30000,
      ]);
    });

    test('jitters between half and the full delay', () {
      expect(backoffMs(2, 0), 2000);
      expect(backoffMs(2, 0.5), 3000);
    });
  });

  group('message list', () {
    test('append de-duplicates by id', () {
      final l = appendMessage([chatMessage('a', offsetMs: 1)], chatMessage('b', offsetMs: 2));
      expect(ids(appendMessage(l, chatMessage('b', offsetMs: 2))), ['a', 'b']);
    });

    test('keeps at most kChatMaxMessages (drops the oldest)', () {
      var l = <ChatMessage>[];
      for (var i = 0; i < kChatMaxMessages + 5; i++) {
        l = appendMessage(l, chatMessage('m$i', offsetMs: i));
      }
      expect(l, hasLength(kChatMaxMessages));
      expect(l.first.id, 'm5');
    });

    test('removes one message or all of a user', () {
      final l = [
        chatMessage('a', userId: 'x', offsetMs: 1),
        chatMessage('b', userId: 'y', offsetMs: 2),
        chatMessage('c', userId: 'x', offsetMs: 3),
      ];
      expect(ids(removeMessage(l, 'b')), ['a', 'c']);
      expect(identical(removeMessage(l, 'zzz'), l), isTrue);
      expect(ids(removeUserMessages(l, 'x')), ['b']);
      expect(identical(removeUserMessages(l, 'nobody'), l), isTrue);
    });
  });

  group('mergeHistory (reconnect)', () {
    test('never duplicates a message held and in the history', () {
      final held = <ChatMessage>[
        chatMessage('a', offsetMs: 1),
        chatMessage('b', offsetMs: 2),
        chatMessage('c', offsetMs: 3),
      ];
      final merged = mergeHistory(held, [
        chatMessage('b', offsetMs: 2),
        chatMessage('c', offsetMs: 3),
        chatMessage('d', offsetMs: 4),
      ]);
      expect(ids(merged), ['a', 'b', 'c', 'd']);
    });

    test('keeps older held messages the history no longer holds', () {
      final held = [chatMessage('a', offsetMs: 1), chatMessage('b', offsetMs: 2)];
      expect(ids(mergeHistory(held, [chatMessage('c', offsetMs: 10), chatMessage('d', offsetMs: 11)])), [
        'a',
        'b',
        'c',
        'd',
      ]);
    });

    test('drops a held message inside the history range that the history lacks (deleted meanwhile)', () {
      final held = <ChatMessage>[
        chatMessage('a', offsetMs: 1),
        chatMessage('b', offsetMs: 2),
        chatMessage('c', offsetMs: 3),
      ];
      expect(ids(mergeHistory(held, [chatMessage('a', offsetMs: 1), chatMessage('c', offsetMs: 3)])), ['a', 'c']);
    });

    test('an empty history (no current broadcast) clears the list', () {
      expect(mergeHistory([chatMessage('a', offsetMs: 1)], const []), isEmpty);
    });
  });

  group('parseServerFrame', () {
    final message = chatMessageJson('m1', userId: 'u1', text: '<b>hi</b> https://example.com', offsetMs: 1200);

    test('accepts every frame of the contract', () {
      final frames = <Map<String, Object?>>[
        helloJson(history: [message]),
        helloJson(room: 'closed', canPost: false, reason: 'banned'),
        messageFrameJson(message),
        {'type': 'deleted', 'id': 'm1'},
        {'type': 'user_messages_deleted', 'user_id': 'u1'},
        {'type': 'room', 'state': 'closed'},
        {'type': 'permissions', 'can_post': false, 'cannot_post_reason': 'login_required'},
        {'type': 'error', 'code': 'rate_limited', 'retry_after_ms': 700},
        {'type': 'error', 'code': 'empty'},
      ];
      for (final f in frames) {
        expect(parseServerFrame(jsonEncode(f)), isNotNull, reason: '$f');
      }
      final hello = parseServerFrame(jsonEncode(frames[1]))! as HelloFrame;
      expect(hello.reason, CannotPostReason.banned);
      expect(hello.canPost, isFalse);
      final err = parseServerFrame(jsonEncode(frames[7]))! as ErrorFrame;
      expect((err.code, err.retryAfterMs), (ChatErrorCode.rateLimited, 700));
    });

    test('keeps the text as it is (no HTML handling)', () {
      final f = parseServerFrame(jsonEncode(messageFrameJson(message)))! as MessageFrame;
      expect(f.message.text, '<b>hi</b> https://example.com');
    });

    test('rejects invalid frames', () {
      final bad = <Object>[
        'not json',
        '[]',
        {'type': 'nope'},
        {...helloJson(), 'cannot_post_reason': 'banned'},
        {...helloJson(), 'can_post': false},
        {...helloJson(), 'room': 'ajar'},
        {
          ...helloJson(),
          'history': [<String, Object?>{}],
        },
        {...messageFrameJson(message), 'role': 'admin'},
        {...messageFrameJson(message), 'offset_ms': -1},
        {...messageFrameJson(message), 'offset_ms': 1.5},
        {'type': 'deleted'},
        {'type': 'room', 'state': 'x'},
        {'type': 'permissions', 'can_post': true, 'cannot_post_reason': 'operator'},
        {'type': 'error', 'code': 'boom'},
      ];
      for (final f in bad) {
        expect(parseServerFrame(f is String ? f : jsonEncode(f)), isNull, reason: '$f');
      }
    });
  });

  group('parseChatReplayResponse', () {
    test('checks messages and next_from_ms', () {
      final ok = parseChatReplayResponse({
        'messages': [chatMessageJson('m1')],
        'next_from_ms': 5000,
      });
      expect(ok?.nextFromMs, 5000);
      expect(parseChatReplayResponse({'messages': <Object?>[], 'next_from_ms': null}), isNotNull);
      expect(
        parseChatReplayResponse({
          'messages': [<String, Object?>{}],
          'next_from_ms': null,
        }),
        isNull,
      );
      expect(parseChatReplayResponse({'messages': <Object?>[], 'next_from_ms': -1}), isNull);
      expect(parseChatReplayResponse({'messages': <Object?>[]}), isNull);
    });
  });

  test('codePointLength counts Unicode code points, not UTF-16 units', () {
    expect(codePointLength('abc'), 3);
    expect(codePointLength('你好'), 2);
    expect(codePointLength('😀😀'), 2);
    expect('😀'.length, 2);
  });

  test('chatSocketUri switches http to ws and https to wss, keeping the host and no token', () {
    expect(chatSocketUri('/chat/ws', 'http://localhost:4010').toString(), 'ws://localhost:4010/chat/ws');
    expect(chatSocketUri('/chat/ws', 'https://api.example.com').toString(), 'wss://api.example.com/chat/ws');
  });

  group('ChatClient', () {
    Map<String, Object?> hello([List<Map<String, Object?>> history = const []]) => helloJson(history: history);

    ({ChatClient client, FakeChatSockets sockets, FakeChatRepository repo}) setup({FakeChatRepository? repository}) {
      final repo = repository ?? FakeChatRepository();
      final sockets = FakeChatSockets();
      final client = ChatClient(
        ChatClientDeps(
          fetchToken: () => repo.token('aurora'),
          isUnavailable: (e) => e == kChatGone,
          createSocket: sockets.create,
          socketUri: (p) => chatSocketUri(p, 'http://localhost:4010'),
          random: () => 1,
        ),
      );
      addTearDown(client.stop);
      return (client: client, sockets: sockets, repo: repo);
    }

    testWidgets('opens ws://…/chat/ws, sends auth first (token not in the URL) and reads hello', (tester) async {
      final s = setup();
      s.client.start();
      await tester.pump();
      final sock = s.sockets.last;
      expect(sock.url.toString(), 'ws://localhost:4010/chat/ws');
      expect(sock.url.toString(), isNot(contains('token-1')));
      expect(sock.sent, [
        {'type': 'auth', 'token': 'token-1'},
      ]);
      expect(s.client.post('early'), isFalse, reason: 'no post before hello');
      sock.frame(hello([chatMessageJson('a', offsetMs: 1)]));
      expect(s.client.state.status, ChatStatus.open);
      expect(s.client.state.room, RoomState.open);
      expect(s.client.state.canPost, isTrue);
      expect(ids(s.client.state.messages), ['a']);
      expect(s.client.post('hi'), isTrue);
      expect(sock.sent[1], {'type': 'post', 'text': 'hi'});
    });

    testWidgets('applies message, deleted, user_messages_deleted, room, permissions and error frames', (tester) async {
      final s = setup();
      s.client.start();
      await tester.pump();
      final sock = s.sockets.last..frame(hello());
      sock
        ..frame(messageFrameJson(chatMessageJson('a', userId: 'u1', offsetMs: 1)))
        ..frame(messageFrameJson(chatMessageJson('a', userId: 'u1', offsetMs: 1))) // echo: no duplicate
        ..frame(messageFrameJson(chatMessageJson('b', userId: 'u2', offsetMs: 2)));
      expect(ids(s.client.state.messages), ['a', 'b']);
      sock.frame({'type': 'deleted', 'id': 'a'});
      expect(ids(s.client.state.messages), ['b']);
      sock.frame({'type': 'user_messages_deleted', 'user_id': 'u2'});
      expect(s.client.state.messages, isEmpty);
      sock.frame({'type': 'room', 'state': 'closed'});
      expect(s.client.state.room, RoomState.closed);
      sock.frame({'type': 'permissions', 'can_post': false, 'cannot_post_reason': 'banned'});
      expect((s.client.state.canPost, s.client.state.reason), (false, CannotPostReason.banned));
      sock.frame({'type': 'permissions', 'can_post': true, 'cannot_post_reason': null});
      expect((s.client.state.canPost, s.client.state.reason), (true, null));
      sock.frame({'type': 'error', 'code': 'rate_limited', 'retry_after_ms': 500});
      expect(s.client.state.notice?.code, ChatErrorCode.rateLimited);
      expect(s.client.state.notice?.retryAfterMs, 500);
      sock
        ..frame({'type': 'junk'}) // ignored
        ..raw('not json');
      expect(s.client.state.status, ChatStatus.open);
    });

    testWidgets('4001: gets a new token and reconnects at once; history merges without duplicates', (tester) async {
      final s = setup();
      s.client.start();
      await tester.pump();
      s.sockets.last.frame(hello([chatMessageJson('a', offsetMs: 1), chatMessageJson('b', offsetMs: 2)]));
      s.sockets.last.drop(4001);
      await tester.pump(); // no timer advance: immediate
      expect(s.repo.tokenCalls, 2);
      expect(s.sockets.made, hasLength(2));
      expect(s.sockets.last.sent.first, {'type': 'auth', 'token': 'token-2'});
      expect(s.client.state.status, ChatStatus.reconnecting);
      s.sockets.last.frame(hello([chatMessageJson('b', offsetMs: 2), chatMessageJson('c', offsetMs: 3)]));
      expect(ids(s.client.state.messages), ['a', 'b', 'c']);
      expect(s.client.state.status, ChatStatus.open);
    });

    testWidgets('4003 stops: no new token, no new socket', (tester) async {
      final s = setup();
      s.client.start();
      await tester.pump();
      s.sockets.last
        ..frame(hello())
        ..drop(4003);
      await tester.pump(const Duration(seconds: 60));
      expect(s.client.state.status, ChatStatus.unavailable);
      expect(s.client.state.room, RoomState.closed);
      expect(s.repo.tokenCalls, 1);
      expect(s.sockets.made, hasLength(1));
    });

    for (final code in [4002, 1011, 1012, 1006, null]) {
      testWidgets('$code reconnects with backoff (1 s, then 2 s)', (tester) async {
        final s = setup();
        s.client.start();
        await tester.pump();
        s.sockets.last.drop(code); // before hello: the attempt counter is not reset
        await tester.pump();
        expect(s.client.state.status, ChatStatus.connecting);
        await tester.pump(const Duration(milliseconds: 999));
        expect(s.sockets.made, hasLength(1));
        await tester.pump(const Duration(milliseconds: 1));
        expect(s.sockets.made, hasLength(2));
        s.sockets.last.drop(code);
        await tester.pump(const Duration(milliseconds: 1999));
        expect(s.sockets.made, hasLength(2));
        await tester.pump(const Duration(milliseconds: 1));
        expect(s.sockets.made, hasLength(3));
      });
    }

    testWidgets('shows "reconnecting" after a loss and resets the backoff on hello', (tester) async {
      final s = setup();
      s.client.start();
      await tester.pump();
      s.sockets.last
        ..frame(hello())
        ..drop(1006);
      await tester.pump();
      expect(s.client.state.status, ChatStatus.reconnecting);
      await tester.pump(const Duration(seconds: 1));
      s.sockets.last
        ..frame(hello())
        ..drop(1006);
      await tester.pump();
      expect(s.client.state.status, ChatStatus.reconnecting);
      await tester.pump(const Duration(seconds: 1)); // back to 1 s, not 2 s
      expect(s.sockets.made, hasLength(3));
    });

    testWidgets('a failed token request retries with backoff; an unavailable channel (404) does not', (tester) async {
      final flaky = FakeChatRepository()..tokenError = Exception('net');
      final a = setup(repository: flaky);
      a.client.start();
      await tester.pump();
      expect(a.sockets.made, isEmpty);
      flaky.tokenError = null;
      await tester.pump(const Duration(seconds: 1));
      expect(a.sockets.made, hasLength(1));

      final gone = FakeChatRepository()..tokenError = kChatGone;
      final b = setup(repository: gone);
      b.client.start();
      await tester.pump(const Duration(seconds: 60));
      expect(b.client.state.status, ChatStatus.unavailable);
      expect(gone.tokenCalls, 1);
    });

    testWidgets('stop() closes the socket and ignores later events', (tester) async {
      final s = setup();
      s.client.start();
      await tester.pump();
      final sock = s.sockets.last..frame(hello());
      s.client.stop();
      expect(sock.closedByClient, isTrue);
      sock.drop(1006);
      await tester.pump(const Duration(seconds: 60));
      expect(s.repo.tokenCalls, 1);
      expect(s.sockets.made, hasLength(1));
    });
  });

  group('chat replay logic', () {
    ChatMessage msg(String id, int offset) => chatMessage(id, offsetMs: offset);

    test('decideFetch loads a window just before the playhead first (never before 0)', () {
      expect(decideFetch(const ReplayBuffer(), 0), const ReplayReset(0));
      expect(decideFetch(const ReplayBuffer(), 200000), const ReplayReset(200000 - kReplayLookbackMs));
    });

    const buf = ReplayBuffer(windowStart: 100000, nextFrom: 160000);

    test('fetches the next page when the loaded range ends close ahead of the playhead', () {
      expect(decideFetch(buf, 150000), const ReplayMore(160000));
      expect(decideFetch(buf, 160000 - kReplayAheadMs - 1), const ReplayNone());
    });

    test('a seek before the window resets it; a seek inside needs nothing', () {
      expect(decideFetch(buf, 90000), const ReplayReset(30000));
      expect(decideFetch(buf, 105000), const ReplayNone());
    });

    test('a short forward seek past the end catches up page by page; a long one resets', () {
      expect(decideFetch(buf, 200000), const ReplayMore(160000));
      expect(decideFetch(buf, 160000 + kReplayLookbackMs + 1), isA<ReplayReset>());
    });

    test('does nothing once the last page is loaded', () {
      expect(decideFetch(const ReplayBuffer(windowStart: 100000), 150000), const ReplayNone());
    });

    test('addPage de-duplicates by id, orders by offset (page order breaks ties), takes next_from_ms', () {
      const b0 = ReplayBuffer(windowStart: 0, nextFrom: 0);
      final b1 = addPage(b0, ChatReplayPage(messages: [msg('a', 10), msg('b', 20)], nextFromMs: 20));
      final b2 = addPage(b1, ChatReplayPage(messages: [msg('b', 20), msg('c', 20), msg('d', 30)], nextFromMs: null));
      expect(ids(b2.messages), ['a', 'b', 'c', 'd']);
      expect(b2.nextFrom, isNull);
    });

    test('visibleAt shows messages with offset_ms <= position, the latest max of them', () {
      final l = [msg('a', 10), msg('b', 20), msg('c', 20), msg('d', 30)];
      expect(ids(visibleAt(l, 9)), isEmpty);
      expect(ids(visibleAt(l, 20)), ['a', 'b', 'c']);
      expect(ids(visibleAt(l, 1000)), ['a', 'b', 'c', 'd']);
      expect(ids(visibleAt(l, 1000, max: 2)), ['c', 'd']);
    });

    group('ChatReplayLoader', () {
      // A fake chat replay route: a message every 10 s, pages of 3.
      final all = [for (var i = 0; i < 30; i++) msg('m$i', i * 10000)];
      Future<ChatReplayPage> Function(int) server(List<int> calls) => (from) async {
        calls.add(from);
        final rest = all.where((m) => m.offsetMs >= from).toList();
        return ChatReplayPage(messages: rest.take(3).toList(), nextFromMs: rest.length > 3 ? rest[3].offsetMs : null);
      };

      test('loads ahead of the playhead and keeps filling until far enough ahead', () async {
        final calls = <int>[];
        final loader = ChatReplayLoader(server(calls))..update(5000);
        await pumpEventQueue();
        expect(calls.first, 0);
        expect(calls.length, greaterThan(1));
        final loaded = loader.snapshot.messages;
        expect(loaded.last.offsetMs, greaterThanOrEqualTo(30000));
        expect({for (final m in loaded) m.id}, hasLength(loaded.length));
        loader.dispose();
      });

      test('a seek far forward starts a new window; a seek back before it starts another', () async {
        final calls = <int>[];
        final loader = ChatReplayLoader(server(calls))..update(0);
        await pumpEventQueue();
        calls.clear();
        loader.update(200000);
        await pumpEventQueue();
        expect(calls.first, 200000 - kReplayLookbackMs);
        expect(loader.snapshot.messages.first.offsetMs, greaterThanOrEqualTo(140000));
        calls.clear();
        loader.update(20000);
        await pumpEventQueue();
        expect(calls.first, 0);
        expect(ids(visibleAt(loader.snapshot.messages, 20000)), ['m0', 'm1', 'm2']);
        loader.dispose();
      });

      test('drops a response that arrives after a newer seek', () async {
        final pending = <void Function(ChatReplayPage)>[];
        final loader = ChatReplayLoader((_) {
          final c = Completer<ChatReplayPage>();
          pending.add(c.complete);
          return c.future;
        });
        loader
          ..update(0)
          ..update(500000); // seek while the first request is open
        pending[0](ChatReplayPage(messages: [msg('old', 0)], nextFromMs: null));
        await pumpEventQueue();
        expect(loader.snapshot.messages, isEmpty);
        pending[1](ChatReplayPage(messages: [msg('new', 450000)], nextFromMs: null));
        await pumpEventQueue();
        expect(ids(loader.snapshot.messages), ['new']);
        loader.dispose();
      });

      test('stops on an error until retry()', () async {
        var calls = 0;
        final loader = ChatReplayLoader((_) async {
          calls++;
          if (calls == 1) throw Exception('x');
          return ChatReplayPage(messages: [msg('a', 0)], nextFromMs: null);
        })..update(0);
        await pumpEventQueue();
        expect(loader.snapshot.error, isNotNull);
        loader.update(1000);
        expect(calls, 1);
        loader.retry();
        await pumpEventQueue();
        expect(loader.snapshot.error, isNull);
        expect(ids(loader.snapshot.messages), ['a']);
        loader.dispose();
      });
    });
  });
}
