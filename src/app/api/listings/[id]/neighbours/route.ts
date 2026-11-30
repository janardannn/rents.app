import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const prisma = await getPrisma();

    const notes = await prisma.$queryRawUnsafe(
      `SELECT n.id, n.category, n.body, n."authorName", n.upvotes, n."createdAt"
       FROM street_notes n, listings l
       WHERE l.id = $1 AND ST_DWithin(n.location, l.location, 600)
       ORDER BY n.upvotes DESC, n."createdAt" DESC LIMIT 5`,
      id,
    );

    const [reports] = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT count(r.id)::int AS n,
         (count(r.id) FILTER (WHERE r."depositOutcome" IN ('FULL','PARTIAL','NONE')))::int AS "depositKnown",
         CASE WHEN count(r.id) FILTER (WHERE r."depositOutcome" IN ('FULL','PARTIAL','NONE')) >= 3
           THEN (100.0 * count(r.id) FILTER (WHERE r."depositOutcome" = 'FULL')
                 / count(r.id) FILTER (WHERE r."depositOutcome" IN ('FULL','PARTIAL','NONE')))::float8 END AS "depositFullPct",
         avg(100.0 * r."depositDeducted" / NULLIF(r.deposit, 0))
           FILTER (WHERE r."depositOutcome" IN ('PARTIAL','NONE') AND r."depositDeducted" IS NOT NULL)::float8 AS "avgDeductionPct",
         avg(r."waterRating")::float8 AS "waterAvg",
         avg(r."landlordRating")::float8 AS "landlordAvg",
         percentile_cont(0.5) WITHIN GROUP (ORDER BY r.rent) FILTER (WHERE r."propertyType" = l."propertyType")::int AS "medianRentSameType"
       FROM listings l
       LEFT JOIN tenant_reports r ON ST_DWithin(r.location, l.location, 1000)
       WHERE l.id = $1
       GROUP BY l.id, l."propertyType"`,
      id,
    );

    return NextResponse.json({
      notes,
      reports: reports ?? { n: 0, depositKnown: 0, depositFullPct: null, avgDeductionPct: null, waterAvg: null, landlordAvg: null, medianRentSameType: null },
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
