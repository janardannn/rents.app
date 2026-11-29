import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

const bodySchema = z.object({ ownerType: z.enum(["INDIVIDUAL", "BROKER"]) });

/** Lets a signed-in renter start listing places. The client refreshes its session afterwards. */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const parsed = bodySchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }

    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { role: true } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    if (user.role === "ADMIN") {
      return NextResponse.json({ error: "Admins cannot host listings" }, { status: 403 });
    }

    const updated = await prisma.user.update({
      where: { id: session.user.id },
      data: { role: "OWNER", ownerType: parsed.data.ownerType },
      select: { role: true, ownerType: true },
    });
    return NextResponse.json(updated);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
