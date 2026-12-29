import { z } from 'zod';

/** Stable codes. Clients translate them; never change the meaning of one. */
export const errorCodeSchema = z.enum([
  'validation_failed',
  'bad_request',
  'unauthorized',
  'invalid_credentials',
  'forbidden',
  'not_found',
  'conflict',
  'payload_too_large',
  'too_many_requests',
  'internal_error',
]);

export const errorResponseSchema = z.object({
  code: errorCodeSchema,
  message: z.string(),
  requestId: z.string(),
  details: z.array(z.object({ field: z.string(), code: z.string() })).optional(),
});

export type ErrorCode = z.infer<typeof errorCodeSchema>;
export type ErrorResponse = z.infer<typeof errorResponseSchema>;
export type ErrorDetail = NonNullable<ErrorResponse['details']>[number];
