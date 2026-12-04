import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nexlive/routing/router.dart';

import 'helpers/test_app.dart';

void main() {
  testWidgets('a guest opening My channel lands on the login screen', (tester) async {
    await pumpApp(tester, TestEnv());
    await tester.tap(find.text('My channel'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome back'), findsOneWidget);
  });

  testWidgets('a guest opening Settings lands on the login screen', (tester) async {
    await pumpApp(tester, TestEnv());
    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();
    expect(find.text('Welcome back'), findsOneWidget);
  });

  testWidgets('an unverified user sees the verify prompt and can resend', (tester) async {
    final env = TestEnv(me: fakeMe(verified: false));
    when(() => env.repo.resendVerification()).thenAnswer((_) async {});
    await pumpApp(tester, env);

    await tester.tap(find.text('My channel'));
    await tester.pumpAndSettle();
    expect(find.text('Verify your email to unlock your channel'), findsOneWidget);

    await tester.tap(find.text('Resend verification email'));
    await tester.pumpAndSettle();
    verify(() => env.repo.resendVerification()).called(1);
    expect(find.text('A new verification email is on its way.'), findsOneWidget);
  });

  testWidgets('a verified user reaches the creator dashboard', (tester) async {
    await pumpApp(tester, TestEnv(me: fakeMe()));
    await tester.tap(find.text('My channel'));
    await tester.pumpAndSettle();
    expect(find.text('Creator dashboard'), findsOneWidget);
  });

  testWidgets('an operator has no creator entry and is sent home from /creator', (tester) async {
    await pumpApp(tester, TestEnv(me: fakeMe(role: Role.operator_)));
    expect(find.text('My channel'), findsNothing);
    expect(find.text('Home'), findsWidgets);
    expect(find.text('Settings'), findsOneWidget);
    expect(guardRedirect(fakeMe(role: Role.operator_), Uri.parse('/creator/settings')), '/');
  });
}
