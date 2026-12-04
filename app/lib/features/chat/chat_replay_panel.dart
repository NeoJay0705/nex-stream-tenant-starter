import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

import '../../core/api_error.dart';
import '../../theme/tokens.g.dart';
import '../../ui/format.dart';
import '../../ui/l10n_x.dart';
import 'chat_replay.dart';
import 'chat_repository.dart';
import 'chat_widgets.dart';

/// Height of the chat replay panel on the replay page.
const double kChatReplayPanelHeight = 380;

/// Q14: the chat of the broadcast in time with the replay player's position. Pages by `from_ms` ahead of the
/// position, shows the messages with `offset_ms <= position`, refetches after a seek out of the loaded window.
class ChatReplayPanel extends ConsumerStatefulWidget {
  const ChatReplayPanel({required this.chatReplayUrl, required this.controller, super.key});

  /// `Replay.chat_replay_url` (a path relative to the API origin).
  final String chatReplayUrl;

  /// The replay player's controller; null until the player has made one (the position is then 0).
  final VideoPlayerController? controller;

  @override
  ConsumerState<ChatReplayPanel> createState() => _ChatReplayPanelState();
}

class _ChatReplayPanelState extends ConsumerState<ChatReplayPanel> {
  late ChatReplayLoader _loader;
  int _positionMs = 0;

  ChatReplayLoader _makeLoader() {
    final repo = ref.read(chatRepositoryProvider);
    final url = widget.chatReplayUrl;
    final loader = ChatReplayLoader((fromMs) => repo.replayPage(url, fromMs, limit: kReplayPageLimit));
    loader.addListener(_onLoader);
    return loader;
  }

  @override
  void initState() {
    super.initState();
    _loader = _makeLoader();
    widget.controller?.addListener(_onPosition);
    _readPosition();
  }

  @override
  void didUpdateWidget(ChatReplayPanel old) {
    super.didUpdateWidget(old);
    if (old.chatReplayUrl != widget.chatReplayUrl) {
      _loader.dispose();
      _loader = _makeLoader();
      _readPosition();
    }
    if (old.controller != widget.controller) {
      old.controller?.removeListener(_onPosition);
      widget.controller?.addListener(_onPosition);
      _readPosition();
    }
  }

  void _onLoader() {
    if (mounted) setState(() {});
  }

  void _onPosition() {
    if (mounted) _readPosition();
  }

  void _readPosition() {
    final ms = widget.controller?.value.position.inMilliseconds ?? 0;
    final changed = ms != _positionMs;
    _positionMs = ms;
    _loader.update(ms);
    if (changed && mounted) setState(() {});
  }

  @override
  void dispose() {
    widget.controller?.removeListener(_onPosition);
    _loader.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final snap = _loader.snapshot;
    final messages = visibleAt(snap.messages, _positionMs);
    return Container(
      key: const ValueKey('chat-replay-panel'),
      height: kChatReplayPanelHeight,
      decoration: BoxDecoration(
        color: NxColors.surface,
        borderRadius: BorderRadius.circular(NxRadius.lg),
        border: Border.all(color: NxColors.border),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: NxSpace.s4, vertical: NxSpace.s3),
            child: Semantics(header: true, child: Text(l.chatReplayTitle, style: theme.textTheme.titleMedium)),
          ),
          const Divider(height: 1),
          Expanded(
            child: snap.error != null
                ? Center(
                    key: const ValueKey('chat-replay-error'),
                    child: Padding(
                      padding: const EdgeInsets.all(NxSpace.s4),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            localizeError(l, snap.error!),
                            textAlign: TextAlign.center,
                            style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                          ),
                          const SizedBox(height: NxSpace.s3),
                          OutlinedButton(onPressed: _loader.retry, child: Text(l.commonRetry)),
                        ],
                      ),
                    ),
                  )
                : messages.isEmpty
                ? (snap.loading
                      ? const SizedBox.shrink()
                      : Center(
                          child: Padding(
                            padding: const EdgeInsets.all(NxSpace.s4),
                            child: Text(
                              l.chatReplayEmpty,
                              key: const ValueKey('chat-replay-empty'),
                              textAlign: TextAlign.center,
                              style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                            ),
                          ),
                        ))
                : Semantics(
                    label: l.chatListLabel,
                    child: ChatListView(
                      listKey: const ValueKey('chat-replay-list'),
                      itemCount: messages.length,
                      followKey: '${messages.length}:${messages.last.id}',
                      itemBuilder: (context, i) {
                        final m = messages[i];
                        return ChatMessageRow(message: m, time: formatClock(m.offsetMs ~/ 1000));
                      },
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}
