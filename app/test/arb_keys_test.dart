import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

Map<String, dynamic> _load(String name) =>
    jsonDecode(File('lib/l10n/$name').readAsStringSync()) as Map<String, dynamic>;

Set<String> _messageKeys(Map<String, dynamic> arb) => arb.keys.where((k) => !k.startsWith('@')).toSet();

Set<String> _placeholders(String text) => RegExp(r'\{(\w+)\}').allMatches(text).map((m) => m.group(1)!).toSet();

void main() {
  final en = _load('app_en.arb');
  final zh = _load('app_zh_TW.arb');

  test('app_en.arb and app_zh_TW.arb have the same message keys', () {
    final enKeys = _messageKeys(en);
    final zhKeys = _messageKeys(zh);
    expect(enKeys.difference(zhKeys), isEmpty, reason: 'missing in zh_TW');
    expect(zhKeys.difference(enKeys), isEmpty, reason: 'missing in en');
  });

  test('both files use the same {placeholders} per key and no message is empty', () {
    for (final key in _messageKeys(en)) {
      expect(en[key], isA<String>(), reason: key);
      expect((en[key] as String).trim(), isNotEmpty, reason: 'en $key is empty');
      expect((zh[key] as String).trim(), isNotEmpty, reason: 'zh_TW $key is empty');
      expect(_placeholders(zh[key] as String), _placeholders(en[key] as String), reason: 'placeholders of $key');
    }
  });

  test('locales are declared', () {
    expect(en['@@locale'], 'en');
    expect(zh['@@locale'], 'zh_TW');
  });
}
