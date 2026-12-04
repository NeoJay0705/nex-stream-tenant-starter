import 'package:api_client/api_client.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/core/api_error.dart';
import 'package:nexlive/features/channel/channel_screen.dart';
import 'package:nexlive/features/search/search_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 1200);

Future<TestEnv> _openSearch(WidgetTester tester, {Locale? locale, void Function(TestEnv env)? setUp}) async {
  final env = TestEnv(me: fakeMe());
  env.channels.searchResults = [
    publicChannel(handle: 'aurora', displayName: 'Aurora', title: 'Night drive', viewers: 1840),
    publicChannel(handle: 'chef_mia', displayName: 'Chef Mia', status: PublicChannelStatus.reconnecting, viewers: 85),
    publicChannel(handle: 'trail_ben', displayName: 'Trail Ben', status: PublicChannelStatus.offline, viewers: 0),
  ];
  env.channels.byHandle['trail_ben'] = env.channels.searchResults.last;
  setUp?.call(env);
  await pumpApp(tester, env, size: _phone, initialLocale: locale);
  await tester.tap(find.byKey(const ValueKey('search-button')));
  await tester.pumpAndSettle();
  return env;
}

Future<void> _type(WidgetTester tester, String text, {bool submit = true}) async {
  await tester.enterText(find.byKey(const ValueKey('search-field')), text);
  if (submit) await tester.testTextInput.receiveAction(TextInputAction.search);
  await tester.pumpAndSettle();
}

void main() {
  group('search (Q16)', () {
    testWidgets('the Home app bar has a search icon that opens the search screen with the hint', (tester) async {
      final env = await _openSearch(tester);
      expect(find.byType(SearchScreen), findsOneWidget);
      expect(find.byKey(const ValueKey('search-field')), findsOneWidget);
      expect(find.byKey(const ValueKey('search-hint')), findsOneWidget);
      expect(
        find.text('Type at least 2 characters and press Enter to search by name, handle or title.'),
        findsOneWidget,
      );
      expect(env.channels.searches, isEmpty);
    });

    testWidgets('under 2 characters after trim shows the hint and sends no request', (tester) async {
      final env = await _openSearch(tester);
      await _type(tester, 'a');
      expect(env.channels.searches, isEmpty);
      expect(find.byKey(const ValueKey('search-hint')), findsOneWidget);

      await _type(tester, '   a   ');
      expect(env.channels.searches, isEmpty, reason: 'padding does not count');
      expect(find.byKey(const ValueKey('search-hint')), findsOneWidget);

      // Typing alone (debounce) also sends nothing under the limit.
      await tester.enterText(find.byKey(const ValueKey('search-field')), 'z');
      await tester.pump(kSearchDebounce * 2);
      expect(env.channels.searches, isEmpty);
    });

    testWidgets('2 or more characters search the trimmed text; results keep the server order with badges', (
      tester,
    ) async {
      final env = await _openSearch(tester);
      await _type(tester, '  au  ');
      expect(env.channels.searches, ['au']);
      expect(find.byKey(const ValueKey('search-hint')), findsNothing);
      expect(find.text('Results for “au”'), findsOneWidget);
      expect(find.text('3 channels'), findsOneWidget);

      // Order of the list = order of the response (live first, offline after).
      double top(String handle) => tester.getTopLeft(find.byKey(ValueKey('search-result-$handle'))).dy;
      expect(top('aurora'), lessThan(top('chef_mia')));
      expect(top('chef_mia'), lessThan(top('trail_ben')));

      final aurora = find.byKey(const ValueKey('search-result-aurora'));
      expect(find.descendant(of: aurora, matching: find.text('LIVE')), findsOneWidget);
      expect(find.descendant(of: aurora, matching: find.text('Night drive')), findsOneWidget);
      expect(find.descendant(of: aurora, matching: find.text('1,840')), findsOneWidget);
      final chef = find.byKey(const ValueKey('search-result-chef_mia'));
      expect(find.descendant(of: chef, matching: find.text('Reconnecting')), findsOneWidget);
      expect(find.descendant(of: chef, matching: find.text("Chef Mia's live")), findsOneWidget);
      final ben = find.byKey(const ValueKey('search-result-trail_ben'));
      expect(find.descendant(of: ben, matching: find.text('Offline')), findsOneWidget);
      expect(find.descendant(of: ben, matching: find.byIcon(Icons.remove_red_eye_outlined)), findsNothing);
    });

    testWidgets('typing runs the search after the debounce, without Enter', (tester) async {
      final env = await _openSearch(tester);
      await tester.enterText(find.byKey(const ValueKey('search-field')), 'aur');
      await tester.pump(const Duration(milliseconds: 100));
      expect(env.channels.searches, isEmpty);
      await tester.pump(kSearchDebounce);
      await tester.pumpAndSettle();
      expect(env.channels.searches, ['aur']);
      expect(find.byKey(const ValueKey('search-results')), findsOneWidget);
    });

    testWidgets('tapping a result opens the channel page', (tester) async {
      await _openSearch(tester);
      await _type(tester, 'ben');
      await tester.tap(find.byKey(const ValueKey('search-result-trail_ben')));
      await tester.pumpAndSettle();
      expect(find.byType(ChannelScreen), findsOneWidget);
      expect(find.text('Trail Ben is offline'), findsOneWidget);
    });

    testWidgets('no match: empty state with the query', (tester) async {
      final env = await _openSearch(tester, setUp: (e) => e.channels.searchResults = []);
      await _type(tester, 'zzz');
      expect(env.channels.searches, ['zzz']);
      expect(find.byKey(const ValueKey('search-empty')), findsOneWidget);
      expect(find.text('No channels found'), findsOneWidget);
      expect(find.text('Nothing matches “zzz”. Try another name or a shorter word.'), findsOneWidget);
    });

    testWidgets('an error offers a retry', (tester) async {
      final env = await _openSearch(tester, setUp: (e) => e.channels.searchError = const ApiException());
      await _type(tester, 'aurora');
      expect(find.byKey(const ValueKey('search-error')), findsOneWidget);
      env.channels.searchError = null;
      await tester.tap(find.text('Try again'));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('search-results')), findsOneWidget);
    });

    testWidgets('Traditional Chinese: hint and results header', (tester) async {
      final env = await _openSearch(tester, locale: const Locale('zh', 'TW'));
      expect(find.text('請輸入至少 2 個字元，按 Enter 以名稱、帳號或標題搜尋。'), findsOneWidget);
      await _type(tester, 'aurora');
      expect(env.channels.searches, ['aurora']);
      expect(find.text('「aurora」的搜尋結果'), findsOneWidget);
      expect(find.text('3 個頻道'), findsOneWidget);
    });

    testWidgets('the search icon is on Home only', (tester) async {
      final env = TestEnv(me: fakeMe());
      await pumpApp(tester, env, size: _phone);
      expect(find.byKey(const ValueKey('search-button')), findsOneWidget);
      await tester.tap(find.text('Settings').last);
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('search-button')), findsNothing);
    });
  });
}
