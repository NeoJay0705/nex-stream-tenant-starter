import 'dart:ui';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'key_value_store.dart';
import 'session/session_controller.dart';

const Locale kLocaleEn = Locale('en');
const Locale kLocaleZhTw = Locale('zh', 'TW');
const List<Locale> kSupportedLocales = [kLocaleZhTw, kLocaleEn];

/// API / storage tag of a supported locale: `zh-TW` or `en`.
String localeTag(Locale locale) => locale.languageCode == 'zh' ? 'zh-TW' : 'en';

/// Parses a stored tag; null for anything unknown.
Locale? localeFromTag(String? tag) => switch (tag) {
  'en' => kLocaleEn,
  'zh-TW' => kLocaleZhTw,
  _ => null,
};

/// Device locales (in order of preference) → supported locale: `zh*` → zh_TW, `en*` → en, else en (design §8).
Locale resolveDeviceLocale(Iterable<Locale>? deviceLocales) {
  for (final l in deviceLocales ?? const <Locale>[]) {
    if (l.languageCode == 'zh') return kLocaleZhTw;
    if (l.languageCode == 'en') return kLocaleEn;
  }
  return kLocaleEn;
}

/// Saved preference read before `runApp` (null: follow the device).
final initialLocalePreferenceProvider = Provider<Locale?>((ref) => null);

Future<Locale?> loadSavedLocale(KeyValueStore store) async => localeFromTag(await store.read(StoreKeys.locale));

/// The saved language preference; null follows the device locale.
class LocalePreference extends Notifier<Locale?> {
  @override
  Locale? build() => ref.watch(initialLocalePreferenceProvider);

  Future<void> set(Locale? locale) async {
    state = locale;
    final store = ref.read(keyValueStoreProvider);
    if (locale == null) {
      await store.delete(StoreKeys.locale);
    } else {
      await store.write(StoreKeys.locale, localeTag(locale));
      await ref.read(sessionControllerProvider.notifier).syncLocale(localeTag(locale));
    }
  }
}

final localePreferenceProvider = NotifierProvider<LocalePreference, Locale?>(LocalePreference.new);

/// Locale used at sign-up: the saved preference, else the device locale.
Locale effectiveLocale(Locale? preference, Locale device) => preference ?? resolveDeviceLocale([device]);
