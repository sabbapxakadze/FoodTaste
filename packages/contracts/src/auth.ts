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

/** Web keeps the refresh token in a cookie; phones receive it in the answer. */
export const clientSchema = z.enum(['web', 'mobile']);

// No password rules here: they apply when a password is chosen.
export const loginRequestSchema = z.strictObject({
  email,
  password: z.string().min(1).max(PASSWORD_MAX * 2),
  client: clientSchema,
});

/** Phones send the token; browsers send nothing, the cookie carries it. */
export const sessionRequestSchema = z.strictObject({ refreshToken: token.optional() }).default({});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type SessionRequest = z.infer<typeof sessionRequestSchema>;
export type TokenResponse = { accessToken: string; expiresIn: number; refreshToken?: string };

// Password reset and change

export const forgotPasswordRequestSchema = z.strictObject({ email, locale: z.enum(['ka', 'en']) });
export const resetPasswordRequestSchema = z.strictObject({ token, password: passwordSchema });
export const changePasswordRequestSchema = z.strictObject({
  currentPassword: z.string().min(1).max(PASSWORD_MAX * 2),
  newPassword: passwordSchema,
});

/** `password` is left out by people who only use Google; they must have signed in just now. */
export const deleteAccountRequestSchema = z.strictObject({
  password: z.string().min(1).max(PASSWORD_MAX * 2).optional(),
});

export type ForgotPasswordRequest = z.infer<typeof forgotPasswordRequestSchema>;
export type ForgotPasswordResponse = { status: 'check_email' };
export type ResetPasswordRequest = z.infer<typeof resetPasswordRequestSchema>;
export type ChangePasswordRequest = z.infer<typeof changePasswordRequestSchema>;
export type DeleteAccountRequest = z.infer<typeof deleteAccountRequestSchema>;

// Google (web)

/** Which optional sign-in methods this server has keys for. */
export type ProvidersResponse = { google: boolean };

export const googleCompleteRequestSchema = z.strictObject({
  token: z.string().min(20).max(2000),
  username,
  displayName: z.string().trim().min(1).max(60),
  confirmsAge: z.literal(true),
});
export type GoogleCompleteRequest = z.infer<typeof googleCompleteRequestSchema>;
