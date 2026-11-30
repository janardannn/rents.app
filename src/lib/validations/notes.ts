import { z } from "zod";

export const NOTE_CATEGORY_VALUES = ["WATER", "POWER", "FLOOD", "SAFETY", "NOISE", "FOOD", "GREEN", "TRANSIT", "TIP", "QUESTION"] as const;
const categorySchema = z.enum(NOTE_CATEGORY_VALUES);

export const notesQuerySchema = z.object({
  swLng: z.coerce.number().min(-180).max(180),
  swLat: z.coerce.number().min(-90).max(90),
  neLng: z.coerce.number().min(-180).max(180),
  neLat: z.coerce.number().min(-90).max(90),
  category: z
    .string()
    .optional()
    .transform((s) => (s ? s.split(",").map((c) => c.trim()).filter(Boolean) : []))
    .pipe(z.array(categorySchema).max(10)),
  sort: z.enum(["top", "new"]).default("top"),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const createNoteSchema = z.object({
  lng: z.number().min(-180).max(180),
  lat: z.number().min(-90).max(90),
  category: categorySchema,
  body: z.string().trim().min(5, "Write at least 5 characters").max(500, "Keep it under 500 characters"),
  locality: z.string().trim().min(1).max(80).optional(),
});

export const createReplySchema = z.object({
  body: z.string().trim().min(2, "Write at least 2 characters").max(400, "Keep it under 400 characters"),
});
