import { Injectable } from '@nestjs/common';
import { ApiError } from '../../common/errors.js';
import type { Executor } from '../../infra/database.js';
import { PlacesRepository } from './places.repository.js';
import { namesOf } from './presenters.js';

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

  /** For filtering in a query: the dishes a list may name, everywhere or in one city. */
  listedDishIds(cityId?: string) {
    return this.repository.listedDishIds(cityId);
  }

  /** For filtering in a query: the shown branches of one city. */
  branchIdsIn(cityId: string) {
    return this.repository.shownBranchIds(cityId);
  }

  /**
   * Names for a list of dishes, each with a city where its place has a shown branch (in the asked
   * city, if one is), so that it has a web address. In no particular order.
   */
  async dishAddresses(dishIds: string[], cityId?: string) {
    const rows = await this.repository.dishesWithPlaces(dishIds);
    const branches = await this.repository.branchesOf(
      rows.map((row) => row.place.id),
      cityId === undefined ? undefined : [cityId],
    );
    return rows.flatMap(({ dish, place }) => {
      // Open branches come first.
      const branch = branches.find((entry) => entry.placeId === place.id);
      if (!branch) return [];
      return [{ dishId: dish.id, dish: namesOf(dish), place: namesOf(place), cityId: branch.cityId }];
    });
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
