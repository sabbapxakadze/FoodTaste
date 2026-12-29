import type { SimilarResponse } from '@foodtaste/contracts';
import { ApiError } from '../../../shared/api';

export type Similar = SimilarResponse['data'][number];

/** Looks under every name given and lists each entry once. */
export async function findSimilar(
  names: (string | undefined)[],
  look: (name: string) => Promise<SimilarResponse>,
) {
  const answers = await Promise.all(names.filter((name) => name !== undefined).map(look));
  return [...new Map(answers.flatMap((a) => a.data).map((entry) => [entry.slug, entry])).values()];
}

export const isSimilarConflict = (error: unknown) =>
  error instanceof ApiError &&
  error.code === 'conflict' &&
  error.details.some((detail) => detail.code === 'similar_exists');
