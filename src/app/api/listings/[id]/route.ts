import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { auth } from "@/lib/auth";
import { COMPARABLE, LISTING_COLUMNS } from "@/lib/listing-query";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const [prisma, session] = await Promise.all([getPrisma(), auth()]);

    const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT ${LISTING_COLUMNS},
              l."description", l."floor", l."totalFloors", l."nearestMetroDistance", l."updatedAt",
              u."id" AS "userId", u."phone" AS "ownerPhone",
              comps.n, comps.p10, comps.p25, comps.median, comps.p75, comps.p90,
              (SELECT count(*)::int FROM listing_flags f WHERE f."listingId" = l."id" AND f."kind" = 'RENTED') AS "flagRented",
              (SELECT count(*)::int FROM listing_flags f WHERE f."listingId" = l."id" AND f."kind" = 'FAKE') AS "flagFake",
              (SELECT count(*)::int FROM listing_flags f WHERE f."listingId" = l."id" AND f."kind" = 'BROKER') AS "flagBroker"
       FROM listings l
       JOIN users u ON l."userId" = u."id"
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS n,
                percentile_cont(0.10) WITHIN GROUP (ORDER BY c."rent")::int AS p10,
                percentile_cont(0.25) WITHIN GROUP (ORDER BY c."rent")::int AS p25,
                percentile_cont(0.50) WITHIN GROUP (ORDER BY c."rent")::int AS median,
                percentile_cont(0.75) WITHIN GROUP (ORDER BY c."rent")::int AS p75,
                percentile_cont(0.90) WITHIN GROUP (ORDER BY c."rent")::int AS p90
         FROM listings c
         WHERE ${COMPARABLE}
       ) comps ON true
       WHERE l."id" = $1`,
      id,
    );

    if (!rows.length) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const { n, p10, p25, median, p75, p90, ownerPhone, flagRented, flagFake, flagBroker, ...rest } = rows[0];
    // Owner phone numbers are only revealed to signed-in users.
    const signedIn = !!session?.user;
    return NextResponse.json({
      ...rest,
      areaMedian: median,
      compCount: n,
      comps: { n, p10, p25, median, p75, p90 },
      flags: { RENTED: flagRented, FAKE: flagFake, BROKER: flagBroker },
      ownerPhone: signedIn ? ownerPhone : null,
      contactLocked: !signedIn && !!ownerPhone,
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
