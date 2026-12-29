import { searchResponseSchema, similarResponseSchema } from '@foodtaste/contracts';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { containing, searchTerms } from '../src/common/search-terms.js';
import { toLatin } from '../src/common/transliterate.js';
import { slugsOf, startApi, type TestApi } from './places-helpers.js';

let t: TestApi;

beforeAll(async () => {
  t = await startApi();
  const city = await t.city('searchville', 12, 12);
  const georgian = await t.place(city, { slug: 'zq-sakhli', nameKa: 'პურის სახლი', nameEn: null });
  await t.dish(georgian.id, { slug: 'zq-ka', nameKa: 'აჭარული ხაჭაპური', nameEn: null });
  const english = await t.place(city, { slug: 'zq-bar', nameEn: 'Mexico 100% Bar', category: 'restaurant' });
  await t.dish(english.id, { slug: 'zq-en', nameEn: 'Imeruli Khachapuri' });
  await t.dish(english.id, { slug: 'zq-other', nameEn: 'Lobiani' });
});

afterAll(() => t.close());

const search = async (q: string, extra = '&city=searchville') => {
  const response = await t.get(`search?q=${encodeURIComponent(q)}${extra}`);
  expect(response.status).toBe(200);
  return searchResponseSchema.parse(response.body);
};
const dishesFor = async (q: string) => slugsOf((await search(q)).dishes).sort();

describe('search', () => {
  it('writes Georgian in Latin the same way in SQL and in TypeScript', async () => {
    const all = (from: number, to: number) =>
      Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)).join('');
    // Every Georgian letter, small (Mkhedruli) and capital (Mtavruli), and some Latin.
    for (const text of [all(0x10d0, 0x10ff), all(0x1c90, 0x1cba), 'Café №1 XAChapuri ხაჭაპური']) {
      const result = await t.db.execute(sql`select ft_latin(${text}::text) as latin`);
      expect(result.rows[0]!.latin).toBe(toLatin(text));
    }
  });

  it('finds the same dishes however the word is written', async () => {
    for (const q of ['ხაჭაპური', 'khachapuri', 'xachapuri', 'KHACHAPURI', 'Ხ'.concat('აჭაპური')]) {
      expect(await dishesFor(q), q).toEqual(['zq-en', 'zq-ka']);
    }
  });

  it('forgives typos', async () => {
    for (const q of ['khachapri', 'hachapuri', 'khachapurri', 'ხაჭაპუი']) {
      expect(await dishesFor(q), q).toEqual(['zq-en', 'zq-ka']);
    }
    expect(await dishesFor('pizza')).toEqual([]);
  });

  it('finds places in either alphabet and keeps a real x', async () => {
    expect(slugsOf((await search('puris saxli')).places)).toEqual(['zq-sakhli']);
    expect(slugsOf((await search('mexico')).places)).toEqual(['zq-bar']);
    expect((await search('mexico')).places[0]).toMatchObject({ citySlug: 'searchville', countryCode: 'ge' });
  });

  it('treats % and _ as ordinary characters', async () => {
    expect(containing('a%b_c\\')).toBe('%a\\%b\\_c\\\\%');
    expect(slugsOf((await search('0%')).places)).toEqual(['zq-bar']);
    for (const q of ['%%', '__', 'ab%cd']) expect((await search(q)).places, q).toEqual([]);
  });

  it('filters by city, country and place category', async () => {
    expect((await search('khachapuri', '&city=kutaisi')).dishes).toEqual([]);
    expect((await search('khachapuri', '&country=zz')).dishes).toEqual([]);
    const restaurants = await search('khachapuri', '&city=searchville&category=restaurant');
    expect(slugsOf(restaurants.dishes)).toEqual(['zq-en']);
  });

  it('copes with odd input', async () => {
    expect(searchTerms('  Xa   Ch ')).toEqual(['xa ch', 'kha ch']);
    expect((await t.get('search?q=a')).status).toBe(400);
    expect((await t.get('search?q=ab%00cd')).status).toBe(400);
    expect((await t.get('search?q=%01%02')).body).toEqual({ places: [], dishes: [] });
  });

  it('suggests entries that look like a new name, also from the other alphabet', async () => {
    const places = await t.get(
      `places/similar?country=ge&city=searchville&name=${encodeURIComponent('Puris Sakhli')}`,
    );
    expect(slugsOf(similarResponseSchema.parse(places.body).data)).toEqual(['zq-sakhli']);
    const dishes = await t.get(`places/zq-bar/similar-dishes?name=${encodeURIComponent('იმერული ხაჭაპური')}`);
    expect(slugsOf(similarResponseSchema.parse(dishes.body).data)).toEqual(['zq-en']);
  });
});
