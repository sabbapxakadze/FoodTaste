import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/errors.js';
import type { Executor } from '../../infra/database.js';
import { PlacesRepository } from './places.repository.js';

/** What other modules may ask about places, branches and dishes. */
@Injectable()
export class PlaceLookupService {
  constructor(private readonly repository: PlacesRepository) {}

  /** For filtering in a query: what may be shown to anyone. */
  shownIds() {
    return {
      placeIds: this.repository.shownPlaceIds(),
      branchIds: this.repository.shownBranchIds(),
      dishIds: this.repository.shownDishIds(),
    };
  }

  /** The branch someone visited, and the dish if they name one. Both must belong together. */
  async requireVisit(branchId: string, dishSlug: string | undefined, tx: Executor) {
    const unknown = (field: string) =>
      new ApiError('validation_failed', [{ field, code: `unknown_${field === 'dishSlug' ? 'dish' : 'branch'}` }]);

    const branch = await this.repository.findShownBranch(branchId, tx);
    const place = branch && (await this.repository.findShownPlace(branch.placeId, tx));
    if (!branch || !place) throw unknown('branchId');

    let dishId: string | null = null;
    if (dishSlug !== undefined) {
      const dish = await this.repository.findDish(place.id, dishSlug, tx);
      if (!dish) throw unknown('dishSlug');
      dishId = dish.id;
    }
    return { placeId: place.id, cityId: branch.cityId, dishId };
  }

  findPlace(slug: string) {
    return this.repository.findBySlug(slug);
  }

  findDish(placeId: string, slug: string) {
    return this.repository.findDish(placeId, slug);
  }

  dishesOf(placeId: string) {
    return this.repository.dishesOf(placeId);
  }

  branchCity(branchId: string, tx: Executor) {
    return this.repository.branchCity(branchId, tx);
  }

  branchCities(ids: string[]) {
    return this.repository.branchCities(ids);
  }

  placeNames(ids: string[]) {
    return this.repository.placeNames(ids);
  }

  dishNames(ids: string[]) {
    return this.repository.dishNames(ids);
  }

  recordPrice(...args: Parameters<PlacesRepository['recordPrice']>) {
    return this.repository.recordPrice(...args);
  }
}
