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
    this.pauseWhenHidden = false,
  });

  /// Absolute HLS URL.
  final String url;

  /// Muted autoplay preview (home) or playback with sound (channel page).
  final bool muted;

  /// Show play / pause and mute controls.
  final bool controls;

  /// True while video is actually playing (heartbeats follow it, D9).
  final ValueChanged<bool> onPlayingChanged;

  /// Pause while the player is not on screen (another tab or a route covers it) and play again when it is back.
  /// For the autoplaying preview; the channel page player is left to the viewer.
  final bool pauseWhenHidden;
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
  const HlsPlayerView({required this.spec, this.onController, this.controllerFactory, super.key});

  final StreamPlayerSpec spec;

  /// Creates the controller (tests pass a fake: `video_player` has no host implementation).
  final VideoPlayerController Function(Uri url, VideoPlayerOptions options)? controllerFactory;

  /// Hands out each controller the player creates (the on-device tests read the playback position from it).
  final ValueChanged<VideoPlayerController>? onController;

  @override
  State<HlsPlayerView> createState() => _HlsPlayerViewState();
}

class _HlsPlayerViewState extends State<HlsPlayerView> with WidgetsBindingObserver {
  VideoPlayerController? _controller;
  bool _playing = false;
  bool _failed = false;

  /// On screen: in the active tab and not covered by another route (`TickerMode` is off for both).
  bool _visible = true;
  bool _foreground = true;

  bool get _hiddenByRule => widget.spec.pauseWhenHidden && !_visible;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!widget.spec.pauseWhenHidden) return;
    final visible = TickerMode.valuesOf(context).enabled;
    if (visible == _visible) return;
    _visible = visible;
    _syncVisibility();
  }

  /// Pauses the hidden preview and resumes it when it is visible (and the app in the foreground) again.
  /// Runs after the build phase: the controller's listeners call back into the parent's `setState`.
  void _syncVisibility() => scheduleMicrotask(_applyVisibility);

  void _applyVisibility() {
    final c = _controller;
    if (!mounted || c == null || !c.value.isInitialized || _failed) return; // `_start` plays once initialized
    if (_hiddenByRule) {
      unawaited(c.pause());
    } else if (_foreground) {
      unawaited(c.play());
    }
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _start();
  }

  Future<void> _start() async {
    final spec = widget.spec;
    final options = VideoPlayerOptions(mixWithOthers: spec.muted);
    final uri = Uri.parse(spec.url);
    final controller =
        widget.controllerFactory?.call(uri, options) ??
        VideoPlayerController.networkUrl(uri, formatHint: VideoFormat.hls, videoPlayerOptions: options);
    _controller = controller;
    widget.onController?.call(controller);
    controller.addListener(_onValue);
    setState(() => _failed = false);
    try {
      await controller.initialize();
      if (!mounted || _controller != controller) return;
      await controller.setVolume(spec.muted ? 0 : 1);
      if (!_hiddenByRule) await controller.play();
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
    // Backgrounded: stop playing so heartbeats stop (D9). The viewer taps play again; the muted preview resumes itself.
    _foreground = state == AppLifecycleState.resumed;
    if (!_foreground) {
      unawaited(_controller?.pause());
    } else if (widget.spec.pauseWhenHidden) {
      _syncVisibility();
    }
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
