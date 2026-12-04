import { describe, expect, it } from 'vitest';
import { formatBehind, formatClock } from './format';

describe('formatClock', () => {
  it('shows minutes and seconds, and hours from one hour', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(133)).toBe('2:13');
    expect(formatClock(3599.9)).toBe('59:59');
    expect(formatClock(3723)).toBe('1:02:03');
  });
  it('treats negative and non-finite spans as zero', () => {
    expect(formatClock(-5)).toBe('0:00');
    expect(formatClock(Number.NaN)).toBe('0:00');
    expect(formatClock(Infinity)).toBe('0:00');
  });
});

describe('formatBehind', () => {
  it('prefixes a minus sign and pads minutes', () => {
    expect(formatBehind(133)).toBe('\u221202:13');
    expect(formatBehind(1788)).toBe('\u221229:48');
    expect(formatBehind(3723)).toBe('\u22121:02:03');
    expect(formatBehind(-1)).toBe('\u221200:00');
  });
});
