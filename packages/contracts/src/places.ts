// Places and dishes (phase 3). Names exist in Georgian, English or both.
import { z } from 'zod';

export const placeCategorySchema = z.enum(['restaurant', 'cafe', 'fast_food']);
export const dishCategorySchema = z.enum(['food', 'drink', 'dessert']);
/** Only these two are ever shown; merged and hidden entries are not served. */
export const publicStatusSchema = z.enum(['active', 'closed']);

const names = { nameKa: z.string().nullable(), nameEn: z.string().nullable() };

export const citySchema = z.object({
  countryCode: z.string(),
  countryNameKa: z.string(),
  countryNameEn: z.string(),
  slug: z.string(),
  ...names,
  currency: z.string(),
  lat: z.number(),
  lng: z.number(),
});

export const branchSchema = z.object({
  id: z.uuid(),
  countryCode: z.string(),
  citySlug: z.string(),
  addressKa: z.string().nullable(),
  addressEn: z.string().nullable(),
  lat: z.number(),
  lng: z.number(),
  status: publicStatusSchema,
});

export const placeSummarySchema = z.object({
  slug: z.string(),
  ...names,
  category: placeCategorySchema,
  status: publicStatusSchema,
  /** The first branch in the city asked about. */
  addressKa: z.string().nullable(),
  addressEn: z.string().nullable(),
});

export const dishSummarySchema = z.object({
  slug: z.string(),
  ...names,
  category: dishCategorySchema,
  status: publicStatusSchema,
  /** A decimal string such as "14.50", in the country's currency. */
  lastPrice: z.string().nullable(),
  lastPriceAt: z.string().nullable(),
});

export const placeDetailSchema = z.object({
  slug: z.string(),
  ...names,
  category: placeCategorySchema,
  status: publicStatusSchema,
  branches: z.array(branchSchema),
  dishes: z.array(dishSummarySchema),
});

export const dishDetailSchema = z.object({
  dish: dishSummarySchema,
  place: z.object({ slug: z.string(), ...names }),
  branches: z.array(
    branchSchema.extend({ lastPrice: z.string().nullable(), lastPriceAt: z.string().nullable() }),
  ),
});

export const cityListSchema = z.object({ data: z.array(citySchema) });
export const placeListSchema = z.object({
  data: z.array(placeSummarySchema),
  nextCursor: z.string().nullable(),
});
export const searchResponseSchema = z.object({
  places: z.array(placeSummarySchema.extend({ countryCode: z.string(), citySlug: z.string() })),
  dishes: z.array(
    z.object({
      slug: z.string(),
      ...names,
      place: z.object({ slug: z.string(), ...names }),
      countryCode: z.string(),
      citySlug: z.string(),
    }),
  ),
});
export const nearbyResponseSchema = z.object({
  data: z.array(
    placeSummarySchema.extend({
      countryCode: z.string(),
      citySlug: z.string(),
      branchId: z.uuid(),
      distanceMeters: z.number().int(),
    }),
  ),
});
/** Entries that look like the name someone is about to add. */
export const similarResponseSchema = z.object({
  data: z.array(z.object({ slug: z.string(), ...names })),
});

// Query strings

const slug = z.string().min(1).max(100);
export const placeListQuerySchema = z.object({
  country: slug,
  city: slug,
  category: placeCategorySchema.optional(),
  cursor: z.string().max(200).optional(),
});
export const searchQuerySchema = z.object({
  q: z.string().trim().min(2).max(60),
  country: slug.optional(),
  city: slug.optional(),
  category: placeCategorySchema.optional(),
});
export const nearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});
export const similarPlacesQuerySchema = z.object({
  name: z.string().trim().min(2).max(120),
  country: slug,
  city: slug,
});
export const similarDishesQuerySchema = z.object({ name: z.string().trim().min(2).max(120) });

// Adding (signed in). A name is written in Georgian, English or both.

const newName = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[^\p{Cc}\p{Cf}<>]+$/u)
  .optional();
const address = z.string().trim().max(120).regex(/^[^\p{Cc}\p{Cf}<>]*$/u).optional();
const location = {
  country: slug,
  city: slug,
  addressKa: address,
  addressEn: address,
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
};
const hasName = (value: { nameKa?: string; nameEn?: string }) =>
  value.nameKa !== undefined || value.nameEn !== undefined;

export const createPlaceRequestSchema = z
  .strictObject({
    nameKa: newName,
    nameEn: newName,
    category: placeCategorySchema,
    ...location,
    /** Set after the person has seen the similar entries and says theirs is different. */
    confirmedNotDuplicate: z.boolean().optional(),
  })
  .refine(hasName, { path: ['nameKa'] });

export const createBranchRequestSchema = z.strictObject(location);

export const createDishRequestSchema = z
  .strictObject({
    nameKa: newName,
    nameEn: newName,
    category: dishCategorySchema,
    branchId: z.uuid().optional(),
    price: z.string().regex(/^(?!0+(\.0+)?$)\d{1,6}(\.\d{1,2})?$/).optional(),
    confirmedNotDuplicate: z.boolean().optional(),
  })
  .refine(hasName, { path: ['nameKa'] });

export type PlaceCategory = z.infer<typeof placeCategorySchema>;
export type DishCategory = z.infer<typeof dishCategorySchema>;
export type City = z.infer<typeof citySchema>;
export type CityList = z.infer<typeof cityListSchema>;
export type Branch = z.infer<typeof branchSchema>;
export type PlaceSummary = z.infer<typeof placeSummarySchema>;
export type DishSummary = z.infer<typeof dishSummarySchema>;
export type PlaceDetail = z.infer<typeof placeDetailSchema>;
export type DishDetail = z.infer<typeof dishDetailSchema>;
export type PlaceList = z.infer<typeof placeListSchema>;
export type SearchResponse = z.infer<typeof searchResponseSchema>;
export type NearbyResponse = z.infer<typeof nearbyResponseSchema>;
export type SimilarResponse = z.infer<typeof similarResponseSchema>;
export type CreatePlaceRequest = z.infer<typeof createPlaceRequestSchema>;
export type CreateBranchRequest = z.infer<typeof createBranchRequestSchema>;
export type CreateDishRequest = z.infer<typeof createDishRequestSchema>;
/** Answer to every "add": where the new entry lives. */
export type CreatedResponse = { slug: string };
