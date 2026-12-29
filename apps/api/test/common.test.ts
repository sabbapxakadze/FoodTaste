import 'reflect-metadata';
import { Body, Controller, Get, Logger, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ZodPipe } from '../src/common/zod.pipe.js';
import { appOptions, setupApp } from '../src/setup.js';

const SECRET = 'secret-value-that-must-not-appear';
const schema = z.strictObject({ name: z.string().min(2) });

// Routes that exist only in this test.
@Controller('probe')
class ProbeController {
  @Post()
  create(@Body(new ZodPipe(schema)) body: z.output<typeof schema>) {
    return body;
  }

  @Get('crash')
  crash() {
    throw new Error(`Failed query with params: ${SECRET}`);
  }
}

let app: NestExpressApplication;
let api: ReturnType<typeof request>;

beforeAll(async () => {
  const module = await Test.createTestingModule({ controllers: [ProbeController] }).compile();
  app = module.createNestApplication<NestExpressApplication>({ ...appOptions, logger: false });
  setupApp(app);
  await app.init();
  api = request(app.getHttpServer());
});

afterAll(() => app.close());

describe('input checking', () => {
  it('accepts valid data', async () => {
    const response = await api.post('/api/v1/probe').send({ name: 'Nino' });
    expect(response.body).toEqual({ name: 'Nino' });
  });

  it('names the bad field without repeating what was sent', async () => {
    const response = await api.post('/api/v1/probe').send({ name: 'x' });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'validation_failed',
      details: [{ field: 'name', code: 'too_small' }],
      requestId: response.headers['x-request-id'],
    });
  });

  it('refuses unknown fields', async () => {
    const response = await api.post('/api/v1/probe').send({ name: 'Nino', role: 'admin' });
    expect(response.body).toMatchObject({ code: 'validation_failed' });
  });

  it('refuses broken and oversized bodies', async () => {
    const broken = await api.post('/api/v1/probe').type('json').send('{"name":');
    expect(broken.body).toMatchObject({ code: 'bad_request' });
    const huge = await api.post('/api/v1/probe').send({ name: 'x'.repeat(40_000) });
    expect(huge.status).toBe(413);
    expect(huge.body).toMatchObject({ code: 'payload_too_large' });
  });

  it('does not read form posts', async () => {
    const response = await api.post('/api/v1/probe').type('form').send('name=Nino');
    expect(response.body).toMatchObject({ code: 'validation_failed' });
  });
});

describe('errors and headers', () => {
  it('hides what went wrong, in the answer and in the log', async () => {
    const logged = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    const response = await api.get('/api/v1/probe/crash');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      code: 'internal_error',
      message: 'Something went wrong.',
      requestId: response.headers['x-request-id'],
    });
    expect(logged).toHaveBeenCalledOnce();
    expect(JSON.stringify(logged.mock.calls)).not.toContain(SECRET);
    logged.mockRestore();
  });

  it('uses the same shape for unknown routes', async () => {
    const response = await api.get('/api/v1/nothing');
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: 'not_found' });
  });

  it('sends security headers and no server name or cross-origin access', async () => {
    const response = await api.get('/api/v1/nothing').set('Origin', 'https://evil.example');
    expect(response.headers).toMatchObject({
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
      'cache-control': 'no-store',
      'content-security-policy': "default-src 'none';frame-ancestors 'none'",
    });
    expect(response.headers['strict-transport-security']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
