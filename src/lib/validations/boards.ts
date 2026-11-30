import { z } from "zod";

const listingId = z.string().trim().min(1).max(64);

export const createBoardSchema = z.object({
  title: z.string().trim().max(80).optional(),
  listingIds: z.array(listingId).min(1).max(30),
  anchors: z.string().max(1500).optional().nullable(),
});

export const updateBoardSchema = z.object({
  listingIds: z.array(listingId).min(1).max(30),
});

export const voteSchema = z.object({
  listingId: listingId,
  voter: z.string().trim().min(1).max(30),
  vote: z.union([z.literal(1), z.literal(-1), z.literal(0)]),
  comment: z.string().trim().max(200).optional().nullable(),
});

export const batchIdsSchema = z
  .string()
  .transform(s => [...new Set(s.split(",").map(x => x.trim()).filter(Boolean))])
  .pipe(z.array(listingId).min(1).max(30));

export type CreateBoardInput = z.infer<typeof createBoardSchema>;
export type VoteInput = z.infer<typeof voteSchema>;
