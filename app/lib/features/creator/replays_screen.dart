import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/channels/channels_repository.dart';
import '../../theme/tokens.g.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/visible_poller.dart';
import '../../ui/widgets.dart';
import '../common/info_views.dart';
import '../replays/replay_widgets.dart';
import 'creator_parts.dart';

/// `/creator/replays` (R6): every replay of the channel with its state, delete with confirm, "load more".
/// Re-read every 5 s while visible so `processing` turns `ready` (D8).
class CreatorReplaysScreen extends ConsumerWidget {
  const CreatorReplaysScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    // K1: without replays the route is not found; while the flag loads the loading state shows and nothing is requested.
    final feature = ref.watch(featuresProvider);
    if (feature.hasError || feature.value == false) return const NotFoundScreen();
    return CreatorGuard(
      builder: (userId) => feature.value != true
          ? CreatorShell(
              page: CreatorPage.replays,
              title: l.creatorReplaysTitle,
              subtitle: l.creatorReplaysSubtitle,
              children: [
                Semantics(
                  label: l.commonLoading,
                  child: const Column(children: [SkeletonBox(height: 112), Gap(NxSpace.s4), SkeletonBox(height: 112)]),
                ),
              ],
            )
          : VisiblePoller(
              onPoll: () => ref.read(myReplaysProvider(userId).notifier).refresh(),
              child: CreatorShell(
                page: CreatorPage.replays,
                title: l.creatorReplaysTitle,
                subtitle: l.creatorReplaysSubtitle,
                children: [_Body(userId: userId)],
              ),
            ),
    );
  }
}

class _Body extends ConsumerWidget {
  const _Body({required this.userId});

  final String userId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final provider = myReplaysProvider(userId);
    final q = ref.watch(provider);
    final pages = q.value;
    if (pages == null) {
      if (q.hasError) {
        return ReplayLoadError(
          title: l.creatorReplaysErrorTitle,
          error: q.error!,
          onRetry: () => ref.invalidate(provider),
        );
      }
      return Semantics(
        label: l.commonLoading,
        child: const Column(children: [SkeletonBox(height: 80), Gap(NxSpace.s3), SkeletonBox(height: 80)]),
      );
    }
    if (pages.items.isEmpty) {
      return Panel(
        child: Text(
          l.creatorReplaysEmpty,
          key: const ValueKey('my-replays-empty'),
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
        ),
      );
    }
    return Panel(
      key: const ValueKey('my-replays'),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final (i, r) in pages.items.indexed) ...[
            if (i > 0) const Divider(height: 1),
            _ReplayRow(replay: r, onDelete: () => _confirmDelete(context, ref, r)),
          ],
          LoadMoreButton(
            pages: pages,
            buttonKey: const ValueKey('my-replays-load-more'),
            onPressed: () => ref.read(provider.notifier).loadMore(),
          ),
        ],
      ),
    );
  }

  Future<void> _confirmDelete(BuildContext context, WidgetRef ref, Replay r) async {
    final deleted = await showDialog<bool>(
      context: context,
      builder: (_) => _DeleteDialog(onConfirm: () => ref.read(myReplaysProvider(userId).notifier).delete(r.id)),
    );
    if (deleted != true) return;
    // The channel's public list and the replay page are stale now; the dashboard row loses its link.
    ref.invalidate(channelReplaysProvider(r.handle));
    ref.invalidate(replayProvider(r.id));
    ref.invalidate(myChannelProvider);
  }
}

class _ReplayRow extends StatelessWidget {
  const _ReplayRow({required this.replay, required this.onDelete});

  final Replay replay;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final r = replay;
    return Padding(
      key: ValueKey('my-replay-${r.id}'),
      padding: const EdgeInsets.symmetric(vertical: NxSpace.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(replayTitle(context, r), key: const ValueKey('my-replay-title'), style: theme.textTheme.titleSmall),
          const Gap(NxSpace.s1),
          Wrap(
            spacing: NxSpace.s3,
            runSpacing: 4,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Text(
                replayDateTime(context, r.startedAt),
                style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
              ),
              Text(
                formatClock(r.durationSecs),
                key: const ValueKey('my-replay-duration'),
                style: const TextStyle(fontFamily: 'monospace', fontSize: NxType.sizeSm, color: NxColors.textMuted),
              ),
              ReplayStateBadge(state: r.state),
            ],
          ),
          const Gap(NxSpace.s2),
          Wrap(
            spacing: NxSpace.s2,
            runSpacing: NxSpace.s2,
            children: [
              if (r.state == ReplayState.ready)
                OutlinedButton(
                  key: const ValueKey('my-replay-watch'),
                  style: compactButton(),
                  onPressed: () => context.push(replayPath(r.handle, r.id)),
                  child: Text(l.replayWatch),
                ),
              OutlinedButton(
                key: const ValueKey('my-replay-delete'),
                style: compactButton(color: NxColors.danger),
                onPressed: onDelete,
                child: Text(l.creatorReplayDelete),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// Confirm dialog; pops `true` once the server deleted the replay.
class _DeleteDialog extends StatefulWidget {
  const _DeleteDialog({required this.onConfirm});

  final Future<void> Function() onConfirm;

  @override
  State<_DeleteDialog> createState() => _DeleteDialogState();
}

class _DeleteDialogState extends State<_DeleteDialog> {
  bool _busy = false;
  String? _error;

  Future<void> _go() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onConfirm();
      if (mounted) Navigator.of(context).pop(true);
    } on Object catch (e) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = localizeError(context.l10n, e);
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AlertDialog(
      key: const ValueKey('replay-delete-dialog'),
      title: Text(l.creatorReplayDeleteTitle),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.creatorReplayDeleteBody),
          if (_error != null) ...[const Gap(NxSpace.s3), MessageBanner(_error!, kind: BannerKind.error)],
        ],
      ),
      actions: [
        TextButton(onPressed: _busy ? null : () => Navigator.of(context).pop(false), child: Text(l.commonCancel)),
        FilledButton(
          key: const ValueKey('replay-delete-confirm'),
          style: FilledButton.styleFrom(
            minimumSize: const Size(96, 44),
            backgroundColor: NxColors.danger,
            foregroundColor: Colors.white,
          ),
          onPressed: _busy ? null : _go,
          child: _busy
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : Text(l.creatorReplayDeleteConfirm),
        ),
      ],
    );
  }
}
