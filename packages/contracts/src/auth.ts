import { z } from 'zod';

export const PASSWORD_MIN = 12;
export const PASSWORD_MAX = 128;

/** Listed one by one so a form can show which are still missing. See docs/security.md. */
export const passwordRules = {
  length: new RegExp(`^[\\s\\S]{${PASSWORD_MIN},${PASSWORD_MAX}}$`, 'u'),
  lowercase: /[a-z]/,
  uppercase: /[A-Z]/,
  number: /\d/,
  symbol: /[^\p{L}\p{N}\s]/u,
} as const;

export const passwordSchema = z
  .string()
  .refine((value) => Object.values(passwordRules).every((rule) => rule.test(value)));

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/);
const token = z.string().min(20).max(100);

export const registerRequestSchema = z.strictObject({ email, locale: z.enum(['ka', 'en']) });

export const completeRegistrationRequestSchema = z.strictObject({
  token,
  password: passwordSchema,
  username,
  displayName: z.string().trim().min(1).max(60),
  confirmsAge: z.literal(true),
});

export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type CompleteRegistrationRequest = z.infer<typeof completeRegistrationRequestSchema>;
export type RegisterResponse = { status: 'check_email' };
export type CompleteRegistrationResponse = { status: 'created' };
