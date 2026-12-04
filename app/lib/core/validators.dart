import '../l10n/app_localizations.dart';

final RegExp _emailRe = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');
final RegExp _handleRe = RegExp(r'^[A-Za-z0-9_]{3,20}$');

bool isValidEmail(String v) => _emailRe.hasMatch(v.trim());
bool isValidHandle(String v) => _handleRe.hasMatch(v.trim());

/// Pulls the token out of a pasted mail link (`...?token=abc`) or returns the trimmed input.
String extractToken(String input) {
  final text = input.trim();
  final match = RegExp(r'[?&#]token=([^&#\s]+)').firstMatch(text);
  if (match != null) return Uri.decodeQueryComponent(match.group(1)!);
  return text;
}

/// Form validators with localized messages (same rules and texts as the web forms).
class Validators {
  const Validators(this.l);

  final AppLocalizations l;

  String? required(String? v) => (v == null || v.trim().isEmpty) ? l.commonRequired : null;

  String? email(String? v) {
    if (v == null || v.trim().isEmpty) return l.commonRequired;
    return isValidEmail(v) ? null : l.validEmail;
  }

  String? password(String? v) {
    if (v == null || v.isEmpty) return l.commonRequired;
    return v.length >= 8 ? null : l.validPasswordMin;
  }

  String? handle(String? v) {
    if (v == null || v.trim().isEmpty) return l.commonRequired;
    return isValidHandle(v) ? null : l.validHandle;
  }

  String? displayName(String? v) {
    if (v == null || v.trim().isEmpty) return l.commonRequired;
    return v.trim().length <= 50 ? null : l.validDisplayNameMax;
  }

  String? Function(String?) matches(String Function() other) =>
      (v) => v == other() ? null : l.validPasswordMatch;
}
