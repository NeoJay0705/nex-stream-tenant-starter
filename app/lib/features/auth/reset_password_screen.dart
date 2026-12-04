import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/session/auth_repository.dart';
import '../../core/session/session_controller.dart';
import '../../core/validators.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';

/// Set a new password with a pasted reset token (or a pasted mail link).
class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({this.token, super.key});

  final String? token;

  @override
  ConsumerState<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _token = TextEditingController(text: widget.token ?? '');
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _token.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    setState(() => _busy = true);
    try {
      await ref.read(authRepositoryProvider).confirmPasswordReset(extractToken(_token.text), _password.text);
      // The reset revoked all sessions of the account: drop the local one before the login screen.
      await ref.read(sessionControllerProvider.notifier).endLocalSession();
      if (mounted) context.go('/login?notice=password-updated');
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
    return AuthCard(
      title: l.resetTitle,
      subtitle: l.resetSubtitle,
      children: [
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s4)],
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _token,
                autocorrect: false,
                enableSuggestions: false,
                minLines: 1,
                maxLines: 3,
                textInputAction: TextInputAction.next,
                validator: (value) => (value == null || extractToken(value).isEmpty) ? l.commonRequired : null,
                decoration: InputDecoration(labelText: l.resetTokenLabel, helperText: l.resetTokenHint),
              ),
              const Gap(NxSpace.s4),
              PasswordField(
                controller: _password,
                label: l.fieldNewPassword,
                helper: l.fieldPasswordHint,
                validator: v.password,
                textInputAction: TextInputAction.done,
                autofillHints: const [AutofillHints.newPassword],
                onSubmitted: (_) => _submit(),
              ),
              const Gap(NxSpace.s5),
              GradientButton(label: l.resetSubmit, busy: _busy, onPressed: _submit),
            ],
          ),
        ),
        const Gap(NxSpace.s3),
        TextButton(onPressed: () => context.go('/forgot-password'), child: Text(l.resetRequestNew)),
      ],
    );
  }
}
