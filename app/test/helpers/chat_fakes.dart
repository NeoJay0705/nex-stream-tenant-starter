import 'dart:async';
import 'dart:convert';

import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/chat/chat_client.dart';
import 'package:nexlive/features/chat/chat_protocol.dart';
import 'package:nexlive/features/chat/chat_repository.dart';
import 'package:nexlive/features/chat/chat_socket.dart';

/// A chat socket the test drives: [frame] delivers a server frame, [drop] closes it with a code.
class FakeChatSocket implements ChatSocket {
  FakeChatSocket(this.url);

  final Uri url;
  final StreamController<String> _frames = StreamController<String>(sync: true);
  final Completer<int?> _closed = Completer<int?>();

  /// Frames the client sent (decoded).
  final List<Map<String, Object?>> sent = [];
  bool closedByClient = false;

  @override
  Stream<String> get frames => _frames.stream;

  @override
  Future<int?> get closed => _closed.future;

  @override
  void send(String text) => sent.add((jsonDecode(text) as Map).cast<String, Object?>());

  @override
  void close() {
    closedByClient = true;
    if (!_closed.isCompleted) _closed.complete(1000);
  }

  void frame(Map<String, Object?> f) => _frames.add(jsonEncode(f));

  void raw(String text) => _frames.add(text);

  void drop(int? code) {
    if (!_closed.isCompleted) _closed.complete(code);
  }

  /// The `post` frames the client sent.
  List<String> get posts => [
    for (final f in sent)
      if (f['type'] == 'post') f['text']! as String,
  ];
}

/// Hands out [FakeChatSocket]s through `chatSocketFactoryProvider`.
class FakeChatSockets {
  final List<FakeChatSocket> made = [];

  FakeChatSocket get last => made.last;

  ChatSocket create(Uri url) {
    final s = FakeChatSocket(url);
    made.add(s);
    return s;
  }
}

Map<String, Object?> chatMessageJson(
  String id, {
  String userId = 'u2',
  String name = 'Ann',
  bool streamer = false,
  String? text,
  int offsetMs = 0,
}) => {
  'id': id,
  'user_id': userId,
  'display_name': name,
  'role': streamer ? 'streamer' : 'viewer',
  'text': text ?? 'text $id',
  'sent_at': '2026-12-04T10:00:00.000Z',
  'offset_ms': offsetMs,
};

ChatMessage chatMessage(
  String id, {
  String userId = 'u2',
  String name = 'Ann',
  bool streamer = false,
  String? text,
  int offsetMs = 0,
}) => parseChatMessage(
  chatMessageJson(id, userId: userId, name: name, streamer: streamer, text: text, offsetMs: offsetMs),
)!;

Map<String, Object?> helloJson({
  String room = 'open',
  bool canPost = true,
  String? reason,
  List<Map<String, Object?>> history = const [],
}) => {'type': 'hello', 'room': room, 'can_post': canPost, 'cannot_post_reason': reason, 'history': history};

Map<String, Object?> messageFrameJson(Map<String, Object?> message) => {'type': 'message', ...message};

/// Stand-in of [ChatRepository]: records the moderation calls, issues numbered tokens, serves ban pages and chat
/// replay pages.
class FakeChatRepository extends Fake implements ChatRepository {
  int tokenCalls = 0;
  Object? tokenError;
  final List<String> deleted = [];
  final List<String> banned = [];
  final List<String> unbanned = [];
  Object? deleteError;
  Object? banError;

  List<ChatBan> bansList = [];
  int banPageSize = 20;
  final List<String?> banCursors = [];

  /// Runs before a bans request (throw to fail it).
  void Function()? bansHandler;

  /// Answers a chat replay request; the default returns an empty last page.
  Future<ChatReplayPage> Function(String url, int fromMs)? replayHandler;
  final List<(String, int)> replayCalls = [];

  @override
  Future<ChatTokenData> token(String handle) async {
    tokenCalls++;
    if (tokenError != null) throw tokenError!;
    return ChatTokenData(wsUrl: '/chat/ws', token: 'token-$tokenCalls');
  }

  @override
  Future<void> deleteMessage(String id) async {
    if (deleteError != null) throw deleteError!;
    deleted.add(id);
  }

  @override
  Future<void> ban(String userId) async {
    if (banError != null) throw banError!;
    banned.add(userId);
    bansList = [
      ChatBan(userId: userId, displayName: 'Banned $userId', bannedAt: DateTime.utc(2026, 12, 4, 20)),
      ...bansList,
    ];
  }

  @override
  Future<void> unban(String userId) async {
    unbanned.add(userId);
    bansList = [
      for (final b in bansList)
        if (b.userId != userId) b,
    ];
  }

  @override
  Future<ChatBanList> bans({String? cursor}) async {
    banCursors.add(cursor);
    bansHandler?.call();
    final start = cursor == null ? 0 : int.parse(cursor);
    final end = (start + banPageSize).clamp(0, bansList.length);
    return ChatBanList(data: bansList.sublist(start, end), nextCursor: end < bansList.length ? '$end' : null);
  }

  @override
  Future<ChatReplayPage> replayPage(String chatReplayUrl, int fromMs, {int limit = 100}) async {
    replayCalls.add((chatReplayUrl, fromMs));
    final h = replayHandler;
    if (h == null) return const ChatReplayPage(messages: [], nextFromMs: null);
    return h(chatReplayUrl, fromMs);
  }
}

/// A repository whose token request fails like an unavailable channel.
const ApiException kChatGone = ApiException(status: 404, code: 'not_found');
