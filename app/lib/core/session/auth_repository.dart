import 'package:api_client/api_client.dart';
import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_providers.dart';
import '../api_error.dart';
import '../key_value_store.dart';

/// Auth and account calls of the generated client plus the session token (design D6, D12).
/// Every failure is an [ApiException].
class AuthRepository {
  AuthRepository({required this.auth, required this.me, required this.store, required this.holder});

  final AuthApi auth;
  final MeApi me;
  final KeyValueStore store;
  final SessionTokenHolder holder;

  Future<T> _call<T>(Future<T> Function() fn) async {
    try {
      return await fn();
    } on DioException catch (e) {
      throw ApiException.fromDio(e);
    }
  }

  Future<void> signup({
    required String email,
    required String password,
    required String handle,
    required String displayName,
    required String locale,
  }) => _call(
    () => auth.signup(
      signupRequest: SignupRequest(
        email: email,
        password: password,
        handle: handle,
        displayName: displayName,
        locale: locale,
      ),
    ),
  );

  Future<void> verifyEmail(String token) => _call(() => auth.verifyEmail(tokenRequest: TokenRequest(token: token)));

  /// Needs a session.
  Future<void> resendVerification() => _call(() => auth.resendVerification());

  /// Logs in with `session_transport: token`, keeps the token in secure storage and returns the account.
  Future<Me> login(String email, String password) async {
    final response = await _call(
      () => auth.login(
        loginRequest: LoginRequest(email: email, password: password, sessionTransport: SessionTransport.token),
      ),
    );
    final token = response.data?.token;
    if (token == null || token.isEmpty) {
      throw const ApiException(status: 200, code: 'missing_token');
    }
    holder.token = token;
    await store.write(StoreKeys.sessionToken, token);
    try {
      return await getMe();
    } on Object {
      await clearSession();
      rethrow;
    }
  }

  Future<Me> getMe() async => (await _call(() => me.getMe())).data!;

  /// Loads the account of the stored token; null when there is none or it is no longer valid.
  Future<Me?> restore() async {
    final token = holder.token ?? await store.read(StoreKeys.sessionToken);
    if (token == null || token.isEmpty) return null;
    holder.token = token;
    try {
      return await getMe();
    } on ApiException catch (e) {
      if (e.isUnauthorized) {
        await clearSession();
        return null;
      }
      rethrow;
    }
  }

  /// Ends the session on the server (best effort) and forgets the token.
  Future<void> logout() async {
    try {
      await _call(() => auth.logout());
    } on ApiException {
      // The token is dropped locally in any case.
    }
    await clearSession();
  }

  Future<void> clearSession() async {
    holder.token = null;
    await store.delete(StoreKeys.sessionToken);
  }

  Future<void> requestPasswordReset(String email) =>
      _call(() => auth.requestPasswordReset(passwordResetRequest: PasswordResetRequest(email: email)));

  Future<void> confirmPasswordReset(String token, String password) => _call(
    () => auth.confirmPasswordReset(
      passwordResetConfirmRequest: PasswordResetConfirmRequest(token: token, password: password),
    ),
  );

  Future<Me> updateMe({String? displayName, String? locale}) async => (await _call(
    () => me.updateMe(
      updateMeRequest: UpdateMeRequest(displayName: displayName, locale: locale),
    ),
  )).data!;

  Future<void> changePassword(String current, String next) => _call(
    () => me.changePassword(
      changePasswordRequest: ChangePasswordRequest(currentPassword: current, newPassword: next),
    ),
  );

  /// Deletes the account and forgets the token.
  Future<void> deleteAccount(String password) async {
    await _call(() => me.deleteAccount(deleteAccountRequest: DeleteAccountRequest(password: password)));
    await clearSession();
  }
}

final authRepositoryProvider = Provider<AuthRepository>(
  (ref) => AuthRepository(
    auth: ref.watch(authApiProvider),
    me: ref.watch(meApiProvider),
    store: ref.watch(keyValueStoreProvider),
    holder: ref.watch(sessionTokenHolderProvider),
  ),
);
