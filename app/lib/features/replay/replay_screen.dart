import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import '../../core/api_error.dart';
import '../../core/channels/channels_repository.dart';
import '../../core/config.dart';
import '../../theme/tokens.g.dart';
import '../../ui/cover.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';
import '../chat/chat_replay_panel.dart';
import '../common/info_views.dart';
import '../player/replay_player.dart';
import '../replays/replay_widgets.dart';

/// Replay page `/@handle/replays/:id`: VOD player, title, date, duration, channel link; not found state.
class ReplayScreen extends ConsumerWidget {
  const ReplayScreen({required this.handle, required this.id, super.key});

  /// Handle of the URL in lower case; it must be the replay's channel.
  final String handle;
  final String id;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    // K1: without replays the route is not found; while the flag loads nothing is requested.
    final feature = ref.watch(featuresProvider);
    if (feature.value != true) {
      if (feature.isLoading) {
        return Scaffold(
          appBar: AppBar(title: Text(l.replaysTitle)),
          body: const _ReplayLoading(),
        );
      }
      return NotFoundScreen(title: l.replayNotFoundTitle, body: l.replayNotFoundBody);
    }
    final q = ref.watch(replayProvider(id));
    final error = q.error;
    final replay = q.value;

    // 404: unknown, deleted, not ready or the channel is unavailable. A wrong handle is not that channel's replay.
    if ((error is ApiException && error.status == 404) || (replay != null && replay.handle != handle)) {
      return NotFoundScreen(title: l.replayNotFoundTitle, body: l.replayNotFoundBody);
    }

    Widget body;
    if (replay != null) {
      body = ReplayView(key: ValueKey(replay.id), replay: replay);
    } else if (q.hasError) {
      body = Padding(
        padding: const EdgeInsets.all(NxSpace.s4),
        child: ReplayLoadError(
          title: l.replayErrorTitle,
          error: error!,
          onRetry: () => ref.invalidate(replayProvider(id)),
        ),
      );
    } else {
      body = const _ReplayLoading();
    }
    return Scaffold(
      appBar: AppBar(
        leading: BackButton(onPressed: () => context.canPop() ? context.pop() : context.go('/@$handle')),
        title: Text(l.replaysTitle),
      ),
      body: SafeArea(child: body),
    );
  }
}

class _ReplayLoading extends StatelessWidget {
  const _ReplayLoading();

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: context.l10n.commonLoading,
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
}

class ReplayView extends ConsumerStatefulWidget {
  const ReplayView({required this.replay, super.key});

  final Replay replay;

  @override
  ConsumerState<ReplayView> createState() => _ReplayViewState();
}

class _ReplayViewState extends ConsumerState<ReplayView> {
  /// The player's current controller; the chat replay panel follows its position (Q14).
  VideoPlayerController? _controller;

  void _onController(VideoPlayerController controller) {
    _controller = controller;
    // Called while the player builds (initState, retry): rebuild this page after the frame.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && _controller == controller) setState(() {});
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final r = widget.replay;
    final chatUrl = r.chatReplayUrl;
    final url = r.playbackUrl;
    final duration = formatClock(r.durationSecs);
    return ListView(
      padding: const EdgeInsets.all(NxSpace.s4),
      children: [
        Semantics(
          container: true,
          label: l.replayPlayerLabel,
          child: ClipRRect(
            key: const ValueKey('replay-stage'),
            borderRadius: BorderRadius.circular(NxRadius.lg),
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: Colors.black,
                border: Border.all(color: NxColors.border),
                borderRadius: BorderRadius.circular(NxRadius.lg),
              ),
              child: url != null
                  ? ReplayPlayerView(
                      key: ValueKey(url),
                      url: resolveApiUrl(ref.watch(apiBaseUrlProvider), url),
                      durationSecs: r.durationSecs,
                      onController: _onController,
                    )
                  : AspectRatio(
                      aspectRatio: 16 / 9,
                      child: ChannelCover(handle: r.handle, displayName: r.displayName),
                    ),
            ),
          ),
        ),
        const Gap(NxSpace.s4),
        Semantics(
          header: true,
          child: Text(
            replayTitle(context, r),
            key: const ValueKey('replay-page-title'),
            style: theme.textTheme.headlineSmall,
          ),
        ),
        const SizedBox(height: 2),
        Text.rich(
          TextSpan(
            children: [
              TextSpan(text: replayDate(context, r.startedAt), semanticsLabel: replayDate(context, r.startedAt)),
              const TextSpan(text: ' · '),
              TextSpan(
                text: duration,
                semanticsLabel: l.replayDurationAria(duration),
                style: const TextStyle(fontFamily: 'monospace'),
              ),
            ],
          ),
          key: const ValueKey('replay-page-meta'),
          style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
        ),
        const Gap(NxSpace.s4),
        Align(
          alignment: Alignment.centerLeft,
          child: InkWell(
            key: const ValueKey('replay-channel-link'),
            borderRadius: BorderRadius.circular(NxRadius.pill),
            onTap: () => context.push('/@${r.handle}'),
            child: Container(
              padding: const EdgeInsets.fromLTRB(6, 6, NxSpace.s4, 6),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(NxRadius.pill),
                border: Border.all(color: NxColors.borderStrong),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  ChannelAvatar(handle: r.handle, displayName: r.displayName, size: 40),
                  const SizedBox(width: NxSpace.s3),
                  Flexible(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          r.displayName,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.titleSmall,
                        ),
                        Text(
                          '@${r.handle}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        // Chat replay (Q14): follows the position of the replay player; hidden without a chat replay URL.
        if (chatUrl != null) ...[
          const Gap(NxSpace.s4),
          KeyedSubtree(
            key: const ValueKey('chat-replay-slot'),
            child: ChatReplayPanel(key: ValueKey(chatUrl), chatReplayUrl: chatUrl, controller: _controller),
          ),
        ] else
          const SizedBox(key: ValueKey('chat-replay-slot')),
      ],
    );
  }
}
