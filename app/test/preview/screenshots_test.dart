// Preview screenshots for design review (not part of the regular run): renders the real app, with fake data and a
// placeholder instead of video, at 390×844 logical px in English and Traditional Chinese.
//
//   tool/preview_shots.sh [output-dir] [cjk-font-file]
//
// Environment: PREVIEW_SHOTS=1 enables the test; PREVIEW_DIR is the output directory (default: <tmp>/t8-shots);
// PREVIEW_CJK_FONT is a CJK font file for Traditional Chinese (default: searched in the usual system font folders).
import 'dart:io';
import 'dart:ui' as ui;

import 'package:api_client/api_client.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:nexlive/app.dart';
import 'package:nexlive/core/locale.dart';
import 'package:nexlive/features/chat/chat_protocol.dart' show ChatReplayPage;
import 'package:nexlive/features/player/stream_player.dart' show StreamPlayerSpec, videoSurfaceBuilderProvider;
import 'package:nexlive/routing/router.dart';
import 'package:nexlive/ui/cover.dart';
import 'package:video_player/video_player.dart' show VideoPlayerController;

import '../helpers/chat_fakes.dart';
import '../helpers/fakes.dart';
import '../helpers/test_app.dart';

final bool _enabled = Platform.environment['PREVIEW_SHOTS'] == '1';

Directory get _outDir =>
    Directory(Platform.environment['PREVIEW_DIR'] ?? '${Directory.systemTemp.path}/t8-shots')
      ..createSync(recursive: true);

/// Finds a CJK font file: PREVIEW_CJK_FONT, else the usual system font folders (Linux, macOS).
File? _findCjkFont() {
  final fromEnv = Platform.environment['PREVIEW_CJK_FONT'];
  if (fromEnv != null && fromEnv.isNotEmpty) return File(fromEnv).existsSync() ? File(fromEnv) : null;
  final home = Platform.environment['HOME'];
  final roots = [
    '/usr/share/fonts',
    '/usr/local/share/fonts',
    if (home != null) '$home/.fonts',
    if (home != null) '$home/.local/share/fonts',
    '/System/Library/Fonts',
    '/Library/Fonts',
  ];
  final wanted = RegExp(
    r'(NotoSansCJK|NotoSansTC|NotoSansHant|PingFang|msjh)[^/]*\.(ttf|otf|ttc)$',
    caseSensitive: false,
  );
  for (final root in roots) {
    final dir = Directory(root);
    if (!dir.existsSync()) continue;
    final files =
        dir
            .listSync(recursive: true, followLinks: false)
            .whereType<File>()
            .where((f) => wanted.hasMatch(f.path))
            .toList()
          ..sort((a, b) => a.path.length.compareTo(b.path.length));
    final regular = files.where((f) => RegExp(r'regular', caseSensitive: false).hasMatch(f.path));
    if (regular.isNotEmpty) return regular.first;
    if (files.isNotEmpty) return files.first;
  }
  return null;
}

/// A monospace font (stream key and Server URL boxes): DejaVu, Liberation, Noto or Menlo from the system folders.
File? _findMonoFont() {
  final home = Platform.environment['HOME'];
  final roots = [
    '/usr/share/fonts',
    '/usr/local/share/fonts',
    if (home != null) '$home/.fonts',
    if (home != null) '$home/.local/share/fonts',
    '/System/Library/Fonts',
    '/Library/Fonts',
  ];
  final wanted = RegExp(
    r'/(DejaVuSansMono|LiberationMono-Regular|NotoSansMono-Regular|Menlo)[^/]*\.(ttf|otf|ttc)$',
    caseSensitive: false,
  );
  for (final root in roots) {
    final dir = Directory(root);
    if (!dir.existsSync()) continue;
    for (final f in dir.listSync(recursive: true, followLinks: false).whereType<File>()) {
      if (wanted.hasMatch(f.path) && !RegExp(r'bold|oblique|italic', caseSensitive: false).hasMatch(f.path)) return f;
    }
  }
  return null;
}

/// The Material icon font of the Flutter SDK (`flutter test` does not register it for this package set).
File? _findIconFont() {
  final root = Platform.environment['FLUTTER_ROOT'];
  if (root == null) return null;
  final f = File('$root/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
  return f.existsSync() ? f : null;
}

Future<void> _loadFont(String family, List<Future<ByteData>> sources) async {
  final loader = FontLoader(family);
  for (final s in sources) {
    loader.addFont(s);
  }
  await loader.load();
}

/// Looks like a video: dark gradient from the channel hues, a play icon and the control bar.
class _PreviewPlayerHost {
  Widget build(BuildContext context, StreamPlayerSpec spec) => _PreviewPlayer(spec: spec);
}

class _PreviewPlayer extends StatelessWidget {
  const _PreviewPlayer({required this.spec});

  final StreamPlayerSpec spec;

  @override
  Widget build(BuildContext context) {
    final hues = coverHues('aurora');
    Color c(int h, double l) => HSLColor.fromAHSL(1, h.toDouble(), 0.5, l).toColor();
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [c(hues.h1, 0.16), c(hues.h2, 0.08)],
        ),
      ),
      child: Stack(
        children: [
          const Center(child: Icon(Icons.play_circle_outline, size: 56, color: Color(0x66FFFFFF))),
          if (spec.controls)
            const Positioned(
              left: 8,
              right: 8,
              bottom: 4,
              child: Row(
                children: [
                  Icon(Icons.pause, color: Colors.white),
                  Spacer(),
                  Icon(Icons.volume_up, color: Colors.white),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// The picture of the replay player: the same dark gradient as the live placeholder.
Widget _previewSurface(VideoPlayerController controller) => _PreviewPlayer(spec: _previewSpec);

final _previewSpec = StreamPlayerSpec(url: '', muted: false, controls: false, onPlayingChanged: _ignore);

void _ignore(bool _) {}

final _now = DateTime.utc(2026, 12, 4, 20, 42, 13);

Me _me() => Me(
  id: 'u1',
  email: 'streamer@example.com',
  emailVerified: true,
  handle: 'streamer',
  displayName: 'Streamer',
  locale: 'en',
  role: Role.user,
);

/// The owner of `@aurora` (moderation menu on the channel page).
Me _owner() => Me(
  id: 'u-aurora',
  email: 'aurora@example.com',
  emailVerified: true,
  handle: 'aurora',
  displayName: 'Aurora',
  locale: 'en',
  role: Role.user,
);

/// Messages of the demo chat; the texts are what viewers typed (shown as they are, in both languages).
final _chatHistory = [
  chatMessageJson('c1', userId: 'u-ann', name: 'Ann', text: 'this synth line is unreal', offsetMs: 1000),
  chatMessageJson(
    'c2',
    userId: 'u-aurora',
    name: 'Aurora',
    streamer: true,
    text: 'thanks for hanging out tonight!',
    offsetMs: 9000,
  ),
  chatMessageJson('c3', userId: 'u-bob', name: 'Bob', text: 'playlist? https://example.com/playlist', offsetMs: 14000),
  chatMessageJson('c4', userId: 'u-cy', name: 'Cy', text: '<b>first time here</b> 你好 👋', offsetMs: 21000),
  chatMessageJson('c5', userId: 'u-ann', name: 'Ann', text: 'turn it up a little', offsetMs: 30000),
];

final _replayChat = [
  for (final (i, e) in [
    ('Ann', 'here for the sunset part', 600000),
    ('Bob', 'that drop at 18 minutes', 1020000),
    ('Cy', 'saving this one 💜', 1100000),
    ('Ann', 'lights are perfect', 1121000),
    ('Bob', 'not yet shown', 1300000),
  ].indexed)
    chatMessage('rc$i', userId: 'u-${e.$1.toLowerCase()}', name: e.$1, text: e.$2, offsetMs: e.$3),
];

FakeChannelsRepository _repo() {
  final r = FakeChannelsRepository();
  r.live = [
    publicChannel(handle: 'aurora', displayName: 'Aurora', title: 'Late night drive · synthwave', viewers: 1840),
    publicChannel(handle: 'pixel_pete', displayName: 'Pixel Pete', title: 'Speedrun practice', viewers: 960),
    publicChannel(handle: 'chef_mia', displayName: 'Chef Mia', status: PublicChannelStatus.reconnecting, viewers: 85),
    publicChannel(handle: 'lofi_luna', displayName: 'Lofi Luna', title: 'Lofi beats to study to', viewers: 42),
  ];
  r.byHandle['aurora'] = r.live.first;
  r.byHandle['chef_mia'] = r.live[2];
  r.byHandle['trail_ben'] = publicChannel(
    handle: 'trail_ben',
    displayName: 'Trail Ben',
    status: PublicChannelStatus.offline,
    viewers: 0,
  );
  r.byHandle['synth_sam'] = publicChannel(
    handle: 'synth_sam',
    displayName: 'Synth Sam',
    status: PublicChannelStatus.disabled,
    viewers: 0,
  );
  r.my = creatorChannel(
    title: 'Streamer plays',
    quality: QualityMode.abr,
    serverUrl: 'rtmps://ingest-abr.example.com/live',
    urlChanged: true,
    recent: [
      Broadcast(
        startedAt: DateTime.utc(2026, 12, 3, 19),
        endedAt: DateTime.utc(2026, 12, 3, 20, 2, 3),
        state: BroadcastState.ended,
        replay: BroadcastReplay(id: 'r1', state: ReplayState.ready),
      ),
      Broadcast(
        startedAt: DateTime.utc(2026, 12, 2, 19),
        endedAt: DateTime.utc(2026, 12, 2, 19, 45),
        state: BroadcastState.ended,
        replay: BroadcastReplay(id: 'r2', state: ReplayState.processing),
      ),
      Broadcast(
        startedAt: DateTime.utc(2026, 12, 1, 18, 30),
        endedAt: DateTime.utc(2026, 12, 1, 18, 35),
        state: BroadcastState.interrupted,
        replay: null,
      ),
    ],
  );
  final aurora = [
    for (final (i, title) in ['Late night drive · synthwave', null, 'Rainy city set'].indexed)
      replayOf(
        id: 'r${i + 1}',
        title: title,
        startedAt: DateTime.utc(2026, 12, 3 - i, 12),
        durationSecs: [3723, 2710, 1495][i],
        chatReplayUrl: null,
      ),
  ];
  r.replaysByHandle['aurora'] = aurora;
  r.replaysByHandle['trail_ben'] = [
    replayOf(id: 'b1', handle: 'trail_ben', displayName: 'Trail Ben', title: 'Sunrise ridge walk', durationSecs: 2210),
    replayOf(id: 'b2', handle: 'trail_ben', displayName: 'Trail Ben', title: null, durationSecs: 960),
  ];
  r.myReplayList = [
    replayOf(
      id: 'm1',
      handle: 'streamer',
      displayName: 'Streamer',
      title: 'Streamer plays',
      startedAt: DateTime.utc(2026, 12, 3, 12),
      durationSecs: 3603,
    ),
    replayOf(
      id: 'm2',
      handle: 'streamer',
      displayName: 'Streamer',
      title: null,
      startedAt: DateTime.utc(2026, 12, 2, 12),
      durationSecs: 2700,
      state: ReplayState.processing,
    ),
    replayOf(
      id: 'm3',
      handle: 'streamer',
      displayName: 'Streamer',
      title: 'Speedrun night',
      startedAt: DateTime.utc(2026, 12, 1, 12),
      durationSecs: 125,
      state: ReplayState.failed,
    ),
  ];
  r.searchResults = [
    r.live.first,
    r.live[1],
    publicChannel(handle: 'streamer', displayName: 'Streamer', status: PublicChannelStatus.offline, viewers: 0),
  ];
  r.byHandle['streamer'] = r.searchResults.last;
  return r;
}

void main() {
  final shotsKey = GlobalKey();
  late Directory out;
  var cjkLoaded = false;
  String? cjkNote;

  setUpAll(() async {
    out = _outDir;
    await _loadFont('Inter', [
      for (final w in ['Regular', 'Medium', 'SemiBold', 'Bold', 'ExtraBold'])
        rootBundle.load('assets/fonts/Inter-$w.ttf'),
    ]);
    final icons = _findIconFont();
    if (icons != null) await _loadFont('MaterialIcons', [Future.value(ByteData.sublistView(icons.readAsBytesSync()))]);
    final mono = _findMonoFont();
    await _loadFont('monospace', [
      mono != null
          ? Future.value(ByteData.sublistView(mono.readAsBytesSync()))
          : rootBundle.load('assets/fonts/Inter-Medium.ttf'),
    ]);
    final cjk = _findCjkFont();
    if (cjk == null) {
      cjkNote = 'no CJK font found: Traditional Chinese shots show boxes (set PREVIEW_CJK_FONT)';
    } else {
      final bytes = cjk.readAsBytesSync();
      final data = ByteData.sublistView(Uint8List.fromList(bytes));
      // The theme falls back to these family names (NxType.fontFamilyFallback).
      // The test engine resolves unknown names such as `system-ui` to the Ahem box font, which would win over the
      // CJK entries behind it, so every name of the fallback list gets the CJK font.
      for (final family in [
        'Noto Sans CJK TC',
        'Noto Sans TC',
        'PingFang TC',
        'Microsoft JhengHei',
        'system-ui',
        '-apple-system',
        'Segoe UI',
        'sans-serif',
      ]) {
        await _loadFont(family, [Future.value(data)]);
      }
      cjkLoaded = true;
      cjkNote = 'CJK font: ${cjk.uri.pathSegments.last}';
    }
    // ignore: avoid_print
    print('preview output: ${out.path}; $cjkNote');
  });

  Future<void> shoot(
    WidgetTester tester,
    String name, {
    required String path,
    required Locale locale,
    FakeChannelsRepository? repo,
    double height = 844,
    bool settle = true,
    bool guest = false,
    Me? me,
    void Function(TestEnv env)? prepare,
    Future<void> Function(TestEnv env)? after,
  }) async {
    final env = TestEnv(
      me: guest ? null : (me ?? _me()),
      channels: repo ?? _repo(),
      clock: () => _now,
      playerBuilder: _PreviewPlayerHost().build,
    );
    prepare?.call(env);
    reduceMotion(tester);
    tester.view.physicalSize = Size(390 * 2, height * 2);
    tester.view.devicePixelRatio = 2;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      RepaintBoundary(
        key: shotsKey,
        child: ProviderScope(
          retry: (_, _) => null,
          overrides: [
            ...env.overrides,
            initialLocalePreferenceProvider.overrideWithValue(locale),
            videoSurfaceBuilderProvider.overrideWithValue(_previewSurface),
          ],
          child: const NexliveApp(),
        ),
      ),
    );
    await settleFrames(tester, settle: settle);
    final container = ProviderScope.containerOf(tester.element(find.byType(MaterialApp)));
    container.read(routerProvider).go(path);
    await settleFrames(tester, settle: settle);
    if (after != null) await after(env);
    await tester.pump(const Duration(milliseconds: 50));
    final boundary = tester.renderObject<RenderRepaintBoundary>(find.byKey(shotsKey));
    final bytes = await tester.runAsync(() async {
      final image = await boundary.toImage(pixelRatio: 2);
      final data = await image.toByteData(format: ui.ImageByteFormat.png);
      return data!.buffer.asUint8List();
    });
    final tag = locale.languageCode == 'zh' ? 'zh_TW' : 'en';
    File('${out.path}/$name-$tag.png').writeAsBytesSync(bytes!);
  }

  const locales = [Locale('en'), Locale('zh', 'TW')];
  final skip = _enabled ? false : 'set PREVIEW_SHOTS=1 (see tool/preview_shots.sh)';

  for (final locale in locales) {
    final tag = locale.languageCode == 'zh' ? 'zh_TW' : 'en';
    group('screenshots $tag', skip: skip, () {
      testWidgets('home', (tester) async {
        await shoot(tester, '01-home', path: '/', locale: locale);
        await shoot(tester, '01-home-full', path: '/', locale: locale, height: 1500);
      });
      testWidgets('home, nobody live', (tester) async {
        await shoot(tester, '02-home-empty', path: '/', locale: locale, repo: _repo()..live = []);
      });
      testWidgets('channel page: live', (tester) async {
        await shoot(tester, '03-channel-live', path: '/@aurora', locale: locale);
      });
      testWidgets('channel page: reconnecting', (tester) async {
        await shoot(tester, '04-channel-reconnecting', path: '/@chef_mia', locale: locale);
      });
      testWidgets('channel page: offline', (tester) async {
        await shoot(tester, '05-channel-offline', path: '/@trail_ben', locale: locale);
      });
      testWidgets('channel page: unavailable', (tester) async {
        await shoot(tester, '06-channel-unavailable', path: '/@synth_sam', locale: locale);
      });
      testWidgets('channel page: not found', (tester) async {
        await shoot(tester, '07-channel-notfound', path: '/@ghost', locale: locale);
      });
      testWidgets('creator dashboard: offline with the Server URL notice', (tester) async {
        await shoot(tester, '08-creator-offline-urlchanged', path: '/creator', locale: locale);
        await shoot(tester, '08-creator-offline-urlchanged-full', path: '/creator', locale: locale, height: 1900);
      });
      testWidgets('creator dashboard: live', (tester) async {
        final repo = _repo();
        repo.my = creatorChannel(
          status: CreatorChannelStatus.live,
          title: 'Streamer plays',
          startedAt: DateTime.utc(2026, 12, 4, 20),
          recent: repo.my.recentBroadcasts,
        );
        await shoot(tester, '09-creator-live', path: '/creator', locale: locale, repo: repo);
        await shoot(tester, '09-creator-live-full', path: '/creator', locale: locale, repo: repo, height: 1700);
      });
      testWidgets('creator dashboard: preparing and disabled', (tester) async {
        await shoot(
          tester,
          '10-creator-preparing',
          path: '/creator',
          locale: locale,
          repo: _repo()..my = creatorChannel(status: CreatorChannelStatus.preparing),
          settle: false,
        );
        await shoot(
          tester,
          '11-creator-disabled',
          path: '/creator',
          locale: locale,
          repo: _repo()..my = creatorChannel(status: CreatorChannelStatus.disabled),
        );
      });
      testWidgets('channel settings', (tester) async {
        await shoot(tester, '12-creator-settings', path: '/creator/settings', locale: locale);
        await shoot(tester, '12-creator-settings-full', path: '/creator/settings', locale: locale, height: 2500);
      });
      testWidgets('setup guide', (tester) async {
        await shoot(tester, '13-creator-guide', path: '/creator/guide', locale: locale);
        await shoot(tester, '13-creator-guide-full', path: '/creator/guide', locale: locale, height: 2300);
      });
      testWidgets('search', (tester) async {
        await shoot(tester, '15-search-hint', path: '/search', locale: locale);
        await shoot(
          tester,
          '16-search-results',
          path: '/search',
          locale: locale,
          after: (env) async {
            await tester.enterText(find.byKey(const ValueKey('search-field')), 'er');
            await tester.testTextInput.receiveAction(TextInputAction.search);
            await tester.pumpAndSettle();
          },
        );
        await shoot(
          tester,
          '17-search-empty',
          path: '/search',
          locale: locale,
          repo: _repo()..searchResults = [],
          after: (env) async {
            await tester.enterText(find.byKey(const ValueKey('search-field')), 'zzz');
            await tester.testTextInput.receiveAction(TextInputAction.search);
            await tester.pumpAndSettle();
          },
        );
      });
      testWidgets('replays: channel section, replay page, creator list', (tester) async {
        await shoot(tester, '18-channel-replays', path: '/@trail_ben', locale: locale, height: 1100);
        await shoot(tester, '19-channel-live-replays-full', path: '/@aurora', locale: locale, height: 1600);
        await shoot(
          tester,
          '20-replay-page',
          path: '/@aurora/replays/r1',
          locale: locale,
          after: (env) async {
            env.video.last.moveTo(const Duration(minutes: 18, seconds: 42));
            await tester.pump();
          },
        );
        await shoot(tester, '21-replay-notfound', path: '/@aurora/replays/ghost', locale: locale);
        await shoot(tester, '22-creator-replays', path: '/creator/replays', locale: locale, height: 1100);
      });
      Future<void> hello(WidgetTester t, TestEnv env, Map<String, Object?> frame) async {
        env.sockets.last.frame(frame);
        await t.pump();
        await t.pump();
      }

      testWidgets('chat: live panel', (tester) async {
        await shoot(
          tester,
          '23-chat-live',
          path: '/@aurora',
          locale: locale,
          height: 1300,
          after: (env) => hello(tester, env, helloJson(history: _chatHistory)),
        );
      });
      testWidgets('chat: guest prompt', (tester) async {
        await shoot(
          tester,
          '24-chat-guest',
          path: '/@aurora',
          locale: locale,
          height: 1300,
          guest: true,
          after: (env) =>
              hello(tester, env, helloJson(canPost: false, reason: 'login_required', history: _chatHistory)),
        );
      });
      testWidgets('chat: owner menu', (tester) async {
        await shoot(
          tester,
          '25-chat-owner-menu',
          path: '/@aurora',
          locale: locale,
          height: 1300,
          me: _owner(),
          after: (env) async {
            await hello(tester, env, helloJson(history: _chatHistory));
            await tester.tap(find.byKey(const ValueKey('chat-menu-c3')));
            await tester.pumpAndSettle();
          },
        );
      });
      testWidgets('chat: owner ban dialog', (tester) async {
        await shoot(
          tester,
          '26-chat-ban-dialog',
          path: '/@aurora',
          locale: locale,
          height: 1300,
          me: _owner(),
          after: (env) async {
            await hello(tester, env, helloJson(history: _chatHistory));
            await tester.tap(find.byKey(const ValueKey('chat-menu-c3')));
            await tester.pumpAndSettle();
            await tester.tap(find.byKey(const ValueKey('chat-ban')));
            await tester.pumpAndSettle();
          },
        );
      });
      testWidgets('chat: banned note', (tester) async {
        await shoot(
          tester,
          '27-chat-banned',
          path: '/@aurora',
          locale: locale,
          height: 1300,
          after: (env) => hello(tester, env, helloJson(canPost: false, reason: 'banned', history: _chatHistory)),
        );
      });
      testWidgets('chat: closed room', (tester) async {
        await shoot(
          tester,
          '28-chat-closed',
          path: '/@trail_ben',
          locale: locale,
          height: 1300,
          after: (env) => hello(tester, env, helloJson(room: 'closed', history: _chatHistory)),
        );
      });
      testWidgets('channel settings: banned users', (tester) async {
        await shoot(
          tester,
          '29-creator-settings-bans',
          path: '/creator/settings',
          locale: locale,
          height: 3000,
          prepare: (env) => env.chat.bansList = [
            ChatBan(userId: 'b1', displayName: 'Spammer 99', bannedAt: DateTime.utc(2026, 12, 4, 19, 12)),
            ChatBan(userId: 'b2', displayName: 'Rude Rick', bannedAt: DateTime.utc(2026, 12, 3, 21, 5)),
            ChatBan(userId: 'b3', displayName: '洗版仔', bannedAt: DateTime.utc(2026, 12, 2, 8, 30)),
          ],
        );
      });
      testWidgets('replay with chat replay', (tester) async {
        final repo = _repo();
        repo.replaysByHandle['aurora'] = [
          replayOf(
            id: 'r1',
            title: 'Late night drive · synthwave',
            startedAt: DateTime.utc(2026, 12, 3, 12),
            durationSecs: 3723,
            chatReplayUrl: '/chat/replays/r1/messages',
          ),
        ];
        await shoot(
          tester,
          '30-replay-chat',
          path: '/@aurora/replays/r1',
          locale: locale,
          repo: repo,
          height: 1250,
          prepare: (env) => env.chat.replayHandler = (url, from) async {
            final rest = _replayChat.where((m) => m.offsetMs >= from).toList();
            return ChatReplayPage(messages: rest, nextFromMs: null);
          },
          after: (env) async {
            env.video.last.moveTo(const Duration(minutes: 18, seconds: 42));
            await tester.pump();
            await tester.pump();
          },
        );
      });
      testWidgets('settings (account)', (tester) async {
        await shoot(tester, '14-settings', path: '/settings', locale: locale);
      });
    });
  }

  tearDownAll(() {
    // ignore: avoid_print
    print('preview: ${cjkLoaded ? 'CJK rendered with a system font' : 'CJK NOT loaded'}');
  });
}
