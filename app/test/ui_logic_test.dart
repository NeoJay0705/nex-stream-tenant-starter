import 'dart:math';
import 'dart:typed_data';

import 'package:flutter/painting.dart' show HSLColor;
import 'package:flutter_test/flutter_test.dart';
import 'package:nexlive/core/channels/viewer_id.dart';
import 'package:nexlive/core/cover_picker.dart';
import 'package:nexlive/theme/tokens.g.dart';
import 'package:nexlive/ui/cover.dart';
import 'package:nexlive/ui/format.dart';

void main() {
  group('generated cover (D7, same vectors as web/src/lib/cover.test.ts)', () {
    test('FNV-1a 32 reference vectors', () {
      expect(fnv1a32(''), 0x811c9dc5);
      expect(fnv1a32('a'), 0xe40c292c);
      expect(fnv1a32('foobar'), 0xbf9cf968);
    });

    test('hues: h1 = hash % 360, h2 = (h1 + 40) % 360', () {
      expect(coverHues('streamer'), (h1: 286, h2: 326));
      expect(coverHues('aurora'), (h1: 25, h2: 65));
      expect(coverHues('a'), (h1: 340, h2: 20)); // wraps
    });

    test('gradient uses the token saturation and lightness', () {
      final g = generatedGradient('aurora');
      expect(g.colors, hasLength(2));
      final from = HSLColor.fromColor(g.colors.first);
      final to = HSLColor.fromColor(g.colors.last);
      expect(from.hue, closeTo(25, 1));
      expect(to.hue, closeTo(65, 1));
      expect(from.saturation, closeTo(NxCover.saturation / 100, 0.01));
      expect(from.lightness, closeTo(NxCover.lightnessFrom / 100, 0.01));
      expect(to.lightness, closeTo(NxCover.lightnessTo / 100, 0.01));
    });

    test('initials', () {
      expect(initials('Chef Mia'), 'CM');
      expect(initials('Aurora'), 'Au');
      expect(initials('  pixel   pete  '), 'pp');
      expect(initials('小明'), '小');
      expect(initials(''), '?');
    });
  });

  group('formatting', () {
    test('viewer counts', () {
      expect(formatCount(5, 'en'), '5');
      expect(formatCount(1840, 'en'), '1,840');
      expect(formatCount(12000, 'en'), '12K');
      expect(formatCount(15400, 'en'), '15.4K');
      expect(formatCount(12000, 'zh_TW'), '1.2萬');
    });

    test('duration', () {
      expect(formatDuration(const Duration(hours: 1, minutes: 2, seconds: 3)), '01:02:03');
      expect(formatDuration(const Duration(seconds: -5)), '00:00:00');
      expect(formatDuration(const Duration(hours: 100)), '100:00:00');
    });
  });

  group('cover validation', () {
    test('sniffs JPEG, PNG and WebP', () {
      expect(sniffImageMime(Uint8List.fromList([0xff, 0xd8, 0xff, 0])), 'image/jpeg');
      expect(sniffImageMime(Uint8List.fromList([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])), 'image/png');
      expect(sniffImageMime(Uint8List.fromList([...'RIFF'.codeUnits, 0, 0, 0, 0, ...'WEBP'.codeUnits])), 'image/webp');
      expect(sniffImageMime(Uint8List.fromList('GIF89a'.codeUnits)), isNull);
      expect(sniffImageMime(Uint8List(0)), isNull);
    });

    test('limits: 5 MB is the largest accepted size', () async {
      final png = Uint8List.fromList([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
      expect((await validateCover(PickedImage.memory('a.png', png))).problem, isNull);
      expect(
        (await validateCover(PickedImage(name: 'a.png', length: kMaxCoverBytes + 1, read: () async => png))).problem,
        CoverProblem.tooBig,
      );
      expect(
        (await validateCover(PickedImage.memory('a.txt', Uint8List.fromList('hello world!'.codeUnits)))).problem,
        CoverProblem.badType,
      );
    });
  });

  test('viewer ids are random version 4 UUIDs', () {
    final ids = {for (var i = 0; i < 50; i++) generateUuidV4()};
    expect(ids, hasLength(50));
    for (final id in ids) {
      expect(id, matches(RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$')));
    }
    expect(generateUuidV4(Random(1)), generateUuidV4(Random(1))); // seedable for tests
  });
}
