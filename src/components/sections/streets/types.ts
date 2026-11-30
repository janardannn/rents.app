import type { NoteCategory } from "../context";

export interface Note {
  id: string;
  lng: number;
  lat: number;
  category: NoteCategory;
  body: string;
  authorName: string;
  locality: string | null;
  upvotes: number;
  replyCount: number;
  createdAt: string;
  voted: boolean;
}

export interface Reply {
  id: string;
  authorName: string;
  body: string;
  createdAt: string;
}

/** Pull a friendly message out of an API error body. */
export async function errorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const j = await res.json();
    if (typeof j.error === "string") return j.error;
    const first = Object.values(j.error ?? {}).flat()[0];
    if (typeof first === "string") return first;
  } catch {}
  return fallback;
}
