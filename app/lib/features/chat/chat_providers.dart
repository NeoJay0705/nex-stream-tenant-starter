import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/api_error.dart';
import '../../core/config.dart';
import '../../core/session/session_controller.dart';
import 'chat_client.dart';
import 'chat_protocol.dart';
import 'chat_repository.dart';
import 'chat_socket.dart';

/// Who the chat connection speaks for: `guest`, or the user id with the email-verified state; null while the session
/// is still being restored (no token is requested before it is known). When it changes (login, logout, verification)
/// the connection is replaced; the chat server decides what the new token may do (E3, R3).
final chatIdentityProvider = Provider<String?>((ref) {
  final session = ref.watch(sessionControllerProvider);
  final me = session.value;
  if (me == null) return session.isLoading ? null : 'guest';
  return '${me.id}:${me.emailVerified ? 'v' : 'u'}';
});

/// The chat connection of a channel (handle in lower case) for the current identity.
class ChatController extends Notifier<ChatState> {
  ChatController(this.handle);

  final String handle;
  ChatClient? _client;

  @override
  ChatState build() {
    // A new identity needs a new token and socket; an unknown one (session restore) waits.
    if (ref.watch(chatIdentityProvider) == null) return const ChatState();
    final repo = ref.read(chatRepositoryProvider);
    final socketFactory = ref.read(chatSocketFactoryProvider);
    final base = ref.read(apiBaseUrlProvider);
    late final ChatClient client;
    client = ChatClient(
      ChatClientDeps(
        fetchToken: () => repo.token(handle),
        isUnavailable: (e) => e is ApiException && e.status == 404,
        createSocket: socketFactory,
        socketUri: (wsUrl) => chatSocketUri(wsUrl, base),
      ),
      onChange: (s) {
        if (_client == client && ref.mounted) state = s;
      },
    );
    _client = client;
    ref.onDispose(client.stop);
    // Start after the build: the client reports its first status change through `state`.
    Future.microtask(client.start);
    return client.state;
  }

  bool post(String text) => _client?.post(text) ?? false;

  void removeMessage(String id) => _client?.removeMessageLocal(id);

  void dismissNotice() => _client?.dismissNotice();
}

final chatControllerProvider = NotifierProvider.autoDispose.family<ChatController, ChatState, String>(
  ChatController.new,
);

/// Loaded pages of the banned users (E12: cursor paging, 20 per page).
class ChatBanPages {
  const ChatBanPages({
    required this.items,
    required this.nextCursor,
    this.pages = 1,
    this.loadingMore = false,
    this.moreError,
  });

  final List<ChatBan> items;
  final String? nextCursor;
  final int pages;
  final bool loadingMore;
  final Object? moreError;

  bool get hasMore => nextCursor != null;

  ChatBanPages copyWith({bool? loadingMore, Object? moreError, bool clearError = false}) => ChatBanPages(
    items: items,
    nextCursor: nextCursor,
    pages: pages,
    loadingMore: loadingMore ?? this.loadingMore,
    moreError: clearError ? null : (moreError ?? this.moreError),
  );
}

/// The banned users of the signed-in owner [userId] (a family on the user id, like the channel provider).
class ChatBansNotifier extends AsyncNotifier<ChatBanPages> {
  ChatBansNotifier(this.userId);

  final String userId;

  ChatRepository get _repo => ref.read(chatRepositoryProvider);

  @override
  Future<ChatBanPages> build() async {
    if (ref.watch(currentUserIdProvider) != userId) throw StateError('session changed');
    final first = await _repo.bans();
    return ChatBanPages(items: first.data, nextCursor: first.nextCursor);
  }

  Future<void> loadMore() async {
    final current = state.value;
    if (current == null || !current.hasMore || current.loadingMore) return;
    state = AsyncData(current.copyWith(loadingMore: true, clearError: true));
    try {
      final next = await _repo.bans(cursor: current.nextCursor);
      if (!ref.mounted) return;
      final latest = state.value ?? current;
      final known = {for (final b in latest.items) b.userId};
      state = AsyncData(
        ChatBanPages(
          items: [...latest.items, ...next.data.where((b) => !known.contains(b.userId))],
          nextCursor: next.nextCursor,
          pages: latest.pages + 1,
        ),
      );
    } on Object catch (e) {
      if (!ref.mounted) return;
      state = AsyncData((state.value ?? current).copyWith(loadingMore: false, moreError: e));
    }
  }

  /// Re-reads the loaded pages (after a ban or an unban); a failure keeps what is on screen.
  Future<void> refresh() async {
    final current = state.value;
    if (current == null || current.loadingMore) return;
    try {
      final items = <ChatBan>[];
      String? cursor;
      var pages = 0;
      do {
        final page = await _repo.bans(cursor: cursor);
        items.addAll(page.data);
        cursor = page.nextCursor;
        pages++;
      } while (cursor != null && pages < current.pages);
      if (!ref.mounted) return;
      final seen = <String>{};
      state = AsyncData(
        ChatBanPages(
          items: [
            for (final b in items)
              if (seen.add(b.userId)) b,
          ],
          nextCursor: cursor,
          pages: pages,
        ),
      );
    } on Object {
      // The list stays as it is.
    }
  }

  /// Unbans [bannedUserId] on the server, then drops it from the list and re-reads the pages.
  Future<void> unban(String bannedUserId) async {
    await _repo.unban(bannedUserId);
    if (!ref.mounted) return;
    final current = state.value;
    if (current != null) {
      state = AsyncData(
        ChatBanPages(
          items: [
            for (final b in current.items)
              if (b.userId != bannedUserId) b,
          ],
          nextCursor: current.nextCursor,
          pages: current.pages,
        ),
      );
    }
    await refresh();
  }
}

final chatBansProvider = AsyncNotifierProvider.autoDispose.family<ChatBansNotifier, ChatBanPages, String>(
  ChatBansNotifier.new,
);
