import { z } from 'zod';

export const meResponseSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  username: z.string(),
  displayName: z.string(),
  locale: z.enum(['ka', 'en']),
  isPrivate: z.boolean(),
  role: z.enum(['user', 'moderator', 'admin']),
  bio: z.string(),
  hasPassword: z.boolean(),
});

export type MeResponse = z.infer<typeof meResponseSchema>;

/** Only the fields that are sent change. The username never does. */
export const updateMeRequestSchema = z.strictObject({
  displayName: z.string().trim().min(1).max(60).optional(),
  bio: z.string().trim().max(500).optional(),
  locale: z.enum(['ka', 'en']).optional(),
  isPrivate: z.boolean().optional(),
});

export type UpdateMeRequest = z.infer<typeof updateMeRequestSchema>;
