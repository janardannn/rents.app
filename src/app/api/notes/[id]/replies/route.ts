import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { createReplySchema } from "@/lib/validations/notes";
import { authorNameFor, getRequester } from "../../_lib";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const prisma = await getPrisma();
    const replies = await prisma.$queryRawUnsafe(
      `SELECT "id", "authorName", "body", "createdAt" FROM street_note_replies WHERE "noteId" = $1 ORDER BY "createdAt" ASC LIMIT 200`,
      id,
    );
    return NextResponse.json({ replies });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const who = await getRequester(request, true);
    if (who instanceof NextResponse) return who;

    const json = await request.json().catch(() => null);
    const parsed = createReplySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const prisma = await getPrisma();

    // Replies have no clientKey column, so only signed-in users can be limited per person.
    // Anonymous replies share a platform-wide flood guard instead.
    const [{ n }] = await prisma.$queryRawUnsafe<{ n: number }[]>(
      `SELECT count(*)::int AS n FROM street_note_replies
       WHERE "createdAt" > now() - interval '24 hours' AND ("userId" IS NOT DISTINCT FROM $1)
         AND ($1::text IS NOT NULL OR "createdAt" > now() - interval '1 hour')`,
      who.userId,
    );
    if (who.userId ? n >= 40 : n >= 300) {
      return NextResponse.json({ error: "You have replied a lot today. Come back tomorrow." }, { status: 429 });
    }

    const reply = await prisma.$transaction(async (tx) => {
      const [note] = await tx.$queryRawUnsafe<{ id: string }[]>(`SELECT "id" FROM street_notes WHERE "id" = $1 FOR UPDATE`, id);
      if (!note) return null;
      const [r] = await tx.$queryRawUnsafe<Record<string, unknown>[]>(
        `INSERT INTO street_note_replies ("id", "noteId", "userId", "authorName", "body")
         VALUES (gen_random_uuid()::text, $1, $2, $3, $4) RETURNING "id", "authorName", "body", "createdAt"`,
        id,
        who.userId,
        authorNameFor(who),
        parsed.data.body,
      );
      await tx.$executeRawUnsafe(`UPDATE street_notes SET "replyCount" = "replyCount" + 1 WHERE "id" = $1`, id);
      return r;
    });
    if (!reply) return NextResponse.json({ error: "Note not found" }, { status: 404 });
    return NextResponse.json(reply, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
