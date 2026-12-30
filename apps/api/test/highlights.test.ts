import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { highlightsSchema, type Highlights } from '@foodtaste/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dishStats } from '../src/infra/schema.js';
import { startApi, type TestApi } from './places-helpers.js';

// The test files share one database, so what is exact here is asked of a city of its own.

let t: TestApi;
let photo: Buffer;
let counter = 0;

beforeAll(async () => {
  t = await startApi();
  photo = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#853' } })
    .jpeg()
    .toBuffer();
});

afterAll(() => t.close());

type Person = Awaited<ReturnType<TestApi['person']>>;
type City = Awaited<ReturnType<TestApi['city']>>;

const newCity = () => t.city(`highlight-city-${++counter}`, 10 + counter, 10);

/** A fresh place in the city with one dish. */
async function setting(city: City, placeValues: object = {}, branchValues: object = {}) {
  const slug = `highlight-place-${++counter}`;
  const place = await t.place(city, { slug, ...placeValues }, branchValues);
  const dish = await t.dish(place.id, { slug: 'soup' });
  return { place, dish, slug };
}
type Setting = Awaited<ReturnType<typeof setting>>;

async function log(person: Person, s: Setting, extra: object = {}) {
  const body = { branchId: s.place.branchId, dishSlug: 'soup', rating: 8, ...extra };
  const response = await person.post('logs', body);
  expect(response.body, JSON.stringify(response.body)).toHaveProperty('id');
  return response.body.id as string;
}

async function addPhoto(person: Person, logId: string) {
  const response = await person.upload(`logs/${logId}/photos`, photo);
  expect(response.status, JSON.stringify(response.body)).toBe(201);
  return response.body.id as string;
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
/** Fakes what 3 raters would have stored, so a dish is listed after one real log. */
const setScore = (s: Setting, score: number) =>
  t.db.update(dishStats).set({ score, raters: 3 }).where(eq(dishStats.dishId, s.dish.id));

async function highlights(city?: City): Promise<Highlights> {
  const response = await t.get(city ? `highlights?country=ge&city=${city.slug}` : 'highlights');
  expect(response.status, JSON.stringify(response.body)).toBe(200);
  return highlightsSchema.parse(response.body);
}
const places = (list: { place: { slug: string } }[]) => list.map((entry) => entry.place.slug);

describe('highlights', () => {
  it('orders dishes by the stored score, at most 12', async () => {
    const city = await newCity();
    const person = await t.person();
    const made: Setting[] = [];
    for (let i = 0; i < 13; i++) {
      const s = await setting(city);
      // The rating goes the other way from the score, so only the score can give this order.
      await log(person, s, { rating: i < 6 ? 10 : 2 });
      await setScore(s, 1 + i * 0.5);
      made.push(s);
    }
    const { topDishes, recent } = await highlights(city);
    expect(places(topDishes)).toEqual(made.slice(1).reverse().map((s) => s.slug));
    expect(topDishes[0]).toEqual({
      place: { slug: made[12]!.slug, nameKa: null, nameEn: made[12]!.slug },
      dish: { slug: 'soup', nameKa: null, nameEn: 'soup' },
      countryCode: 'ge',
      citySlug: city.slug,
      score: { raters: 3, average: 2 },
      photo: null,
    });
    expect(recent).toHaveLength(12);

    const everywhere = await highlights();
    expect(everywhere.topDishes.length).toBeLessThanOrEqual(12);
    expect(everywhere.recent.length).toBeLessThanOrEqual(12);
  });

  it('shows the average from 3 raters', async () => {
    const city = await newCity();
    const s = await setting(city);
    for (const rating of [6, 7, 8]) await log(await t.person(), s, { rating });
    expect((await highlights(city)).topDishes[0]!.score).toEqual({ raters: 3, average: 7 });
  });

  it('does not list a dish that has no average yet', async () => {
    const city = await newCity();
    const s = await setting(city);
    for (const rating of [10, 10]) await log(await t.person(), s, { rating });
    const { topDishes, recent } = await highlights(city);
    expect(topDishes).toEqual([]);
    expect(recent).toHaveLength(2);
  });

  it('gives a place its picture even when none of its dishes is ranked', async () => {
    const city = await newCity();
    const s = await setting(city);
    const person = await t.person();
    const shown = await addPhoto(person, await log(person, s));
    const { topDishes, placePhotos } = await highlights(city);
    expect(topDishes).toEqual([]);
    expect(placePhotos).toEqual([
      { placeSlug: s.slug, photo: expect.objectContaining({ id: shown }) },
    ]);
    expect((await highlights()).placePhotos).toEqual([]);
  });

  it('lists the newest logs first, with photos, and takes the newest public photo', async () => {
    const city = await newCity();
    const s = await setting(city);
    const [older, newer, shy, moderated] = [
      await t.person(),
      await t.person(),
      await t.person({ isPrivate: true }),
      await t.person(),
    ];
    const first = await log(older, s, { visitedOn: daysAgo(5) });
    await addPhoto(older, first);
    const second = await log(newer, s, { visitedOn: daysAgo(3) });
    const shown = await addPhoto(newer, second);
    // Both are newer visits, and neither may be seen.
    await addPhoto(shy, await log(shy, s, { visitedOn: daysAgo(1) }));
    const hidden = await log(moderated, s);
    await addPhoto(moderated, hidden);
    await t.db.$client.query(
      "update logs set hidden_at = now(), hidden_reason = 'spam' where id = $1",
      [hidden],
    );
    // The place as a whole is a log, but not a dish.
    const whole = await log(older, s, { dishSlug: undefined, visitedOn: daysAgo(4) });

    const { topDishes, recent } = await highlights(city);
    expect(recent.map((entry) => entry.id)).toEqual([second, whole, first]);
    expect(recent[0]!.photos.map((entry) => entry.id)).toEqual([shown]);
    expect(recent[0]!.hiddenReason).toBeNull();
    expect(topDishes).toHaveLength(1);
    expect(topDishes[0]!.photo).toEqual(recent[0]!.photos[0]);
    expect((await t.api.get(topDishes[0]!.photo!.url)).status).toBe(200);
  });

  it('leaves out hidden places, branches and dishes, and suspended people’s logs', async () => {
    const city = await newCity();
    const person = await t.person();
    for (const table of ['places', 'branches', 'dishes']) {
      const s = await setting(city);
      await log(person, s);
      await setScore(s, 10);
      const id = { places: s.place.id, branches: s.place.branchId, dishes: s.dish.id }[table];
      await t.db.$client.query(`update ${table} set status = 'hidden' where id = $1`, [id]);
    }
    expect(await highlights(city)).toEqual({ topDishes: [], recent: [], placePhotos: [] });
    const everywhere = await highlights();
    expect(everywhere.recent.filter((entry) => entry.citySlug === city.slug)).toEqual([]);
    expect(everywhere.topDishes.filter((entry) => entry.citySlug === city.slug)).toEqual([]);

    const banned = await t.person();
    await log(banned, await setting(city));
    await t.db.$client.query('update users set suspended_at = now() where id = $1', [banned.id]);
    expect((await highlights(city)).recent).toEqual([]);
  });

  it('keeps each city to itself, and gives a place with two branches that city’s address', async () => {
    const [here, there] = [await newCity(), await newCity()];
    const person = await t.person();
    const own = await setting(here);
    const both = await setting(here);
    const away = await t.db.$client.query<{ id: string }>(
      `insert into branches (id, place_id, city_id, lat, lng)
       values (gen_random_uuid(), $1, $2, $3, $4) returning id`,
      [both.place.id, there.id, there.lat, there.lng],
    );
    const ownLog = await log(person, own);
    const awayLog = await log(person, both, { branchId: away.rows[0]!.id });
    await setScore(own, 5);
    await setScore(both, 9);

    const inHere = await highlights(here);
    expect(places(inHere.topDishes)).toEqual([both.slug, own.slug]);
    expect(inHere.topDishes.map((entry) => entry.citySlug)).toEqual([here.slug, here.slug]);
    expect(inHere.recent.map((entry) => entry.id)).toEqual([ownLog]);

    const inThere = await highlights(there);
    expect(places(inThere.topDishes)).toEqual([both.slug]);
    expect(inThere.topDishes[0]!.citySlug).toBe(there.slug);
    expect(inThere.recent.map((entry) => entry.id)).toEqual([awayLog]);
  });

  it('answers 404 for an unknown city and 400 for half an address', async () => {
    for (const query of ['country=ge&city=atlantis', 'country=xx&city=kutaisi']) {
      expect((await t.get(`highlights?${query}`)).status, query).toBe(404);
    }
    for (const query of ['country=ge', 'city=kutaisi', 'sort=new', 'country=ge&city=a%00']) {
      expect((await t.get(`highlights?${query}`)).status, query).toBe(400);
    }
  });
});
