import 'package:cupertino_ui/cupertino_ui.dart' show GlobalCupertinoLocalizations;
import 'package:flutter_localizations/flutter_localizations.dart' show GlobalWidgetsLocalizations;
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/features/channel/channel_screen.dart';
import 'package:nexlive/features/home/home_screen.dart';
import 'package:nexlive/l10n/app_localizations.dart';
import 'package:nexlive/theme/app_theme.dart';
import 'package:nexlive/features/player/stream_player.dart';
import 'package:video_player/video_player.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

/// A controller that records play / pause (`video_player` has no host implementation).
class _FakeController extends VideoPlayerController {
  _FakeController(super.url) : super.networkUrl();

  int plays = 0;
  int pauses = 0;

  @override
  Future<void> initialize() async {
    value = value.copyWith(isInitialized: true, size: const Size(16, 9), duration: const Duration(minutes: 1));
  }

  @override
  Future<void> play() async {
    plays++;
    value = value.copyWith(isPlaying: true);
  }

  @override
  Future<void> pause() async {
    pauses++;
    value = value.copyWith(isPlaying: false);
  }

  @override
  Future<void> setVolume(double volume) async => value = value.copyWith(volume: volume);

  @override
  // ignore: must_call_super
  Future<void> dispose() async {} // the base class talks to the (missing) platform
}

StreamPlayerSpec _spec({required bool pauseWhenHidden, ValueChanged<bool>? onPlaying}) => StreamPlayerSpec(
  url: 'http://localhost/live.m3u8',
  muted: pauseWhenHidden,
  controls: !pauseWhenHidden,
  onPlayingChanged: onPlaying ?? (_) {},
  pauseWhenHidden: pauseWhenHidden,
);

Widget _player(List<_FakeController> made, StreamPlayerSpec spec) => HlsPlayerView(
  spec: spec,
  controllerFactory: (url, options) {
    final c = _FakeController(url);
    made.add(c);
    return c;
  },
);

/// The player needs the app's localizations (retry label).
Widget _app(Widget home) => MaterialApp(
  theme: buildAppTheme(),
  supportedLocales: AppLocalizations.supportedLocales,
  localizationsDelegates: const [
    AppLocalizations.delegate,
    GlobalMaterialLocalizations.delegate,
    GlobalWidgetsLocalizations.delegate,
    GlobalCupertinoLocalizations.delegate,
  ],
  home: home,
);

Widget _host(Widget child, {bool tickers = true}) => _app(
  Scaffold(
    body: TickerMode(enabled: tickers, child: child),
  ),
);

void main() {
  group('N3 the home preview player pauses when it is not visible', () {
    testWidgets('pauses while TickerMode is off (inactive tab) and plays again when it is on', (tester) async {
      final made = <_FakeController>[];
      final spec = _spec(pauseWhenHidden: true);
      await tester.pumpWidget(_host(_player(made, spec)));
      await tester.pump();
      final c = made.single;
      expect(c.value.isPlaying, isTrue);
      expect(c.pauses, 0);

      await tester.pumpWidget(_host(_player(made, spec), tickers: false));
      await tester.pump();
      expect(made, hasLength(1), reason: 'the same player, not a new one');
      expect(c.value.isPlaying, isFalse);
      expect(c.pauses, 1);

      await tester.pumpWidget(_host(_player(made, spec)));
      await tester.pump();
      expect(c.value.isPlaying, isTrue);
      expect(c.plays, 2);
    });

    testWidgets('a route pushed over the page pauses it; popping resumes it', (tester) async {
      final made = <_FakeController>[];
      final spec = _spec(pauseWhenHidden: true);
      await tester.pumpWidget(_app(Scaffold(body: _player(made, spec))));
      await tester.pump();
      final c = made.single;
      expect(c.value.isPlaying, isTrue);

      final navigator = tester.state<NavigatorState>(find.byType(Navigator));
      navigator.push(MaterialPageRoute<void>(builder: (_) => const Scaffold(body: Text('covering route'))));
      await tester.pumpAndSettle();
      expect(find.text('covering route'), findsOneWidget);
      expect(c.value.isPlaying, isFalse, reason: 'covered by a route');

      navigator.pop();
      await tester.pumpAndSettle();
      expect(c.value.isPlaying, isTrue, reason: 'visible again');
    });

    testWidgets('a player that starts hidden does not play until it is visible', (tester) async {
      final made = <_FakeController>[];
      final spec = _spec(pauseWhenHidden: true);
      await tester.pumpWidget(_host(_player(made, spec), tickers: false));
      await tester.pump();
      expect(made.single.plays, 0);
      await tester.pumpWidget(_host(_player(made, spec)));
      await tester.pump();
      expect(made.single.plays, 1);
    });

    testWidgets('the channel page player keeps its behavior: not paused by visibility', (tester) async {
      final made = <_FakeController>[];
      final plays = <bool>[];
      final spec = _spec(pauseWhenHidden: false, onPlaying: plays.add);
      await tester.pumpWidget(_host(_player(made, spec)));
      await tester.pump();
      final c = made.single;
      expect(c.value.isPlaying, isTrue);
      expect(plays, [true]); // heartbeats follow "playing"

      await tester.pumpWidget(_host(_player(made, spec), tickers: false));
      await tester.pump();
      expect(c.pauses, 0);
      expect(c.value.isPlaying, isTrue);
      expect(plays, [true]);
    });

    testWidgets('the app: home preview requests pauseWhenHidden, the channel page does not', (tester) async {
      final env = TestEnv();
      env.channels.live = [publicChannel(viewers: 10)];
      env.channels.byHandle['aurora'] = publicChannel(viewers: 10);
      await pumpApp(tester, env);
      expect(env.player.specs.last.pauseWhenHidden, isTrue);
      expect(env.player.specs.last.muted, isTrue);

      env.player.specs.clear();
      await tester.tap(find.descendant(of: find.byType(FeaturedCard), matching: find.byType(GestureDetector)).first);
      await tester.pumpAndSettle();
      expect(env.player.specs, isNotEmpty);
      expect(env.player.specs.last.pauseWhenHidden, isFalse);
      expect(env.player.specs.last.muted, isFalse);
    });

    testWidgets(
      'the app: the real player on Home pauses on another tab, resumes on Home, pauses under a pushed route',
      (tester) async {
        final made = <_FakeController>[];
        final env = TestEnv(me: fakeMe(), playerBuilder: (context, spec) => _player(made, spec));
        env.channels.live = [publicChannel(viewers: 10)];
        env.channels.byHandle['aurora'] = publicChannel(viewers: 10);
        await pumpApp(tester, env);
        final c = made.last;
        expect(c.value.isPlaying, isTrue);

        await tester.tap(find.text('Settings').last); // bottom navigation: Home is now an inactive tab
        await tester.pumpAndSettle();
        expect(c.value.isPlaying, isFalse, reason: 'Home is covered by the Settings tab');

        await tester.tap(find.text('Home').last);
        await tester.pumpAndSettle();
        expect(c.value.isPlaying, isTrue, reason: 'Home is visible again');

        // Opening the channel covers Home with another route.
        await tester.tap(find.descendant(of: find.byType(FeaturedCard), matching: find.byType(GestureDetector)).first);
        await tester.pumpAndSettle();
        expect(find.byType(ChannelScreen), findsOneWidget);
        expect(c.value.isPlaying, isFalse, reason: 'the channel page covers Home');
        final channelPlayer = made.last;
        expect(identical(channelPlayer, c), isFalse);
        expect(channelPlayer.value.isPlaying, isTrue);

        tester.state<NavigatorState>(find.byType(Navigator).first).maybePop();
        await tester.pumpAndSettle();
        expect(c.value.isPlaying, isTrue, reason: 'back on Home');
      },
    );
  });
}
