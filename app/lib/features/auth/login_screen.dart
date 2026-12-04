import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/session/session_controller.dart';
import '../../core/validators.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({this.next, this.passwordUpdated = false, super.key});

  /// App path to open after login (only same-app absolute paths).
  final String? next;
  final bool passwordUpdated;

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    setState(() => _busy = true);
    try {
      await ref.read(sessionControllerProvider.notifier).login(_email.text.trim(), _password.text);
      if (!mounted) return;
      context.go(safeNext(widget.next));
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = localizeError(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final v = Validators(l);
    return AuthCard(
      title: l.loginTitle,
      subtitle: l.loginSubtitle,
      children: [
        if (widget.passwordUpdated) ...[MessageBanner(l.loginNotice, kind: BannerKind.success), const Gap(NxSpace.s4)],
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s4)],
        Form(
          key: _form,
          child: AutofillGroup(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                TextFormField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  textInputAction: TextInputAction.next,
                  autofillHints: const [AutofillHints.email],
                  autocorrect: false,
                  validator: v.email,
                  decoration: InputDecoration(labelText: l.fieldEmail),
                ),
                const Gap(NxSpace.s4),
                PasswordField(
                  controller: _password,
                  label: l.fieldPassword,
                  validator: v.required,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _submit(),
                ),
                const Gap(NxSpace.s5),
                GradientButton(label: l.loginSubmit, busy: _busy, onPressed: _submit),
              ],
            ),
          ),
        ),
        const Gap(NxSpace.s2),
        Align(
          alignment: AlignmentDirectional.centerEnd,
          child: TextButton(onPressed: () => context.push('/forgot-password'), child: Text(l.loginForgot)),
        ),
        const Gap(NxSpace.s2),
        Wrap(
          alignment: WrapAlignment.center,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            Text(l.loginNoAccount, style: Theme.of(context).textTheme.bodyMedium),
            TextButton(onPressed: () => context.go('/signup'), child: Text(l.loginCreate)),
          ],
        ),
        Center(
          child: TextButton(onPressed: () => context.push('/verify-email'), child: Text(l.loginVerifyLink)),
        ),
      ],
    );
  }
}

/// Only same-app absolute paths are valid redirect targets.
String safeNext(String? next) => next != null && next.startsWith('/') && !next.startsWith('//') ? next : '/';
