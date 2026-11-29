import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { pulseQuerySchema } from "@/lib/validations/listing";
import { nearestMetro } from "@/lib/metro";

/** Area rent stats for a point — powers pricing guidance when an owner drops a pin. */
export async function GET(request: NextRequest) {
  try {
    const parsed = pulseQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const { longitude, latitude, propertyType, bedrooms } = parsed.data;
    const prisma = await getPrisma();

    const [stats] = await prisma.$queryRawUnsafe<Record<string, number | null>[]>(
      `SELECT count(*)::int AS n,
              percentile_cont(0.25) WITHIN GROUP (ORDER BY c."rent")::int AS p25,
              percentile_cont(0.50) WITHIN GROUP (ORDER BY c."rent")::int AS median,
              percentile_cont(0.75) WITHIN GROUP (ORDER BY c."rent")::int AS p75
       FROM listings c
       WHERE c."propertyType"::text = $3
         AND ($3 <> 'FLAT' OR $4::int IS NULL OR c."bedrooms" = $4::int)
         AND ST_DWithin(c."location", ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, 3000)`,
      longitude,
      latitude,
      propertyType,
      bedrooms ?? null,
    );

    const metro = nearestMetro(longitude, latitude);
    return NextResponse.json({
      ...stats,
      metro: { name: metro.station.name, lines: metro.station.lines, walkMinutes: metro.walkMinutes, distance: metro.distance },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
