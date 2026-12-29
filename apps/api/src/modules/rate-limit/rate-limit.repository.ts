import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, lte, or, sql } from 'drizzle-orm';
import { DATABASE, type Database } from '../../infra/database.js';
import { rateLimits } from '../../infra/schema.js';

@Injectable()
export class RateLimitRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  /**
   * For guessing: free tries first, then a wait that doubles. Returns false while waiting.
   * The attempt is counted before it is checked, so parallel guesses cannot slip through.
   */
  async attempt(key: string, free: number, maxWaitSeconds: number): Promise<boolean> {
    await this.db
      .insert(rateLimits)
      .values({ key, hits: 0, windowStartedAt: sql`now()` })
      .onConflictDoNothing();
    const forgotten = sql`${rateLimits.windowStartedAt} <= now() - interval '1 day'`;
    const next = sql`case when ${forgotten} then 1 else ${rateLimits.hits} + 1 end`;
    const rows = await this.db
      .update(rateLimits)
      .set({
        hits: next,
        windowStartedAt: sql`now()`,
        blockedUntil: sql`case when ${next} >= ${free}::int
          then now() + make_interval(secs => least(power(2, ${next} - ${free}::int), ${maxWaitSeconds}::int))
          end`,
      })
      .where(
        and(
          eq(rateLimits.key, key),
          or(isNull(rateLimits.blockedUntil), lte(rateLimits.blockedUntil, sql`now()`)),
        ),
      )
      .returning({ key: rateLimits.key });
    return rows.length === 1;
  }

  async remove(key: string) {
    await this.db.delete(rateLimits).where(eq(rateLimits.key, key));
  }

  /** Counts one attempt and returns the count in the current window. One statement, so no races. */
  async hit(key: string, windowSeconds: number): Promise<number> {
    const expired = sql`${rateLimits.windowStartedAt} <= now() - make_interval(secs => ${windowSeconds})`;
    const [row] = await this.db
      .insert(rateLimits)
      .values({ key, hits: 1, windowStartedAt: sql`now()` })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          hits: sql`case when ${expired} then 1 else ${rateLimits.hits} + 1 end`,
          windowStartedAt: sql`case when ${expired} then now() else ${rateLimits.windowStartedAt} end`,
        },
      })
      .returning({ hits: rateLimits.hits });
    return row!.hits;
  }
}
