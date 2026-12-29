import { eq, inArray } from 'drizzle-orm';
import type { Database } from '../infra/database.js';
import { branches, places } from '../infra/schema.js';
import type { ImportedPlace } from './osm-places.js';

/**
 * Adds what is not there yet. Rows that exist are never changed, so corrections made by
 * people survive a new import.
 */
export async function savePlaces(db: Database, cityId: string, imported: ImportedPlace[]) {
  const added = { places: 0, branches: 0 };
  await db.transaction(async (tx) => {
    for (const { branches: found, slug, ...place } of imported) {
      const existing = await tx
        .select({ osmId: branches.osmId, placeId: branches.placeId })
        .from(branches)
        .where(inArray(branches.osmId, found.map((branch) => branch.osmId)));
      const fresh = found.filter((branch) => !existing.some((row) => row.osmId === branch.osmId));
      if (fresh.length === 0) continue;

      let placeId = existing[0]?.placeId;
      if (!placeId) {
        let free = slug;
        for (let n = 2; (await tx.$count(places, eq(places.slug, free))) > 0; n += 1) {
          free = `${slug}-${n}`;
        }
        const [row] = await tx.insert(places).values({ ...place, slug: free }).returning({ id: places.id });
        placeId = row!.id;
        added.places += 1;
      }
      await tx.insert(branches).values(fresh.map((branch) => ({ ...branch, placeId, cityId })));
      added.branches += fresh.length;
    }
  });
  return added;
}
