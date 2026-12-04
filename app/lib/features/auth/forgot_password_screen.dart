import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/session/auth_repository.dart';
import '../../core/validators.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  bool _busy = false;
  String? _error;
  String? _doneEmail;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    final email = _email.text.trim();
    setState(() => _busy = true);
    try {
      await ref.read(authRepositoryProvider).requestPasswordReset(email);
      if (mounted) setState(() => _doneEmail = email);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = localizeError(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final done = _doneEmail;
    if (done != null) {
      return AuthCard(
        title: l.forgotDoneTitle,
        children: [
          MessageBanner(l.forgotDoneBody(done), kind: BannerKind.success),
          const Gap(NxSpace.s4),
          GradientButton(label: l.resetHaveToken, onPressed: () => context.go('/reset-password')),
          const Gap(NxSpace.s3),
          OutlinedButton(onPressed: () => context.go('/login'), child: Text(l.forgotBackLogin)),
        ],
      );
    }
    return AuthCard(
      title: l.forgotTitle,
      subtitle: l.forgotSubtitle,
      children: [
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s4)],
        Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.done,
                autofillHints: const [AutofillHints.email],
                autocorrect: false,
                validator: Validators(l).email,
                onFieldSubmitted: (_) => _submit(),
                decoration: InputDecoration(labelText: l.fieldEmail),
              ),
              const Gap(NxSpace.s5),
              GradientButton(label: l.forgotSubmit, busy: _busy, onPressed: _submit),
            ],
          ),
        ),
        const Gap(NxSpace.s3),
        TextButton(onPressed: () => context.go('/reset-password'), child: Text(l.forgotHaveToken)),
        TextButton(onPressed: () => context.go('/login'), child: Text(l.forgotBackLogin)),
      ],
    );
  }
}
