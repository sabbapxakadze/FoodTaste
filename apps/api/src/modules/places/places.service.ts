import { Injectable } from '@nestjs/common';
import type {
  DishDetail,
  NearbyResponse,
  PlaceDetail,
  PlaceList,
  SearchResponse,
  SimilarResponse,
} from '@foodtaste/contracts';
import type {
  nearbyQuerySchema,
  placeListQuerySchema,
  searchQuerySchema,
  similarPlacesQuerySchema,
} from '@foodtaste/contracts';
import type { z } from 'zod';
import { ApiError } from '../../common/errors.js';
import { searchTerms } from '../../common/search-terms.js';
import { GeoService, type CityRecord } from '../geo/geo.service.js';
import { PlacesRepository, type BranchRow, type PlaceRow } from './places.repository.js';
import { branchView, dishSummary, namesOf, placeSummary, statusOf } from './presenters.js';

const PAGE_SIZE = 30;
const NEARBY_METRES = 5000;
const SIMILAR_SHOWN = 5;

const encodeCursor = (slug: string) => Buffer.from(slug).toString('base64url');

function decodeCursor(cursor: string) {
  const slug = Buffer.from(cursor, 'base64url').toString();
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) {
    throw new ApiError('validation_failed', [{ field: 'cursor', code: 'invalid_format' }]);
  }
  return slug;
}

/** Everything anyone may read. */
@Injectable()
export class PlacesService {
  constructor(
    private readonly repository: PlacesRepository,
    private readonly geo: GeoService,
  ) {}

  async list(query: z.output<typeof placeListQuerySchema>): Promise<PlaceList> {
    const after = query.cursor === undefined ? undefined : decodeCursor(query.cursor);
    const city = await this.requireCity(query.country, query.city);
    const found = await this.repository.page(city.id, query.category, after, PAGE_SIZE + 1);
    const page = found.slice(0, PAGE_SIZE);
    const branches = await this.branchesByPlace(page, [city.id]);
    return {
      data: page.map((place) => placeSummary(place, branches.get(place.id) ?? [])),
      nextCursor: found.length > PAGE_SIZE ? encodeCursor(page.at(-1)!.slug) : null,
    };
  }

  async nearby({ lat, lng }: z.output<typeof nearbyQuerySchema>): Promise<NearbyResponse> {
    const [rows, cities] = await Promise.all([
      this.repository.nearby(lat, lng, NEARBY_METRES, PAGE_SIZE),
      this.citiesById(),
    ]);
    return {
      data: rows.map(({ place, branch, distance }) => {
        const city = cities.get(branch.cityId)!;
        return {
          ...placeSummary(place, [branch]),
          countryCode: city.countryCode,
          citySlug: city.slug,
          branchId: branch.id,
          distanceMeters: Math.round(distance),
        };
      }),
    };
  }

  async similar(query: z.output<typeof similarPlacesQuerySchema>): Promise<SimilarResponse> {
    const city = await this.requireCity(query.country, query.city);
    const terms = searchTerms(query.name);
    if (terms.length === 0) return { data: [] };
    const found = await this.repository.similarPlaces(terms, city.id, SIMILAR_SHOWN);
    return { data: found.map(namesOf) };
  }

  async similarDishes(slug: string, name: string): Promise<SimilarResponse> {
    const place = await this.requirePlace(slug);
    const terms = searchTerms(name);
    if (terms.length === 0) return { data: [] };
    const found = await this.repository.similarDishes(terms, place.id, SIMILAR_SHOWN);
    return { data: found.map(namesOf) };
  }

  async detail(slug: string): Promise<PlaceDetail> {
    const place = await this.requirePlace(slug);
    const [branches, dishes, cities] = await Promise.all([
      this.repository.branchesOf([place.id]),
      this.repository.dishesOf(place.id),
      this.citiesById(),
    ]);
    const prices = await this.repository.prices(dishes.map((dish) => dish.id));
    return {
      ...namesOf(place),
      category: place.category,
      status: statusOf(place),
      branches: branches.map((branch) => branchView(branch, place, cities.get(branch.cityId)!)),
      dishes: dishes.map((dish) =>
        dishSummary(
          dish,
          place,
          prices.find((price) => price.dishId === dish.id),
        ),
      ),
    };
  }

  async dish(slug: string, dishSlug: string): Promise<DishDetail> {
    const place = await this.requirePlace(slug);
    const dish = await this.repository.findDish(place.id, dishSlug);
    if (!dish) throw new ApiError('not_found');
    const [branches, prices, cities] = await Promise.all([
      this.repository.branchesOf([place.id]),
      this.repository.prices([dish.id]),
      this.citiesById(),
    ]);
    return {
      dish: dishSummary(dish, place, prices[0]),
      place: namesOf(place),
      branches: branches.map((branch) => {
        const price = prices.find((row) => row.branchId === branch.id);
        return {
          ...branchView(branch, place, cities.get(branch.cityId)!),
          lastPrice: price?.lastPrice ?? null,
          lastPriceAt: price?.lastPriceAt?.toISOString() ?? null,
        };
      }),
    };
  }

  async search(query: z.output<typeof searchQuerySchema>): Promise<SearchResponse> {
    const all = await this.geo.all();
    const cityIds = all
      .filter((city) => !query.country || city.countryCode === query.country)
      .filter((city) => !query.city || city.slug === query.city)
      .map((city) => city.id);
    const terms = searchTerms(query.q);
    if (cityIds.length === 0 || terms.length === 0) return { places: [], dishes: [] };

    const found = await this.repository.search(terms, cityIds, query.category, PAGE_SIZE);
    const owners = [...found.places, ...found.dishes.map((row) => row.place)];
    const branches = await this.branchesByPlace(owners, cityIds);
    const cities = new Map(all.map((city) => [city.id, city]));
    const where = (place: PlaceRow) => {
      const city = cities.get(branches.get(place.id)![0]!.cityId)!;
      return { countryCode: city.countryCode, citySlug: city.slug };
    };

    return {
      places: found.places.map((place) => ({
        ...placeSummary(place, branches.get(place.id)!),
        ...where(place),
      })),
      dishes: found.dishes.map(({ dish, place }) => ({
        ...namesOf(dish),
        place: namesOf(place),
        ...where(place),
      })),
    };
  }

  private async requireCity(country: string, slug: string): Promise<CityRecord> {
    const city = await this.geo.find(country, slug);
    if (!city) throw new ApiError('not_found');
    return city;
  }

  private async requirePlace(slug: string) {
    const place = await this.repository.findBySlug(slug);
    if (!place) throw new ApiError('not_found');
    return place;
  }

  private async citiesById() {
    return new Map((await this.geo.all()).map((city) => [city.id, city]));
  }

  private async branchesByPlace(places: PlaceRow[], cityIds: string[]) {
    const rows = await this.repository.branchesOf(
      places.map((place) => place.id),
      cityIds,
    );
    const byPlace = new Map<string, BranchRow[]>();
    for (const row of rows) byPlace.set(row.placeId, [...(byPlace.get(row.placeId) ?? []), row]);
    return byPlace;
  }
}
