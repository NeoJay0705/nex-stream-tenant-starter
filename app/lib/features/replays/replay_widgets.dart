import 'package:api_client/api_client.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/channels/channels_repository.dart';
import '../../theme/tokens.g.dart';
import '../../ui/cover.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';

/// Route of a replay page.
String replayPath(String handle, String id) => '/@$handle/replays/$id';

/// Replay title snapshot; null or blank → the localized default title (like channel cards).
String replayTitle(BuildContext context, Replay r) =>
    channelTitle(context.l10n, title: r.title, displayName: r.displayName);

/// Date of a replay, localized (`Dec 4, 2026`).
String replayDate(BuildContext context, DateTime startedAt) =>
    DateFormat.yMMMd(Localizations.localeOf(context).toString()).format(startedAt.toLocal());

/// Date and time of a replay, localized (creator lists).
String replayDateTime(BuildContext context, DateTime startedAt) =>
    DateFormat.yMMMd(Localizations.localeOf(context).toString()).add_jm().format(startedAt.toLocal());

/// processing / ready / failed pill (same tones as the web).
class ReplayStateBadge extends StatelessWidget {
  const ReplayStateBadge({required this.state, this.label, super.key});

  final ReplayState state;

  /// Overrides the state name (dashboard rows say "Watch replay" for ready).
  final String? label;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final (text, color) = switch (state) {
      ReplayState.processing => (l.replayStateProcessing, NxColors.warning),
      ReplayState.ready => (l.replayStateReady, NxColors.success),
      ReplayState.failed => (l.replayStateFailed, NxColors.danger),
    };
    return Container(
      key: ValueKey('replay-state-${state.name}'),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(NxRadius.pill),
        border: Border.all(color: color.withValues(alpha: 0.5)),
      ),
      child: Text(label ?? text, style: theme.textTheme.labelSmall!.copyWith(letterSpacing: 0, color: color)),
    );
  }
}

/// R14: the channel's current cover (else the generated one), the title snapshot, date and duration.
class ReplayCard extends StatelessWidget {
  const ReplayCard({required this.replay, required this.coverUrl, super.key});

  final Replay replay;
  final String? coverUrl;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final r = replay;
    final title = replayTitle(context, r);
    final date = replayDate(context, r.startedAt);
    final duration = formatClock(r.durationSecs);
    void open() => context.push(replayPath(r.handle, r.id));
    return Semantics(
      button: true,
      label: '$title, $date, ${l.replayDurationAria(duration)}',
      excludeSemantics: true,
      onTap: open,
      child: Material(
        key: ValueKey('replay-card-${r.id}'),
        color: NxColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NxRadius.lg),
          side: const BorderSide(color: NxColors.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: open,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AspectRatio(
                aspectRatio: 16 / 9,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    ChannelCover(handle: r.handle, displayName: r.displayName, coverUrl: coverUrl),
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
                      right: NxSpace.s3,
                      bottom: NxSpace.s3,
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                        decoration: BoxDecoration(
                          color: Colors.black.withValues(alpha: 0.6),
                          borderRadius: BorderRadius.circular(NxRadius.pill),
                        ),
                        child: Text(
                          duration,
                          key: const ValueKey('replay-duration'),
                          style: const TextStyle(
                            fontFamily: 'monospace',
                            fontSize: NxType.sizeXs,
                            fontWeight: NxType.weightSemibold,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(NxSpace.s3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      key: const ValueKey('replay-title'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleSmall,
                    ),
                    Text(
                      date,
                      key: const ValueKey('replay-date'),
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
    );
  }
}

/// Cards in 1, 2 or 3 columns by width.
class ReplayGrid extends StatelessWidget {
  const ReplayGrid({required this.replays, required this.coverUrl, super.key});

  final List<Replay> replays;
  final String? coverUrl;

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
            for (final r in replays)
              SizedBox(
                width: width,
                child: ReplayCard(replay: r, coverUrl: coverUrl),
              ),
          ],
        );
      },
    );
  }
}

/// "Load more" under a paged replay list: the button, its spinner, and the error of the last attempt.
class LoadMoreButton extends StatelessWidget {
  const LoadMoreButton({required this.pages, required this.onPressed, this.buttonKey, super.key});

  final ReplayPages pages;
  final VoidCallback onPressed;
  final Key? buttonKey;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    if (!pages.hasMore) return const SizedBox.shrink();
    final error = pages.moreError;
    return Padding(
      padding: const EdgeInsets.only(top: NxSpace.s4),
      child: Column(
        children: [
          if (error != null) ...[MessageBanner(localizeError(l, error), kind: BannerKind.error), const Gap(NxSpace.s3)],
          OutlinedButton(
            key: buttonKey,
            onPressed: pages.loadingMore ? null : onPressed,
            child: pages.loadingMore
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : Text(l.commonLoadMore),
          ),
        ],
      ),
    );
  }
}

/// Error with a retry inside a panel (replay lists and the replay page).
class ReplayLoadError extends StatelessWidget {
  const ReplayLoadError({required this.error, required this.onRetry, this.title, super.key});

  final Object error;
  final VoidCallback onRetry;
  final String? title;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return EmptyState(
      icon: Icons.signal_wifi_off_outlined,
      title: title ?? localizeError(l, error),
      body: title == null ? null : localizeError(l, error),
      action: OutlinedButton(onPressed: onRetry, child: Text(l.commonRetry)),
    );
  }
}
