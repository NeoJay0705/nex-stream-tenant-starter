import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';
import '../replays/replay_widgets.dart' show replayDateTime;
import 'chat_providers.dart';

/// R7: the users banned from the owner's chat room, with unban and "load more" (Channel settings).
class BannedUsersList extends ConsumerStatefulWidget {
  const BannedUsersList({required this.userId, super.key});

  final String userId;

  @override
  ConsumerState<BannedUsersList> createState() => _BannedUsersListState();
}

class _BannedUsersListState extends ConsumerState<BannedUsersList> {
  String? _busyUser;
  String? _error;

  Future<void> _unban(ChatBan b) async {
    setState(() {
      _busyUser = b.userId;
      _error = null;
    });
    try {
      await ref.read(chatBansProvider(widget.userId).notifier).unban(b.userId);
    } on Object catch (e) {
      if (mounted) setState(() => _error = localizeError(context.l10n, e));
    } finally {
      if (mounted) setState(() => _busyUser = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final provider = chatBansProvider(widget.userId);
    final q = ref.watch(provider);
    final pages = q.value;
    if (pages == null) {
      if (q.hasError) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            MessageBanner(localizeError(l, q.error!), kind: BannerKind.error),
            const Gap(NxSpace.s3),
            OutlinedButton(onPressed: () => ref.invalidate(provider), child: Text(l.commonRetry)),
          ],
        );
      }
      return Semantics(label: l.commonLoading, child: const SkeletonBox(height: 48));
    }
    if (pages.items.isEmpty) {
      return Text(
        l.chBansEmpty,
        key: const ValueKey('bans-empty'),
        style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
      );
    }
    return Column(
      key: const ValueKey('bans-list'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        for (final (i, b) in pages.items.indexed) ...[
          if (i > 0) const Divider(height: 1),
          Padding(
            key: ValueKey('ban-row-${b.userId}'),
            padding: const EdgeInsets.symmetric(vertical: NxSpace.s3),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(b.displayName, style: theme.textTheme.titleSmall),
                      Text(
                        l.chBansBannedAt(replayDateTime(context, b.bannedAt)),
                        style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: NxSpace.s2),
                OutlinedButton(
                  key: ValueKey('ban-unban-${b.userId}'),
                  style: OutlinedButton.styleFrom(minimumSize: const Size(72, 44)),
                  onPressed: _busyUser != null ? null : () => _unban(b),
                  child: _busyUser == b.userId
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : Text(l.chBansUnban, semanticsLabel: l.chBansUnbanAria(b.displayName)),
                ),
              ],
            ),
          ),
        ],
        if (pages.hasMore) ...[
          const Gap(NxSpace.s3),
          if (pages.moreError != null) ...[
            MessageBanner(localizeError(l, pages.moreError!), kind: BannerKind.error),
            const Gap(NxSpace.s3),
          ],
          OutlinedButton(
            key: const ValueKey('bans-load-more'),
            onPressed: pages.loadingMore ? null : () => ref.read(provider.notifier).loadMore(),
            child: pages.loadingMore
                ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                : Text(l.commonLoadMore),
          ),
        ],
      ],
    );
  }
}
