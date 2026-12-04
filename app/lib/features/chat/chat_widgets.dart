import 'package:flutter/scheduler.dart';
import 'package:material_ui/material_ui.dart';

import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import 'chat_protocol.dart';

/// One chat message. The text is shown as plain text only: no HTML, no link detection, no gesture recognizer (E11).
class ChatMessageRow extends StatelessWidget {
  const ChatMessageRow({required this.message, this.time, this.onMenu, super.key});

  final ChatMessage message;

  /// Replay position label (chat replay only).
  final String? time;

  /// Opens the owner's menu (trailing button and long press); null for readers and for the owner's own messages.
  final VoidCallback? onMenu;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final base = theme.textTheme.bodyMedium!.copyWith(height: 1.35);
    final row = Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Text.rich(
              key: ValueKey('chat-message-text-${message.id}'),
              TextSpan(
                style: base,
                children: [
                  if (time != null)
                    TextSpan(
                      text: '$time  ',
                      style: const TextStyle(
                        fontFamily: 'monospace',
                        fontSize: NxType.sizeSm,
                        color: NxColors.textFaint,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                  TextSpan(
                    text: message.displayName,
                    style: const TextStyle(fontWeight: FontWeight.w600, color: NxColors.text),
                  ),
                  if (message.isStreamer) ...[
                    const TextSpan(text: ' '),
                    WidgetSpan(
                      alignment: PlaceholderAlignment.middle,
                      child: Container(
                        key: ValueKey('chat-badge-streamer-${message.id}'),
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                        decoration: BoxDecoration(
                          color: NxColors.accentTo.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(NxRadius.pill),
                          border: Border.all(color: NxColors.accentTo.withValues(alpha: 0.5)),
                        ),
                        child: Text(
                          l.chatBadgeStreamer,
                          style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: NxColors.text),
                        ),
                      ),
                    ),
                  ],
                  const TextSpan(
                    text: ': ',
                    style: TextStyle(color: NxColors.textMuted),
                  ),
                  TextSpan(text: message.text), // plain text, exactly as sent
                ],
              ),
            ),
          ),
          if (onMenu != null)
            IconButton(
              key: ValueKey('chat-menu-${message.id}'),
              tooltip: l.chatModMenu(message.displayName),
              visualDensity: VisualDensity.compact,
              constraints: const BoxConstraints(minWidth: 40, minHeight: 40),
              padding: EdgeInsets.zero,
              icon: const Icon(Icons.more_horiz, size: 20, color: NxColors.textMuted),
              onPressed: onMenu,
            ),
        ],
      ),
    );
    if (onMenu == null) return KeyedSubtree(key: ValueKey('chat-message-${message.id}'), child: row);
    return GestureDetector(
      key: ValueKey('chat-message-${message.id}'),
      behavior: HitTestBehavior.opaque,
      onLongPress: onMenu,
      child: row,
    );
  }
}

/// Scrolling list that follows new items while the reader is at the bottom (and stays put when scrolled up).
class ChatListView extends StatefulWidget {
  const ChatListView({
    required this.itemCount,
    required this.itemBuilder,
    required this.followKey,
    this.listKey,
    super.key,
  });

  final int itemCount;
  final IndexedWidgetBuilder itemBuilder;

  /// Changes when the list changes at its end (drives the auto-scroll).
  final Object followKey;
  final Key? listKey;

  @override
  State<ChatListView> createState() => _ChatListViewState();
}

class _ChatListViewState extends State<ChatListView> {
  /// Closer to the bottom than this (logical px) counts as "at the bottom".
  static const double _stick = 32;

  final ScrollController _controller = ScrollController();
  bool _atBottom = true;

  @override
  void initState() {
    super.initState();
    _follow();
  }

  @override
  void didUpdateWidget(ChatListView old) {
    super.didUpdateWidget(old);
    if (old.followKey != widget.followKey) _follow();
  }

  void _follow() {
    if (!_atBottom) return;
    // Item heights are only known once built: jump, then check once more after the next frame.
    for (var i = 0; i < 2; i++) {
      SchedulerBinding.instance.addPostFrameCallback((_) {
        if (!mounted || !_controller.hasClients || !_atBottom) return;
        final max = _controller.position.maxScrollExtent;
        if (_controller.position.pixels != max) _controller.jumpTo(max);
      });
    }
    SchedulerBinding.instance.scheduleFrame();
  }

  bool _onScroll(ScrollNotification n) {
    if (n.depth == 0 && (n is ScrollUpdateNotification || n is ScrollEndNotification)) {
      final m = n.metrics;
      _atBottom = m.maxScrollExtent - m.pixels < _stick;
    }
    return false;
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return NotificationListener<ScrollNotification>(
      onNotification: _onScroll,
      child: ListView.builder(
        key: widget.listKey,
        controller: _controller,
        padding: const EdgeInsets.symmetric(horizontal: NxSpace.s3),
        itemCount: widget.itemCount,
        itemBuilder: widget.itemBuilder,
      ),
    );
  }
}
