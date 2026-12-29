import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNotNull, lt, sql } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { auditEvents } from '../../infra/schema.js';

@Injectable()
export class AuditRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async add(event: typeof auditEvents.$inferInsert, executor: Executor = this.db) {
    await executor.insert(auditEvents).values(event);
  }

  countLastDay(actorId: string, action: string, executor: Executor) {
    return executor.$count(
      auditEvents,
      and(
        eq(auditEvents.actorId, actorId),
        eq(auditEvents.action, action),
        gt(auditEvents.createdAt, sql`now() - interval '1 day'`),
      ),
    );
  }

  async removeIpsOlderThan(days: number) {
    await this.db
      .update(auditEvents)
      .set({ ip: null })
      .where(
        and(
          isNotNull(auditEvents.ip),
          lt(auditEvents.createdAt, sql`now() - make_interval(days => ${days})`),
        ),
      );
  }
}
