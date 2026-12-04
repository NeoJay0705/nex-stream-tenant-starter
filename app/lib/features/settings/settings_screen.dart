import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/locale.dart';
import '../../core/session/auth_repository.dart';
import '../../core/session/session_controller.dart';
import '../../core/validators.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';

/// Settings: display name, language, password and account deletion (needs a session).
class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final me = ref.watch(sessionControllerProvider).value;
    if (me == null) return const SizedBox.shrink(); // the router sends guests to the login screen
    final theme = Theme.of(context);
    return SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: ListView(
            padding: const EdgeInsets.all(NxSpace.s4),
            children: [
              Semantics(header: true, child: Text(l.settingsTitle, style: theme.textTheme.headlineMedium)),
              const Gap(NxSpace.s1),
              Text(l.settingsSubtitle, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
              const Gap(NxSpace.s5),
              _ProfileCard(me: me),
              const Gap(NxSpace.s4),
              const _LanguageCard(),
              const Gap(NxSpace.s4),
              const _PasswordCard(),
              const Gap(NxSpace.s4),
              OutlinedButton.icon(
                icon: const Icon(Icons.logout),
                label: Text(l.navLogout),
                onPressed: () =>
                    ref.read(sessionControllerProvider.notifier).logout(onSignedOut: () => context.go('/')),
              ),
              const Gap(NxSpace.s4),
              const _DangerCard(),
              const Gap(NxSpace.s4),
            ],
          ),
        ),
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({required this.title, required this.children, this.titleColor});

  final String title;
  final List<Widget> children;
  final Color? titleColor;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(NxSpace.s4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Semantics(
              header: true,
              child: Text(title, style: theme.textTheme.titleMedium!.copyWith(color: titleColor)),
            ),
            const Gap(NxSpace.s3),
            ...children,
          ],
        ),
      ),
    );
  }
}

class _ProfileCard extends ConsumerStatefulWidget {
  const _ProfileCard({required this.me});

  final Me me;

  @override
  ConsumerState<_ProfileCard> createState() => _ProfileCardState();
}

class _ProfileCardState extends ConsumerState<_ProfileCard> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _name = TextEditingController(text: widget.me.displayName);
  bool _busy = false;
  String? _error;
  bool _saved = false;

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _error = null;
      _saved = false;
    });
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    setState(() => _busy = true);
    try {
      await ref.read(sessionControllerProvider.notifier).updateDisplayName(_name.text.trim());
      if (mounted) setState(() => _saved = true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = localizeError(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final theme = Theme.of(context);
    return _SectionCard(
      title: l.settingsProfile,
      children: [
        Text(l.settingsEmailLabel(widget.me.email), style: theme.textTheme.bodyMedium),
        if (widget.me.handle != null) ...[
          const Gap(NxSpace.s1),
          Text(l.settingsHandleLabel(widget.me.handle!), style: theme.textTheme.bodyMedium),
        ],
        const Gap(NxSpace.s4),
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        if (_saved) ...[MessageBanner(l.commonSaved, kind: BannerKind.success), const Gap(NxSpace.s3)],
        Form(
          key: _form,
          child: TextFormField(
            controller: _name,
            validator: Validators(l).displayName,
            decoration: InputDecoration(labelText: l.fieldDisplayName),
          ),
        ),
        const Gap(NxSpace.s3),
        GradientButton(label: l.settingsDisplayNameSave, busy: _busy, onPressed: _save),
      ],
    );
  }
}

class _LanguageCard extends ConsumerWidget {
  const _LanguageCard();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    final saved = ref.watch(localePreferenceProvider);
    Widget chip(String label, Locale? value) => ChoiceChip(
      label: Text(label),
      selected: saved == value,
      onSelected: (_) => ref.read(localePreferenceProvider.notifier).set(value),
    );
    return _SectionCard(
      title: l.settingsLanguage,
      children: [
        Text(l.settingsLanguageHelp, style: Theme.of(context).textTheme.bodySmall),
        const Gap(NxSpace.s3),
        Wrap(
          spacing: NxSpace.s2,
          runSpacing: NxSpace.s2,
          children: [
            chip(l.settingsLanguageSystem, null),
            chip(l.languageEnglish, kLocaleEn),
            chip(l.languageZhTw, kLocaleZhTw),
          ],
        ),
      ],
    );
  }
}

class _PasswordCard extends ConsumerStatefulWidget {
  const _PasswordCard();

  @override
  ConsumerState<_PasswordCard> createState() => _PasswordCardState();
}

class _PasswordCardState extends ConsumerState<_PasswordCard> {
  final _form = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  String? _error;
  bool _done = false;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _error = null;
      _done = false;
    });
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    setState(() => _busy = true);
    try {
      await ref.read(authRepositoryProvider).changePassword(_current.text, _next.text);
      _current.clear();
      _next.clear();
      _confirm.clear();
      if (mounted) setState(() => _done = true);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = localizeError(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final v = Validators(l);
    return _SectionCard(
      title: l.settingsPassword,
      children: [
        Text(l.settingsPasswordHelp, style: Theme.of(context).textTheme.bodySmall),
        const Gap(NxSpace.s3),
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        if (_done) ...[MessageBanner(l.settingsPasswordChanged, kind: BannerKind.success), const Gap(NxSpace.s3)],
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PasswordField(
                controller: _current,
                label: l.fieldCurrentPassword,
                validator: v.required,
                textInputAction: TextInputAction.next,
              ),
              const Gap(NxSpace.s3),
              PasswordField(
                controller: _next,
                label: l.fieldNewPassword,
                helper: l.fieldPasswordHint,
                validator: v.password,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.newPassword],
              ),
              const Gap(NxSpace.s3),
              PasswordField(
                controller: _confirm,
                label: l.fieldConfirmPassword,
                validator: v.matches(() => _next.text),
                textInputAction: TextInputAction.done,
                autofillHints: const [AutofillHints.newPassword],
                onSubmitted: (_) => _submit(),
              ),
            ],
          ),
        ),
        const Gap(NxSpace.s4),
        GradientButton(label: l.settingsPasswordSubmit, busy: _busy, onPressed: _submit),
      ],
    );
  }
}

class _DangerCard extends ConsumerWidget {
  const _DangerCard();

  Future<void> _confirmDelete(BuildContext context, WidgetRef ref) async {
    await showDialog<void>(context: context, builder: (_) => const _DeleteDialog());
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l = context.l10n;
    return _SectionCard(
      title: l.settingsDanger,
      titleColor: NxColors.danger,
      children: [
        Text(l.settingsDangerBody, style: Theme.of(context).textTheme.bodyMedium),
        const Gap(NxSpace.s3),
        OutlinedButton(
          style: OutlinedButton.styleFrom(
            foregroundColor: NxColors.danger,
            side: const BorderSide(color: NxColors.danger),
          ),
          onPressed: () => _confirmDelete(context, ref),
          child: Text(l.settingsDeleteButton),
        ),
      ],
    );
  }
}

class _DeleteDialog extends ConsumerStatefulWidget {
  const _DeleteDialog();

  @override
  ConsumerState<_DeleteDialog> createState() => _DeleteDialogState();
}

class _DeleteDialogState extends ConsumerState<_DeleteDialog> {
  final _form = GlobalKey<FormState>();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  Future<void> _delete() async {
    setState(() => _error = null);
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    final navigator = Navigator.of(context);
    final router = GoRouter.of(context);
    setState(() => _busy = true);
    try {
      await ref
          .read(sessionControllerProvider.notifier)
          .deleteAccount(_password.text, onSignedOut: () => router.go('/'));
      navigator.pop();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = localizeError(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return AlertDialog(
      title: Text(l.settingsDeleteTitle),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(l.settingsDeleteBody),
            const Gap(NxSpace.s3),
            if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
            Form(
              key: _form,
              child: PasswordField(
                controller: _password,
                label: l.fieldPassword,
                validator: Validators(l).required,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _delete(),
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: _busy ? null : () => Navigator.of(context).pop(), child: Text(l.commonCancel)),
        TextButton(
          style: TextButton.styleFrom(foregroundColor: NxColors.danger),
          onPressed: _busy ? null : _delete,
          child: Text(l.settingsDeleteConfirm),
        ),
      ],
    );
  }
}
