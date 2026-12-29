import { Injectable } from '@nestjs/common';
import type { CreatedLogResponse, CreateLogRequest, UpdateLogRequest } from '@foodtaste/contracts';
import { eq } from 'drizzle-orm';
import { ApiError } from '../../common/errors.js';
import type { Executor } from '../../infra/database.js';
import { logs } from '../../infra/schema.js';
import { AuditService } from '../audit/audit.service.js';
import { GeoService } from '../geo/geo.service.js';
import { MediaService } from '../media/media.service.js';
import { PlaceLookupService } from '../places/place-lookup.service.js';
import { UsersService } from '../users/users.service.js';
import { LogsRepository, type LogRow } from './logs.repository.js';
import { ScoresService, targetOf } from './scores.service.js';
import { priceMoment, requireVisitDate, todayIn } from './visit-date.js';

export const LOGS_PER_DAY = 50;

/** Everything that changes logs. Scores are counted again in the same transaction. */
@Injectable()
export class LogsService {
  constructor(
    private readonly repository: LogsRepository,
    private readonly scores: ScoresService,
    private readonly places: PlaceLookupService,
    private readonly geo: GeoService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
  ) {}

  async create(userId: string, input: CreateLogRequest, ip: string): Promise<CreatedLogResponse> {
    // Read before the transaction: inside one, every query must use that transaction.
    const cities = await this.geo.all();
    const id = await this.repository.transaction(async (tx) => {
      // One person's logs take turns, so the daily count holds.
      await this.repository.lock(`logs:${userId}`, tx);
      await this.requireActive(userId, tx);
      if ((await this.audit.countLastDay(userId, 'log_added', tx)) >= LOGS_PER_DAY) return null;

      const { placeId, cityId, dishId } = await this.places.requireVisit(
        input.branchId,
        input.dishSlug,
        tx,
      );
      const city = cities.find((entry) => entry.id === cityId)!;
      const visitedOn = input.visitedOn ?? todayIn(city.timeZone);
      requireVisitDate(visitedOn, city.timeZone);

      const logId = await this.repository.add(
        {
          userId,
          branchId: input.branchId,
          placeId,
          dishId,
          rating: input.rating,
          worthIt: input.worthIt,
          price: input.price,
          currency: city.currency,
          review: input.review,
          visitedOn,
        },
        tx,
      );
      const log = { branchId: input.branchId, placeId, dishId, visitedOn };
      await this.savePrice({ ...log, price: input.price ?? null }, city.timeZone, tx);
      await this.scores.recalculate([targetOf(log)], tx);
      await this.audit.record(
        { action: 'log_added', success: true, actorId: userId, ip, targetType: 'log', targetId: logId },
        tx,
      );
      return logId;
    });

    if (id === null) {
      const reason = 'log_added';
      await this.audit.record({ action: 'rate_limited', success: false, reason, actorId: userId, ip });
      throw new ApiError('too_many_requests');
    }
    return { id };
  }

  async update(userId: string, logId: string, input: UpdateLogRequest) {
    const cities = await this.geo.all();
    await this.repository.transaction(async (tx) => {
      await this.requireActive(userId, tx);
      const log = await this.requireOwn(userId, logId, tx);
      if (Object.values(input).every((value) => value === undefined)) return;

      const cityId = await this.places.branchCity(log.branchId, tx);
      const { timeZone } = cities.find((city) => city.id === cityId)!;
      if (input.visitedOn !== undefined) requireVisitDate(input.visitedOn, timeZone);
      // Fields that were not sent are undefined, which leaves the column as it is.
      await this.repository.update(logId, input, tx);

      if (input.price !== undefined || input.visitedOn !== undefined) {
        const price = input.price === undefined ? log.price : input.price;
        const visitedOn = input.visitedOn ?? log.visitedOn;
        await this.savePrice({ ...log, price, visitedOn }, timeZone, tx);
      }
      await this.scores.recalculate([targetOf(log)], tx);
    });
  }

  async remove(userId: string, logId: string) {
    const files = await this.repository.transaction(async (tx) => {
      await this.requireActive(userId, tx);
      const log = await this.requireOwn(userId, logId, tx);
      const photos = await this.repository.photosOf([logId], tx);
      await this.repository.remove(logId, tx);
      await this.scores.recalculate([targetOf(log)], tx);
      return photos.map((photo) => photo.storageKey);
    });
    await this.media.remove(files);
  }

  /** Part of deleting an account. Returns the photo files, to remove once it is committed. */
  async removeAllOf(userId: string, tx: Executor) {
    const files = await this.repository.photoKeysOfUser(userId, tx);
    const targets = await this.repository.targetsOf(userId, tx);
    await this.repository.removeAllOf(userId, tx);
    await this.scores.recalculate(targets.map(targetOf), tx);
    return files;
  }

  removeFiles(keys: string[]) {
    return this.media.remove(keys);
  }

  /** For moderators. A reason hides the log, null shows it again. False if there is no such log. */
  async setHidden(logId: string, reason: string | null, tx: Executor) {
    const log = await this.repository.lockLog(logId, tx);
    if (!log) return false;
    const hiddenAt = reason === null ? null : new Date();
    await this.repository.update(logId, { hiddenAt, hiddenReason: reason }, tx);
    await this.scores.recalculate([targetOf(log)], tx);
    return true;
  }

  async exists(logId: string) {
    return (await this.repository.count(eq(logs.id, logId))) > 0;
  }

  /** Someone else's log is answered like one that does not exist. */
  private async requireOwn(userId: string, logId: string, tx: Executor): Promise<LogRow> {
    const log = await this.repository.lockLog(logId, tx);
    if (!log || log.userId !== userId) throw new ApiError('not_found');
    return log;
  }

  /** The access token outlives a suspension or a deletion by up to 15 minutes. */
  private async requireActive(userId: string, tx: Executor) {
    const user = await this.users.lock(userId, 'share', tx);
    if (!user || user.suspendedAt) throw new ApiError('unauthorized');
  }

  /** A price on a dish is also the latest price of that dish at that branch. */
  private async savePrice(
    log: { branchId: string; dishId: string | null; price: string | null; visitedOn: string },
    timeZone: string,
    tx: Executor,
  ) {
    const { branchId, dishId, price, visitedOn } = log;
    if (!dishId || price === null) return;
    const lastPriceAt = priceMoment(visitedOn, timeZone);
    await this.places.recordPrice(
      { branchId, dishId, lastPrice: price, lastPriceAt },
      visitedOn,
      timeZone,
      tx,
    );
  }
}
