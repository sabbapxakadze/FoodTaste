import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { CONFIG, loadConfig, type Config } from '../src/infra/config.js';
import { appOptions, setupApp } from '../src/setup.js';

let app: NestExpressApplication | undefined;

async function start(config: Config) {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(config)
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ ...appOptions, logger: false });
  setupApp(app);
  await app.init();
  return request(app.getHttpServer());
}

afterEach(async () => {
  await app?.close();
  app = undefined;
});

describe('GET /api/v1/health', () => {
  it('reports the database as up', async () => {
    const api = await start(loadConfig());
    const response = await api.get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok', database: 'up' });
  });

  it('answers 503 when the database cannot be reached', async () => {
    // Nothing listens on port 1.
    const api = await start({ ...loadConfig(), DATABASE_URL: 'postgres://x:x@127.0.0.1:1/x' });
    const response = await api.get('/api/v1/health');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ status: 'degraded', database: 'down' });
  });
});
