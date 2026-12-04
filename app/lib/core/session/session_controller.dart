import 'dart:async';

import 'package:api_client/api_client.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../api/api_providers.dart';
import 'auth_repository.dart';

/// The signed-in account: `AsyncData(null)` is a guest, loading is the start-up restore.
class SessionController extends AsyncNotifier<Me?> {
  AuthRepository get _repo => ref.read(authRepositoryProvider);

  @override
  Future<Me?> build() {
    ref.read(sessionTokenHolderProvider).onUnauthorized = () {
      // 401 on a request that carried the token: the session is gone (design D6).
      unawaited(_repo.clearSession());
      state = const AsyncData(null);
    };
    return _repo.restore();
  }

  Future<Me> login(String email, String password) async {
    final me = await _repo.login(email, password);
    state = AsyncData(me);
    return me;
  }

  /// [onSignedOut] runs just before the guest state is published (the UI leaves guarded pages first).
  Future<void> logout({void Function()? onSignedOut}) async {
    await _repo.logout();
    onSignedOut?.call();
    state = const AsyncData(null);
  }

  /// Forgets the session without calling the server: a password reset revoked every session there (design §3).
  Future<void> endLocalSession() async {
    await _repo.clearSession();
    state = const AsyncData(null);
  }

  /// Reloads the account (after verification, for example). A dead session turns into a guest.
  Future<void> refresh() async {
    final me = await _repo.getMe();
    state = AsyncData(me);
  }

  Future<void> updateDisplayName(String name) async {
    final me = await _repo.updateMe(displayName: name);
    state = AsyncData(me);
  }

  Future<void> deleteAccount(String password, {void Function()? onSignedOut}) async {
    await _repo.deleteAccount(password);
    onSignedOut?.call();
    state = const AsyncData(null);
  }

  /// Best effort `PATCH /me {locale}`: failures are ignored.
  Future<void> syncLocale(String tag) async {
    if (state.value == null) return;
    try {
      final me = await _repo.updateMe(locale: tag);
      if (state.value != null) state = AsyncData(me); // the user may have logged out meanwhile
    } on Object {
      // The language is already applied locally.
    }
  }
}

final sessionControllerProvider = AsyncNotifierProvider<SessionController, Me?>(SessionController.new);

/// Id of the signed-in account, null for a guest. Per-user state (own channel, stream key) depends on it, so it
/// never survives a logout or a switch of account.
final currentUserIdProvider = Provider<String?>(
  (ref) => ref.watch(sessionControllerProvider.select((s) => s.value?.id)),
);
