#!/usr/bin/env bash
# Renders the preview screenshots (390×844 logical px, en and zh_TW) with widget tests on the host.
# Usage: tool/preview_shots.sh [output-dir] [cjk-font-file]
#   output-dir     default: <system temp>/t8-shots
#   cjk-font-file  a CJK font (.ttf/.otf/.ttc) for Traditional Chinese; default: searched in the system font folders.
#                  A Noto Sans CJK .ttc is reduced to its Traditional Chinese face when Python fontTools is available.
# Needs the Flutter SDK on PATH (see app/README.md).
set -euo pipefail
cd "$(dirname "$0")/.."

out="${1:-${TMPDIR:-/tmp}/t8-shots}"
font="${2:-${PREVIEW_CJK_FONT:-}}"

if [[ -z "$font" ]]; then
  for root in /usr/share/fonts /usr/local/share/fonts "$HOME/.fonts" "$HOME/.local/share/fonts" /System/Library/Fonts /Library/Fonts; do
    [[ -d "$root" ]] || continue
    found="$(find "$root" -type f \( -iname 'NotoSansCJK*Regular*.ttc' -o -iname 'NotoSansCJK*Regular*.otf' -o -iname 'NotoSansTC*Regular*' \) 2>/dev/null | head -n 1 || true)"
    if [[ -n "$found" ]]; then font="$found"; break; fi
  done
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

if [[ -n "$font" && "$font" == *.ttc ]] && command -v python3 >/dev/null 2>&1; then
  # Flutter loads the first face of a collection (Japanese in Noto Sans CJK): take the Traditional Chinese one.
  if python3 - "$font" "$work/cjk-tc.otf" <<'PY' 2>/dev/null; then font="$work/cjk-tc.otf"; fi
import sys
from fontTools.ttLib import TTCollection
ttc = TTCollection(sys.argv[1])
for f in ttc.fonts:
    names = {n.toUnicode() for n in f['name'].names if n.nameID in (1, 16)}
    if any(n.endswith(' TC') for n in names):
        f.save(sys.argv[2])
        break
else:
    raise SystemExit(1)
PY
fi

echo "output: $out"
echo "CJK font: ${font:-none found}"
PREVIEW_SHOTS=1 PREVIEW_DIR="$out" PREVIEW_CJK_FONT="$font" flutter test test/preview/screenshots_test.dart
ls "$out"
