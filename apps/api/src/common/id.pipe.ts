import type { PipeTransform } from '@nestjs/common';
import { ApiError } from './errors.js';

/** An id that could never exist is simply not found. */
export class IdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value)) {
      throw new ApiError('not_found');
    }
    return value;
  }
}
