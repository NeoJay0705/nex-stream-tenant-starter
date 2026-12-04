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

/// Verify the email with a pasted token (or a pasted mail link). Deep links are not in iteration 1.
class VerifyEmailScreen extends ConsumerStatefulWidget {
  const VerifyEmailScreen({this.token, super.key});

  final String? token;

  @override
  ConsumerState<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends ConsumerState<VerifyEmailScreen> {
  final _form = GlobalKey<FormState>();
  late final TextEditingController _token = TextEditingController(text: widget.token ?? '');
  bool _busy = false;
  bool _verified = false;
  String? _error;
  String? _notice;

  @override
  void dispose() {
    _token.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _error = null;
      _notice = null;
    });
    if (!_form.currentState!.validate()) return;
    final l = context.l10n;
    setState(() => _busy = true);
    try {
      await ref.read(authRepositoryProvider).verifyEmail(extractToken(_token.text));
      if (ref.read(sessionControllerProvider).value != null) {
        try {
          await ref.read(sessionControllerProvider.notifier).refresh();
        } on ApiException {
          // The verification itself worked; the account reloads on the next start.
        }
      }
      if (!mounted) return;
      setState(() => _verified = true);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = e.code == 'token_invalid' ? l.verifyFailedBody : localizeError(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _resend() async {
    final l = context.l10n;
    setState(() {
      _error = null;
      _notice = null;
      _busy = true;
    });
    try {
      await ref.read(authRepositoryProvider).resendVerification();
      if (mounted) setState(() => _notice = l.verifyResent);
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = localizeError(l, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final loggedIn = ref.watch(sessionControllerProvider).value != null;
    if (_verified) {
      return AuthCard(
        title: l.verifySuccessTitle,
        children: [
          MessageBanner(l.verifySuccessBody, kind: BannerKind.success),
          const Gap(NxSpace.s4),
          GradientButton(
            label: loggedIn ? l.verifyToChannel : l.signupGoLogin,
            onPressed: () => context.go(loggedIn ? '/creator' : '/login'),
          ),
        ],
      );
    }
    return AuthCard(
      title: l.verifyTitle,
      subtitle: l.verifySubtitle,
      children: [
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s4)],
        if (_notice != null) ...[MessageBanner(_notice!, kind: BannerKind.success), const Gap(NxSpace.s4)],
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
                textInputAction: TextInputAction.done,
                validator: (v) => (v == null || extractToken(v).isEmpty) ? l.commonRequired : null,
                onFieldSubmitted: (_) => _submit(),
                decoration: InputDecoration(labelText: l.verifyTokenLabel, helperText: l.verifyTokenHint),
              ),
              const Gap(NxSpace.s5),
              GradientButton(label: l.verifySubmit, busy: _busy, onPressed: _submit),
            ],
          ),
        ),
        const Gap(NxSpace.s4),
        if (loggedIn)
          OutlinedButton(onPressed: _busy ? null : _resend, child: Text(l.verifyResend))
        else
          Text(l.verifyLoginToResend, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
        if (!loggedIn)
          Center(
            child: TextButton(onPressed: () => context.go('/login'), child: Text(l.navLogin)),
          ),
      ],
    );
  }
}
