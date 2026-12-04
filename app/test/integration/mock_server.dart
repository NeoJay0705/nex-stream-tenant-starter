import 'dart:async';
import 'dart:convert';
import 'dart:io';

/// The mock server of `mock-server/` for host tests: started by the test on port 4011 (or reused
/// when `MOCK_BASE_URL` is set, e.g. by a script).
class MockServer {
  MockServer._(this.baseUrl, this._process);

  final String baseUrl;
  final Process? _process;

  static const int port = 4011;

  static Future<MockServer> start() async {
    final external = Platform.environment['MOCK_BASE_URL'];
    if (external != null && external.isNotEmpty) {
      final server = MockServer._(external, null);
      await server._waitReady();
      await server.reset();
      return server;
    }
    final base = 'http://127.0.0.1:$port';
    final probe = MockServer._(base, null);
    if (await probe._isUp()) {
      // Something already serves on 4011 (a previous run): reuse it from a clean state.
      await probe.reset();
      return probe;
    }
    final dir = Directory('../mock-server');
    if (!dir.existsSync()) {
      throw StateError('mock-server/ not found: run the test from app/ inside the repository');
    }
    final process = await Process.start(
      'node',
      ['--import', 'tsx', 'src/index.ts'],
      workingDirectory: dir.path,
      environment: {'PORT': '$port', 'MOCK_DRIFT': '0', 'LOG_LEVEL': 'warn'},
    );
    unawaited(process.stdout.drain<void>());
    unawaited(process.stderr.drain<void>());
    final server = MockServer._(base, process);
    await server._waitReady();
    return server;
  }

  Future<bool> _isUp() async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 1);
    try {
      final req = await client.getUrl(Uri.parse('$baseUrl/dev/mailbox'));
      final res = await req.close();
      await res.drain<void>();
      return res.statusCode == 200;
    } on Object {
      return false;
    } finally {
      client.close(force: true);
    }
  }

  Future<void> _waitReady() async {
    final deadline = DateTime.now().add(const Duration(seconds: 60));
    while (DateTime.now().isBefore(deadline)) {
      if (await _isUp()) return;
      await Future<void>.delayed(const Duration(milliseconds: 250));
    }
    throw StateError('mock server did not start on $baseUrl');
  }

  Future<dynamic> _devRequest(String method, String path) async {
    final client = HttpClient();
    try {
      final req = await client.openUrl(method, Uri.parse('$baseUrl$path'));
      final res = await req.close();
      final body = await utf8.decodeStream(res);
      if (res.statusCode >= 300) throw StateError('$method $path -> ${res.statusCode}');
      return body.isEmpty ? null : jsonDecode(body);
    } finally {
      client.close(force: true);
    }
  }

  /// `POST /dev/reset` (dev route outside the contract).
  Future<void> reset() => _devRequest('POST', '/dev/reset');

  /// `GET /dev/mailbox` (dev route outside the contract): `{to, kind, link, token, sent_at}` messages.
  Future<List<Map<String, dynamic>>> mailbox() async =>
      ((await _devRequest('GET', '/dev/mailbox')) as List<dynamic>).cast<Map<String, dynamic>>();

  Future<void> stop() async {
    final p = _process;
    if (p == null) return;
    p.kill();
    await p.exitCode.timeout(
      const Duration(seconds: 5),
      onTimeout: () {
        p.kill(ProcessSignal.sigkill);
        return -1;
      },
    );
  }
}
