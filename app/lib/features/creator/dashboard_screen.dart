import 'dart:async';

import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/channels/channels_repository.dart';
import '../../core/clock.dart';
import '../../core/session/session_controller.dart';
import '../../theme/tokens.g.dart';
import '../../ui/channel_widgets.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/visible_poller.dart';
import '../../ui/widgets.dart';
import '../replays/replay_widgets.dart';
import 'creator_parts.dart';

/// Creator dashboard: status, Server URL and stream key, end broadcast, recent broadcasts. Polls every 5 s (D8).
class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final handle = ref.watch(sessionControllerProvider).value?.handle;
    return CreatorGuard(
      builder: (userId) => VisiblePoller(
        onPoll: () => ref.invalidate(myChannelProvider(userId)),
        child: CreatorShell(
          page: CreatorPage.dashboard,
          title: l.creatorTitle,
          subtitle: l.creatorSubtitle,
          children: [
            WithChannel(
              builder: (channel) => DashboardBody(channel: channel, handle: handle),
            ),
          ],
        ),
      ),
    );
  }
}

class DashboardBody extends StatelessWidget {
  const DashboardBody({required this.channel, required this.handle, super.key});

  final CreatorChannel channel;
  final String? handle;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final preparing = channel.status == CreatorChannelStatus.preparing;
    final serverUrl = channel.serverUrl;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        StatusBanner(channel: channel),
        if (!preparing && channel.serverUrlChanged && serverUrl != null) ...[
          const Gap(NxSpace.s4),
          ServerUrlChanged(url: serverUrl),
        ],
        if (!preparing && serverUrl != null) ...[
          const Gap(NxSpace.s4),
          Panel(
            padding: const EdgeInsets.all(NxSpace.s4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(l.creatorConnection, style: theme.textTheme.titleLarge),
                const Gap(NxSpace.s1),
                Text(l.creatorConnectionHelp, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
                const Gap(NxSpace.s4),
                ServerUrlRow(url: serverUrl),
                const Gap(NxSpace.s4),
                StreamKeyRow(label: l.creatorStreamKey, resettable: true),
                const Gap(NxSpace.s3),
                Text(l.creatorStreamKeyPrivate, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textFaint)),
              ],
            ),
          ),
        ],
        const Gap(NxSpace.s4),
        if (!preparing && handle != null) ...[
          GradientButton(label: l.creatorPreview, onPressed: () => context.push('/@$handle')),
          const Gap(NxSpace.s3),
        ],
        Row(
          children: [
            Expanded(
              child: OutlinedButton(
                onPressed: () => context.go('/creator/settings'),
                child: Text(l.creatorNavSettings),
              ),
            ),
            const SizedBox(width: NxSpace.s3),
            Expanded(
              child: OutlinedButton(onPressed: () => context.go('/creator/guide'), child: Text(l.creatorNavGuide)),
            ),
          ],
        ),
        const Gap(NxSpace.s4),
        RecentBroadcasts(items: channel.recentBroadcasts, handle: handle),
      ],
    );
  }
}

/// Re-renders every second while [active] and returns the wall clock time (live duration).
mixin _SecondTicker<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  Timer? _tick;

  void syncTicker(bool active) {
    if (active && _tick == null) {
      _tick = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted) setState(() {});
      });
    } else if (!active) {
      _tick?.cancel();
      _tick = null;
    }
  }

  @override
  void dispose() {
    _tick?.cancel();
    super.dispose();
  }
}

class StatusBanner extends ConsumerStatefulWidget {
  const StatusBanner({required this.channel, super.key});

  final CreatorChannel channel;

  @override
  ConsumerState<StatusBanner> createState() => _StatusBannerState();
}

class _StatusBannerState extends ConsumerState<StatusBanner> with _SecondTicker {
  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final channel = widget.channel;
    final status = channel.status;
    final running = status == CreatorChannelStatus.live || status == CreatorChannelStatus.reconnecting;
    final started = channel.currentBroadcastStartedAt;
    syncTicker(running && started != null);
    final duration = running && started != null ? formatDuration(ref.read(clockProvider)().difference(started)) : null;

    final (Widget visual, String title, String body) = switch (status) {
      CreatorChannelStatus.preparing => (
        const SizedBox(
          width: 22,
          height: 22,
          child: CircularProgressIndicator(strokeWidth: 2, color: NxColors.accentTo),
        ),
        l.creatorStatusPreparingTitle,
        l.creatorStatusPreparingBody,
      ),
      CreatorChannelStatus.live => (
        const LiveBadge(status: BadgeStatus.live),
        l.creatorStatusLiveTitle,
        l.creatorStatusLiveBody,
      ),
      CreatorChannelStatus.reconnecting => (
        const LiveBadge(status: BadgeStatus.reconnecting),
        l.creatorStatusReconnectingTitle,
        l.creatorStatusReconnectingBody,
      ),
      CreatorChannelStatus.disabled => (
        const Icon(Icons.lock_outline, color: NxColors.danger),
        l.creatorStatusDisabledTitle,
        l.creatorStatusDisabledBody,
      ),
      CreatorChannelStatus.offline => (
        const Icon(Icons.sensors_off_outlined, color: NxColors.textMuted),
        l.creatorStatusOfflineTitle,
        l.creatorStatusOfflineBody,
      ),
    };
    final disabled = status == CreatorChannelStatus.disabled;
    return Semantics(
      container: true,
      liveRegion: true,
      child: Panel(
        color: disabled ? NxColors.danger.withValues(alpha: 0.06) : null,
        borderColor: disabled ? NxColors.danger.withValues(alpha: 0.4) : null,
        padding: const EdgeInsets.all(NxSpace.s4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  height: 32,
                  child: Align(alignment: Alignment.centerLeft, child: visual),
                ),
                const SizedBox(width: NxSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: theme.textTheme.titleLarge),
                      const Gap(NxSpace.s1),
                      Text(body, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
                      if (duration != null) ...[
                        const Gap(NxSpace.s2),
                        Semantics(
                          label: l.creatorLiveFor(duration),
                          excludeSemantics: true,
                          child: Text(
                            duration,
                            key: const ValueKey('live-duration'),
                            style: const TextStyle(
                              fontFamily: 'monospace',
                              fontSize: NxType.sizeLg,
                              fontWeight: NxType.weightSemibold,
                              fontFeatures: [FontFeature.tabularFigures()],
                              color: NxColors.text,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ],
            ),
            if (running) ...[const Gap(NxSpace.s4), const EndBroadcastButton()],
          ],
        ),
      ),
    );
  }
}

class EndBroadcastButton extends ConsumerWidget {
  const EndBroadcastButton({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return OutlinedButton(
      key: const ValueKey('end-broadcast'),
      style: OutlinedButton.styleFrom(
        foregroundColor: NxColors.danger,
        side: BorderSide(color: NxColors.danger.withValues(alpha: 0.6)),
      ),
      onPressed: () => showDialog<void>(context: context, builder: (_) => const _EndDialog()),
      child: Text(l.creatorEndBroadcast),
    );
  }
}

class _EndDialog extends ConsumerStatefulWidget {
  const _EndDialog();

  @override
  ConsumerState<_EndDialog> createState() => _EndDialogState();
}

class _EndDialogState extends ConsumerState<_EndDialog> {
  bool _busy = false;
  String? _error;

  Future<void> _end() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    final navigator = Navigator.of(context);
    try {
      final userId = ref.read(currentUserIdProvider);
      final channel = await ref.read(channelsRepositoryProvider).endBroadcast();
      if (mounted) ref.publishMyChannel(userId, channel);
      if (mounted) navigator.pop();
    } on ApiException catch (e) {
      if (e.status == 409) {
        // Already ended elsewhere (not_live): just refresh.
        if (mounted) ref.invalidate(myChannelProvider);
        if (mounted) navigator.pop();
        return;
      }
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
    final theme = Theme.of(context);
    return AlertDialog(
      title: Text(l.creatorEndTitle),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.creatorEndBody, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
          const Gap(NxSpace.s3),
          Text(l.creatorEndEncoder, style: theme.textTheme.bodyMedium!.copyWith(fontWeight: NxType.weightSemibold)),
          if (_error != null) ...[const Gap(NxSpace.s3), MessageBanner(_error!, kind: BannerKind.error)],
        ],
      ),
      actions: [
        TextButton(onPressed: _busy ? null : () => Navigator.of(context).pop(), child: Text(l.commonCancel)),
        FilledButton(
          key: const ValueKey('end-broadcast-confirm'),
          style: FilledButton.styleFrom(
            minimumSize: const Size(96, 44),
            backgroundColor: NxColors.danger,
            foregroundColor: Colors.white,
          ),
          onPressed: _busy ? null : _end,
          child: _busy
              ? const SizedBox(
                  width: 18,
                  height: 18,
                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                )
              : Text(l.creatorEndBroadcast),
        ),
      ],
    );
  }
}

/// P7: the quality mode changed, so the encoder needs the new Server URL.
class ServerUrlChanged extends StatelessWidget {
  const ServerUrlChanged({required this.url, super.key});

  final String url;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    return Semantics(
      container: true,
      liveRegion: true,
      child: Container(
        key: const ValueKey('server-url-changed'),
        padding: const EdgeInsets.all(NxSpace.s4),
        decoration: BoxDecoration(
          color: NxColors.warning.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(NxRadius.lg),
          border: Border.all(color: NxColors.warning.withValues(alpha: 0.6), width: 2),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(l.creatorUrlChangedTitle, style: theme.textTheme.titleMedium!.copyWith(color: NxColors.warning)),
            const Gap(NxSpace.s2),
            Text(l.creatorUrlChangedBody, style: theme.textTheme.bodyMedium),
            const Gap(NxSpace.s3),
            ValueBox(
              url,
              valueKey: const ValueKey('server-url-changed-value'),
              borderColor: NxColors.warning.withValues(alpha: 0.4),
            ),
            const Gap(NxSpace.s2),
            Align(
              alignment: Alignment.centerLeft,
              child: CopyButton(buttonKey: const ValueKey('server-url-changed-copy'), getText: () async => url),
            ),
          ],
        ),
      ),
    );
  }
}

/// Q3: where a recent-broadcast row leads. `ready` → the replay page (needs the own [handle]); `processing` /
/// `failed` → creator Replays; no replay → null (no link).
String? broadcastReplayTarget(Broadcast b, String? handle, {bool replays = true}) {
  final replay = b.replay;
  if (replay == null || !replays) return null; // K1: no replay links when replays are unavailable
  if (replay.state == ReplayState.ready) return handle == null ? null : replayPath(handle, replay.id);
  return '/creator/replays';
}

class RecentBroadcasts extends ConsumerWidget {
  const RecentBroadcasts({required this.items, this.handle, super.key});

  final List<Broadcast> items;

  /// The signed-in streamer's handle (replay page links).
  final String? handle;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final replays = ref.watchReplaysAndChat();
    final now = ref.read(clockProvider)();
    final locale = Localizations.localeOf(context).toString();
    final dateFormat = DateFormat.yMMMd(locale).add_jm();
    String label(BroadcastState s) => switch (s) {
      BroadcastState.live => l.creatorBroadcastLive,
      BroadcastState.interrupted => l.creatorBroadcastInterrupted,
      BroadcastState.ended => l.creatorBroadcastEnded,
    };
    return Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(header: true, child: Text(l.creatorRecent, style: theme.textTheme.titleLarge)),
          const Gap(NxSpace.s2),
          if (items.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: NxSpace.s3),
              child: Text(l.creatorRecentEmpty, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
            )
          else
            for (final (i, b) in items.take(10).indexed) ...[
              if (i > 0) const Divider(height: 1),
              _BroadcastRow(
                key: ValueKey('recent-broadcast-$i'),
                broadcast: b,
                date: dateFormat.format(b.startedAt.toLocal()),
                duration: formatDuration((b.endedAt ?? now).difference(b.startedAt)),
                stateLabel: label(b.state),
                replays: replays,
                target: broadcastReplayTarget(b, handle, replays: replays),
              ),
            ],
        ],
      ),
    );
  }
}

class _BroadcastRow extends StatelessWidget {
  const _BroadcastRow({
    required this.broadcast,
    required this.date,
    required this.duration,
    required this.stateLabel,
    required this.replays,
    required this.target,
    super.key,
  });

  final Broadcast broadcast;
  final String date;
  final String duration;
  final String stateLabel;
  final bool replays;
  final String? target;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final b = broadcast;
    final replay = replays ? b.replay : null;
    final to = target;
    final row = Padding(
      padding: const EdgeInsets.symmetric(vertical: NxSpace.s3),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(date, style: theme.textTheme.titleSmall),
                const SizedBox(height: 6),
                Wrap(
                  spacing: NxSpace.s2,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      duration,
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: NxType.sizeSm,
                        color: NxColors.textMuted,
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 2),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(NxRadius.pill),
                        border: Border.all(
                          color: b.state == BroadcastState.ended
                              ? NxColors.borderStrong
                              : NxColors.warning.withValues(alpha: 0.5),
                        ),
                      ),
                      child: Text(
                        stateLabel,
                        style: theme.textTheme.labelSmall!.copyWith(
                          letterSpacing: 0,
                          color: b.state == BroadcastState.ended ? NxColors.textMuted : NxColors.warning,
                        ),
                      ),
                    ),
                    if (replay != null)
                      ReplayStateBadge(
                        state: replay.state,
                        label: replay.state == ReplayState.ready ? l.creatorRecentWatch : null,
                      ),
                  ],
                ),
              ],
            ),
          ),
          if (to != null) const Icon(Icons.chevron_right, size: 20, color: NxColors.textFaint),
        ],
      ),
    );
    if (to == null) return row;
    return InkWell(
      key: const ValueKey('recent-broadcast-link'),
      onTap: () => replay!.state == ReplayState.ready ? context.push(to) : context.go(to),
      child: row,
    );
  }
}
