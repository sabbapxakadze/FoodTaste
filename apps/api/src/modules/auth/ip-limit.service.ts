import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/errors.js';
import { AuditService } from '../audit/audit.service.js';
import { RateLimitService, type Limit } from '../rate-limit/rate-limit.service.js';

@Injectable()
export class IpLimitService {
  constructor(
    private readonly limits: RateLimitService,
    private readonly audit: AuditService,
  ) {}

  /** Throws once an address has used up a limit, and records it. */
  async require(limit: Limit, ip: string) {
    if (await this.limits.allow(limit, ip)) return;
    await this.audit.record({ action: 'rate_limited', success: false, reason: limit.name, ip });
    throw new ApiError('too_many_requests');
  }
}
