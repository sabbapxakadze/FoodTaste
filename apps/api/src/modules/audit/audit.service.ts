import { Injectable } from '@nestjs/common';
import type { Executor } from '../../infra/database.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { AuditRepository } from './audit.repository.js';

export type AuditAction =
  | 'registration_requested'
  | 'registration_completed'
  | 'registration_failed'
  | 'breach_check_unavailable'
  | 'rate_limited'
  | 'signed_in'
  | 'sign_in_failed'
  | 'signed_out'
  | 'refresh_reuse_detected'
  | 'password_reset_requested'
  | 'password_reset'
  | 'password_reset_failed'
  | 'password_changed'
  | 'password_change_failed'
  | 'account_deleted'
  | 'account_delete_failed'
  | 'provider_linked'
  | 'privacy_changed'
  | 'place_added'
  | 'branch_added'
  | 'dish_added'
  | 'log_added'
  | 'report_created'
  | 'report_dismissed'
  | 'log_hidden'
  | 'log_unhidden'
  | 'photo_hidden'
  | 'access_refused';

export interface AuditEvent {
  action: AuditAction;
  success: boolean;
  reason?: string;
  actorId?: string;
  ip?: string;
  targetType?: string;
  targetId?: string;
}

const IP_KEPT_DAYS = 90;
const ONCE_A_DAY = { name: 'remove-old-ips', max: 1, windowSeconds: 24 * 60 * 60 };

@Injectable()
export class AuditService {
  constructor(
    private readonly repository: AuditRepository,
    private readonly limits: RateLimitService,
  ) {}

  /** Pass the transaction when the event belongs to a change, so both are saved or neither. */
  async record(event: AuditEvent, executor?: Executor) {
    await this.repository.add(event, executor);
  }

  /** How often this person did this in the last 24 hours. */
  countLastDay(actorId: string, action: AuditAction, executor: Executor) {
    return this.repository.countLastDay(actorId, action, executor);
  }

  /** There is no scheduler, so this is called from ordinary requests and runs once a day. */
  async removeOldIps() {
    if (await this.limits.allow(ONCE_A_DAY, 'all')) {
      await this.repository.removeIpsOlderThan(IP_KEPT_DAYS);
    }
  }
}
