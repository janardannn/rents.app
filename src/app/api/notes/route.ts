import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { createNoteSchema, notesQuerySchema } from "@/lib/validations/notes";
import { NOTE_SELECT, authorNameFor, getRequester } from "./_lib";

export async function GET(request: NextRequest) {
  try {
    const parsed = notesQuerySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const { swLng, swLat, neLng, neLat, category, sort, limit } = parsed.data;
    const who = await getRequester(request, false);
    if (who instanceof NextResponse) return who;

    const values: unknown[] = [swLng, swLat, neLng, neLat, who.key];
    const where = [`n."location"::geometry && ST_MakeEnvelope($1, $2, $3, $4, 4326)`];
    if (category.length) {
      values.push(category);
      where.push(`n."category"::text = ANY($${values.length}::text[])`);
    }
    values.push(limit);
    const order = sort === "new" ? `n."createdAt" DESC` : `n."upvotes" DESC, n."createdAt" DESC`;

    const prisma = await getPrisma();
    const notes = await prisma.$queryRawUnsafe(
      `SELECT ${NOTE_SELECT},
              EXISTS (SELECT 1 FROM street_note_votes v WHERE v."noteId" = n."id" AND v."voterKey" = $5) AS voted
       FROM street_notes n
       WHERE ${where.join(" AND ")}
       ORDER BY ${order}
       LIMIT $${values.length}`,
      ...values,
    );
    return NextResponse.json({ notes });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const who = await getRequester(request, true);
    if (who instanceof NextResponse) return who;

    const json = await request.json().catch(() => null);
    const parsed = createNoteSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const { lng, lat, category, body, locality } = parsed.data;
    const prisma = await getPrisma();

    const [{ n }] = await prisma.$queryRawUnsafe<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM street_notes
       WHERE "createdAt" > now() - interval '24 hours'
         AND (CASE WHEN $1::text IS NOT NULL THEN "userId" = $1 ELSE "clientKey" = $2 END)`,
      who.userId,
      who.clientKey,
    );
    if (n >= 20) {
      return NextResponse.json({ error: "You have posted 20 notes today. Come back tomorrow." }, { status: 429 });
    }

    const [note] = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
      `WITH ins AS (
         INSERT INTO street_notes ("id", "userId", "clientKey", "authorName", "location", "locality", "category", "body")
         VALUES (gen_random_uuid()::text, $1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6, $7::"NoteCategory", $8)
         RETURNING *
       )
       SELECT ${NOTE_SELECT}, false AS voted FROM ins n`,
      who.userId,
      who.clientKey,
      authorNameFor(who),
      lng,
      lat,
      locality ?? null,
      category,
      body,
    );
    return NextResponse.json(note, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
