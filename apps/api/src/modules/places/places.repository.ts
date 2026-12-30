import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, exists, gt, inArray, like, or, sql, type AnyColumn, type SQL } from 'drizzle-orm';
import { containing } from '../../common/search-terms.js';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { branchDishes, branches, dishes, places } from '../../infra/schema.js';

export type PlaceRow = typeof places.$inferSelect;
export type BranchRow = typeof branches.$inferSelect;
export type DishRow = typeof dishes.$inferSelect;
type PlaceCategory = PlaceRow['category'];

// Merged and hidden rows are never served. Every read here goes through these.
const PUBLIC: PlaceRow['status'][] = ['active', 'closed'];
const placeShown = inArray(places.status, PUBLIC);
const branchShown = inArray(branches.status, PUBLIC);
const dishShown = inArray(dishes.status, PUBLIC);

/** Typos allowed: how much of the typed word's three-letter pieces must be found. */
const TYPO_THRESHOLD = 0.45;
/** Shorter words have too few pieces to forgive a typo without matching everything. */
const TYPO_MIN_LENGTH = 4;
const EARTH_METRES = 6_371_000;

function matches(column: AnyColumn, terms: string[]) {
  return or(
    ...terms.flatMap((term) => [
      like(column, containing(term)),
      term.length >= TYPO_MIN_LENGTH ? sql`${column} %> ${term}::text` : undefined,
    ]),
  );
}

/** Names that hold the words as typed come first, then the closest. */
function ranking(column: AnyColumn, terms: string[]) {
  const scores = terms.map(
    (term) =>
      sql`case when ${column} like ${containing(term)} then 1 else 0 end + word_similarity(${term}::text, ${column})`,
  );
  return sql`greatest(${sql.join(scores, sql`, `)}) desc`;
}

/** Looks like the same entry: close as a whole, or one name holds the other. */
function looksLike(table: typeof places | typeof dishes, terms: string[]) {
  const names = [sql`ft_latin(${table.nameKa})`, sql`ft_latin(${table.nameEn})`];
  return or(
    ...terms.flatMap((term) => [
      like(table.searchText, containing(term)),
      sql`word_similarity(${term}::text, ${table.searchText}) >= 0.6`,
      ...names.map((name) => sql`similarity(${name}, ${term}::text) >= 0.45`),
      ...names.map((name) => sql`word_similarity(${name}, ${term}::text) >= 0.9`),
    ]),
  );
}

/** The same name in the same alphabet, ignoring capitals and extra spaces. */
function sameName(table: typeof places | typeof dishes, names: string[]) {
  const stored = [table.nameKa, table.nameEn].map(
    (column) => sql`ft_fold(regexp_replace(btrim(${column}), '\\s+', ' ', 'g'))`,
  );
  return or(...names.flatMap((name) => stored.map((value) => sql`${value} = ft_fold(${name}::text)`)));
}

@Injectable()
export class PlacesRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  transaction<T>(work: (tx: Executor) => Promise<T>) {
    return this.db.transaction(work);
  }

  /** Makes others who use the same key wait until this transaction ends. */
  async lock(key: string, tx: Executor) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
  }

  // Not run here: lists of ids for other queries to filter by.

  shownPlaceIds() {
    return this.db.select({ id: places.id }).from(places).where(placeShown);
  }

  shownBranchIds(cityId?: string) {
    return this.db
      .select({ id: branches.id })
      .from(branches)
      .where(and(branchShown, cityId === undefined ? undefined : eq(branches.cityId, cityId)));
  }

  shownDishIds() {
    return this.db.select({ id: dishes.id }).from(dishes).where(dishShown);
  }

  /** Shown dishes of shown places that have a shown branch, in the city if one is given. */
  listedDishIds(cityId?: string) {
    return this.db
      .select({ id: dishes.id })
      .from(dishes)
      .innerJoin(places, eq(places.id, dishes.placeId))
      .where(and(dishShown, placeShown, this.hasBranchIn(cityId === undefined ? undefined : [cityId])));
  }

  dishesWithPlaces(dishIds: string[]) {
    return this.db
      .select({ dish: dishes, place: places })
      .from(dishes)
      .innerJoin(places, eq(places.id, dishes.placeId))
      .where(inArray(dishes.id, dishIds));
  }

  async findShownBranch(id: string, executor: Executor) {
    const [row] = await executor
      .select()
      .from(branches)
      .where(and(eq(branches.id, id), branchShown));
    return row;
  }

  async findShownPlace(id: string, executor: Executor) {
    const [row] = await executor.select().from(places).where(and(eq(places.id, id), placeShown));
    return row;
  }

  // Whatever their status: an author still sees the names on their own logs.

  async branchCity(branchId: string, executor: Executor) {
    const [row] = await executor
      .select({ cityId: branches.cityId })
      .from(branches)
      .where(eq(branches.id, branchId));
    return row!.cityId;
  }

  branchCities(ids: string[]) {
    return this.db
      .select({ id: branches.id, cityId: branches.cityId })
      .from(branches)
      .where(inArray(branches.id, ids));
  }

  placeNames(ids: string[]) {
    return this.db
      .select({ id: places.id, slug: places.slug, nameKa: places.nameKa, nameEn: places.nameEn })
      .from(places)
      .where(inArray(places.id, ids));
  }

  async dishNames(ids: string[]) {
    if (ids.length === 0) return [];
    return this.db
      .select({ id: dishes.id, slug: dishes.slug, nameKa: dishes.nameKa, nameEn: dishes.nameEn })
      .from(dishes)
      .where(inArray(dishes.id, ids));
  }

  /**
   * Saves a price seen on a visit, unless a later one is already stored. Dates are compared in
   * the city's time zone.
   */
  async recordPrice(
    price: { branchId: string; dishId: string; lastPrice: string; lastPriceAt: Date },
    visitedOn: string,
    timeZone: string,
    tx: Executor,
  ) {
    await tx
      .insert(branchDishes)
      .values(price)
      .onConflictDoUpdate({
        target: [branchDishes.branchId, branchDishes.dishId],
        set: { lastPrice: price.lastPrice, lastPriceAt: price.lastPriceAt },
        setWhere: sql`${branchDishes.lastPriceAt} is null
          or (${branchDishes.lastPriceAt} at time zone ${timeZone})::date <= ${visitedOn}::date`,
      });
  }

  private hasBranchIn(cityIds: string[] | undefined, executor: Executor = this.db) {
    return exists(
      executor
        .select({ one: sql`1` })
        .from(branches)
        .where(
          and(
            eq(branches.placeId, places.id),
            cityIds && inArray(branches.cityId, cityIds),
            branchShown,
          ),
        ),
    );
  }

  page(cityId: string, category: PlaceCategory | undefined, after: string | undefined, limit: number) {
    return this.db
      .select()
      .from(places)
      .where(
        and(
          placeShown,
          this.hasBranchIn([cityId]),
          category && eq(places.category, category),
          after === undefined ? undefined : gt(places.slug, after),
        ),
      )
      .orderBy(asc(places.slug))
      .limit(limit);
  }

  async findBySlug(slug: string, executor: Executor = this.db) {
    const [place] = await executor
      .select()
      .from(places)
      .where(and(eq(places.slug, slug), placeShown));
    return place;
  }

  /** Shown branches of these places, open ones first, then the oldest. */
  async branchesOf(placeIds: string[], cityIds?: string[], executor: Executor = this.db) {
    if (placeIds.length === 0) return [];
    return executor
      .select()
      .from(branches)
      .where(
        and(
          inArray(branches.placeId, placeIds),
          cityIds && inArray(branches.cityId, cityIds),
          branchShown,
        ),
      )
      .orderBy(asc(branches.status), asc(branches.createdAt), asc(branches.id));
  }

  dishesOf(placeId: string) {
    return this.db
      .select()
      .from(dishes)
      .where(and(eq(dishes.placeId, placeId), dishShown))
      .orderBy(asc(dishes.category), asc(dishes.slug));
  }

  async findDish(placeId: string, slug: string, executor: Executor = this.db) {
    const [dish] = await executor
      .select()
      .from(dishes)
      .where(and(eq(dishes.placeId, placeId), eq(dishes.slug, slug), dishShown));
    return dish;
  }

  /** Latest reported prices, newest first, from shown branches only. */
  async prices(dishIds: string[]) {
    if (dishIds.length === 0) return [];
    return this.db
      .select({
        dishId: branchDishes.dishId,
        branchId: branchDishes.branchId,
        lastPrice: branchDishes.lastPrice,
        lastPriceAt: branchDishes.lastPriceAt,
      })
      .from(branchDishes)
      .innerJoin(branches, eq(branches.id, branchDishes.branchId))
      .where(and(inArray(branchDishes.dishId, dishIds), branchShown))
      .orderBy(sql`${branchDishes.lastPriceAt} desc nulls last`);
  }

  nearby(lat: number, lng: number, radiusMetres: number, limit: number) {
    const distance = sql<number>`2 * ${EARTH_METRES}::float8 * asin(least(1, sqrt(
      power(sin(radians(${branches.lat} - ${lat}::float8) / 2), 2) +
      cos(radians(${lat}::float8)) * cos(radians(${branches.lat})) *
      power(sin(radians(${branches.lng} - ${lng}::float8) / 2), 2))))`;
    return this.db
      .select({ place: places, branch: branches, distance })
      .from(branches)
      .innerJoin(places, eq(places.id, branches.placeId))
      .where(and(placeShown, branchShown, sql`${distance} <= ${radiusMetres}`))
      .orderBy(distance, asc(branches.id))
      .limit(limit);
  }

  private withTypos<T>(work: (tx: Executor) => Promise<T>) {
    // The setting lasts only for this transaction. It is what the index-backed %> operator reads.
    return this.db.transaction(async (tx) => {
      await tx.execute(
        sql`select set_config('pg_trgm.word_similarity_threshold', ${String(TYPO_THRESHOLD)}, true)`,
      );
      return work(tx);
    });
  }

  search(terms: string[], cityIds: string[], category: PlaceCategory | undefined, limit: number) {
    return this.withTypos(async (tx) => {
      const inScope: (SQL | undefined)[] = [
        placeShown,
        this.hasBranchIn(cityIds, tx),
        category && eq(places.category, category),
      ];
      const foundPlaces = await tx
        .select()
        .from(places)
        .where(and(...inScope, matches(places.searchText, terms)))
        .orderBy(ranking(places.searchText, terms), asc(places.slug))
        .limit(limit);
      const foundDishes = await tx
        .select({ dish: dishes, place: places })
        .from(dishes)
        .innerJoin(places, eq(places.id, dishes.placeId))
        .where(and(...inScope, dishShown, matches(dishes.searchText, terms)))
        .orderBy(ranking(dishes.searchText, terms), asc(places.slug), asc(dishes.slug))
        .limit(limit);
      return { places: foundPlaces, dishes: foundDishes };
    });
  }

  similarPlaces(terms: string[], cityId: string, limit: number, executor: Executor = this.db) {
    return executor
      .select()
      .from(places)
      .where(and(placeShown, this.hasBranchIn([cityId], executor), looksLike(places, terms)))
      .orderBy(ranking(places.searchText, terms), asc(places.slug))
      .limit(limit);
  }

  similarDishes(terms: string[], placeId: string, limit: number, executor: Executor = this.db) {
    return executor
      .select()
      .from(dishes)
      .where(and(eq(dishes.placeId, placeId), dishShown, looksLike(dishes, terms)))
      .orderBy(ranking(dishes.searchText, terms), asc(dishes.slug))
      .limit(limit);
  }

  async hasPlaceNamed(names: string[], cityId: string, tx: Executor) {
    const rows = await tx
      .select({ id: places.id })
      .from(places)
      .where(and(placeShown, this.hasBranchIn([cityId], tx), sameName(places, names)))
      .limit(1);
    return rows.length > 0;
  }

  async hasDishNamed(names: string[], placeId: string, tx: Executor) {
    const rows = await tx
      .select({ id: dishes.id })
      .from(dishes)
      .where(and(eq(dishes.placeId, placeId), dishShown, sameName(dishes, names)))
      .limit(1);
    return rows.length > 0;
  }

  // Slugs of hidden and merged rows stay taken, so these two look at every row.

  async placeSlugTaken(slug: string, tx: Executor) {
    return (await tx.$count(places, eq(places.slug, slug))) > 0;
  }

  async dishSlugTaken(placeId: string, slug: string, tx: Executor) {
    return (await tx.$count(dishes, and(eq(dishes.placeId, placeId), eq(dishes.slug, slug)))) > 0;
  }

  async addPlace(values: typeof places.$inferInsert, tx: Executor) {
    const [row] = await tx.insert(places).values(values).returning({ id: places.id });
    return row!.id;
  }

  async addBranch(values: typeof branches.$inferInsert, tx: Executor) {
    const [row] = await tx.insert(branches).values(values).returning({ id: branches.id });
    return row!.id;
  }

  async addDish(values: typeof dishes.$inferInsert, tx: Executor) {
    const [row] = await tx.insert(dishes).values(values).returning({ id: dishes.id });
    return row!.id;
  }

  async addBranchDish(branchId: string, dishId: string, price: string | undefined, tx: Executor) {
    await tx.insert(branchDishes).values({
      branchId,
      dishId,
      lastPrice: price,
      lastPriceAt: price === undefined ? undefined : new Date(),
    });
  }

  /** Every shown place and branch, without anything about who added them. */
  async exportRows() {
    const columns = {
      placeId: places.id,
      slug: places.slug,
      nameKa: places.nameKa,
      nameEn: places.nameEn,
      category: places.category,
      placeStatus: places.status,
      cityId: branches.cityId,
      addressKa: branches.addressKa,
      addressEn: branches.addressEn,
      lat: branches.lat,
      lng: branches.lng,
      branchStatus: branches.status,
      osmId: branches.osmId,
    };
    return this.db
      .select(columns)
      .from(places)
      .innerJoin(branches, eq(branches.placeId, places.id))
      .where(and(placeShown, branchShown))
      .orderBy(asc(places.slug), asc(branches.createdAt), asc(branches.id));
  }
}
