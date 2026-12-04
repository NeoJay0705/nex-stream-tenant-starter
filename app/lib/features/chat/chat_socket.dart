import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

/// The part of a WebSocket the chat client uses. Widget tests replace it with a fake (see [chatSocketFactoryProvider]).
abstract class ChatSocket {
  /// Text frames of the server. Not a broadcast stream: listen once.
  Stream<String> get frames;

  /// Completes when the socket is closed, with the close code (null or 1006: abnormal, e.g. the connection failed).
  Future<int?> get closed;

  void send(String text);

  /// Closes the socket (normal closure) and stops delivering frames.
  void close();
}

typedef ChatSocketFactory = ChatSocket Function(Uri url);

/// Opens the sockets of the chat client (`web_socket_channel`). Override it with a fake in tests.
final chatSocketFactoryProvider = Provider<ChatSocketFactory>((ref) => WebSocketChatSocket.connect);

/// [ChatSocket] on `web_socket_channel`.
class WebSocketChatSocket implements ChatSocket {
  WebSocketChatSocket._(this._channel) {
    // ignore: close_sinks
    final controller = StreamController<String>(sync: true);
    _controller = controller;
    _frames = controller.stream;
    _subscription = _channel.stream.listen(
      (data) {
        if (data is String) controller.add(data);
      },
      onError: (Object _) {},
      onDone: () => _finish(_channel.closeCode),
      cancelOnError: false,
    );
    // A connection that fails never opens: `ready` throws and the stream ends without a close code.
    unawaited(
      _channel.ready.then<void>(
        (_) {},
        onError: (Object _) {
          _finish(null);
        },
      ),
    );
  }

  factory WebSocketChatSocket.connect(Uri url) => WebSocketChatSocket._(WebSocketChannel.connect(url));

  final WebSocketChannel _channel;
  late final Stream<String> _frames;
  late final StreamController<String> _controller;
  late final StreamSubscription<Object?> _subscription;
  final Completer<int?> _closed = Completer<int?>();

  void _finish(int? code) {
    if (!_closed.isCompleted) _closed.complete(code);
    if (!_controller.isClosed) unawaited(_controller.close());
  }

  @override
  Stream<String> get frames => _frames;

  @override
  Future<int?> get closed => _closed.future;

  @override
  void send(String text) => _channel.sink.add(text);

  @override
  void close() {
    unawaited(_subscription.cancel());
    unawaited(_channel.sink.close(1000).then<void>((_) {}, onError: (Object _) {}));
    _finish(1000);
  }
}
