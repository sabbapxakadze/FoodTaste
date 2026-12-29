import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { authTokens } from '../../infra/schema.js';

@Injectable()
export class AuthRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  transaction<T>(work: (tx: Executor) => Promise<T>) {
    return this.db.transaction(work);
  }

  /** Only the newest link for an address works. Expired links of anyone are removed too. */
  async replaceRegistrationToken(values: {
    email: string;
    locale: 'ka' | 'en';
    tokenHash: string;
    expiresAt: Date;
  }) {
    await this.db.transaction(async (tx) => {
      await tx.delete(authTokens).where(lt(authTokens.expiresAt, sql`now()`));
      await tx
        .delete(authTokens)
        .where(and(eq(authTokens.email, values.email), eq(authTokens.purpose, 'verify_email')));
      await tx.insert(authTokens).values({ ...values, purpose: 'verify_email' });
    });
  }

  async findRegistrationToken(tokenHash: string, executor: Executor = this.db) {
    const [token] = await executor.select().from(authTokens).where(usable(tokenHash));
    return token;
  }

  /** Marks the link used. Returns nothing if someone else used it first. */
  async useRegistrationToken(tokenHash: string, executor: Executor) {
    const [token] = await executor
      .update(authTokens)
      .set({ usedAt: sql`now()` })
      .where(usable(tokenHash))
      .returning();
    return token;
  }
}

function usable(tokenHash: string) {
  return and(
    eq(authTokens.tokenHash, tokenHash),
    eq(authTokens.purpose, 'verify_email'),
    isNull(authTokens.usedAt),
    gt(authTokens.expiresAt, sql`now()`),
  );
}
