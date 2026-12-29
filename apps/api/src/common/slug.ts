/** Words that are addresses of their own, so no entry may take them. */
const RESERVED = new Set(['new', 'nearby', 'similar']);

/** `base` if it is free and not reserved, else "base-2", "base-3" and so on. */
export async function freeSlug(base: string, isTaken: (slug: string) => Promise<boolean>) {
  let slug = base;
  for (let n = 2; RESERVED.has(slug) || (await isTaken(slug)); n += 1) slug = `${base}-${n}`;
  return slug;
}
