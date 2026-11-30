import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { fairQuerySchema } from "@/lib/validations/reports";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const parsed = fairQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const { lng, lat, propertyType, bedrooms, rent } = parsed.data;
    const prisma = await getPrisma();

    const [s] = await prisma.$queryRawUnsafe<Record<string, number | null>[]>(
      `WITH comps AS (
         SELECT rent, deposit, 'L' AS src FROM listings
         WHERE "propertyType"::text = $3 AND ($3 <> 'FLAT' OR $4::int IS NULL OR bedrooms = $4::int)
           AND ST_DWithin(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, 3000)
         UNION ALL
         SELECT rent, deposit, 'R' AS src FROM tenant_reports
         WHERE "propertyType"::text = $3 AND ($3 <> 'FLAT' OR $4::int IS NULL OR bedrooms = $4::int)
           AND ST_DWithin(location, ST_SetSRID(ST_MakePoint($1, $2), 4326)::geography, 3000)
       )
       SELECT count(*)::int AS n,
         (count(*) FILTER (WHERE src = 'L'))::int AS "fromListings",
         (count(*) FILTER (WHERE src = 'R'))::int AS "fromReports",
         percentile_cont(0.25) WITHIN GROUP (ORDER BY rent)::int AS p25,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY rent)::int AS median,
         percentile_cont(0.75) WITHIN GROUP (ORDER BY rent)::int AS p75,
         CASE WHEN count(*) > 0 THEN (100.0 * count(*) FILTER (WHERE rent > $5) / count(*))::float8 END AS percentile,
         percentile_cont(0.5) WITHIN GROUP (ORDER BY deposit::float8 / rent) FILTER (WHERE deposit IS NOT NULL AND deposit > 0)::float8 AS "depositMonthsMedian"
       FROM comps`,
      lng,
      lat,
      propertyType,
      bedrooms ?? null,
      rent,
    );

    const n = s.n ?? 0;
    let verdict: "great" | "fair" | "high" | null = null;
    if (n >= 3 && s.median) {
      verdict = rent <= s.median * 0.92 ? "great" : rent >= s.median * 1.12 ? "high" : "fair";
    }
    return NextResponse.json({
      n,
      fromListings: s.fromListings ?? 0,
      fromReports: s.fromReports ?? 0,
      p25: n ? s.p25 : null,
      median: n ? s.median : null,
      p75: n ? s.p75 : null,
      percentile: n ? s.percentile : null,
      verdict,
      depositMonthsMedian: s.depositMonthsMedian,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
