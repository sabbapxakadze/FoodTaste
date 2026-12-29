import { Inject, Injectable } from '@nestjs/common';
import { asc, eq } from 'drizzle-orm';
import { DATABASE, type Database } from '../../infra/database.js';
import { cities, countries } from '../../infra/schema.js';

@Injectable()
export class GeoRepository {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  cities() {
    return this.db
      .select({
        id: cities.id,
        countryCode: countries.code,
        countryNameKa: countries.nameKa,
        countryNameEn: countries.nameEn,
        slug: cities.slug,
        nameKa: cities.nameKa,
        nameEn: cities.nameEn,
        currency: countries.currency,
        timeZone: cities.timeZone,
        lat: cities.lat,
        lng: cities.lng,
      })
      .from(cities)
      .innerJoin(countries, eq(countries.id, cities.countryId))
      .orderBy(asc(countries.code), asc(cities.slug));
  }
}
