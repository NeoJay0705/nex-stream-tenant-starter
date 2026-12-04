import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;

import 'chat_protocol.dart';
import 'chat_socket.dart';
import 'chat_state.dart';

/// `connecting`: first connection; `open`: after `hello`; `reconnecting`: after a loss; `unavailable`: no retry.
enum ChatStatus { connecting, open, reconnecting, unavailable }

class ChatNotice {
  const ChatNotice({required this.code, required this.retryAfterMs, required this.seq});

  final ChatErrorCode code;
  final int? retryAfterMs;

  /// Grows with every notice, so an identical one can be told apart (restarts a timer).
  final int seq;
}

class ChatState {
  const ChatState({
    this.status = ChatStatus.connecting,
    this.room,
    this.canPost = false,
    this.reason,
    this.messages = const [],
    this.notice,
  });

  final ChatStatus status;

  /// Null until the first `hello`.
  final RoomState? room;
  final bool canPost;
  final CannotPostReason? reason;
  final List<ChatMessage> messages;
  final ChatNotice? notice;

  ChatState copyWith({
    ChatStatus? status,
    RoomState? room,
    bool? canPost,
    CannotPostReason? reason,
    bool clearReason = false,
    List<ChatMessage>? messages,
    ChatNotice? notice,
    bool clearNotice = false,
  }) => ChatState(
    status: status ?? this.status,
    room: room ?? this.room,
    canPost: canPost ?? this.canPost,
    reason: clearReason ? null : (reason ?? this.reason),
    messages: messages ?? this.messages,
    notice: clearNotice ? null : (notice ?? this.notice),
  );
}

/// A chat token as issued by the starter backend.
class ChatTokenData {
  const ChatTokenData({required this.wsUrl, required this.token});

  final String wsUrl;
  final String token;
}

class ChatClientDeps {
  const ChatClientDeps({
    required this.fetchToken,
    required this.isUnavailable,
    required this.createSocket,
    required this.socketUri,
    this.random,
  });

  final Future<ChatTokenData> Function() fetchToken;

  /// True when a failed token request means the chat is gone for good (404): no retry.
  final bool Function(Object error) isUnavailable;
  final ChatSocketFactory createSocket;

  /// Socket URL from the token's `ws_url` (the API origin with `http` → `ws`).
  final Uri Function(String wsUrl) socketUri;
  final double Function()? random;
}

/// One chat connection of one channel (Flutter-free). Gets a token, opens the socket, sends `auth` first, folds the
/// frames into an immutable [ChatState], renews the token on `4001`, reconnects with backoff on `4002` / `1011` /
/// `1012` / abnormal closes and stops on `4003`. Same behavior as `web/src/chat/client.ts`.
class ChatClient {
  ChatClient(this._deps, {this.onChange});

  final ChatClientDeps _deps;
  final void Function(ChatState state)? onChange;

  ChatState _state = const ChatState();
  ChatState get state => _state;

  ChatSocket? _socket;
  // ignore: cancel_subscriptions
  StreamSubscription<String>? _subscription;
  bool _helloSeen = false;
  bool _everOpen = false;
  bool _running = false;
  int _generation = 0;
  int _attempt = 0;
  int _renewals = 0;
  int _noticeSeq = 0;
  Timer? _timer;

  void start() {
    if (_running) return;
    _running = true;
    unawaited(_connect());
  }

  void stop() {
    _running = false;
    _generation++;
    _timer?.cancel();
    _timer = null;
    _detach(close: true);
  }

  void _detach({required bool close}) {
    final sub = _subscription;
    final socket = _socket;
    _subscription = null;
    _socket = null;
    unawaited(sub?.cancel());
    if (close) socket?.close();
  }

  /// Sends a post; false when the socket is not ready (nothing was sent). The server judges the text.
  bool post(String text) {
    final socket = _socket;
    if (socket == null || !_helloSeen) return false;
    socket.send(jsonEncode({'type': 'post', 'text': text}));
    if (_state.notice != null) _set(_state.copyWith(clearNotice: true));
    return true;
  }

  /// Local removal after the owner's REST delete (the `deleted` frame does the same for everyone).
  void removeMessageLocal(String id) => _set(_state.copyWith(messages: removeMessage(_state.messages, id)));

  void dismissNotice() {
    if (_state.notice != null) _set(_state.copyWith(clearNotice: true));
  }

  void _set(ChatState next) {
    _state = next;
    onChange?.call(next);
  }

  Future<void> _connect() async {
    final gen = ++_generation;
    _helloSeen = false;
    final status = _everOpen ? ChatStatus.reconnecting : ChatStatus.connecting;
    if (_state.status != status) _set(_state.copyWith(status: status));
    final ChatTokenData token;
    try {
      token = await _deps.fetchToken();
    } on Object catch (error) {
      if (gen != _generation) return;
      if (_deps.isUnavailable(error)) {
        _set(_state.copyWith(status: ChatStatus.unavailable, room: RoomState.closed));
      } else {
        _scheduleReconnect();
      }
      return;
    }
    if (gen != _generation) return;
    final ChatSocket socket;
    try {
      socket = _deps.createSocket(_deps.socketUri(token.wsUrl));
    } on Object {
      _scheduleReconnect();
      return;
    }
    _socket = socket;
    _subscription = socket.frames.listen((data) {
      if (gen == _generation) _onFrame(data);
    }, onError: (Object _) {});
    unawaited(
      socket.closed.then<void>((code) {
        if (gen == _generation) _onClose(code);
      }),
    );
    // The first frame is `auth`; the transport buffers it until the connection is open.
    socket.send(jsonEncode({'type': 'auth', 'token': token.token}));
  }

  void _scheduleReconnect() {
    final delay = backoffMs(_attempt++, (_deps.random ?? _defaultRandom)());
    final status = _everOpen ? ChatStatus.reconnecting : ChatStatus.connecting;
    if (_state.status != status) _set(_state.copyWith(status: status));
    _timer?.cancel();
    _timer = Timer(Duration(milliseconds: delay), () {
      if (_running) unawaited(_connect());
    });
  }

  void _onClose(int? code) {
    _detach(close: false);
    _helloSeen = false;
    switch (closeAction(code, _renewals)) {
      case CloseAction.stop:
        _set(_state.copyWith(status: ChatStatus.unavailable, room: RoomState.closed));
      case CloseAction.renew:
        _renewals++;
        unawaited(_connect());
      case CloseAction.backoff:
        _renewals = 0;
        _scheduleReconnect();
    }
  }

  void _onFrame(String data) {
    final frame = parseServerFrame(data);
    if (frame == null) return;
    switch (frame) {
      case HelloFrame():
        _helloSeen = true;
        _everOpen = true;
        _attempt = 0;
        _renewals = 0;
        _set(
          _state.copyWith(
            status: ChatStatus.open,
            room: frame.room,
            canPost: frame.canPost,
            reason: frame.reason,
            clearReason: frame.reason == null,
            messages: mergeHistory(_state.messages, frame.history),
          ),
        );
      case MessageFrame():
        _set(_state.copyWith(messages: appendMessage(_state.messages, frame.message)));
      case DeletedFrame():
        _set(_state.copyWith(messages: removeMessage(_state.messages, frame.id)));
      case UserMessagesDeletedFrame():
        _set(_state.copyWith(messages: removeUserMessages(_state.messages, frame.userId)));
      case RoomFrame():
        _set(_state.copyWith(room: frame.state));
      case PermissionsFrame():
        _set(_state.copyWith(canPost: frame.canPost, reason: frame.reason, clearReason: frame.reason == null));
      case ErrorFrame():
        _set(
          _state.copyWith(
            notice: ChatNotice(code: frame.code, retryAfterMs: frame.retryAfterMs, seq: ++_noticeSeq),
          ),
        );
    }
  }
}

final math.Random _rng = math.Random();

double _defaultRandom() => _rng.nextDouble();
