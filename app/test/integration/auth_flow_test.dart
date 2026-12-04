@Tags(['integration'])
library;

import 'dart:io';

import 'package:api_client/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api/api_providers.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/core/config.dart';
import 'package:nexlive/core/key_value_store.dart';
import 'package:nexlive/core/session/auth_repository.dart';
import 'package:nexlive/core/session/session_controller.dart';

import 'mock_server.dart';

/// Host integration test (Linux host, no emulator): the app's own auth layer and the generated client
/// against a real mock server (port 4011). Flow: sign up → mailbox token → verify → log in (token
/// transport) → GET /me → log out → GET /me is 401.
void main() {
  late MockServer mock;
  late MemoryKeyValueStore store;
  late ProviderContainer container;

  setUpAll(() async {
    // `flutter test` installs an HttpOverrides that blocks real sockets in widget tests; this is a plain test.
    HttpOverrides.global = null;
    mock = await MockServer.start();
  });

  tearDownAll(() async {
    await mock.stop();
  });

  setUp(() async {
    await mock.reset();
    store = MemoryKeyValueStore();
    container = ProviderContainer(
      retry: (_, _) => null,
      overrides: [apiBaseUrlProvider.overrideWithValue(mock.baseUrl), keyValueStoreProvider.overrideWithValue(store)],
    );
    addTearDown(container.dispose);
  });

  const email = 'host-flow@example.com';
  const password = 'Host-Flow-Pass-1';

  Future<String> mailToken(String kind) async {
    final mail = (await mock.mailbox()).lastWhere((m) => m['to'] == email && m['kind'] == kind);
    return mail['token'] as String;
  }

  test('sign up → verify via mailbox token → log in → /me verified → log out → /me 401', () async {
    final repo = container.read(authRepositoryProvider);
    final session = container.read(sessionControllerProvider.notifier);

    // Fresh start: no stored token, the session resolves to a guest.
    expect(await container.read(sessionControllerProvider.future), isNull);

    // 1. Sign up (no session is created).
    await repo.signup(email: email, password: password, handle: 'hostflow', displayName: 'Host Flow', locale: 'en');
    expect(container.read(sessionControllerProvider).value, isNull);
    expect(store.values[StoreKeys.sessionToken], isNull);

    // 2. The verification token comes from the dev mailbox (the mail link carries the same token).
    final mail = (await mock.mailbox()).lastWhere((m) => m['to'] == email && m['kind'] == 'verify');
    final token = mail['token'] as String;
    expect(token, isNotEmpty);
    expect(mail['link'] as String, contains(token));

    // 3. Verify (needs no session). A wrong token is token_invalid.
    await expectLater(
      repo.verifyEmail('not-a-real-token'),
      throwsA(isA<ApiException>().having((e) => e.code, 'code', 'token_invalid')),
    );
    await repo.verifyEmail(token);
    // Single use.
    await expectLater(
      repo.verifyEmail(token),
      throwsA(isA<ApiException>().having((e) => e.code, 'code', 'token_invalid')),
    );

    // 4. Log in with the token transport: the token is stored securely and the account is loaded.
    final loggedIn = await session.login(email, password);
    expect(loggedIn.email, email);
    final stored = store.values[StoreKeys.sessionToken];
    expect(stored, isNotNull);
    expect(container.read(sessionTokenHolderProvider).token, stored);

    // 5. GET /me through the authenticated client.
    final me = await repo.getMe();
    expect(me.emailVerified, isTrue);
    expect(me.handle, 'hostflow');
    expect(me.displayName, 'Host Flow');
    expect(container.read(sessionControllerProvider).value?.emailVerified, isTrue);

    // A restart restores the session from the stored token.
    final restarted = ProviderContainer(
      retry: (_, _) => null,
      overrides: [apiBaseUrlProvider.overrideWithValue(mock.baseUrl), keyValueStoreProvider.overrideWithValue(store)],
    );
    addTearDown(restarted.dispose);
    expect((await restarted.read(sessionControllerProvider.future))?.email, email);

    // 6. Log out: the token is forgotten locally ...
    await session.logout();
    expect(container.read(sessionControllerProvider).value, isNull);
    expect(store.values[StoreKeys.sessionToken], isNull);
    expect(container.read(sessionTokenHolderProvider).token, isNull);

    // 7. ... GET /me without a token is 401 ...
    await expectLater(repo.getMe(), throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)));
    // ... and the revoked token itself is refused by the server (generated client, old token).
    final oldHolder = SessionTokenHolder()..token = stored;
    final revoked = MeApi(buildApiDio(mock.baseUrl, oldHolder));
    await expectLater(
      revoked.getMe(),
      throwsA(isA<DioException>().having((e) => e.response?.statusCode, 'status', 401)),
    );
  });

  test('login before verification works and /me is unverified (P1); wrong password is invalid_credentials', () async {
    final repo = container.read(authRepositoryProvider);
    await repo.signup(email: email, password: password, handle: 'hostflow2', displayName: 'Host Flow', locale: 'zh-TW');

    await expectLater(
      repo.login(email, 'wrong-password-1'),
      throwsA(isA<ApiException>().having((e) => e.code, 'code', 'invalid_credentials')),
    );
    expect(store.values[StoreKeys.sessionToken], isNull);

    final me = await repo.login(email, password);
    expect(me.emailVerified, isFalse);
    expect(me.locale, 'zh-TW');

    // Resend needs the session, then the verification works.
    await repo.resendVerification();
    await repo.verifyEmail(await mailToken('verify'));
    expect((await repo.getMe()).emailVerified, isTrue);
  });

  test('a revoked session turns the app into a guest (401 → clear session)', () async {
    final repo = container.read(authRepositoryProvider);
    final session = container.read(sessionControllerProvider.notifier);
    await container.read(sessionControllerProvider.future);

    await repo.signup(email: email, password: password, handle: 'hostflow3', displayName: 'Host Flow', locale: 'en');
    await repo.verifyEmail(await mailToken('verify'));
    await session.login(email, password);
    expect(container.read(sessionControllerProvider).value, isNotNull);

    // Another device ends all sessions: a password reset revokes them all.
    final other = ProviderContainer(
      retry: (_, _) => null,
      overrides: [
        apiBaseUrlProvider.overrideWithValue(mock.baseUrl),
        keyValueStoreProvider.overrideWithValue(MemoryKeyValueStore()),
      ],
    );
    addTearDown(other.dispose);
    final otherRepo = other.read(authRepositoryProvider);
    await otherRepo.requestPasswordReset(email);
    await otherRepo.confirmPasswordReset(await mailToken('reset'), 'Brand-New-Pass-1');

    await expectLater(repo.getMe(), throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)));
    expect(container.read(sessionControllerProvider).value, isNull);
    expect(store.values[StoreKeys.sessionToken], isNull);

    // The new password works.
    expect((await session.login(email, 'Brand-New-Pass-1')).email, email);
  });
}
