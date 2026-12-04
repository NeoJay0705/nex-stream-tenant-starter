import 'dart:async';
import 'dart:typed_data';

import 'package:api_client/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_providers.dart';
import '../api_error.dart';
import '../session/session_controller.dart';
import 'viewer_id.dart';

/// Public channel and creator calls of the generated client (design §3). Every failure is an [ApiException].
class ChannelsRepository {
  ChannelsRepository({required this.channels, required this.creator, required this.replays});

  final ChannelsApi channels;
  final CreatorApi creator;
  final ReplaysApi replays;

  Future<T> _call<T>(Future<T> Function() fn) async {
    try {
      return await fn();
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  /// K1: `replays_and_chat` of `GET /features` (replays, rewind, live chat, chat moderation and chat replay).
  Future<bool> replaysAndChat() async => (await _call(() => channels.getFeatures())).data!.replaysAndChat;

  /// Live and reconnecting channels, most viewers first (the first one is featured, P12).
  Future<List<PublicChannel>> liveChannels() async => (await _call(() => channels.listLiveChannels())).data!.data;

  /// 404 is an [ApiException] with `status == 404` (no such channel, or still preparing).
  Future<PublicChannel> channel(String handle) async => (await _call(() => channels.getChannel(handle: handle))).data!;

  Future<void> heartbeat(String handle, String viewerId) => _call(
    () => channels.sendHeartbeat(
      handle: handle,
      heartbeatRequest: HeartbeatRequest(viewerId: viewerId),
    ),
  );

  Future<CreatorChannel> myChannel() async => (await _call(() => creator.getMyChannel())).data!;

  Future<String> streamKey() async => (await _call(() => creator.getStreamKey())).data!.streamKey;

  Future<String> resetStreamKey() async => (await _call(() => creator.resetStreamKey())).data!.streamKey;

  Future<CreatorChannel> updateChannel({String? title, QualityMode? qualityMode, bool? saveReplays}) async =>
      (await _call(
        () => creator.updateMyChannel(
          updateChannelRequest: UpdateChannelRequest(title: title, qualityMode: qualityMode, saveReplays: saveReplays),
        ),
      )).data!;

  /// Channels matching [q] (2–50 characters after trim; the caller checks), live first (Q16, R11). One page, ≤ 50.
  Future<List<PublicChannel>> search(String q) async => (await _call(() => channels.searchChannels(q: q))).data!.data;

  /// Ready replays of [handle], newest first, 20 per page (E12).
  Future<ReplayList> channelReplays(String handle, {String? cursor}) async =>
      (await _call(() => replays.listChannelReplays(handle: handle, cursor: cursor))).data!;

  /// 404 is an [ApiException] with `status == 404` (no such replay, not ready, or channel unavailable).
  Future<Replay> replay(String id) async => (await _call(() => replays.getReplay(id: id))).data!;

  /// The signed-in streamer's replays in every state, newest first.
  Future<ReplayList> myReplays({String? cursor}) async =>
      (await _call(() => creator.listMyReplays(cursor: cursor))).data!;

  Future<void> deleteMyReplay(String id) => _call(() => creator.deleteMyReplay(id: id));

  /// Multipart upload; [mimeType] is `image/jpeg`, `image/png` or `image/webp`.
  Future<CreatorChannel> uploadCover(Uint8List bytes, {required String filename, required String mimeType}) async =>
      (await _call(
        () => creator.uploadMyChannelCover(
          file: MultipartFile.fromBytes(bytes, filename: filename, contentType: DioMediaType.parse(mimeType)),
        ),
      )).data!;

  Future<CreatorChannel> endBroadcast() async => (await _call(() => creator.endBroadcast())).data!;
}

final channelsRepositoryProvider = Provider<ChannelsRepository>(
  (ref) => ChannelsRepository(
    channels: ref.watch(channelsApiProvider),
    creator: ref.watch(creatorApiProvider),
    replays: ref.watch(replaysApiProvider),
  ),
);

/// Public live list. The screen refreshes it every 5 s while visible (D8).
/// K1: fetched once per app run (kept alive after a success); an error is not kept, so the next access asks again.
final featuresProvider = FutureProvider.autoDispose<bool>((ref) async {
  final value = await ref.watch(channelsRepositoryProvider).replaysAndChat();
  ref.keepAlive();
  return value;
});

/// Gate of replays, chat and their moderation: `true` only when the API says so; while loading and on error it
/// is `false` (the gated items are hidden, and no replay or chat request is made).
extension ReplaysAndChatGate on WidgetRef {
  bool watchReplaysAndChat() => watch(featuresProvider).value == true;
}

final liveChannelsProvider = FutureProvider.autoDispose<List<PublicChannel>>(
  (ref) => ref.watch(channelsRepositoryProvider).liveChannels(),
);

final publicChannelProvider = FutureProvider.autoDispose.family<PublicChannel, String>(
  (ref, handle) => ref.watch(channelsRepositoryProvider).channel(handle),
);

/// Search results of [q] (already trimmed, at least 2 characters). Not polled.
final searchProvider = FutureProvider.autoDispose.family<List<PublicChannel>, String>(
  (ref, q) => ref.watch(channelsRepositoryProvider).search(q),
);

final replayProvider = FutureProvider.autoDispose.family<Replay, String>(
  (ref, id) => ref.watch(channelsRepositoryProvider).replay(id),
);

/// Loaded pages of a replay list (E12: cursor paging, 20 per page).
class ReplayPages {
  const ReplayPages({
    required this.items,
    required this.nextCursor,
    this.pages = 1,
    this.loadingMore = false,
    this.moreError,
  });

  final List<Replay> items;
  final String? nextCursor;

  /// Pages fetched so far (a refresh fetches as many again).
  final int pages;
  final bool loadingMore;

  /// Why the last "load more" failed (the list stays).
  final Object? moreError;

  bool get hasMore => nextCursor != null;

  ReplayPages copyWith({bool? loadingMore, Object? moreError, bool clearError = false}) => ReplayPages(
    items: items,
    nextCursor: nextCursor,
    pages: pages,
    loadingMore: loadingMore ?? this.loadingMore,
    moreError: clearError ? null : (moreError ?? this.moreError),
  );
}

/// A cursor-paged replay list: the first page loads on build, [loadMore] appends the next one, [refresh] re-reads
/// every loaded page (the creator list polls so `processing` turns `ready`) and keeps the old data when it fails.
abstract class PagedReplaysNotifier extends AsyncNotifier<ReplayPages> {
  Future<ReplayList> fetch(String? cursor);

  /// Throws when the build is obsolete (e.g. another account signed in).
  void checkValid() {}

  @override
  Future<ReplayPages> build() async {
    checkValid();
    final first = await fetch(null);
    return ReplayPages(items: first.data, nextCursor: first.nextCursor);
  }

  Future<void> loadMore() async {
    final current = state.value;
    if (current == null || !current.hasMore || current.loadingMore) return;
    state = AsyncData(current.copyWith(loadingMore: true, clearError: true));
    try {
      final next = await fetch(current.nextCursor);
      if (!ref.mounted) return;
      final latest = state.value ?? current;
      final known = {for (final r in latest.items) r.id};
      state = AsyncData(
        ReplayPages(
          items: [...latest.items, ...next.data.where((r) => !known.contains(r.id))],
          nextCursor: next.nextCursor,
          pages: latest.pages + 1,
        ),
      );
    } on Object catch (e) {
      if (!ref.mounted) return;
      state = AsyncData((state.value ?? current).copyWith(loadingMore: false, moreError: e));
    }
  }

  /// Re-reads the loaded pages; a failure keeps what is on screen.
  Future<void> refresh() async {
    final current = state.value;
    if (current == null || current.loadingMore) return;
    try {
      final items = <Replay>[];
      String? cursor;
      var pages = 0;
      do {
        final page = await fetch(cursor);
        items.addAll(page.data);
        cursor = page.nextCursor;
        pages++;
      } while (cursor != null && pages < current.pages);
      if (!ref.mounted) return;
      final seen = <String>{};
      state = AsyncData(
        ReplayPages(
          items: [
            for (final r in items)
              if (seen.add(r.id)) r,
          ],
          nextCursor: cursor,
          pages: pages,
        ),
      );
    } on Object {
      // The next poll tries again.
    }
  }
}

class ChannelReplaysNotifier extends PagedReplaysNotifier {
  ChannelReplaysNotifier(this.handle);

  final String handle;

  @override
  Future<ReplayList> fetch(String? cursor) =>
      ref.read(channelsRepositoryProvider).channelReplays(handle, cursor: cursor);
}

/// Ready replays of a channel (public list), by handle in lower case.
final channelReplaysProvider = AsyncNotifierProvider.autoDispose.family<ChannelReplaysNotifier, ReplayPages, String>(
  ChannelReplaysNotifier.new,
);

class MyReplaysNotifier extends PagedReplaysNotifier {
  MyReplaysNotifier(this.userId);

  final String userId;

  @override
  void checkValid() {
    if (ref.watch(currentUserIdProvider) != userId) throw StateError('session changed');
  }

  @override
  Future<ReplayList> fetch(String? cursor) => ref.read(channelsRepositoryProvider).myReplays(cursor: cursor);

  /// Deletes [id] on the server, then drops it from the list.
  Future<void> delete(String id) async {
    await ref.read(channelsRepositoryProvider).deleteMyReplay(id);
    if (!ref.mounted) return;
    final current = state.value;
    if (current != null) {
      state = AsyncData(
        ReplayPages(
          items: [
            for (final r in current.items)
              if (r.id != id) r,
          ],
          nextCursor: current.nextCursor,
          pages: current.pages,
        ),
      );
    }
    unawaited(refresh());
  }
}

/// Every replay of the signed-in streamer's channel; a family on the user id (see [myChannelProvider]).
final myReplaysProvider = AsyncNotifierProvider.autoDispose.family<MyReplaysNotifier, ReplayPages, String>(
  MyReplaysNotifier.new,
);

/// The channel of the signed-in streamer [userId]. Mutations publish the server's answer with [replace].
/// The provider is a family on the user id: another account never reads (not even while loading) the channel of the
/// previous one.
class MyChannelNotifier extends AsyncNotifier<CreatorChannel> {
  MyChannelNotifier(this.userId);

  final String userId;

  @override
  Future<CreatorChannel> build() async {
    // A session that ended or changed account makes this entry obsolete (no request for a guest).
    if (ref.watch(currentUserIdProvider) != userId) throw StateError('session changed');
    return ref.watch(channelsRepositoryProvider).myChannel();
  }

  void replace(CreatorChannel channel) => state = AsyncData(channel);
}

final myChannelProvider = AsyncNotifierProvider.autoDispose.family<MyChannelNotifier, CreatorChannel, String>(
  MyChannelNotifier.new,
);

extension MyChannelWidgetRef on WidgetRef {
  /// Publishes the server's [channel] of [userId]; ignored when the session is another one by now.
  void publishMyChannel(String? userId, CreatorChannel channel) {
    if (userId == null || read(currentUserIdProvider) != userId) return;
    read(myChannelProvider(userId).notifier).replace(channel);
  }
}

/// Sends one viewer heartbeat for [handle] (D9): `viewer_id` is the install's random UUID.
final sendHeartbeatProvider = Provider<Future<void> Function(String handle)>((ref) {
  return (handle) async {
    final id = await ref.read(viewerIdProvider.future);
    await ref.read(channelsRepositoryProvider).heartbeat(handle, id);
  };
});
