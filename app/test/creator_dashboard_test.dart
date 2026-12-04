import 'package:api_client/api_client.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/creator/dashboard_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 1800);

Future<TestEnv> _pump(
  WidgetTester tester,
  CreatorChannel channel, {
  bool settle = true,
  Locale locale = const Locale('en'),
  DateTime Function()? clock,
}) async {
  final env = TestEnv(
    me: fakeMe(handle: 'streamer'),
    clock: clock,
  );
  env.channels.my = channel;
  await pumpScreen(tester, const DashboardScreen(), env, scaffold: true, settle: settle, size: _phone, locale: locale);
  return env;
}

Broadcast _broadcast(DateTime start, {DateTime? end, BroadcastState state = BroadcastState.ended}) =>
    Broadcast(startedAt: start, endedAt: end, state: state, replay: null);

void main() {
  group('creator dashboard', () {
    testWidgets('preparing: banner only, no Server URL, stream key or preview', (tester) async {
      await _pump(tester, creatorChannel(status: CreatorChannelStatus.preparing), settle: false);
      expect(find.text('Preparing your channel…'), findsOneWidget);
      expect(find.byKey(const ValueKey('server-url-value')), findsNothing);
      expect(find.byKey(const ValueKey('stream-key-value')), findsNothing);
      expect(find.text('Preview my channel'), findsNothing);
      expect(find.text('End broadcast'), findsNothing);
      expect(find.text('Channel settings'), findsWidgets);
    });

    testWidgets('offline: Server URL, masked key, preview link, empty recent list', (tester) async {
      await _pump(tester, creatorChannel());
      expect(find.text("You're offline"), findsOneWidget);
      expect(find.text('rtmps://ingest.example.com/live'), findsOneWidget);
      expect(find.text('••••••••••••••••••••'), findsOneWidget);
      expect(find.text('Preview my channel'), findsOneWidget);
      expect(find.text('End broadcast'), findsNothing);
      expect(find.byKey(const ValueKey('server-url-changed')), findsNothing);
      expect(find.text('No broadcasts yet. They show up here after you go live.'), findsOneWidget);
    });

    testWidgets('live: status, running duration, end broadcast with the stop-your-encoder confirm (P9)', (
      tester,
    ) async {
      var now = DateTime.utc(2026, 12, 4, 20, 42, 13);
      final env = await _pump(
        tester,
        creatorChannel(status: CreatorChannelStatus.live, startedAt: DateTime.utc(2026, 12, 4, 20)),
        clock: () => now,
      );
      expect(find.text("You're live"), findsOneWidget);
      expect(find.text('LIVE'), findsOneWidget);
      String duration() => (tester.widget(find.byKey(const ValueKey('live-duration'))) as Text).data!;
      expect(duration(), '00:42:13');
      now = now.add(const Duration(seconds: 3));
      await tester.pump(const Duration(seconds: 1)); // the banner re-renders every second
      expect(duration(), '00:42:16');

      await tester.tap(find.byKey(const ValueKey('end-broadcast')));
      await tester.pumpAndSettle();
      expect(find.text('End this broadcast?'), findsOneWidget);
      expect(find.textContaining('Also stop your encoder'), findsOneWidget);

      // Cancel does nothing.
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(env.channels.endCalls, 0);

      await tester.tap(find.byKey(const ValueKey('end-broadcast')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('end-broadcast-confirm')));
      await tester.pumpAndSettle();
      expect(env.channels.endCalls, 1);
      expect(find.text("You're offline"), findsOneWidget);
      expect(find.text('End broadcast'), findsNothing);
    });

    testWidgets('end broadcast: 409 not_live just refreshes', (tester) async {
      final env = await _pump(tester, creatorChannel(status: CreatorChannelStatus.live, startedAt: DateTime.now()));
      env.channels.endError = const ApiException(status: 409, code: 'not_live');
      env.channels.my = creatorChannel(); // already ended elsewhere
      await tester.tap(find.byKey(const ValueKey('end-broadcast')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('end-broadcast-confirm')));
      await tester.pumpAndSettle();
      expect(find.text('End this broadcast?'), findsNothing);
      expect(find.text("You're offline"), findsOneWidget);
    });

    testWidgets('reconnecting: warning badge and end broadcast stay available', (tester) async {
      await _pump(tester, creatorChannel(status: CreatorChannelStatus.reconnecting, startedAt: DateTime.now()));
      expect(find.text('Reconnecting…'), findsOneWidget);
      expect(find.text('Reconnecting'), findsOneWidget);
      expect(find.byKey(const ValueKey('end-broadcast')), findsOneWidget);
    });

    testWidgets('disabled by operator: explanation, connection details stay visible, no end button', (tester) async {
      await _pump(tester, creatorChannel(status: CreatorChannelStatus.disabled));
      expect(find.text('Disabled by operator'), findsOneWidget);
      expect(find.textContaining('An operator disabled your channel'), findsOneWidget);
      expect(find.byKey(const ValueKey('end-broadcast')), findsNothing);
    });

    testWidgets('Server URL changed notice with the new URL and a copy button (P7)', (tester) async {
      final clip = ClipboardRecorder()..install(tester.binding);
      await _pump(
        tester,
        creatorChannel(quality: QualityMode.abr, serverUrl: 'rtmps://ingest-abr.example.com/live', urlChanged: true),
      );
      expect(find.text('Server URL changed — update it in your encoder'), findsOneWidget);
      expect(
        (tester.widget(find.byKey(const ValueKey('server-url-changed-value'))) as Text).data,
        'rtmps://ingest-abr.example.com/live',
      );
      await tester.tap(find.byKey(const ValueKey('server-url-changed-copy')));
      await tester.pump();
      expect(clip.texts.last, 'rtmps://ingest-abr.example.com/live');
      expect(find.text('Copied'), findsOneWidget);
      await tester.pump(const Duration(seconds: 2));
      expect(find.text('Copied'), findsNothing);
    });

    testWidgets('stream key: show fetches it, hide masks it, copy copies the real key, reset asks first', (
      tester,
    ) async {
      final clip = ClipboardRecorder()..install(tester.binding);
      final env = await _pump(tester, creatorChannel());
      expect(env.channels.keyCalls, 0); // not fetched until needed

      await tester.tap(find.byKey(const ValueKey('stream-key-toggle')));
      await tester.pumpAndSettle();
      expect((tester.widget(find.byKey(const ValueKey('stream-key-value'))) as Text).data, 'nxsk_fake_key_0001');
      expect(find.text('Hide'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('stream-key-toggle')));
      await tester.pumpAndSettle();
      expect((tester.widget(find.byKey(const ValueKey('stream-key-value'))) as Text).data, '••••••••••••••••••••');

      await tester.tap(find.byKey(const ValueKey('stream-key-copy')));
      await tester.pump();
      expect(clip.texts.last, 'nxsk_fake_key_0001');

      // Reset: cancel keeps the key, confirm shows the new one.
      await tester.ensureVisible(find.byKey(const ValueKey('stream-key-reset')));
      await tester.tap(find.byKey(const ValueKey('stream-key-reset')));
      await tester.pumpAndSettle();
      expect(find.text('Reset your stream key?'), findsOneWidget);
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(env.channels.resetCalls, 0);

      await tester.tap(find.byKey(const ValueKey('stream-key-reset')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('stream-key-reset-confirm')));
      await tester.pumpAndSettle();
      expect(env.channels.resetCalls, 1);
      expect((tester.widget(find.byKey(const ValueKey('stream-key-value'))) as Text).data, 'nxsk_fake_key_0002');
    });

    testWidgets('recent broadcasts list dates, durations and states (P15)', (tester) async {
      final start = DateTime.utc(2026, 12, 3, 20, 0);
      await _pump(
        tester,
        creatorChannel(
          recent: [
            _broadcast(start, end: start.add(const Duration(hours: 1, minutes: 2, seconds: 3))),
            _broadcast(
              start.subtract(const Duration(days: 1)),
              end: start.subtract(const Duration(days: 1)).add(const Duration(minutes: 5)),
              state: BroadcastState.interrupted,
            ),
          ],
        ),
      );
      expect(
        find.byWidgetPredicate(
          (w) => w.key is ValueKey<String> && (w.key! as ValueKey<String>).value.startsWith('recent-broadcast-'),
        ),
        findsNWidgets(2),
      );
      expect(find.text('01:02:03'), findsOneWidget);
      expect(find.text('00:05:00'), findsOneWidget);
      expect(find.text('Ended'), findsOneWidget);
      expect(find.text('Interrupted'), findsOneWidget);
    });

    testWidgets('a polled change shows without a reload (offline → live)', (tester) async {
      final env = await _pump(tester, creatorChannel());
      expect(find.text("You're offline"), findsOneWidget);
      env.channels.my = creatorChannel(status: CreatorChannelStatus.live, startedAt: DateTime.now());
      await tester.pump(const Duration(seconds: 5));
      await tester.pump();
      expect(find.text("You're live"), findsOneWidget);
      expect(env.channels.myCalls, 2);
    });

    testWidgets('a load error shows retry', (tester) async {
      final env = TestEnv(me: fakeMe());
      env.channels.myError = const ApiException();
      await pumpScreen(tester, const DashboardScreen(), env, scaffold: true, size: _phone);
      expect(find.text("Couldn't load your channel"), findsOneWidget);
      env.channels.myError = null;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.text("You're offline"), findsOneWidget);
    });

    testWidgets('Traditional Chinese', (tester) async {
      await _pump(tester, creatorChannel(), locale: const Locale('zh', 'TW'));
      expect(find.text('目前離線'), findsOneWidget);
    });
  });
}
