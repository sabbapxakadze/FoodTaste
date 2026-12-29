// All tables, in one place. Each module's repository queries only its own tables.
// Change this file, then run `pnpm --filter @foodtaste/api db:generate`.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  inet,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { v7 as uuidv7 } from 'uuid';

const id = () => uuid('id').primaryKey().$defaultFn(() => uuidv7());
const time = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => time('created_at').notNull().defaultNow();
const updatedAt = () =>
  time('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const users = pgTable(
  'users',
  {
    id: id(),
    email: text('email').notNull().unique(),
    emailVerifiedAt: time('email_verified_at'),
    username: text('username').notNull().unique(),
    displayName: text('display_name').notNull(),
    // Empty for people who only sign in with Google.
    passwordHash: text('password_hash'),
    bio: text('bio').notNull().default(''),
    locale: text('locale', { enum: ['ka', 'en'] }).notNull().default('ka'),
    isPrivate: boolean('is_private').notNull().default(false),
    role: text('role', { enum: ['user', 'moderator', 'admin'] }).notNull().default('user'),
    ageConfirmedAt: time('age_confirmed_at').notNull(),
    suspendedAt: time('suspended_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  // Stored in lowercase, so the unique constraints above ignore letter case.
  (t) => [
    check('users_email_lowercase', sql`${t.email} = lower(${t.email})`),
    check('users_username_format', sql`${t.username} ~ '^[a-z0-9_]{3,30}$'`),
    check('users_display_name_length', sql`char_length(${t.displayName}) between 1 and 60`),
    check('users_bio_length', sql`char_length(${t.bio}) <= 500`),
    check('users_locale', sql`${t.locale} in ('ka', 'en')`),
    check('users_role', sql`${t.role} in ('user', 'moderator', 'admin')`),
  ],
);

const userId = () =>
  uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const authIdentities = pgTable(
  'auth_identities',
  {
    id: id(),
    userId: userId(),
    provider: text('provider', { enum: ['google', 'apple'] }).notNull(),
    providerUserId: text('provider_user_id').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('auth_identities_provider_user').on(t.provider, t.providerUserId),
    index('auth_identities_user_id').on(t.userId),
    check('auth_identities_provider', sql`${t.provider} in ('google', 'apple')`),
  ],
);

// One row per refresh token. A rotated token keeps its row, so that reuse can be noticed.
export const sessions = pgTable(
  'sessions',
  {
    id: id(),
    userId: userId(),
    familyId: uuid('family_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: time('expires_at').notNull(),
    rotatedAt: time('rotated_at'),
    revokedAt: time('revoked_at'),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user_id').on(t.userId), index('sessions_family_id').on(t.familyId)],
);

// Single-use links sent by email or handed out after Google sign-in. A link for someone who is
// still signing up has no user yet, only the address.
export const authTokens = pgTable(
  'auth_tokens',
  {
    id: id(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    email: text('email'),
    locale: text('locale', { enum: ['ka', 'en'] }),
    purpose: text('purpose', { enum: ['verify_email', 'reset_password', 'google_signup'] }).notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: time('expires_at').notNull(),
    usedAt: time('used_at'),
    createdAt: createdAt(),
  },
  (t) => [
    index('auth_tokens_user_id').on(t.userId),
    index('auth_tokens_email').on(t.email),
    check('auth_tokens_purpose', sql`${t.purpose} in ('verify_email', 'reset_password', 'google_signup')`),
    check('auth_tokens_owner', sql`${t.userId} is not null or ${t.email} is not null`),
  ],
);

// Security record. Rows stay after the person is deleted, without their id.
export const auditEvents = pgTable(
  'audit_events',
  {
    id: id(),
    actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    success: boolean('success').notNull(),
    reason: text('reason'),
    targetType: text('target_type'),
    targetId: uuid('target_id'),
    ip: inet('ip'),
    details: jsonb('details').$type<Record<string, string | number | boolean>>(),
    createdAt: createdAt(),
  },
  (t) => [
    index('audit_events_actor_id').on(t.actorId, t.createdAt),
    index('audit_events_created_at').on(t.createdAt),
  ],
);

// Attempt counters. Kept here because the API keeps nothing in memory.
export const rateLimits = pgTable('rate_limits', {
  key: text('key').primaryKey(),
  hits: integer('hits').notNull(),
  windowStartedAt: time('window_started_at').notNull(),
  blockedUntil: time('blocked_until'),
});
