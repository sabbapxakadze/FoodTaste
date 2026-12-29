import { Injectable } from '@nestjs/common';
import { PHOTO_TYPES, PHOTOS_PER_LOG, type LogPhoto } from '@foodtaste/contracts';
import { and, eq } from 'drizzle-orm';
import { ApiError } from '../../common/errors.js';
import { logs } from '../../infra/schema.js';
import { AuditService } from '../audit/audit.service.js';
import { MediaService } from '../media/media.service.js';
import { RateLimitService } from '../rate-limit/rate-limit.service.js';
import { UsersService } from '../users/users.service.js';
import { LogsRepository, publicOnly } from './logs.repository.js';
import { VisibilityService } from './visibility.service.js';

/** Counts attempts, also refused ones: opening a picture is work for the server. */
const UPLOADS = { name: 'photo-upload', max: 100, windowSeconds: 24 * 60 * 60 };
/** Short, because a public photo can be hidden or deleted. */
const PUBLIC_CACHE = 'public, max-age=300';
const NO_CACHE = 'private, no-store';

const full = () => new ApiError('conflict', [{ field: 'photo', code: 'too_many' }]);

@Injectable()
export class PhotosService {
  constructor(
    private readonly repository: LogsRepository,
    private readonly visibility: VisibilityService,
    private readonly media: MediaService,
    private readonly users: UsersService,
    private readonly limits: RateLimitService,
    private readonly audit: AuditService,
  ) {}

  /** `readBody` is called only after the sender has been checked. */
  async add(
    userId: string,
    logId: string,
    contentType: string | undefined,
    readBody: () => Promise<Buffer>,
    ip: string,
  ): Promise<LogPhoto> {
    if (!(PHOTO_TYPES as readonly string[]).includes(contentType ?? '')) {
      throw new ApiError('validation_failed', [{ field: 'photo', code: 'unsupported_type' }]);
    }
    const log = await this.repository.findOne(and(eq(logs.id, logId), eq(logs.userId, userId)));
    if (!log) throw new ApiError('not_found');
    if ((await this.repository.photosOf([logId])).length >= PHOTOS_PER_LOG) throw full();
    if (!(await this.limits.allow(UPLOADS, userId))) {
      const reason = UPLOADS.name;
      await this.audit.record({ action: 'rate_limited', success: false, reason, actorId: userId, ip });
      throw new ApiError('too_many_requests');
    }

    const { data, width, height } = await this.media.process(await readBody());
    const storageKey = await this.media.save(data);
    try {
      const photo = await this.repository.transaction(async (tx) => {
        const user = await this.users.lock(userId, 'share', tx);
        if (!user || user.suspendedAt) throw new ApiError('unauthorized');
        // Uploads to one log take turns here, so two cannot take the fourth place.
        const own = await this.repository.lockLog(logId, tx);
        if (!own || own.userId !== userId) throw new ApiError('not_found');
        const taken = (await this.repository.photosOf([logId], tx)).map((row) => row.position);
        if (taken.length >= PHOTOS_PER_LOG) throw full();
        let position = 0;
        while (taken.includes(position)) position++;
        return this.repository.addPhoto({ logId, storageKey, width, height, position }, tx);
      });
      return { id: photo.id, width, height, url: this.media.url(photo.id, true) };
    } catch (error) {
      await this.media.remove([storageKey]);
      throw error;
    }
  }

  async remove(userId: string, logId: string, photoId: string) {
    const key = await this.repository.transaction(async (tx) => {
      const user = await this.users.lock(userId, 'share', tx);
      if (!user || user.suspendedAt) throw new ApiError('unauthorized');
      const log = await this.repository.lockLog(logId, tx);
      const photo = await this.repository.findPhoto(photoId, tx);
      if (log?.userId !== userId || photo?.logId !== logId) throw new ApiError('not_found');
      await this.repository.removePhoto(photoId, tx);
      return photo.storageKey;
    });
    await this.media.remove([key]);
  }

  /**
   * The file itself. An image tag cannot send a sign-in, so a photo that is not public needs a
   * signature, which only its author is given.
   */
  async view(photoId: string, exp: unknown, sig: unknown) {
    const photo = await this.repository.findPhoto(photoId);
    if (!photo) throw new ApiError('not_found');
    const signed = this.media.isSignatureValid(photoId, exp, sig);
    if (!signed && !(await this.isPublicLog(photo.logId))) throw new ApiError('not_found');
    const bytes = await this.media.read(photo.storageKey);
    if (!bytes) throw new ApiError('not_found');
    // A signed address is never cached where others could get it.
    return { bytes, cacheControl: signed ? NO_CACHE : PUBLIC_CACHE };
  }

  async isPublicLog(logId: string) {
    const where = and(eq(logs.id, logId), publicOnly(this.visibility.current()));
    return (await this.repository.count(where)) > 0;
  }

  find(photoId: string) {
    return this.repository.findPhoto(photoId);
  }

  async idsOfLog(logId: string) {
    return (await this.repository.photosOf([logId])).map((photo) => photo.id);
  }

  /** For moderators: the photo is removed for good. Returns the file to delete after commit. */
  async removeForModeration(photoId: string, tx: Parameters<LogsRepository['removePhoto']>[1]) {
    const photo = await this.repository.findPhoto(photoId, tx);
    if (!photo) return undefined;
    await this.repository.removePhoto(photoId, tx);
    return photo.storageKey;
  }

  removeFile(key: string) {
    return this.media.remove([key]);
  }
}
