import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/creator/channel_settings_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 5000);

List<ChatBan> _bans(int n) => [
  for (var i = 1; i <= n; i++)
    ChatBan(userId: 'b$i', displayName: 'Viewer $i', bannedAt: DateTime.utc(2026, 12, 4, 20, 0, 60 - i)),
];

Future<TestEnv> _pump(WidgetTester tester, {List<ChatBan> bans = const [], Locale locale = const Locale('en')}) async {
  final env = TestEnv(me: fakeMe(handle: 'streamer'));
  env.channels.my = creatorChannel();
  env.chat.bansList = bans;
  await pumpScreen(tester, const ChannelSettingsScreen(), env, scaffold: true, size: _phone, locale: locale);
  return env;
}

void main() {
  group('channel settings: Banned users', () {
    testWidgets('lists the banned users with the ban date and an Unban button', (tester) async {
      await _pump(tester, bans: _bans(2));
      expect(find.text('Banned users'), findsOneWidget);
      expect(find.text('Viewer 1'), findsOneWidget);
      expect(find.text('Viewer 2'), findsOneWidget);
      expect(find.textContaining(RegExp(r'^Banned \w{3} \d+, 2026')), findsNWidgets(2));
      expect(find.byKey(const ValueKey('ban-unban-b1')), findsOneWidget);
      expect(find.byKey(const ValueKey('bans-load-more')), findsNothing);
    });

    testWidgets('an empty list says that no one is banned', (tester) async {
      await _pump(tester);
      expect(find.byKey(const ValueKey('bans-empty')), findsOneWidget);
      expect(find.text('No one is banned.'), findsOneWidget);
    });

    testWidgets('"Load more" appends the next page without duplicates', (tester) async {
      final env = await _pump(tester, bans: _bans(25));
      expect(find.byKey(const ValueKey('ban-row-b20')), findsOneWidget);
      expect(find.byKey(const ValueKey('ban-row-b21')), findsNothing);
      await tester.tap(find.byKey(const ValueKey('bans-load-more')));
      await tester.pumpAndSettle();
      expect(env.chat.banCursors, [null, '20']);
      for (var i = 1; i <= 25; i++) {
        expect(find.byKey(ValueKey('ban-row-b$i')), findsOneWidget, reason: 'b$i');
      }
      expect(find.byKey(const ValueKey('bans-load-more')), findsNothing, reason: 'the last page is in');
    });

    testWidgets('Unban calls the API and the row disappears', (tester) async {
      final env = await _pump(tester, bans: _bans(3));
      await tester.tap(find.byKey(const ValueKey('ban-unban-b2')));
      await tester.pumpAndSettle();
      expect(env.chat.unbanned, ['b2']);
      expect(find.byKey(const ValueKey('ban-row-b2')), findsNothing);
      expect(find.byKey(const ValueKey('ban-row-b1')), findsOneWidget);
      expect(find.byKey(const ValueKey('ban-row-b3')), findsOneWidget);
    });

    testWidgets('unbanning the last user shows the empty note', (tester) async {
      final env = await _pump(tester, bans: _bans(1));
      await tester.tap(find.byKey(const ValueKey('ban-unban-b1')));
      await tester.pumpAndSettle();
      expect(env.chat.unbanned, ['b1']);
      expect(find.byKey(const ValueKey('bans-empty')), findsOneWidget);
    });

    testWidgets('a failed list request offers a retry', (tester) async {
      final env = TestEnv(me: fakeMe(handle: 'streamer'));
      env.channels.my = creatorChannel();
      var fail = true;
      env.chat.bansHandler = () {
        if (fail) throw const ApiException();
      };
      await pumpScreen(tester, const ChannelSettingsScreen(), env, scaffold: true, size: _phone);
      expect(find.text('Try again'), findsOneWidget);
      fail = false;
      env.chat.bansList = _bans(1);
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.text('Viewer 1'), findsOneWidget);
    });

    testWidgets('Traditional Chinese texts', (tester) async {
      await _pump(tester, bans: _bans(1), locale: const Locale('zh', 'TW'));
      expect(find.text('已封鎖的使用者'), findsOneWidget);
      expect(find.text('解除封鎖'), findsOneWidget);
    });
  });
}
