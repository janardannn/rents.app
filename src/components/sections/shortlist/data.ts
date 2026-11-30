"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchRoute, type Anchor } from "@/lib/anchors";
import type { ListingResult } from "@/types/listing";

export interface BoardVoteRow {
  listingId: string;
  voter: string;
  vote: number;
  comment: string | null;
  createdAt: string;
}

export interface BoardData {
  code: string;
  title: string;
  listingIds: string[];
  anchors: string | null;
  createdAt: string;
  votes: BoardVoteRow[];
}

export async function apiError(res: Response, fallback: string): Promise<string> {
  try {
    const j = await res.json();
    if (typeof j.error === "string") return j.error;
  } catch {
    /* not json */
  }
  return fallback;
}

/** Listings for ids, in order. Keeps the previous result while a new id set loads. */
export function useListings(ids: string[]): { listings: ListingResult[]; loading: boolean; error: boolean } {
  const key = ids.join(",");
  const [state, setState] = useState<{ key: string; listings: ListingResult[]; error: boolean }>({ key: "", listings: [], error: false });

  useEffect(() => {
    if (!key) return;
    const ctl = new AbortController();
    (async () => {
      try {
        const res = await fetch(`/api/listings/batch?ids=${encodeURIComponent(key)}`, { signal: ctl.signal });
        if (!res.ok) throw new Error();
        const j = await res.json();
        setState({ key, listings: j.listings ?? [], error: false });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setState(s => ({ ...s, key, error: true }));
      }
    })();
    return () => ctl.abort();
  }, [key]);

  if (!key) return { listings: [], loading: false, error: false };
  return { listings: state.listings, loading: state.key !== key, error: state.error && state.key === key };
}

/** Minutes per listing per anchor at 9am (null = no route). Fetched a few at a time. */
const commuteCache = new Map<string, number | null>();

export function useCommutes(listings: ListingResult[], anchors: Anchor[]): Record<string, Record<string, number | null | undefined>> {
  const [tick, setTick] = useState(0);
  const anchorKey = anchors.map(a => `${a.id}:${a.mode}:${a.lng},${a.lat}`).join("|");
  const listKey = listings.map(l => l.id).join(",");

  useEffect(() => {
    let dead = false;
    const jobs: Array<() => Promise<void>> = [];
    for (const l of listings) {
      for (const a of anchors) {
        const k = `${l.id}|${a.mode}|${a.lng},${a.lat}`;
        if (commuteCache.has(k)) continue;
        jobs.push(async () => {
          try {
            const r = await fetchRoute([l.longitude, l.latitude], a, 9);
            commuteCache.set(k, r.minutes);
          } catch {
            commuteCache.set(k, null);
          }
          if (!dead) setTick(t => t + 1);
        });
      }
    }
    const worker = async () => {
      while (!dead) {
        const j = jobs.shift();
        if (!j) return;
        await j();
      }
    };
    for (let i = 0; i < 4; i++) void worker();
    return () => {
      dead = true;
    };
    // listings/anchors are captured via their keys
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, anchorKey]);

  return useMemo(() => {
    const out: Record<string, Record<string, number | null | undefined>> = {};
    for (const l of listings) {
      out[l.id] = {};
      for (const a of anchors) out[l.id][a.id] = commuteCache.get(`${l.id}|${a.mode}|${a.lng},${a.lat}`);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, anchorKey, tick]);
}

export const verdictColor = { great: "var(--color-great)", fair: "var(--color-fair)", high: "var(--color-high)" } as const;

export function homeMeta(l: ListingResult): string {
  const type = l.propertyType === "FLAT" ? `${l.bedrooms ?? 1} BHK flat` : l.propertyType === "PG" ? "PG" : "Shared room";
  return l.area ? `${type} · ${l.area.toLocaleString("en-IN")} sqft` : type;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
