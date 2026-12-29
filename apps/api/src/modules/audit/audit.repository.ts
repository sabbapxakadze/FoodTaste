import { Inject, Injectable } from '@nestjs/common';
import { and, isNotNull, lt, sql } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { auditEvents } from '../../infra/schema.js';

@Injectable()
export class AuditRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async add(event: typeof auditEvents.$inferInsert, executor: Executor = this.db) {
    await executor.insert(auditEvents).values(event);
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
