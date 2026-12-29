import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, lt, sql } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { sessions } from '../../infra/schema.js';

@Injectable()
export class SessionRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  transaction<T>(work: (tx: Executor) => Promise<T>) {
    return this.db.transaction(work);
  }

  async add(session: typeof sessions.$inferInsert, executor: Executor = this.db) {
    await executor.insert(sessions).values(session);
  }

  /** Locks the row, so two refreshes of one token are handled one after the other. */
  async findForUpdate(tokenHash: string, executor: Executor) {
    const [session] = await executor
      .select()
      .from(sessions)
      .where(eq(sessions.tokenHash, tokenHash))
      .for('update');
    return session;
  }

  async findByHash(tokenHash: string) {
    const [session] = await this.db.select().from(sessions).where(eq(sessions.tokenHash, tokenHash));
    return session;
  }

  async markRotated(id: string, executor: Executor) {
    await executor.update(sessions).set({ rotatedAt: sql`now()` }).where(eq(sessions.id, id));
  }

  /** A family is one sign-in on one device. */
  async revokeFamily(familyId: string, executor: Executor = this.db) {
    await executor
      .update(sessions)
      .set({ revokedAt: sql`now()` })
      .where(and(eq(sessions.familyId, familyId), isNull(sessions.revokedAt)));
  }

  async removeExpired() {
    await this.db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));
  }
}
