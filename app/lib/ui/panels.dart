import 'package:material_ui/material_ui.dart';

import '../theme/tokens.g.dart';
import 'widgets.dart';

/// Rounded surface with a hairline border (cards of the creator pages, empty states).
class Panel extends StatelessWidget {
  const Panel({
    required this.child,
    this.padding = const EdgeInsets.all(NxSpace.s4),
    this.color,
    this.borderColor,
    super.key,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final Color? color;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: padding,
      decoration: BoxDecoration(
        color: color ?? NxColors.surface,
        borderRadius: BorderRadius.circular(NxRadius.lg),
        border: Border.all(color: borderColor ?? NxColors.border),
      ),
      child: child,
    );
  }
}

/// Centered icon, title, text and an optional action inside a [Panel].
class EmptyState extends StatelessWidget {
  const EmptyState({required this.icon, required this.title, this.body, this.action, super.key});

  final IconData icon;
  final String title;
  final String? body;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Panel(
      padding: const EdgeInsets.symmetric(horizontal: NxSpace.s5, vertical: NxSpace.s7),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 36, color: NxColors.textFaint),
          const Gap(NxSpace.s3),
          Semantics(
            header: true,
            child: Text(title, textAlign: TextAlign.center, style: theme.textTheme.titleMedium),
          ),
          if (body != null) ...[
            const Gap(NxSpace.s2),
            Text(
              body!,
              textAlign: TextAlign.center,
              style: theme.textTheme.bodyMedium!.copyWith(color: NxColors.textMuted),
            ),
          ],
          if (action != null) ...[const Gap(NxSpace.s4), action!],
        ],
      ),
    );
  }
}

/// A grey block shown while data loads.
class SkeletonBox extends StatelessWidget {
  const SkeletonBox({this.height, this.width, this.radius = NxRadius.md, super.key});

  final double? height;
  final double? width;
  final double radius;

  @override
  Widget build(BuildContext context) => Container(
    height: height,
    width: width,
    decoration: BoxDecoration(color: NxColors.surfaceRaised, borderRadius: BorderRadius.circular(radius)),
  );
}
