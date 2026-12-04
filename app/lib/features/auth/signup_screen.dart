import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/locale.dart';
import '../../core/session/auth_repository.dart';
import '../../core/validators.dart';
import '../../ui/l10n_x.dart';
import '../../theme/tokens.g.dart';
import '../../ui/widgets.dart';

class SignupScreen extends ConsumerStatefulWidget {
  const SignupScreen({super.key});

  @override
  ConsumerState<SignupScreen> createState() => _SignupScreenState();
}

class _SignupScreenState extends ConsumerState<SignupScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _handle = TextEditingController();
  final _displayName = TextEditingController();
  bool _busy = false;
  String? _error;
  String? _emailError;
  String? _handleError;
  String? _passwordError;
  String? _nameError;
  String? _doneEmail;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    _handle.dispose();
    _displayName.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _error = _emailError = _handleError = _passwordError = _nameError = null;
    });
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    final locale = effectiveLocale(ref.read(localePreferenceProvider), View.of(context).platformDispatcher.locale);
    setState(() => _busy = true);
    final email = _email.text.trim();
    try {
      await ref
          .read(authRepositoryProvider)
          .signup(
            email: email,
            password: _password.text,
            handle: _handle.text.trim().toLowerCase(),
            displayName: _displayName.text.trim(),
            locale: localeTag(locale),
          );
      if (!mounted) return;
      setState(() => _doneEmail = email);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _emailError = e.code == 'email_taken' ? l.errorCodeEmailTaken : null;
        _handleError = e.code == 'handle_taken' ? l.errorCodeHandleTaken : null;
        if (e.code == 'validation_failed') {
          _emailError = e.fieldMessage('email') == null ? null : l.validEmail;
          _passwordError = e.fieldMessage('password') == null ? null : l.validPasswordMin;
          _handleError = e.fieldMessage('handle') == null ? null : l.validHandle;
          _nameError = e.fieldMessage('display_name') == null ? null : l.validDisplayNameMax;
        }
        if (_emailError == null && _handleError == null && _passwordError == null && _nameError == null) {
          _error = localizeError(l, e);
        }
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final v = Validators(l);
    final done = _doneEmail;
    if (done != null) {
      return AuthCard(
        title: l.signupDoneTitle,
        children: [
          MessageBanner(l.signupDoneBody(done), kind: BannerKind.success),
          const Gap(NxSpace.s4),
          GradientButton(label: l.signupGoLogin, onPressed: () => context.go('/login')),
          const Gap(NxSpace.s4),
          OutlinedButton(onPressed: () => context.go('/verify-email'), child: Text(l.loginVerifyLink)),
        ],
      );
    }
    return AuthCard(
      title: l.signupTitle,
      subtitle: l.signupSubtitle,
      children: [
        Form(
          key: _form,
          child: AutofillGroup(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s4)],
                TextFormField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.email],
                  autocorrect: false,
                  validator: v.email,
                  decoration: InputDecoration(labelText: l.fieldEmail, errorText: _emailError),
                ),
                const Gap(NxSpace.s4),
                PasswordField(
                  controller: _password,
                  label: l.fieldPassword,
                  helper: l.fieldPasswordHint,
                  validator: v.password,
                  errorText: _passwordError,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.newPassword],
                ),
                const Gap(NxSpace.s4),
                ValueListenableBuilder<TextEditingValue>(
                  valueListenable: _handle,
                  builder: (context, value, _) => TextFormField(
                    controller: _handle,
                    textInputAction: TextInputAction.next,
                    autocorrect: false,
                    enableSuggestions: false,
                    validator: v.handle,
                    decoration: InputDecoration(
                      labelText: l.fieldHandle,
                      prefixText: '@',
                      helperText: l.fieldHandleHint(
                        value.text.trim().isEmpty ? 'handle' : value.text.trim().toLowerCase(),
                      ),
                      errorText: _handleError,
                    ),
                  ),
                ),
                const Gap(NxSpace.s4),
                TextFormField(
                  controller: _displayName,
                  textInputAction: TextInputAction.done,
                  autofillHints: const [AutofillHints.nickname],
                  validator: v.displayName,
                  onFieldSubmitted: (_) => _submit(),
                  decoration: InputDecoration(labelText: l.fieldDisplayName, errorText: _nameError),
                ),
                const Gap(NxSpace.s5),
                GradientButton(label: l.signupSubmit, busy: _busy, onPressed: _submit),
              ],
            ),
          ),
        ),
        const Gap(NxSpace.s4),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Flexible(child: Text(l.signupHaveAccount, style: Theme.of(context).textTheme.bodyMedium)),
            TextButton(onPressed: () => context.go('/login'), child: Text(l.signupLogin)),
          ],
        ),
      ],
    );
  }
}
