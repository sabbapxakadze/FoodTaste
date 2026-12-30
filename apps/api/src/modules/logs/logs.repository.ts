import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, isNotNull, isNull, or, sql, type SQL, type SQLWrapper } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { logPhotos, logs } from '../../infra/schema.js';

export type LogRow = typeof logs.$inferSelect;
export type NewLog = typeof logs.$inferInsert;
export type PhotoRow = typeof logPhotos.$inferSelect;

/** Sub-queries from the modules that own users, places and dishes. */
export interface Visible {
  authorIds: SQLWrapper;
  placeIds: SQLWrapper;
  branchIds: SQLWrapper;
  dishIds: SQLWrapper;
}

/** Where the next page starts: just after this visit. */
export interface After {
  visitedOn: string;
  id: string;
}

/** Every public read of logs goes through this. */
export function publicOnly(visible: Visible) {
  return and(
    isNull(logs.hiddenAt),
    inArray(logs.userId, visible.authorIds),
    onShownPlace(visible),
  );
}

export function onShownPlace({ placeIds, branchIds, dishIds }: Visible) {
  return and(
    inArray(logs.placeId, placeIds),
    inArray(logs.branchId, branchIds),
    or(isNull(logs.dishId), inArray(logs.dishId, dishIds)),
  );
}

@Injectable()
export class LogsRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  transaction<T>(work: (tx: Executor) => Promise<T>) {
    return this.db.transaction(work);
  }

  /** Makes others who use the same key wait until this transaction ends. */
  async lock(key: string, tx: Executor) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
  }

  /** Newest visit first. */
  page(where: SQL | undefined, after: After | undefined, limit: number) {
    return this.db
      .select()
      .from(logs)
      .where(
        and(
          where,
          after && sql`(${logs.visitedOn}, ${logs.id}) < (${after.visitedOn}::date, ${after.id}::uuid)`,
        ),
      )
      .orderBy(desc(logs.visitedOn), desc(logs.id))
      .limit(limit);
  }

  async findOne(where: SQL | undefined) {
    const [row] = await this.db.select().from(logs).where(where);
    return row;
  }

  count(where: SQL | undefined) {
    return this.db.$count(logs, where);
  }

  /** Holds the row until the transaction ends, so changes to one log take turns. */
  async lockLog(id: string, tx: Executor) {
    const [row] = await tx.select().from(logs).where(eq(logs.id, id)).for('update');
    return row;
  }

  async add(values: NewLog, tx: Executor) {
    const [row] = await tx.insert(logs).values(values).returning({ id: logs.id });
    return row!.id;
  }

  async update(id: string, values: Partial<NewLog>, tx: Executor) {
    await tx.update(logs).set(values).where(eq(logs.id, id));
  }

  /** Photo rows go with it. */
  async remove(id: string, tx: Executor) {
    await tx.delete(logs).where(eq(logs.id, id));
  }

  /** What has to be counted again when this person's logs go. */
  targetsOf(userId: string, tx: Executor) {
    return tx
      .selectDistinct({ placeId: logs.placeId, dishId: logs.dishId })
      .from(logs)
      .where(eq(logs.userId, userId));
  }

  async removeAllOf(userId: string, tx: Executor) {
    await tx.delete(logs).where(eq(logs.userId, userId));
  }

  async photoKeysOfUser(userId: string, tx: Executor) {
    const rows = await tx
      .select({ key: logPhotos.storageKey })
      .from(logPhotos)
      .innerJoin(logs, eq(logs.id, logPhotos.logId))
      .where(eq(logs.userId, userId));
    return rows.map((row) => row.key);
  }

  photosOf(logIds: string[], executor: Executor = this.db) {
    return executor
      .select()
      .from(logPhotos)
      .where(inArray(logPhotos.logId, logIds))
      .orderBy(asc(logPhotos.position));
  }

  /** One photo for each dish: from its latest visit among the logs that match. */
  newestDishPhotos(dishIds: string[], where: SQL | undefined) {
    return this.db
      .selectDistinctOn([logs.dishId], {
        dishId: logs.dishId,
        id: logPhotos.id,
        width: logPhotos.width,
        height: logPhotos.height,
      })
      .from(logPhotos)
      .innerJoin(logs, eq(logs.id, logPhotos.logId))
      .where(and(inArray(logs.dishId, dishIds), where))
      .orderBy(logs.dishId, desc(logs.visitedOn), desc(logs.id), asc(logPhotos.position));
  }

  /** One photo for each place: from its latest visit to a dish, among the logs that match. */
  newestPlacePhotos(where: SQL | undefined) {
    return this.db
      .selectDistinctOn([logs.placeId], {
        dishId: logs.dishId,
        id: logPhotos.id,
        width: logPhotos.width,
        height: logPhotos.height,
      })
      .from(logPhotos)
      .innerJoin(logs, eq(logs.id, logPhotos.logId))
      .where(and(isNotNull(logs.dishId), where))
      .orderBy(logs.placeId, desc(logs.visitedOn), desc(logs.id), asc(logPhotos.position));
  }

  async findPhoto(id: string, executor: Executor = this.db) {
    const [row] = await executor.select().from(logPhotos).where(eq(logPhotos.id, id));
    return row;
  }

  async addPhoto(values: typeof logPhotos.$inferInsert, tx: Executor) {
    const [row] = await tx.insert(logPhotos).values(values).returning();
    return row!;
  }

  async removePhoto(id: string, tx: Executor) {
    await tx.delete(logPhotos).where(eq(logPhotos.id, id));
  }
}
