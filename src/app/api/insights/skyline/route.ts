import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { skylineQuerySchema } from "@/lib/validations/listing";

/**
 * "Rent skyline": listings binned into ~900 m hexagons, each carrying the median rent
 * per bed (flat rent / BHK; PG and shared rooms are already per bed). Hexes are built
 * per point (LATERAL), so the cost scales with listings, not with the area covered.
 */
export async function GET(request: NextRequest) {
  try {
    const parsed = skylineQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const prisma = await getPrisma();
    const rows = await prisma.$queryRawUnsafe<{ geometry: GeoJSON.Polygon; median: number; n: number }[]>(
      `WITH pts AS (
         SELECT ST_Transform(l."location"::geometry, 3857) AS g,
                CASE WHEN l."propertyType" = 'FLAT'
                     THEN l."rent" / GREATEST(COALESCE(l."bedrooms", 1), 1)
                     ELSE l."rent" END AS per_bed
         FROM listings l
         WHERE ($1::text IS NULL OR l."propertyType"::text = $1)
       ),
       binned AS (
         SELECT h.i, h.j, h.geom, pts.per_bed
         FROM pts CROSS JOIN LATERAL ST_HexagonGrid(900, pts.g) h
       )
       SELECT ST_AsGeoJSON(ST_Transform((array_agg(geom))[1], 4326), 5)::json AS geometry,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY per_bed)::int AS median,
              count(*)::int AS n
       FROM binned
       GROUP BY i, j`,
      parsed.data.propertyType ?? null,
    );

    const fc: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: rows.map(r => ({ type: "Feature", geometry: r.geometry, properties: { median: r.median, n: r.n } })),
    };
    return NextResponse.json(fc, { headers: { "Cache-Control": "public, max-age=60" } });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
