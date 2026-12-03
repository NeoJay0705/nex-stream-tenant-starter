/** Compact viewer counts: 1840 → "1.8K" (en) / "1.8千" (zh-TW). */
export function formatCount(n: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    notation: n >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(n);
}
