import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditEvents, branchDishes, branches, dishes, places } from '../src/infra/schema.js';
import { slugsOf, startApi, type TestApi } from './places-helpers.js';

let t: TestApi;
let city: Awaited<ReturnType<TestApi['city']>>;

beforeAll(async () => {
  t = await startApi();
  city = await t.city('addville', 13, 13);
  await t.city('otherville', 14, 14);
});

afterAll(() => t.close());

const at = { country: 'ge', city: 'addville', lat: 13.001, lng: 13.001 };
const newPlace = (name: object, extra: object = {}) => ({ category: 'cafe', ...at, ...name, ...extra });
const problem = (response: { body: { code: string; details?: unknown } }) => [
  response.body.code,
  response.body.details,
];
const refusedName = (code: string) => ['conflict', [{ field: 'name', code }]];
const invalid = (field: string, code: string) => ['validation_failed', [{ field, code }]];

describe('adding', () => {
  it('needs a signed-in person who is not suspended', async () => {
    for (const path of ['places', 'places/x/branches', 'places/x/dishes']) {
      expect((await t.api.post(`/api/v1/${path}`).send({})).status, path).toBe(401);
    }
    const suspended = await t.person({ suspendedAt: new Date() });
    expect((await suspended.post('places', newPlace({ nameEn: 'Suspended Cafe' }))).status).toBe(401);
  });

  it('saves a place with its first branch, who added it and a record', async () => {
    const person = await t.person();
    const response = await person.post('places', newPlace({ nameKa: 'ლურჯი ფანჯარა' }, { addressKa: 'რუსთაველი 1' }));
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ slug: 'lurji-panjara' });
    const [place] = await t.db.select().from(places).where(eq(places.slug, 'lurji-panjara'));
    expect(place).toMatchObject({ createdBy: person.id, status: 'active', nameEn: null });
    const [branch] = await t.db.select().from(branches).where(eq(branches.placeId, place!.id));
    expect(branch).toMatchObject({ createdBy: person.id, cityId: city.id, addressKa: 'რუსთაველი 1' });
    const [event] = await t.db.select().from(auditEvents).where(eq(auditEvents.actorId, person.id));
    expect(event).toMatchObject({ action: 'place_added', success: true, targetType: 'place', targetId: place!.id });
    expect(event!.ip).toBeTruthy();
  });

  it('asks before adding a similar place and always refuses the same name', async () => {
    const person = await t.person();
    await t.place(city, { slug: 'green-garden', nameEn: 'Green Garden' });
    const near = newPlace({ nameEn: 'Green Gardens' });
    const asked = await person.post('places', near);
    expect(asked.status).toBe(409);
    expect(problem(asked)).toEqual(refusedName('similar_exists'));
    expect((await person.post('places', { ...near, confirmedNotDuplicate: true })).status).toBe(201);

    for (const nameEn of ['Green Garden', '  green   GARDEN ']) {
      const same = await person.post('places', newPlace({ nameEn }, { confirmedNotDuplicate: true }));
      expect(problem(same)).toEqual(refusedName('already_exists'));
    }
    // The same name elsewhere is another business, with its own address.
    const elsewhere = await person.post('places', {
      ...newPlace({ nameEn: 'Green Garden' }),
      city: 'otherville',
      lat: 14,
      lng: 14,
    });
    expect(elsewhere.body).toEqual({ slug: 'green-garden-2' });
  });

  it('notices the same name written in the other alphabet', async () => {
    const person = await t.person();
    await t.place(city, { slug: 'mtsvane', nameKa: 'მწვანე კარი', nameEn: null });
    const asked = await person.post('places', newPlace({ nameEn: 'Mtsvane Kari' }));
    expect(problem(asked)).toEqual(refusedName('similar_exists'));
  });

  it('keeps the words that are addresses of their own', async () => {
    const person = await t.person();
    for (const word of ['new', 'nearby', 'similar']) {
      const response = await person.post('places', newPlace({ nameEn: word }, { confirmedNotDuplicate: true }));
      expect(response.body.slug).toBe(`${word}-2`);
    }
  });

  it('refuses bad names, unknown fields, unknown cities and far positions', async () => {
    const person = await t.person();
    for (const body of [
      newPlace({}),
      newPlace({ nameEn: '<b>x</b>' }),
      newPlace({ nameEn: 'Fine' }, { status: 'active' }),
      newPlace({ nameEn: 'Fine' }, { addressEn: 'a\u0000b' }),
      { ...newPlace({ nameEn: 'Fine' }), country: 'g\u0000' },
    ]) {
      expect((await person.post('places', body)).status).toBe(400);
    }
    const unknown = await person.post('places', { ...newPlace({ nameEn: 'Fine' }), city: 'nowhere' });
    expect(problem(unknown)).toEqual(invalid('city', 'unknown_city'));
    // About 56 km north of the centre.
    const far = await person.post('places', { ...newPlace({ nameEn: 'Fine' }), lat: 13.5 });
    expect(problem(far)).toEqual(invalid('lat', 'too_far_from_city'));
  });

  it('adds a branch near its city, and only to a visible place', async () => {
    const person = await t.person();
    const place = await t.place(city, { slug: 'two-doors' });
    await t.place(city, { slug: 'no-doors', status: 'hidden' });

    const response = await person.post('places/two-doors/branches', at);
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ slug: 'two-doors' });
    expect(await t.db.$count(branches, eq(branches.placeId, place.id))).toBe(2);
    expect(await t.db.$count(auditEvents, and(eq(auditEvents.actorId, person.id), eq(auditEvents.action, 'branch_added')))).toBe(1);

    const far = await person.post('places/two-doors/branches', { ...at, lat: 14 });
    expect(problem(far)).toEqual(invalid('lat', 'too_far_from_city'));
    expect((await person.post('places/no-doors/branches', at)).status).toBe(404);
    // The same spot again is the same branch.
    const twice = await person.post('places/two-doors/branches', at);
    expect(problem(twice)).toEqual(['conflict', [{ field: 'lat', code: 'branch_exists' }]]);
  });

  it('adds a dish with its price at a branch of that place only', async () => {
    const person = await t.person();
    const place = await t.place(city, { slug: 'dish-house' });
    const other = await t.place(city, { slug: 'other-house' });
    const dish = { nameEn: 'Lobiani', category: 'food', price: '7.5' };
    const path = 'places/dish-house/dishes';

    expect(problem(await person.post(path, dish))).toEqual(invalid('branchId', 'required_with_price'));
    const foreign = await person.post(path, { ...dish, branchId: other.branchId });
    expect(problem(foreign)).toEqual(invalid('branchId', 'unknown_branch'));

    const response = await person.post(path, { ...dish, branchId: place.branchId });
    expect(response.status).toBe(201);
    expect(response.body).toEqual({ slug: 'lobiani' });
    const [stored] = await t.db.select().from(dishes).where(eq(dishes.placeId, place.id));
    expect(stored!.createdBy).toBe(person.id);
    const [served] = await t.db.select().from(branchDishes).where(eq(branchDishes.dishId, stored!.id));
    expect(served).toMatchObject({ branchId: place.branchId, lastPrice: '7.50' });
    expect(await t.db.$count(auditEvents, and(eq(auditEvents.actorId, person.id), eq(auditEvents.action, 'dish_added')))).toBe(1);

    const asked = await person.post(path, { nameKa: 'ლობიანი', category: 'food' });
    expect(problem(asked)).toEqual(refusedName('similar_exists'));
    const same = await person.post(path, { nameEn: 'LOBIANI', category: 'food', confirmedNotDuplicate: true });
    expect(problem(same)).toEqual(refusedName('already_exists'));
    // Another place may serve a dish of the same name.
    expect((await person.post('places/other-house/dishes', { nameEn: 'Lobiani', category: 'food' })).body).toEqual({ slug: 'lobiani' });
    const found = await t.get('search?q=lobiani&city=addville');
    expect(slugsOf(found.body.dishes)).toContain('lobiani');
  });

  it('lets only one of two same additions at the same moment through', async () => {
    const [first, second] = [await t.person(), await t.person()];
    const body = newPlace({ nameEn: 'Twice At Once' }, { confirmedNotDuplicate: true });
    const answers = await Promise.all([first.post('places', body), second.post('places', body)]);
    expect(answers.map((a) => a.status).sort()).toEqual([201, 409]);
  });
});

describe('daily limits', () => {
  const used = (actorId: string, action: string, count: number, createdAt = new Date()) =>
    t.db.insert(auditEvents).values(
      Array.from({ length: count }, () => ({ actorId, action, success: true, createdAt })),
    );

  it.each([
    { action: 'place_added', limit: 10, path: 'places', body: newPlace({ nameEn: 'Limit Zebra' }) },
    { action: 'branch_added', limit: 20, path: 'places/limit-house/branches', body: at },
    { action: 'dish_added', limit: 50, path: 'places/limit-house/dishes', body: { nameEn: 'Limit Yak', category: 'food' } },
  ])('allows $limit of $action in 24 hours, then answers 429', async ({ action, limit, path, body }) => {
    if (action === 'place_added') await t.place(city, { slug: 'limit-house' });
    const person = await t.person();
    await used(person.id, action, limit - 1);
    await used(person.id, action, 5, new Date(Date.now() - 25 * 60 * 60 * 1000));
    expect((await person.post(path, body)).status).toBe(201);
    const over = await person.post(path, body);
    expect(over.status).toBe(429);
    expect(over.body.code).toBe('too_many_requests');
    const recorded = and(eq(auditEvents.actorId, person.id), eq(auditEvents.action, 'rate_limited'));
    expect(await t.db.$count(auditEvents, recorded)).toBe(1);
  });

  it('holds when many requests arrive together', async () => {
    const person = await t.person();
    await used(person.id, 'branch_added', 18);
    await t.place(city, { slug: 'rush-house' });
    const answers = await Promise.all(
      Array.from({ length: 6 }, (_, i) =>
        person.post('places/rush-house/branches', { ...at, lat: at.lat + (i + 1) / 1000 }),
      ),
    );
    expect(answers.map((a) => a.status).sort()).toEqual([201, 201, 429, 429, 429, 429]);
  });
});
