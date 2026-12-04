@Tags(['integration'])
library;

import 'dart:convert';
import 'dart:io';

import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/core/channels/channels_repository.dart';
import 'package:nexlive/core/session/session_controller.dart';

import 'app_harness.dart';
import 'mock_server.dart';

/// Host integration tests of search, replays and the creator's replays against the real mock (port 4011). Replays
/// are made with the dev routes like the web E2E does: live, 4 s of mock time, offline. Seed: every channel has 2–3
/// ready replays; `@streamer` records (`save_replays` true).
void main() {
  late MockServer mock;
  final instances = <AppInstance>[];

  setUpAll(() async {
    HttpOverrides.global = null;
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

  Future<AppInstance> signedIn() async {
    final app = newInstall();
    await app.container.read(sessionControllerProvider.notifier).login('streamer@example.com', kDemoPassword);
    return app;
  }

  ChannelsRepository repoOf(AppInstance a) => a.container.read(channelsRepositoryProvider);

  Future<String> get(String path) async {
    final client = HttpClient();
    try {
      final res = await (await client.getUrl(Uri.parse('${mock.baseUrl}$path'))).close();
      expect(res.statusCode, 200, reason: path);
      return await utf8.decodeStream(res);
    } finally {
      client.close(force: true);
    }
  }

  group('search (Q16)', () {
    test('returns channels: live first by viewers, then offline by handle; case-insensitive; titles match', () async {
      final repo = repoOf(newInstall());
      final results = await repo.search('er');
      expect(results.map((c) => c.handle), ['aurora', 'pixel_pete', 'streamer']);
      expect(results.first.status, PublicChannelStatus.live);
      expect(results.first.viewerCount, greaterThan(0));
      expect(results.last.status, PublicChannelStatus.offline);

      expect((await repo.search('NORTHERN')).map((c) => c.handle), ['aurora']); // stored title, any case
      expect(await repo.search('zzzz'), isEmpty);
    });

    test('the provider the screen uses returns the same list', () async {
      final app = newInstall();
      final results = await app.container.read(searchProvider('au').future);
      expect(results.map((c) => c.handle), contains('aurora'));
    });

    test('one character is refused by the server (the app sends no request for it)', () async {
      await expectLater(
        repoOf(newInstall()).search('a'),
        throwsA(isA<ApiException>().having((e) => e.status, 'status', 400)),
      );
    });
  });

  group('public replays', () {
    test('the channel list loads: ready only, newest first, playable URLs', () async {
      final app = newInstall();
      final pages = await app.container.read(channelReplaysProvider('streamer').future);
      expect(pages.items.length, greaterThanOrEqualTo(2));
      expect(pages.hasMore, isFalse);
      for (final r in pages.items) {
        expect(r.state, ReplayState.ready);
        expect(r.handle, 'streamer');
        expect(r.durationSecs, greaterThan(0));
        expect(r.playbackUrl, startsWith('/media/hls/replays/'));
      }
      final starts = pages.items.map((r) => r.startedAt).toList();
      expect(starts, [...starts]..sort((a, b) => b.compareTo(a)));
    });

    test('paging follows next_cursor: 20 per page, "load more" appends the rest without duplicates', () async {
      for (var i = 0; i < 21; i++) {
        await mock.dev.recordBroadcast('streamer');
      }
      await mock.dev.advanceClock(10); // processing → ready (5 s)
      final app = newInstall();
      final provider = channelReplaysProvider('streamer');
      app.container.listen(provider, (_, _) {}); // the screen watches it: keeps the autoDispose provider alive
      final first = await app.container.read(provider.future);
      expect(first.items, hasLength(20));
      expect(first.hasMore, isTrue);

      await app.container.read(provider.notifier).loadMore();
      final all = app.container.read(provider).value!;
      expect(all.items.length, greaterThan(20));
      expect(all.hasMore, isFalse);
      final ids = all.items.map((r) => r.id).toList();
      expect(ids.toSet(), hasLength(ids.length));
      final starts = all.items.map((r) => r.startedAt).toList();
      expect(starts, [...starts]..sort((a, b) => b.compareTo(a)));
    });

    test('the replay detail loads and its VOD playlist is served; an unknown id is 404', () async {
      final repo = repoOf(newInstall());
      final listed = (await repo.channelReplays('aurora')).data.first;
      final detail = await repo.replay(listed.id);
      expect(detail.id, listed.id);
      expect(detail.handle, 'aurora');
      expect(detail.state, ReplayState.ready);
      expect(detail.durationSecs, listed.durationSecs);
      expect(detail.playbackUrl, isNotNull);

      final playlist = await get(detail.playbackUrl!);
      expect(playlist, startsWith('#EXTM3U'));
      expect(playlist, contains('#EXT-X-ENDLIST'));

      await expectLater(repo.replay('nope'), throwsA(isA<ApiException>().having((e) => e.status, 'status', 404)));
    });
  });

  group('creator replays after a recorded broadcast', () {
    test('processing → ready; dashboard link data; public 404 until ready; delete', () async {
      final app = await signedIn();
      final repo = repoOf(app);
      final before = (await repo.myReplays()).data.length;

      final id = (await mock.dev.recordBroadcast('streamer'))!;
      final mine = await repo.myReplays();
      expect(mine.data, hasLength(before + 1));
      final fresh = mine.data.first;
      expect(fresh.id, id);
      expect(fresh.state, ReplayState.processing);
      expect(fresh.playbackUrl, isNull);

      final channel = await repo.myChannel();
      expect(channel.recentBroadcasts.first.replay?.id, id);
      expect(channel.recentBroadcasts.first.replay?.state, ReplayState.processing);
      await expectLater(repo.replay(id), throwsA(isA<ApiException>().having((e) => e.status, 'status', 404)));
      expect((await repo.channelReplays('streamer')).data.map((r) => r.id), isNot(contains(id)));

      await mock.dev.advanceClock(6);
      expect((await repo.myReplays()).data.first.state, ReplayState.ready);
      expect((await repo.myChannel()).recentBroadcasts.first.replay?.state, ReplayState.ready);
      expect((await repo.replay(id)).playbackUrl, isNotNull);

      // The notifier the screen uses reads, and refreshes, the same list.
      final provider = myReplaysProvider(app.container.read(currentUserIdProvider)!);
      app.container.listen(provider, (_, _) {});
      final pages = await app.container.read(provider.future);
      expect(pages.items.first.id, id);
      await app.container.read(provider.notifier).delete(id);
      expect(app.container.read(provider).value!.items.map((r) => r.id), isNot(contains(id)));
      expect((await repo.myReplays()).data.map((r) => r.id), isNot(contains(id)));
      await expectLater(repo.replay(id), throwsA(isA<ApiException>().having((e) => e.status, 'status', 404)));
    });

    test('failed replays show as failed and can be deleted', () async {
      final repo = repoOf(await signedIn());
      final id = (await mock.dev.recordBroadcast('streamer'))!;
      await mock.dev.setReplayState(id, 'failed');
      expect((await repo.myReplays()).data.first.state, ReplayState.failed);
      expect((await repo.myChannel()).recentBroadcasts.first.replay?.state, ReplayState.failed);
      await repo.deleteMyReplay(id);
      expect((await repo.myReplays()).data.map((r) => r.id), isNot(contains(id)));
    });

    test('Save replays applies to the next broadcast only', () async {
      final repo = repoOf(await signedIn());
      expect((await repo.myChannel()).saveReplays, isTrue);
      expect((await repo.updateChannel(saveReplays: false)).saveReplays, isFalse);
      expect(await mock.dev.recordBroadcast('streamer'), isNull, reason: 'no replay while the switch is off');
      expect((await repo.myChannel()).recentBroadcasts.first.replay, isNull);

      expect((await repo.updateChannel(saveReplays: true)).saveReplays, isTrue);
      expect(await mock.dev.recordBroadcast('streamer'), isNotNull);
    });
  });
}
