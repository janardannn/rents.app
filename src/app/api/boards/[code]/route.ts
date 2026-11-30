import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { updateBoardSchema } from "@/lib/validations/boards";

type Ctx = { params: Promise<{ code: string }> };

async function load(code: string) {
  const prisma = await getPrisma();
  return prisma.board.findUnique({
    where: { code },
    include: { votes: { orderBy: { createdAt: "asc" } } },
  });
}

type BoardWithVotes = NonNullable<Awaited<ReturnType<typeof load>>>;

function shape(b: BoardWithVotes) {
  return {
    code: b.code,
    title: b.title,
    listingIds: b.listingIds,
    anchors: b.anchors,
    createdAt: b.createdAt,
    votes: b.votes.map(v => ({
      listingId: v.listingId,
      voter: v.voter,
      vote: v.vote,
      comment: v.comment,
      createdAt: v.createdAt,
    })),
  };
}

export async function GET(_req: NextRequest, { params }: Ctx) {
  try {
    const { code } = await params;
    const board = await load(code);
    if (!board) return NextResponse.json({ error: "Board not found" }, { status: 404 });
    return NextResponse.json(shape(board));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: Ctx) {
  try {
    const { code } = await params;
    const parsed = updateBoardSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    const prisma = await getPrisma();
    const existing = await prisma.board.findUnique({ where: { code }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: "Board not found" }, { status: 404 });
    await prisma.board.update({ where: { code }, data: { listingIds: [...new Set(parsed.data.listingIds)] } });
    const board = await load(code);
    return NextResponse.json(shape(board!));
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
