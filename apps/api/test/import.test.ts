import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import { slugify } from '../src/common/transliterate.js';
import { toPlaces, type OsmElement } from '../src/import/osm-places.js';
import { savePlaces } from '../src/import/save-places.js';
import { loadConfig } from '../src/infra/config.js';
import { branches, cities, places } from '../src/infra/schema.js';

const pool = new pg.Pool({ connectionString: loadConfig().DATABASE_URL });
const db = drizzle(pool);
afterAll(() => pool.end());

let id = 0;
const element = (tags: Record<string, string>): OsmElement => ({
  type: 'node',
  id: (id += 1),
  lat: 42.27,
  lon: 42.7,
  tags: { amenity: 'cafe', ...tags },
});

describe('addresses from names', () => {
  it('writes Georgian in Latin letters', () => {
    expect(slugify('ხაჭაპურის სახლი №1')).toBe('khachapuris-sakhli-no1');
    expect(slugify('Café  "Ortaçay"!')).toBe('cafe-ortacay');
    expect(slugify('Кафе')).toBe('');
  });
});

describe('reading OpenStreetMap', () => {
  it('sorts names by their letters and groups branches', () => {
    const { places: found, skipped } = toPlaces([
      element({ name: 'მზე' }),
      element({ name: 'Sun', 'name:ka': 'მზე ორი', 'addr:street': 'Tsereteli', 'addr:housenumber': '5' }),
      element({ name: 'Sun' }),
      element({ name: 'Кафе' }),
      element({}),
      element({ name: 'Bank', amenity: 'bank' }),
    ]);
    expect(found.map((place) => [place.nameKa, place.nameEn, place.branches.length])).toEqual([
      ['მზე', null, 1],
      ['მზე ორი', 'Sun', 2],
    ]);
    expect(found[1]!.branches[0]!.addressEn).toBe('Tsereteli 5');
    expect(skipped.map((s) => s.reason)).toEqual([
      'no Georgian or Latin name',
      'no Georgian or Latin name',
      'other kind',
    ]);
  });
});

describe('saving', () => {
  it('adds only what is new and keeps corrections', async () => {
    const [kutaisi] = await db.select().from(cities).where(eq(cities.slug, 'kutaisi'));
    const first = toPlaces([element({ name: 'Import Test' }), element({ name: 'Import Test', amenity: 'restaurant' })]);
    expect(await savePlaces(db, kutaisi!.id, first.places)).toEqual({ places: 2, branches: 2 });
    const saved = await db.select().from(places).where(eq(places.nameEn, 'Import Test'));
    expect(saved.map((place) => place.slug).sort()).toEqual(['import-test', 'import-test-2']);

    await db.update(places).set({ nameEn: 'Corrected' }).where(eq(places.slug, 'import-test'));
    expect(await savePlaces(db, kutaisi!.id, first.places)).toEqual({ places: 0, branches: 0 });
    expect(await db.$count(places, eq(places.nameEn, 'Corrected'))).toBe(1);
    expect(await db.$count(branches, eq(branches.cityId, kutaisi!.id))).toBeGreaterThanOrEqual(2);
  });
});
