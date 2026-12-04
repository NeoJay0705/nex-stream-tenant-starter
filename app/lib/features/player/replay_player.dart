import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import '../../theme/tokens.g.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import 'stream_player.dart';

/// VOD player of a replay (Q3, E9): play / pause, a scrubbable progress bar and "position / duration".
///
/// Unlike the live player it never recreates its controller: pausing, the app going to the background and a route
/// covering the page keep the position, and playing continues from there. No heartbeats (they are live-only).
class ReplayPlayerView extends ConsumerStatefulWidget {
  const ReplayPlayerView({required this.url, required this.durationSecs, this.onController, super.key});

  /// Absolute HLS URL of the replay.
  final String url;

  /// Duration from the API, shown until the player reports its own.
  final int durationSecs;

  /// Hands out the controller (the chat replay panel of T6 follows its position; tests read it).
  final ValueChanged<VideoPlayerController>? onController;

  @override
  ConsumerState<ReplayPlayerView> createState() => _ReplayPlayerViewState();
}

class _ReplayPlayerViewState extends ConsumerState<ReplayPlayerView> with WidgetsBindingObserver {
  VideoPlayerController? _controller;
  bool _failed = false;
  bool _visible = true;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    unawaited(_start());
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Covered by another route (the channel page opened from here): pause, keep the position.
    final visible = TickerMode.valuesOf(context).enabled;
    if (visible == _visible) return;
    _visible = visible;
    if (!visible) scheduleMicrotask(() => unawaited(_controller?.pause()));
  }

  Future<void> _start() async {
    final controller = ref.read(videoControllerFactoryProvider)(Uri.parse(widget.url), VideoPlayerOptions());
    _controller = controller;
    widget.onController?.call(controller);
    controller.addListener(_onValue);
    setState(() => _failed = false);
    try {
      await controller.initialize();
      if (!mounted || _controller != controller) return;
      await controller.setVolume(1);
      if (_visible) await controller.play();
    } on Object {
      if (mounted && _controller == controller) setState(() => _failed = true);
    }
  }

  void _onValue() {
    final v = _controller?.value;
    if (v == null || !mounted) return;
    if (v.hasError && !_failed) _failed = true;
    setState(() {});
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    // Background: pause and keep the controller. No autoplay on return, like the live player.
    if (state != AppLifecycleState.resumed) unawaited(_controller?.pause());
  }

  Future<void> _retry() async {
    final old = _controller;
    old?.removeListener(_onValue);
    _controller = null;
    await old?.dispose();
    if (mounted) await _start();
  }

  void _togglePlay() {
    final c = _controller;
    if (c == null) return;
    unawaited(c.value.isPlaying ? c.pause() : c.play());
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
    final playing = ready && c.value.isPlaying;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AspectRatio(
          aspectRatio: 16 / 9,
          child: ColoredBox(
            color: Colors.black,
            child: Stack(
              fit: StackFit.expand,
              children: [
                if (ready)
                  GestureDetector(
                    behavior: HitTestBehavior.opaque,
                    onTap: _togglePlay,
                    child: Center(
                      child: AspectRatio(
                        aspectRatio: c.value.aspectRatio == 0 ? 16 / 9 : c.value.aspectRatio,
                        child: ref.watch(videoSurfaceBuilderProvider)(c),
                      ),
                    ),
                  ),
                if (!ready && !_failed) const Center(child: CircularProgressIndicator(strokeWidth: 2)),
                if (ready && c.value.isBuffering && playing)
                  const Center(child: CircularProgressIndicator(strokeWidth: 2)),
                if (ready && !playing && !c.value.isBuffering)
                  const IgnorePointer(
                    child: Center(child: Icon(Icons.play_circle_outline, size: 56, color: Color(0x99FFFFFF))),
                  ),
                if (_failed)
                  Center(
                    child: TextButton.icon(
                      onPressed: _retry,
                      icon: const Icon(Icons.refresh),
                      label: Text(l.commonRetry),
                    ),
                  ),
              ],
            ),
          ),
        ),
        if (ready)
          Container(
            key: const ValueKey('replay-controls'),
            color: NxColors.surface,
            padding: const EdgeInsets.fromLTRB(NxSpace.s2, 0, NxSpace.s3, NxSpace.s2),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                VideoProgressIndicator(
                  c,
                  allowScrubbing: true,
                  padding: const EdgeInsets.symmetric(horizontal: NxSpace.s2, vertical: 12),
                  colors: const VideoProgressColors(
                    playedColor: NxColors.accentTo,
                    bufferedColor: NxColors.borderStrong,
                    backgroundColor: NxColors.surfaceRaised,
                  ),
                ),
                Row(
                  children: [
                    IconButton(
                      key: const ValueKey('replay-play-pause'),
                      tooltip: playing ? l.replayPause : l.channelPlay,
                      icon: Icon(playing ? Icons.pause : Icons.play_arrow),
                      onPressed: _togglePlay,
                    ),
                    Text(
                      '${formatClock(c.value.position.inSeconds)} / '
                      '${formatClock(c.value.duration > Duration.zero ? c.value.duration.inSeconds : widget.durationSecs)}',
                      key: const ValueKey('replay-time'),
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: NxType.sizeSm,
                        color: NxColors.textMuted,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
      ],
    );
  }
}
