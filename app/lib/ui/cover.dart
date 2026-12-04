import 'dart:convert';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';

import '../core/config.dart';
import '../theme/tokens.g.dart';

/// FNV-1a 32-bit hash of the UTF-8 bytes of [text] (D7, same as `web/src/lib/cover.ts`).
int fnv1a32(String text) {
  var hash = 0x811c9dc5;
  for (final byte in utf8.encode(text)) {
    hash ^= byte;
    hash = (hash * 0x01000193) & 0xffffffff;
  }
  return hash;
}

/// Hues of the generated cover: `h1 = hash % 360`, `h2 = (h1 + 40) % 360`.
({int h1, int h2}) coverHues(String handle) {
  final h1 = fnv1a32(handle) % 360;
  return (h1: h1, h2: (h1 + NxCover.hueOffset) % 360);
}

/// One or two characters: first letters of the first two words, else the first two characters
/// (one for a CJK first character).
String initials(String displayName) {
  final words = displayName.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty).toList();
  if (words.length >= 2) return _first(words[0]) + _first(words[1]);
  if (words.isEmpty) return '?';
  final chars = words[0].runes.map(String.fromCharCode).toList();
  final first = chars.first;
  final c = first.runes.first;
  final cjk = (c >= 0x3000 && c <= 0x9fff) || (c >= 0xf900 && c <= 0xfaff);
  return cjk ? first : chars.take(2).join();
}

String _first(String word) => String.fromCharCode(word.runes.first);

LinearGradient generatedGradient(String handle) {
  final hues = coverHues(handle);
  Color hsl(int hue, int lightness) =>
      HSLColor.fromAHSL(1, hue.toDouble(), NxCover.saturation / 100, lightness / 100).toColor();
  return LinearGradient(
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
    colors: [hsl(hues.h1, NxCover.lightnessFrom), hsl(hues.h2, NxCover.lightnessTo)],
  );
}

/// Channel cover: the uploaded image (path resolved against the API origin), or the D7 gradient with initials.
class ChannelCover extends ConsumerWidget {
  const ChannelCover({
    required this.handle,
    required this.displayName,
    this.coverUrl,
    this.initialsSize = 48,
    super.key,
  });

  final String handle;
  final String displayName;
  final String? coverUrl;
  final double initialsSize;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final generated = _Generated(handle: handle, displayName: displayName, fontSize: initialsSize);
    final url = coverUrl;
    if (url == null || url.isEmpty) return generated;
    return Image.network(
      resolveApiUrl(ref.watch(apiBaseUrlProvider), url),
      fit: BoxFit.cover,
      width: double.infinity,
      height: double.infinity,
      excludeFromSemantics: true,
      loadingBuilder: (context, child, progress) => progress == null ? child : generated,
      errorBuilder: (context, error, stack) => generated,
    );
  }
}

class _Generated extends StatelessWidget {
  const _Generated({required this.handle, required this.displayName, required this.fontSize});

  final String handle;
  final String displayName;
  final double fontSize;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: DecoratedBox(
        decoration: BoxDecoration(gradient: generatedGradient(handle)),
        child: DecoratedBox(
          decoration: const BoxDecoration(
            gradient: RadialGradient(
              center: Alignment(-0.6, -1),
              radius: 1.1,
              colors: [Color(0x47FFFFFF), Color(0x00FFFFFF)],
              stops: [0, 0.6],
            ),
          ),
          child: Center(
            child: Text(
              initials(displayName),
              style: TextStyle(
                fontSize: fontSize,
                fontWeight: NxType.weightExtrabold,
                letterSpacing: -fontSize * 0.02,
                color: const Color(0xD9FFFFFF),
                shadows: const [Shadow(blurRadius: 12, color: Color(0x66000000))],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Round generated avatar (no avatar upload in iteration 1, P13).
class ChannelAvatar extends StatelessWidget {
  const ChannelAvatar({required this.handle, required this.displayName, this.size = 40, super.key});

  final String handle;
  final String displayName;
  final double size;

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: Container(
        width: size,
        height: size,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: generatedGradient(handle),
          border: Border.all(color: const Color(0x33FFFFFF)),
        ),
        child: Text(
          initials(displayName),
          style: TextStyle(fontSize: size * 0.34, fontWeight: NxType.weightBold, color: Colors.white),
        ),
      ),
    );
  }
}
