import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/key_value_store.dart';
import 'package:nexlive/core/locale.dart';

import 'helpers/test_app.dart';

void main() {
  group('device locale resolution', () {
    test('zh* maps to zh_TW', () {
      expect(resolveDeviceLocale([const Locale('zh', 'TW')]), kLocaleZhTw);
      expect(resolveDeviceLocale([const Locale('zh', 'CN')]), kLocaleZhTw);
      expect(resolveDeviceLocale([const Locale.fromSubtags(languageCode: 'zh', scriptCode: 'Hant')]), kLocaleZhTw);
    });

    test('en and anything else falls back to en', () {
      expect(resolveDeviceLocale([const Locale('en', 'US')]), kLocaleEn);
      expect(resolveDeviceLocale([const Locale('ja', 'JP')]), kLocaleEn);
      expect(resolveDeviceLocale(const []), kLocaleEn);
      expect(resolveDeviceLocale(null), kLocaleEn);
    });

    test('the first supported device locale wins', () {
      expect(resolveDeviceLocale([const Locale('ja'), const Locale('zh', 'TW'), const Locale('en')]), kLocaleZhTw);
    });

    test('tags round trip and unknown tags are ignored', () {
      expect(localeTag(kLocaleZhTw), 'zh-TW');
      expect(localeTag(kLocaleEn), 'en');
      expect(localeFromTag('zh-TW'), kLocaleZhTw);
      expect(localeFromTag('en'), kLocaleEn);
      expect(localeFromTag('fr'), isNull);
      expect(localeFromTag(null), isNull);
    });

    test('a saved preference is read from the store', () async {
      final store = MemoryKeyValueStore()..values[StoreKeys.locale] = 'zh-TW';
      expect(await loadSavedLocale(store), kLocaleZhTw);
    });
  });

  testWidgets('settings: switching the language changes the UI and is saved', (tester) async {
    final env = TestEnv(me: fakeMe());
    await pumpApp(tester, env);

    await tester.tap(find.text('Settings').last); // bottom navigation
    await tester.pumpAndSettle();
    expect(find.text('Manage your profile, language and security.'), findsOneWidget);

    await tester.tap(find.text('繁體中文'));
    await tester.pumpAndSettle();
    expect(find.text('管理你的個人資料、語言與安全性。'), findsOneWidget);
    expect(find.text('Manage your profile, language and security.'), findsNothing);
    expect(env.store.values[StoreKeys.locale], 'zh-TW');

    await tester.tap(find.text('English'));
    await tester.pumpAndSettle();
    expect(find.text('Manage your profile, language and security.'), findsOneWidget);
    expect(env.store.values[StoreKeys.locale], 'en');

    await tester.tap(find.text('Follow device language'));
    await tester.pumpAndSettle();
    expect(env.store.values.containsKey(StoreKeys.locale), isFalse);
  });

  testWidgets('a saved zh-TW preference starts the app in Traditional Chinese', (tester) async {
    final env = TestEnv();
    await pumpApp(tester, env, initialLocale: kLocaleZhTw);
    expect(find.text('登入'), findsOneWidget);
    expect(find.text('Log in'), findsNothing);
  });
}
