import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditEvents, branchDishes, branches, dishStats, logs, placeStats } from '../src/infra/schema.js';
import { startApi, type TestApi } from './places-helpers.js';

let t: TestApi;
let city: Awaited<ReturnType<TestApi['city']>>;
let counter = 0;

beforeAll(async () => {
  t = await startApi();
  city = await t.city('logville', 20, 20);
});

afterAll(() => t.close());

type Person = Awaited<ReturnType<TestApi['person']>>;

/** A fresh place with one dish. */
async function setting(placeValues: object = {}) {
  const slug = `log-place-${++counter}`;
  const place = await t.place(city, { slug, ...placeValues });
  const dish = await t.dish(place.id, { slug: 'soup' });
  return { place, dish, slug };
}
type Setting = Awaited<ReturnType<typeof setting>>;

async function log(person: Person, s: Setting, extra: object = {}) {
  const response = await person.post('logs', {
    branchId: s.place.branchId,
    dishSlug: 'soup',
    rating: 8,
    ...extra,
  });
  expect(response.body, JSON.stringify(response.body)).toHaveProperty('id');
  return response.body.id as string;
}

const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi' }).format(new Date());
const daysFromToday = (days: number) =>
  new Date(Date.parse(`${today()}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const scoresOf = async (s: Setting) => (await t.get(`places/${s.slug}/scores`)).body;
const problem = (body: { details?: unknown }) => body.details;

describe('adding, editing and deleting', () => {
  it('needs a sign-in to write', async () => {
    const id = '019a0000-0000-7000-8000-000000000000';
    expect((await t.api.post('/api/v1/logs').send({})).status).toBe(401);
    expect((await t.api.patch(`/api/v1/logs/${id}`).send({})).status).toBe(401);
    expect((await t.api.delete(`/api/v1/logs/${id}`)).status).toBe(401);
    expect((await t.get('me/logs')).status).toBe(401);
    expect((await t.get(`me/logs/${id}`)).status).toBe(401);
    const suspended = await t.person({ suspendedAt: new Date() });
    const s = await setting();
    const body = { branchId: s.place.branchId, rating: 5 };
    expect((await suspended.post('logs', body)).status).toBe(401);
  });

  it('saves a log and shows it to anyone', async () => {
    const person = await t.person({ displayName: 'Nino' });
    const s = await setting();
    const id = await log(person, s, { worthIt: true, price: '14.5', review: ' Good\nsoup ' });
    const response = await t.get(`logs/${id}`);
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      id,
      rating: 8,
      worthIt: true,
      price: '14.50',
      currency: 'GEL',
      review: 'Good\nsoup',
      visitedOn: today(),
      author: { username: person.username, displayName: 'Nino' },
      place: { slug: s.slug },
      dish: { slug: 'soup', nameEn: 'soup' },
      countryCode: 'ge',
      citySlug: 'logville',
      branchId: s.place.branchId,
      photos: [],
      hiddenReason: null,
    });
    expect((await t.get('logs/not-an-id')).status).toBe(404);
    const [event] = await t.db.select().from(auditEvents).where(eq(auditEvents.actorId, person.id));
    expect(event).toMatchObject({ action: 'log_added', targetId: id });
  });

  it('refuses wrong input', async () => {
    const person = await t.person();
    const s = await setting();
    const other = await setting();
    await t.dish(other.place.id, { slug: 'elsewhere' });
    const hidden = await setting({ status: 'hidden' });
    const merged = await t.dish(s.place.id, { slug: 'old-soup', status: 'merged' });
    const good = { branchId: s.place.branchId, rating: 5 };

    for (const [body, field, code] of [
      [{ ...good, branchId: hidden.place.branchId }, 'branchId', 'unknown_branch'],
      [{ ...good, dishSlug: 'elsewhere' }, 'dishSlug', 'unknown_dish'],
      [{ ...good, dishSlug: merged.slug }, 'dishSlug', 'unknown_dish'],
      [{ ...good, visitedOn: daysFromToday(1) }, 'visitedOn', 'in_future'],
      [{ ...good, visitedOn: '1999-12-31' }, 'visitedOn', 'too_old'],
    ] as const) {
      const response = await person.post('logs', body);
      expect(response.status).toBe(400);
      expect(problem(response.body)).toEqual([{ field, code }]);
    }
    for (const body of [
      { ...good, rating: 0 },
      { ...good, rating: 11 },
      { ...good, rating: 7.5 },
      { ...good, price: '0' },
      { ...good, review: 'x'.repeat(2001) },
      { ...good, review: 'a\u0000b' },
      { ...good, visitedOn: '2025-02-30' },
      { ...good, userId: person.id },
    ]) {
      expect((await person.post('logs', body)).status, JSON.stringify(body)).toBe(400);
    }
    // Other routes keep the small body limit.
    expect((await person.post('logs', { ...good, review: 'x'.repeat(40_000) })).status).toBe(413);
    expect(await t.db.$count(logs, eq(logs.userId, person.id))).toBe(0);
  });

  it('takes a closed place', async () => {
    const person = await t.person();
    await log(person, await setting({ status: 'closed' }));
  });

  it('lets only the author change or delete, and answers 404 to others', async () => {
    const [author, other] = [await t.person(), await t.person()];
    const s = await setting();
    const id = await log(author, s, { worthIt: true, review: 'Fine', price: '5' });

    expect((await other.patch(`logs/${id}`, { rating: 1 })).status).toBe(404);
    expect((await other.delete(`logs/${id}`)).status).toBe(404);
    expect((await other.get(`me/logs/${id}`)).status).toBe(404);
    expect((await author.patch(`logs/${id}`, { dishSlug: 'soup' })).status).toBe(400);
    expect((await author.patch(`logs/${id}`, { visitedOn: daysFromToday(1) })).status).toBe(400);

    expect((await author.patch(`logs/${id}`, { rating: 3, review: null })).status).toBe(204);
    expect((await t.get(`logs/${id}`)).body).toMatchObject({
      rating: 3,
      review: null,
      worthIt: true,
      price: '5.00',
    });
    expect((await author.patch(`logs/${id}`, {})).status).toBe(204);

    expect((await author.delete(`logs/${id}`)).status).toBe(204);
    expect((await t.get(`logs/${id}`)).status).toBe(404);
    expect((await author.delete(`logs/${id}`)).status).toBe(404);
  });

  it('allows 50 new logs a day', async () => {
    const person = await t.person();
    const s = await setting();
    await t.db.insert(auditEvents).values(
      Array.from({ length: 49 }, () => ({ actorId: person.id, action: 'log_added', success: true })),
    );
    const body = { branchId: s.place.branchId, rating: 5 };
    const answers = await Promise.all([person.post('logs', body), person.post('logs', body)]);
    expect(answers.map((a) => a.status).sort()).toEqual([201, 429]);
  });
});

describe('prices', () => {
  const stored = async (s: Setting) =>
    (await t.db.select().from(branchDishes).where(eq(branchDishes.dishId, s.dish.id)))[0];

  it('keeps the price of the latest visit', async () => {
    const person = await t.person();
    const s = await setting();
    await log(person, s);
    expect(await stored(s)).toBeUndefined();
    await log(person, s, { price: '10', visitedOn: daysFromToday(-5) });
    expect((await stored(s))!.lastPrice).toBe('10.00');
    await log(person, s, { price: '8', visitedOn: daysFromToday(-9) });
    expect((await stored(s))!.lastPrice).toBe('10.00');
    const id = await log(person, s, { price: '11', visitedOn: daysFromToday(-5) });
    expect((await stored(s))!.lastPrice).toBe('11.00');
    await person.patch(`logs/${id}`, { price: '12' });
    expect((await stored(s))!.lastPrice).toBe('12.00');
    await log(person, s, { price: '13' });
    expect((await stored(s))!.lastPrice).toBe('13.00');
    expect((await t.get(`places/${s.slug}/dishes/soup`)).body.dish.lastPrice).toBe('13.00');
  });
});

describe('scores', () => {
  it('counts each person once, by their latest visit, and shows an average from three', async () => {
    const [a, b, c] = [await t.person(), await t.person(), await t.person({ isPrivate: true })];
    const s = await setting();
    await log(a, s, { rating: 2, visitedOn: daysFromToday(-3) });
    const latest = await log(a, s, { rating: 10 });
    // An older visit written down later is not the latest rating.
    await log(a, s, { rating: 1, visitedOn: daysFromToday(-9) });
    await log(b, s, { rating: 7 });
    expect((await scoresOf(s)).dishes).toEqual([{ slug: 'soup', score: { raters: 2, average: null } }]);

    // A private person counts.
    await log(c, s, { rating: 4 });
    expect((await scoresOf(s)).dishes).toEqual([{ slug: 'soup', score: { raters: 3, average: 7 } }]);
    expect((await scoresOf(s)).place).toEqual({ raters: 0, average: null });

    const all = await t.db.select().from(dishStats);
    const overall = all.reduce((sum, row) => sum + row.average, 0) / all.length;
    const own = all.find((row) => row.dishId === s.dish.id)!;
    expect(own.score).toBeCloseTo((3 / 8) * 7 + (5 / 8) * overall, 6);

    await a.patch(`logs/${latest}`, { rating: 4 });
    expect((await scoresOf(s)).dishes[0].score).toEqual({ raters: 3, average: 5 });
    await a.delete(`logs/${latest}`);
    // Back to the visit of three days ago.
    expect((await scoresOf(s)).dishes[0].score).toEqual({ raters: 3, average: 4.33 });
  });

  it('keeps the place apart from its dishes', async () => {
    const s = await setting();
    const ids = [];
    for (const rating of [6, 7, 8]) {
      const person = await t.person();
      ids.push([person, await log(person, s, { dishSlug: undefined, rating })] as const);
    }
    expect(await scoresOf(s)).toEqual({ place: { raters: 3, average: 7 }, dishes: [] });
    for (const [person, id] of ids) await person.delete(`logs/${id}`);
    expect(await t.db.$count(placeStats, eq(placeStats.placeId, s.place.id))).toBe(0);
  });

  it('counts everyone when ratings arrive together', async () => {
    const s = await setting();
    const people = await Promise.all(Array.from({ length: 8 }, () => t.person()));
    await Promise.all(people.map((person) => log(person, s)));
    expect((await scoresOf(s)).dishes[0].score).toEqual({ raters: 8, average: 8 });
  });
});

describe('dish summary', () => {
  const summaryOf = async (s: Setting) =>
    (await t.get(`places/${s.slug}/dishes/soup/summary`)).body;
  const none = { spread: null, worthYes: 0, worthAnswered: 0 };

  it('counts the latest rating of each person, private ones too', async () => {
    const [a, b, c] = [await t.person(), await t.person(), await t.person({ isPrivate: true })];
    const s = await setting();
    await log(a, s, { rating: 2, worthIt: false, visitedOn: daysFromToday(-3) });
    await log(a, s, { rating: 10, worthIt: true });
    // An older visit written down later is not the latest.
    await log(a, s, { rating: 1, worthIt: false, visitedOn: daysFromToday(-9) });
    await log(b, s, { rating: 10, worthIt: false });
    await log(c, s, { rating: 1 });
    // The place as a whole is not the dish.
    await log(b, s, { dishSlug: undefined, rating: 5, worthIt: true });

    expect(await summaryOf(s)).toEqual({
      spread: [1, 0, 0, 0, 0, 0, 0, 0, 0, 2],
      worthYes: 1,
      worthAnswered: 2,
    });
  });

  it('leaves hidden logs out, as the score does', async () => {
    const s = await setting();
    const people = await Promise.all(Array.from({ length: 4 }, () => t.person()));
    const ids = [];
    for (const person of people) ids.push(await log(person, s, { rating: 6, worthIt: true }));
    const older = { rating: 3, worthIt: false, visitedOn: daysFromToday(-2) };
    await log(people[0]!, s, older);
    const hide = (id: string) =>
      t.db.$client.query("update logs set hidden_at = now(), hidden_reason = 'spam' where id = $1", [id]);

    // The person's earlier log counts in place of the hidden one.
    await hide(ids[0]!);
    expect(await summaryOf(s)).toEqual({
      spread: [0, 0, 1, 0, 0, 3, 0, 0, 0, 0],
      worthYes: 3,
      worthAnswered: 4,
    });
    await hide(ids[1]!);
    await hide(ids[2]!);
    expect(await summaryOf(s)).toEqual(none);
  });

  it('says nothing below 3 raters', async () => {
    const s = await setting();
    expect(await summaryOf(s)).toEqual(none);
    for (let i = 0; i < 2; i++) await log(await t.person(), s, { worthIt: true });
    expect(await summaryOf(s)).toEqual(none);
  });

  it('answers 404 where the dish logs do', async () => {
    const s = await setting();
    const hidden = await setting({ status: 'hidden' });
    await t.dish(s.place.id, { slug: 'gone', status: 'hidden' });
    for (const path of [
      'places/no-such-place/dishes/soup',
      `places/${s.slug}/dishes/none`,
      `places/${s.slug}/dishes/gone`,
      `places/${hidden.slug}/dishes/soup`,
      `places/${s.slug}/dishes/Bad_Slug`,
    ]) {
      expect((await t.get(`${path}/summary`)).status, path).toBe(404);
      expect((await t.get(`${path}/logs`)).status, path).toBe(404);
    }
  });
});

describe('lists and privacy', () => {
  it('lists newest visit first, in pages', async () => {
    const person = await t.person();
    const s = await setting();
    await t.db.insert(logs).values(
      Array.from({ length: 23 }, (_, i) => ({
        userId: person.id,
        branchId: s.place.branchId,
        placeId: s.place.id,
        dishId: s.dish.id,
        rating: 5,
        currency: 'GEL',
        visitedOn: daysFromToday(-(i % 5)),
      })),
    );
    for (const path of [`users/${person.username}/logs`, `places/${s.slug}/dishes/soup/logs`]) {
      const first = (await t.get(path)).body;
      expect(first.data).toHaveLength(20);
      const second = (await t.get(`${path}?cursor=${first.nextCursor}`)).body;
      expect(second.data).toHaveLength(3);
      expect(second.nextCursor).toBeNull();
      const all = [...first.data, ...second.data];
      expect(new Set(all.map((entry) => entry.id)).size).toBe(23);
      const dates = all.map((entry) => entry.visitedOn);
      expect(dates).toEqual([...dates].sort().reverse());
    }
    expect((await person.get('me/logs')).body.data).toHaveLength(20);
    expect((await t.get(`places/${s.slug}/logs`)).body.data).toEqual([]);
    const badDate = Buffer.from('2026-02-30|019a0000-0000-7000-8000-000000000000').toString('base64url');
    for (const cursor of ['zzz', badDate]) {
      expect((await t.get(`places/${s.slug}/logs?cursor=${cursor}`)).status).toBe(400);
    }
    expect((await t.get('places/no-such-place/logs')).status).toBe(404);
    expect((await t.get(`places/${s.slug}/dishes/none/logs`)).status).toBe(404);
    expect((await t.get('users/nobody_here')).status).toBe(404);
  });

  it('never shows a private or suspended person’s logs to others', async () => {
    const hiddenPeople = [
      await t.person({ isPrivate: true, bio: 'Secretive' }),
      await t.person(),
    ] as const;
    const s = await setting();
    const [shy, banned] = hiddenPeople;
    const shyLog = await log(shy, s);
    const bannedLog = await log(banned, s);
    await t.db.$client.query('update users set suspended_at = now() where id = $1', [banned.id]);

    for (const id of [shyLog, bannedLog]) expect((await t.get(`logs/${id}`)).status).toBe(404);
    expect((await t.get(`places/${s.slug}/dishes/soup/logs`)).body.data).toEqual([]);
    expect((await t.get(`users/${shy.username}`)).body).toEqual({
      username: shy.username,
      displayName: 'Person',
      bio: 'Secretive',
      isPrivate: true,
      logCount: 1,
    });
    expect((await t.get(`users/${shy.username}/logs`)).body.data).toEqual([]);
    expect((await t.get(`users/${banned.username}`)).status).toBe(404);
    // The author still sees their own.
    expect((await shy.get(`me/logs/${shyLog}`)).status).toBe(200);
    expect((await shy.get('me/logs')).body.data).toHaveLength(1);
  });

  it('drops logs of hidden places, branches and dishes from public reads', async () => {
    for (const hide of ['places', 'branches', 'dishes']) {
      const person = await t.person();
      const s = await setting();
      const id = await log(person, s);
      const target = { places: s.place.id, branches: s.place.branchId, dishes: s.dish.id }[hide];
      await t.db.$client.query(`update ${hide} set status = 'hidden' where id = $1`, [target]);
      expect((await t.get(`logs/${id}`)).status, hide).toBe(404);
      expect((await t.get(`users/${person.username}/logs`)).body.data, hide).toEqual([]);
      expect((await t.get(`users/${person.username}`)).body.logCount, hide).toBe(0);
      expect((await person.get('me/logs')).body.data, hide).toHaveLength(1);
    }
  });

  it('keeps logs out of the public places file', async () => {
    const person = await t.person();
    const s = await setting();
    await log(person, s, { review: 'only-in-the-log', price: '123.45' });
    const file = JSON.stringify((await t.get('data/places.json')).body);
    expect(file).toContain(s.slug);
    for (const secret of ['only-in-the-log', '123.45', person.username]) {
      expect(file).not.toContain(secret);
    }
  });
});

describe('deleting the account', () => {
  it('removes the logs and counts the scores again', async () => {
    const s = await setting();
    const [a, b] = [await t.person(), await t.person()];
    await log(a, s, { rating: 10 });
    await log(a, s, { dishSlug: undefined, rating: 9 });
    await log(b, s, { rating: 2 });
    await t.db.$client.query(
      `insert into sessions (id, user_id, family_id, token_hash, expires_at)
       values (gen_random_uuid(), $1, $2::uuid, $3, now() + interval '1 day')`,
      [a.id, a.sessionId, a.sessionId],
    );

    expect((await a.post('auth/account/delete', {})).status).toBe(204);
    expect(await t.db.$count(logs, eq(logs.userId, a.id))).toBe(0);
    expect(await scoresOf(s)).toEqual({
      place: { raters: 0, average: null },
      dishes: [{ slug: 'soup', score: { raters: 1, average: null } }],
    });
    const [row] = await t.db.select().from(dishStats).where(and(eq(dishStats.dishId, s.dish.id)));
    expect(row!.average).toBe(2);
    expect(await t.db.$count(branches, eq(branches.id, s.place.branchId))).toBe(1);
  });
});
