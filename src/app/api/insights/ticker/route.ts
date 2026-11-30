import { NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";

/**
 * The masthead ticker: what renters report paying per bed, by locality, against the
 * city-wide median. Built from tenant reports (paid rents), not asking prices.
 */
export async function GET() {
  try {
    const prisma = await getPrisma();
    const rows = await prisma.$queryRawUnsafe<{ locality: string; perBed: number; n: number; city: number }[]>(
      `WITH per_bed AS (
         SELECT locality,
                CASE WHEN "propertyType" = 'FLAT' THEN rent / GREATEST(COALESCE(bedrooms, 1), 1) ELSE rent END AS pb
         FROM tenant_reports
       ),
       city AS (SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY pb) AS m FROM per_bed)
       SELECT locality,
              percentile_cont(0.5) WITHIN GROUP (ORDER BY pb)::int AS "perBed",
              count(*)::int AS n,
              (SELECT m FROM city)::int AS city
       FROM per_bed
       GROUP BY locality
       HAVING count(*) >= 3
       ORDER BY locality`,
    );
    const city = rows[0]?.city ?? null;
    return NextResponse.json(
      {
        city,
        localities: rows.map(r => ({
          locality: r.locality,
          perBed: r.perBed,
          n: r.n,
          vsCity: city ? Math.round(((r.perBed - city) / city) * 100) : 0,
        })),
      },
      { headers: { "Cache-Control": "public, max-age=300" } },
    );
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
