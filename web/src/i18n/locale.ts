// Design §8: saved preference → browser locale (`zh*` → zh-TW) → en.
export const LOCALES = ['zh-TW', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_STORAGE_KEY = 'nex.locale';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Maps one browser language tag to a supported locale, or null when unsupported. */
export function fromBrowserTag(tag: string): Locale | null {
  const t = tag.toLowerCase();
  if (t.startsWith('zh')) return 'zh-TW';
  if (t.startsWith('en')) return 'en';
  return null;
}

export function resolveLocale(
  saved: string | null | undefined,
  browserLanguages: readonly string[],
): Locale {
  if (isLocale(saved)) return saved;
  for (const tag of browserLanguages) {
    const match = fromBrowserTag(tag);
    if (match) return match;
  }
  return 'en';
}

export function detectLocale(): Locale {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    // storage blocked
  }
  const langs = navigator.languages.length > 0 ? navigator.languages : [navigator.language];
  return resolveLocale(saved, langs);
}

export function saveLocale(locale: Locale): void {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // storage blocked: the choice lasts for this page view only
  }
}
