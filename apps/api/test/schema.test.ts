import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../src/infra/config.js';
import { auditEvents, authIdentities, authTokens, sessions, users } from '../src/infra/schema.js';

const pool = new pg.Pool({ connectionString: loadConfig().DATABASE_URL });
const db = drizzle(pool);
afterAll(() => pool.end());

let counter = 0;
function person(overrides: Partial<typeof users.$inferInsert> = {}) {
  counter += 1;
  return {
    email: `person${counter}@example.com`,
    username: `person_${counter}`,
    displayName: 'Person',
    ageConfirmedAt: new Date(),
    ...overrides,
  };
}

/** The name of the database rule that refused the write. */
async function refusedBy(write: PromiseLike<unknown>) {
  try {
    await write;
  } catch (error) {
    return (error as { cause?: { constraint?: string } }).cause?.constraint;
  }
  return 'nothing';
}

describe('users', () => {
  it('starts public, unverified, with the user role', async () => {
    const [user] = await db.insert(users).values(person()).returning();
    expect(user).toMatchObject({ isPrivate: false, emailVerifiedAt: null, role: 'user' });
  });

  it('allows an email and a username only once', async () => {
    await db.insert(users).values(person({ email: 'same@example.com', username: 'same_name' }));
    expect(await refusedBy(db.insert(users).values(person({ email: 'same@example.com' })))).toBe(
      'users_email_unique',
    );
    expect(await refusedBy(db.insert(users).values(person({ username: 'same_name' })))).toBe(
      'users_username_unique',
    );
  });

  it('refuses uppercase emails and badly formed usernames', async () => {
    expect(await refusedBy(db.insert(users).values(person({ email: 'A@example.com' })))).toBe(
      'users_email_lowercase',
    );
    for (const username of ['ab', 'Upper', 'with space', 'a'.repeat(31)]) {
      expect(await refusedBy(db.insert(users).values(person({ username })))).toBe(
        'users_username_format',
      );
    }
  });
});

describe('deleting a user', () => {
  it('removes their sign-in data and keeps the security record without their id', async () => {
    const [user] = await db.insert(users).values(person()).returning();
    const userId = user!.id;
    const expiresAt = new Date(Date.now() + 60_000);
    await db.insert(authIdentities).values({ userId, provider: 'google', providerUserId: userId });
    await db.insert(sessions).values({ userId, familyId: userId, tokenHash: `s${userId}`, expiresAt });
    await db.insert(authTokens).values({ userId, purpose: 'verify_email', tokenHash: `t${userId}`, expiresAt });
    const [event] = await db
      .insert(auditEvents)
      .values({ actorId: userId, action: 'sign_in', success: true })
      .returning();

    await db.delete(users).where(eq(users.id, userId));

    for (const table of [authIdentities, sessions, authTokens]) {
      expect(await db.select().from(table).where(eq(table.userId, userId))).toEqual([]);
    }
    const [kept] = await db.select().from(auditEvents).where(eq(auditEvents.id, event!.id));
    expect(kept?.actorId).toBeNull();
  });
});
