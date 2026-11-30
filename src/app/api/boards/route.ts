import { NextRequest, NextResponse } from "next/server";
import { getPrisma } from "@/lib/db";
import { createBoardSchema } from "@/lib/validations/boards";

// 6 chars, no 0/O/1/l/I.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
const LIMIT = 10;
const WINDOW_MS = 24 * 60 * 60 * 1000;

// In-memory limiter: per server instance, resets on restart. Acceptable for now
// (no clientKey column on boards); move to the DB or Redis if abused.
const hits = new Map<string, number[]>();

function limited(key: string): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter(t => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some(t => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}

function makeCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join("");
}

export async function POST(request: NextRequest) {
  try {
    const key = request.headers.get("x-client-key");
    if (!key || key.length > 64) {
      return NextResponse.json({ error: "x-client-key header required (max 64 chars)" }, { status: 400 });
    }
    const body = await request.json().catch(() => null);
    const parsed = createBoardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten().fieldErrors }, { status: 400 });
    }
    if (limited(key)) {
      return NextResponse.json({ error: "You can share up to 10 lists a day. Try again tomorrow." }, { status: 429 });
    }

    const { title, listingIds, anchors } = parsed.data;
    const prisma = await getPrisma();
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = makeCode();
      try {
        await prisma.board.create({
          data: {
            code,
            title: title || "Our short list",
            listingIds: [...new Set(listingIds)],
            anchors: anchors || null,
          },
        });
        return NextResponse.json({ code }, { status: 201 });
      } catch (e) {
        if ((e as { code?: string }).code === "P2002") continue; // code collision
        throw e;
      }
    }
    return NextResponse.json({ error: "Could not allocate a code, try again" }, { status: 503 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
