@Tags(['integration'])
library;

import 'dart:io';
import 'dart:typed_data';

import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/core/channels/channels_repository.dart';
import 'package:nexlive/core/channels/viewer_id.dart';
import 'package:nexlive/core/key_value_store.dart';
import 'package:nexlive/core/session/auth_repository.dart';
import 'package:nexlive/core/session/session_controller.dart';

import '../helpers/fakes.dart' show kPngBytes;
import 'app_harness.dart';
import 'mock_server.dart';

/// Host integration tests (Linux host, mock on port 4011): the app's repositories and providers against the
/// real mock server. Seeded accounts: `streamer@example.com` (offline channel `@streamer`) and
/// `operator@example.com`, password `Demo-Pass-1234`.
void main() {
  late MockServer mock;
  final instances = <AppInstance>[];

  setUpAll(() async {
    HttpOverrides.global = null; // flutter_test blocks real sockets in widget tests; these are plain tests
    mock = await MockServer.start();
  });

  tearDownAll(() async {
    await mock.stop();
  });

  setUp(() async {
    await mock.reset();
  });

  tearDown(() {
    for (final i in instances) {
      i.dispose();
    }
    instances.clear();
  });

  AppInstance newInstall() {
    final app = AppInstance(mock);
    instances.add(app);
    return app;
  }

  Future<AppInstance> signedIn([String email = 'streamer@example.com']) async {
    final app = newInstall();
    await app.container.read(sessionControllerProvider.notifier).login(email, kDemoPassword);
    return app;
  }

  ChannelsRepository repoOf(AppInstance a) => a.container.read(channelsRepositoryProvider);

  group('public channels', () {
    test('the live list follows /dev state changes: live, reconnecting, offline; most viewers first', () async {
      final app = newInstall();
      final repo = repoOf(app);

      final initial = await repo.liveChannels();
      expect(initial.map((c) => c.handle).toSet(), {'aurora', 'pixel_pete', 'chef_mia', 'lofi_luna'});
      final counts = initial.map((c) => c.viewerCount).toList();
      expect(counts, [...counts]..sort((a, b) => b.compareTo(a))); // featured (first) has the most viewers
      expect(initial.first.playbackUrl, startsWith('/media/hls/'));

      await mock.dev.setState('trail_ben', 'live');
      expect((await repo.liveChannels()).map((c) => c.handle), contains('trail_ben'));

      await mock.dev.setState('aurora', 'reconnecting');
      final afterReconnect = await repo.liveChannels();
      expect(afterReconnect.firstWhere((c) => c.handle == 'aurora').status, PublicChannelStatus.reconnecting);
      expect((await repo.channel('aurora')).status, PublicChannelStatus.reconnecting);

      await mock.dev.setState('aurora', 'offline');
      expect((await repo.liveChannels()).map((c) => c.handle), isNot(contains('aurora')));
      final offline = await repo.channel('aurora');
      expect(offline.status, PublicChannelStatus.offline);
      expect(offline.playbackUrl, isNull);

      await expectLater(
        repo.channel('nobody_here'),
        throwsA(isA<ApiException>().having((e) => e.status, 'status', 404)),
      );
    });

    test('nobody live: the list is empty (the featured card is hidden)', () async {
      final repo = repoOf(newInstall());
      for (final h in ['aurora', 'pixel_pete', 'chef_mia', 'lofi_luna']) {
        await mock.dev.setState(h, 'offline');
      }
      expect(await repo.liveChannels(), isEmpty);
    });

    test('heartbeats: two installs (two viewer ids) make the count 2; the same install counts once', () async {
      await mock.dev.setState('streamer', 'live');
      final a = newInstall();
      final b = newInstall();
      final idA = await a.container.read(viewerIdProvider.future);
      final idB = await b.container.read(viewerIdProvider.future);
      expect(idA, isNot(idB));
      expect(a.store.values[StoreKeys.viewerId], idA); // stored once per install
      expect(await a.container.read(viewerIdProvider.future), idA);

      expect((await repoOf(a).channel('streamer')).viewerCount, 0);
      await a.container.read(sendHeartbeatProvider)('streamer');
      await b.container.read(sendHeartbeatProvider)('streamer');
      expect((await repoOf(a).channel('streamer')).viewerCount, 2);

      await a.container.read(sendHeartbeatProvider)('streamer'); // 15 s later, same viewer
      final channel = await repoOf(a).channel('streamer');
      expect(channel.viewerCount, 2);
      expect((await repoOf(a).liveChannels()).firstWhere((c) => c.handle == 'streamer').viewerCount, 2);

      // The window is 35 s: after that both viewers are gone.
      await mock.dev.advanceClock(40);
      expect((await repoOf(a).channel('streamer')).viewerCount, 0);
    });
  });

  group('creator', () {
    test('a new account: preparing, then offline with Server URL (A4 start)', () async {
      final app = newInstall();
      final auth = app.container.read(authRepositoryProvider);
      await auth.signup(
        email: 'newcomer@example.com',
        password: 'Newcomer-Pass-1',
        handle: 'newcomer',
        displayName: 'New Comer',
        locale: 'en',
      );
      await app.container.read(sessionControllerProvider.notifier).login('newcomer@example.com', 'Newcomer-Pass-1');
      // Creator area is locked until the email is verified (P1).
      await expectLater(
        repoOf(app).myChannel(),
        throwsA(isA<ApiException>().having((e) => e.code, 'code', 'email_not_verified')),
      );
      await auth.verifyEmail(await mock.dev.mailToken('newcomer@example.com', 'verify'));

      final first = await repoOf(app).myChannel();
      expect(first.status, CreatorChannelStatus.preparing);
      expect(first.serverUrl, isNull);
      await expectLater(repoOf(app).streamKey(), throwsA(isA<ApiException>().having((e) => e.status, 'status', 409)));
      expect((await repoOf(app).updateChannel(title: 'Stored while preparing')).title, 'Stored while preparing');

      final deadline = DateTime.now().add(const Duration(seconds: 10));
      var channel = first;
      while (channel.status == CreatorChannelStatus.preparing && DateTime.now().isBefore(deadline)) {
        await Future<void>.delayed(const Duration(milliseconds: 300));
        channel = await repoOf(app).myChannel();
      }
      expect(channel.status, CreatorChannelStatus.offline);
      expect(channel.serverUrl, 'rtmps://ingest.example.com/live');
      expect(channel.title, 'Stored while preparing');
      expect(await repoOf(app).streamKey(), startsWith('nxsk_'));
    });

    test('resetting the stream key changes the key', () async {
      final repo = repoOf(await signedIn());
      final before = await repo.streamKey();
      expect(before, startsWith('nxsk_'));
      expect(await repo.streamKey(), before); // reading is stable
      final reset = await repo.resetStreamKey();
      expect(reset, isNot(before));
      expect(await repo.streamKey(), reset);
    });

    test(
      'changing the quality mode sets server_url_changed and the new Server URL; the next broadcast clears it (P7)',
      () async {
        final repo = repoOf(await signedIn());
        final before = await repo.myChannel();
        expect(before.qualityMode, QualityMode.sourceOnly);
        expect(before.serverUrlChanged, isFalse);

        final changed = await repo.updateChannel(qualityMode: QualityMode.abr);
        expect(changed.qualityMode, QualityMode.abr);
        expect(changed.serverUrlChanged, isTrue);
        expect(changed.serverUrl, 'rtmps://ingest-abr.example.com/live');
        expect(changed.serverUrl, isNot(before.serverUrl));
        expect((await repo.myChannel()).serverUrlChanged, isTrue);

        await mock.dev.setState('streamer', 'live');
        final live = await repo.myChannel();
        expect(live.status, CreatorChannelStatus.live);
        expect(live.serverUrlChanged, isFalse);
        expect(live.currentBroadcastStartedAt, isNotNull);
      },
    );

    test('title: set, and cleared with an empty string (the default title returns)', () async {
      final repo = repoOf(await signedIn());
      expect((await repo.updateChannel(title: 'My night show')).title, 'My night show');
      expect((await repo.channel('streamer')).title, 'My night show');
      expect((await repo.updateChannel(title: '')).title, isNull);
    });

    test('cover upload with an in-memory PNG: cover_url is served; a non-image is refused by the server', () async {
      final repo = repoOf(await signedIn());
      final updated = await repo.uploadCover(kPngBytes, filename: 'cover.png', mimeType: 'image/png');
      expect(updated.coverUrl, startsWith('/media/covers/'));
      expect((await repo.channel('streamer')).coverUrl, updated.coverUrl);

      final client = HttpClient();
      try {
        final res = await (await client.getUrl(Uri.parse('${mock.baseUrl}${updated.coverUrl}'))).close();
        expect(res.statusCode, 200);
        final bytes = <int>[];
        await for (final chunk in res) {
          bytes.addAll(chunk);
        }
        expect(bytes, kPngBytes);
      } finally {
        client.close(force: true);
      }

      await expectLater(
        repo.uploadCover(
          Uint8List.fromList('this is not an image'.codeUnits),
          filename: 'x.png',
          mimeType: 'image/png',
        ),
        throwsA(isA<ApiException>().having((e) => e.status, 'status', anyOf(400, 415))),
      );
    });

    test(
      'end broadcast: live → offline with a recent broadcast row; a second call is 409 not_live (P9, P15)',
      () async {
        final repo = repoOf(await signedIn());
        final history = (await repo.myChannel()).recentBroadcasts.length;
        await mock.dev.setState('streamer', 'live');
        expect((await repo.myChannel()).status, CreatorChannelStatus.live);

        final ended = await repo.endBroadcast();
        expect(ended.status, CreatorChannelStatus.offline);
        expect(ended.currentBroadcastStartedAt, isNull);
        expect(ended.recentBroadcasts.length, history + 1);
        expect(ended.recentBroadcasts.first.state, BroadcastState.ended);
        expect(ended.recentBroadcasts.first.endedAt, isNotNull);
        expect((await repo.channel('streamer')).status, PublicChannelStatus.offline);

        await expectLater(repo.endBroadcast(), throwsA(isA<ApiException>().having((e) => e.code, 'code', 'not_live')));
      },
    );

    test('reconnecting is a running broadcast: it can be ended too', () async {
      final repo = repoOf(await signedIn());
      await mock.dev.setState('streamer', 'live');
      await mock.dev.setState('streamer', 'reconnecting');
      expect((await repo.myChannel()).status, CreatorChannelStatus.reconnecting);
      expect((await repo.endBroadcast()).status, CreatorChannelStatus.offline);
    });
  });

  group('operator effects on the creator (driven through the admin API)', () {
    test(
      'disabling the channel: creator status disabled, public channel disabled and off the live list; enable reverses',
      () async {
        final streamer = await signedIn();
        final repo = repoOf(streamer);
        final operator = await mock.dev.operatorLogin();
        await mock.dev.setState('streamer', 'live');

        await operator.disableChannel('streamer');
        expect((await repo.myChannel()).status, CreatorChannelStatus.disabled); // also ended the broadcast
        final publicView = await repo.channel('streamer');
        expect(publicView.status, PublicChannelStatus.disabled);
        expect(publicView.playbackUrl, isNull);
        expect((await repo.liveChannels()).map((c) => c.handle), isNot(contains('streamer')));

        await operator.enableChannel('streamer');
        expect((await repo.myChannel()).status, CreatorChannelStatus.offline);
        expect((await repo.channel('streamer')).status, PublicChannelStatus.offline);
      },
    );

    test(
      'suspending the account ends its session and refuses login; unsuspend restores login and the channel',
      () async {
        final streamer = await signedIn();
        final repo = repoOf(streamer);
        final operator = await mock.dev.operatorLogin();
        final user = await operator.find('streamer@example.com');

        await operator.suspend(user.id);
        await expectLater(repo.myChannel(), throwsA(isA<ApiException>().having((e) => e.status, 'status', 401)));
        expect(streamer.container.read(sessionControllerProvider).value, isNull); // the app turns into a guest
        expect((await repoOf(newInstall()).channel('streamer')).status, PublicChannelStatus.disabled);

        final other = newInstall();
        await expectLater(
          other.container.read(authRepositoryProvider).login('streamer@example.com', kDemoPassword),
          throwsA(isA<ApiException>().having((e) => e.code, 'code', 'suspended')),
        );

        await operator.unsuspend(user.id);
        final back = await signedIn();
        expect((await repoOf(back).myChannel()).status, CreatorChannelStatus.offline);
      },
    );
  });

  test('account deletion: the channel page is 404 afterwards (A9)', () async {
    final app = await signedIn();
    final repo = repoOf(app);
    expect((await repo.channel('streamer')).handle, 'streamer');
    await app.container.read(sessionControllerProvider.notifier).deleteAccount(kDemoPassword);
    expect(app.container.read(sessionControllerProvider).value, isNull);
    await expectLater(repo.channel('streamer'), throwsA(isA<ApiException>().having((e) => e.status, 'status', 404)));
  });
}
