import { Injectable } from '@nestjs/common';
import { citySchema, type CityList } from '@foodtaste/contracts';
import { GeoRepository } from './geo.repository.js';

export type CityRecord = Awaited<ReturnType<GeoRepository['cities']>>[number];

@Injectable()
export class GeoService {
  constructor(private readonly repository: GeoRepository) {}

  async list(): Promise<CityList> {
    const rows = await this.repository.cities();
    // The schema drops the id, which is ours alone.
    return { data: rows.map((city) => citySchema.parse(city)) };
  }

  /** Every city, with its id. There are few, so other modules look up names here. */
  all(): Promise<CityRecord[]> {
    return this.repository.cities();
  }

  async find(countryCode: string, slug: string) {
    const rows = await this.repository.cities();
    return rows.find((city) => city.countryCode === countryCode && city.slug === slug);
  }
}
