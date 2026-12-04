import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/core/session/session_controller.dart';
import 'package:nexlive/features/auth/login_screen.dart';
import 'package:nexlive/features/channel/channel_screen.dart';

import 'helpers/chat_fakes.dart';
import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 1500);

/// The channel page of `aurora` (live) with the chat on a fake socket. [hello] is delivered when given.
Future<FakeChatSocket> _pumpChannel(
  WidgetTester tester,
  TestEnv env, {
  Map<String, Object?>? hello,
  PublicChannelStatus? status,
}) async {
  env.channels.byHandle['aurora'] = publicChannel(status: status ?? PublicChannelStatus.live);
  await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
  final socket = env.sockets.last;
  if (hello != null) {
    socket.frame(hello);
    await tester.pump();
  }
  return socket;
}

Finder _text(String s) => find.textContaining(s);

Future<void> _type(WidgetTester tester, String text) async {
  await tester.enterText(find.byKey(const ValueKey('chat-input')), text);
  await tester.pump();
}

Future<void> _send(WidgetTester tester) async {
  await tester.tap(find.byKey(const ValueKey('chat-send')));
  await tester.pump();
}

bool _sendEnabled(WidgetTester tester) =>
    tester.widget<FilledButton>(find.byKey(const ValueKey('chat-send'))).onPressed != null;

bool _inputEnabled(WidgetTester tester) => tester.widget<TextField>(find.byKey(const ValueKey('chat-input'))).enabled!;

void main() {
  group('chat panel: messages', () {
    testWidgets('renders text as plain text: no HTML, no link detection, no recognizers', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      const raw = '<b>bold</b> https://example.com/x?a=1 **md** <a href="x">y</a>';
      await _pumpChannel(
        tester,
        env,
        hello: helloJson(
          history: [chatMessageJson('m1', name: 'Ann', text: raw, offsetMs: 1)],
        ),
      );
      final rich = tester.widget<Text>(find.byKey(const ValueKey('chat-message-text-m1')));
      final plain = rich.textSpan!.toPlainText();
      expect(plain, endsWith(': $raw'));
      expect(plain, startsWith('Ann'));
      var recognizers = 0;
      rich.textSpan!.visitChildren((span) {
        if (span is TextSpan && span.recognizer != null) recognizers++;
        return true;
      });
      expect(recognizers, 0);
      expect(find.byType(SelectableText), findsNothing);
      expect(find.text('bold'), findsNothing);
    });

    testWidgets('the owner gets a Streamer badge, viewers do not', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      await _pumpChannel(
        tester,
        env,
        hello: helloJson(
          history: [
            chatMessageJson('m1', userId: 'owner', name: 'Aurora', streamer: true, text: 'welcome', offsetMs: 1),
            chatMessageJson('m2', name: 'Ann', text: 'hi', offsetMs: 2),
          ],
        ),
      );
      expect(find.byKey(const ValueKey('chat-badge-streamer-m1')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-badge-streamer-m2')), findsNothing);
      expect(find.text('Streamer'), findsOneWidget);
    });

    testWidgets('new messages follow while at the bottom (auto-scroll)', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await _pumpChannel(
        tester,
        env,
        hello: helloJson(
          history: [for (var i = 0; i < 40; i++) chatMessageJson('m$i', text: 'line $i', offsetMs: i)],
        ),
      );
      await tester.pump();
      await tester.pump();
      expect(_text('line 39'), findsOneWidget, reason: 'the last history message is in view');
      expect(_text('line 0'), findsNothing);
      socket.frame(messageFrameJson(chatMessageJson('new', text: 'brand new', offsetMs: 100)));
      await tester.pump();
      await tester.pump();
      expect(_text('brand new'), findsOneWidget);
    });

    testWidgets('empty room says so; connecting shows the status', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      await _pumpChannel(tester, env);
      expect(find.byKey(const ValueKey('chat-connection')), findsOneWidget);
      env.sockets.last.frame(helloJson());
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-connection')), findsNothing);
      expect(find.byKey(const ValueKey('chat-empty')), findsOneWidget);
    });

    testWidgets('the panel is hidden on a disabled channel and opens no socket', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      env.channels.byHandle['aurora'] = publicChannel(status: PublicChannelStatus.disabled);
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(find.byKey(const ValueKey('chat-panel')), findsNothing);
      expect(env.sockets.made, isEmpty);
      expect(env.chat.tokenCalls, 0);
    });

    testWidgets('the live player and heartbeats work next to the chat', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      await _pumpChannel(tester, env, hello: helloJson());
      expect(find.byKey(const ValueKey('fake-player')), findsOneWidget);
      expect(env.channels.heartbeats, isNotEmpty);
      expect(find.byKey(const ValueKey('chat-panel')), findsOneWidget);
    });
  });

  group('chat panel: states', () {
    testWidgets('guest: log-in prompt, no composer; the link opens the login screen', (tester) async {
      final env = TestEnv();
      env.channels.byHandle['aurora'] = publicChannel();
      await pumpApp(tester, env, size: _phone);
      await goTo(tester, '/@aurora');
      env.sockets.last.frame(helloJson(canPost: false, reason: 'login_required'));
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-login-prompt')), findsOneWidget);
      expect(find.text('Log in to join the chat.'), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-input')), findsNothing);
      await tester.ensureVisible(find.byKey(const ValueKey('chat-login-link')));
      await tester.tap(find.byKey(const ValueKey('chat-login-link')));
      await tester.pumpAndSettle();
      expect(find.byType(LoginScreen), findsOneWidget);
    });

    testWidgets('email not verified: verify prompt', (tester) async {
      final env = TestEnv(me: fakeMe(verified: false, handle: 'someone'));
      await _pumpChannel(tester, env, hello: helloJson(canPost: false, reason: 'email_not_verified'));
      expect(find.byKey(const ValueKey('chat-verify-prompt')), findsOneWidget);
      expect(find.text('Verify your email address to chat.'), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-verify-link')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-input')), findsNothing);
    });

    testWidgets('operator: read-only note', (tester) async {
      final env = TestEnv(me: fakeMe(role: Role.operator_));
      await _pumpChannel(tester, env, hello: helloJson(canPost: false, reason: 'operator'));
      expect(find.byKey(const ValueKey('chat-operator-note')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-input')), findsNothing);
    });

    testWidgets('banned: note, and a `permissions` frame switches the composer on and off', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await _pumpChannel(tester, env, hello: helloJson(canPost: false, reason: 'banned'));
      expect(find.byKey(const ValueKey('chat-banned-note')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-input')), findsNothing);

      socket.frame({'type': 'permissions', 'can_post': true, 'cannot_post_reason': null});
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-banned-note')), findsNothing);
      expect(_inputEnabled(tester), isTrue);

      socket.frame({'type': 'permissions', 'can_post': false, 'cannot_post_reason': 'banned'});
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-banned-note')), findsOneWidget);
    });

    testWidgets('room closed: note with a disabled composer; `room` frames toggle it', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await _pumpChannel(tester, env, hello: helloJson(room: 'closed'));
      expect(find.byKey(const ValueKey('chat-closed-note')), findsOneWidget);
      expect(find.text('The chat is closed while the channel is offline.'), findsOneWidget);
      expect(_inputEnabled(tester), isFalse);
      expect(_sendEnabled(tester), isFalse);

      socket.frame({'type': 'room', 'state': 'open'});
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-closed-note')), findsNothing);
      expect(_inputEnabled(tester), isTrue);

      socket.frame({'type': 'room', 'state': 'closed'});
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-closed-note')), findsOneWidget);
      expect(_inputEnabled(tester), isFalse);
    });

    testWidgets('a chat that is gone (404 token) shows "not available" and does not retry', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      env.chat.tokenError = kChatGone;
      env.channels.byHandle['aurora'] = publicChannel();
      await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone);
      expect(find.byKey(const ValueKey('chat-unavailable-note')), findsOneWidget);
      await tester.pump(const Duration(seconds: 60));
      expect(env.chat.tokenCalls, 1);
      expect(env.sockets.made, isEmpty);
    });

    testWidgets('a verified user posts; the counter counts code points; over 200 blocks sending', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await _pumpChannel(tester, env, hello: helloJson());
      expect(_sendEnabled(tester), isFalse, reason: 'empty text');
      await _type(tester, 'hello 你好');
      expect(find.text('8/200'), findsOneWidget);
      await _send(tester);
      expect(socket.posts, ['hello 你好']);
      expect(tester.widget<TextField>(find.byKey(const ValueKey('chat-input'))).controller!.text, isEmpty);

      await _type(tester, '😀' * 200); // 400 UTF-16 units, 200 code points: allowed
      expect(find.text('200/200'), findsOneWidget);
      expect(_sendEnabled(tester), isTrue);
      await _type(tester, '😀' * 201);
      expect(find.text('201/200'), findsOneWidget);
      expect(_sendEnabled(tester), isFalse);
    });

    testWidgets('the composer is switched to the new identity: a verification reconnects with a new token', (
      tester,
    ) async {
      final repo = MockAuthRepository();
      final env = TestEnv(
        me: fakeMe(verified: false, handle: 'someone'),
        repo: repo,
      );
      await _pumpChannel(tester, env, hello: helloJson(canPost: false, reason: 'email_not_verified'));
      expect(env.chat.tokenCalls, 1);
      final first = env.sockets.last;

      when(repo.getMe).thenAnswer((_) async => fakeMe(handle: 'someone'));
      final container = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
      await container.read(sessionControllerProvider.notifier).refresh();
      await tester.pump();
      await tester.pump();
      expect(first.closedByClient, isTrue);
      expect(env.chat.tokenCalls, 2);
      expect(env.sockets.made, hasLength(2));
      expect(env.sockets.last.sent.first, {'type': 'auth', 'token': 'token-2'});
      env.sockets.last.frame(helloJson());
      await tester.pump();
      expect(_inputEnabled(tester), isTrue);
    });
  });

  group('chat panel: error notices', () {
    testWidgets('rate_limited: notice with "Send again" that resends the text', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await _pumpChannel(tester, env, hello: helloJson());
      await _type(tester, 'fast');
      await _send(tester);
      socket.frame({'type': 'error', 'code': 'rate_limited', 'retry_after_ms': 700});
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-notice-rate_limited')), findsOneWidget);
      expect(find.text("Slow down, you're posting too fast."), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('chat-retry')));
      await tester.pump();
      expect(socket.posts, ['fast', 'fast']);
      expect(find.byKey(const ValueKey('chat-notice-rate_limited')), findsNothing, reason: 'a new post clears it');
    });

    testWidgets('too_long, empty, room_closed and not_allowed show their text; a rejected post comes back', (
      tester,
    ) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await _pumpChannel(tester, env, hello: helloJson());
      await _type(tester, 'my text');
      await _send(tester);
      final controller = tester.widget<TextField>(find.byKey(const ValueKey('chat-input'))).controller!;
      expect(controller.text, isEmpty);

      socket.frame({'type': 'error', 'code': 'too_long'});
      await tester.pump();
      expect(find.text('That message is too long (at most 200 characters).'), findsOneWidget);
      expect(controller.text, 'my text', reason: 'the rejected text is given back');

      final texts = {
        'empty': 'Write something first.',
        'room_closed': 'The chat is closed.',
        'not_allowed': "You can't post in this chat.",
      };
      for (final e in texts.entries) {
        socket.frame({'type': 'error', 'code': e.key});
        await tester.pump();
        expect(find.byKey(ValueKey('chat-notice-${e.key}')), findsOneWidget, reason: e.key);
        expect(find.text(e.value), findsOneWidget, reason: e.key);
        expect(find.byKey(const ValueKey('chat-retry')), findsNothing, reason: 'only rate_limited can be resent');
      }
    });

    testWidgets('a notice goes away after a few seconds', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await _pumpChannel(tester, env, hello: helloJson());
      socket.frame({'type': 'error', 'code': 'empty'});
      await tester.pump();
      expect(find.byKey(const ValueKey('chat-notice-empty')), findsOneWidget);
      await tester.pump(const Duration(seconds: 7));
      expect(find.byKey(const ValueKey('chat-notice-empty')), findsNothing);
    });
  });

  group('chat panel: owner moderation', () {
    final history = [
      chatMessageJson('m1', userId: 'u2', name: 'Ann', text: 'first', offsetMs: 1),
      chatMessageJson('m2', userId: 'u3', name: 'Bob', text: 'second', offsetMs: 2),
      chatMessageJson('m3', userId: 'u1', name: 'Aurora', streamer: true, text: 'mine', offsetMs: 3),
      chatMessageJson('m4', userId: 'u2', name: 'Ann', text: 'third', offsetMs: 4),
    ];

    Future<FakeChatSocket> pumpOwner(WidgetTester tester, TestEnv env) =>
        _pumpChannel(tester, env, hello: helloJson(history: history));

    testWidgets('a viewer has no menu', (tester) async {
      final viewer = TestEnv(me: fakeMe(handle: 'someone'));
      await _pumpChannel(tester, viewer, hello: helloJson(history: history));
      expect(find.byIcon(Icons.more_horiz), findsNothing);
    });

    testWidgets('the owner gets a menu on every message, their own included', (tester) async {
      final owner = TestEnv(me: fakeMe(handle: 'aurora'));
      await pumpOwner(tester, owner);
      for (final id in ['m1', 'm2', 'm3', 'm4']) {
        expect(find.byKey(ValueKey('chat-menu-$id')), findsOneWidget, reason: id);
      }
    });

    testWidgets('the menu of the owner\'s own message has delete only and deletes it', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'aurora'));
      await pumpOwner(tester, env);
      await tester.tap(find.byKey(const ValueKey('chat-menu-m3')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('chat-delete')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-ban')), findsNothing);
      await tester.tap(find.byKey(const ValueKey('chat-delete')));
      await tester.pumpAndSettle();
      expect(env.chat.deleted, ['m3']);
      expect(_text('mine'), findsNothing);
    });

    testWidgets('delete calls the REST API and the message disappears; the `deleted` frame removes it too', (
      tester,
    ) async {
      final env = TestEnv(me: fakeMe(handle: 'aurora'));
      final socket = await pumpOwner(tester, env);
      await tester.tap(find.byKey(const ValueKey('chat-menu-m1')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('chat-delete')));
      await tester.pumpAndSettle();
      expect(env.chat.deleted, ['m1']);
      expect(_text('first'), findsNothing);

      // The server confirms to everybody; the frame is harmless for a message that is already gone,
      // and removes one that was deleted by somebody else.
      socket.frame({'type': 'deleted', 'id': 'm1'});
      socket.frame({'type': 'deleted', 'id': 'm2'});
      await tester.pump();
      expect(_text('second'), findsNothing);
      expect(_text('third'), findsOneWidget);
    });

    testWidgets('a failed delete keeps the message and shows an error', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'aurora'));
      env.chat.deleteError = const ApiException(status: 500);
      await pumpOwner(tester, env);
      await tester.tap(find.byKey(const ValueKey('chat-menu-m1')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('chat-delete')));
      await tester.pumpAndSettle();
      expect(_text('first'), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-mod-notice')), findsOneWidget);
    });

    testWidgets('ban asks first; cancel does nothing, confirm bans and keeps the messages', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'aurora'));
      await pumpOwner(tester, env);
      await tester.tap(find.byKey(const ValueKey('chat-menu-m1')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('chat-ban')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('chat-ban-dialog')), findsOneWidget);
      expect(find.text('Ban Ann?'), findsOneWidget);
      expect(env.chat.banned, isEmpty, reason: 'nothing is sent before the confirmation');

      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(env.chat.banned, isEmpty);

      await tester.tap(find.byKey(const ValueKey('chat-menu-m1')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('chat-ban')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('chat-ban-confirm')));
      await tester.pumpAndSettle();
      expect(env.chat.banned, ['u2']);
      expect(find.text('Ann is banned from your chat.'), findsOneWidget);
      expect(_text('first'), findsOneWidget, reason: 'a ban does not delete messages');
    });

    testWidgets('a long press opens the same menu', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'aurora'));
      await pumpOwner(tester, env);
      await tester.longPress(find.byKey(const ValueKey('chat-message-m2')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('chat-delete')), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-ban')), findsOneWidget);
    });

    testWidgets('user_messages_deleted removes every message of that user', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final socket = await pumpOwner(tester, env);
      expect(_text('first'), findsOneWidget);
      socket.frame({'type': 'user_messages_deleted', 'user_id': 'u2'});
      await tester.pump();
      expect(_text('first'), findsNothing);
      expect(_text('third'), findsNothing);
      expect(_text('second'), findsOneWidget);
      expect(_text('mine'), findsOneWidget);
    });
  });

  group('chat panel: token renewal', () {
    testWidgets('4001 → a new token is requested, a new socket is opened, history merges without duplicates', (
      tester,
    ) async {
      final env = TestEnv(me: fakeMe(handle: 'someone'));
      final first = await _pumpChannel(
        tester,
        env,
        hello: helloJson(
          history: [
            chatMessageJson('m1', text: 'one', offsetMs: 1),
            chatMessageJson('m2', text: 'two', offsetMs: 2),
          ],
        ),
      );
      expect(env.chat.tokenCalls, 1);
      first.drop(4001);
      await tester.pump();
      await tester.pump();
      expect(env.chat.tokenCalls, 2, reason: 'a new token');
      expect(env.sockets.made, hasLength(2), reason: 'a new socket, at once (no backoff)');
      final second = env.sockets.last;
      expect(second.sent.first, {'type': 'auth', 'token': 'token-2'});

      second.frame(
        helloJson(
          history: [
            chatMessageJson('m2', text: 'two', offsetMs: 2),
            chatMessageJson('m3', text: 'three', offsetMs: 3),
          ],
        ),
      );
      await tester.pump();
      expect(_text('one'), findsOneWidget);
      expect(_text('two'), findsOneWidget, reason: 'not duplicated');
      expect(_text('three'), findsOneWidget);
      expect(find.byKey(const ValueKey('chat-message-m2')), findsOneWidget);
    });
  });
}
