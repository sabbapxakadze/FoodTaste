import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, lt, sql } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { authIdentities, authTokens } from '../../infra/schema.js';

type Purpose = typeof authTokens.$inferSelect['purpose'];
type Provider = typeof authIdentities.$inferSelect['provider'];
type NewToken = typeof authTokens.$inferInsert & { email: string };

@Injectable()
export class AuthRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  transaction<T>(work: (tx: Executor) => Promise<T>) {
    return this.db.transaction(work);
  }

  /** Only the newest link of a kind for an address works. Expired links of anyone are removed too. */
  async replaceToken(values: NewToken) {
    await this.db.transaction(async (tx) => {
      await tx.delete(authTokens).where(lt(authTokens.expiresAt, sql`now()`));
      await tx
        .delete(authTokens)
        .where(and(eq(authTokens.email, values.email), eq(authTokens.purpose, values.purpose)));
      await tx.insert(authTokens).values(values);
    });
  }

  async findToken(tokenHash: string, purpose: Purpose) {
    const [token] = await this.db.select().from(authTokens).where(usable(tokenHash, purpose));
    return token;
  }

  /** Marks the link used. Returns nothing if someone else used it first. */
  async useToken(tokenHash: string, purpose: Purpose, executor: Executor) {
    const [token] = await executor
      .update(authTokens)
      .set({ usedAt: sql`now()` })
      .where(usable(tokenHash, purpose))
      .returning();
    return token;
  }

  async removeTokens(email: string, executor: Executor, purpose?: Purpose) {
    await executor
      .delete(authTokens)
      .where(and(eq(authTokens.email, email), purpose && eq(authTokens.purpose, purpose)));
  }

  async findIdentity(provider: Provider, providerUserId: string) {
    const [identity] = await this.db
      .select()
      .from(authIdentities)
      .where(
        and(eq(authIdentities.provider, provider), eq(authIdentities.providerUserId, providerUserId)),
      );
    return identity;
  }

  /** False if this provider account is linked already. */
  async addIdentity(identity: typeof authIdentities.$inferInsert, executor: Executor) {
    const rows = await executor
      .insert(authIdentities)
      .values(identity)
      .onConflictDoNothing()
      .returning({ id: authIdentities.id });
    return rows.length === 1;
  }
}

function usable(tokenHash: string, purpose: Purpose) {
  return and(
    eq(authTokens.tokenHash, tokenHash),
    eq(authTokens.purpose, purpose),
    isNull(authTokens.usedAt),
    gt(authTokens.expiresAt, sql`now()`),
  );
}
