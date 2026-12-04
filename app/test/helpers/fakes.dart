import 'package:api_client/api_client.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/core/channels/channels_repository.dart';
import 'package:nexlive/core/cover_picker.dart';
import 'package:nexlive/features/player/stream_player.dart';
import 'package:video_player/video_player.dart';

PublicChannel publicChannel({
  String handle = 'aurora',
  String displayName = 'Aurora',
  String? title,
  String? coverUrl,
  PublicChannelStatus status = PublicChannelStatus.live,
  int viewers = 120,
  String? playbackUrl = '/media/hls/live.m3u8',
}) => PublicChannel(
  handle: handle,
  displayName: displayName,
  title: title,
  coverUrl: coverUrl,
  status: status,
  viewerCount: viewers,
  rewind: false,
  playbackUrl: status == PublicChannelStatus.live || status == PublicChannelStatus.reconnecting ? playbackUrl : null,
);

Replay replayOf({
  String id = 'r1',
  String handle = 'aurora',
  String displayName = 'Aurora',
  String? title = 'Night drive',
  DateTime? startedAt,
  int durationSecs = 1800,
  ReplayState state = ReplayState.ready,
  String? playbackUrl,
  String? chatReplayUrl,
}) => Replay(
  id: id,
  handle: handle,
  displayName: displayName,
  title: title,
  startedAt: startedAt ?? DateTime.utc(2026, 12, 3, 19),
  durationSecs: durationSecs,
  state: state,
  playbackUrl: state == ReplayState.ready ? (playbackUrl ?? '/media/hls/replays/$id.m3u8') : null,
  chatReplayUrl: chatReplayUrl,
);

CreatorChannel creatorChannel({
  CreatorChannelStatus status = CreatorChannelStatus.offline,
  String? title,
  String? coverUrl,
  QualityMode quality = QualityMode.sourceOnly,
  String? serverUrl = 'rtmps://ingest.example.com/live',
  bool urlChanged = false,
  DateTime? startedAt,
  List<Broadcast> recent = const [],
  bool saveReplays = true,
}) => CreatorChannel(
  status: status,
  title: title,
  coverUrl: coverUrl,
  qualityMode: quality,
  saveReplays: saveReplays,
  serverUrl: status == CreatorChannelStatus.preparing ? null : serverUrl,
  serverUrlChanged: urlChanged,
  currentBroadcastStartedAt: startedAt,
  recentBroadcasts: recent,
);

/// In-memory stand-in of [ChannelsRepository] with call records.
class FakeChannelsRepository extends Fake implements ChannelsRepository {
  List<PublicChannel> live = [];
  final Map<String, PublicChannel> byHandle = {};
  CreatorChannel my = creatorChannel();
  Object? liveError;
  Object? channelError;
  Object? myError;
  String key = 'nxsk_fake_key_0001';
  String nextKey = 'nxsk_fake_key_0002';
  Object? endError;

  int liveCalls = 0;
  int myCalls = 0;
  final List<(String, String)> heartbeats = [];
  final List<({String filename, String mimeType, int length})> uploads = [];
  final List<({String? title, QualityMode? quality})> updates = [];
  int endCalls = 0;
  int resetCalls = 0;
  int keyCalls = 0;

  // Search.
  List<PublicChannel> searchResults = [];
  Object? searchError;
  final List<String> searches = [];

  // Replays: the public list per handle (ready only), by id, and the creator's own list (all states).
  final Map<String, List<Replay>> replaysByHandle = {};
  List<Replay> myReplayList = [];
  int replayPageSize = 20;
  Object? replaysError;
  Object? deleteError;
  final List<String?> replayCursors = [];
  final List<String> deletedReplays = [];
  final List<bool> saveReplaysUpdates = [];
  int myReplayCalls = 0;

  // K1: `GET /features`.
  bool replaysAndChatOn = true;
  Object? featuresError;
  int featuresCalls = 0;

  /// Holds the `/features` answer until it completes (the loading state).
  Future<void>? featuresWait;
  int replayCalls = 0;

  @override
  Future<bool> replaysAndChat() async {
    featuresCalls++;
    await featuresWait;
    if (featuresError != null) throw featuresError!;
    return replaysAndChatOn;
  }

  (List<Replay>, String?) _page(List<Replay> all, String? cursor) {
    final start = cursor == null ? 0 : int.parse(cursor);
    final end = (start + replayPageSize).clamp(0, all.length);
    return (all.sublist(start, end), end < all.length ? '$end' : null);
  }

  @override
  Future<List<PublicChannel>> search(String q) async {
    searches.add(q);
    if (searchError != null) throw searchError!;
    return List.of(searchResults);
  }

  @override
  Future<ReplayList> channelReplays(String handle, {String? cursor}) async {
    replayCursors.add(cursor);
    if (replaysError != null) throw replaysError!;
    final (items, next) = _page(replaysByHandle[handle] ?? const [], cursor);
    return ReplayList(data: items, nextCursor: next);
  }

  @override
  Future<Replay> replay(String id) async {
    replayCalls++;
    if (replaysError != null) throw replaysError!;
    for (final list in replaysByHandle.values) {
      for (final r in list) {
        if (r.id == id) return r;
      }
    }
    throw const ApiException(status: 404, code: 'not_found');
  }

  @override
  Future<ReplayList> myReplays({String? cursor}) async {
    myReplayCalls++;
    if (replaysError != null) throw replaysError!;
    final (items, next) = _page(myReplayList, cursor);
    return ReplayList(data: items, nextCursor: next);
  }

  @override
  Future<void> deleteMyReplay(String id) async {
    if (deleteError != null) throw deleteError!;
    deletedReplays.add(id);
    myReplayList = [
      for (final r in myReplayList)
        if (r.id != id) r,
    ];
  }

  @override
  Future<List<PublicChannel>> liveChannels() async {
    liveCalls++;
    if (liveError != null) throw liveError!;
    return List.of(live);
  }

  @override
  Future<PublicChannel> channel(String handle) async {
    if (channelError != null) throw channelError!;
    final c = byHandle[handle];
    if (c == null) throw const ApiException(status: 404, code: 'not_found');
    return c;
  }

  @override
  Future<void> heartbeat(String handle, String viewerId) async => heartbeats.add((handle, viewerId));

  @override
  Future<CreatorChannel> myChannel() async {
    myCalls++;
    if (myError != null) throw myError!;
    return my;
  }

  @override
  Future<String> streamKey() async {
    keyCalls++;
    return key;
  }

  @override
  Future<String> resetStreamKey() async {
    resetCalls++;
    key = nextKey;
    return key;
  }

  @override
  Future<CreatorChannel> updateChannel({String? title, QualityMode? qualityMode, bool? saveReplays}) async {
    if (saveReplays != null) {
      saveReplaysUpdates.add(saveReplays);
      my = my.copyWith(saveReplays: saveReplays);
      return my;
    }
    updates.add((title: title, quality: qualityMode));
    my = my.copyWith(
      title: title ?? my.title,
      qualityMode: qualityMode ?? my.qualityMode,
      serverUrl: qualityMode != null && qualityMode != my.qualityMode
          ? (qualityMode == QualityMode.abr ? 'rtmps://ingest-abr.example.com/live' : 'rtmps://ingest.example.com/live')
          : my.serverUrl,
      serverUrlChanged: qualityMode != null && qualityMode != my.qualityMode ? true : my.serverUrlChanged,
    );
    return my;
  }

  @override
  Future<CreatorChannel> uploadCover(Uint8List bytes, {required String filename, required String mimeType}) async {
    uploads.add((filename: filename, mimeType: mimeType, length: bytes.length));
    my = my.copyWith(coverUrl: '/media/covers/c1');
    return my;
  }

  @override
  Future<CreatorChannel> endBroadcast() async {
    endCalls++;
    if (endError != null) throw endError!;
    my = my.copyWith(status: CreatorChannelStatus.offline, currentBroadcastStartedAt: null);
    return my;
  }
}

/// 1×1 transparent PNG.
final Uint8List kPngBytes = Uint8List.fromList(const [
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52, //
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0xf8, 0xff, 0xff, 0x3f,
  0x00, 0x05, 0xfe, 0x02, 0xfe, 0xa7, 0x35, 0x81, 0x84, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
  0x44, 0xae, 0x42, 0x60, 0x82,
]);

/// A picker that returns what the test sets (null: the user cancelled).
class FakeCoverPicker implements CoverPicker {
  PickedImage? next;
  int calls = 0;

  @override
  Future<PickedImage?> pick() async {
    calls++;
    return next;
  }
}

/// A player stand-in: records the spec, reports "playing" like the real player after start.
class FakePlayerHost {
  FakePlayerHost({this.playing = true});

  bool playing;
  final List<StreamPlayerSpec> specs = [];

  Widget build(BuildContext context, StreamPlayerSpec spec) {
    specs.add(spec);
    return _FakePlayer(spec: spec, playing: playing);
  }
}

class _FakePlayer extends StatefulWidget {
  const _FakePlayer({required this.spec, required this.playing});

  final StreamPlayerSpec spec;
  final bool playing;

  @override
  State<_FakePlayer> createState() => _FakePlayerState();
}

class _FakePlayerState extends State<_FakePlayer> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && widget.playing) widget.spec.onPlayingChanged(true);
    });
  }

  @override
  Widget build(BuildContext context) => const ColoredBox(
    color: Color(0xFF000000),
    child: Center(
      child: Icon(Icons.play_circle_outline, key: ValueKey('fake-player'), size: 56, color: Color(0x88FFFFFF)),
    ),
  );
}

/// Records what the app puts on the clipboard.
class ClipboardRecorder {
  final List<String> texts = [];

  void install(TestWidgetsFlutterBinding binding) {
    binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') {
        texts.add((call.arguments as Map<Object?, Object?>)['text']! as String);
      }
      return null;
    });
    addTearDown(() => binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null));
  }
}

/// A `video_player` controller without a platform: records calls, position and duration are set by the test.
class FakeVideoController extends VideoPlayerController {
  FakeVideoController(super.url, {this.length = const Duration(minutes: 30)}) : super.networkUrl();

  final Duration length;
  int plays = 0;
  int pauses = 0;
  final List<Duration> seeks = [];
  bool disposed = false;

  @override
  Future<void> initialize() async {
    value = value.copyWith(isInitialized: true, size: const Size(16, 9), duration: length);
  }

  @override
  Future<void> play() async {
    plays++;
    value = value.copyWith(isPlaying: true);
  }

  @override
  Future<void> pause() async {
    pauses++;
    value = value.copyWith(isPlaying: false);
  }

  @override
  Future<void> seekTo(Duration position) async {
    seeks.add(position);
    value = value.copyWith(position: position);
  }

  @override
  Future<void> setVolume(double volume) async => value = value.copyWith(volume: volume);

  /// The playback position moves (a real player reports it while playing).
  void moveTo(Duration position) => value = value.copyWith(position: position);

  @override
  // ignore: must_call_super
  Future<void> dispose() async => disposed = true; // the base class talks to the (missing) platform
}

/// Hands out [FakeVideoController]s through the controller factory (E9: tests count and inspect them).
class FakeVideoControllers {
  final List<FakeVideoController> made = [];
  Duration length = const Duration(minutes: 30);

  FakeVideoController get last => made.last;

  VideoPlayerController create(Uri url, VideoPlayerOptions options) {
    final c = FakeVideoController(url, length: length);
    made.add(c);
    return c;
  }
}
