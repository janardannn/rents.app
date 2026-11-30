import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { createReportSchema, reportsQuerySchema } from "@/lib/validations/reports";

export const dynamic = "force-dynamic";

const OUTCOME_COLS = `SELECT
  locality,
  count(*)::int AS n,
  percentile_cont(0.5) WITHIN GROUP (ORDER BY rent)::int AS "medianRent",
  avg("lastHikePct")::float8 AS "avgHikePct",
  (count(*) FILTER (WHERE "depositOutcome" IN ('FULL','PARTIAL','NONE')))::int AS "depositKnown",
  CASE WHEN count(*) FILTER (WHERE "depositOutcome" IN ('FULL','PARTIAL','NONE')) >= 3
    THEN (100.0 * count(*) FILTER (WHERE "depositOutcome" = 'FULL')
          / count(*) FILTER (WHERE "depositOutcome" IN ('FULL','PARTIAL','NONE')))::float8 END AS "depositFullPct",
  avg(100.0 * "depositDeducted" / NULLIF(deposit, 0)) FILTER (WHERE "depositOutcome" IN ('PARTIAL','NONE') AND "depositDeducted" IS NOT NULL)::float8 AS "avgDeductionPct",
  avg("waterRating")::float8 AS "waterAvg",
  avg("landlordRating")::float8 AS "landlordAvg"`;

export async function GET(request: NextRequest) {
  try {
    const parsed = reportsQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const { swLng, swLat, neLng, neLat, propertyType, limit } = parsed.data;
    const prisma = await getPrisma();
    const params = [swLng, swLat, neLng, neLat, propertyType ?? null];
    const where = `location::geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326) AND ($5::text IS NULL OR "propertyType"::text = $5)`;

    const reports = await prisma.$queryRawUnsafe(
      `SELECT id, ST_X(location::geometry)::float8 AS lng, ST_Y(location::geometry)::float8 AS lat,
              locality, "propertyType", bedrooms, rent, deposit, maintenance, "movedInYear", "lastHikePct",
              "depositOutcome", "depositDeducted", "landlordRating", "waterRating", note, "createdAt"
       FROM tenant_reports WHERE ${where}
       ORDER BY "createdAt" DESC LIMIT $6`,
      ...params,
      limit,
    );
    const localities = await prisma.$queryRawUnsafe(
      `${OUTCOME_COLS} FROM tenant_reports WHERE ${where}
       GROUP BY locality HAVING count(*) >= 3 ORDER BY count(*) DESC`,
      ...params,
    );
    return NextResponse.json({ reports, localities });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userId = session?.user?.id ?? null;
    const key = request.headers.get("x-client-key")?.trim() || null;
    if (!userId && (!key || key.length > 64)) {
      return NextResponse.json({ error: "Missing or invalid x-client-key header" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = createReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const d = parsed.data;
    const prisma = await getPrisma();

    const [{ c }] = await prisma.$queryRawUnsafe<{ c: number }[]>(
      `SELECT count(*)::int AS c FROM tenant_reports
       WHERE "createdAt" > now() - interval '24 hours'
         AND (CASE WHEN $1::text IS NOT NULL THEN "userId" = $1 ELSE "clientKey" = $2 END)`,
      userId,
      key,
    );
    if (c >= 5) {
      return NextResponse.json(
        { error: "That's 5 reports in a day. Thank you. Come back tomorrow to add more." },
        { status: 429 },
      );
    }

    const [row] = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `INSERT INTO tenant_reports (id, "userId", "clientKey", location, locality, "propertyType", bedrooms, rent, deposit,
         maintenance, "movedInYear", "lastHikePct", "depositOutcome", "depositDeducted", "landlordRating", "waterRating", note)
       VALUES (gen_random_uuid()::text, $1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6::"PropertyType", $7, $8, $9,
         $10, $11, $12, $13::"DepositOutcome", $14, $15, $16, $17)
       RETURNING id, ST_X(location::geometry)::float8 AS lng, ST_Y(location::geometry)::float8 AS lat,
         locality, "propertyType", bedrooms, rent, deposit, maintenance, "movedInYear", "lastHikePct",
         "depositOutcome", "depositDeducted", "landlordRating", "waterRating", note, "createdAt"`,
      userId,
      userId ? null : key,
      d.lng,
      d.lat,
      d.locality || "Bengaluru",
      d.propertyType,
      d.bedrooms ?? null,
      d.rent,
      d.deposit ?? null,
      d.maintenance ?? null,
      d.movedInYear ?? null,
      d.lastHikePct ?? null,
      d.depositOutcome ?? null,
      d.depositDeducted ?? null,
      d.landlordRating ?? null,
      d.waterRating ?? null,
      d.note || null,
    );
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
