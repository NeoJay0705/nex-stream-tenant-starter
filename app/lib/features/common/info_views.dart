import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/api_error.dart';
import '../../core/session/auth_repository.dart';
import '../../core/session/session_controller.dart';
import '../../theme/tokens.g.dart';
import '../../ui/l10n_x.dart';
import '../../ui/widgets.dart';

/// Centered icon, title, body and optional actions (not-found, verify prompt, channel states).
class InfoView extends StatelessWidget {
  const InfoView({required this.icon, required this.title, required this.body, this.actions = const [], super.key});

  final IconData icon;
  final String title;
  final String body;
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(NxSpace.s5),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 420),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Icon(icon, size: 48, color: NxColors.textFaint),
                const Gap(NxSpace.s4),
                Semantics(
                  header: true,
                  child: Text(title, textAlign: TextAlign.center, style: theme.textTheme.headlineSmall),
                ),
                const Gap(NxSpace.s2),
                Text(
                  body,
                  textAlign: TextAlign.center,
                  style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
                ),
                if (actions.isNotEmpty) ...[const Gap(NxSpace.s5), ...actions],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class NotFoundScreen extends StatelessWidget {
  const NotFoundScreen({this.title, this.body, super.key});

  /// Defaults to the generic "Page not found" texts.
  final String? title;
  final String? body;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: const BrandMark(size: NxType.sizeXl), automaticallyImplyLeading: false),
      body: InfoView(
        icon: Icons.search_off,
        title: title ?? l.notFoundTitle,
        body: body ?? l.notFoundBody,
        actions: [GradientButton(label: l.commonBackHome, onPressed: () => context.go('/'))],
      ),
    );
  }
}

/// Shown instead of the creator dashboard until the email is verified (P1).
class UnverifiedPrompt extends ConsumerStatefulWidget {
  const UnverifiedPrompt({super.key});

  @override
  ConsumerState<UnverifiedPrompt> createState() => _UnverifiedPromptState();
}

class _UnverifiedPromptState extends ConsumerState<UnverifiedPrompt> {
  bool _busy = false;
  String? _error;
  String? _notice;

  Future<void> _resend() async {
    final l = context.l10n;
    setState(() {
      _busy = true;
      _error = null;
      _notice = null;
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
    final Me? me = ref.watch(sessionControllerProvider).value;
    if (me == null) return const SizedBox.shrink(); // signed out: the router is leaving this page
    return InfoView(
      icon: Icons.mark_email_unread_outlined,
      title: l.creatorVerifyTitle,
      body: l.creatorVerifyBody(me.email),
      actions: [
        if (_error != null) ...[MessageBanner(_error!, kind: BannerKind.error), const Gap(NxSpace.s3)],
        if (_notice != null) ...[MessageBanner(_notice!, kind: BannerKind.success), const Gap(NxSpace.s3)],
        GradientButton(label: l.verifyResend, busy: _busy, onPressed: _resend),
        const Gap(NxSpace.s3),
        OutlinedButton(onPressed: () => context.push('/verify-email'), child: Text(l.verifySubmit)),
      ],
    );
  }
}
