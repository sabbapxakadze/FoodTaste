import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { and, eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { auditEvents, logPhotos, reports, users } from '../src/infra/schema.js';
import { startApi, type TestApi } from './places-helpers.js';
import { testPhotosDir } from './test-database.js';

let t: TestApi;
let city: Awaited<ReturnType<TestApi['city']>>;
let jpeg: Buffer;
let counter = 0;

type Person = Awaited<ReturnType<TestApi['person']>>;

beforeAll(async () => {
  t = await startApi();
  city = await t.city('modville', 40, 40);
  jpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#333' } }).jpeg().toBuffer();
});

afterAll(() => t.close());

async function posted(overrides: object = {}) {
  const author = await t.person(overrides);
  const slug = `mod-place-${++counter}`;
  const place = await t.place(city, { slug });
  await t.dish(place.id, { slug: 'tea' });
  const log = (await author.post('logs', { branchId: place.branchId, dishSlug: 'tea', rating: 9 })).body.id as string;
  const photo = (await author.upload(`logs/${log}/photos`, jpeg)).body.id as string;
  return { author, slug, place, log, photo };
}

const moderator = () => t.person({ role: 'moderator' });
const report = (person: Person, targetType: string, target: string) =>
  person.post('reports', { targetType, target, reason: 'spam', note: 'Look\nat this' });
const reportsOf = (person: Person) => t.db.select().from(reports).where(eq(reports.reporterId, person.id));
const events = (actorId: string, action: string) =>
  t.db.$count(auditEvents, and(eq(auditEvents.actorId, actorId), eq(auditEvents.action, action)));

describe('reporting', () => {
  it('takes a report on each kind of thing, once while it is open', async () => {
    const { author, slug, log, photo } = await posted();
    const person = await t.person();
    for (const [type, target] of [['log', log], ['photo', photo], ['place', slug], ['user', author.username]] as const) {
      expect((await report(person, type, target)).status).toBe(201);
      expect((await report(person, type, target)).status).toBe(201);
    }
    expect(await reportsOf(person)).toHaveLength(4);
    expect(await events(person.id, 'report_created')).toBe(4);

    const twice = await t.person();
    await Promise.all([report(twice, 'log', log), report(twice, 'log', log), report(twice, 'log', log)]);
    expect(await reportsOf(twice)).toHaveLength(1);
  });

  it('takes only what can be seen, from someone signed in', async () => {
    const shy = await posted({ isPrivate: true });
    const person = await t.person();
    for (const [type, target] of [
      ['log', shy.log],
      ['photo', shy.photo],
      ['log', 'not-an-id'],
      ['photo', '019a0000-0000-7000-8000-000000000000'],
      ['place', 'no-such-place'],
      ['user', 'no_such_user'],
    ] as const) {
      expect((await report(person, type, target)).status, `${type} ${target}`).toBe(404);
    }
    // A private profile is still visible.
    expect((await report(person, 'user', shy.author.username)).status).toBe(201);
    expect((await t.api.post('/api/v1/reports').send({})).status).toBe(401);
    expect((await person.post('reports', { targetType: 'log', target: shy.log, reason: 'because' })).status).toBe(400);
  });

  it('allows 20 a day', async () => {
    const person = await t.person();
    const { log, slug } = await posted();
    await t.db.insert(auditEvents).values(
      Array.from({ length: 19 }, () => ({ actorId: person.id, action: 'report_created', success: true })),
    );
    expect((await report(person, 'log', log)).status).toBe(201);
    expect((await report(person, 'place', slug)).status).toBe(429);
    // Repeating an open report is not a new one.
    expect((await report(person, 'log', log)).status).toBe(201);
  });
});

describe('moderating', () => {
  const paths = (id: string) => [
    `moderation/reports/${id}/dismiss`,
    `moderation/logs/${id}/hide`,
    `moderation/logs/${id}/unhide`,
    `moderation/photos/${id}/hide`,
  ];

  it('is refused to everyone else, and the refusal recorded', async () => {
    const { author, log } = await posted();
    const suspended = await t.person({ role: 'admin', suspendedAt: new Date() });
    for (const person of [author, suspended]) {
      expect((await person.get('moderation/reports')).status).toBe(403);
      for (const path of paths(log)) expect((await person.post(path)).status, path).toBe(403);
      expect(await events(person.id, 'access_refused')).toBe(5);
    }
    expect((await t.get('moderation/reports')).status).toBe(401);
    expect((await t.get(`logs/${log}`)).status).toBe(200);
  });

  it('reads the role from the database each time', async () => {
    const person = await t.person({ role: 'admin' });
    expect((await person.get('moderation/reports')).status).toBe(200);
    await t.db.update(users).set({ role: 'user' }).where(eq(users.id, person.id));
    expect((await person.get('moderation/reports')).status).toBe(403);
  });

  it('lists and dismisses reports', async () => {
    const mod = await moderator();
    const { log, slug, author } = await posted();
    const reporter = await t.person();
    await report(reporter, 'log', log);
    await report(reporter, 'place', slug);
    await report(reporter, 'user', author.username);
    const list = (await mod.get('moderation/reports')).body;
    expect(list.data.slice(0, 3).map((r: { target: string }) => r.target)).toEqual([author.username, slug, log]);
    expect(list.data[0]).toMatchObject({ reason: 'spam', note: 'Look\nat this', status: 'open' });

    const id = list.data[0].id;
    expect((await mod.post(`moderation/reports/${id}/dismiss`)).status).toBe(204);
    expect((await mod.post(`moderation/reports/${id}/dismiss`)).status).toBe(409);
    expect(await events(mod.id, 'report_dismissed')).toBe(1);
    // Dismissed, so the same thing can be reported again.
    await report(reporter, 'user', author.username);
    expect(await reportsOf(reporter)).toHaveLength(4);
  });

  it('hides a log everywhere, tells the author why, and brings it back', async () => {
    const mod = await moderator();
    const { author, slug, log, photo } = await posted();
    const reporter = await t.person();
    await report(reporter, 'log', log);
    await report(reporter, 'photo', photo);
    const scores = async () => (await t.get(`places/${slug}/scores`)).body.dishes;

    expect((await mod.post(`moderation/logs/${log}/hide`, {})).status).toBe(400);
    expect((await mod.post(`moderation/logs/${log}/hide`, { reason: 'Advertising' })).status).toBe(204);
    expect((await t.get(`logs/${log}`)).status).toBe(404);
    expect((await t.get(`places/${slug}/dishes/tea/logs`)).body.data).toEqual([]);
    expect((await t.get(`users/${author.username}/logs`)).body.data).toEqual([]);
    expect((await t.get(`users/${author.username}`)).body.logCount).toBe(0);
    expect((await t.api.get(`/api/v1/photos/${photo}`)).status).toBe(404);
    expect(await scores()).toEqual([]);
    const mine = (await author.get(`me/logs/${log}`)).body;
    expect(mine.hiddenReason).toBe('Advertising');
    expect((await t.api.get(mine.photos[0].url)).status).toBe(200);
    expect((await reportsOf(reporter)).map((r) => r.status)).toEqual(['actioned', 'actioned']);

    // Editing does not unhide it.
    await author.patch(`logs/${log}`, { rating: 8 });
    expect((await t.get(`logs/${log}`)).status).toBe(404);
    expect(await scores()).toEqual([]);

    expect((await mod.post(`moderation/logs/${log}/unhide`)).status).toBe(204);
    expect((await t.get(`logs/${log}`)).body.hiddenReason).toBeNull();
    expect(await scores()).toEqual([{ slug: 'tea', score: { raters: 1, average: null } }]);
    expect(await events(mod.id, 'log_hidden')).toBe(1);
    expect(await events(mod.id, 'log_unhidden')).toBe(1);
  });

  it('removes a hidden photo for good', async () => {
    const mod = await moderator();
    const { log, photo } = await posted();
    const reporter = await t.person();
    await report(reporter, 'photo', photo);
    const [row] = await t.db.select().from(logPhotos).where(eq(logPhotos.id, photo));

    expect((await mod.post(`moderation/photos/${photo}/hide`)).status).toBe(204);
    expect(existsSync(join(testPhotosDir, row!.storageKey))).toBe(false);
    expect((await t.get(`logs/${log}`)).body.photos).toEqual([]);
    expect((await reportsOf(reporter))[0]!.status).toBe('actioned');
    expect((await mod.get('moderation/reports')).body.data[0]).toMatchObject({ targetType: 'photo', target: null });
    expect((await mod.post(`moderation/photos/${photo}/hide`)).status).toBe(404);
    expect(await events(mod.id, 'photo_hidden')).toBe(1);
  });
});
