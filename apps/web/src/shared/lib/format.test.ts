import { describe, expect, it } from 'vitest';
import { formatDate, formatPrice } from './format';

describe('Georgian formats do not depend on the browser', () => {
  it('writes the date with a Georgian month, on the day it is in Tbilisi', () => {
    expect(formatDate('2026-12-30', 'ka')).toBe('30 დეკ. 2026');
    expect(formatDate('2026-12-31T21:00:00Z', 'ka')).toBe('1 იან. 2027');
  });

  it('writes lari after the number', () => {
    expect(formatPrice('14.5', 'GEL', 'ka')).toBe('14,50\u00a0₾');
  });
});
