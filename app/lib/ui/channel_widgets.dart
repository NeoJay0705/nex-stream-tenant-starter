import 'package:api_client/api_client.dart';
import 'package:material_ui/material_ui.dart';

import '../l10n/app_localizations.dart';
import '../theme/tokens.g.dart';
import 'format.dart';
import 'l10n_x.dart';

enum BadgeStatus { live, reconnecting, offline, disabled }

BadgeStatus badgeOf(PublicChannelStatus s) => switch (s) {
  PublicChannelStatus.live => BadgeStatus.live,
  PublicChannelStatus.reconnecting => BadgeStatus.reconnecting,
  PublicChannelStatus.offline => BadgeStatus.offline,
  PublicChannelStatus.disabled => BadgeStatus.disabled,
};

/// LIVE pill with a soft pulsing dot; calmer tones for the other statuses.
class LiveBadge extends StatefulWidget {
  const LiveBadge({required this.status, super.key});

  final BadgeStatus status;

  @override
  State<LiveBadge> createState() => _LiveBadgeState();
}

class _LiveBadgeState extends State<LiveBadge> with SingleTickerProviderStateMixin {
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1400),
  );

  @override
  void dispose() {
    _pulse.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = context.l10n;
    final status = widget.status;
    final (label, color, filled) = switch (status) {
      BadgeStatus.live => (l.statusLive, NxColors.live, true),
      BadgeStatus.reconnecting => (l.statusReconnecting, NxColors.warning, false),
      BadgeStatus.offline => (l.statusOffline, NxColors.textMuted, false),
      BadgeStatus.disabled => (l.statusDisabled, NxColors.danger, false),
    };
    // The pulse follows the platform "reduce motion" setting (and stays still in widget tests that disable animations).
    final animate = status == BadgeStatus.live && !MediaQuery.disableAnimationsOf(context);
    if (animate && !_pulse.isAnimating) {
      _pulse.repeat(reverse: true);
    } else if (!animate && _pulse.isAnimating) {
      _pulse.stop();
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: filled ? color : Colors.black.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(NxRadius.pill),
        border: filled ? null : Border.all(color: color.withValues(alpha: 0.6)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          FadeTransition(
            opacity: Tween<double>(begin: 1, end: 0.35).animate(_pulse),
            child: Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(shape: BoxShape.circle, color: filled ? Colors.white : color),
            ),
          ),
          const SizedBox(width: 6),
          Text(
            label,
            style: TextStyle(
              fontSize: NxType.sizeXs,
              fontWeight: NxType.weightBold,
              letterSpacing: NxType.sizeXs * NxType.trackingWide,
              color: filled ? Colors.white : color,
            ),
          ),
        ],
      ),
    );
  }
}

/// Eye icon and a compact viewer count.
class ViewerCount extends StatelessWidget {
  const ViewerCount({required this.count, this.color = NxColors.text, this.size = NxType.sizeSm, super.key});

  final int count;
  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    final AppLocalizations l = context.l10n;
    final text = formatCount(count, Localizations.localeOf(context).toString());
    return Semantics(
      label: l.commonViewersAria(text),
      excludeSemantics: true,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.remove_red_eye_outlined, size: size + 2, color: color),
          const SizedBox(width: 6),
          Text(
            text,
            style: TextStyle(fontSize: size, fontWeight: NxType.weightSemibold, color: color),
          ),
        ],
      ),
    );
  }
}
