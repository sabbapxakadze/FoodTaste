// Server Components only: public pages are rendered on the server, so that search engines can read
// them. The server calls the API directly; nothing here may be imported by a client component.
import { createApiClient, ApiError } from '@foodtaste/api-client';
import type { Highlights } from '@foodtaste/contracts';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { isSlug, isUsername } from '../lib/slug';

export const serverApi = createApiClient(process.env.API_URL ?? 'http://127.0.0.1:3001');

/** "No such thing" and "not a valid request" both mean that the page does not exist. */
export async function orNotFound<T>(answer: Promise<T>): Promise<T> {
  try {
    return await answer;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 404 || error.status === 400)) notFound();
    throw error;
  }
}

/** Undefined for a log the public may not see, or that does not exist. */
export const getPublicLog = cache(async (id: string) => {
  try {
    return await serverApi.getLog(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return undefined;
    throw error;
  }
});

export const getProfile = cache(async (username: string) => {
  if (!isUsername(username)) notFound();
  return orNotFound(serverApi.getProfile(username));
});

// `cache` asks once per request, although the page and its title both need the answer.
export const getCities = cache(async () => (await serverApi.getCities()).data);

export async function getCity(country: string, city: string) {
  const found = (await getCities()).find((c) => c.countryCode === country && c.slug === city);
  if (!found) notFound();
  return found;
}

export const getPlace = cache(async (slug: string) => {
  if (!isSlug(slug)) notFound();
  return orNotFound(serverApi.getPlace(slug));
});

export const getDish = cache(async (place: string, dish: string) => {
  if (!isSlug(place) || !isSlug(dish)) notFound();
  return orNotFound(serverApi.getDish(place, dish));
});

/** A place under a city's address exists only if it has a branch there. */
export async function getPlaceInCity(country: string, citySlug: string, slug: string) {
  const [city, place] = await Promise.all([getCity(country, citySlug), getPlace(slug)]);
  const branches = place.branches.filter(
    (branch) => branch.countryCode === country && branch.citySlug === citySlug,
  );
  if (branches.length === 0) notFound();
  return { city, place, branches };
}

/**
 * Top dishes and the newest reviews, everywhere or in one city. Pages only decorate themselves
 * with these, so a failed call shows the page without them instead of an error.
 */
export const getHighlights = cache(async (country?: string, city?: string): Promise<Highlights> => {
  try {
    return await serverApi.getHighlights(country && city ? { country, city } : {});
  } catch {
    return { topDishes: [], recent: [], placePhotos: [] };
  }
});
