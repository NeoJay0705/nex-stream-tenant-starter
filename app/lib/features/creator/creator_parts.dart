import 'dart:async';

import 'package:api_client/api_client.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/channels/channels_repository.dart';
import '../../core/session/session_controller.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';

enum CreatorPage { dashboard, replays, settings, guide }

/// Heading, the page navigation (dashboard, replays, channel settings, setup guide) and the page body.
class CreatorShell extends ConsumerWidget {
  const CreatorShell({
    required this.page,
    required this.title,
    required this.subtitle,
    required this.children,
    super.key,
  });

  final CreatorPage page;
  final String title;
  final String subtitle;
  final List<Widget> children;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final replays = ref.watchReplaysAndChat(); // K1: the Replays entry only when replays exist
    Widget tab(CreatorPage p, String label, String path) => ChoiceChip(
      label: Text(label),
      selected: page == p,
      showCheckmark: false,
      onSelected: (_) => context.go(path),
      selectedColor: NxColors.accentTo.withValues(alpha: 0.25),
      backgroundColor: Colors.transparent,
      side: BorderSide(color: page == p ? NxColors.accentTo : NxColors.borderStrong),
      labelStyle: theme.textTheme.labelMedium!.copyWith(color: page == p ? NxColors.text : NxColors.textMuted),
    );
    return SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 720),
          child: ListView(
            padding: const EdgeInsets.all(NxSpace.s4),
            children: [
              Semantics(header: true, child: Text(title, style: theme.textTheme.headlineMedium)),
              const Gap(NxSpace.s1),
              Text(subtitle, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
              const Gap(NxSpace.s4),
              Wrap(
                spacing: NxSpace.s2,
                runSpacing: NxSpace.s2,
                children: [
                  tab(CreatorPage.dashboard, l.creatorNavDashboard, '/creator'),
                  if (replays) tab(CreatorPage.replays, l.creatorNavReplays, '/creator/replays'),
                  tab(CreatorPage.settings, l.creatorNavSettings, '/creator/settings'),
                  tab(CreatorPage.guide, l.creatorNavGuide, '/creator/guide'),
                ],
              ),
              const Gap(NxSpace.s5),
              for (final child in children) ...[child, const Gap(NxSpace.s4)],
            ],
          ),
        ),
      ),
    );
  }
}

/// Guard of the creator pages: nothing for a guest (the creator branch stays mounted after a logout until the
/// router leaves it), and everything below is keyed by the signed-in user id so no state is shared between accounts.
class CreatorGuard extends ConsumerWidget {
  const CreatorGuard({required this.builder, super.key});

  final Widget Function(String userId) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final id = ref.watch(currentUserIdProvider);
    if (id == null) return const SizedBox.shrink();
    return KeyedSubtree(key: ValueKey('creator-user-$id'), child: builder(id));
  }
}

/// Loads (and keeps polled) the own channel; shows loading and error states around [builder].
class WithChannel extends ConsumerWidget {
  const WithChannel({required this.builder, super.key});

  final Widget Function(CreatorChannel channel) builder;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final id = ref.watch(currentUserIdProvider);
    if (id == null) return const SizedBox.shrink();
    final q = ref.watch(myChannelProvider(id));
    final channel = q.value;
    if (channel != null) return KeyedSubtree(key: ValueKey('channel-of-$id'), child: builder(channel));
    if (q.hasError) {
      return EmptyState(
        icon: Icons.error_outline,
        title: l.creatorLoadErrorTitle,
        body: localizeError(l, q.error!),
        action: OutlinedButton(onPressed: () => ref.invalidate(myChannelProvider(id)), child: Text(l.commonRetry)),
      );
    }
    return Semantics(
      label: l.commonLoading,
      child: const Column(children: [SkeletonBox(height: 112), Gap(NxSpace.s4), SkeletonBox(height: 176)]),
    );
  }
}

/// Compact button for rows next to values (the theme's default buttons are full width).
ButtonStyle compactButton({Color? color}) => OutlinedButton.styleFrom(
  minimumSize: const Size(72, 44),
  padding: const EdgeInsets.symmetric(horizontal: NxSpace.s4),
  foregroundColor: color ?? NxColors.text,
  side: BorderSide(color: color?.withValues(alpha: 0.6) ?? NxColors.borderStrong),
);

/// Copies text to the clipboard; the label shows "Copied" or "Copy failed" for two seconds.
class CopyButton extends StatefulWidget {
  const CopyButton({required this.getText, this.buttonKey, super.key});

  final Future<String> Function() getText;
  final Key? buttonKey;

  @override
  State<CopyButton> createState() => _CopyButtonState();
}

class _CopyButtonState extends State<CopyButton> {
  Timer? _reset;
  bool? _ok;

  Future<void> _copy() async {
    bool ok;
    try {
      await Clipboard.setData(ClipboardData(text: await widget.getText()));
      ok = true;
    } on Object {
      ok = false;
    }
    if (!mounted) return;
    setState(() => _ok = ok);
    _reset?.cancel();
    _reset = Timer(const Duration(seconds: 2), () {
      if (mounted) setState(() => _ok = null);
    });
  }

  @override
  void dispose() {
    _reset?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final label = switch (_ok) {
      true => l.creatorCopied,
      false => l.creatorCopyFailed,
      null => l.creatorCopy,
    };
    return OutlinedButton.icon(
      key: widget.buttonKey,
      style: compactButton(color: _ok == false ? NxColors.danger : null),
      onPressed: _copy,
      icon: Icon(_ok == true ? Icons.check : Icons.copy_outlined, size: 18),
      label: Text(label),
    );
  }
}

/// A value in a monospace box (Server URL, stream key).
class ValueBox extends StatelessWidget {
  const ValueBox(this.value, {this.valueKey, this.borderColor, super.key});

  final String value;
  final Key? valueKey;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(minHeight: 44),
      alignment: Alignment.centerLeft,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: NxColors.background.withValues(alpha: 0.6),
        borderRadius: BorderRadius.circular(NxRadius.sm),
        border: Border.all(color: borderColor ?? NxColors.borderStrong),
      ),
      child: Text(
        value,
        key: valueKey,
        style: const TextStyle(fontFamily: 'monospace', fontSize: NxType.sizeSm, color: NxColors.text, height: 1.4),
      ),
    );
  }
}

class _LabeledRow extends StatelessWidget {
  const _LabeledRow({required this.label, required this.value, required this.valueKey, required this.actions});

  final String label;
  final String value;
  final Key valueKey;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(label, style: Theme.of(context).textTheme.titleSmall),
        const Gap(NxSpace.s2),
        ValueBox(value, valueKey: valueKey),
        const Gap(NxSpace.s2),
        Wrap(spacing: NxSpace.s2, runSpacing: NxSpace.s2, children: actions),
      ],
    );
  }
}

class ServerUrlRow extends StatelessWidget {
  const ServerUrlRow({required this.url, this.label, super.key});

  final String url;
  final String? label;

  @override
  Widget build(BuildContext context) {
    return _LabeledRow(
      label: label ?? context.l10n.creatorServerUrl,
      value: url,
      valueKey: const ValueKey('server-url-value'),
      actions: [CopyButton(buttonKey: const ValueKey('server-url-copy'), getText: () async => url)],
    );
  }
}

const String kStreamKeyMask = '••••••••••••••••••••';

/// Stream key, hidden by default and fetched only when shown or copied. [prefix] builds the single-URL
/// form some apps want (`<Server URL>/<key>`). Reset (dashboard only) asks first.
class StreamKeyRow extends ConsumerStatefulWidget {
  const StreamKeyRow({
    required this.label,
    this.prefix = '',
    this.resettable = false,
    this.idPrefix = 'stream-key',
    super.key,
  });

  final String label;
  final String prefix;
  final bool resettable;
  final String idPrefix;

  @override
  ConsumerState<StreamKeyRow> createState() => _StreamKeyRowState();
}

class _StreamKeyRowState extends ConsumerState<StreamKeyRow> {
  bool _shown = false;
  String? _key;
  String? _error;

  /// The account the cached key belongs to.
  String? _owner;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // The page left the screen (another tab, a covering route, a logout in another tab): hide and forget the key.
    // The creator branch stays mounted in the IndexedStack, so this is what keeps the secret out of memory there.
    if (!TickerMode.valuesOf(context).enabled) {
      _shown = false;
      _key = null;
    }
  }

  @override
  void dispose() {
    _key = null; // the secret does not outlive the row
    super.dispose();
  }

  Future<String> _fetch() async {
    final owner = _owner;
    final key = await ref.read(channelsRepositoryProvider).streamKey();
    // Another account (or none) by now: the key is not cached nor shown.
    if (mounted && owner == _owner) setState(() => _key = key);
    return key;
  }

  Future<void> _toggle() async {
    if (_shown) {
      setState(() {
        _shown = false;
        _key = null; // hiding forgets the key; showing or copying fetches it again
      });
      return;
    }
    setState(() {
      _shown = true;
      _error = null;
    });
    try {
      await _fetch();
    } on Object catch (e) {
      if (mounted) {
        setState(() {
          _shown = false;
          _error = localizeError(context.l10n, e);
        });
      }
    }
  }

  Future<String> _copyText() async => widget.prefix + (_key ?? await _fetch());

  Future<void> _reset() async {
    // The dialog calls the API itself (a failure stays inside it) and returns the new key.
    final fresh = await showDialog<String>(
      context: context,
      builder: (context) => _ResetDialog(onConfirm: () => ref.read(channelsRepositoryProvider).resetStreamKey()),
    );
    if (fresh == null || !mounted) return;
    setState(() {
      _key = fresh;
      _shown = true;
      _error = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final owner = ref.watch(currentUserIdProvider);
    if (owner != _owner) {
      // First build, or the account changed under this row: nothing cached survives.
      _owner = owner;
      _shown = false;
      _key = null;
      _error = null;
    }
    final visible = _shown && _key != null;
    final value = widget.prefix + (visible ? _key! : kStreamKeyMask);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _LabeledRow(
          label: widget.label,
          value: value,
          valueKey: ValueKey('${widget.idPrefix}-value'),
          actions: [
            OutlinedButton(
              key: ValueKey('${widget.idPrefix}-toggle'),
              style: compactButton(),
              onPressed: _toggle,
              child: Text(_shown ? l.commonHide : l.commonShow),
            ),
            CopyButton(buttonKey: ValueKey('${widget.idPrefix}-copy'), getText: _copyText),
            if (widget.resettable)
              OutlinedButton(
                key: ValueKey('${widget.idPrefix}-reset'),
                style: compactButton(color: NxColors.danger),
                onPressed: _reset,
                child: Text(l.creatorReset),
              ),
          ],
        ),
        if (_error != null) ...[const Gap(NxSpace.s2), MessageBanner(_error!, kind: BannerKind.error)],
      ],
    );
  }
}

/// Confirm dialog of the stream key reset; pops with the new key.
class _ResetDialog extends StatefulWidget {
  const _ResetDialog({required this.onConfirm});

  final Future<String> Function() onConfirm;

  @override
  State<_ResetDialog> createState() => _ResetDialogState();
}

class _ResetDialogState extends State<_ResetDialog> {
  bool _busy = false;
  String? _error;

  Future<void> _go() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final fresh = await widget.onConfirm();
      if (mounted) Navigator.of(context).pop(fresh);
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
      title: Text(l.creatorResetTitle),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l.creatorResetBody),
          if (_error != null) ...[const Gap(NxSpace.s3), MessageBanner(_error!, kind: BannerKind.error)],
        ],
      ),
      actions: [
        TextButton(onPressed: _busy ? null : () => Navigator.of(context).pop(), child: Text(l.commonCancel)),
        FilledButton(
          key: const ValueKey('stream-key-reset-confirm'),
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
              : Text(l.creatorResetConfirm),
        ),
      ],
    );
  }
}
