import { Injectable } from '@nestjs/common';
import type { MeResponse, UpdateMeRequest } from '@foodtaste/contracts';
import type { Executor } from '../../infra/database.js';
import { ApiError } from '../../common/errors.js';
import { AuditService } from '../audit/audit.service.js';
import { UsersRepository, type NewUser } from './users.repository.js';

/** Names that could pass for the service itself. */
const RESERVED = new Set([
  'admin', 'administrator', 'api', 'foodtaste', 'help', 'moderator', 'official', 'root',
  'security', 'support', 'system',
]);

@Injectable()
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly audit: AuditService,
  ) {}

  findByEmail(email: string) {
    return this.repository.findByEmail(email);
  }

  findById(id: string) {
    return this.repository.findById(id);
  }

  findByUsername(username: string) {
    return this.repository.findByUsername(username);
  }

  namesByIds(ids: string[]) {
    return this.repository.namesByIds(ids);
  }

  /** For filtering in a query: people whose logs anyone may read. */
  publicAuthorIds() {
    return this.repository.publicAuthorIds();
  }

  /** The signed-in person's own data. */
  async me(id: string): Promise<MeResponse> {
    const user = await this.repository.findById(id);
    if (!user || user.suspendedAt) throw new ApiError('unauthorized');
    const { email, username, displayName, locale, isPrivate, role, bio, passwordHash } = user;
    const hasPassword = passwordHash !== null;
    return { id, email, username, displayName, locale, isPrivate, role, bio, hasPassword };
  }

  /** Changes only the fields that were sent. */
  async updateMe(id: string, changes: UpdateMeRequest, ip: string): Promise<MeResponse> {
    await this.repository.transaction(async (tx) => {
      const user = await this.repository.lock(id, 'no key update', tx);
      if (!user || user.suspendedAt) throw new ApiError('unauthorized');
      if (Object.values(changes).every((value) => value === undefined)) return;

      await this.repository.update(id, changes, tx);
      if (changes.isPrivate !== undefined && changes.isPrivate !== user.isPrivate) {
        const reason = changes.isPrivate ? 'made_private' : 'made_public';
        await this.audit.record({ action: 'privacy_changed', success: true, reason, actorId: id, ip }, tx);
      }
    });
    return this.me(id);
  }

  lock(id: string, strength: 'share' | 'update', executor: Executor) {
    return this.repository.lock(id, strength, executor);
  }

  setPassword(id: string, passwordHash: string, executor: Executor) {
    return this.repository.update(id, { passwordHash }, executor);
  }

  replacePassword(id: string, passwordHash: string, current: string, executor: Executor) {
    return this.repository.replacePassword(id, passwordHash, current, executor);
  }

  remove(id: string, executor: Executor) {
    return this.repository.remove(id, executor);
  }

  async create(user: NewUser, executor: Executor) {
    const taken = new ApiError('conflict', [{ field: 'username', code: 'taken' }]);
    if (RESERVED.has(user.username)) throw taken;
    try {
      return await this.repository.add(user, executor);
    } catch (error) {
      const constraint = (error as { cause?: { constraint?: string } }).cause?.constraint;
      if (constraint === 'users_username_unique') throw taken;
      // The address got an account after the caller's link was made.
      if (constraint === 'users_email_unique') {
        throw new ApiError('conflict', [{ field: 'email', code: 'taken' }]);
      }
      throw error;
    }
  }
}
