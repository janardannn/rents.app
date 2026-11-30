import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { getRequester } from "../../_lib";

/** Toggle the requester's upvote; keeps street_notes.upvotes in sync in one transaction. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const who = await getRequester(request, true);
    if (who instanceof NextResponse) return who;
    const prisma = await getPrisma();

    const result = await prisma.$transaction(async (tx) => {
      const [note] = await tx.$queryRawUnsafe<{ id: string }[]>(`SELECT "id" FROM street_notes WHERE "id" = $1 FOR UPDATE`, id);
      if (!note) return null;
      const removed = await tx.$queryRawUnsafe<{ noteId: string }[]>(
        `DELETE FROM street_note_votes WHERE "noteId" = $1 AND "voterKey" = $2 RETURNING "noteId"`,
        id,
        who.key,
      );
      const voted = removed.length === 0;
      if (voted) {
        await tx.$executeRawUnsafe(`INSERT INTO street_note_votes ("noteId", "voterKey") VALUES ($1, $2)`, id, who.key);
      }
      const [row] = await tx.$queryRawUnsafe<{ upvotes: number }[]>(
        `UPDATE street_notes SET "upvotes" = GREATEST(0, "upvotes" + $2::int) WHERE "id" = $1 RETURNING "upvotes"::int AS upvotes`,
        id,
        voted ? 1 : -1,
      );
      return { upvotes: row.upvotes, voted };
    });

    if (!result) return NextResponse.json({ error: "Note not found" }, { status: 404 });
    return NextResponse.json(result);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
