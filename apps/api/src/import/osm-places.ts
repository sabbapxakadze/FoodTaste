// Turns OpenStreetMap elements into places. No I/O, so it can be tested.
import { slugify, toLatin } from '../common/transliterate.js';

export interface OsmElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

export interface ImportedBranch {
  osmId: string;
  lat: number;
  lng: number;
  addressKa: string | null;
  addressEn: string | null;
}

export interface ImportedPlace {
  nameKa: string | null;
  nameEn: string | null;
  slug: string;
  category: 'restaurant' | 'cafe' | 'fast_food';
  branches: ImportedBranch[];
}

const CATEGORIES = new Set(['restaurant', 'cafe', 'fast_food']);
const GEORGIAN = /[\u10A0-\u10FF\u1C90-\u1CBF]/;
const LATIN = /[a-z]/i;

const clean = (value: string | undefined) => value?.replace(/\s+/g, ' ').trim().slice(0, 120) || null;

/** Sorts a name into its language by the letters it is written in. */
function byScript(values: (string | undefined)[], script: RegExp) {
  return values.map(clean).find((value) => value !== null && script.test(value)) ?? null;
}

export function toPlaces(elements: OsmElement[]) {
  const places = new Map<string, ImportedPlace>();
  const skipped: { osmId: string; reason: string }[] = [];

  for (const element of elements) {
    const tags = element.tags ?? {};
    const osmId = `${element.type}/${element.id}`;
    const position = element.center ?? element;
    const category = tags.amenity as ImportedPlace['category'];

    const nameKa = byScript([tags['name:ka'], tags.name], GEORGIAN);
    // A Georgian name may hold Latin letters too, so it never doubles as the English one.
    const nameEn = byScript([tags['name:en'], tags.int_name, tags.name], LATIN);
    const english = nameEn && !GEORGIAN.test(nameEn) ? nameEn : null;

    if (!CATEGORIES.has(category)) skipped.push({ osmId, reason: 'other kind' });
    else if (!nameKa && !english) skipped.push({ osmId, reason: 'no Georgian or Latin name' });
    else if (position.lat === undefined || position.lon === undefined) {
      skipped.push({ osmId, reason: 'no position' });
    } else {
      const street = clean([tags['addr:street'], tags['addr:housenumber']].filter(Boolean).join(' '));
      const branch: ImportedBranch = {
        osmId,
        lat: position.lat,
        lng: position.lon,
        addressKa: street && GEORGIAN.test(street) ? street : null,
        addressEn: street && !GEORGIAN.test(street) ? street : null,
      };
      // The same name and kind are taken to be branches of one business.
      const key = `${category}|${toLatin(english ?? nameKa!)}`;
      const known = places.get(key);
      if (known) {
        known.branches.push(branch);
        known.nameKa ??= nameKa;
        known.nameEn ??= english;
      } else {
        const slug = slugify(english ?? nameKa!) || `place-${element.id}`;
        places.set(key, { nameKa, nameEn: english, slug, category, branches: [branch] });
      }
    }
  }
  return { places: [...places.values()], skipped };
}
