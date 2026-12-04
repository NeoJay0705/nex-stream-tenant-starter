import 'dart:math' as math;

import 'chat_protocol.dart';

/// Messages kept in memory per room; older ones scroll out of the list for good.
const int kChatMaxMessages = 300;

/// What to do when the socket closes (section 2 of `api/chat-protocol.md`).
enum CloseAction { renew, backoff, stop }

/// Consecutive `4001` renewals without a `hello` before the client backs off instead of looping.
const int kChatMaxRenewals = 3;

CloseAction closeAction(int? code, [int renewalsInRow = 0]) {
  if (code == ChatClose.forbidden) return CloseAction.stop;
  if (code == ChatClose.tokenExpired) {
    return renewalsInRow < kChatMaxRenewals ? CloseAction.renew : CloseAction.backoff;
  }
  // 4002, 1011, 1012 (mock restart), 1006 / null (abnormal) and anything else: reconnect with backoff.
  return CloseAction.backoff;
}

const int kBackoffBaseMs = 1000;
const int kBackoffMaxMs = 30000;

/// Delay before reconnect attempt [attempt] (0-based): 1 s, 2 s, 4 s … capped at 30 s, with jitter in [½, 1].
int backoffMs(int attempt, [double random = 1]) {
  final exp = math.min(attempt < 0 ? 0 : attempt, 20);
  final base = math.min(kBackoffMaxMs, kBackoffBaseMs * (1 << exp));
  return (base * (0.5 + 0.5 * random.clamp(0.0, 1.0))).round();
}

List<ChatMessage> _cap(List<ChatMessage> list) =>
    list.length > kChatMaxMessages ? list.sublist(list.length - kChatMaxMessages) : list;

/// A new message: appended, unless one with the same id is already there (clients de-duplicate by id).
List<ChatMessage> appendMessage(List<ChatMessage> list, ChatMessage m) =>
    list.any((x) => x.id == m.id) ? list : _cap([...list, m]);

/// Merges the `hello.history` of a (re)connection into the messages already held, by id (same rules as web).
/// - history ids are never duplicated;
/// - older messages not in the history stay (the history holds only the latest 50);
/// - a held message not older than the history's start but absent from it is gone (deleted while disconnected),
///   and an empty history means the room has no current broadcast: nothing is kept.
List<ChatMessage> mergeHistory(List<ChatMessage> held, List<ChatMessage> history) {
  if (history.isEmpty) return const [];
  final ids = {for (final m in history) m.id};
  final first = history.first.offsetMs;
  final older = held.where((m) => !ids.contains(m.id) && m.offsetMs <= first);
  return _cap([...older, ...history]);
}

List<ChatMessage> removeMessage(List<ChatMessage> list, String id) => list.any((m) => m.id == id)
    ? [
        for (final m in list)
          if (m.id != id) m,
      ]
    : list;

List<ChatMessage> removeUserMessages(List<ChatMessage> list, String userId) => list.any((m) => m.userId == userId)
    ? [
        for (final m in list)
          if (m.userId != userId) m,
      ]
    : list;
