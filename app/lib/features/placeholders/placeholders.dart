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

/// Centered icon, title and body used by screens that arrive in T8.
class PlaceholderView extends StatelessWidget {
  const PlaceholderView({
    required this.icon,
    required this.title,
    required this.body,
    this.actions = const [],
    super.key,
  });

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

/// Home tab (T8 fills it).
class HomePlaceholder extends StatelessWidget {
  const HomePlaceholder({super.key});

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return PlaceholderView(icon: Icons.live_tv_outlined, title: l.homePlaceholderTitle, body: l.homePlaceholderBody);
  }
}

/// Creator tab (T8 fills it). Reached only by verified non-operators (router guard).
class CreatorPlaceholder extends StatelessWidget {
  const CreatorPlaceholder({super.key});

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return PlaceholderView(
      icon: Icons.videocam_outlined,
      title: l.creatorPlaceholderTitle,
      body: l.creatorPlaceholderBody,
    );
  }
}

/// Channel page `/@handle` (T8 fills it).
class ChannelPlaceholder extends StatelessWidget {
  const ChannelPlaceholder({required this.handle, super.key});

  final String handle;

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(),
      body: PlaceholderView(
        icon: Icons.ondemand_video_outlined,
        title: l.channelPlaceholderTitle(handle),
        body: l.channelPlaceholderBody,
      ),
    );
  }
}

class NotFoundScreen extends StatelessWidget {
  const NotFoundScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    return Scaffold(
      appBar: AppBar(title: const BrandMark(size: NxType.sizeXl), automaticallyImplyLeading: false),
      body: PlaceholderView(
        icon: Icons.search_off,
        title: l.notFoundTitle,
        body: l.notFoundBody,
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
    return PlaceholderView(
      icon: Icons.mark_email_unread_outlined,
      title: l.creatorVerifyTitle,
      body: l.creatorVerifyBody(me?.email ?? ''),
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
