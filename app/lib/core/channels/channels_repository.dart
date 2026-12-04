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
  ChannelsRepository({required this.channels, required this.creator});

  final ChannelsApi channels;
  final CreatorApi creator;

  Future<T> _call<T>(Future<T> Function() fn) async {
    try {
      return await fn();
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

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

  Future<CreatorChannel> updateChannel({String? title, QualityMode? qualityMode}) async => (await _call(
    () => creator.updateMyChannel(
      updateChannelRequest: UpdateChannelRequest(title: title, qualityMode: qualityMode),
    ),
  )).data!;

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
  (ref) => ChannelsRepository(channels: ref.watch(channelsApiProvider), creator: ref.watch(creatorApiProvider)),
);

/// Public live list. The screen refreshes it every 5 s while visible (D8).
final liveChannelsProvider = FutureProvider.autoDispose<List<PublicChannel>>(
  (ref) => ref.watch(channelsRepositoryProvider).liveChannels(),
);

final publicChannelProvider = FutureProvider.autoDispose.family<PublicChannel, String>(
  (ref, handle) => ref.watch(channelsRepositoryProvider).channel(handle),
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
