import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { auth } from "@/lib/auth";

const bodySchema = z.object({ kind: z.enum(["RENTED", "FAKE", "BROKER"]) });

/** Renter report on a listing: already rented, fake, or a broker posing as owner. One per reporter per kind. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "Invalid kind" }, { status: 400 });

    const session = await auth();
    const header = request.headers.get("x-client-key")?.trim();
    const reporterKey = session?.user?.id ? `user:${session.user.id}` : header;
    if (!reporterKey || reporterKey.length > 64) {
      return NextResponse.json({ error: "Missing or invalid client key" }, { status: 400 });
    }

    const prisma = await getPrisma();
    const exists = await prisma.$queryRawUnsafe<{ id: string }[]>(`SELECT "id" FROM listings WHERE "id" = $1`, id);
    if (!exists.length) return NextResponse.json({ error: "Listing not found" }, { status: 404 });

    await prisma.$executeRawUnsafe(
      `INSERT INTO listing_flags ("id", "listingId", "kind", "reporterKey", "createdAt")
       VALUES (gen_random_uuid()::text, $1, $2::"FlagKind", $3, NOW())
       ON CONFLICT ("listingId", "kind", "reporterKey") DO NOTHING`,
      id,
      parsed.data.kind,
      reporterKey,
    );

    const rows = await prisma.$queryRawUnsafe<{ kind: string; n: number }[]>(
      `SELECT "kind"::text AS kind, count(*)::int AS n FROM listing_flags WHERE "listingId" = $1 GROUP BY "kind"`,
      id,
    );
    const flags = { RENTED: 0, FAKE: 0, BROKER: 0 };
    for (const r of rows) if (r.kind in flags) flags[r.kind as keyof typeof flags] = r.n;
    return NextResponse.json({ flags });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
