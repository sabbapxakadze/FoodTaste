import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import { loadConfig } from '../src/infra/config.js';
import { testDatabaseUrl, testPhotosDir } from './test-database.js';

/** Rebuilds the test database from the migrations before the tests run. */
export default async function setup() {
  const { DATABASE_URL } = loadConfig();
  const testUrl = testDatabaseUrl(DATABASE_URL);
  const name = new URL(testUrl).pathname.slice(1);
  if (!/^[a-z0-9_]+_test$/.test(name)) throw new Error(`Refusing to reset database "${name}"`);

  const admin = new pg.Client({ connectionString: DATABASE_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${name} with (force)`);
  await admin.query(`create database ${name}`);
  await admin.end();

  const pool = new pg.Pool({ connectionString: testUrl });
  const migrationsFolder = fileURLToPath(new URL('../drizzle', import.meta.url));
  await migrate(drizzle(pool), { migrationsFolder });
  await pool.end();
  await rm(testPhotosDir, { recursive: true, force: true });

  return () => rm(testPhotosDir, { recursive: true, force: true });
}
