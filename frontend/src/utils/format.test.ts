import { describe, expect, it } from 'vitest';
import { formatCurrency, formatLocalDateTime, formatPrice, toIsoWithOffset } from './format';

describe('format helpers', () => {
  it('formats INR currency amounts', () => {
    const formatted = formatCurrency(1499);
    expect(formatted).toContain('1,499');
  });

  it('formats 0 as Free in formatPrice and non-zero as currency', () => {
    expect(formatPrice(0)).toBe('Free');
    expect(formatPrice(499)).toContain('499');
  });

  it('formats ISO timestamps into readable local date/time strings', () => {
    const result = formatLocalDateTime('2026-07-01T18:00:00.000Z');
    expect(result).toMatch(/2026/);
    expect(result.length).toBeGreaterThan(8);
  });

  it('converts datetime-local strings into ISO strings with UTC offset', () => {
    const iso = toIsoWithOffset('2026-12-31T18:30');
    expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  });
});
