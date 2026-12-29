import type { PipeTransform } from '@nestjs/common';
import { ApiError } from './errors.js';

/** PostgreSQL cannot store or compare the zero character, so it is refused before any query. */
export class NoNulPipe implements PipeTransform<unknown, unknown> {
  transform(value: unknown): unknown {
    if (typeof value !== 'object' || value === null) return value;
    for (const [field, part] of Object.entries(value)) {
      if (typeof part === 'string' && part.includes('\0')) {
        throw new ApiError('validation_failed', [{ field, code: 'invalid_format' }]);
      }
    }
    return value;
  }
}
