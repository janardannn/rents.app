"use client";

import { useEffect, useState } from "react";
import { Kicker } from "@/components/ui/kit";
import { NOTE_META, type NoteCategory } from "../context";

interface NeighbourData {
  notes: { id: string; category: NoteCategory; body: string; authorName: string; upvotes: number }[];
  reports: {
    n: number;
    depositKnown: number;
    depositFullPct: number | null;
    avgDeductionPct: number | null;
    waterAvg: number | null;
    landlordAvg: number | null;
  };
}

/** Compact "what renters nearby say" block for the listing detail page. */
export function NeighbourReport({ listingId }: { listingId: string }) {
  const [data, setData] = useState<NeighbourData | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setData(null);
    fetch(`/api/listings/${encodeURIComponent(listingId)}/neighbours`, { signal: ac.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(d => d && setData(d))
      .catch(() => {});
    return () => ac.abort();
  }, [listingId]);

  if (!data) return null;
  const { reports: r, notes } = data;
  if (r.n === 0 && notes.length === 0) return null;
  const notesShown = notes.slice(0, 3);

  const bits: string[] = [];
  if (r.depositFullPct != null) bits.push(`deposit fully returned ${Math.round(r.depositFullPct)}% (${r.depositKnown})`);
  if (r.avgDeductionPct != null) bits.push(`avg deduction ${Math.round(r.avgDeductionPct)}%`);
  if (r.waterAvg != null) bits.push(`water ${r.waterAvg.toFixed(1)}/5`);
  if (r.landlordAvg != null) bits.push(`landlord ${r.landlordAvg.toFixed(1)}/5`);

  return (
    <div className="border-y border-dashed border-rule-strong py-3">
      <Kicker>The neighbours say</Kicker>
      {r.n > 0 && (
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
          <span className="text-ink">Renters within 1 km ({r.n})</span>
          {bits.length > 0 && ": "}
          <span className="font-mono tabular">{bits.join(" · ")}</span>
        </p>
      )}
      {notesShown.length > 0 && (
        <ul className="mt-2 divide-y divide-rule border-t border-rule">
          {notesShown.map(n => {
            const meta = NOTE_META[n.category];
            return (
              <li key={n.id} className="flex items-baseline gap-2 py-1.5 text-[12.5px] leading-snug">
                <span className="kicker shrink-0" style={{ color: meta?.color }}>{meta?.label ?? n.category}</span>
                <span className="min-w-0 flex-1 text-ink-2">{n.body}</span>
                <span className="shrink-0 font-mono text-[11px] tabular text-ink-3">+{n.upvotes}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default NeighbourReport;
