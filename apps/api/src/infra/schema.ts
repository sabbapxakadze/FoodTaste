// All tables, in one place. Each module's repository queries only its own tables.
// Change this file, then run `pnpm --filter @foodtaste/api db:generate`.
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  inet,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  type AnyPgColumn,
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

// Where

export const countries = pgTable(
  'countries',
  {
    id: id(),
    code: text('code').notNull().unique(),
    nameKa: text('name_ka').notNull(),
    nameEn: text('name_en').notNull(),
    currency: text('currency').notNull(),
    createdAt: createdAt(),
  },
  (t) => [check('countries_code', sql`${t.code} ~ '^[a-z]{2}$'`)],
);

export const cities = pgTable(
  'cities',
  {
    id: id(),
    countryId: uuid('country_id')
      .notNull()
      .references(() => countries.id),
    slug: text('slug').notNull(),
    nameKa: text('name_ka').notNull(),
    nameEn: text('name_en').notNull(),
    timeZone: text('time_zone').notNull(),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('cities_country_slug').on(t.countryId, t.slug)],
);

// Places. Names and locations here are OpenStreetMap-derived: see docs/adr/0007.

const status = () =>
  text('status', { enum: ['active', 'closed', 'merged', 'hidden'] }).notNull().default('active');
/** Lowercase names plus the Georgian one in Latin letters. The database keeps it up to date. */
const searchText = () =>
  text('search_text')
    .notNull()
    .generatedAlwaysAs(sql`ft_search_text(name_ka, name_en)`);
const addedBy = () => uuid('created_by').references(() => users.id, { onDelete: 'set null' });

export const places = pgTable(
  'places',
  {
    id: id(),
    slug: text('slug').notNull().unique(),
    nameKa: text('name_ka'),
    nameEn: text('name_en'),
    category: text('category', { enum: ['restaurant', 'cafe', 'fast_food'] }).notNull(),
    status: status(),
    mergedIntoId: uuid('merged_into_id').references((): AnyPgColumn => places.id),
    createdBy: addedBy(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    searchText: searchText(),
  },
  (t) => [
    index('places_search_text').using('gin', t.searchText.op('gin_trgm_ops')),
    check('places_name', sql`${t.nameKa} is not null or ${t.nameEn} is not null`),
    check('places_category', sql`${t.category} in ('restaurant', 'cafe', 'fast_food')`),
    check('places_status', sql`${t.status} in ('active', 'closed', 'merged', 'hidden')`),
  ],
);

export const branches = pgTable(
  'branches',
  {
    id: id(),
    placeId: uuid('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    addressKa: text('address_ka'),
    addressEn: text('address_en'),
    lat: doublePrecision('lat').notNull(),
    lng: doublePrecision('lng').notNull(),
    status: status(),
    // "node/123". Lets an import skip what it has already brought in.
    osmId: text('osm_id').unique(),
    createdBy: addedBy(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('branches_city_id').on(t.cityId),
    index('branches_place_id').on(t.placeId),
    check('branches_position', sql`${t.lat} between -90 and 90 and ${t.lng} between -180 and 180`),
    check('branches_status', sql`${t.status} in ('active', 'closed', 'merged', 'hidden')`),
  ],
);

export const dishes = pgTable(
  'dishes',
  {
    id: id(),
    placeId: uuid('place_id')
      .notNull()
      .references(() => places.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull(),
    nameKa: text('name_ka'),
    nameEn: text('name_en'),
    category: text('category', { enum: ['food', 'drink', 'dessert'] }).notNull(),
    status: status(),
    mergedIntoId: uuid('merged_into_id').references((): AnyPgColumn => dishes.id),
    createdBy: addedBy(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    searchText: searchText(),
  },
  (t) => [
    index('dishes_search_text').using('gin', t.searchText.op('gin_trgm_ops')),
    uniqueIndex('dishes_place_slug').on(t.placeId, t.slug),
    check('dishes_name', sql`${t.nameKa} is not null or ${t.nameEn} is not null`),
    check('dishes_category', sql`${t.category} in ('food', 'drink', 'dessert')`),
    check('dishes_status', sql`${t.status} in ('active', 'closed', 'merged', 'hidden')`),
  ],
);

/** Which branch serves which dish, with the latest reported price in the country's currency. */
export const branchDishes = pgTable(
  'branch_dishes',
  {
    branchId: uuid('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'cascade' }),
    dishId: uuid('dish_id')
      .notNull()
      .references(() => dishes.id, { onDelete: 'cascade' }),
    lastPrice: numeric('last_price', { precision: 10, scale: 2 }),
    lastPriceAt: time('last_price_at'),
  },
  (t) => [
    primaryKey({ columns: [t.branchId, t.dishId] }),
    index('branch_dishes_dish_id').on(t.dishId),
    check('branch_dishes_price', sql`${t.lastPrice} > 0`),
  ],
);
