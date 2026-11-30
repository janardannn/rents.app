import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { voteSchema } from "@/lib/validations/boards";

export async function POST(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  try {
    const { code } = await params;
    const parsed = voteSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const { listingId, voter, vote, comment } = parsed.data;

    const prisma = await getPrisma();
    const board = await prisma.board.findUnique({ where: { code }, select: { id: true, listingIds: true } });
    if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });
    if (!board.listingIds.includes(listingId)) {
      return NextResponse.json({ error: "That home is not on this board" }, { status: 400 });
    }

    const key = { boardId_listingId_voter: { boardId: board.id, listingId, voter } };
    if (vote === 0) {
      await prisma.boardVote.deleteMany({ where: { boardId: board.id, listingId, voter } });
    } else {
      await prisma.boardVote.upsert({
        where: key,
        create: { boardId: board.id, listingId, voter, vote, comment: comment || null },
        update: { vote, ...(comment !== undefined ? { comment: comment || null } : {}) },
      });
    }

    const votes = await prisma.boardVote.findMany({ where: { boardId: board.id }, orderBy: { createdAt: "asc" } });
    return NextResponse.json({
      votes: votes.map(v => ({
        listingId: v.listingId,
        voter: v.voter,
        vote: v.vote,
        comment: v.comment,
        createdAt: v.createdAt,
      })),
    });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
