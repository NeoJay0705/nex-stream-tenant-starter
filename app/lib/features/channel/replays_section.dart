import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/channels/channels_repository.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';
import '../replays/replay_widgets.dart';

/// Q3 / R6: ready replays of the channel, newest first, with "load more" paging.
class ReplaysSection extends ConsumerWidget {
  const ReplaysSection({required this.channel, super.key});

  final PublicChannel channel;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final provider = channelReplaysProvider(channel.handle);
    final q = ref.watch(provider);
    final pages = q.value;

    Widget body;
    if (pages == null) {
      body = q.hasError
          ? ReplayLoadError(error: q.error!, onRetry: () => ref.invalidate(provider))
          : Semantics(
              label: l.commonLoading,
              child: const AspectRatio(
                aspectRatio: 16 / 9,
                child: SkeletonBox(radius: NxRadius.lg),
              ),
            );
    } else if (pages.items.isEmpty) {
      body = Panel(
        child: Text(
          l.replaysEmpty,
          key: const ValueKey('replays-empty'),
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
        ),
      );
    } else {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ReplayGrid(replays: pages.items, coverUrl: channel.coverUrl),
          LoadMoreButton(
            pages: pages,
            buttonKey: const ValueKey('replays-load-more'),
            onPressed: () => ref.read(provider.notifier).loadMore(),
          ),
        ],
      );
    }
    return Column(
      key: const ValueKey('replays-section'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Semantics(header: true, child: Text(l.replaysTitle, style: theme.textTheme.headlineMedium)),
        const Gap(NxSpace.s3),
        body,
      ],
    );
  }
}
