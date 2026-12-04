import 'dart:typed_data';

import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/channels/channels_repository.dart';
import '../../core/cover_picker.dart';
import '../../core/session/session_controller.dart';
import '../../theme/tokens.g.dart';
import '../../ui/cover.dart';
import '../../ui/l10n_x.dart';
import '../../ui/panels.dart';
import '../../ui/widgets.dart';
import '../chat/banned_users.dart';
import 'creator_parts.dart';

const int kTitleMax = 100;

/// Channel settings: title, cover image, quality mode, replays and banned users. Allowed while the channel is still preparing (stored).
class ChannelSettingsScreen extends ConsumerWidget {
  const ChannelSettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final me = ref.watch(sessionControllerProvider).value;
    final replays = ref.watchReplaysAndChat(); // K1: Save replays and Banned users only when replays and chat exist
    return CreatorGuard(
      builder: (_) => CreatorShell(
        page: CreatorPage.settings,
        title: l.chSettingsTitle,
        subtitle: l.chSettingsSubtitle,
        children: [
          WithChannel(
            builder: (channel) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _Section(
                  title: l.chTitleSection,
                  help: l.chTitleHelp,
                  child: _TitleForm(channel: channel, defaultName: me?.displayName ?? ''),
                ),
                const Gap(NxSpace.s4),
                _Section(
                  title: l.chCoverSection,
                  help: l.chCoverHelp,
                  child: _CoverForm(
                    channel: channel,
                    handle: me?.handle ?? me?.displayName ?? '',
                    displayName: me?.displayName ?? '',
                  ),
                ),
                const Gap(NxSpace.s4),
                _Section(
                  title: l.chQualitySection,
                  help: l.chQualityHelp,
                  child: _QualityForm(channel: channel),
                ),
                if (replays) ...[
                  const Gap(NxSpace.s4),
                  _Section(
                    title: l.chReplaysSection,
                    help: l.chReplaysHelp,
                    child: _SaveReplaysSwitch(channel: channel),
                  ),
                ],
                if (replays && me != null) ...[
                  const Gap(NxSpace.s4),
                  _Section(
                    title: l.chBansSection,
                    help: l.chBansHelp,
                    child: BannedUsersList(userId: me.id),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.title, required this.help, required this.child});

  final String title;
  final String help;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Panel(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(header: true, child: Text(title, style: theme.textTheme.titleLarge)),
          const Gap(NxSpace.s1),
          Text(help, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
          const Gap(NxSpace.s4),
          child,
        ],
      ),
    );
  }
}

class _TitleForm extends ConsumerStatefulWidget {
  const _TitleForm({required this.channel, required this.defaultName});

  final CreatorChannel channel;
  final String defaultName;

  @override
  ConsumerState<_TitleForm> createState() => _TitleFormState();
}

class _TitleFormState extends ConsumerState<_TitleForm> {
  late final TextEditingController _controller = TextEditingController(text: widget.channel.title ?? '');
  bool _busy = false;
  bool _saved = false;
  String? _error;

  String get _saved0 => widget.channel.title ?? '';
  bool get _tooLong => _controller.text.trim().length > kTitleMax;
  bool get _dirty => _controller.text.trim() != _saved0;

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _busy = true;
      _error = null;
      _saved = false;
    });
    try {
      final userId = ref.read(currentUserIdProvider);
      final updated = await ref.read(channelsRepositoryProvider).updateChannel(title: _controller.text.trim());
      if (mounted) ref.publishMyChannel(userId, updated);
      if (mounted) setState(() => _saved = true);
    } on Object catch (e) {
      if (mounted) setState(() => _error = localizeError(context.l10n, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (_saved) ...[MessageBanner(l.commonSaved, kind: BannerKind.success), const Gap(NxSpace.s3)],
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        TextField(
          key: const ValueKey('title-field'),
          controller: _controller,
          onChanged: (_) => setState(() => _saved = false),
          decoration: InputDecoration(
            labelText: l.fieldChannelTitle,
            hintText: l.homeDefaultTitle(widget.defaultName),
            errorText: _tooLong ? l.validChannelTitleMax : null,
          ),
        ),
        const Gap(NxSpace.s3),
        GradientButton(label: l.commonSave, busy: _busy, onPressed: (_tooLong || !_dirty) ? null : _save),
      ],
    );
  }
}

class _CoverForm extends ConsumerStatefulWidget {
  const _CoverForm({required this.channel, required this.handle, required this.displayName});

  final CreatorChannel channel;
  final String handle;
  final String displayName;

  @override
  ConsumerState<_CoverForm> createState() => _CoverFormState();
}

class _CoverFormState extends ConsumerState<_CoverForm> {
  ValidCover? _cover;
  String? _fileName;
  String? _problem;
  String? _error;
  bool _saved = false;
  bool _busy = false;

  Future<void> _choose() async {
    final l = context.l10n;
    final image = await ref.read(coverPickerProvider).pick();
    if (image == null || !mounted) return;
    final result = await validateCover(image);
    if (!mounted) return;
    setState(() {
      _saved = false;
      _error = null;
      if (result.problem != null) {
        _problem = result.problem == CoverProblem.tooBig ? l.chCoverTooBig : l.chCoverBadType;
        _cover = null;
        _fileName = null;
      } else {
        _problem = null;
        _cover = result.cover;
        _fileName = image.name;
      }
    });
  }

  Future<void> _upload() async {
    final cover = _cover;
    if (cover == null) return;
    setState(() {
      _busy = true;
      _error = null;
      _saved = false;
    });
    try {
      final userId = ref.read(currentUserIdProvider);
      final updated = await ref
          .read(channelsRepositoryProvider)
          .uploadCover(cover.bytes, filename: _fileName ?? 'cover', mimeType: cover.mimeType);
      if (mounted) ref.publishMyChannel(userId, updated);
      if (mounted) {
        setState(() {
          _saved = true;
          _cover = null;
          _fileName = null;
        });
      }
    } on Object catch (e) {
      if (mounted) setState(() => _error = localizeError(context.l10n, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final Uint8List? preview = _cover?.bytes;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Align(
          alignment: Alignment.centerLeft,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 360),
            child: AspectRatio(
              aspectRatio: 16 / 9,
              child: ClipRRect(
                key: ValueKey(
                  preview != null
                      ? 'cover-preview-new'
                      : (widget.channel.coverUrl != null ? 'cover-preview-current' : 'cover-preview-generated'),
                ),
                borderRadius: BorderRadius.circular(NxRadius.md),
                child: preview != null
                    ? Image.memory(
                        preview,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => ChannelCover(handle: widget.handle, displayName: widget.displayName),
                      )
                    : ChannelCover(
                        handle: widget.handle,
                        displayName: widget.displayName,
                        coverUrl: widget.channel.coverUrl,
                      ),
              ),
            ),
          ),
        ),
        if (preview != null) ...[
          const Gap(NxSpace.s2),
          Text(l.chCoverPreviewNote, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
        ],
        const Gap(NxSpace.s3),
        if (_saved) ...[MessageBanner(l.chCoverSaved, kind: BannerKind.success), const Gap(NxSpace.s3)],
        if (_problem != null) ...[MessageBanner(_problem!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        Row(
          children: [
            OutlinedButton(
              key: const ValueKey('cover-choose'),
              style: compactButton(),
              onPressed: _busy ? null : _choose,
              child: Text(l.chCoverChoose),
            ),
            const SizedBox(width: NxSpace.s3),
            Expanded(
              child: Text(
                _fileName ?? l.chCoverNone,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
              ),
            ),
          ],
        ),
        const Gap(NxSpace.s3),
        GradientButton(label: l.chCoverUpload, busy: _busy, onPressed: _cover == null ? null : _upload),
      ],
    );
  }
}

class _QualityForm extends ConsumerStatefulWidget {
  const _QualityForm({required this.channel});

  final CreatorChannel channel;

  @override
  ConsumerState<_QualityForm> createState() => _QualityFormState();
}

class _QualityFormState extends ConsumerState<_QualityForm> {
  late QualityMode _mode = widget.channel.qualityMode;
  bool _busy = false;
  String? _error;
  String? _savedUrl;

  Future<void> _save() async {
    setState(() {
      _busy = true;
      _error = null;
      _savedUrl = null;
    });
    try {
      final userId = ref.read(currentUserIdProvider);
      final updated = await ref.read(channelsRepositoryProvider).updateChannel(qualityMode: _mode);
      if (mounted) ref.publishMyChannel(userId, updated);
      if (mounted) setState(() => _savedUrl = updated.serverUrl);
    } on Object catch (e) {
      if (mounted) setState(() => _error = localizeError(context.l10n, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final options = [
      (QualityMode.sourceOnly, l.chQualitySourceTitle, l.chQualitySourceNote),
      (QualityMode.abr, l.chQualityAbrTitle, l.chQualityAbrNote),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (mode, title, note) in options) ...[
          _QualityOption(
            key: ValueKey('quality-${mode.name}'),
            title: title,
            note: note,
            selected: _mode == mode,
            onTap: () => setState(() {
              _mode = mode;
              _savedUrl = null;
            }),
          ),
          const Gap(NxSpace.s3),
        ],
        Container(
          key: const ValueKey('quality-warning'),
          child: MessageBanner(l.chQualityWarning, kind: BannerKind.info),
        ),
        const Gap(NxSpace.s3),
        if (_savedUrl != null) ...[
          Container(
            key: const ValueKey('quality-saved'),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                MessageBanner(l.chQualitySaved(_savedUrl!), kind: BannerKind.success),
                TextButton(onPressed: () => context.go('/creator'), child: Text(l.chQualityToDashboard)),
              ],
            ),
          ),
          const Gap(NxSpace.s3),
        ],
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        GradientButton(label: l.commonSave, busy: _busy, onPressed: _mode == widget.channel.qualityMode ? null : _save),
      ],
    );
  }
}

/// Q2: record broadcasts as replays. The switch saves at once and affects the next broadcast only.
class _SaveReplaysSwitch extends ConsumerStatefulWidget {
  const _SaveReplaysSwitch({required this.channel});

  final CreatorChannel channel;

  @override
  ConsumerState<_SaveReplaysSwitch> createState() => _SaveReplaysSwitchState();
}

class _SaveReplaysSwitchState extends ConsumerState<_SaveReplaysSwitch> {
  bool _busy = false;
  String? _error;

  Future<void> _set(bool value) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final userId = ref.read(currentUserIdProvider);
      final updated = await ref.read(channelsRepositoryProvider).updateChannel(saveReplays: value);
      if (mounted) ref.publishMyChannel(userId, updated);
    } on Object catch (e) {
      if (mounted) setState(() => _error = localizeError(context.l10n, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    final on = widget.channel.saveReplays;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MergeSemantics(
          child: Row(
            children: [
              Expanded(child: Text(l.chSaveReplaysLabel, style: theme.textTheme.titleSmall)),
              Switch(key: const ValueKey('save-replays-switch'), value: on, onChanged: _busy ? null : _set),
            ],
          ),
        ),
        Text(
          l.chSaveReplaysNote,
          key: const ValueKey('save-replays-note'),
          style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
        ),
        if (_error != null) ...[const Gap(NxSpace.s3), MessageBanner(_error!, kind: BannerKind.error)],
      ],
    );
  }
}

class _QualityOption extends StatelessWidget {
  const _QualityOption({
    required this.title,
    required this.note,
    required this.selected,
    required this.onTap,
    super.key,
  });

  final String title;
  final String note;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Semantics(
      inMutuallyExclusiveGroup: true,
      checked: selected,
      button: true,
      child: Material(
        color: selected ? NxColors.accentTo.withValues(alpha: 0.15) : Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(NxRadius.md),
          side: BorderSide(color: selected ? NxColors.accentTo : NxColors.borderStrong),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(NxRadius.md),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(NxSpace.s4),
            child: Row(
              children: [
                Icon(
                  selected ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                  color: selected ? NxColors.accentTo : NxColors.textMuted,
                ),
                const SizedBox(width: NxSpace.s3),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(title, style: theme.textTheme.titleSmall),
                      const SizedBox(height: 2),
                      Text(note, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
