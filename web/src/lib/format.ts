/** Compact viewer counts: 1840 → "1.8K" (en) / "1.8千" (zh-TW). */
export function formatCount(n: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    notation: n >= 10_000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(n);
}

/** Clock text of a span in seconds: `12:03`, or `1:02:03` from one hour. Negative or NaN → `0:00`. */
export function formatClock(secs: number): string {
  const total = Number.isFinite(secs) ? Math.max(0, Math.floor(secs)) : 0;
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h > 0 ? `${h}:${pad(m)}:${pad(total % 60)}` : `${m}:${pad(total % 60)}`;
}

/** "Behind live" label: 133 s → `−02:13` (hours only when needed: `−1:02:13`). */
export function formatBehind(secs: number): string {
  const total = Number.isFinite(secs) ? Math.max(0, Math.floor(secs)) : 0;
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(total / 3600);
  const mmss = `${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
  return `\u2212${h > 0 ? `${h}:` : ''}${mmss}`;
}

/** Date of a broadcast, localized (`Dec 4, 2026`). */
export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(Date.parse(iso));
}
