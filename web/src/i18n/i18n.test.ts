import { describe, expect, it } from 'vitest';
import en from './en.json';
import zhTW from './zh-TW.json';
import { fromBrowserTag, resolveLocale } from './locale';

// A10 (part): the two languages have exactly the same keys and placeholders.
describe('locale files', () => {
  const enKeys = Object.keys(en).sort();
  const zhKeys = Object.keys(zhTW).sort();

  it('have equal key sets', () => {
    expect(zhKeys.filter((k) => !enKeys.includes(k))).toEqual([]);
    expect(enKeys.filter((k) => !zhKeys.includes(k))).toEqual([]);
    expect(zhKeys).toEqual(enKeys);
  });

  it('have no empty values', () => {
    for (const [lang, file] of [
      ['en', en],
      ['zh-TW', zhTW],
    ] as const) {
      for (const [k, v] of Object.entries(file)) {
        expect(v.trim(), `${lang}.${k}`).not.toBe('');
      }
    }
  });

  it('use the same {placeholders} in both languages', () => {
    const names = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    const zh = zhTW as Record<string, string>;
    for (const [k, v] of Object.entries(en)) {
      expect(names(zh[k] ?? ''), k).toEqual(names(v));
    }
  });
});

describe('locale detection order', () => {
  it('prefers the saved locale', () => {
    expect(resolveLocale('en', ['zh-TW'])).toBe('en');
    expect(resolveLocale('zh-TW', ['en-US'])).toBe('zh-TW');
  });
  it('maps any zh* browser locale to zh-TW', () => {
    for (const tag of ['zh', 'zh-TW', 'zh-CN', 'zh-Hant-HK', 'ZH-hk']) {
      expect(fromBrowserTag(tag)).toBe('zh-TW');
    }
    expect(resolveLocale(null, ['zh-CN'])).toBe('zh-TW');
  });
  it('falls back to en', () => {
    expect(resolveLocale(null, ['fr-FR', 'ja'])).toBe('en');
    expect(resolveLocale('xx', [])).toBe('en');
  });
});
