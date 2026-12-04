import 'dart:async';

import 'package:api_client/api_client.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/channels/channels_repository.dart';
import '../../theme/tokens.g.dart';
import '../../ui/channel_widgets.dart';
import '../../ui/cover.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';
import '../replays/replay_widgets.dart';

/// Q16: a search needs at least this many characters after trimming; shorter input sends no request.
const int kSearchMin = 2;
const int kSearchMax = 50;

/// How long typing pauses before the search runs (Enter / the keyboard's search key runs it at once).
const Duration kSearchDebounce = Duration(milliseconds: 400);

/// `/search`: channel results (live first, then offline, in the server's order). Not polled.
class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({super.key});

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  final TextEditingController _controller = TextEditingController();
  Timer? _debounce;

  /// The trimmed text the results belong to.
  String _text = '';

  bool get _tooShort => _text.runes.length < kSearchMin;

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  void _apply() {
    _debounce?.cancel();
    final text = _controller.text.trim();
    if (text != _text) setState(() => _text = text);
  }

  void _onChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(kSearchDebounce, _apply);
    setState(() {}); // the clear button
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final tooShort = _tooShort;
    final results = tooShort ? null : ref.watch(searchProvider(_text));
    final data = results?.value;

    Widget body;
    if (tooShort) {
      body = EmptyState(
        key: const ValueKey('search-hint'),
        icon: Icons.search,
        title: l.searchHintTitle,
        body: l.searchHint(kSearchMin.toString()),
      );
    } else if (data == null) {
      body = results!.hasError
          ? KeyedSubtree(
              key: const ValueKey('search-error'),
              child: ReplayLoadError(
                title: l.searchErrorTitle,
                error: results.error!,
                onRetry: () => ref.invalidate(searchProvider(_text)),
              ),
            )
          : Semantics(
              label: l.commonLoading,
              child: const Column(
                key: ValueKey('search-loading'),
                children: [SkeletonBox(height: 72), Gap(NxSpace.s3), SkeletonBox(height: 72)],
              ),
            );
    } else if (data.isEmpty) {
      body = EmptyState(
        key: const ValueKey('search-empty'),
        icon: Icons.search_off,
        title: l.searchEmptyTitle,
        body: l.searchEmptyBody(_text),
      );
    } else {
      body = Column(
        key: const ValueKey('search-results'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final (i, c) in data.indexed) ...[if (i > 0) const Gap(NxSpace.s3), SearchResultTile(channel: c)],
        ],
      );
    }

    return Scaffold(
      appBar: AppBar(
        leading: BackButton(onPressed: () => context.canPop() ? context.pop() : context.go('/')),
        title: Text(l.searchTitle),
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: ListView(
              padding: const EdgeInsets.all(NxSpace.s4),
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              children: [
                TextField(
                  key: const ValueKey('search-field'),
                  controller: _controller,
                  autofocus: true,
                  textInputAction: TextInputAction.search,
                  inputFormatters: [LengthLimitingTextInputFormatter(kSearchMax)],
                  onChanged: _onChanged,
                  onSubmitted: (_) => _apply(),
                  decoration: InputDecoration(
                    labelText: l.searchLabel,
                    hintText: l.searchPlaceholder,
                    prefixIcon: const Icon(Icons.search),
                    suffixIcon: _controller.text.isEmpty
                        ? null
                        : IconButton(
                            key: const ValueKey('search-clear'),
                            icon: const Icon(Icons.close),
                            onPressed: () {
                              _controller.clear();
                              _apply();
                              setState(() {});
                            },
                          ),
                  ),
                ),
                const Gap(NxSpace.s4),
                Row(
                  crossAxisAlignment: CrossAxisAlignment.baseline,
                  textBaseline: TextBaseline.alphabetic,
                  children: [
                    Expanded(
                      child: Semantics(
                        header: true,
                        child: Text(
                          tooShort ? l.searchTitle : l.searchResultsFor(_text),
                          style: theme.textTheme.headlineSmall,
                        ),
                      ),
                    ),
                    if (data != null && data.isNotEmpty)
                      Text(
                        l.searchCount(data.length.toString()),
                        key: const ValueKey('search-count'),
                        style: theme.textTheme.labelMedium!.copyWith(color: NxColors.textMuted),
                      ),
                  ],
                ),
                const Gap(NxSpace.s4),
                body,
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// One result: avatar, title, name and handle, status badge and (while live) the viewer count.
class SearchResultTile extends StatelessWidget {
  const SearchResultTile({required this.channel, super.key});

  final PublicChannel channel;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final c = channel;
    final title = channelTitle(context.l10n, title: c.title, displayName: c.displayName);
    final isLive = c.status == PublicChannelStatus.live || c.status == PublicChannelStatus.reconnecting;
    void open() => context.push('/@${c.handle}');
    return Semantics(
      button: true,
      label: '$title, ${c.displayName}, @${c.handle}',
      excludeSemantics: true,
      onTap: open,
      child: Material(
        key: ValueKey('search-result-${c.handle}'),
        color: NxColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NxRadius.lg),
          side: const BorderSide(color: NxColors.border),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: open,
          child: Padding(
            padding: const EdgeInsets.all(NxSpace.s3),
            child: Row(
              children: [
                ChannelAvatar(handle: c.handle, displayName: c.displayName, size: 48),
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
                const SizedBox(width: NxSpace.s3),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    LiveBadge(status: badgeOf(c.status)),
                    if (isLive) ...[
                      const SizedBox(height: 6),
                      ViewerCount(count: c.viewerCount, color: NxColors.textMuted),
                    ],
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
