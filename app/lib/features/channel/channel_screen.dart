import 'dart:async';
import 'dart:ui' show ImageFilter;

import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/channels/channels_repository.dart';
import '../../core/config.dart';
import '../../theme/tokens.g.dart';
import '../../ui/channel_widgets.dart';
import '../../ui/cover.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/visible_poller.dart';
import '../../ui/widgets.dart';
import '../chat/chat_panel.dart';
import '../common/info_views.dart';
import '../player/stream_player.dart';
import 'replays_section.dart';

/// Heartbeat period while the player is playing (D9).
const Duration kHeartbeatInterval = Duration(seconds: 15);

/// Channel page `/@handle`: player, channel info and the live / reconnecting / offline / unavailable / 404 states.
class ChannelScreen extends ConsumerWidget {
  const ChannelScreen({required this.handle, super.key});

  final String handle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final key = handle.toLowerCase();
    final channel = ref.watch(publicChannelProvider(key));
    final error = channel.error;
    final data = channel.value;

    // 404: no channel with this handle, it is still being prepared, or the account was deleted.
    if (error is ApiException && error.status == 404) {
      return NotFoundScreen(title: l.channelNotFoundTitle, body: l.channelNotFoundBody(key));
    }

    Widget body;
    if (data != null) {
      body = ChannelView(key: ValueKey(data.handle), channel: data);
    } else if (channel.hasError) {
      body = Center(
        child: Padding(
          padding: const EdgeInsets.all(NxSpace.s4),
          child: EmptyState(
            icon: Icons.signal_wifi_off_outlined,
            title: l.channelErrorTitle,
            body: localizeError(l, error!),
            action: OutlinedButton(
              onPressed: () => ref.invalidate(publicChannelProvider(key)),
              child: Text(l.commonRetry),
            ),
          ),
        ),
      );
    } else {
      body = Semantics(
        label: l.commonLoading,
        child: const Padding(
          padding: EdgeInsets.all(NxSpace.s4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AspectRatio(
                aspectRatio: 16 / 9,
                child: SkeletonBox(radius: NxRadius.xl),
              ),
              Gap(NxSpace.s4),
              SkeletonBox(height: 28, width: 240),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        leading: BackButton(onPressed: () => context.canPop() ? context.pop() : context.go('/')),
        title: Text('@$key'),
      ),
      body: SafeArea(
        child: VisiblePoller(onPoll: () => ref.invalidate(publicChannelProvider(key)), child: body),
      ),
    );
  }
}

class ChannelView extends ConsumerStatefulWidget {
  const ChannelView({required this.channel, super.key});

  final PublicChannel channel;

  @override
  ConsumerState<ChannelView> createState() => _ChannelViewState();
}

class _ChannelViewState extends ConsumerState<ChannelView> {
  bool _playing = false;
  Timer? _heartbeat;

  bool _showVideo(PublicChannel c) =>
      (c.status == PublicChannelStatus.live || c.status == PublicChannelStatus.reconnecting) && c.playbackUrl != null;

  /// D9: heartbeats only while the player is playing: one at start, then every 15 s.
  void _syncHeartbeat() {
    final want = _playing && _showVideo(widget.channel);
    if (want && _heartbeat == null) {
      _beat();
      _heartbeat = Timer.periodic(kHeartbeatInterval, (_) => _beat());
    } else if (!want) {
      _heartbeat?.cancel();
      _heartbeat = null;
    }
  }

  void _beat() {
    unawaited(
      ref
          .read(sendHeartbeatProvider)(widget.channel.handle)
          .then<void>(
            (_) {},
            onError: (Object _) {
              // A missed heartbeat only lowers the count for a moment.
            },
          ),
    );
  }

  void _onPlaying(bool playing) {
    if (!mounted || playing == _playing) return;
    _playing = playing;
    _syncHeartbeat();
  }

  @override
  void didUpdateWidget(ChannelView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_showVideo(widget.channel)) _playing = false;
    _syncHeartbeat();
  }

  @override
  void dispose() {
    _heartbeat?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final c = widget.channel;
    final title = channelTitle(l, title: c.title, displayName: c.displayName);

    if (c.status == PublicChannelStatus.disabled) {
      return ListView(
        padding: const EdgeInsets.all(NxSpace.s4),
        children: [
          _Stage(
            status: c.status,
            children: [
              Opacity(
                opacity: 0.4,
                child: ImageFiltered(
                  imageFilter: ImageFilter.blur(sigmaX: 40, sigmaY: 40),
                  child: ChannelCover(handle: c.handle, displayName: c.displayName),
                ),
              ),
              _Notice(icon: Icons.lock_outline, title: l.channelUnavailableTitle, body: l.channelUnavailableBody),
            ],
          ),
          const Gap(NxSpace.s5),
          OutlinedButton(onPressed: () => context.go('/'), child: Text(l.commonBackHome)),
        ],
      );
    }

    final playable = c.status == PublicChannelStatus.live || c.status == PublicChannelStatus.reconnecting;
    final url = c.playbackUrl;
    return ListView(
      padding: const EdgeInsets.all(NxSpace.s4),
      children: [
        _Stage(
          status: c.status,
          children: [
            if (playable && url != null)
              ref.watch(streamPlayerBuilderProvider)(
                context,
                StreamPlayerSpec(
                  url: resolveApiUrl(ref.watch(apiBaseUrlProvider), url),
                  muted: false,
                  controls: true,
                  onPlayingChanged: _onPlaying,
                ),
              )
            else ...[
              // Blurred like the web stage (blur-xl), so the cover's initials never collide with the notice text.
              Opacity(
                opacity: 0.5,
                child: ImageFiltered(
                  imageFilter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
                  child: ChannelCover(handle: c.handle, displayName: c.displayName, coverUrl: c.coverUrl),
                ),
              ),
              _Notice(
                icon: Icons.sensors_off_outlined,
                title: l.channelOfflineTitle(c.displayName),
                body: l.channelOfflineBody,
              ),
            ],
            if (c.status == PublicChannelStatus.reconnecting)
              _Notice(
                warning: true,
                icon: Icons.sync,
                title: l.channelReconnectingTitle,
                body: l.channelReconnectingBody,
              ),
          ],
        ),
        const Gap(NxSpace.s4),
        Row(
          children: [
            ChannelAvatar(handle: c.handle, displayName: c.displayName, size: 56),
            const SizedBox(width: NxSpace.s3),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(header: true, child: Text(title, style: theme.textTheme.headlineSmall)),
                  const SizedBox(height: 2),
                  Text(
                    '${c.displayName} · @${c.handle}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                  ),
                ],
              ),
            ),
          ],
        ),
        const Gap(NxSpace.s3),
        Row(
          children: [
            LiveBadge(status: badgeOf(c.status)),
            const SizedBox(width: NxSpace.s4),
            if (playable) ViewerCount(count: c.viewerCount, color: NxColors.text, size: NxType.sizeBase),
          ],
        ),
        const Gap(NxSpace.s5),
        if (ref.watchReplaysAndChat()) ...[
          ChatPanel(key: ValueKey('chat-${c.handle}'), handle: c.handle.toLowerCase()),
          const Gap(NxSpace.s6),
          ReplaysSection(channel: c),
        ],
      ],
    );
  }
}

class _Stage extends StatelessWidget {
  const _Stage({required this.status, required this.children});

  final PublicChannelStatus status;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return AspectRatio(
      aspectRatio: 16 / 9,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(NxRadius.lg),
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: Colors.black,
            borderRadius: BorderRadius.circular(NxRadius.lg),
            border: Border.all(color: NxColors.border),
          ),
          child: Stack(fit: StackFit.expand, children: children),
        ),
      ),
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice({required this.icon, required this.title, required this.body, this.warning = false});

  final IconData icon;
  final String title;
  final String body;
  final bool warning;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final color = warning ? NxColors.warning : NxColors.textMuted;
    return Semantics(
      container: true,
      liveRegion: true,
      child: ColoredBox(
        color: Colors.black.withValues(alpha: 0.55),
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(NxSpace.s4),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: Colors.white.withValues(alpha: 0.04),
                    border: Border.all(
                      color: warning ? NxColors.warning.withValues(alpha: 0.4) : NxColors.borderStrong,
                    ),
                  ),
                  child: Icon(icon, color: color, size: 22),
                ),
                const SizedBox(height: NxSpace.s2),
                Text(
                  title,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.titleMedium,
                ),
                const SizedBox(height: 4),
                Text(
                  body,
                  textAlign: TextAlign.center,
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
