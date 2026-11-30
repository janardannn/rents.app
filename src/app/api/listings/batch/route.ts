import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { batchIdsSchema } from "@/lib/validations/boards";
import { LISTING_COLUMNS, PULSE_JOIN } from "@/lib/listing-query";
import type { ListingResult } from "@/types/listing";

export async function GET(request: NextRequest) {
  try {
    const parsed = batchIdsSchema.safeParse(request.nextUrl.searchParams.get("ids") ?? "");
    if (!parsed.success) {
      return NextResponse.json({ error: "ids: 1 to 30 comma-separated listing ids" }, { status: 400 });
    }
    const ids = parsed.data;

    const prisma = await getPrisma();
    const rows = (await prisma.$queryRawUnsafe(
      `SELECT ${LISTING_COLUMNS}, pulse."areaMedian", pulse."compCount"
       FROM listings l
       JOIN users u ON l."userId" = u."id"
       ${PULSE_JOIN}
       WHERE l."id" = ANY(string_to_array($1, ','))`,
      ids.join(","),
    )) as ListingResult[];

    const byId = new Map(rows.map(r => [r.id, r]));
    const listings = ids.map(id => byId.get(id)).filter((l): l is ListingResult => !!l);
    return NextResponse.json({ listings });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
