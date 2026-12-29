// Brings a city's places in from OpenStreetMap: `pnpm import:osm`. Safe to run again.
// One small query by hand. The app itself never calls Overpass.
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { loadConfig } from '../infra/config.js';
import { cities, countries } from '../infra/schema.js';
import { toPlaces, type OsmElement } from './osm-places.js';
import { savePlaces } from './save-places.js';

/** A new city: add its row in a migration, then a line here. */
const AREAS = { 'ge/kutaisi': 'ქუთაისი' };

const [country = 'ge', slug = 'kutaisi'] = (process.argv[2] ?? 'ge/kutaisi').split('/');
const area = AREAS[`${country}/${slug}` as keyof typeof AREAS];
if (!area) throw new Error(`Unknown city. Known: ${Object.keys(AREAS).join(', ')}`);

const query = `[out:json][timeout:60];
area["name"="${area}"]["boundary"="administrative"]->.city;
nwr["amenity"~"^(restaurant|cafe|fast_food)$"](area.city);
out center tags;`;

const response = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  headers: { 'User-Agent': 'osm-import-script/1.0' },
  body: new URLSearchParams({ data: query }),
  signal: AbortSignal.timeout(90_000),
});
if (!response.ok) throw new Error(`Overpass answered ${response.status}. Try again later.`);
const { elements } = (await response.json()) as { elements: OsmElement[] };
const { places, skipped } = toPlaces(elements);

const pool = new pg.Pool({ connectionString: loadConfig().DATABASE_URL });
const db = drizzle(pool);
try {
  const [city] = await db
    .select({ id: cities.id })
    .from(cities)
    .innerJoin(countries, eq(countries.id, cities.countryId))
    .where(and(eq(countries.code, country), eq(cities.slug, slug)));
  if (!city) throw new Error('This city is not in the database. Run `pnpm db:migrate`.');

  const added = await savePlaces(db, city.id, places);
  console.log(`Found ${elements.length} elements, ${places.length} places; skipped ${skipped.length}.`);
  console.log(`Added ${added.places} places and ${added.branches} branches.`);

  const chains = places.filter((place) => place.branches.length > 1);
  console.log('\nGrouped as one business with several branches (check these):');
  for (const place of chains) console.log(`  ${place.nameKa ?? place.nameEn}: ${place.branches.length}`);
} finally {
  await pool.end();
}
