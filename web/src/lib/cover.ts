// D7: generated cover and avatar. Hues come from FNV-1a 32 of the handle
// (h1 = hash % 360, h2 = (h1 + 40) % 360), 135° gradient, initials of the display name.
// Saturation / lightness / angle live in design/tokens.json (generatedCover) so Flutter matches.
import type { CSSProperties } from 'react';

/** FNV-1a 32-bit hash of the UTF-8 bytes of `text`. */
export function fnv1a32(text: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export const HUE_OFFSET = 40;

export function coverHues(handle: string): { h1: number; h2: number } {
  const h1 = fnv1a32(handle) % 360;
  return { h1, h2: (h1 + HUE_OFFSET) % 360 };
}

/** CSS `background` of the generated cover for `handle` (reads the token variables). */
export function coverStyle(handle: string): CSSProperties {
  const { h1, h2 } = coverHues(handle);
  const sat = 'calc(var(--nx-cover-saturation) * 1%)';
  const from = `hsl(${h1} ${sat} calc(var(--nx-cover-lightness-from) * 1%))`;
  const to = `hsl(${h2} ${sat} calc(var(--nx-cover-lightness-to) * 1%))`;
  return { background: `linear-gradient(calc(var(--nx-cover-angle) * 1deg), ${from}, ${to})` };
}

/** One or two characters: first letters of the first two words, else the first two characters. */
export function initials(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  const chars = (w: string) => Array.from(w);
  if (words.length >= 2) {
    return (chars(words[0] ?? '')[0] ?? '') + (chars(words[1] ?? '')[0] ?? '');
  }
  const only = chars(words[0] ?? '');
  if (only.length === 0) return '?';
  // CJK names read well with one character; Latin names with two.
  const first = only[0] ?? '?';
  return /[\u3000-\u9fff\uf900-\ufaff]/.test(first) ? first : only.slice(0, 2).join('');
}
