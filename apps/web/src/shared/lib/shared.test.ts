import { describe, expect, it } from 'vitest';
import { formatDistance } from './format';
import { optionalNumber, optionalPrice, optionalText, safeNext } from './input';
import { localName } from './names';
import { isSlug } from './slug';

describe('localName', () => {
  it('uses the page language and falls back to the other', () => {
    const both = { nameKa: 'ხინკალი', nameEn: 'Khinkali' };
    expect(localName(both, 'ka')).toEqual({ text: 'ხინკალი', lang: 'ka' });
    expect(localName(both, 'en')).toEqual({ text: 'Khinkali', lang: 'en' });
    expect(localName({ nameKa: 'ხინკალი', nameEn: null }, 'en')).toEqual({ text: 'ხინკალი', lang: 'ka' });
    expect(localName({ nameKa: null, nameEn: 'Khinkali' }, 'ka')).toEqual({ text: 'Khinkali', lang: 'en' });
  });
});

describe('typed values', () => {
  it('leaves empty fields out and accepts a decimal comma', () => {
    expect(optionalText('  ')).toBeUndefined();
    expect(optionalNumber('')).toBeUndefined();
    expect(optionalNumber('42,27')).toBe(42.27);
    expect(optionalNumber('north')).toBe('north');
    expect(optionalPrice(' 14,50 ')).toBe('14.50');
  });

  it('returns only to the adding and rating pages after sign-in', () => {
    const id = '3f0c2f7e-7a1a-4c55-9a59-0d7f7a1f2b11';
    for (const good of [
      '/log/new?place=cafe-1',
      '/log/new?place=cafe-1&dish=khinkali',
      `/logs/${id}`,
      `/logs/${id}/edit`,
      '/places/cafe-1/dishes/new?from=log',
    ]) {
      expect(safeNext(good)).toBe(good);
    }
    expect(safeNext('/log/new?place=cafe-1&next=//evil.example')).toBeUndefined();
    expect(safeNext('/places/new?city=ge/kutaisi')).toBe('/places/new?city=ge/kutaisi');
    expect(safeNext('/places/cafe-1/dishes/new')).toBe('/places/cafe-1/dishes/new');
    for (const bad of ['//evil.example', 'https://evil.example', '/account', '/places/../login', null]) {
      expect(safeNext(bad)).toBeUndefined();
    }
  });
});

describe('address parts and distances', () => {
  it('refuses anything that is not a slug', () => {
    expect(isSlug('cafe-1')).toBe(true);
    for (const bad of ['..', 'a/b', 'a?b', '', 'კაფე']) expect(isSlug(bad)).toBe(false);
  });

  it('switches from metres to kilometres', () => {
    expect(formatDistance(347, 'en')).toBe('350 m');
    expect(formatDistance(1240, 'en')).toBe('1.2 km');
  });
});
