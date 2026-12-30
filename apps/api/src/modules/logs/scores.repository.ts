import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, gte, inArray, isNull, ne, sql, type SQLWrapper } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { dishStats, logs, placeStats } from '../../infra/schema.js';

/** A dish, or a place as a whole. */
export interface ScoreTarget {
  kind: 'dish' | 'place';
  id: string;
}

const tables = {
  dish: { table: dishStats, id: dishStats.dishId },
  place: { table: placeStats, id: placeStats.placeId },
};

@Injectable()
export class ScoresRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /** Each person's latest visible log, and nothing else, counts. */
  private latest({ kind, id }: ScoreTarget, db: Executor) {
    const about =
      kind === 'dish' ? eq(logs.dishId, id) : and(eq(logs.placeId, id), isNull(logs.dishId));
    return db
      .selectDistinctOn([logs.userId], { rating: logs.rating, worthIt: logs.worthIt })
      .from(logs)
      .where(and(about, isNull(logs.hiddenAt)))
      .orderBy(logs.userId, desc(logs.visitedOn), desc(logs.id))
      .as('latest');
  }

  async count(target: ScoreTarget, tx: Executor) {
    const latest = this.latest(target, tx);
    const [row] = await tx
      .select({
        raters: sql<number>`count(*)::int`,
        average: sql<number>`avg(${latest.rating})::float8`,
      })
      .from(latest);
    return row!;
  }

  /** The same logs as `count`, grouped by rating. */
  byRating(target: ScoreTarget) {
    const latest = this.latest(target, this.db);
    return this.db
      .select({
        rating: latest.rating,
        raters: sql<number>`count(*)::int`,
        worthAnswered: sql<number>`count(${latest.worthIt})::int`,
        worthYes: sql<number>`(count(*) filter (where ${latest.worthIt}))::int`,
      })
      .from(latest)
      .groupBy(latest.rating);
  }

  /** The sum and number of the averages of all other dishes (or places). */
  async others({ kind, id }: ScoreTarget, tx: Executor) {
    const { table, id: column } = tables[kind];
    const [row] = await tx
      .select({
        count: sql<number>`count(*)::int`,
        sum: sql<number>`coalesce(sum(${table.average}), 0)::float8`,
      })
      .from(table)
      .where(ne(column, id));
    return row!;
  }

  async save(
    { kind, id }: ScoreTarget,
    values: { raters: number; average: number; score: number },
    tx: Executor,
  ) {
    if (kind === 'dish') {
      await tx
        .insert(dishStats)
        .values({ dishId: id, ...values })
        .onConflictDoUpdate({ target: dishStats.dishId, set: { ...values, updatedAt: new Date() } });
    } else {
      await tx
        .insert(placeStats)
        .values({ placeId: id, ...values })
        .onConflictDoUpdate({ target: placeStats.placeId, set: { ...values, updatedAt: new Date() } });
    }
  }

  async remove({ kind, id }: ScoreTarget, tx: Executor) {
    const { table, id: column } = tables[kind];
    await tx.delete(table).where(eq(column, id));
  }

  async ofPlace(placeId: string) {
    const [row] = await this.db.select().from(placeStats).where(eq(placeStats.placeId, placeId));
    return row;
  }

  /** Best weighted score first, among the dishes the sub-query gives that have enough raters. */
  topDishes(dishIds: SQLWrapper, limit: number, minRaters: number) {
    return this.db
      .select()
      .from(dishStats)
      .where(and(inArray(dishStats.dishId, dishIds), gte(dishStats.raters, minRaters)))
      .orderBy(desc(dishStats.score), asc(dishStats.dishId))
      .limit(limit);
  }

  ofDishes(dishIds: string[]) {
    return this.db.select().from(dishStats).where(inArray(dishStats.dishId, dishIds));
  }
}
