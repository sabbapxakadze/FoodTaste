import 'reflect-metadata';
import { createHash } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { exportJWK, generateKeyPair, SignJWT, type JWTPayload } from 'jose';
import pg from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { CONFIG, loadConfig, type Config } from '../src/infra/config.js';
import { Mailer, type Mail } from '../src/infra/mailer.js';
import { auditEvents, authIdentities, authTokens, rateLimits, users } from '../src/infra/schema.js';
import { GOOGLE_FETCH } from '../src/modules/auth/google.client.js';
import { appOptions, setupApp } from '../src/setup.js';

const config = loadConfig();
const origin = new URL(config.WEB_URL).origin;
const CLIENT_ID = 'test-client';

const sent: Mail[] = [];
const pool = new pg.Pool({ connectionString: config.DATABASE_URL });
const db = drizzle(pool);
let app: NestExpressApplication;
let off: NestExpressApplication;
let api: ReturnType<typeof request>;

const google = await generateKeyPair('RS256');
const stranger = await generateKeyPair('RS256');

/** What the fake Google puts into the next ID token, and what it was sent. */
let next: { claims: JWTPayload; key: typeof google.privateKey; audience: string; issuer: string; expires: string };
let exchanged: URLSearchParams | undefined;
let challenge = '';

const fakeGoogle: typeof fetch = async (url, init) => {
  if (String(url) === 'https://www.googleapis.com/oauth2/v3/certs') {
    const jwk = { ...(await exportJWK(google.publicKey)), kid: 'k1', alg: 'RS256' };
    return Response.json({ keys: [jwk] });
  }
  if (String(url) !== 'https://oauth2.googleapis.com/token') throw new Error('unexpected call');
  exchanged = init!.body as URLSearchParams;
  // Like Google: the code is worth nothing without the verifier behind the challenge.
  const proof = createHash('sha256').update(exchanged.get('code_verifier')!).digest('base64url');
  if (proof !== challenge) return new Response('{}', { status: 400 });
  const idToken = await new SignJWT(next.claims)
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .setIssuer(next.issuer)
    .setAudience(next.audience)
    .setIssuedAt()
    .setExpirationTime(next.expires)
    .sign(next.key);
  return Response.json({ id_token: idToken });
};

async function start(settings: Config) {
  const module = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CONFIG)
    .useValue(settings)
    .overrideProvider(Mailer)
    .useValue({ send: async (mail: Mail) => void sent.push(mail) })
    .overrideProvider(GOOGLE_FETCH)
    .useValue(fakeGoogle)
    .compile();
  const created = module.createNestApplication<NestExpressApplication>({ ...appOptions, logger: false });
  setupApp(created);
  await created.init();
  return created;
}

beforeAll(async () => {
  app = await start({ ...config, GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: 'test-secret' });
  off = await start({ ...config, GOOGLE_CLIENT_ID: CLIENT_ID, GOOGLE_CLIENT_SECRET: undefined });
  api = request(app.getHttpServer());
});

afterAll(async () => {
  await app.close();
  await off.close();
  await pool.end();
});

beforeEach(async () => {
  sent.length = 0;
  exchanged = undefined;
  await db.delete(rateLimits);
});

let counter = 0;
const person = () => {
  counter += 1;
  return { sub: `google-${counter}`, email: `google${counter}@gmail.com` };
};

async function newUser(email: string, overrides: Partial<typeof users.$inferInsert> = {}) {
  counter += 1;
  const [user] = await db
    .insert(users)
    .values({
      email,
      username: `g_user_${counter}`,
      displayName: 'Person',
      emailVerifiedAt: new Date(),
      ageConfirmedAt: new Date(),
      ...overrides,
    })
    .returning();
  return user!;
}

const cookiesOf = (response: request.Response) =>
  (response.headers['set-cookie'] as unknown as string[] | undefined) ?? [];

/** Goes to "Google" and comes back, optionally getting something wrong on the way. */
async function signIn(
  who: { sub: string; email: string },
  wrong: Partial<typeof next> & { state?: string; noCookie?: boolean; nonce?: string } = {},
  locale = 'en',
) {
  const begin = await api.get(`/api/v1/auth/google/start?locale=${locale}`);
  const url = new URL(begin.headers.location!);
  challenge = url.searchParams.get('code_challenge')!;
  const { state, noCookie, nonce, claims, ...token } = wrong;
  next = {
    claims: { email_verified: true, nonce: nonce ?? url.searchParams.get('nonce')!, ...who, ...claims },
    key: google.privateKey,
    audience: CLIENT_ID,
    issuer: 'https://accounts.google.com',
    expires: '5m',
    ...token,
  };
  const cookie = cookiesOf(begin)[0]!.split(';')[0]!;
  const query = new URLSearchParams({ code: 'c', state: state ?? url.searchParams.get('state')!, scope: 'openid' });
  const back = api.get(`/api/v1/auth/google/callback?${query}`);
  if (!noCookie) void back.set('Cookie', cookie);
  return { begin, back: await back };
}

/** The browser's side: the cookie that came with each sign-up token. */
const signupCookies = new Map<string, string>();
const signupToken = (response: request.Response) => {
  const token = response.headers.location!.split('#token=')[1]!;
  const cookie = cookiesOf(response).find((value) => value.startsWith('ft_google_signup='))!;
  signupCookies.set(token, cookie.split(';')[0]!);
  return token;
};
const complete = (token: string, overrides: object = {}, from = origin) =>
  api
    .post('/api/v1/auth/google/complete')
    .set('Origin', from)
    .set('Cookie', signupCookies.get(token) ?? '')
    .send({ token, username: `g_new_${(counter += 1)}`, displayName: 'New', confirmsAge: true, ...overrides });
const failedAt = `${config.WEB_URL}/en/login?error=google`;

describe('without both keys', () => {
  it('says Google is off and hides the routes', async () => {
    const server = request(off.getHttpServer());
    expect((await server.get('/api/v1/auth/providers')).body).toEqual({ google: false });
    expect((await server.get('/api/v1/auth/google/start?locale=en')).status).toBe(404);
    expect((await server.get('/api/v1/auth/google/callback?code=c&state=s')).status).toBe(404);
  });
});

describe('going to Google', () => {
  it('asks for a code with PKCE, state and nonce, remembered in a protected cookie', async () => {
    expect((await api.get('/api/v1/auth/providers')).body).toEqual({ google: true });
    const response = await api.get('/api/v1/auth/google/start?locale=ka');
    expect(response.status).toBe(302);
    const url = new URL(response.headers.location!);
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: `${config.WEB_URL}/api/v1/auth/google/callback`,
      scope: 'openid email',
      code_challenge_method: 'S256',
    });
    for (const name of ['state', 'nonce', 'code_challenge']) {
      expect(url.searchParams.get(name)!.length).toBeGreaterThanOrEqual(43);
    }
    for (const flag of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Max-Age=600']) {
      expect(cookiesOf(response)[0]).toContain(flag);
    }
    expect(response.headers.location).not.toContain('test-secret');
  });

  it('refuses another language and limits starts per IP', async () => {
    expect((await api.get('/api/v1/auth/google/start?locale=fr')).status).toBe(400);
    for (let i = 0; i < 30; i += 1) await api.get('/api/v1/auth/google/start?locale=en');
    const response = await api.get('/api/v1/auth/google/start?locale=en');
    expect(response.headers.location).toBe(failedAt);
  });
});

describe('coming back', () => {
  it('sends a new person on to finish signing up, without creating anything', async () => {
    const who = person();
    const { back } = await signIn({ ...who, email: who.email.toUpperCase() });
    expect(back.headers.location).toContain(`${config.WEB_URL}/en/register/google#token=`);
    expect(exchanged!.get('client_secret')).toBe('test-secret');
    expect(cookiesOf(back).join()).not.toContain('ft_refresh');
    expect(await db.$count(users, eq(users.email, who.email))).toBe(0);
    const asAccess = await api.get('/api/v1/me').set('Authorization', `Bearer ${signupToken(back)}`);
    expect(asAccess.status).toBe(401);
  });

  it('links a matching account once, tells the owner, and signs in', async () => {
    const who = person();
    const user = await newUser(who.email);
    const { back } = await signIn(who);
    expect(back.headers.location).toBe(`${config.WEB_URL}/en/account`);
    const cookie = cookiesOf(back).find((value) => value.startsWith('ft_refresh='))!;
    expect(cookie).toContain('HttpOnly');
    const refreshed = await api.post('/api/v1/auth/refresh').set('Origin', origin).set('Cookie', cookie.split(';')[0]!);
    expect(refreshed.status).toBe(200);
    expect(sent.map((mail) => mail.to)).toEqual([user.email]);
    const events = await db.select().from(auditEvents).where(eq(auditEvents.actorId, user.id));
    expect(events.map((e) => e.action)).toEqual(expect.arrayContaining(['provider_linked', 'signed_in']));

    // Next time the Google id is known, even if the address at Google has changed.
    const again = await signIn({ sub: who.sub, email: 'moved@example.com' }, {}, 'ka');
    expect(again.back.headers.location).toBe(`${config.WEB_URL}/ka/account`);
    expect(sent).toHaveLength(1);
    expect(await db.$count(authIdentities, eq(authIdentities.userId, user.id))).toBe(1);
  });

  it('does not trust an address Google does not run, unless it is a Workspace one', async () => {
    const existing = { ...person(), email: 'owner@example.com' };
    const user = await newUser(existing.email);
    for (const who of [existing, { ...person(), email: 'newcomer@example.com' }]) {
      const { back } = await signIn(who);
      expect(back.headers.location).toBe(`${config.WEB_URL}/en/login?error=google_email`);
      expect(cookiesOf(back).join()).not.toContain('ft_refresh');
    }
    expect(await db.$count(authIdentities, eq(authIdentities.userId, user.id))).toBe(0);

    const workspace = await signIn(existing, { claims: { hd: 'example.com' } });
    expect(workspace.back.headers.location).toBe(`${config.WEB_URL}/en/account`);
  });

  it('refuses suspended and unproven accounts without linking them', async () => {
    for (const state of [{ suspendedAt: new Date() }, { emailVerifiedAt: null }]) {
      const who = person();
      const user = await newUser(who.email, state);
      const { back } = await signIn(who);
      expect(back.headers.location).toBe(failedAt);
      expect(cookiesOf(back).join()).not.toContain('ft_refresh');
      expect(await db.$count(authIdentities, eq(authIdentities.userId, user.id))).toBe(0);
    }
  });

  it.each([
    ['a wrong state', { state: 'other' }],
    ['no flow cookie', { noCookie: true }],
    ['a wrong nonce', { nonce: 'other' }],
    ['another signature', { key: stranger.privateKey }],
    ['another issuer', { issuer: 'https://evil.example' }],
    ['another audience', { audience: 'other-client' }],
    ['an expired token', { expires: '-1m' }],
    ['an unverified email', { claims: { email_verified: false } }],
  ])('refuses %s', async (_, wrong) => {
    const who = person();
    await newUser(who.email);
    const { back } = await signIn(who, wrong);
    // Without the cookie the language is not known.
    const expected = 'noCookie' in wrong ? failedAt.replace('/en/', '/ka/') : failedAt;
    expect(back.status).toBe(302);
    expect(back.headers.location).toBe(expected);
    expect(cookiesOf(back).join()).not.toContain('ft_refresh');
  });
});

describe('finishing a Google sign-up', () => {
  it('creates a verified account without a password and signs in, once', async () => {
    const who = person();
    const token = signupToken((await signIn(who)).back);
    await db.insert(authTokens).values({
      email: who.email,
      purpose: 'verify_email',
      tokenHash: `half-done-${who.sub}`,
      expiresAt: new Date(Date.now() + 60_000),
    });

    const response = await complete(token);
    expect(response.status).toBe(201);
    expect(Object.keys(response.body).sort()).toEqual(['accessToken', 'expiresIn']);
    expect(cookiesOf(response).some((value) => value.startsWith('ft_refresh='))).toBe(true);
    const me = await api.get('/api/v1/me').set('Authorization', `Bearer ${response.body.accessToken}`);
    expect(me.body).toMatchObject({ email: who.email, hasPassword: false, locale: 'en' });
    const [user] = await db.select().from(users).where(eq(users.email, who.email));
    expect(user!.emailVerifiedAt).not.toBeNull();
    expect(await db.$count(authIdentities, eq(authIdentities.userId, user!.id))).toBe(1);
    expect(await db.$count(authTokens, eq(authTokens.tokenHash, `half-done-${who.sub}`))).toBe(0);

    expect((await complete(token)).status).toBe(400);
    // Not even after the account is gone.
    await db.delete(users).where(eq(users.id, user!.id));
    expect((await complete(token)).status).toBe(400);
  });

  it('refuses a token brought by another browser', async () => {
    const token = signupToken((await signIn(person())).back);
    const own = signupCookies.get(token)!;
    signupCookies.delete(token);
    expect((await complete(token)).status).toBe(400);
    signupCookies.set(token, own);
    expect((await complete(token)).status).toBe(201);
  });

  it('keeps the token usable after a taken username', async () => {
    const taken = await newUser(person().email);
    const token = signupToken((await signIn(person())).back);
    const response = await complete(token, { username: taken.username });
    expect(response.status).toBe(409);
    expect((await complete(token)).status).toBe(201);
  });

  it('refuses another site, a changed or expired token, and no age confirmation', async () => {
    const token = signupToken((await signIn(person())).back);
    expect((await complete(token, {}, 'https://evil.example')).status).toBe(403);
    expect((await complete(`${token.slice(0, -4)}AAAA`)).status).toBe(400);
    expect((await complete(token, { confirmsAge: false })).status).toBe(400);
    await db.update(authTokens).set({ expiresAt: sql`now() - interval '1 second'` }).where(eq(authTokens.purpose, 'google_signup'));
    expect((await complete(token)).status).toBe(400);
  });

  it('refuses when the address got an account in the meantime', async () => {
    const who = person();
    const token = signupToken((await signIn(who)).back);
    await newUser(who.email);
    const response = await complete(token);
    expect(response.body.details).toEqual([{ field: 'token', code: 'invalid_or_expired' }]);
  });

  it('limits attempts per IP', async () => {
    for (let i = 0; i < 20; i += 1) await complete('x'.repeat(40));
    expect((await complete('x'.repeat(40))).status).toBe(429);
  });
});
