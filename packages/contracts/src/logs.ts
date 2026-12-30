// Logs, scores, photos, reports and moderation (phase 4).
import { z } from 'zod';

export const PHOTOS_PER_LOG = 4;
export const PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const REVIEW_MAX = 2000;

const names = { nameKa: z.string().nullable(), nameEn: z.string().nullable() };

export const logPhotoSchema = z.object({
  id: z.uuid(),
  /** A path on the API, such as "/api/v1/photos/…". Phones put the API's address before it. */
  url: z.string(),
  width: z.number().int(),
  height: z.number().int(),
});

export const logSchema = z.object({
  id: z.uuid(),
  rating: z.number().int().min(1).max(10),
  worthIt: z.boolean().nullable(),
  /** A decimal string such as "14.50". */
  price: z.string().nullable(),
  currency: z.string(),
  review: z.string().nullable(),
  /** YYYY-MM-DD */
  visitedOn: z.string(),
  createdAt: z.string(),
  author: z.object({ username: z.string(), displayName: z.string() }),
  place: z.object({ slug: z.string(), ...names }),
  /** Null means the place as a whole. */
  dish: z.object({ slug: z.string(), ...names }).nullable(),
  countryCode: z.string(),
  citySlug: z.string(),
  branchId: z.uuid(),
  photos: z.array(logPhotoSchema),
  /** Set only in answers to the author: a moderator hid this log, and why. */
  hiddenReason: z.string().nullable(),
});

export const logListSchema = z.object({
  data: z.array(logSchema),
  nextCursor: z.string().nullable(),
});

export const publicProfileSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  bio: z.string(),
  isPrivate: z.boolean(),
  logCount: z.number().int(),
});

export const scoreSchema = z.object({
  /** People, not logs: only each person's latest rating counts. */
  raters: z.number().int(),
  /** Null below 3 raters. */
  average: z.number().nullable(),
});

export const placeScoresSchema = z.object({
  /** From whole-place logs only. */
  place: scoreSchema,
  /** Only dishes that have at least one rating. */
  dishes: z.array(z.object({ slug: z.string(), score: scoreSchema })),
});

export const dishRatingSummarySchema = z.object({
  /** How many people gave each rating, 1 first and 10 last. Null below 3 raters. */
  spread: z.array(z.number().int()).length(10).nullable(),
  /** Of those who answered "worth it?". Both are 0 below 3 raters. */
  worthYes: z.number().int(),
  worthAnswered: z.number().int(),
});

const review = z
  .string()
  .trim()
  .min(1)
  .max(REVIEW_MAX)
  // Line breaks and tabs are fine; other control characters are not.
  .regex(/^(?:[^\p{Cc}]|[\n\r\t])+$/u);
const rating = z.number().int().min(1).max(10);
const price = z.string().regex(/^(?!0+(\.0+)?$)\d{1,6}(\.\d{1,2})?$/);
/** Not in the future and not before 2000; the API checks that against the city's time zone. */
const visitedOn = z.iso.date();

export const createLogRequestSchema = z.strictObject({
  branchId: z.uuid(),
  /** Left out for the place as a whole. */
  dishSlug: z.string().min(1).max(100).optional(),
  rating,
  worthIt: z.boolean().optional(),
  price: price.optional(),
  review: review.optional(),
  /** Today, if left out. */
  visitedOn: visitedOn.optional(),
});

/** Only what is sent changes; null empties a field. The branch and dish cannot change. */
export const updateLogRequestSchema = z.strictObject({
  rating: rating.optional(),
  worthIt: z.boolean().nullable().optional(),
  price: price.nullable().optional(),
  review: review.nullable().optional(),
  visitedOn: visitedOn.optional(),
});

export const logListQuerySchema = z.object({ cursor: z.string().max(200).optional() });

export const reportTargetSchema = z.enum(['log', 'photo', 'place', 'user']);
export const reportReasonSchema = z.enum([
  'spam',
  'offensive',
  'false_info',
  'not_own_photo',
  'other',
]);

export const createReportRequestSchema = z.strictObject({
  targetType: reportTargetSchema,
  /** A log or photo id, a place slug or a username. */
  target: z.string().min(1).max(100),
  reason: reportReasonSchema,
  note: z
    .string()
    .trim()
    .max(500)
    .regex(/^(?:[^\p{Cc}]|[\n\r\t])*$/u)
    .optional(),
});

export const moderationReportSchema = z.object({
  id: z.uuid(),
  targetType: reportTargetSchema,
  /** A log or photo id, a place slug or a username; null if it no longer exists. */
  target: z.string().nullable(),
  reason: reportReasonSchema,
  note: z.string().nullable(),
  status: z.enum(['open', 'dismissed', 'actioned']),
  createdAt: z.string(),
});
export const moderationReportListSchema = z.object({
  data: z.array(moderationReportSchema),
  nextCursor: z.string().nullable(),
});

export const hideRequestSchema = z.strictObject({
  reason: z
    .string()
    .trim()
    .min(3)
    .max(300)
    .regex(/^[^\p{Cc}]+$/u),
});

export type LogPhoto = z.infer<typeof logPhotoSchema>;
export type Log = z.infer<typeof logSchema>;
export type LogList = z.infer<typeof logListSchema>;
export type PublicProfile = z.infer<typeof publicProfileSchema>;
export type Score = z.infer<typeof scoreSchema>;
export type PlaceScores = z.infer<typeof placeScoresSchema>;
export type DishRatingSummary = z.infer<typeof dishRatingSummarySchema>;
export type CreateLogRequest = z.infer<typeof createLogRequestSchema>;
export type UpdateLogRequest = z.infer<typeof updateLogRequestSchema>;
export type ReportTarget = z.infer<typeof reportTargetSchema>;
export type ReportReason = z.infer<typeof reportReasonSchema>;
export type CreateReportRequest = z.infer<typeof createReportRequestSchema>;
export type ModerationReport = z.infer<typeof moderationReportSchema>;
export type ModerationReportList = z.infer<typeof moderationReportListSchema>;
export type HideRequest = z.infer<typeof hideRequestSchema>;
export type PhotoType = (typeof PHOTO_TYPES)[number];
/** Answer to adding a log. */
export type CreatedLogResponse = { id: string };

/** What a city (or everywhere) is eating: for the home and city pages. */
export const highlightsSchema = z.object({
  /** Best first, by the weighted score, so one 10 does not beat many 9s. */
  topDishes: z.array(
    z.object({
      place: z.object({ slug: z.string(), ...names }),
      dish: z.object({ slug: z.string(), ...names }),
      countryCode: z.string(),
      citySlug: z.string(),
      score: scoreSchema,
      /** The newest public photo of the dish, if any. */
      photo: logPhotoSchema.nullable(),
    }),
  ),
  /** The newest public logs. */
  recent: z.array(logSchema),
  /** One picture for each place of the city that has one. Empty when no city was asked for. */
  placePhotos: z.array(z.object({ placeSlug: z.string(), photo: logPhotoSchema })),
});
export type Highlights = z.infer<typeof highlightsSchema>;
