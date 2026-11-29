import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { searchListingsSchema } from "@/lib/validations/listing";
import { LISTING_COLUMNS, PULSE_JOIN, filterClauses } from "@/lib/listing-query";

/** Radius search around a point. The map UI uses /bbox; this stays for API clients. */
export async function GET(request: NextRequest) {
  try {
    const parsed = searchListingsSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const { longitude, latitude, radius, sortBy, limit, offset, ...filters } = parsed.data;
    const values: unknown[] = [longitude, latitude, radius];
    const where = [
      `ST_DWithin(l."location", ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, $3)`,
      ...filterClauses(filters, values),
    ];

    const orderBy = {
      distance: "distance ASC",
      price_asc: `l."rent" ASC`,
      price_desc: `l."rent" DESC`,
      newest: `l."createdAt" DESC`,
    }[sortBy];

    values.push(limit, offset);
    const prisma = await getPrisma();
    const listings = await prisma.$queryRawUnsafe(
      `SELECT ${LISTING_COLUMNS}, pulse."areaMedian", pulse."compCount",
              ST_Distance(l."location", ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography) AS distance
       FROM listings l
       JOIN users u ON l."userId" = u."id"
       ${PULSE_JOIN}
       WHERE ${where.join(" AND ")}
       ORDER BY ${orderBy}
       LIMIT $${values.length - 1} OFFSET $${values.length}`,
      ...values,
    );

    return NextResponse.json({ listings });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
