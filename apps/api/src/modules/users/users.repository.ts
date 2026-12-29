import { Inject, Injectable } from '@nestjs/common';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { DATABASE, type Database, type Executor } from '../../infra/database.js';
import { users } from '../../infra/schema.js';

export type NewUser = typeof users.$inferInsert;

@Injectable()
export class UsersRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async findByEmail(email: string) {
    const [user] = await this.db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async findById(id: string) {
    const [user] = await this.db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async findByUsername(username: string) {
    const [user] = await this.db.select().from(users).where(eq(users.username, username));
    return user;
  }

  namesByIds(ids: string[]) {
    return this.db
      .select({ id: users.id, username: users.username, displayName: users.displayName })
      .from(users)
      .where(inArray(users.id, ids));
  }

  /** Not run here: a list of ids for another query to filter by. */
  publicAuthorIds() {
    return this.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.isPrivate, false), isNull(users.suspendedAt)));
  }

  transaction<T>(work: (tx: Executor) => Promise<T>) {
    return this.db.transaction(work);
  }

  /**
   * Reads the row and holds it until the transaction ends. Whatever changes the password or
   * removes the person waits for sign-ins in progress, and the other way round.
   */
  async lock(id: string, strength: 'share' | 'no key update' | 'update', executor: Executor) {
    const [user] = await executor.select().from(users).where(eq(users.id, id)).for(strength);
    return user;
  }

  async update(id: string, values: Partial<NewUser>, executor: Executor) {
    await executor.update(users).set(values).where(eq(users.id, id));
  }

  /** False if the password is no longer the one the caller checked. */
  async replacePassword(id: string, passwordHash: string, current: string, executor: Executor) {
    const rows = await executor
      .update(users)
      .set({ passwordHash })
      .where(and(eq(users.id, id), eq(users.passwordHash, current)))
      .returning({ id: users.id });
    return rows.length === 1;
  }

  async remove(id: string, executor: Executor) {
    await executor.delete(users).where(eq(users.id, id));
  }

  async add(user: NewUser, executor: Executor = this.db) {
    const [created] = await executor.insert(users).values(user).returning({ id: users.id });
    return created!;
  }
}
