import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, inArray, lt, or, sql } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { reports } from '../../infra/schema.js';

export type ReportRow = typeof reports.$inferSelect;
type NewReport = typeof reports.$inferInsert;

@Injectable()
export class ModerationRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  transaction<T>(work: (tx: Executor) => Promise<T>) {
    return this.db.transaction(work);
  }

  /** Makes others who use the same key wait until this transaction ends. */
  async lock(key: string, tx: Executor) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${key}, 0))`);
  }

  async hasOpen(reporterId: string, targetType: ReportRow['targetType'], targetId: string, tx: Executor) {
    const count = await tx.$count(
      reports,
      and(
        eq(reports.reporterId, reporterId),
        eq(reports.targetType, targetType),
        eq(reports.targetId, targetId),
        eq(reports.status, 'open'),
      ),
    );
    return count > 0;
  }

  async add(values: NewReport, tx: Executor) {
    const [row] = await tx.insert(reports).values(values).returning({ id: reports.id });
    return row!.id;
  }

  /** Newest first. Ids are made in time order. */
  page(before: string | undefined, limit: number) {
    return this.db
      .select()
      .from(reports)
      .where(before === undefined ? undefined : lt(reports.id, before))
      .orderBy(desc(reports.id))
      .limit(limit);
  }

  async lockReport(id: string, tx: Executor) {
    const [row] = await tx.select().from(reports).where(eq(reports.id, id)).for('update');
    return row;
  }

  async dismiss(id: string, resolvedBy: string, tx: Executor) {
    await tx.update(reports).set({ status: 'dismissed', resolvedBy }).where(eq(reports.id, id));
  }

  /** Every open report about the log or about one of these photos. */
  async markActioned(
    logId: string | undefined,
    photoIds: string[],
    resolvedBy: string,
    tx: Executor,
  ) {
    await tx
      .update(reports)
      .set({ status: 'actioned', resolvedBy })
      .where(
        and(
          eq(reports.status, 'open'),
          or(
            logId === undefined
              ? undefined
              : and(eq(reports.targetType, 'log'), eq(reports.targetId, logId)),
            and(eq(reports.targetType, 'photo'), inArray(reports.targetId, photoIds)),
          ),
        ),
      );
  }
}
