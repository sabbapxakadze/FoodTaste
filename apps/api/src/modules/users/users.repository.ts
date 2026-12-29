import { Inject, Injectable } from '@nestjs/common';
import { eq } from 'drizzle-orm';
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

  async add(user: NewUser, executor: Executor = this.db) {
    const [created] = await executor.insert(users).values(user).returning({ id: users.id });
    return created!;
  }
}
