import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../shared/api';
import { findSimilar, isSimilarConflict } from './similar';

const entry = (slug: string) => ({ slug, nameKa: null, nameEn: slug });

describe('findSimilar', () => {
  it('asks for every given name and lists each entry once', async () => {
    const asked: string[] = [];
    const found = await findSimilar(['ა', undefined, 'a'], async (name) => {
      asked.push(name);
      return { data: [entry('one'), entry(name)] };
    });
    expect(asked).toEqual(['ა', 'a']);
    expect(found.map((e) => e.slug)).toEqual(['one', 'ა', 'a']);
  });
});

describe('isSimilarConflict', () => {
  it('is true only for the duplicate-name refusal', () => {
    const similar = new ApiError('conflict', 409, [{ field: 'name', code: 'similar_exists' }]);
    expect(isSimilarConflict(similar)).toBe(true);
    expect(isSimilarConflict(new ApiError('conflict', 409))).toBe(false);
    expect(isSimilarConflict(new Error('x'))).toBe(false);
  });
});
