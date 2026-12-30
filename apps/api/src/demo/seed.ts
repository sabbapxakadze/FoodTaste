// Demo dishes and ratings for design work: `pnpm seed:demo`, and `pnpm seed:demo remove` to undo.
// Everything it makes belongs to users named demo_*. It only runs against a local database.
// Running it again adds only what is missing.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { and, eq, inArray, like } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import sharp from 'sharp';
import { AppModule } from '../app.module.js';
import { loadConfig } from '../infra/config.js';
import { branches, cities, dishes, logPhotos, logs, places, users } from '../infra/schema.js';
import { LogsService } from '../modules/logs/logs.service.js';
import { PhotosService } from '../modules/logs/photos.service.js';
import { AdditionsService } from '../modules/places/additions.service.js';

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

/** [demo user, rating, worth it, review] */
type Rating = [string, number, boolean, string];

interface DemoDish {
  place: string;
  nameKa: string;
  nameEn: string;
  category: 'food' | 'drink' | 'dessert';
  price: string;
  /** A file in the demo photos folder. Drinks and desserts have none that would fit. */
  photo?: number;
  ratings: Rating[];
}

/** On real places of the Kutaisi import. The dishes and everything about them are made up. */
const DISHES: DemoDish[] = [
  {
    place: 'bikentia-s-kebabery',
    nameKa: 'საქონლის შაურმა',
    nameEn: 'Beef shawarma',
    category: 'food',
    price: '12.00',
    photo: 2,
    ratings: [
      ['nino', 9, true, 'ხორცი წვნიანია და ბოსტნეული ახალი.'],
      ['luka', 8, true, 'Plenty of meat, not just bread and salad.'],
      ['gio', 9, true, 'საუკეთესო შაურმაა, რაც აქ მიჭამია.'],
      ['keti', 8, true, 'Fresh and hot. The sauce could be stronger.'],
      ['dato', 9, true, 'Worth the walk.'],
    ],
  },
  {
    place: 'bikentia-s-kebabery',
    nameKa: 'ქაბაბი ლავაშში',
    nameEn: 'Kebab in lavash',
    category: 'food',
    price: '10.00',
    photo: 2,
    ratings: [
      ['ana', 8, true, 'Smoky and simple, the way it should be.'],
      ['mari', 7, true, 'გემრიელია, ოღონდ ცოტა მარილიანი.'],
      ['sandro', 7, false, 'Good, but small for the price.'],
    ],
  },
  {
    place: 'shaurma-nakverchkhalze-tasty-spot-burger',
    nameKa: 'ქათმის შაურმა თეფშზე',
    nameEn: 'Chicken shawarma plate',
    category: 'food',
    price: '18.50',
    photo: 3,
    ratings: [
      ['nino', 10, true, 'ორისთვისაც საკმარისია. აუცილებლად დავბრუნდები.'],
      ['ana', 9, true, 'Huge portion and the garlic sauce is great.'],
      ['gio', 8, true, 'კარტოფილი ხრაშუნა იყო, ქათამი რბილი.'],
      ['mari', 9, true, 'Come hungry.'],
    ],
  },
  {
    place: 'shaurma-nakverchkhalze-tasty-spot-burger',
    nameKa: 'ჩილი ჰოთ-დოგი',
    nameEn: 'Chili hot dog',
    category: 'food',
    price: '9.00',
    photo: 1,
    ratings: [
      ['luka', 8, true, 'Proper kick from the peppers.'],
      ['keti', 7, true, 'ცხარეა, მაგრამ გემრიელი.'],
      ['sandro', 6, false, 'Toppings fell everywhere. Taste was fine.'],
      ['dato', 8, true, 'Great late snack.'],
    ],
  },
  {
    place: 'dino-express',
    nameKa: 'ჰოთ-დოგი მდოგვით',
    nameEn: 'Mustard hot dog',
    category: 'food',
    price: '6.50',
    photo: 4,
    ratings: [
      ['dato', 7, true, 'Quick, cheap, does the job.'],
      ['mari', 6, true, 'ჩვეულებრივი ჰოთ-დოგია, სწრაფად მზადდება.'],
    ],
  },
  {
    place: 'cafe-sweet-life',
    nameKa: 'თაფლის ნამცხვარი',
    nameEn: 'Honey cake',
    category: 'dessert',
    price: '7.00',
    ratings: [
      ['ana', 10, true, 'Soft layers and not too sweet.'],
      ['keti', 9, true, 'ბებიას ნამცხვარს მაგონებს.'],
      ['nino', 9, true, 'ყავასთან ერთად იდეალურია.'],
      ['luka', 8, true, 'A generous slice.'],
    ],
  },
  {
    place: 'cafe-sweet-life',
    nameKa: 'ტარხუნის ლიმონათი',
    nameEn: 'Tarragon lemonade',
    category: 'drink',
    price: '5.00',
    ratings: [
      ['gio', 8, true, 'ცივი და გამაგრილებელი.'],
      ['sandro', 7, true, 'Nice, a bit too sweet for me.'],
    ],
  },
  {
    place: 'cafe-sweet-life',
    nameKa: 'თურქული ყავა',
    nameEn: 'Turkish coffee',
    category: 'drink',
    price: '4.00',
    ratings: [['mari', 8, true, 'Strong and served properly.']],
  },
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
const photos = app.get(PhotosService);
const additions = app.get(AdditionsService);
const demoUsers = like(users.username, 'demo\\_%');

async function demoUser(name: string) {
  const username = `demo_${name}`;
  await db
    .insert(users)
    .values({
      email: `${username}@example.com`,
      username,
      displayName: `${name[0]!.toUpperCase()}${name.slice(1)} (demo)`,
      emailVerifiedAt: new Date(),
      ageConfirmedAt: new Date(),
    })
    .onConflictDoNothing();
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.username, username));
  return user!.id;
}

/** The demo person's log of the dish, added if it is not there yet, with its photo. */
async function ensureLog(
  userId: string,
  dishId: string,
  input: Parameters<LogsService['create']>[1],
  picture?: () => Promise<Buffer>,
) {
  const [found] = await db
    .select({ id: logs.id })
    .from(logs)
    .where(and(eq(logs.userId, userId), eq(logs.dishId, dishId)))
    .limit(1);
  const { id } = found ?? (await logService.create(userId, input, IP));
  // Also completes a log whose upload failed in an earlier run.
  if (picture && (await db.$count(logPhotos, eq(logPhotos.logId, id))) === 0) {
    await photos.add(userId, id, 'image/jpeg', picture, IP);
  }
  return found ? 0 : 1;
}

/** The given file, or the drawing if it is not there. */
async function picture(number: number, background: string) {
  const own = `${PHOTOS}${number}.jpg`;
  return existsSync(own) ? readFile(own) : render(background);
}

/** Spread over the last weeks, so the lists look like real use. */
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);

async function seedCivikiLogs() {
  const [found] = await db
    .select({ branchId: branches.id, dishId: dishes.id })
    .from(branches)
    .innerJoin(places, eq(places.id, branches.placeId))
    .innerJoin(dishes, eq(dishes.placeId, places.id))
    .where(and(eq(places.slug, PLACE), eq(dishes.slug, DISH)));
  if (!found) throw new Error(`There is no dish "${DISH}" at "${PLACE}" yet.`);
  let added = 0;
  let pictured = 0;
  for (const [index, [name, rating, worthIt, review, background]] of PEOPLE.entries()) {
    const file = background ? ++pictured : 0;
    added += await ensureLog(
      await demoUser(name),
      found.dishId,
      { branchId: found.branchId, dishSlug: DISH, rating, worthIt, review, visitedOn: daysAgo((index + 1) * 3) },
      background ? () => picture(file, background) : undefined,
    );
  }
  return added;
}

async function seedDishes() {
  let added = 0;
  let visit = 0;
  for (const dish of DISHES) {
    const [branch] = await db
      .select({ id: branches.id, placeId: places.id })
      .from(branches)
      .innerJoin(places, eq(places.id, branches.placeId))
      .innerJoin(cities, eq(cities.id, branches.cityId))
      .where(and(eq(places.slug, dish.place), eq(cities.slug, 'kutaisi'), eq(branches.status, 'active')))
      .limit(1);
    if (!branch) {
      console.log(`Skipped "${dish.nameEn}": no place "${dish.place}" in Kutaisi.`);
      continue;
    }

    const where = and(eq(dishes.placeId, branch.placeId), eq(dishes.nameEn, dish.nameEn));
    let [row] = await db.select({ id: dishes.id, slug: dishes.slug }).from(dishes).where(where);
    if (!row) {
      await additions.addDish(
        await demoUser(dish.ratings[0]![0]),
        dish.place,
        {
          nameKa: dish.nameKa,
          nameEn: dish.nameEn,
          category: dish.category,
          branchId: branch.id,
          confirmedNotDuplicate: true,
        },
        IP,
      );
      [row] = await db.select({ id: dishes.id, slug: dishes.slug }).from(dishes).where(where);
    }

    for (const [index, [name, rating, worthIt, review]] of dish.ratings.entries()) {
      const { photo } = dish;
      added += await ensureLog(
        await demoUser(name),
        row!.id,
        {
          branchId: branch.id,
          dishSlug: row!.slug,
          rating,
          worthIt,
          price: dish.price,
          review,
          visitedOn: daysAgo(1 + ((visit++ * 5) % 29)),
        },
        // Two photos at most per dish, so that four files do not repeat too much.
        photo && index < 2 ? () => picture(photo, '#2f3a33') : undefined,
      );
    }
  }
  return added;
}

async function remove() {
  const rows = await db
    .select({ id: logs.id, userId: logs.userId })
    .from(logs)
    .innerJoin(users, eq(users.id, logs.userId))
    .where(demoUsers);
  // Through the service, so scores and photo files follow.
  for (const row of rows) await logService.remove(row.userId, row.id);

  // Only dishes this script made: one of its names, added by a demo user. Before the users go,
  // because that empties "added by".
  const made = await db
    .select({ id: dishes.id, nameEn: dishes.nameEn })
    .from(dishes)
    .innerJoin(users, eq(users.id, dishes.createdBy))
    .where(and(demoUsers, inArray(dishes.nameEn, DISHES.map((dish) => dish.nameEn))));
  let removed = 0;
  for (const dish of made) {
    if ((await db.$count(logs, eq(logs.dishId, dish.id))) > 0) {
      console.log(`Kept the dish "${dish.nameEn}": someone who is not a demo user has logged it.`);
      continue;
    }
    await db.delete(dishes).where(eq(dishes.id, dish.id));
    removed++;
  }

  await db.delete(users).where(demoUsers);
  console.log(`Removed ${rows.length} demo logs, ${removed} demo dishes and the demo users.`);
}

try {
  if (process.argv[2] === 'remove') {
    await remove();
  } else {
    const added = (await seedCivikiLogs()) + (await seedDishes());
    console.log(`Added ${added} demo logs.`);
  }
} finally {
  await app.close();
  await pool.end();
}
