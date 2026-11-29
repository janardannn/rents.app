import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { boundingBoxSchema } from "@/lib/validations/listing";
import { LISTING_COLUMNS, PULSE_JOIN, filterClauses } from "@/lib/listing-query";

export async function GET(request: NextRequest) {
  try {
    const parsed = boundingBoxSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const { swLng, swLat, neLng, neLat, limit, ...filters } = parsed.data;
    const values: unknown[] = [swLng, swLat, neLng, neLat];
    const where = [
      // Planar box test: a geography envelope spanning all 360° of longitude (the zoomed-out
      // globe) degenerates to zero area and would match nothing.
      `l."location"::geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326)`,
      ...filterClauses(filters, values),
    ];
    values.push(limit);

    const prisma = await getPrisma();
    const listings = await prisma.$queryRawUnsafe(
      `SELECT ${LISTING_COLUMNS}, pulse."areaMedian", pulse."compCount"
       FROM listings l
       JOIN users u ON l."userId" = u."id"
       ${PULSE_JOIN}
       WHERE ${where.join(" AND ")}
       ORDER BY l."createdAt" DESC
       LIMIT $${values.length}`,
      ...values,
    );

    return NextResponse.json({ listings });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

