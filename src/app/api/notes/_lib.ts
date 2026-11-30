import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export interface Requester {
  /** Key used for votes: `user:<id>` or the anonymous client key. */
  key: string;
  userId: string | null;
  clientKey: string | null;
  name: string | null;
}

/** Resolve who is calling. Writes require an identity; reads may be keyless (voted=false). */
export async function getRequester(req: NextRequest, requireKey: boolean): Promise<Requester | NextResponse> {
  const session = await auth();
  if (session?.user?.id) {
    return { key: `user:${session.user.id}`, userId: session.user.id, clientKey: null, name: session.user.name ?? null };
  }
  const ck = req.headers.get("x-client-key")?.trim() ?? "";
  if (ck.length > 64 || (requireKey && !ck)) {
    return NextResponse.json({ error: "Missing or invalid x-client-key header" }, { status: 400 });
  }
  return { key: ck, userId: null, clientKey: ck || null, name: null };
}

export function authorNameFor(r: Requester): string {
  const first = r.name?.trim().split(/\s+/)[0];
  return r.userId ? `${first || "Resident"} · member` : "Neighbour";
}

export const NOTE_SELECT = `n."id", ST_X(n."location"::geometry) AS lng, ST_Y(n."location"::geometry) AS lat,
  n."category"::text AS category, n."body", n."authorName", n."locality", n."upvotes", n."replyCount", n."createdAt"`;
