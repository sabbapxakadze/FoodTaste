import { Injectable } from '@nestjs/common';
import type {
  DishRatingSummary,
  Highlights,
  Log,
  LogList,
  PlaceScores,
  PublicProfile,
} from '@foodtaste/contracts';
import { and, eq, inArray, isNull, type SQL } from 'drizzle-orm';
import { ApiError } from '../../common/errors.js';
import { logs } from '../../infra/schema.js';
import { GeoService } from '../geo/geo.service.js';
import { MediaService } from '../media/media.service.js';
import { PlaceLookupService } from '../places/place-lookup.service.js';
import { UsersService } from '../users/users.service.js';
import { LogsRepository, onShownPlace, publicOnly, type After, type LogRow } from './logs.repository.js';
import { ScoresService } from './scores.service.js';
import { VisibilityService } from './visibility.service.js';

const PAGE_SIZE = 20;
const HIGHLIGHTS = 12;

const encodeCursor = ({ visitedOn, id }: After) =>
  Buffer.from(`${visitedOn}|${id}`).toString('base64url');

function decodeCursor(cursor: string): After {
  const text = Buffer.from(cursor, 'base64url').toString();
  const found = /^(20\d\d-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01]))\|([0-9a-f-]{36})$/.exec(text);
  // The pattern allows 30 February and odd ids, which the database would refuse with an error.
  const real =
    found &&
    new Date(`${found[1]}T00:00:00Z`).toISOString().startsWith(found[1]!) &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(found[2]!);
  if (!real) throw new ApiError('validation_failed', [{ field: 'cursor', code: 'invalid_format' }]);
  return { visitedOn: found[1]!, id: found[2]! };
}

/** Reading logs and scores, for anyone and for the author. */
@Injectable()
export class ReadingService {
  constructor(
    private readonly repository: LogsRepository,
    private readonly visibility: VisibilityService,
    private readonly scores: ScoresService,
    private readonly places: PlaceLookupService,
    private readonly geo: GeoService,
    private readonly users: UsersService,
    private readonly media: MediaService,
  ) {}

  async one(id: string): Promise<Log> {
    const row = await this.repository.findOne(
      and(eq(logs.id, id), publicOnly(this.visibility.current())),
    );
    if (!row) throw new ApiError('not_found');
    return (await this.views([row], false))[0]!;
  }

  mine(userId: string, cursor: string | undefined) {
    return this.page(eq(logs.userId, userId), cursor, true);
  }

  async myOne(userId: string, id: string): Promise<Log> {
    const row = await this.repository.findOne(and(eq(logs.id, id), eq(logs.userId, userId)));
    if (!row) throw new ApiError('not_found');
    return (await this.views([row], true))[0]!;
  }

  async profile(username: string): Promise<PublicProfile> {
    const user = await this.requirePerson(username);
    // A private profile shows how many, not which.
    const logCount = await this.repository.count(
      and(eq(logs.userId, user.id), isNull(logs.hiddenAt), onShownPlace(this.visibility.current())),
    );
    const { displayName, bio, isPrivate } = user;
    return { username: user.username, displayName, bio, isPrivate, logCount };
  }

  async ofUser(username: string, cursor: string | undefined) {
    const user = await this.requirePerson(username);
    // The public filter leaves a private person's list empty.
    return this.publicPage(eq(logs.userId, user.id), cursor);
  }

  /** Logs of the place as a whole. */
  async ofPlace(slug: string, cursor: string | undefined) {
    const place = await this.requirePlace(slug);
    return this.publicPage(and(eq(logs.placeId, place.id), isNull(logs.dishId)), cursor);
  }

  async ofDish(slug: string, dishSlug: string, cursor: string | undefined) {
    const dish = await this.requireDish(slug, dishSlug);
    return this.publicPage(eq(logs.dishId, dish.id), cursor);
  }

  /** The best dishes and the newest logs, everywhere or in one city. */
  async highlights(where?: { country: string; city: string }): Promise<Highlights> {
    const city = where && (await this.geo.find(where.country, where.city));
    if (where && !city) throw new ApiError('not_found');
    const inCity = city && inArray(logs.branchId, this.places.branchIdsIn(city.id));
    const [topDishes, recent, placePhotos] = await Promise.all([
      this.topDishes(city?.id),
      this.repository
        .page(and(inCity, publicOnly(this.visibility.current())), undefined, HIGHLIGHTS)
        .then((rows) => this.views(rows, false)),
      city ? this.placePhotos(city.id, inCity) : [],
    ]);
    return { topDishes, recent, placePhotos };
  }

  private async placePhotos(
    cityId: string,
    inCity: SQL | undefined,
  ): Promise<Highlights['placePhotos']> {
    const rows = await this.repository.newestPlacePhotos(
      and(inCity, publicOnly(this.visibility.current())),
    );
    // Hidden places and dishes have no address, so their pictures drop out here.
    const addresses = await this.places.dishAddresses(
      rows.map((row) => row.dishId!),
      cityId,
    );
    return rows.flatMap(({ dishId, id, width, height }) => {
      const found = addresses.find((entry) => entry.dishId === dishId);
      if (!found) return [];
      return [
        {
          placeSlug: found.place.slug,
          photo: { id, width, height, url: this.media.url(id, false) },
        },
      ];
    });
  }

  private async topDishes(cityId: string | undefined): Promise<Highlights['topDishes']> {
    const top = await this.scores.topDishes(this.places.listedDishIds(cityId), HIGHLIGHTS);
    const ids = top.map((entry) => entry.dishId);
    const [addresses, photos, cities] = await Promise.all([
      this.places.dishAddresses(ids, cityId),
      this.repository.newestDishPhotos(ids, publicOnly(this.visibility.current())),
      this.geo.all(),
    ]);
    // In the order of the scores.
    return top.flatMap(({ dishId, score }) => {
      const found = addresses.find((entry) => entry.dishId === dishId);
      // Gone since the first query.
      if (!found) return [];
      const city = cities.find((entry) => entry.id === found.cityId)!;
      const photo = photos.find((entry) => entry.dishId === dishId);
      return [
        {
          place: found.place,
          dish: found.dish,
          countryCode: city.countryCode,
          citySlug: city.slug,
          score,
          photo: photo
            ? {
                id: photo.id,
                width: photo.width,
                height: photo.height,
                url: this.media.url(photo.id, false),
              }
            : null,
        },
      ];
    });
  }

  async dishSummary(slug: string, dishSlug: string): Promise<DishRatingSummary> {
    const dish = await this.requireDish(slug, dishSlug);
    return this.scores.summaryOfDish(dish.id);
  }

  async placeScores(slug: string): Promise<PlaceScores> {
    const place = await this.requirePlace(slug);
    return this.scores.ofPlace(place.id, await this.places.dishesOf(place.id));
  }

  private publicPage(where: SQL | undefined, cursor: string | undefined) {
    return this.page(and(where, publicOnly(this.visibility.current())), cursor, false);
  }

  private async page(
    where: SQL | undefined,
    cursor: string | undefined,
    forOwner: boolean,
  ): Promise<LogList> {
    const after = cursor === undefined ? undefined : decodeCursor(cursor);
    const found = await this.repository.page(where, after, PAGE_SIZE + 1);
    const rows = found.slice(0, PAGE_SIZE);
    return {
      data: await this.views(rows, forOwner),
      nextCursor: found.length > PAGE_SIZE ? encodeCursor(rows.at(-1)!) : null,
    };
  }

  private async requirePerson(username: string) {
    const user = await this.users.findByUsername(username);
    if (!user || user.suspendedAt) throw new ApiError('not_found');
    return user;
  }

  private async requirePlace(slug: string) {
    const place = await this.places.findPlace(slug);
    if (!place) throw new ApiError('not_found');
    return place;
  }

  private async requireDish(slug: string, dishSlug: string) {
    const place = await this.requirePlace(slug);
    const dish = await this.places.findDish(place.id, dishSlug);
    if (!dish) throw new ApiError('not_found');
    return dish;
  }

  /** Rows into response shapes, with one query per kind of thing rather than one per log. */
  private async views(rows: LogRow[], forOwner: boolean): Promise<Log[]> {
    if (rows.length === 0) return [];
    const unique = (ids: (string | null)[]) => [...new Set(ids.filter((id) => id !== null))];
    const byId = <T extends { id: string }>(list: T[]) =>
      new Map(list.map((entry) => [entry.id, entry]));

    const [authors, places, dishes, branches, photos, cities] = await Promise.all([
      this.users.namesByIds(unique(rows.map((row) => row.userId))).then(byId),
      this.places.placeNames(unique(rows.map((row) => row.placeId))).then(byId),
      this.places.dishNames(unique(rows.map((row) => row.dishId))).then(byId),
      this.places.branchCities(unique(rows.map((row) => row.branchId))).then(byId),
      this.repository.photosOf(rows.map((row) => row.id)),
      this.geo.all().then(byId),
    ]);

    return rows.map((row) => {
      const author = authors.get(row.userId)!;
      const { slug, nameKa, nameEn } = places.get(row.placeId)!;
      const dish = row.dishId ? dishes.get(row.dishId)! : null;
      const city = cities.get(branches.get(row.branchId)!.cityId)!;
      return {
        id: row.id,
        rating: row.rating,
        worthIt: row.worthIt,
        price: row.price,
        currency: row.currency,
        review: row.review,
        visitedOn: row.visitedOn,
        createdAt: row.createdAt.toISOString(),
        author: { username: author.username, displayName: author.displayName },
        place: { slug, nameKa, nameEn },
        dish: dish && { slug: dish.slug, nameKa: dish.nameKa, nameEn: dish.nameEn },
        countryCode: city.countryCode,
        citySlug: city.slug,
        branchId: row.branchId,
        photos: photos
          .filter((photo) => photo.logId === row.id)
          .map(({ id, width, height }) => ({ id, width, height, url: this.media.url(id, forOwner) })),
        hiddenReason: forOwner ? row.hiddenReason : null,
      };
    });
  }
}
