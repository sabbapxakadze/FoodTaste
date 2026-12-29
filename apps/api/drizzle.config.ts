import { existsSync } from 'node:fs';
import { defineConfig } from 'drizzle-kit';

// Commands run from apps/api; .env is at the repository root.
if (existsSync('../../.env')) process.loadEnvFile('../../.env');

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/infra/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
});
