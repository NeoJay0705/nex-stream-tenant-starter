import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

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
import '../player/stream_player.dart';

/// Home: featured live channel (muted preview) and the live-now grid. Polls every 5 s while visible (D8).
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final live = ref.watch(liveChannelsProvider);
    final channels = live.value; // kept while a refresh or a poll fails (the last data stays on screen)
    final theme = Theme.of(context);

    Widget content;
    if (channels == null) {
      if (live.hasError) {
        content = EmptyState(
          icon: Icons.signal_wifi_off_outlined,
          title: l.homeErrorTitle,
          body: l.homeErrorBody,
          action: OutlinedButton(onPressed: () => ref.invalidate(liveChannelsProvider), child: Text(l.commonRetry)),
        );
      } else {
        content = const _HomeSkeleton();
      }
    } else {
      final featured = channels.isEmpty ? null : channels.first;
      content = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (featured != null) ...[FeaturedCard(channel: featured), const Gap(NxSpace.s6)],
          Row(
            crossAxisAlignment: CrossAxisAlignment.baseline,
            textBaseline: TextBaseline.alphabetic,
            children: [
              Expanded(
                child: Semantics(header: true, child: Text(l.homeLiveNow, style: theme.textTheme.headlineMedium)),
              ),
              if (channels.isNotEmpty)
                Text(
                  l.homeCount(channels.length.toString()),
                  style: theme.textTheme.labelMedium!.copyWith(color: NxColors.textMuted),
                ),
            ],
          ),
          const Gap(NxSpace.s4),
          if (channels.isEmpty)
            EmptyState(icon: Icons.sensors, title: l.homeEmptyTitle, body: l.homeEmptyBody)
          else
            _ChannelGrid(channels: channels),
        ],
      );
    }

    return VisiblePoller(
      onPoll: () => ref.invalidate(liveChannelsProvider),
      child: RefreshIndicator(
        onRefresh: () async {
          try {
            ref.invalidate(liveChannelsProvider);
            await ref.read(liveChannelsProvider.future);
          } on Object {
            // The error state is shown by the screen itself.
          }
        },
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(NxSpace.s4),
          children: [
            Center(
              child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 1100), child: content),
            ),
          ],
        ),
      ),
    );
  }
}

String _title(BuildContext context, PublicChannel c) =>
    channelTitle(context.l10n, title: c.title, displayName: c.displayName);

void _open(BuildContext context, PublicChannel c) => context.push('/@${c.handle}');

class FeaturedCard extends ConsumerStatefulWidget {
  const FeaturedCard({required this.channel, super.key});

  final PublicChannel channel;

  @override
  ConsumerState<FeaturedCard> createState() => _FeaturedCardState();
}

class _FeaturedCardState extends ConsumerState<FeaturedCard> {
  bool _playing = false;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final c = widget.channel;
    final url = c.playbackUrl;
    final title = _title(context, c);
    return Semantics(
      container: true,
      label: l.homeFeatured,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            button: true,
            label: l.homePreviewLabel(c.displayName),
            excludeSemantics: true,
            onTap: () => _open(context, c),
            child: GestureDetector(
              onTap: () => _open(context, c),
              child: AspectRatio(
                aspectRatio: 16 / 9,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(NxRadius.xl),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      ColoredBox(
                        color: Colors.black,
                        child: ChannelCover(
                          handle: c.handle,
                          displayName: c.displayName,
                          coverUrl: c.coverUrl,
                          initialsSize: 72,
                        ),
                      ),
                      if (url != null)
                        IgnorePointer(
                          child: AnimatedOpacity(
                            opacity: _playing ? 1 : 0,
                            duration: const Duration(milliseconds: 600),
                            child: ref.watch(streamPlayerBuilderProvider)(
                              context,
                              StreamPlayerSpec(
                                url: resolveApiUrl(ref.watch(apiBaseUrlProvider), url),
                                muted: true,
                                controls: false,
                                pauseWhenHidden: true,
                                onPlayingChanged: (p) {
                                  if (mounted && p != _playing) setState(() => _playing = p);
                                },
                              ),
                            ),
                          ),
                        ),
                      const IgnorePointer(
                        child: DecoratedBox(
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              begin: Alignment.bottomCenter,
                              end: Alignment(0, 0.2),
                              colors: [Color(0x73000000), Color(0x00000000)],
                            ),
                          ),
                        ),
                      ),
                      Positioned(
                        top: NxSpace.s3,
                        left: NxSpace.s3,
                        child: LiveBadge(
                          status: c.status == PublicChannelStatus.reconnecting
                              ? BadgeStatus.reconnecting
                              : BadgeStatus.live,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          const Gap(NxSpace.s4),
          ShaderMask(
            blendMode: BlendMode.srcIn,
            shaderCallback: (rect) => NxGradients.accent.createShader(rect),
            child: Text(
              l.homeFeatured.toUpperCase(),
              style: theme.textTheme.labelMedium!.copyWith(fontWeight: NxType.weightBold, letterSpacing: 1.2),
            ),
          ),
          const Gap(NxSpace.s2),
          Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: theme.textTheme.headlineMedium),
          const Gap(NxSpace.s3),
          Row(
            children: [
              ChannelAvatar(handle: c.handle, displayName: c.displayName, size: 48),
              const SizedBox(width: NxSpace.s3),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      c.displayName,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleMedium,
                    ),
                    Text(
                      '@${c.handle}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                    ),
                  ],
                ),
              ),
              ViewerCount(count: c.viewerCount, color: NxColors.textMuted),
            ],
          ),
          const Gap(NxSpace.s4),
          GradientButton(label: l.homeWatchNow, onPressed: () => _open(context, c)),
        ],
      ),
    );
  }
}

class _ChannelGrid extends StatelessWidget {
  const _ChannelGrid({required this.channels});

  final List<PublicChannel> channels;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, box) {
        final columns = box.maxWidth >= 900 ? 3 : (box.maxWidth >= 600 ? 2 : 1);
        const gap = NxSpace.s4;
        final width = (box.maxWidth - gap * (columns - 1)) / columns;
        return Wrap(
          spacing: gap,
          runSpacing: gap,
          children: [
            for (final c in channels)
              SizedBox(
                width: width,
                child: ChannelCard(channel: c),
              ),
          ],
        );
      },
    );
  }
}

class ChannelCard extends StatelessWidget {
  const ChannelCard({required this.channel, super.key});

  final PublicChannel channel;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final c = channel;
    final title = _title(context, c);
    return Semantics(
      button: true,
      label: '$title, ${c.displayName}, @${c.handle}',
      excludeSemantics: true,
      onTap: () => _open(context, c),
      child: Material(
        color: NxColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NxRadius.lg),
          side: const BorderSide(color: NxColors.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: () => _open(context, c),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AspectRatio(
                aspectRatio: 16 / 9,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    ChannelCover(handle: c.handle, displayName: c.displayName, coverUrl: c.coverUrl),
                    const DecoratedBox(
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          begin: Alignment.bottomCenter,
                          end: Alignment(0, 0.1),
                          colors: [Color(0x99000000), Color(0x00000000)],
                        ),
                      ),
                    ),
                    Positioned(
                      top: NxSpace.s3,
                      left: NxSpace.s3,
                      child: LiveBadge(
                        status: c.status == PublicChannelStatus.reconnecting
                            ? BadgeStatus.reconnecting
                            : BadgeStatus.live,
                      ),
                    ),
                    Positioned(
                      right: NxSpace.s3,
                      bottom: NxSpace.s3,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.6),
                          borderRadius: BorderRadius.circular(NxRadius.pill),
                        ),
                        child: ViewerCount(count: c.viewerCount, color: Colors.white),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(NxSpace.s3),
                child: Row(
                  children: [
                    ChannelAvatar(handle: c.handle, displayName: c.displayName),
                    const SizedBox(width: NxSpace.s3),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: theme.textTheme.titleSmall),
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
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _HomeSkeleton extends StatelessWidget {
  const _HomeSkeleton();

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Semantics(
      label: l.commonLoading,
      child: const Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          AspectRatio(
            aspectRatio: 16 / 9,
            child: SkeletonBox(radius: NxRadius.xl),
          ),
          Gap(NxSpace.s4),
          SkeletonBox(height: 28, width: 220),
          Gap(NxSpace.s5),
          AspectRatio(
            aspectRatio: 16 / 9,
            child: SkeletonBox(radius: NxRadius.lg),
          ),
        ],
      ),
    );
  }
}
