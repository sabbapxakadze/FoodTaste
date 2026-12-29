import {
  cityListSchema,
  dishDetailSchema,
  nearbyResponseSchema,
  placeDetailSchema,
  placeListSchema,
} from '@foodtaste/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { slugsOf, startApi, type TestApi } from './places-helpers.js';

let t: TestApi;
let city: Awaited<ReturnType<TestApi['city']>>;
let shown: Awaited<ReturnType<TestApi['place']>>;

beforeAll(async () => {
  t = await startApi();
  city = await t.city('readville', 10, 10);
  shown = await t.place(city, { slug: 'read-shown', nameKa: 'საჩვენებელი' }, { addressEn: 'Main 1' });
  await t.dish(shown.id, { slug: 'soup' }, { branchId: shown.branchId, price: '14.50' });
  await t.dish(shown.id, { slug: 'secret-dish', status: 'hidden' });
  await t.dish(shown.id, { slug: 'old-dish', status: 'merged' });
  await t.dish(shown.id, { slug: 'gone-dish', status: 'closed' });
  const hidden = await t.place(city, { slug: 'read-hidden', status: 'hidden' });
  await t.dish(hidden.id, { slug: 'soup' });
  await t.place(city, { slug: 'read-merged', status: 'merged' });
  await t.place(city, { slug: 'read-closed', status: 'closed' });
  await t.place(city, { slug: 'read-no-branch' }, { status: 'hidden' });
});

afterAll(() => t.close());

const list = (query: string) => t.get(`places?country=ge&city=${query}`);

describe('reading without signing in', () => {
  it('lists cities', async () => {
    const response = await t.get('geo/cities');
    expect(response.status).toBe(200);
    const { data } = cityListSchema.parse(response.body);
    expect(data.find((c) => c.slug === 'kutaisi')).toMatchObject({ currency: 'GEL', countryCode: 'ge' });
  });

  it('lists only visible places, closed ones with their status', async () => {
    const response = await list('readville');
    const { data, nextCursor } = placeListSchema.parse(response.body);
    expect(data.map((p) => [p.slug, p.status])).toEqual([
      ['read-closed', 'closed'],
      ['read-shown', 'active'],
    ]);
    expect(data[1]!.addressEn).toBe('Main 1');
    expect(nextCursor).toBeNull();
  });

  it('filters by category and answers 404 for an unknown city', async () => {
    expect((await list('readville&category=restaurant')).body.data).toEqual([]);
    expect((await list('nowhere')).status).toBe(404);
  });

  it('pages 30 at a time in a stable order', async () => {
    const paged = await t.city('pageville', 11, 11);
    for (let n = 0; n < 65; n += 1) {
      await t.place(paged, { slug: `page-${String(n).padStart(2, '0')}` });
    }
    const seen: string[] = [];
    const sizes: number[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const response: { body: unknown } = await list(`pageville${cursor && `&cursor=${cursor}`}`);
      const page = placeListSchema.parse(response.body);
      seen.push(...slugsOf(page.data));
      sizes.push(page.data.length);
      cursor = page.nextCursor;
    }
    expect(sizes).toEqual([30, 30, 5]);
    expect(seen).toEqual([...seen].sort());
    expect(new Set(seen).size).toBe(65);
  });

  it('refuses a made-up cursor, unknown fields and the zero character', async () => {
    for (const query of ['readville&cursor=%25%25', 'readville&extra=1', 'readville%00']) {
      const response = await list(query);
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('validation_failed');
    }
    expect((await t.get('places/bad%00slug')).status).toBe(404);
  });

  it('shows a place with its branches, visible dishes and latest price', async () => {
    const detail = placeDetailSchema.parse((await t.get('places/read-shown')).body);
    expect(detail.branches).toHaveLength(1);
    expect(detail.dishes.map((d) => [d.slug, d.status, d.lastPrice])).toEqual([
      ['gone-dish', 'closed', null],
      ['soup', 'active', '14.50'],
    ]);
  });

  it('shows a dish with the price at each branch', async () => {
    const detail = dishDetailSchema.parse((await t.get('places/read-shown/dishes/soup')).body);
    expect(detail.place.slug).toBe('read-shown');
    expect(detail.branches[0]).toMatchObject({ id: shown.branchId, lastPrice: '14.50' });
  });

  it('never serves hidden or merged entries', async () => {
    for (const path of [
      'places/read-hidden',
      'places/read-merged',
      'places/read-hidden/dishes/soup',
      'places/read-shown/dishes/secret-dish',
      'places/read-shown/dishes/old-dish',
      'places/read-hidden/similar-dishes?name=soup',
    ]) {
      expect((await t.get(path)).status, path).toBe(404);
    }
    const similar = await t.get('places/similar?country=ge&city=readville&name=read-hidden');
    expect(slugsOf(similar.body.data)).not.toContain('read-hidden');
    const dishes = await t.get('places/read-shown/similar-dishes?name=secret-dish');
    expect(dishes.body.data).toEqual([]);
    const found = await t.get('search?q=read-&city=readville');
    expect(slugsOf(found.body.places).sort()).toEqual(['read-closed', 'read-shown']);
    expect((await t.get('search?q=secret-dish&city=readville')).body.dishes).toEqual([]);
    const nearby = await t.get('places/nearby?lat=10&lng=10');
    expect(slugsOf(nearby.body.data).sort()).toEqual(['read-closed', 'read-shown']);
  });

  it('finds the nearest branches within 5 km', async () => {
    const around = await t.city('nearville', -20, 30);
    // A degree of latitude is about 111 km.
    await t.place(around, { slug: 'near-4km' }, { lat: -20.036 });
    await t.place(around, { slug: 'near-1km' }, { lat: -20.009 });
    await t.place(around, { slug: 'near-6km' }, { lat: -20.054 });
    const { data } = nearbyResponseSchema.parse((await t.get('places/nearby?lat=-20&lng=30')).body);
    expect(slugsOf(data)).toEqual(['near-1km', 'near-4km']);
    expect(data[0]!.distanceMeters).toBeGreaterThan(990);
    expect(data[0]!.distanceMeters).toBeLessThan(1010);
    expect((await t.get('places/nearby?lat=91&lng=0')).status).toBe(400);
  });

  it('offers the places list under ODbL, without hidden entries or who added them', async () => {
    const person = await t.person();
    await t.place(city, { slug: 'read-added', createdBy: person.id }, { createdBy: person.id });
    const response = await t.get('data/places.json');
    expect(response.status).toBe(200);
    expect(response.headers['content-disposition']).toContain('foodtaste-places.json');
    expect(response.body).toMatchObject({
      licenceUri: 'https://opendatacommons.org/licenses/odbl/1-0/',
      attribution: '© OpenStreetMap contributors',
    });
    const slugs = slugsOf(response.body.places);
    expect(slugs).toEqual(expect.arrayContaining(['read-shown', 'read-added', 'read-closed']));
    for (const slug of ['read-hidden', 'read-merged', 'read-no-branch']) expect(slugs).not.toContain(slug);
    expect(response.text).not.toContain(person.id);
    expect(response.text).not.toContain('createdBy');
  });
});
