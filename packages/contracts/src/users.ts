import { z } from 'zod';

export const meResponseSchema = z.object({
  id: z.uuid(),
  email: z.email(),
  username: z.string(),
  displayName: z.string(),
  locale: z.enum(['ka', 'en']),
  isPrivate: z.boolean(),
  role: z.enum(['user', 'moderator', 'admin']),
});

export type MeResponse = z.infer<typeof meResponseSchema>;
