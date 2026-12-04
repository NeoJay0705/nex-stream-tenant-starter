import 'package:intl/intl.dart';

import '../l10n/app_localizations.dart';

/// Compact viewer counts like the web: 1840 → "1,840", 12000 → "1.2K" (en) / "1.2萬" (zh_TW).
String formatCount(int n, String locale) {
  final format = n >= 10000
      ? (NumberFormat.compact(locale: locale)..maximumFractionDigits = 1)
      : NumberFormat.decimalPattern(locale);
  return format.format(n);
}

/// `HH:MM:SS`; negative spans (clock skew) show as zero.
String formatDuration(Duration d) {
  final total = d.isNegative ? 0 : d.inSeconds;
  String pad(int n) => n.toString().padLeft(2, '0');
  return '${pad(total ~/ 3600)}:${pad((total % 3600) ~/ 60)}:${pad(total % 60)}';
}

/// Clock text of a span in seconds like the web: `12:03`, or `1:02:03` from one hour; negative → `0:00`.
String formatClock(int secs) {
  final total = secs < 0 ? 0 : secs;
  String pad(int n) => n.toString().padLeft(2, '0');
  final h = total ~/ 3600;
  final m = (total % 3600) ~/ 60;
  return h > 0 ? '$h:${pad(m)}:${pad(total % 60)}' : '$m:${pad(total % 60)}';
}

/// The channel title, or the localized default ("NAME's live", P13).
String channelTitle(AppLocalizations l, {required String? title, required String displayName}) =>
    (title != null && title.trim().isNotEmpty) ? title : l.homeDefaultTitle(displayName);
