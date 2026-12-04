import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';

/// What a player widget is asked to do.
class StreamPlayerSpec {
  const StreamPlayerSpec({
    required this.url,
    required this.muted,
    required this.controls,
    required this.onPlayingChanged,
  });

  /// Absolute HLS URL.
  final String url;

  /// Muted autoplay preview (home) or playback with sound (channel page).
  final bool muted;

  /// Show play / pause and mute controls.
  final bool controls;

  /// True while video is actually playing (heartbeats follow it, D9).
  final ValueChanged<bool> onPlayingChanged;
}

typedef StreamPlayerBuilder = Widget Function(BuildContext context, StreamPlayerSpec spec);

/// The player used by the home preview and the channel page. Widget tests and screenshots override it
/// with a placeholder (`video_player` has no host implementation).
final streamPlayerBuilderProvider = Provider<StreamPlayerBuilder>(
  (ref) =>
      (context, spec) => HlsPlayerView(key: ValueKey(spec.url), spec: spec),
);

/// HLS player on `video_player`: autoplay, optional controls, error with retry.
class HlsPlayerView extends StatefulWidget {
  const HlsPlayerView({required this.spec, this.onController, super.key});

  final StreamPlayerSpec spec;

  /// Hands out each controller the player creates (the on-device tests read the playback position from it).
  final ValueChanged<VideoPlayerController>? onController;

  @override
  State<HlsPlayerView> createState() => _HlsPlayerViewState();
}

class _HlsPlayerViewState extends State<HlsPlayerView> with WidgetsBindingObserver {
  VideoPlayerController? _controller;
  bool _playing = false;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _start();
  }

  Future<void> _start() async {
    final spec = widget.spec;
    final controller = VideoPlayerController.networkUrl(
      Uri.parse(spec.url),
      formatHint: VideoFormat.hls,
      videoPlayerOptions: VideoPlayerOptions(mixWithOthers: spec.muted),
    );
    _controller = controller;
    widget.onController?.call(controller);
    controller.addListener(_onValue);
    setState(() => _failed = false);
    try {
      await controller.initialize();
      if (!mounted || _controller != controller) return;
      await controller.setVolume(spec.muted ? 0 : 1);
      await controller.play();
    } on Object {
      if (mounted && _controller == controller) setState(() => _failed = true);
    }
  }

  void _onValue() {
    final v = _controller?.value;
    if (v == null || !mounted) return;
    if (v.hasError && !_failed) {
      setState(() => _failed = true);
    }
    final playing = v.isPlaying && !v.hasError;
    if (playing != _playing) {
      _playing = playing;
      widget.spec.onPlayingChanged(playing);
    }
    setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Backgrounded: stop playing so heartbeats stop (D9). The viewer taps play again.
    if (state != AppLifecycleState.resumed) unawaited(_controller?.pause());
  }

  Future<void> _retry() async {
    final old = _controller;
    old?.removeListener(_onValue);
    _controller = null;
    await old?.dispose();
    if (_playing) {
      _playing = false;
      widget.spec.onPlayingChanged(false);
    }
    if (mounted) await _start();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    final c = _controller;
    c?.removeListener(_onValue);
    unawaited(c?.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final c = _controller;
    final ready = c != null && c.value.isInitialized && !_failed;
    return ColoredBox(
      color: Colors.black,
      child: Stack(
        fit: StackFit.expand,
        children: [
          if (ready)
            widget.spec.controls
                ? Center(
                    child: AspectRatio(
                      aspectRatio: c.value.aspectRatio == 0 ? 16 / 9 : c.value.aspectRatio,
                      child: VideoPlayer(c),
                    ),
                  )
                : FittedBox(
                    fit: BoxFit.cover,
                    clipBehavior: Clip.hardEdge,
                    child: SizedBox(width: c.value.size.width, height: c.value.size.height, child: VideoPlayer(c)),
                  ),
          if (!ready && !_failed) const Center(child: CircularProgressIndicator(strokeWidth: 2)),
          if (_failed)
            Center(
              child: TextButton.icon(onPressed: _retry, icon: const Icon(Icons.refresh), label: Text(l.commonRetry)),
            ),
          if (ready && c.value.isBuffering && _playing) const Center(child: CircularProgressIndicator(strokeWidth: 2)),
          if (ready && widget.spec.controls)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: Container(
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.bottomCenter,
                    end: Alignment.topCenter,
                    colors: [Color(0xB3000000), Color(0x00000000)],
                  ),
                ),
                padding: const EdgeInsets.symmetric(horizontal: NxSpace.s2),
                child: Row(
                  children: [
                    IconButton(
                      tooltip: c.value.isPlaying ? null : l.channelPlay,
                      color: Colors.white,
                      icon: Icon(c.value.isPlaying ? Icons.pause : Icons.play_arrow),
                      onPressed: () => c.value.isPlaying ? c.pause() : c.play(),
                    ),
                    const Spacer(),
                    IconButton(
                      color: Colors.white,
                      icon: Icon(c.value.volume == 0 ? Icons.volume_off : Icons.volume_up),
                      onPressed: () => c.setVolume(c.value.volume == 0 ? 1 : 0),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
