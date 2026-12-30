// Demo ratings for design work: `pnpm seed:demo`, and `pnpm seed:demo remove` to undo.
// Everything it makes belongs to users named demo_*. It only runs against a local database.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { and, eq, like } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import sharp from 'sharp';
import { AppModule } from '../app.module.js';
import { loadConfig } from '../infra/config.js';
import { branches, dishes, logs, places, users } from '../infra/schema.js';
import { LogsService } from '../modules/logs/logs.service.js';
import { PhotosService } from '../modules/logs/photos.service.js';

const [PLACE, DISH] = ['bravo', 'civiki'];
const IP = '127.0.0.1';

/** name, rating, worth it, review, photo background (or none) */
const PEOPLE: [string, number, boolean, string, string?][] = [
  ['nino', 9, true, 'ძალიან გემრიელი სოუსი, ნამდვილად გაძღები.', '#3a2a20'],
  ['luka', 7, true, 'Good size. Bread was a bit dry this time.', '#2f3a33'],
  ['ana', 9, true, 'Came back for the sauce.', '#33303a'],
  ['gio', 10, true, 'ერთი ცივიკი და საღამომდე აღარ გშია.'],
  ['mari', 8, true, 'Messy in the best way. Ask for extra napkins.'],
  ['sandro', 8, false, 'Tasty, but I would pay a bit less.'],
  ['keti', 9, true, 'სწრაფად მოამზადეს, ცხელი იყო.'],
  ['dato', 8, true, 'Solid late lunch.'],
];

/** A drawn sandwich on a plate: ours, and plainly not a photograph. */
const drawing = (background: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1200" viewBox="0 0 640 480">
<rect width="640" height="480" fill="${background}"/><g transform="translate(112 84) scale(.65)"><ellipse cx="320" cy="262" rx="270" ry="180" fill="#d9d4ca"/><ellipse cx="320" cy="252" rx="232" ry="148" fill="#efebe3"/>
<g transform="rotate(-10 320 240)"><rect x="140" y="165" width="360" height="150" rx="75" fill="#c98a3c"/><rect x="160" y="178" width="320" height="120" rx="60" fill="#e6ae5e"/>
<path d="M180 242q35-55 70-8t70-4 70 6 70-18v34q-140 56-280 0z" fill="#74341f"/>
<path d="M180 224q22-36 44 0t44 0 44 0 44 0 44 0 44 0 24-4" stroke="#6da33f" stroke-width="20" fill="none" stroke-linecap="round"/>
<path d="M192 234l40-22 36 26 44-30 36 28 46-26 38 24" stroke="#f4ead2" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="236" cy="204" r="17" fill="#bf3019"/><circle cx="346" cy="197" r="19" fill="#bf3019"/><circle cx="430" cy="208" r="16" fill="#bf3019"/></g></g></svg>`;

/** The API blocks SVG for uploads. It is opened here only to draw our own picture. */
async function render(background: string) {
  const svg = { operation: ['VipsForeignLoadSvg'] };
  sharp.unblock(svg);
  try {
    return await sharp(Buffer.from(drawing(background))).jpeg({ quality: 88 }).toBuffer();
  } finally {
    sharp.block(svg);
  }
}

/** Freely licensed photos, if someone put them here (not in git): 1.jpg, 2.jpg, ... */
const PHOTOS = fileURLToPath(new URL('../../../../.data/demo-photos/', import.meta.url));

const config = loadConfig();
const host = new URL(config.DATABASE_URL).hostname;
if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) {
  throw new Error('Demo data is for a local database only.');
}

const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const db = drizzle(pool);
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
const logService = app.get(LogsService);
const demoUsers = like(users.username, 'demo\\_%');

try {
  if (process.argv[2] === 'remove') {
    const rows = await db
      .select({ id: logs.id, userId: logs.userId })
      .from(logs)
      .innerJoin(users, eq(users.id, logs.userId))
      .where(demoUsers);
    // Through the service, so scores and photo files follow.
    for (const row of rows) await logService.remove(row.userId, row.id);
    await db.delete(users).where(demoUsers);
    console.log(`Removed ${rows.length} demo logs and their users.`);
  } else {
    const [branch] = await db
      .select({ id: branches.id })
      .from(branches)
      .innerJoin(places, eq(places.id, branches.placeId))
      .innerJoin(dishes, eq(dishes.placeId, places.id))
      .where(and(eq(places.slug, PLACE), eq(dishes.slug, DISH)));
    if (!branch) throw new Error(`There is no dish "${DISH}" at "${PLACE}" yet.`);
    const photos = app.get(PhotosService);
    let added = 0;
    let pictured = 0;
    for (const [index, [name, rating, worthIt, review, background]] of PEOPLE.entries()) {
      // Spread over the last weeks, so the list looks like real use.
      const visitedOn = new Date(Date.now() - (index + 1) * 3 * 86_400_000).toISOString().slice(0, 10);
      const username = `demo_${name}`;
      const [user] = await db
        .insert(users)
        .values({
          email: `${username}@example.com`,
          username,
          displayName: `${name[0]!.toUpperCase()}${name.slice(1)} (demo)`,
          emailVerifiedAt: new Date(),
          ageConfirmedAt: new Date(),
        })
        .onConflictDoNothing()
        .returning({ id: users.id });
      // Already there from an earlier run.
      if (!user) continue;
      const { id } = await logService.create(
        user.id,
        { branchId: branch.id, dishSlug: DISH, rating, worthIt, review, visitedOn },
        IP,
      );
      if (background) {
        const own = `${PHOTOS}${++pictured}.jpg`;
        const file = existsSync(own) ? await readFile(own) : await render(background);
        await photos.add(user.id, id, 'image/jpeg', async () => file, IP);
      }
      added++;
    }
    console.log(`Added ${added} demo logs.`);
  }
} finally {
  await app.close();
  await pool.end();
}
