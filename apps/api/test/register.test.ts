import 'reflect-metadata';
import { createHash } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { desc, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { loadConfig } from '../src/infra/config.js';
import { ConsoleMailer, Mailer, type Mail } from '../src/infra/mailer.js';
import { auditEvents, authTokens, rateLimits, users } from '../src/infra/schema.js';
import { RANGE_FETCH } from '../src/modules/auth/password.service.js';
import { appOptions, setupApp } from '../src/setup.js';

const PASSWORD = 'Tasty-Khachapuri-7';
const BREACHED = 'Breached-Password-1';

const sent: Mail[] = [];
let serviceDown = false;
/** Stands in for the breach service: knows exactly one breached password. */
const rangeFetch = async () => {
  if (serviceDown) throw new Error('offline');
  const suffix = createHash('sha1').update(BREACHED).digest('hex').toUpperCase().slice(5);
  return new Response(`${suffix}:42\nAAAA:0`);
};

const pool = new pg.Pool({ connectionString: loadConfig().DATABASE_URL });
const db = drizzle(pool);
let app: NestExpressApplication;
let api: ReturnType<typeof request>;

beforeAll(async () => {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(Mailer)
    .useValue({ send: async (mail: Mail) => void sent.push(mail) })
    .overrideProvider(RANGE_FETCH)
    .useValue(rangeFetch)
    .compile();
  app = module.createNestApplication<NestExpressApplication>({ ...appOptions, logger: false });
  setupApp(app);
  await app.init();
  api = request(app.getHttpServer());
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

beforeEach(async () => {
  sent.length = 0;
  serviceDown = false;
  await db.delete(rateLimits);
});

let counter = 0;
const newEmail = () => `guest${(counter += 1)}@example.com`;
const register = (email: string) => api.post('/api/v1/auth/register').send({ email, locale: 'en' });
const linkToken = () => /#token=([\w-]+)/.exec(sent.at(-1)!.text)![1]!;
const complete = (token: string, overrides: object = {}) =>
  api.post('/api/v1/auth/register/complete').send({
    token,
    password: PASSWORD,
    username: `guest_${(counter += 1)}`,
    displayName: 'Guest',
    confirmsAge: true,
    ...overrides,
  });

async function startRegistration(email = newEmail()) {
  await register(email);
  return linkToken();
}

describe('asking to register', () => {
  it('sends a link and stores only a hash of its token', async () => {
    const email = newEmail();
    const response = await register(email.toUpperCase());
    expect(response.status).toBe(202);
    expect(response.body).toEqual({ status: 'check_email' });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe(email);
    const [row] = await db.select().from(authTokens).where(eq(authTokens.email, email));
    expect(row!.tokenHash).not.toContain(linkToken());
  });

  it('answers the same for an existing account and tells only its owner', async () => {
    const email = newEmail();
    await complete(await startRegistration(email));
    const response = await register(email);
    expect(response.status).toBe(202);
    expect(response.body).toEqual({ status: 'check_email' });
    expect(sent.at(-1)!.subject).toContain('already have an account');
    expect(sent.at(-1)!.text).not.toContain('#token=');
  });

  it('stops mailing one address after 3 times, without saying so', async () => {
    const email = newEmail();
    for (let i = 0; i < 5; i += 1) expect((await register(email)).status).toBe(202);
    expect(sent).toHaveLength(3);
  });

  it('limits requests from one address, whatever X-Forwarded-For claims', async () => {
    for (let i = 0; i < 10; i += 1) await register(newEmail());
    const response = await register(newEmail()).set('X-Forwarded-For', '203.0.113.9');
    expect(response.status).toBe(429);
    expect(response.body).toMatchObject({ code: 'too_many_requests' });
  });
});

describe('completing registration', () => {
  it('creates a verified user with an Argon2id hash, and the link works once', async () => {
    const email = newEmail();
    const token = await startRegistration(email);
    const response = await complete(token, { username: 'First_One' });
    expect(response.status).toBe(201);

    const [user] = await db.select().from(users).where(eq(users.email, email));
    expect(user).toMatchObject({ username: 'first_one', locale: 'en' });
    expect(user!.emailVerifiedAt).not.toBeNull();
    expect(user!.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);

    const again = await complete(token);
    expect(again.body.details).toEqual([{ field: 'token', code: 'invalid_or_expired' }]);
  });

  it('refuses an expired link and a replaced link', async () => {
    const email = newEmail();
    const first = await startRegistration(email);
    const second = await startRegistration(email);
    expect((await complete(first)).status).toBe(400);

    await db
      .update(authTokens)
      .set({ expiresAt: sql`now() - interval '1 second'` })
      .where(eq(authTokens.email, email));
    expect((await complete(second)).status).toBe(400);
  });

  it('refuses weak, breached and personal passwords and keeps the link usable', async () => {
    const email = `mariami${(counter += 1)}@example.com`;
    const token = await startRegistration(email);
    const cases = [
      ['short1A!', 'custom'],
      ['nouppercase-123', 'custom'],
      [BREACHED, 'breached'],
      ['Password123!', 'too_common'],
      [`${email.split('@')[0]}-Aa1!xyz`, 'contains_personal_text'],
    ];
    for (const [password, code] of cases) {
      const response = await complete(token, { password });
      expect(response.body.details, password).toEqual([{ field: 'password', code }]);
    }
    expect((await complete(token)).status).toBe(201);
  });

  it('still works, and records it, when the breach service is down', async () => {
    const token = await startRegistration();
    serviceDown = true;
    expect((await complete(token)).status).toBe(201);
    const events = await db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.action, 'breach_check_unavailable'));
    expect(events.length).toBeGreaterThan(0);
  });

  it('refuses a taken or reserved username and keeps the link usable', async () => {
    await complete(await startRegistration(), { username: 'popular' });
    const token = await startRegistration();
    for (const username of ['popular', 'admin']) {
      const response = await complete(token, { username });
      expect(response.status).toBe(409);
      expect(response.body.details).toEqual([{ field: 'username', code: 'taken' }]);
    }
    expect((await complete(token)).status).toBe(201);
  });

  it('requires the age confirmation and refuses extra fields', async () => {
    const token = await startRegistration();
    expect((await complete(token, { confirmsAge: false })).status).toBe(400);
    expect((await complete(token, { role: 'admin' })).status).toBe(400);
  });
});

describe('records and mail safety', () => {
  it('records events without passwords, tokens or email addresses', async () => {
    const email = newEmail();
    const token = await startRegistration(email);
    await complete(token);
    const events = await db.select().from(auditEvents).orderBy(desc(auditEvents.createdAt)).limit(2);
    expect(events.map((event) => event.action).sort()).toEqual([
      'registration_completed',
      'registration_requested',
    ]);
    const stored = JSON.stringify(await db.select().from(auditEvents));
    for (const secret of [PASSWORD, token, email]) expect(stored).not.toContain(secret);
  });

  it('refuses to print mail anywhere that could be a real server', () => {
    expect(() => new ConsoleMailer({ NODE_ENV: 'production', HOST: '127.0.0.1' })).toThrow();
    expect(() => new ConsoleMailer({ NODE_ENV: 'development', HOST: '0.0.0.0' })).toThrow();
  });
});
