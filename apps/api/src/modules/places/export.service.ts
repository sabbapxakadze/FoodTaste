import { Injectable } from '@nestjs/common';
import { GeoService } from '../geo/geo.service.js';
import { PlacesRepository } from './places.repository.js';
import { statusOf } from './presenters.js';

/** The public copy of the places list that the ODbL licence asks for (docs/adr/0007). */
@Injectable()
export class ExportService {
  constructor(
    private readonly repository: PlacesRepository,
    private readonly geo: GeoService,
  ) {}

  async places() {
    const [rows, cities] = await Promise.all([this.repository.exportRows(), this.geo.all()]);
    const cityOf = new Map(cities.map((city) => [city.id, city]));
    const places = new Map<string, ReturnType<typeof entry>>();
    for (const row of rows) {
      const place = places.get(row.placeId) ?? entry(row);
      places.set(row.placeId, place);
      const city = cityOf.get(row.cityId)!;
      const { addressKa, addressEn, lat, lng, osmId } = row;
      const status = statusOf({ status: row.branchStatus }, { status: row.placeStatus });
      place.branches.push({
        countryCode: city.countryCode,
        citySlug: city.slug,
        addressKa,
        addressEn,
        lat,
        lng,
        status,
        osmId,
      });
    }
    return {
      title: 'FoodTaste places and branches',
      licence: 'Open Database License (ODbL) 1.0',
      licenceUri: 'https://opendatacommons.org/licenses/odbl/1-0/',
      notice:
        'This database of places and branches is made available under the Open Database License. ' +
        'It contains information from OpenStreetMap.',
      attribution: '© OpenStreetMap contributors',
      attributionUri: 'https://www.openstreetmap.org/copyright',
      generatedAt: new Date().toISOString(),
      places: [...places.values()],
    };
  }
}

type Row = Awaited<ReturnType<PlacesRepository['exportRows']>>[number];

function entry({ slug, nameKa, nameEn, category, placeStatus }: Row) {
  const branches: {
    countryCode: string;
    citySlug: string;
    addressKa: string | null;
    addressEn: string | null;
    lat: number;
    lng: number;
    status: string;
    osmId: string | null;
  }[] = [];
  return { slug, nameKa, nameEn, category, status: statusOf({ status: placeStatus }), branches };
}
