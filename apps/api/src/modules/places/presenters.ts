// Rows into response shapes. A thing is "closed" when it or what it belongs to is closed.
import type { Branch, DishSummary, PlaceSummary } from '@foodtaste/contracts';
import type { CityRecord } from '../geo/geo.service.js';
import type { BranchRow, DishRow, PlaceRow } from './places.repository.js';

export const statusOf = (...rows: { status: string }[]) =>
  rows.some((row) => row.status === 'closed') ? 'closed' : 'active';

export const namesOf = ({ slug, nameKa, nameEn }: PlaceRow | DishRow) => ({ slug, nameKa, nameEn });

/** `inScope` are the place's shown branches where it was asked about, open ones first. */
export function placeSummary(place: PlaceRow, inScope: BranchRow[]): PlaceSummary {
  const first = inScope[0];
  const allClosed = inScope.length > 0 && inScope.every((branch) => branch.status === 'closed');
  return {
    ...namesOf(place),
    category: place.category,
    status: allClosed ? 'closed' : statusOf(place),
    addressKa: first?.addressKa ?? null,
    addressEn: first?.addressEn ?? null,
  };
}

export function branchView(branch: BranchRow, place: PlaceRow, city: CityRecord): Branch {
  const { id, addressKa, addressEn, lat, lng } = branch;
  return {
    id,
    countryCode: city.countryCode,
    citySlug: city.slug,
    addressKa,
    addressEn,
    lat,
    lng,
    status: statusOf(branch, place),
  };
}

export function dishSummary(
  dish: DishRow,
  place: PlaceRow,
  latest: { lastPrice: string | null; lastPriceAt: Date | null } | undefined,
): DishSummary {
  return {
    ...namesOf(dish),
    category: dish.category,
    status: statusOf(dish, place),
    lastPrice: latest?.lastPrice ?? null,
    lastPriceAt: latest?.lastPriceAt?.toISOString() ?? null,
  };
}
