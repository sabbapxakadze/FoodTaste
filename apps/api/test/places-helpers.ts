import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { AppModule } from '../src/app.module.js';
import { signAccessToken } from '../src/common/access-token.js';
import { loadConfig } from '../src/infra/config.js';
import { branchDishes, branches, cities, countries, dishes, places, users } from '../src/infra/schema.js';
import { appOptions, setupApp } from '../src/setup.js';

// The test files share one database, so each makes its own cities and names.

export async function startApi() {
  const config = loadConfig();
  const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
  const db = drizzle(pool);
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = module.createNestApplication<NestExpressApplication>({ ...appOptions, logger: false });
  setupApp(app);
  await app.init();
  const api = request(app.getHttpServer());

  return {
    db,
    api,
    get: (path: string) => api.get(`/api/v1/${path}`),
    async close() {
      await app.close();
      await pool.end();
    },
    /** A new person and the header that signs them in. */
    async person(overrides: Partial<typeof users.$inferInsert> = {}) {
      const key = uuidv7().replaceAll('-', '').slice(-20);
      const [user] = await db
        .insert(users)
        .values({
          email: `${key}@example.com`,
          username: `u_${key}`,
          displayName: 'Person',
          ageConfirmedAt: new Date(),
          ...overrides,
        })
        .returning();
      const token = await signAccessToken(config.AUTH_SECRET, user!.id, uuidv7());
      return {
        id: user!.id,
        post: (path: string, body: object) =>
          api.post(`/api/v1/${path}`).set('Authorization', `Bearer ${token}`).send(body),
      };
    },
    async city(slug: string, lat: number, lng: number) {
      const [country] = await db.select().from(countries);
      const [city] = await db
        .insert(cities)
        .values({ countryId: country!.id, slug, nameKa: slug, nameEn: slug, timeZone: 'Asia/Tbilisi', lat, lng })
        .returning();
      return city!;
    },
    /** A place with one branch in the city. */
    async place(
      city: { id: string; lat: number; lng: number },
      values: Partial<typeof places.$inferInsert> & { slug: string },
      branch: Partial<typeof branches.$inferInsert> = {},
    ) {
      const [place] = await db
        .insert(places)
        .values({ nameEn: values.slug, category: 'cafe', ...values })
        .returning();
      const [first] = await db
        .insert(branches)
        .values({ placeId: place!.id, cityId: city.id, lat: city.lat, lng: city.lng, ...branch })
        .returning();
      return { ...place!, branchId: first!.id };
    },
    async dish(
      placeId: string,
      values: Partial<typeof dishes.$inferInsert> & { slug: string },
      served?: { branchId: string; price: string },
    ) {
      const [dish] = await db
        .insert(dishes)
        .values({ placeId, nameEn: values.slug, category: 'food', ...values })
        .returning();
      if (served) {
        await db
          .insert(branchDishes)
          .values({ branchId: served.branchId, dishId: dish!.id, lastPrice: served.price, lastPriceAt: new Date() });
      }
      return dish!;
    },
  };
}

export type TestApi = Awaited<ReturnType<typeof startApi>>;
export const slugsOf = (list: { slug: string }[]) => list.map((entry) => entry.slug);
