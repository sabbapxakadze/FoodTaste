import { Injectable } from '@nestjs/common';
import type { MeResponse } from '@foodtaste/contracts';
import type { Executor } from '../../infra/database.js';
import { ApiError } from '../../common/errors.js';
import { UsersRepository, type NewUser } from './users.repository.js';

/** Names that could pass for the service itself. */
const RESERVED = new Set([
  'admin', 'administrator', 'api', 'foodtaste', 'help', 'moderator', 'official', 'root',
  'security', 'support', 'system',
]);

@Injectable()
export class UsersService {
  constructor(private readonly repository: UsersRepository) {}

  findByEmail(email: string) {
    return this.repository.findByEmail(email);
  }

  findById(id: string) {
    return this.repository.findById(id);
  }

  /** The signed-in person's own data. */
  async me(id: string): Promise<MeResponse> {
    const user = await this.repository.findById(id);
    if (!user || user.suspendedAt) throw new ApiError('unauthorized');
    const { email, username, displayName, locale, isPrivate, role } = user;
    return { id, email, username, displayName, locale, isPrivate, role };
  }

  async create(user: NewUser, executor: Executor) {
    const taken = new ApiError('conflict', [{ field: 'username', code: 'taken' }]);
    if (RESERVED.has(user.username)) throw taken;
    try {
      return await this.repository.add(user, executor);
    } catch (error) {
      const constraint = (error as { cause?: { constraint?: string } }).cause?.constraint;
      if (constraint === 'users_username_unique') throw taken;
      throw error;
    }
  }
}
