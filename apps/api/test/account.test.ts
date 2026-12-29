import 'reflect-metadata';
import { createHash } from 'node:crypto';
import { hash } from '@node-rs/argon2';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { and, eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import request from 'supertest';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { signAccessToken } from '../src/common/access-token.js';
import { loadConfig } from '../src/infra/config.js';
import { Mailer, type Mail } from '../src/infra/mailer.js';
import { auditEvents, authIdentities, authTokens, rateLimits, sessions, users } from '../src/infra/schema.js';
import { RANGE_FETCH } from '../src/modules/auth/password.service.js';
import { SessionService } from '../src/modules/auth/session.service.js';
import { appOptions, setupApp } from '../src/setup.js';

const PASSWORD = 'Tasty-Khachapuri-7';
const NEW_PASSWORD = 'Fresh-Lobiani-99';
const BREACHED = 'Breached-Password-1';
const config = loadConfig();

const sent: Mail[] = [];
const rangeFetch = async () => {
  const suffix = createHash('sha1').update(BREACHED).digest('hex').toUpperCase().slice(5);
  return new Response(`${suffix}:42`);
};

const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const db = drizzle(pool);
let app: NestExpressApplication;
let api: ReturnType<typeof request>;
let passwordHash: string;

beforeAll(async () => {
  passwordHash = await hash(PASSWORD);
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
  await db.delete(rateLimits);
});

let counter = 0;
async function newUser(overrides: Partial<typeof users.$inferInsert> = {}) {
  counter += 1;
  const [user] = await db
    .insert(users)
    .values({
      email: `account${counter}@example.com`,
      username: `account_${counter}`,
      displayName: 'Person',
      locale: 'en',
      passwordHash,
      emailVerifiedAt: new Date(),
      ageConfirmedAt: new Date(),
      ...overrides,
    })
    .returning();
  return user!;
}
type User = Awaited<ReturnType<typeof newUser>>;

const login = (email: string, password = PASSWORD) =>
  api.post('/api/v1/auth/login').send({ email, password, client: 'mobile' });
const refresh = (refreshToken: string) => api.post('/api/v1/auth/refresh').send({ refreshToken });
async function signIn(user: User) {
  const response = await login(user.email);
  return response.body as { accessToken: string; refreshToken: string };
}
const forgot = (email: string) => api.post('/api/v1/auth/password/forgot').send({ email, locale: 'en' });
const reset = (token: string, password = NEW_PASSWORD) =>
  api.post('/api/v1/auth/password/reset').send({ token, password });
const linkToken = () => /#token=([\w-]+)/.exec(sent.at(-1)!.text)![1]!;
async function resetLink(user: User) {
  await forgot(user.email);
  return linkToken();
}
const as = (accessToken: string) => ({
  me: () => api.get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`),
  patch: (body: object) =>
    api.patch('/api/v1/me').set('Authorization', `Bearer ${accessToken}`).send(body),
  change: (currentPassword: string, newPassword = NEW_PASSWORD) =>
    api
      .post('/api/v1/auth/password/change')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword, newPassword }),
  remove: (body: object) =>
    api.post('/api/v1/auth/account/delete').set('Authorization', `Bearer ${accessToken}`).send(body),
});
const eventsOf = async (userId: string) =>
  (await db.select().from(auditEvents).where(eq(auditEvents.actorId, userId))).map((e) => e.action);
const find = async (id: string) => (await db.select().from(users).where(eq(users.id, id)))[0];

/** A sign-in that began `minutesAgo`, as if it had been made then. */
async function signedInAgo(userId: string, minutesAgo: number) {
  const familyId = uuidv7({ msecs: Date.now() - minutesAgo * 60_000 });
  await db.insert(sessions).values({
    userId,
    familyId,
    tokenHash: familyId,
    expiresAt: new Date(Date.now() + 60_000),
  });
  return signAccessToken(config.AUTH_SECRET, userId, familyId);
}

describe('asking for a password reset', () => {
  it('answers the same for a known and unknown email, and mails only the owner', async () => {
    const user = await newUser();
    const known = await forgot(user.email.toUpperCase());
    const unknown = await forgot('nobody-here@example.com');
    for (const response of [known, unknown]) {
      expect(response.status).toBe(202);
      expect(response.body).toEqual({ status: 'check_email' });
    }
    expect(sent.map((mail) => mail.to)).toEqual([user.email]);
    expect(sent[0]!.text).toContain(`${config.WEB_URL}/en/reset-password#token=`);
    const [row] = await db.select().from(authTokens).where(eq(authTokens.userId, user.id));
    expect(row!.tokenHash).not.toContain(linkToken());
    const minutes = (row!.expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(29);
    expect(minutes).toBeLessThanOrEqual(30);
    expect(await eventsOf(user.id)).toContain('password_reset_requested');
  });

  it('writes the mail in Georgian when asked', async () => {
    const user = await newUser();
    await api.post('/api/v1/auth/password/forgot').send({ email: user.email, locale: 'ka' });
    expect(sent[0]!.subject).toContain('პაროლის');
    expect(sent[0]!.text).toContain('/ka/reset-password#token=');
  });

  it('limits mails per address silently and requests per IP openly', async () => {
    const user = await newUser();
    for (let i = 0; i < 5; i += 1) expect((await forgot(user.email)).status).toBe(202);
    expect(sent).toHaveLength(3);
    for (let i = 0; i < 5; i += 1) await forgot(`other${i}@example.com`);
    expect((await forgot(user.email)).status).toBe(429);
  });
});

describe('resetting the password', () => {
  it('sets it, ends every sign-in, clears the wait, tells the owner and does not sign in', async () => {
    const user = await newUser();
    const laptop = await signIn(user);
    const phone = await signIn(user);
    for (let i = 0; i < 5; i += 1) await login(user.email, 'Wrong-Password-1');
    expect((await login(user.email)).status).toBe(429);

    const response = await reset(await resetLink(user));
    expect(response.status).toBe(204);
    expect(response.body).toEqual({});
    expect(response.headers['set-cookie']).toBeUndefined();
    expect((await refresh(laptop.refreshToken)).status).toBe(401);
    expect((await refresh(phone.refreshToken)).status).toBe(401);
    expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
    expect((await login(user.email, PASSWORD)).status).toBe(401);
    expect(sent.at(-1)).toMatchObject({ to: user.email });
    expect(sent.at(-1)!.subject).toContain('changed');
    expect(await eventsOf(user.id)).toContain('password_reset');
  });

  it('works once, only with the newest link, and not after it expires', async () => {
    const user = await newUser();
    const older = await resetLink(user);
    const newer = await resetLink(user);
    expect((await reset(older)).status).toBe(400);
    expect((await reset(newer)).status).toBe(204);
    const again = await reset(newer);
    expect(again.body.details).toEqual([{ field: 'token', code: 'invalid_or_expired' }]);

    const late = await resetLink(user);
    await db.update(authTokens).set({ expiresAt: sql`now() - interval '1 second'` }).where(eq(authTokens.userId, user.id));
    expect((await reset(late)).status).toBe(400);
  });

  it('leaves the link usable after a refused password', async () => {
    const user = await newUser();
    const token = await resetLink(user);
    const refused = [
      [BREACHED, 'breached'],
      [`My-${user.username}-99`, 'contains_personal_text'],
    ] as const;
    for (const [password, code] of refused) {
      const response = await reset(token, password);
      expect(response.body.details).toEqual([{ field: 'password', code }]);
    }
    expect((await reset(token, 'short')).status).toBe(400);
    expect((await reset(token)).status).toBe(204);
  });

  it('limits attempts per IP', async () => {
    for (let i = 0; i < 20; i += 1) await reset('x'.repeat(43));
    expect((await reset('x'.repeat(43))).status).toBe(429);
  });

  it('refuses a session made with the password that was just replaced', async () => {
    const user = await newUser();
    await reset(await resetLink(user));
    await expect(app.get(SessionService).start(user.id, user.passwordHash!)).rejects.toThrow();
  });

  it('cannot be outrun by a refresh that arrives while it is happening', async () => {
    const user = await newUser();
    const { refreshToken } = await signIn(user);
    const client = await pool.connect();
    try {
      // What a reset does, held open: the person first, then their sessions.
      await client.query('begin');
      await client.query(`update users set password_hash = 'replaced' where id = $1`, [user.id]);
      const pending = refresh(refreshToken).then((response) => response);
      const waiting = `select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock'`;
      await expect.poll(async () => (await pool.query(waiting)).rowCount).toBeGreaterThan(0);
      await client.query('update sessions set revoked_at = now() where user_id = $1', [user.id]);
      await client.query('commit');
      expect((await pending).status).toBe(401);
    } finally {
      // Does nothing after the commit; after a failure it lets the other tests run.
      await client.query('rollback');
      client.release();
    }
  });
});

describe('changing the password', () => {
  it('keeps this sign-in, ends the others, mails the owner and voids reset links', async () => {
    const user = await newUser();
    const here = await signIn(user);
    const there = await signIn(user);
    const link = await resetLink(user);

    expect((await as(here.accessToken).change(PASSWORD)).status).toBe(204);
    expect((await refresh(here.refreshToken)).status).toBe(200);
    expect((await refresh(there.refreshToken)).status).toBe(401);
    expect(sent.at(-1)!.subject).toContain('changed');
    expect((await reset(link, 'Another-Pkhali-55')).status).toBe(400);
    expect((await login(user.email, NEW_PASSWORD)).status).toBe(200);
    expect(await eventsOf(user.id)).toContain('password_changed');
  });

  it('needs the current password, and makes guessing it wait', async () => {
    const user = await newUser();
    const { accessToken } = await signIn(user);
    for (let i = 0; i < 5; i += 1) {
      const response = await as(accessToken).change('Wrong-Password-1');
      expect(response.body.code).toBe('invalid_credentials');
    }
    expect((await as(accessToken).change(PASSWORD)).status).toBe(429);
    expect(await eventsOf(user.id)).toEqual(expect.arrayContaining(['password_change_failed', 'rate_limited']));
  });

  it('limits attempts per IP', async () => {
    const { accessToken } = await signIn(await newUser());
    for (let i = 0; i < 30; i += 1) await as(accessToken).change(PASSWORD, BREACHED);
    expect((await as(accessToken).change(PASSWORD)).status).toBe(429);
  });

  it('refuses a bad new password', async () => {
    const { accessToken } = await signIn(await newUser());
    const response = await as(accessToken).change(PASSWORD, BREACHED);
    expect(response.body.details).toEqual([{ field: 'newPassword', code: 'breached' }]);
  });

  it('is refused once the sign-in has ended, though the access token still opens', async () => {
    const user = await newUser();
    const { accessToken, refreshToken } = await signIn(user);
    await api.post('/api/v1/auth/logout').send({ refreshToken });
    expect((await as(accessToken).me()).status).toBe(200);
    expect((await as(accessToken).change(PASSWORD)).status).toBe(401);
    expect((await as(accessToken).remove({ password: PASSWORD })).status).toBe(401);
    expect(await find(user.id)).toBeDefined();
  });

  it('needs a sign-in', async () => {
    for (const path of ['password/change', 'account/delete']) {
      expect((await api.post(`/api/v1/auth/${path}`).send({})).status).toBe(401);
    }
    expect((await api.patch('/api/v1/me').send({ bio: 'x' })).status).toBe(401);
  });
});

describe('own profile', () => {
  it('shows bio and whether there is a password', async () => {
    const withPassword = await signIn(await newUser({ bio: 'Eats' }));
    expect((await as(withPassword.accessToken).me()).body).toMatchObject({ bio: 'Eats', hasPassword: true });
    const googleOnly = await newUser({ passwordHash: null });
    const response = await as(await signedInAgo(googleOnly.id, 0)).me();
    expect(response.body.hasPassword).toBe(false);
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('changes only what was sent and records a privacy change once', async () => {
    const user = await newUser({ bio: 'Old', locale: 'ka' });
    const { accessToken } = await signIn(user);
    const response = await as(accessToken).patch({ displayName: ' Nino ', isPrivate: true });
    expect(response.body).toMatchObject({ displayName: 'Nino', isPrivate: true, bio: 'Old', locale: 'ka' });
    await as(accessToken).patch({ isPrivate: true });
    expect((await as(accessToken).patch({})).status).toBe(200);
    const changes = await db
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.actorId, user.id), eq(auditEvents.action, 'privacy_changed')));
    expect(changes.map((event) => event.reason)).toEqual(['made_private']);
  });

  it('refuses unknown and over-long fields', async () => {
    const user = await newUser();
    const { accessToken } = await signIn(user);
    for (const body of [{ username: 'other' }, { role: 'admin' }, { bio: 'x'.repeat(501) }, { displayName: ' ' }]) {
      expect((await as(accessToken).patch(body)).status).toBe(400);
    }
    expect(await find(user.id)).toMatchObject({ username: user.username, role: 'user' });
  });
});

describe('deleting the account', () => {
  it('removes the person, their sign-ins and links, clears the cookie and keeps the record', async () => {
    const user = await newUser();
    const { accessToken, refreshToken } = await signIn(user);
    await resetLink(user);
    await db.insert(authIdentities).values({ userId: user.id, provider: 'google', providerUserId: user.id });
    await db.insert(authTokens).values({
      email: user.email,
      purpose: 'verify_email',
      tokenHash: `pending-${user.id}`,
      expiresAt: new Date(Date.now() + 60_000),
    });
    const before = await db.$count(auditEvents, eq(auditEvents.action, 'account_deleted'));

    const response = await as(accessToken).remove({ password: PASSWORD });
    expect(response.status).toBe(204);
    expect(String(response.headers['set-cookie'])).toContain('ft_refresh=;');
    expect(await find(user.id)).toBeUndefined();
    expect((await refresh(refreshToken)).status).toBe(401);
    expect(await db.$count(authTokens, eq(authTokens.email, user.email))).toBe(0);
    expect(await db.$count(authIdentities, eq(authIdentities.userId, user.id))).toBe(0);
    expect(await db.$count(auditEvents, eq(auditEvents.action, 'account_deleted'))).toBe(before + 1);
    expect(await eventsOf(user.id)).toEqual([]);
  });

  it('needs the right password from someone who has one, however fresh the sign-in', async () => {
    const user = await newUser();
    const token = await signedInAgo(user.id, 0);
    expect((await as(token).remove({})).body.details).toEqual([{ field: 'password', code: 'required' }]);
    for (let i = 0; i < 5; i += 1) {
      expect((await as(token).remove({ password: 'Wrong-Password-1' })).status).toBe(401);
    }
    expect((await as(token).remove({ password: PASSWORD })).status).toBe(429);
    expect(await find(user.id)).toBeDefined();
  });

  it('needs a sign-in under 10 minutes old from someone without a password', async () => {
    const user = await newUser({ passwordHash: null });
    const old = await as(await signedInAgo(user.id, 11)).remove({});
    expect(old.status).toBe(403);
    expect(old.body.details).toEqual([{ field: 'session', code: 'sign_in_again' }]);
    expect((await as(await signedInAgo(user.id, 9)).remove({})).status).toBe(204);
  });
});
