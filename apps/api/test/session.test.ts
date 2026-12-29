import 'reflect-metadata';
import { hash } from '@node-rs/argon2';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { SignJWT, UnsecuredJWT } from 'jose';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { loadConfig } from '../src/infra/config.js';
import { auditEvents, rateLimits, sessions, users } from '../src/infra/schema.js';
import { appOptions, setupApp } from '../src/setup.js';

const PASSWORD = 'Tasty-Khachapuri-7';
const config = loadConfig();
const origin = new URL(config.WEB_URL).origin;
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const db = drizzle(pool);
let app: NestExpressApplication;
let api: ReturnType<typeof request>;
let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hash(PASSWORD);
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = module.createNestApplication<NestExpressApplication>({ ...appOptions, logger: false });
  setupApp(app);
  await app.init();
  api = request(app.getHttpServer());
});

afterAll(async () => {
  await app.close();
  await pool.end();
});

beforeEach(() => db.delete(rateLimits));

let counter = 0;
async function newUser(overrides: Partial<typeof users.$inferInsert> = {}) {
  counter += 1;
  const [user] = await db
    .insert(users)
    .values({
      email: `login${counter}@example.com`,
      username: `login_${counter}`,
      displayName: 'Person',
      passwordHash,
      emailVerifiedAt: new Date(),
      ageConfirmedAt: new Date(),
      ...overrides,
    })
    .returning();
  return user!;
}

const post = (path: string) => api.post(`/api/v1/auth/${path}`).set('Origin', origin);
const login = (email: string, password = PASSWORD, client = 'web') =>
  post('login').send({ email, password, client });
const cookieOf = (response: request.Response) =>
  (response.headers['set-cookie'] as unknown as string[])[0]!;
const refresh = (cookie: string) => post('refresh').set('Cookie', cookie.split(';')[0]!);
const me = (token: string) => api.get('/api/v1/me').set('Authorization', `Bearer ${token}`);
const age = (userId: string) =>
  db.update(sessions).set({ rotatedAt: sql`now() - interval '11 seconds'` })
    .where(sql`${sessions.userId} = ${userId} and ${sessions.rotatedAt} is not null`);

describe('signing in', () => {
  it('gives a browser a protected cookie and no readable refresh token', async () => {
    const user = await newUser();
    const response = await login(user.email.toUpperCase());
    expect(response.status).toBe(200);
    expect(Object.keys(response.body).sort()).toEqual(['accessToken', 'expiresIn']);
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/api/v1/auth']) {
      expect(cookieOf(response)).toContain(flag);
    }
    const [stored] = await db.select().from(sessions).where(eq(sessions.userId, user.id));
    expect(cookieOf(response)).not.toContain(stored!.tokenHash);
  });

  it('gives a phone the refresh token in the answer and no cookie', async () => {
    const user = await newUser();
    const response = await login(user.email, PASSWORD, 'mobile');
    expect(response.body.refreshToken).toBeDefined();
    expect(response.headers['set-cookie']).toBeUndefined();
    const next = await api.post('/api/v1/auth/refresh').send({ refreshToken: response.body.refreshToken });
    expect(next.body.refreshToken).not.toBe(response.body.refreshToken);
  });

  it('answers the same for a wrong password, unknown email, unverified and suspended', async () => {
    const answers = [
      await login((await newUser()).email, 'Wrong-Password-1'),
      await login('nobody@example.com'),
      await login((await newUser({ emailVerifiedAt: null })).email),
      await login((await newUser({ suspendedAt: new Date() })).email),
      await login((await newUser({ passwordHash: null })).email),
    ];
    for (const response of answers) {
      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ code: 'invalid_credentials' });
      expect(response.headers['set-cookie']).toBeUndefined();
    }
  });

  it('makes guessing wait after 5 failures, for unknown emails too', async () => {
    for (const email of [(await newUser()).email, 'ghost@example.com']) {
      for (let i = 0; i < 5; i += 1) expect((await login(email, 'Wrong-Password-1')).status).toBe(401);
      expect((await login(email)).status).toBe(429);
    }
  });

  it('cannot be beaten by guessing in parallel', async () => {
    const user = await newUser();
    const answers = await Promise.all(
      Array.from({ length: 12 }, () => login(user.email, 'Wrong-Password-1')),
    );
    expect(answers.filter((response) => response.status === 401)).toHaveLength(5);
  });

  it('refuses a browser sign-in sent from another site', async () => {
    const user = await newUser();
    const body = { email: user.email, password: PASSWORD, client: 'web' };
    const response = await api.post('/api/v1/auth/login').set('Origin', 'https://evil.example').send(body);
    expect(response.status).toBe(403);
  });
});

describe('private routes', () => {
  it('open with a valid access token only', async () => {
    const user = await newUser();
    const { accessToken } = (await login(user.email)).body;
    const response = await me(accessToken);
    expect(response.body).toMatchObject({ username: user.username, role: 'user' });
    expect(response.body).not.toHaveProperty('passwordHash');
    expect((await api.get('/api/v1/me')).status).toBe(401);
  });

  it('refuse forged, unsigned and expired tokens', async () => {
    const user = await newUser();
    const claims = () =>
      new SignJWT({ sid: user.id }).setProtectedHeader({ alg: 'HS256' }).setSubject(user.id)
        .setIssuer('foodtaste-api').setAudience('foodtaste');
    const key = new TextEncoder().encode(config.AUTH_SECRET);
    const tokens = [
      await claims().setExpirationTime('5m').sign(new TextEncoder().encode('x'.repeat(48))),
      await claims().setExpirationTime(Math.floor(Date.now() / 1000) - 60).sign(key),
      await claims().sign(key),
      new UnsecuredJWT({ sid: user.id, sub: user.id }).encode(),
    ];
    for (const token of tokens) expect((await me(token)).status).toBe(401);
  });
});

describe('staying signed in', () => {
  it('rotates the token, and tolerates two tabs refreshing at once', async () => {
    const first = cookieOf(await login((await newUser()).email));
    const second = await refresh(first);
    expect(second.status).toBe(200);
    expect(cookieOf(second)).not.toBe(first);
    expect((await refresh(first)).status).toBe(200);
  });

  it('ends the whole sign-in when an old token comes back later, and records it', async () => {
    const user = await newUser();
    const stolen = cookieOf(await login(user.email));
    const current = cookieOf(await refresh(stolen));
    await age(user.id);
    expect((await refresh(stolen)).status).toBe(401);
    expect((await refresh(current)).status).toBe(401);
    const events = await db.select().from(auditEvents).where(eq(auditEvents.actorId, user.id));
    expect(events.map((event) => event.action)).toContain('refresh_reuse_detected');
  });

  it('refuses expired, suspended, unknown and cross-site refreshes', async () => {
    const user = await newUser();
    const cookie = cookieOf(await login(user.email));
    expect((await refresh('ft_refresh=unknown')).status).toBe(401);
    const other = await api.post('/api/v1/auth/refresh').set('Origin', 'https://evil.example').set('Cookie', cookie.split(';')[0]!);
    expect(other.status).toBe(403);
    await db.update(users).set({ suspendedAt: new Date() }).where(eq(users.id, user.id));
    expect((await refresh(cookie)).status).toBe(401);
    await db.update(users).set({ suspendedAt: null }).where(eq(users.id, user.id));
    await db.update(sessions).set({ expiresAt: sql`now() - interval '1 second'` }).where(eq(sessions.userId, user.id));
    expect((await refresh(cookie)).status).toBe(401);
  });
});

describe('signing out', () => {
  it('ends this device only and clears the cookie', async () => {
    const user = await newUser();
    const laptop = cookieOf(await login(user.email));
    const phone = cookieOf(await login(user.email));
    const response = await post('logout').set('Cookie', laptop.split(';')[0]!);
    expect(response.status).toBe(204);
    expect(cookieOf(response)).toContain('ft_refresh=;');
    expect((await refresh(laptop)).status).toBe(401);
    expect((await refresh(phone)).status).toBe(200);
  });
});
