import { z } from "zod";

export const PROPERTY_TYPES = ["PG", "FLAT", "SHARED"] as const;
export const DEPOSIT_OUTCOMES = ["FULL", "PARTIAL", "NONE", "NOT_YET"] as const;

const lng = z.coerce.number().min(-180).max(180);
const lat = z.coerce.number().min(-90).max(90);

export const reportsQuerySchema = z.object({
  swLng: lng,
  swLat: lat,
  neLng: lng,
  neLat: lat,
  propertyType: z.enum(PROPERTY_TYPES).optional(),
  limit: z.coerce.number().int().min(1).max(300).default(120),
});

export const fairQuerySchema = z.object({
  lng,
  lat,
  propertyType: z.enum(PROPERTY_TYPES),
  bedrooms: z.coerce.number().int().min(1).max(10).optional(),
  rent: z.coerce.number().int().min(1000).max(500000),
});

const optInt = (min: number, max: number) => z.number().int().min(min).max(max).optional();

export const createReportSchema = z
  .object({
    lng: z.number().min(-180).max(180),
    lat: z.number().min(-90).max(90),
    locality: z.string().trim().max(80).optional(),
    propertyType: z.enum(PROPERTY_TYPES),
    bedrooms: optInt(1, 10),
    rent: z.number().int().min(1000).max(500000),
    deposit: optInt(0, 5000000),
    maintenance: optInt(0, 100000),
    movedInYear: optInt(2000, new Date().getFullYear() + 1),
    lastHikePct: optInt(0, 100),
    depositOutcome: z.enum(DEPOSIT_OUTCOMES).optional(),
    depositDeducted: optInt(0, 5000000),
    landlordRating: optInt(1, 5),
    waterRating: optInt(1, 5),
    note: z.string().trim().max(300).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.bedrooms != null && v.propertyType !== "FLAT") {
      ctx.addIssue({ code: "custom", path: ["bedrooms"], message: "Bedrooms apply to flats only" });
    }
    if (v.depositDeducted != null && v.depositOutcome !== "PARTIAL" && v.depositOutcome !== "NONE") {
      ctx.addIssue({ code: "custom", path: ["depositDeducted"], message: "Deduction applies only to partial or no refund" });
    }
    if (v.depositDeducted != null && v.deposit != null && v.depositDeducted > v.deposit) {
      ctx.addIssue({ code: "custom", path: ["depositDeducted"], message: "Deduction can't exceed the deposit" });
    }
  });

export type CreateReportInput = z.infer<typeof createReportSchema>;
