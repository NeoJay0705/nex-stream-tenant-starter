import 'package:flutter_riverpod/flutter_riverpod.dart';

/// API origin, set with `--dart-define=API_BASE_URL=...` (design D12).
/// Emulator and device reach the mock through `adb reverse tcp:4010 tcp:4010`.
const String kApiBaseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'http://localhost:4010');

final apiBaseUrlProvider = Provider<String>((ref) => kApiBaseUrl);

/// Resolves a path of an API response (`/media/...`, relative to the API origin) to an absolute URL.
String resolveApiUrl(String base, String pathOrUrl) {
  final uri = Uri.parse(pathOrUrl);
  if (uri.hasScheme) return pathOrUrl;
  return Uri.parse(base).resolveUri(uri).toString();
}
