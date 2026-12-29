import { Injectable } from '@nestjs/common';
import type {
  CreateBranchRequest,
  CreateDishRequest,
  CreatePlaceRequest,
  CreatedResponse,
} from '@foodtaste/contracts';
import { ApiError } from '../../common/errors.js';
import { searchTerms, tidy } from '../../common/search-terms.js';
import { freeSlug } from '../../common/slug.js';
import { slugify } from '../../common/transliterate.js';
import type { Executor } from '../../infra/database.js';
import { AuditService, type AuditAction } from '../audit/audit.service.js';
import { GeoService } from '../geo/geo.service.js';
import { UsersService } from '../users/users.service.js';
import { PlacesRepository } from './places.repository.js';

/** New entries one person may add in 24 hours. */
export const DAILY_LIMITS = { place_added: 10, branch_added: 20, dish_added: 50 };
type Addition = keyof typeof DAILY_LIMITS & AuditAction;

const MAX_KM_FROM_CITY = 50;

const written = (value: string | undefined) => value?.replace(/\s+/g, ' ').trim() || null;

function kilometres(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const invalid = (field: string, code: string) =>
  new ApiError('validation_failed', [{ field, code }]);
const conflict = (code: 'already_exists' | 'similar_exists') =>
  new ApiError('conflict', [{ field: 'name', code }]);

/** Adding places, branches and dishes: duplicates, daily limits and the record of who did what. */
/** Closer than this to another branch of the same business is taken to be that branch. */
const SAME_BRANCH_METERS = 25;

/** Good enough for short distances. */
function metersBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const east = (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180);
  return Math.hypot(a.lat - b.lat, east) * 111_320;
}

@Injectable()
export class AdditionsService {
  constructor(
    private readonly repository: PlacesRepository,
    private readonly geo: GeoService,
    private readonly users: UsersService,
    private readonly audit: AuditService,
  ) {}

  async addPlace(userId: string, input: CreatePlaceRequest, ip: string): Promise<CreatedResponse> {
    const location = await this.location(input);
    const nameKa = written(input.nameKa);
    const nameEn = written(input.nameEn);
    const names = [nameKa, nameEn].filter((name) => name !== null);

    return this.add(userId, 'place_added', ip, async (tx) => {
      // Slugs are unique across all places, so place additions take turns.
      await this.repository.lock('add-place', tx);
      if (await this.repository.hasPlaceNamed(names.map(tidy), location.cityId, tx)) {
        throw conflict('already_exists');
      }
      if (!input.confirmedNotDuplicate) {
        const terms = names.flatMap(searchTerms);
        const similar = await this.repository.similarPlaces(terms, location.cityId, 1, tx);
        if (similar.length > 0) throw conflict('similar_exists');
      }

      const slug = await freeSlug(slugify(nameEn ?? nameKa!) || 'place', (candidate) =>
        this.repository.placeSlugTaken(candidate, tx),
      );
      const placeId = await this.repository.addPlace(
        { slug, nameKa, nameEn, category: input.category, createdBy: userId },
        tx,
      );
      await this.repository.addBranch({ ...location, placeId, createdBy: userId }, tx);
      return { slug, target: { targetType: 'place', targetId: placeId } };
    });
  }

  async addBranch(
    userId: string,
    placeSlug: string,
    input: CreateBranchRequest,
    ip: string,
  ): Promise<CreatedResponse> {
    const location = await this.location(input);
    return this.add(userId, 'branch_added', ip, async (tx) => {
      const place = await this.repository.findBySlug(placeSlug, tx);
      if (!place) throw new ApiError('not_found');
      // One at a time per place, so a double click cannot add the same branch twice.
      await this.repository.lock(`add-branch:${place.id}`, tx);
      const known = await this.repository.branchesOf([place.id], undefined, tx);
      if (known.some((branch) => metersBetween(branch, location) < SAME_BRANCH_METERS)) {
        throw new ApiError('conflict', [{ field: 'lat', code: 'branch_exists' }]);
      }
      const targetId = await this.repository.addBranch(
        { ...location, placeId: place.id, createdBy: userId },
        tx,
      );
      return { slug: place.slug, target: { targetType: 'branch', targetId } };
    });
  }

  async addDish(
    userId: string,
    placeSlug: string,
    input: CreateDishRequest,
    ip: string,
  ): Promise<CreatedResponse> {
    if (input.price !== undefined && input.branchId === undefined) {
      throw invalid('branchId', 'required_with_price');
    }
    const nameKa = written(input.nameKa);
    const nameEn = written(input.nameEn);
    const names = [nameKa, nameEn].filter((name) => name !== null);

    return this.add(userId, 'dish_added', ip, async (tx) => {
      const place = await this.repository.findBySlug(placeSlug, tx);
      if (!place) throw new ApiError('not_found');
      await this.repository.lock(`add-dish:${place.id}`, tx);

      if (input.branchId !== undefined) {
        const own = await this.repository.branchesOf([place.id], undefined, tx);
        if (!own.some((branch) => branch.id === input.branchId)) {
          throw invalid('branchId', 'unknown_branch');
        }
      }
      if (await this.repository.hasDishNamed(names.map(tidy), place.id, tx)) {
        throw conflict('already_exists');
      }
      if (!input.confirmedNotDuplicate) {
        const terms = names.flatMap(searchTerms);
        const similar = await this.repository.similarDishes(terms, place.id, 1, tx);
        if (similar.length > 0) throw conflict('similar_exists');
      }

      const slug = await freeSlug(slugify(nameEn ?? nameKa!) || 'dish', (candidate) =>
        this.repository.dishSlugTaken(place.id, candidate, tx),
      );
      const dishId = await this.repository.addDish(
        { placeId: place.id, slug, nameKa, nameEn, category: input.category, createdBy: userId },
        tx,
      );
      if (input.branchId !== undefined) {
        await this.repository.addBranchDish(input.branchId, dishId, input.price, tx);
      }
      return { slug, target: { targetType: 'dish', targetId: dishId } };
    });
  }

  private async location(input: CreateBranchRequest) {
    const city = await this.geo.find(input.country, input.city);
    if (!city) throw invalid('city', 'unknown_city');
    if (kilometres(city, input) > MAX_KM_FROM_CITY) throw invalid('lat', 'too_far_from_city');
    return {
      cityId: city.id,
      lat: input.lat,
      lng: input.lng,
      addressKa: written(input.addressKa),
      addressEn: written(input.addressEn),
    };
  }

  /**
   * One transaction: the person is still allowed, is under today's limit, and the new rows are
   * saved together with their record. One person's additions take turns, so the count holds.
   */
  private async add(
    userId: string,
    action: Addition,
    ip: string,
    work: (tx: Executor) => Promise<{
      slug: string;
      target: { targetType: string; targetId: string };
    }>,
  ): Promise<CreatedResponse> {
    const result = await this.repository.transaction(async (tx) => {
      await this.repository.lock(`adds:${userId}`, tx);
      // The access token outlives a suspension or a deletion by up to 15 minutes.
      const user = await this.users.lock(userId, 'share', tx);
      if (!user || user.suspendedAt) throw new ApiError('unauthorized');
      if ((await this.audit.countLastDay(userId, action, tx)) >= DAILY_LIMITS[action]) return null;

      const { slug, target } = await work(tx);
      await this.audit.record({ action, success: true, actorId: userId, ip, ...target }, tx);
      return { slug };
    });

    if (result === null) {
      const reason = action;
      await this.audit.record({ action: 'rate_limited', success: false, reason, actorId: userId, ip });
      throw new ApiError('too_many_requests');
    }
    return result;
  }
}
