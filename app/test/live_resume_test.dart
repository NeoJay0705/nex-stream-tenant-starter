import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/features/channel/channel_screen.dart';
import 'package:nexlive/features/home/home_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

// E9 / R1: the live players recreate their controller so playback restarts at the live edge. The app's own player
// runs on fake controllers (the controller factory is a provider), so the tests count and inspect them.

const _phone = Size(390, 1600);

Future<void> _settle(WidgetTester tester) async {
  for (var i = 0; i < 4; i++) {
    await tester.pump(const Duration(milliseconds: 10));
  }
}

void _lifecycle(WidgetTester tester, List<AppLifecycleState> states) {
  for (final s in states) {
    tester.binding.handleAppLifecycleStateChanged(s);
  }
}

const _toBackground = [AppLifecycleState.inactive, AppLifecycleState.hidden, AppLifecycleState.paused];
const _toForeground = [AppLifecycleState.hidden, AppLifecycleState.inactive, AppLifecycleState.resumed];

Future<TestEnv> _pumpLiveChannel(WidgetTester tester) async {
  final env = TestEnv(realPlayer: true);
  env.channels.byHandle['aurora'] = publicChannel();
  await pumpScreen(tester, const ChannelScreen(handle: 'aurora'), env, size: _phone, settle: false);
  await _settle(tester);
  return env;
}

void main() {
  group('E9 live channel player', () {
    testWidgets('the first controller plays; the URL is resolved against the API origin', (tester) async {
      final env = await _pumpLiveChannel(tester);
      expect(env.video.made, hasLength(1));
      expect(env.video.last.dataSource, 'http://localhost:4010/media/hls/live.m3u8');
      expect(env.video.last.value.isPlaying, isTrue);
      expect(find.byIcon(Icons.pause), findsOneWidget);
    });

    testWidgets('pause, then play: a new controller replaces the old one (live edge)', (tester) async {
      final env = await _pumpLiveChannel(tester);
      final first = env.video.last;

      await tester.tap(find.byIcon(Icons.pause));
      await _settle(tester);
      expect(first.value.isPlaying, isFalse);
      expect(first.pauses, 1);
      expect(env.video.made, hasLength(1), reason: 'pausing alone creates nothing');

      await tester.tap(find.byIcon(Icons.play_arrow));
      await _settle(tester);
      expect(env.video.made, hasLength(2), reason: 'play after a pause recreates the controller');
      expect(first.disposed, isTrue);
      final second = env.video.last;
      expect(identical(first, second), isFalse);
      expect(second.value.isInitialized, isTrue);
      expect(second.value.isPlaying, isTrue);
      expect(second.value.position, Duration.zero);
      expect(find.byIcon(Icons.pause), findsOneWidget);

      // A second cycle recreates again.
      await tester.tap(find.byIcon(Icons.pause));
      await _settle(tester);
      await tester.tap(find.byIcon(Icons.play_arrow));
      await _settle(tester);
      expect(env.video.made, hasLength(3));
      expect(second.disposed, isTrue);
      expect(env.video.last.value.isPlaying, isTrue);
    });

    testWidgets('background then foreground does not autoplay; pressing play then recreates the controller', (
      tester,
    ) async {
      final env = await _pumpLiveChannel(tester);
      final first = env.video.last;

      _lifecycle(tester, _toBackground);
      await _settle(tester);
      expect(first.value.isPlaying, isFalse, reason: 'paused in the background');

      _lifecycle(tester, _toForeground);
      await _settle(tester);
      expect(env.video.made, hasLength(1), reason: 'no autoplay on return, as in iteration 1');
      expect(first.value.isPlaying, isFalse);
      expect(first.disposed, isFalse);

      await tester.tap(find.byIcon(Icons.play_arrow));
      await _settle(tester);
      expect(env.video.made, hasLength(2));
      expect(first.disposed, isTrue);
      expect(env.video.last.value.isPlaying, isTrue);
    });

    testWidgets('heartbeats stop while paused and restart with the new controller', (tester) async {
      final env = await _pumpLiveChannel(tester);
      expect(env.channels.heartbeats, hasLength(1));
      await tester.tap(find.byIcon(Icons.pause));
      await _settle(tester);
      await tester.pump(const Duration(seconds: 40));
      expect(env.channels.heartbeats, hasLength(1));
      await tester.tap(find.byIcon(Icons.play_arrow));
      await _settle(tester);
      expect(env.channels.heartbeats, hasLength(2));
    });

    testWidgets('a fresh player that was never paused is not recreated by play', (tester) async {
      final env = await _pumpLiveChannel(tester);
      await tester.pump(const Duration(seconds: 20));
      expect(env.video.made, hasLength(1));
    });
  });

  group('E9 home preview', () {
    Future<TestEnv> pumpHome(WidgetTester tester) async {
      final env = TestEnv(realPlayer: true);
      env.channels.live = [publicChannel(viewers: 10)];
      await pumpScreen(tester, const HomeScreen(), env, scaffold: true, size: _phone, settle: false);
      await _settle(tester);
      return env;
    }

    testWidgets('returning to the foreground recreates the muted preview, and it plays again', (tester) async {
      final env = await pumpHome(tester);
      expect(env.video.made, hasLength(1));
      final first = env.video.last;
      expect(first.value.isPlaying, isTrue);
      expect(first.value.volume, 0);

      _lifecycle(tester, _toBackground);
      await _settle(tester);
      expect(first.value.isPlaying, isFalse);
      expect(env.video.made, hasLength(1));

      _lifecycle(tester, _toForeground);
      await _settle(tester);
      expect(env.video.made, hasLength(2));
      expect(first.disposed, isTrue);
      expect(env.video.last.value.isPlaying, isTrue);
      expect(env.video.last.value.volume, 0);
    });

    testWidgets('the preview on an inactive tab is recreated on return but plays only when Home is visible', (
      tester,
    ) async {
      final env = TestEnv(me: fakeMe(), realPlayer: true);
      env.channels.live = [publicChannel(viewers: 10)];
      await pumpApp(tester, env, size: _phone);
      await _settle(tester);
      final first = env.video.last;
      expect(first.value.isPlaying, isTrue);

      await tester.tap(find.text('Settings').last);
      await tester.pumpAndSettle();
      expect(first.value.isPlaying, isFalse, reason: 'hidden by the other tab');
      expect(env.video.made, hasLength(1), reason: 'a visibility pause alone does not recreate');

      _lifecycle(tester, _toBackground);
      _lifecycle(tester, _toForeground);
      await _settle(tester);
      expect(env.video.made, hasLength(2));
      expect(env.video.last.value.isPlaying, isFalse, reason: 'Home is not visible');

      await tester.tap(find.text('Home').last);
      await tester.pumpAndSettle();
      expect(env.video.last.value.isPlaying, isTrue);
    });
  });
}
