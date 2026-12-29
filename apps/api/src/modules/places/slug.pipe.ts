import type { PipeTransform } from '@nestjs/common';
import { ApiError } from '../../common/errors.js';

/** An address that could never exist is simply not found. */
export class SlugPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!/^[a-z0-9-]{1,100}$/.test(value)) throw new ApiError('not_found');
    return value;
  }
}
