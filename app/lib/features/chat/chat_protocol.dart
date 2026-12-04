import 'dart:convert';

// Wire types and runtime guards of the chat protocol (`api/chat-protocol.md`, `chat-protocol.schema.json`).
// A frame that fails its guard is ignored by the client (never trusted, never rendered).

enum CannotPostReason {
  loginRequired('login_required'),
  emailNotVerified('email_not_verified'),
  operator('operator'),
  banned('banned');

  const CannotPostReason(this.wire);

  final String wire;

  static CannotPostReason? parse(Object? v) {
    for (final r in values) {
      if (r.wire == v) return r;
    }
    return null;
  }
}

enum RoomState { open, closed }

enum ChatErrorCode {
  rateLimited('rate_limited'),
  tooLong('too_long'),
  empty('empty'),
  roomClosed('room_closed'),
  notAllowed('not_allowed');

  const ChatErrorCode(this.wire);

  final String wire;

  static ChatErrorCode? parse(Object? v) {
    for (final c in values) {
      if (c.wire == v) return c;
    }
    return null;
  }
}

/// A stored chat message. Plain text only: it is shown as it is (E11).
class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.userId,
    required this.displayName,
    required this.isStreamer,
    required this.text,
    required this.sentAt,
    required this.offsetMs,
  });

  final String id;
  final String userId;
  final String displayName;

  /// `role: streamer` (the channel owner); `viewer` otherwise.
  final bool isStreamer;
  final String text;
  final String sentAt;
  final int offsetMs;
}

sealed class ServerFrame {
  const ServerFrame();
}

class HelloFrame extends ServerFrame {
  const HelloFrame({required this.room, required this.canPost, required this.reason, required this.history});

  final RoomState room;
  final bool canPost;
  final CannotPostReason? reason;
  final List<ChatMessage> history;
}

class MessageFrame extends ServerFrame {
  const MessageFrame(this.message);

  final ChatMessage message;
}

class DeletedFrame extends ServerFrame {
  const DeletedFrame(this.id);

  final String id;
}

class UserMessagesDeletedFrame extends ServerFrame {
  const UserMessagesDeletedFrame(this.userId);

  final String userId;
}

class RoomFrame extends ServerFrame {
  const RoomFrame(this.state);

  final RoomState state;
}

class PermissionsFrame extends ServerFrame {
  const PermissionsFrame({required this.canPost, required this.reason});

  final bool canPost;
  final CannotPostReason? reason;
}

class ErrorFrame extends ServerFrame {
  const ErrorFrame(this.code, [this.retryAfterMs]);

  final ChatErrorCode code;
  final int? retryAfterMs;
}

/// One page of the chat replay (`GET {chat_replay_url}?from_ms=&limit=`).
class ChatReplayPage {
  const ChatReplayPage({required this.messages, required this.nextFromMs});

  final List<ChatMessage> messages;

  /// Inclusive start of the next page; null when no message is left.
  final int? nextFromMs;
}

/// Close codes of the chat service (section 2 of the contract).
abstract final class ChatClose {
  static const tokenExpired = 4001;
  static const noAuth = 4002;
  static const forbidden = 4003;
}

/// Text limit in Unicode code points (the server counts code points, not UTF-16 units).
const int kChatMaxCodePoints = 200;

int codePointLength(String text) => text.runes.length;

bool _isId(Object? v) => v is String && v.isNotEmpty;

RoomState? _room(Object? v) => switch (v) {
  'open' => RoomState.open,
  'closed' => RoomState.closed,
  _ => null,
};

/// `cannot_post_reason` is null if and only if `can_post` is true. Returns `(canPost, reason)` or null if invalid.
(bool, CannotPostReason?)? _permission(Map<String, Object?> o) {
  final canPost = o['can_post'];
  if (canPost is! bool) return null;
  final raw = o['cannot_post_reason'];
  final reason = raw == null ? null : CannotPostReason.parse(raw);
  if (raw != null && reason == null) return null;
  if (canPost != (reason == null)) return null;
  return (canPost, reason);
}

/// A message of the contract, or null if [v] is not a valid one (also used for history and replay pages).
ChatMessage? parseChatMessage(Object? v) {
  if (v is! Map) return null;
  final id = v['id'];
  final userId = v['user_id'];
  final name = v['display_name'];
  final role = v['role'];
  final text = v['text'];
  final sentAt = v['sent_at'];
  final offset = v['offset_ms'];
  if (!_isId(id) || !_isId(userId) || !_isId(name)) return null;
  if (role != 'viewer' && role != 'streamer') return null;
  if (text is! String || sentAt is! String) return null;
  if (offset is! int || offset < 0) return null;
  return ChatMessage(
    id: id as String,
    userId: userId as String,
    displayName: name as String,
    isStreamer: role == 'streamer',
    text: text,
    sentAt: sentAt,
    offsetMs: offset,
  );
}

List<ChatMessage>? _messages(Object? v) {
  if (v is! List) return null;
  final out = <ChatMessage>[];
  for (final item in v) {
    final m = parseChatMessage(item);
    if (m == null) return null;
    out.add(m);
  }
  return out;
}

/// Parses one server text frame; null for anything that is not a valid frame of the contract.
ServerFrame? parseServerFrame(Object? data) {
  Object? decoded = data;
  if (data is String) {
    try {
      decoded = jsonDecode(data);
    } on FormatException {
      return null;
    }
  }
  if (decoded is! Map) return null;
  final o = decoded.cast<String, Object?>();
  switch (o['type']) {
    case 'hello':
      final room = _room(o['room']);
      final perm = _permission(o);
      final history = _messages(o['history']);
      if (room == null || perm == null || history == null) return null;
      return HelloFrame(room: room, canPost: perm.$1, reason: perm.$2, history: history);
    case 'message':
      final m = parseChatMessage(o);
      return m == null ? null : MessageFrame(m);
    case 'deleted':
      final id = o['id'];
      return _isId(id) ? DeletedFrame(id! as String) : null;
    case 'user_messages_deleted':
      final id = o['user_id'];
      return _isId(id) ? UserMessagesDeletedFrame(id! as String) : null;
    case 'room':
      final room = _room(o['state']);
      return room == null ? null : RoomFrame(room);
    case 'permissions':
      final perm = _permission(o);
      return perm == null ? null : PermissionsFrame(canPost: perm.$1, reason: perm.$2);
    case 'error':
      final code = ChatErrorCode.parse(o['code']);
      if (code == null) return null;
      final retry = o['retry_after_ms'];
      return ErrorFrame(code, retry is num && retry.isFinite && retry >= 0 ? retry.toInt() : null);
    default:
      return null;
  }
}

/// Parses a chat replay response; null if it does not match `ChatReplayResponse`.
ChatReplayPage? parseChatReplayResponse(Object? v) {
  if (v is! Map) return null;
  final messages = _messages(v['messages']);
  if (messages == null || !v.containsKey('next_from_ms')) return null;
  final next = v['next_from_ms'];
  if (next != null && !(next is int && next >= 0)) return null;
  return ChatReplayPage(messages: messages, nextFromMs: next as int?);
}

/// Socket URL from the `ws_url` path of a chat token: relative to the API origin, `http` → `ws`, `https` → `wss`.
/// The token is never part of the URL.
Uri chatSocketUri(String wsUrl, String apiBaseUrl) {
  final resolved = Uri.parse(apiBaseUrl).resolve(wsUrl);
  return resolved.replace(scheme: resolved.scheme == 'https' ? 'wss' : 'ws');
}
