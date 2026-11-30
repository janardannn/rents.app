import { z } from "zod";

const PROPERTY_TYPES = ["PG", "FLAT", "SHARED"] as const;
const FURNISHING = ["FURNISHED", "SEMI_FURNISHED", "UNFURNISHED"] as const;
const ALLOWS = ["bachelors", "couples", "non_veg", "pets", "visitors"] as const;
const PG_GENDER = ["MALE", "FEMALE", "ANY"] as const;
const WATER = ["CAUVERY", "BOREWELL", "TANKER", "MIXED"] as const;
const POWER = ["FULL", "PARTIAL", "NONE"] as const;
const OWNER_TYPES = ["INDIVIDUAL", "BROKER"] as const;

/** "PG,FLAT" -> ["PG", "FLAT"]; every value must be in the enum. */
const csvEnum = <T extends readonly [string, ...string[]]>(values: T) =>
  z
    .string()
    .optional()
    .transform(s => (s ? s.split(",").filter(Boolean) : []))
    .pipe(z.array(z.enum(values)));

const csvInts = z
  .string()
  .optional()
  .transform(s => (s ? s.split(",").filter(Boolean).map(Number) : []))
  .pipe(z.array(z.number().int().min(1).max(10)));

export const createListingSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(2000),
  rent: z.number().int().positive().max(1000000),
  deposit: z.number().int().nonnegative().max(10000000).optional(),
  maintenance: z.number().int().nonnegative().max(100000).optional(),
  propertyType: z.enum(PROPERTY_TYPES),
  furnishing: z.enum(FURNISHING).default("SEMI_FURNISHED"),
  bedrooms: z.number().int().min(1).max(10).optional(),
  bathrooms: z.number().int().min(1).max(10).optional(),
  floor: z.number().int().min(0).max(100).optional(),
  totalFloors: z.number().int().min(1).max(100).optional(),
  area: z.number().int().positive().max(20000).optional(),
  amenities: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  availableFrom: z.string().datetime().optional(),
  address: z.string().trim().min(5).max(300),
  longitude: z.number().min(-180).max(180),
  latitude: z.number().min(-90).max(90),
  images: z.array(z.string().url()).max(10).default([]),
  allows: z.array(z.enum(ALLOWS)).max(5).default([]),
  pgGender: z.enum(PG_GENDER).optional(),
  waterSource: z.enum(WATER).optional(),
  powerBackup: z.enum(POWER).optional(),
});

const listingFilters = {
  propertyType: csvEnum(PROPERTY_TYPES),
  ownerType: csvEnum(OWNER_TYPES),
  furnishing: csvEnum(FURNISHING),
  /** BHK for flats; 4 means 4 or more. PGs and shared rooms ignore it. */
  bedrooms: csvInts,
  minRent: z.coerce.number().int().nonnegative().optional(),
  maxRent: z.coerce.number().int().positive().optional(),
  /** House rules the listing must allow (all of them). */
  allows: csvEnum(ALLOWS),
  /** Water source is any of these. */
  water: csvEnum(WATER),
  metroWalk: z.coerce.number().int().min(1).max(60).optional(),
};

export const searchListingsSchema = z.object({
  longitude: z.coerce.number().min(-180).max(180),
  latitude: z.coerce.number().min(-90).max(90),
  radius: z.coerce.number().positive().max(50000).default(5000),
  sortBy: z.enum(["distance", "price_asc", "price_desc", "newest"]).default("distance"),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().nonnegative().default(0),
  ...listingFilters,
});

export const boundingBoxSchema = z.object({
  swLng: z.coerce.number().min(-180).max(180),
  swLat: z.coerce.number().min(-90).max(90),
  neLng: z.coerce.number().min(-180).max(180),
  neLat: z.coerce.number().min(-90).max(90),
  limit: z.coerce.number().int().min(1).max(800).default(600),
  ...listingFilters,
});

export const pulseQuerySchema = z.object({
  longitude: z.coerce.number().min(-180).max(180),
  latitude: z.coerce.number().min(-90).max(90),
  propertyType: z.enum(PROPERTY_TYPES),
  bedrooms: z.coerce.number().int().min(1).max(10).optional(),
});

export const skylineQuerySchema = z.object({
  propertyType: z.enum(PROPERTY_TYPES).optional(),
});

export type CreateListingInput = z.infer<typeof createListingSchema>;
export type ListingFilterInput = {
  propertyType: string[];
  ownerType: string[];
  furnishing: string[];
  bedrooms: number[];
  allows: string[];
  water: string[];
  minRent?: number;
  maxRent?: number;
  metroWalk?: number;
};
