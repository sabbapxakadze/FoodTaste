import { Injectable } from '@nestjs/common';
import type { CreateReportRequest } from '@foodtaste/contracts';
import { ApiError } from '../../common/errors.js';
import { AuditService } from '../audit/audit.service.js';
import { PhotosService } from '../logs/photos.service.js';
import { PlaceLookupService } from '../places/place-lookup.service.js';
import { UsersService } from '../users/users.service.js';
import { ModerationRepository } from './moderation.repository.js';

export const REPORTS_PER_DAY = 20;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

@Injectable()
export class ReportsService {
  constructor(
    private readonly repository: ModerationRepository,
    private readonly photos: PhotosService,
    private readonly places: PlaceLookupService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  /** Reporting the same thing again while the first report is open changes nothing. */
  async create(userId: string, input: CreateReportRequest, ip: string) {
    const { targetType, reason, note } = input;
    const targetId = await this.visibleTarget(input);

    const saved = await this.repository.transaction(async (tx) => {
      // One person's reports take turns, so the count and "one open report" hold.
      await this.repository.lock(`reports:${userId}`, tx);
      const user = await this.users.lock(userId, 'share', tx);
      if (!user || user.suspendedAt) throw new ApiError('unauthorized');
      if (await this.repository.hasOpen(userId, targetType, targetId, tx)) return true;
      if ((await this.audit.countLastDay(userId, 'report_created', tx)) >= REPORTS_PER_DAY) {
        return false;
      }
      const reportId = await this.repository.add(
        { reporterId: userId, targetType, targetId, reason, note: note || null },
        tx,
      );
      await this.audit.record(
        { action: 'report_created', success: true, actorId: userId, ip, targetType: 'report', targetId: reportId },
        tx,
      );
      return true;
    });

    if (!saved) {
      const limit = 'report_created';
      await this.audit.record({ action: 'rate_limited', success: false, reason: limit, actorId: userId, ip });
      throw new ApiError('too_many_requests');
    }
  }

  /** The id of what is reported. Only what anyone can see can be reported. */
  private async visibleTarget({ targetType, target }: CreateReportRequest) {
    let id: string | undefined;
    if (targetType === 'place') {
      id = (await this.places.findPlace(target))?.id;
    } else if (targetType === 'user') {
      const user = await this.users.findByUsername(target);
      if (user && !user.suspendedAt) id = user.id;
    } else if (UUID.test(target)) {
      const logId = targetType === 'log' ? target : (await this.photos.find(target))?.logId;
      if (logId && (await this.photos.isPublicLog(logId))) id = target;
    }
    if (!id) throw new ApiError('not_found');
    return id;
  }
}
