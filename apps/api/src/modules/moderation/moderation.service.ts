import { Injectable } from '@nestjs/common';
import type { ModerationReport, ModerationReportList } from '@foodtaste/contracts';
import { ApiError } from '../../common/errors.js';
import type { Executor } from '../../infra/database.js';
import { AuditService, type AuditAction } from '../audit/audit.service.js';
import { LogsService } from '../logs/logs.service.js';
import { PhotosService } from '../logs/photos.service.js';
import { PlaceLookupService } from '../places/place-lookup.service.js';
import { UsersService } from '../users/users.service.js';
import { ModerationRepository, type ReportRow } from './moderation.repository.js';

const PAGE_SIZE = 30;

interface Actor {
  userId: string;
  ip: string;
}

/** What a moderator does. The caller has already checked the role. */
@Injectable()
export class ModerationService {
  constructor(
    private readonly repository: ModerationRepository,
    private readonly logs: LogsService,
    private readonly photos: PhotosService,
    private readonly places: PlaceLookupService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  async list(cursor: string | undefined): Promise<ModerationReportList> {
    if (cursor !== undefined && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(cursor)) {
      throw new ApiError('validation_failed', [{ field: 'cursor', code: 'invalid_format' }]);
    }
    const found = await this.repository.page(cursor, PAGE_SIZE + 1);
    const rows = found.slice(0, PAGE_SIZE);
    return {
      data: await this.views(rows),
      nextCursor: found.length > PAGE_SIZE ? rows.at(-1)!.id : null,
    };
  }

  async dismiss(actor: Actor, reportId: string) {
    await this.repository.transaction(async (tx) => {
      const report = await this.repository.lockReport(reportId, tx);
      if (!report) throw new ApiError('not_found');
      if (report.status !== 'open') {
        throw new ApiError('conflict', [{ field: 'status', code: 'already_resolved' }]);
      }
      await this.repository.dismiss(reportId, actor.userId, tx);
      await this.record('report_dismissed', actor, 'report', reportId, undefined, tx);
    });
  }

  async hideLog(actor: Actor, logId: string, reason: string) {
    const photoIds = await this.photos.idsOfLog(logId);
    await this.repository.transaction(async (tx) => {
      if (!(await this.logs.setHidden(logId, reason, tx))) throw new ApiError('not_found');
      await this.repository.markActioned(logId, photoIds, actor.userId, tx);
      await this.record('log_hidden', actor, 'log', logId, reason, tx);
    });
  }

  async unhideLog(actor: Actor, logId: string) {
    await this.repository.transaction(async (tx) => {
      if (!(await this.logs.setHidden(logId, null, tx))) throw new ApiError('not_found');
      await this.record('log_unhidden', actor, 'log', logId, undefined, tx);
    });
  }

  /** A hidden photo is deleted, file and all. That cannot be undone. */
  async hidePhoto(actor: Actor, photoId: string) {
    const key = await this.repository.transaction(async (tx) => {
      const removed = await this.photos.removeForModeration(photoId, tx);
      if (!removed) throw new ApiError('not_found');
      await this.repository.markActioned(undefined, [photoId], actor.userId, tx);
      await this.record('photo_hidden', actor, 'photo', photoId, undefined, tx);
      return removed;
    });
    await this.photos.removeFile(key);
  }

  private record(
    action: AuditAction,
    actor: Actor,
    targetType: string,
    targetId: string,
    reason: string | undefined,
    tx: Executor,
  ) {
    return this.audit.record(
      { action, success: true, actorId: actor.userId, ip: actor.ip, targetType, targetId, reason },
      tx,
    );
  }

  private async views(rows: ReportRow[]): Promise<ModerationReport[]> {
    const idsOf = (type: ReportRow['targetType']) =>
      rows.filter((row) => row.targetType === type).map((row) => row.targetId);
    const placeSlugs = new Map(
      (await this.places.placeNames(idsOf('place'))).map((place) => [place.id, place.slug]),
    );
    const usernames = new Map(
      (await this.users.namesByIds(idsOf('user'))).map((user) => [user.id, user.username]),
    );

    return Promise.all(
      rows.map(async ({ id, targetType, targetId, reason, note, status, createdAt }) => {
        let target: string | null;
        if (targetType === 'place') target = placeSlugs.get(targetId) ?? null;
        else if (targetType === 'user') target = usernames.get(targetId) ?? null;
        else if (targetType === 'photo') target = (await this.photos.find(targetId))?.id ?? null;
        else target = (await this.logs.exists(targetId)) ? targetId : null;
        return { id, targetType, target, reason, note, status, createdAt: createdAt.toISOString() };
      }),
    );
  }
}
