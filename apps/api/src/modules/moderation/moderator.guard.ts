import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ApiError } from '../../common/errors.js';
import { AuditService } from '../audit/audit.service.js';
import { UsersService } from '../users/users.service.js';

/**
 * Runs after the sign-in guard and before input is checked. The role is read from the database
 * every time: a token does not carry it.
 */
@Injectable()
export class ModeratorGuard implements CanActivate {
  constructor(
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const user = await this.users.findById(request.signedIn!.userId);
    if (user && !user.suspendedAt && user.role !== 'user') return true;
    await this.audit.record({
      action: 'access_refused',
      success: false,
      reason: 'not_a_moderator',
      actorId: user?.id,
      ip: request.ip,
    });
    throw new ApiError('forbidden');
  }
}
