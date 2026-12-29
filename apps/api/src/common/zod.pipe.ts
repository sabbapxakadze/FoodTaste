import type { PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { ApiError } from './errors.js';

/** `@Body(new ZodPipe(schema)) body` — the handler only ever sees valid data. */
export class ZodPipe<T extends z.ZodType> implements PipeTransform<unknown, z.output<T>> {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.output<T> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;

    // Field names and reasons only. Submitted values are never echoed back.
    throw new ApiError(
      'validation_failed',
      result.error.issues.map((issue) => ({ field: issue.path.join('.'), code: issue.code })),
    );
  }
}
