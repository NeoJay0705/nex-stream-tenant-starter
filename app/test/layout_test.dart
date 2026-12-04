import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import 'package:nexlive/core/locale.dart';

import 'helpers/test_app.dart';

/// Small phone (360×640): no overflow on the account screens in both languages.
void main() {
  const phone = Size(360, 640);

  for (final locale in [kLocaleEn, kLocaleZhTw]) {
    final tag = localeTag(locale);

    testWidgets('[$tag] guest screens fit 360 px', (tester) async {
      await pumpApp(tester, TestEnv(), initialLocale: locale, size: phone);
      for (final path in ['/login', '/signup', '/forgot-password', '/reset-password', '/verify-email']) {
        // Navigate through the router of the running app.
        final context = tester.element(find.byType(Scaffold).first);
        GoRouter.of(context).go(path);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: path);
      }
    });

    testWidgets('[$tag] signed-in screens fit 360 px', (tester) async {
      await pumpApp(
        tester,
        TestEnv(me: fakeMe(verified: false)),
        initialLocale: locale,
        size: phone,
      );
      for (final path in ['/', '/creator', '/settings']) {
        final context = tester.element(find.byType(Scaffold).first);
        GoRouter.of(context).go(path);
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull, reason: path);
      }
    });
  }
}
