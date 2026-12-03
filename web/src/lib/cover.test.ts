import { describe, expect, it } from 'vitest';
import { coverHues, fnv1a32, initials } from './cover';

// D7: hues from FNV-1a 32 of the handle (h1 = hash % 360, h2 = (h1 + 40) % 360).
describe('generated cover (D7)', () => {
  it('computes FNV-1a 32 (reference vectors)', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('foobar')).toBe(0xbf9cf968);
  });

  it('derives the same hues for the same handle', () => {
    expect(coverHues('streamer')).toEqual(coverHues('streamer'));
    expect(coverHues('streamer')).toEqual({ h1: 286, h2: 326 });
    expect(coverHues('aurora')).toEqual({ h1: 25, h2: 65 });
  });

  it('follows h1 = hash % 360 and h2 = (h1 + 40) % 360, wrapping at 360', () => {
    for (const handle of ['a', 'pixel_pete', 'lofi_luna', 'x1', 'zzz']) {
      const { h1, h2 } = coverHues(handle);
      expect(h1).toBe(fnv1a32(handle) % 360);
      expect(h2).toBe((h1 + 40) % 360);
      expect(h1).toBeGreaterThanOrEqual(0);
      expect(h1).toBeLessThan(360);
    }
    // "a" → hash 3826002220 → h1 340 → h2 wraps to 20
    expect(coverHues('a')).toEqual({ h1: 340, h2: 20 });
  });

  it('gives different handles different hues (usually)', () => {
    expect(coverHues('aurora').h1).not.toBe(coverHues('streamer').h1);
  });

  it('builds initials from the display name', () => {
    expect(initials('Chef Mia')).toBe('CM');
    expect(initials('Aurora')).toBe('Au');
    expect(initials('  pixel   pete  ')).toBe('pp');
    expect(initials('小明')).toBe('小');
    expect(initials('')).toBe('?');
  });
});
