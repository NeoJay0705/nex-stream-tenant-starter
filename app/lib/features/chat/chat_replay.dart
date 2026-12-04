import 'package:flutter/foundation.dart';

import 'chat_protocol.dart';

/// Page size of the chat replay requests (contract: 1 to 200, default 100).
const int kReplayPageLimit = 100;

/// Fetch the next page when the loaded range ends less than this far ahead of the playhead.
const int kReplayAheadMs = 30000;

/// After a seek the window starts this far before the playhead, so the chat has recent context.
const int kReplayLookbackMs = 60000;

/// Messages shown at most (the latest ones at the playhead).
const int kReplayVisibleMax = 200;

/// The loaded part of a chat replay: messages with `offsetMs` in `[windowStart, nextFrom)`, where `nextFrom` is the
/// inclusive start of the next page (null: nothing left, the window reaches the end).
class ReplayBuffer {
  const ReplayBuffer({this.windowStart, this.nextFrom, this.messages = const []});

  /// Null before the first load.
  final int? windowStart;
  final int? nextFrom;
  final List<ChatMessage> messages;
}

sealed class ReplayDecision {
  const ReplayDecision();
}

class ReplayReset extends ReplayDecision {
  const ReplayReset(this.fromMs);

  final int fromMs;

  @override
  bool operator ==(Object other) => other is ReplayReset && other.fromMs == fromMs;

  @override
  int get hashCode => Object.hash('reset', fromMs);

  @override
  String toString() => 'reset($fromMs)';
}

class ReplayMore extends ReplayDecision {
  const ReplayMore(this.fromMs);

  final int fromMs;

  @override
  bool operator ==(Object other) => other is ReplayMore && other.fromMs == fromMs;

  @override
  int get hashCode => Object.hash('more', fromMs);

  @override
  String toString() => 'more($fromMs)';
}

class ReplayNone extends ReplayDecision {
  const ReplayNone();

  @override
  bool operator ==(Object other) => other is ReplayNone;

  @override
  int get hashCode => 0;

  @override
  String toString() => 'none';
}

/// What to fetch for a playhead position (same rules as `decideFetch` of the web). A first load, a seek before the
/// window and a seek more than [kReplayLookbackMs] past its end start a new window just before the playhead;
/// otherwise the next page is fetched while the loaded range ends less than [kReplayAheadMs] ahead (this also catches
/// up page by page after a short forward seek). A seek inside the window needs no request.
ReplayDecision decideFetch(ReplayBuffer buf, int positionMs) {
  final pos = positionMs < 0 ? 0 : positionMs;
  final fresh = ReplayReset(pos - kReplayLookbackMs < 0 ? 0 : pos - kReplayLookbackMs);
  final start = buf.windowStart;
  if (start == null || pos < start) return fresh;
  final next = buf.nextFrom;
  if (next == null) return const ReplayNone();
  if (pos - next > kReplayLookbackMs) return fresh;
  if (next - pos < kReplayAheadMs) return ReplayMore(next);
  return const ReplayNone();
}

/// Adds a page: de-duplicated by id, ordered by `offsetMs` (stable, so page order breaks ties).
ReplayBuffer addPage(ReplayBuffer buf, ChatReplayPage page) {
  final ids = {for (final m in buf.messages) m.id};
  final fresh = page.messages.where((m) => ids.add(m.id));
  final all = [...buf.messages, ...fresh];
  // Dart's List.sort is not stable: sort by (offset, original index).
  final indexed = [for (var i = 0; i < all.length; i++) (i, all[i])]
    ..sort((a, b) {
      final c = a.$2.offsetMs.compareTo(b.$2.offsetMs);
      return c != 0 ? c : a.$1.compareTo(b.$1);
    });
  return ReplayBuffer(
    windowStart: buf.windowStart,
    nextFrom: page.nextFromMs,
    messages: [for (final e in indexed) e.$2],
  );
}

/// Messages already posted at the playhead (`offsetMs <= position`), the latest [max] of them.
List<ChatMessage> visibleAt(List<ChatMessage> messages, int positionMs, {int max = kReplayVisibleMax}) {
  var end = 0;
  while (end < messages.length && messages[end].offsetMs <= positionMs) {
    end++;
  }
  return messages.sublist(end - max < 0 ? 0 : end - max, end);
}

/// What a [ChatReplayLoader] has loaded.
class ReplaySnapshot {
  const ReplaySnapshot({this.messages = const [], this.loading = true, this.error});

  final List<ChatMessage> messages;
  final bool loading;
  final Object? error;
}

/// Follows a playhead: [update] is called as the video plays or seeks; the loader fetches pages ahead of it (and
/// starts a new window after a seek out of the loaded range). Stale responses (from before a seek) are dropped.
class ChatReplayLoader extends ChangeNotifier {
  ChatReplayLoader(this._fetchPage);

  final Future<ChatReplayPage> Function(int fromMs) _fetchPage;

  ReplayBuffer _buf = const ReplayBuffer();
  ReplaySnapshot _snapshot = const ReplaySnapshot();
  int _generation = 0;
  bool _inflight = false;
  bool _failed = false;
  bool _disposed = false;
  int _position = 0;

  ReplaySnapshot get snapshot => _snapshot;

  /// Forgets the error and loads again from the current position.
  void retry() {
    _failed = false;
    _snapshot = ReplaySnapshot(messages: _snapshot.messages);
    notifyListeners();
    update(_position);
  }

  void update(int positionMs) {
    _position = positionMs;
    if (_failed || _disposed) return;
    final decision = decideFetch(_buf, positionMs);
    switch (decision) {
      case ReplayNone():
        return;
      case ReplayMore(:final fromMs):
        if (_inflight) return;
        _load(fromMs);
      case ReplayReset(:final fromMs):
        _generation++;
        _buf = ReplayBuffer(windowStart: fromMs, nextFrom: fromMs);
        _snapshot = const ReplaySnapshot();
        notifyListeners();
        _load(fromMs);
    }
  }

  void _load(int fromMs) {
    final gen = _generation;
    _inflight = true;
    _fetchPage(fromMs).then<void>(
      (page) {
        if (gen != _generation || _disposed) return;
        _inflight = false;
        _buf = addPage(_buf, page);
        _snapshot = ReplaySnapshot(messages: _buf.messages, loading: false);
        notifyListeners();
        update(_position); // keep filling until the range is far enough ahead
      },
      onError: (Object error) {
        if (gen != _generation || _disposed) return;
        _inflight = false;
        _failed = true;
        _snapshot = ReplaySnapshot(messages: _snapshot.messages, loading: false, error: error);
        notifyListeners();
      },
    );
  }

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }
}
