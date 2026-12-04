import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/session/session_controller.dart';
import '../../l10n/app_localizations.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';
import 'chat_client.dart';
import 'chat_protocol.dart';
import 'chat_providers.dart';
import 'chat_repository.dart';
import 'chat_widgets.dart';

/// Height of the chat panel on the channel page (the page itself scrolls around it).
const double kChatPanelHeight = 460;

/// Live chat of a channel (Q9–Q13): message list, composer, owner moderation. [handle] is in lower case.
class ChatPanel extends ConsumerStatefulWidget {
  const ChatPanel({required this.handle, super.key});

  final String handle;

  @override
  ConsumerState<ChatPanel> createState() => _ChatPanelState();
}

class _ChatPanelState extends ConsumerState<ChatPanel> {
  ({BannerKind kind, String text})? _modNotice;

  ChatController get _controller => ref.read(chatControllerProvider(widget.handle).notifier);

  Future<void> _openMenu(ChatMessage m) async {
    final action = await showModalBottomSheet<_ModAction>(
      context: context,
      backgroundColor: NxColors.surfaceRaised,
      builder: (_) => _ModSheet(message: m, canBan: m.userId != ref.read(sessionControllerProvider).value?.id),
    );
    if (!mounted || action == null) return;
    switch (action) {
      case _ModAction.delete:
        await _delete(m);
      case _ModAction.ban:
        await _ban(m);
    }
  }

  Future<void> _delete(ChatMessage m) async {
    try {
      await ref.read(chatRepositoryProvider).deleteMessage(m.id);
      if (!mounted) return;
      _controller.removeMessage(m.id);
      setState(() => _modNotice = null);
    } on Object catch (e) {
      if (mounted) setState(() => _modNotice = (kind: BannerKind.error, text: localizeError(context.l10n, e)));
    }
  }

  Future<void> _ban(ChatMessage m) async {
    final done = await showDialog<bool>(
      context: context,
      builder: (_) => _BanDialog(message: m),
    );
    if (done != true || !mounted) return;
    final me = ref.read(sessionControllerProvider).value;
    if (me != null) ref.invalidate(chatBansProvider(me.id));
    setState(() => _modNotice = (kind: BannerKind.success, text: context.l10n.chatBanned(m.displayName)));
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final handle = widget.handle;
    final state = ref.watch(chatControllerProvider(handle));
    final identity = ref.watch(chatIdentityProvider);
    final me = ref.watch(sessionControllerProvider).value;
    final isOwner = me?.handle != null && me!.handle!.toLowerCase() == handle;
    final connecting = state.status == ChatStatus.connecting || state.status == ChatStatus.reconnecting;
    final messages = state.messages;

    return Container(
      key: const ValueKey('chat-panel'),
      height: kChatPanelHeight,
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
            child: Row(
              children: [
                Expanded(
                  child: Semantics(header: true, child: Text(l.chatTitle, style: theme.textTheme.titleMedium)),
                ),
                if (connecting)
                  Semantics(
                    liveRegion: true,
                    child: Text(
                      state.status == ChatStatus.reconnecting ? l.chatReconnecting : l.chatConnecting,
                      key: const ValueKey('chat-connection'),
                      style: theme.textTheme.bodySmall!.copyWith(color: NxColors.textMuted),
                    ),
                  ),
              ],
            ),
          ),
          const Divider(height: 1),
          if (_modNotice != null)
            Padding(
              key: const ValueKey('chat-mod-notice'),
              padding: const EdgeInsets.fromLTRB(NxSpace.s3, NxSpace.s3, NxSpace.s3, 0),
              child: MessageBanner(_modNotice!.text, kind: _modNotice!.kind),
            ),
          Expanded(
            child: messages.isEmpty
                ? (state.status == ChatStatus.open
                      ? Center(
                          child: Text(
                            l.chatEmpty,
                            key: const ValueKey('chat-empty'),
                            textAlign: TextAlign.center,
                            style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                          ),
                        )
                      : const SizedBox.shrink())
                : Semantics(
                    label: l.chatListLabel,
                    child: ChatListView(
                      listKey: const ValueKey('chat-list'),
                      itemCount: messages.length,
                      followKey: '${messages.length}:${messages.last.id}',
                      itemBuilder: (context, i) {
                        final m = messages[i];
                        final moderate = isOwner;
                        return ChatMessageRow(message: m, onMenu: moderate ? () => _openMenu(m) : null);
                      },
                    ),
                  ),
          ),
          const Divider(height: 1),
          _ChatFooter(key: ValueKey(identity ?? 'unknown'), handle: handle),
        ],
      ),
    );
  }
}

enum _ModAction { delete, ban }

class _ModSheet extends StatelessWidget {
  const _ModSheet({required this.message, required this.canBan});

  final ChatMessage message;

  /// Banning yourself is invalid, so the owner's own messages offer delete only.
  final bool canBan;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(NxSpace.s4, NxSpace.s3, NxSpace.s4, NxSpace.s1),
            child: Align(
              alignment: Alignment.centerLeft,
              child: Text(
                message.displayName,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.titleSmall,
              ),
            ),
          ),
          ListTile(
            key: const ValueKey('chat-delete'),
            leading: const Icon(Icons.delete_outline),
            title: Text(l.chatModDelete),
            onTap: () => Navigator.of(context).pop(_ModAction.delete),
          ),
          if (canBan)
            ListTile(
              key: const ValueKey('chat-ban'),
              leading: const Icon(Icons.block, color: NxColors.danger),
              title: Text(l.chatModBan, style: const TextStyle(color: NxColors.danger)),
              onTap: () => Navigator.of(context).pop(_ModAction.ban),
            ),
        ],
      ),
    );
  }
}

/// Ban confirmation; pops `true` once the server banned the user.
class _BanDialog extends ConsumerStatefulWidget {
  const _BanDialog({required this.message});

  final ChatMessage message;

  @override
  ConsumerState<_BanDialog> createState() => _BanDialogState();
}

class _BanDialogState extends ConsumerState<_BanDialog> {
  bool _busy = false;
  String? _error;

  Future<void> _go() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(chatRepositoryProvider).ban(widget.message.userId);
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
      key: const ValueKey('chat-ban-dialog'),
      title: Text(l.chatBanTitle(widget.message.displayName)),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.chatBanBody),
          if (_error != null) ...[const Gap(NxSpace.s3), MessageBanner(_error!, kind: BannerKind.error)],
        ],
      ),
      actions: [
        TextButton(onPressed: _busy ? null : () => Navigator.of(context).pop(false), child: Text(l.commonCancel)),
        FilledButton(
          key: const ValueKey('chat-ban-confirm'),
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
              : Text(l.chatBanConfirm),
        ),
      ],
    );
  }
}

const Duration _kNoticeDuration = Duration(seconds: 6);

String _noticeText(AppLocalizations l, ChatNotice n) => switch (n.code) {
  ChatErrorCode.rateLimited => l.chatErrRateLimited,
  ChatErrorCode.tooLong => l.chatErrTooLong(kChatMaxCodePoints),
  ChatErrorCode.empty => l.chatErrEmpty,
  ChatErrorCode.roomClosed => l.chatErrRoomClosed,
  ChatErrorCode.notAllowed => l.chatErrNotAllowed,
};

/// Notices, the state notes (login, verify, operator, banned, closed) and the composer.
class _ChatFooter extends ConsumerStatefulWidget {
  const _ChatFooter({required this.handle, super.key});

  final String handle;

  @override
  ConsumerState<_ChatFooter> createState() => _ChatFooterState();
}

class _ChatFooterState extends ConsumerState<_ChatFooter> {
  final TextEditingController _text = TextEditingController();
  String _lastPost = '';
  Timer? _noticeTimer;

  ChatController get _chat => ref.read(chatControllerProvider(widget.handle).notifier);

  @override
  void initState() {
    super.initState();
    _text.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _noticeTimer?.cancel();
    _text.dispose();
    super.dispose();
  }

  void _onNotice(ChatNotice? notice) {
    _noticeTimer?.cancel();
    if (notice == null) return;
    // A rejected post gives its text back (rate limit: "Send again" resends it as it was).
    if (notice.code != ChatErrorCode.rateLimited && _text.text.isEmpty) _text.text = _lastPost;
    _noticeTimer = Timer(_kNoticeDuration, () => _chat.dismissNotice());
  }

  bool _ready(ChatState s) => s.status == ChatStatus.open && s.room != RoomState.closed && s.canPost;

  void _submit(ChatState s) {
    final text = _text.text;
    if (!_ready(s) || codePointLength(text) > kChatMaxCodePoints || text.trim().isEmpty) return;
    if (_chat.post(text)) {
      _lastPost = text;
      _text.clear();
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final handle = widget.handle;
    final state = ref.watch(chatControllerProvider(handle));
    ref.listen(chatControllerProvider(handle).select((s) => s.notice?.seq), (prev, next) {
      _onNotice(ref.read(chatControllerProvider(handle)).notice);
    });
    final notice = state.notice;
    final count = codePointLength(_text.text);
    final tooLong = count > kChatMaxCodePoints;
    final closed = state.room == RoomState.closed;
    final ready = _ready(state);

    Widget? note;
    if (state.status == ChatStatus.unavailable) {
      note = _Note(key: const ValueKey('chat-unavailable-note'), child: Text(l.chatUnavailable));
    } else if (closed) {
      note = _Note(key: const ValueKey('chat-closed-note'), child: Text(l.chatClosedNote));
    } else if (state.room != null && !state.canPost) {
      note = switch (state.reason) {
        CannotPostReason.loginRequired => _Note(
          key: const ValueKey('chat-login-prompt'),
          action: TextButton(
            key: const ValueKey('chat-login-link'),
            onPressed: () => context.push('/login?next=${Uri.encodeQueryComponent('/@$handle')}'),
            child: Text(l.chatLoginAction),
          ),
          child: Text(l.chatLoginPrompt),
        ),
        CannotPostReason.emailNotVerified => _Note(
          key: const ValueKey('chat-verify-prompt'),
          action: TextButton(
            key: const ValueKey('chat-verify-link'),
            onPressed: () => context.push('/verify-email'),
            child: Text(l.chatVerifyAction),
          ),
          child: Text(l.chatVerifyPrompt),
        ),
        CannotPostReason.operator => _Note(key: const ValueKey('chat-operator-note'), child: Text(l.chatOperatorNote)),
        CannotPostReason.banned => _Note(key: const ValueKey('chat-banned-note'), child: Text(l.chatBannedNote)),
        null => null,
      };
    }
    // The composer is there for everyone who may post (disabled on a closed room), not for readers.
    final showComposer = state.status != ChatStatus.unavailable && (state.room == null || state.canPost);

    return Padding(
      padding: const EdgeInsets.all(NxSpace.s3),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (notice != null) ...[
            Semantics(
              liveRegion: true,
              container: true,
              child: Container(
                key: ValueKey('chat-notice-${notice.code.wire}'),
                padding: const EdgeInsets.symmetric(horizontal: NxSpace.s3, vertical: NxSpace.s2),
                decoration: BoxDecoration(
                  color: NxColors.warning.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(NxRadius.md),
                  border: Border.all(color: NxColors.warning.withValues(alpha: 0.5)),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        _noticeText(l, notice),
                        style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.warning),
                      ),
                    ),
                    if (notice.code == ChatErrorCode.rateLimited)
                      TextButton(
                        key: const ValueKey('chat-retry'),
                        onPressed: () => _chat.post(_lastPost),
                        child: Text(l.chatRetry),
                      ),
                  ],
                ),
              ),
            ),
            const Gap(NxSpace.s2),
          ],
          ?note,
          if (note != null && showComposer) const Gap(NxSpace.s2),
          if (showComposer) ...[
            Row(
              children: [
                Expanded(
                  child: TextField(
                    key: const ValueKey('chat-input'),
                    controller: _text,
                    enabled: ready,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) => _submit(state),
                    decoration: InputDecoration(hintText: l.chatInputPlaceholder, isDense: true),
                  ),
                ),
                const SizedBox(width: NxSpace.s2),
                FilledButton(
                  key: const ValueKey('chat-send'),
                  style: FilledButton.styleFrom(minimumSize: const Size(72, 44)),
                  onPressed: (!ready || tooLong || _text.text.trim().isEmpty) ? null : () => _submit(state),
                  child: Text(l.chatSend),
                ),
              ],
            ),
            const Gap(NxSpace.s1),
            Align(
              alignment: Alignment.centerRight,
              child: Semantics(
                label: l.chatCounterAria(count, kChatMaxCodePoints),
                excludeSemantics: true,
                child: Text(
                  '$count/$kChatMaxCodePoints',
                  key: const ValueKey('chat-counter'),
                  style: theme.textTheme.bodySmall!.copyWith(color: tooLong ? NxColors.danger : NxColors.textFaint),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _Note extends StatelessWidget {
  const _Note({required this.child, this.action, super.key});

  final Widget child;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: NxSpace.s3, vertical: NxSpace.s2),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.04),
        borderRadius: BorderRadius.circular(NxRadius.md),
        border: Border.all(color: NxColors.borderStrong),
      ),
      child: Row(
        children: [
          Expanded(
            child: DefaultTextStyle.merge(
              style: Theme.of(context).textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
              child: child,
            ),
          ),
          ?action,
        ],
      ),
    );
  }
}
