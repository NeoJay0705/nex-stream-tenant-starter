import 'dart:convert';
import 'dart:io';

import 'package:api_client/api_client.dart';
import 'package:nexlive/core/api/api_providers.dart';

/// Client of the mock server's dev routes (outside the contract, design D10) and of its operator API.
/// Plain `dart:io`, so it also runs inside the on-device integration tests.
class DevApi {
  DevApi(this.baseUrl);

  final String baseUrl;

  Future<dynamic> _request(String method, String path, [Object? body]) async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 5);
    try {
      final req = await client.openUrl(method, Uri.parse('$baseUrl$path'));
      if (body != null) {
        req.headers.contentType = ContentType.json;
        req.write(jsonEncode(body));
      }
      final res = await req.close();
      final text = await utf8.decodeStream(res);
      if (res.statusCode >= 300) throw StateError('$method $path -> ${res.statusCode} $text');
      return text.isEmpty ? null : jsonDecode(text);
    } finally {
      client.close(force: true);
    }
  }

  /// Restores the seed (accounts, channels, mailbox, clock).
  Future<void> reset() => _request('POST', '/dev/reset');

  Future<List<Map<String, dynamic>>> mailbox() async =>
      ((await _request('GET', '/dev/mailbox')) as List<dynamic>).cast<Map<String, dynamic>>();

  /// The newest mail of [kind] (`verify` or `reset`) to [email].
  Future<String> mailToken(String email, String kind) async =>
      (await mailbox()).lastWhere((m) => m['to'] == email && m['kind'] == kind)['token'] as String;

  /// `POST /dev/channels/{handle}/state` (`live`, `reconnecting` or `offline`).
  Future<void> setState(String handle, String state) =>
      _request('POST', '/dev/channels/${Uri.encodeComponent(handle)}/state', {'state': state});

  /// `{handle, status, viewer_count}` for every channel.
  Future<List<Map<String, dynamic>>> channels() async =>
      ((await _request('GET', '/dev/channels')) as List<dynamic>).cast<Map<String, dynamic>>();

  /// `{id, handle, state}` for every replay, newest first (`GET /dev/replays`).
  Future<List<Map<String, dynamic>>> replays() async =>
      ((await _request('GET', '/dev/replays')) as List<dynamic>).cast<Map<String, dynamic>>();

  /// `POST /dev/replays/{id}/state` (`ready` or `failed`).
  Future<void> setReplayState(String id, String state) =>
      _request('POST', '/dev/replays/${Uri.encodeComponent(id)}/state', {'state': state});

  /// A recorded broadcast of [handle]: live, 4 s of mock time, offline. Returns the id of the new replay (state
  /// `processing`), or null when none was made (the channel does not save replays).
  Future<String?> recordBroadcast(String handle) async {
    final before = {for (final r in await replays()) r['id'] as String};
    await setState(handle, 'live');
    await advanceClock(4);
    await setState(handle, 'offline');
    final created = (await replays()).where((r) => r['handle'] == handle && !before.contains(r['id']));
    return created.isEmpty ? null : created.single['id'] as String;
  }

  Future<void> advanceClock(int seconds) => _request('POST', '/dev/clock', {'advance_secs': seconds});

  /// Logs in as the seeded operator (token transport) and returns the generated operator client.
  Future<OperatorClient> operatorLogin({
    String email = 'operator@example.com',
    String password = 'Demo-Pass-1234',
  }) async {
    final holder = SessionTokenHolder();
    final dio = buildApiDio(baseUrl, holder);
    final response = await AuthApi(dio).login(
      loginRequest: LoginRequest(email: email, password: password, sessionTransport: SessionTransport.token),
    );
    holder.token = response.data!.token;
    return OperatorClient(OperatorApi(dio));
  }
}

/// Moderation calls of the operator API (the app has no operator UI; tests drive the effects through it).
class OperatorClient {
  OperatorClient(this._api);

  final OperatorApi _api;

  Future<AdminUser> find(String emailOrHandle) async {
    final list = (await _api.searchUsers(q: emailOrHandle)).data!.data;
    return list.single;
  }

  Future<AdminUser> disableChannel(String handle) async => (await _api.disableChannel(handle: handle)).data!;
  Future<AdminUser> enableChannel(String handle) async => (await _api.enableChannel(handle: handle)).data!;
  Future<AdminUser> suspend(String userId) async => (await _api.suspendUser(id: userId)).data!;
  Future<AdminUser> unsuspend(String userId) async => (await _api.unsuspendUser(id: userId)).data!;
}
