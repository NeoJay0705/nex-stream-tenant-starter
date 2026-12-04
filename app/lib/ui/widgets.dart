import 'package:material_ui/material_ui.dart';

import '../l10n/app_localizations.dart';
import '../theme/tokens.g.dart';

/// Accent-gradient primary button with a busy state.
class GradientButton extends StatelessWidget {
  const GradientButton({required this.label, required this.onPressed, this.busy = false, super.key});

  final String label;
  final VoidCallback? onPressed;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null && !busy;
    return Semantics(
      button: true,
      enabled: enabled,
      label: label,
      excludeSemantics: true,
      child: Opacity(
        opacity: onPressed == null ? 0.5 : 1,
        child: DecoratedBox(
          decoration: BoxDecoration(gradient: NxGradients.accent, borderRadius: BorderRadius.circular(NxRadius.md)),
          child: Material(
            type: MaterialType.transparency,
            child: InkWell(
              borderRadius: BorderRadius.circular(NxRadius.md),
              onTap: enabled ? onPressed : null,
              child: ConstrainedBox(
                constraints: const BoxConstraints(minHeight: 48),
                child: Center(
                  child: busy
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2, color: NxColors.onAccent),
                        )
                      : Text(label, style: Theme.of(context).textTheme.labelLarge!.copyWith(color: NxColors.onAccent)),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// "Nexlive" wordmark with the accent gradient.
class BrandMark extends StatelessWidget {
  const BrandMark({this.size = NxType.size2xl, super.key});

  final double size;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return ShaderMask(
      blendMode: BlendMode.srcIn,
      shaderCallback: (rect) => NxGradients.accent.createShader(rect),
      child: Text(
        l.brand,
        style: Theme.of(context).textTheme.headlineMedium!.copyWith(fontSize: size, fontWeight: NxType.weightExtrabold),
      ),
    );
  }
}

enum BannerKind { error, success, info }

/// Inline message (announced to screen readers).
class MessageBanner extends StatelessWidget {
  const MessageBanner(this.message, {this.kind = BannerKind.info, super.key});

  final String message;
  final BannerKind kind;

  @override
  Widget build(BuildContext context) {
    final color = switch (kind) {
      BannerKind.error => NxColors.danger,
      BannerKind.success => NxColors.success,
      BannerKind.info => NxColors.accentTo,
    };
    final icon = switch (kind) {
      BannerKind.error => Icons.error_outline,
      BannerKind.success => Icons.check_circle_outline,
      BannerKind.info => Icons.info_outline,
    };
    return Semantics(
      liveRegion: true,
      container: true,
      child: Container(
        padding: const EdgeInsets.all(NxSpace.s3),
        decoration: BoxDecoration(
          color: color.withValues(alpha: 0.12),
          borderRadius: BorderRadius.circular(NxRadius.md),
          border: Border.all(color: color.withValues(alpha: 0.4)),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: color, size: 20),
            const SizedBox(width: NxSpace.s2),
            Expanded(child: Text(message, style: Theme.of(context).textTheme.bodyMedium)),
          ],
        ),
      ),
    );
  }
}

/// Text field with a show / hide toggle.
class PasswordField extends StatefulWidget {
  const PasswordField({
    required this.controller,
    required this.label,
    this.helper,
    this.validator,
    this.errorText,
    this.textInputAction,
    this.onSubmitted,
    this.autofillHints = const [AutofillHints.password],
    super.key,
  });

  final TextEditingController controller;
  final String label;
  final String? helper;
  final String? Function(String?)? validator;
  final String? errorText;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onSubmitted;
  final Iterable<String> autofillHints;

  @override
  State<PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<PasswordField> {
  bool _hidden = true;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context);
    return TextFormField(
      controller: widget.controller,
      obscureText: _hidden,
      validator: widget.validator,
      textInputAction: widget.textInputAction,
      onFieldSubmitted: widget.onSubmitted,
      autofillHints: widget.autofillHints,
      enableSuggestions: false,
      autocorrect: false,
      decoration: InputDecoration(
        labelText: widget.label,
        helperText: widget.helper,
        errorText: widget.errorText,
        suffixIcon: IconButton(
          tooltip: _hidden ? l.commonShow : l.commonHide,
          icon: Icon(_hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined),
          onPressed: () => setState(() => _hidden = !_hidden),
        ),
      ),
    );
  }
}

/// Centered, scrollable card for the account screens.
class AuthCard extends StatelessWidget {
  const AuthCard({required this.title, this.subtitle, required this.children, this.showBack = true, super.key});

  final String title;
  final String? subtitle;
  final List<Widget> children;
  final bool showBack;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final canPop = Navigator.of(context).canPop();
    return Scaffold(
      appBar: AppBar(
        automaticallyImplyLeading: showBack && canPop,
        title: const BrandMark(size: NxType.sizeXl),
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(NxSpace.s4),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(NxSpace.s5),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Semantics(header: true, child: Text(title, style: theme.textTheme.headlineMedium)),
                      if (subtitle != null) ...[
                        const SizedBox(height: NxSpace.s2),
                        Text(subtitle!, style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted)),
                      ],
                      const SizedBox(height: NxSpace.s5),
                      ...children,
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Vertical gap helper.
class Gap extends StatelessWidget {
  const Gap(this.size, {super.key});

  final double size;

  @override
  Widget build(BuildContext context) => SizedBox(height: size, width: size);
}
