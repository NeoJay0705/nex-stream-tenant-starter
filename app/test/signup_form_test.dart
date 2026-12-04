import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mocktail/mocktail.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/auth/signup_screen.dart';

import 'helpers/test_app.dart';

Finder _field(String label) => find.widgetWithText(TextFormField, label);

void main() {
  testWidgets('empty form shows required errors and does not call the API', (tester) async {
    final env = TestEnv();
    await pumpScreen(tester, const SignupScreen(), env);

    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();

    expect(find.text('This field is required.'), findsNWidgets(4));
    verifyNever(
      () => env.repo.signup(
        email: any(named: 'email'),
        password: any(named: 'password'),
        handle: any(named: 'handle'),
        displayName: any(named: 'displayName'),
        locale: any(named: 'locale'),
      ),
    );
  });

  testWidgets('invalid email, short password and bad handle show the field rules', (tester) async {
    final env = TestEnv();
    await pumpScreen(tester, const SignupScreen(), env);

    await tester.enterText(_field('Email'), 'not-an-email');
    await tester.enterText(_field('Password'), 'short');
    await tester.enterText(_field('Handle'), 'a!');
    await tester.enterText(_field('Display name'), 'x' * 51);
    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();

    expect(find.text('Enter a valid email address.'), findsOneWidget);
    expect(find.text('Use at least 8 characters.'), findsOneWidget);
    expect(find.text('Use 3–20 characters: a–z, 0–9 and _.'), findsOneWidget);
    expect(find.text('Use at most 50 characters.'), findsOneWidget);
  });

  testWidgets('a valid form calls signup with a lowercased handle and shows the inbox message', (tester) async {
    final env = TestEnv();
    when(
      () => env.repo.signup(
        email: any(named: 'email'),
        password: any(named: 'password'),
        handle: any(named: 'handle'),
        displayName: any(named: 'displayName'),
        locale: any(named: 'locale'),
      ),
    ).thenAnswer((_) async {});
    await pumpScreen(tester, const SignupScreen(), env);

    await tester.enterText(_field('Email'), 'new@example.com');
    await tester.enterText(_field('Password'), 'long-enough-1');
    await tester.enterText(_field('Handle'), 'NewUser_1');
    await tester.enterText(_field('Display name'), 'New User');
    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();

    verify(
      () => env.repo.signup(
        email: 'new@example.com',
        password: 'long-enough-1',
        handle: 'newuser_1',
        displayName: 'New User',
        locale: 'en',
      ),
    ).called(1);
    expect(find.text('Check your inbox'), findsOneWidget);
    expect(find.textContaining('new@example.com'), findsOneWidget);
  });

  testWidgets('a handle_taken problem is shown on the handle field', (tester) async {
    final env = TestEnv();
    when(
      () => env.repo.signup(
        email: any(named: 'email'),
        password: any(named: 'password'),
        handle: any(named: 'handle'),
        displayName: any(named: 'displayName'),
        locale: any(named: 'locale'),
      ),
    ).thenThrow(const ApiException(status: 409, code: 'handle_taken'));
    await pumpScreen(tester, const SignupScreen(), env);

    await tester.enterText(_field('Email'), 'new@example.com');
    await tester.enterText(_field('Password'), 'long-enough-1');
    await tester.enterText(_field('Handle'), 'streamer');
    await tester.enterText(_field('Display name'), 'New User');
    await tester.tap(find.text('Create account'));
    await tester.pumpAndSettle();

    expect(find.text('That handle is already taken.'), findsOneWidget);
  });
}
