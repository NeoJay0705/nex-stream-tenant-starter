import 'dart:typed_data';

import 'package:api_client/api_client.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/cover_picker.dart';
import 'package:nexlive/features/creator/channel_settings_screen.dart';
import 'package:nexlive/features/creator/guide_screen.dart';

import 'helpers/fakes.dart';
import 'helpers/test_app.dart';

const _phone = Size(390, 2400);

Future<TestEnv> _pumpSettings(WidgetTester tester, {CreatorChannel? channel}) async {
  final env = TestEnv(me: fakeMe(handle: 'streamer'));
  env.channels.my = channel ?? creatorChannel();
  await pumpScreen(tester, const ChannelSettingsScreen(), env, scaffold: true, size: _phone);
  return env;
}

Future<void> _choose(WidgetTester tester, TestEnv env, PickedImage? image) async {
  env.picker.next = image;
  await tester.tap(find.byKey(const ValueKey('cover-choose')));
  await tester.pumpAndSettle();
}

void main() {
  group('channel settings: cover (fake picker, client-side checks)', () {
    testWidgets('a PNG shows a preview and uploads with its mime type', (tester) async {
      final env = await _pumpSettings(tester);
      expect(find.byKey(const ValueKey('cover-preview-generated')), findsOneWidget);
      expect(find.text('No file chosen'), findsOneWidget);

      await _choose(tester, env, PickedImage.memory('cover.png', kPngBytes));
      expect(find.byKey(const ValueKey('cover-preview-new')), findsOneWidget);
      expect(find.text('Preview — not uploaded yet'), findsOneWidget);
      expect(find.text('cover.png'), findsOneWidget);

      await tester.tap(find.text('Upload cover'));
      await tester.pumpAndSettle();
      expect(env.channels.uploads, hasLength(1));
      expect(env.channels.uploads.single.mimeType, 'image/png');
      expect(env.channels.uploads.single.filename, 'cover.png');
      expect(env.channels.uploads.single.length, kPngBytes.length);
      expect(find.text('Cover updated.'), findsOneWidget);
      expect(find.byKey(const ValueKey('cover-preview-current')), findsOneWidget);
    });

    testWidgets('JPEG and WebP are accepted by their first bytes, whatever the file name', (tester) async {
      final env = await _pumpSettings(tester);
      final jpeg = Uint8List.fromList([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46]);
      await _choose(tester, env, PickedImage.memory('photo.bin', jpeg));
      await tester.tap(find.text('Upload cover'));
      await tester.pumpAndSettle();
      expect(env.channels.uploads.last.mimeType, 'image/jpeg');

      final webp = Uint8List.fromList([...'RIFF'.codeUnits, 1, 0, 0, 0, ...'WEBP'.codeUnits, 0, 0]);
      await _choose(tester, env, PickedImage.memory('x.webp', webp));
      await tester.tap(find.text('Upload cover'));
      await tester.pumpAndSettle();
      expect(env.channels.uploads.last.mimeType, 'image/webp');
    });

    testWidgets('another type is refused before any upload and keeps the upload button off', (tester) async {
      final env = await _pumpSettings(tester);
      await _choose(tester, env, PickedImage.memory('notes.gif', Uint8List.fromList('GIF89a....'.codeUnits)));
      expect(find.text('Use a JPEG, PNG or WebP image.'), findsOneWidget);
      expect(find.byKey(const ValueKey('cover-preview-new')), findsNothing);
      expect(find.text('No file chosen'), findsOneWidget);
      await tester.tap(find.text('Upload cover'));
      await tester.pumpAndSettle();
      expect(env.channels.uploads, isEmpty);
    });

    testWidgets('a file over 5 MB is refused without being read', (tester) async {
      final env = await _pumpSettings(tester);
      var read = false;
      await _choose(
        tester,
        env,
        PickedImage(
          name: 'huge.png',
          length: kMaxCoverBytes + 1,
          read: () async {
            read = true;
            return kPngBytes;
          },
        ),
      );
      expect(find.text('The image is larger than 5 MB.'), findsOneWidget);
      expect(read, isFalse);
      expect(env.channels.uploads, isEmpty);
    });

    testWidgets('exactly 5 MB passes; cancelling the picker changes nothing', (tester) async {
      final env = await _pumpSettings(tester);
      final big = Uint8List(kMaxCoverBytes)..setAll(0, kPngBytes);
      await _choose(tester, env, PickedImage.memory('edge.png', big));
      expect(find.text('Preview — not uploaded yet'), findsOneWidget);
      await _choose(tester, env, null);
      expect(find.text('Preview — not uploaded yet'), findsOneWidget); // still the earlier choice
      expect(env.picker.calls, 2);
    });
  });

  group('channel settings: title and quality', () {
    testWidgets('title: save is off until it changes, sends the trimmed text, limit 100', (tester) async {
      final env = await _pumpSettings(tester, channel: creatorChannel(title: 'Old'));
      await tester.enterText(find.byKey(const ValueKey('title-field')), '  New title ');
      await tester.pump();
      await tester.tap(find.text('Save changes').first);
      await tester.pumpAndSettle();
      expect(env.channels.updates.single.title, 'New title');
      expect(find.text('Saved.'), findsOneWidget);

      await tester.enterText(find.byKey(const ValueKey('title-field')), 'x' * 101);
      await tester.pump();
      expect(find.text('Use at most 100 characters.'), findsOneWidget);
    });

    testWidgets('quality: warning is always shown; a change reports the new Server URL (P7)', (tester) async {
      final env = await _pumpSettings(tester);
      expect(find.byKey(const ValueKey('quality-warning')), findsOneWidget);
      expect(find.textContaining('changes your Server URL'), findsOneWidget);

      await tester.ensureVisible(find.byKey(const ValueKey('quality-abr')));
      await tester.tap(find.byKey(const ValueKey('quality-abr')));
      await tester.pump();
      await tester.tap(find.text('Save changes').last);
      await tester.pumpAndSettle();
      expect(env.channels.updates.single.quality, QualityMode.abr);
      expect(find.byKey(const ValueKey('quality-saved')), findsOneWidget);
      expect(find.textContaining('rtmps://ingest-abr.example.com/live'), findsOneWidget);
      expect(env.channels.my.serverUrlChanged, isTrue);
    });
  });

  group('setup guide', () {
    Future<TestEnv> pumpGuide(WidgetTester tester, CreatorChannel channel, {bool settle = true}) async {
      final env = TestEnv(me: fakeMe());
      env.channels.my = channel;
      await pumpScreen(tester, const GuideScreen(), env, scaffold: true, size: _phone, settle: settle);
      return env;
    }

    testWidgets('OBS tab: real Server URL and key row, recommended settings, codec rule for the current mode', (
      tester,
    ) async {
      await pumpGuide(tester, creatorChannel());
      expect(find.text('Paste this into Server:'), findsOneWidget);
      expect(find.text('rtmps://ingest.example.com/live'), findsOneWidget);
      expect(find.byKey(const ValueKey('guide-stream-key-value')), findsOneWidget);
      expect(find.text('3000–6000 Kbps'), findsOneWidget);
      expect(find.text('Codec rule'), findsOneWidget);
      expect(find.text('Your channel uses: Original quality only.'), findsOneWidget);
      expect(find.textContaining('Multiple qualities may be unavailable in test environments'), findsOneWidget);
    });

    testWidgets('Larix tab: full URL is Server URL, slash, key; the key is only fetched on show', (tester) async {
      final env = await pumpGuide(
        tester,
        creatorChannel(quality: QualityMode.abr, serverUrl: 'rtmps://ingest-abr.example.com/live'),
      );
      await tester.tap(find.text('Larix Broadcaster (phone)'));
      await tester.pumpAndSettle();
      expect(
        (tester.widget(find.byKey(const ValueKey('guide-full-url-value'))) as Text).data,
        startsWith('rtmps://ingest-abr.example.com/live/•'),
      );
      expect(env.channels.keyCalls, 0);
      await tester.tap(find.byKey(const ValueKey('guide-full-url-toggle')));
      await tester.pumpAndSettle();
      expect(
        (tester.widget(find.byKey(const ValueKey('guide-full-url-value'))) as Text).data,
        'rtmps://ingest-abr.example.com/live/nxsk_fake_key_0001',
      );
      expect(find.text('2000–4000 Kbps'), findsOneWidget);
      expect(find.text('Your channel uses: Multiple qualities.'), findsOneWidget);
    });

    testWidgets('preparing: only the notice, no values', (tester) async {
      await pumpGuide(tester, creatorChannel(status: CreatorChannelStatus.preparing), settle: false);
      expect(find.textContaining('still being prepared'), findsOneWidget);
      expect(find.byKey(const ValueKey('server-url-value')), findsNothing);
    });
  });
}
