import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.url(),
  // Signs access tokens. At least 256 bits.
  AUTH_SECRET: z.string().min(43),
  PORT: z.coerce.number().int().default(3001),
  // Only this computer by default. A host that needs outside connections sets 0.0.0.0.
  HOST: z.string().default('127.0.0.1'),
  NODE_ENV: z.string().default('development'),
  // The web app's address, used in email links.
  WEB_URL: z.url().default('http://localhost:3000'),
  // Sign-in with Google is offered only when both are set.
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  // Where uploaded photos are kept on disk. A relative path starts at the repository root.
  PHOTOS_DIR: z.string().min(1).optional(),
});

// PHOTOS_DIR is always filled in by loadConfig.
export type Config = z.infer<typeof envSchema> & { PHOTOS_DIR: string };

export const CONFIG = Symbol('CONFIG');

export function loadConfig(): Config {
  // The repository's .env. Variables already set in the environment win.
  const envFile = fileURLToPath(new URL('../../../../.env', import.meta.url));
  if (existsSync(envFile)) process.loadEnvFile(envFile);
  const env = envSchema.parse(process.env);
  const root = fileURLToPath(new URL('../../../../', import.meta.url));
  return { ...env, PHOTOS_DIR: resolve(root, env.PHOTOS_DIR ?? '.data/photos') };
}
