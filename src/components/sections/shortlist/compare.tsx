"use client";

import { useEffect, useMemo, useState } from "react";
import { Chip, Spinner } from "@/components/ui/kit";
import { ANCHOR_COLORS, fetchContours, type Anchor, type Contour } from "@/lib/anchors";
import { minutes as fmtMin, rupees } from "@/lib/format";
import { VERDICT_META, rentPulse, scoreListing } from "@/lib/life-fit";
import type { ListingResult } from "@/types/listing";
import { useCommutes, verdictColor } from "./data";

const MAX = 4;

interface Cell {
  text: string;
  /** Comparable number (null = not available). */
  n: number | null;
  color?: string;
}

interface RowDef {
  key: string;
  label: string;
  best: "min" | "max" | null;
  color?: string;
  cell: (l: ListingResult) => Cell;
}

const NA: Cell = { text: "–", n: null };

export default function Compare({ homes, anchors }: { homes: ListingResult[]; anchors: Anchor[] }) {
  const [picked, setPicked] = useState<string[]>(() => homes.slice(0, MAX).map(h => h.id));
  const cols = useMemo(() => {
    const keep = picked.filter(id => homes.some(h => h.id === id));
    const ids = keep.length ? keep : homes.slice(0, MAX).map(h => h.id);
    return ids.map(id => homes.find(h => h.id === id)!);
  }, [picked, homes]);

  const commutes = useCommutes(cols, anchors);

  // Isochrones only feed the life-fit score; the row simply stays blank if they fail.
  const [contours, setContours] = useState<Record<string, Contour[] | undefined>>({});
  const anchorKey = anchors.map(a => `${a.id}:${a.mode}:${a.lng},${a.lat}:${a.minutes}`).join("|");
  useEffect(() => {
    let dead = false;
    for (const a of anchors) {
      fetchContours(a)
        .then(c => !dead && setContours(prev => ({ ...prev, [a.id]: c })))
        .catch(() => {});
    }
    return () => {
      dead = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorKey]);

  const fits = useMemo(() => {
    const m: Record<string, number | null> = {};
    for (const l of cols) m[l.id] = anchors.length ? scoreListing(l, anchors, contours).fit : null;
    return m;
  }, [cols, anchors, contours]);

  const toggle = (id: string) =>
    setPicked(p => (p.includes(id) ? (p.length > 1 ? p.filter(x => x !== id) : p) : p.length >= MAX ? p : [...p, id]));

  const rows: RowDef[] = [
    { key: "rent", label: "Rent", best: "min", cell: l => ({ text: rupees(l.rent), n: l.rent }) },
    {
      key: "total",
      label: "Monthly total",
      best: "min",
      cell: l => ({ text: rupees(l.rent + (l.maintenance ?? 0)), n: l.rent + (l.maintenance ?? 0) }),
    },
    {
      key: "deposit",
      label: "Deposit",
      best: "min",
      cell: l =>
        l.deposit == null
          ? NA
          : { text: `${rupees(l.deposit)} (${(l.deposit / l.rent).toFixed(1).replace(/\.0$/, "")} mo)`, n: l.deposit },
    },
    {
      key: "movein",
      label: "Move-in cash",
      best: "min",
      cell: l => {
        const n = (l.deposit ?? 0) + l.rent + (l.maintenance ?? 0);
        return { text: rupees(n), n };
      },
    },
    { key: "area", label: "Area", best: "max", cell: l => (l.area ? { text: `${l.area.toLocaleString("en-IN")} sqft`, n: l.area } : NA) },
    {
      key: "psf",
      label: "Rent per sqft",
      best: "min",
      cell: l => (l.area ? { text: `₹${(l.rent / l.area).toFixed(1)}`, n: l.rent / l.area } : NA),
    },
    {
      key: "verdict",
      label: "Vs area",
      best: "min",
      cell: l => {
        const p = rentPulse(l.rent, l.areaMedian, l.compCount);
        if (!p.verdict || p.delta === null) return NA;
        const pct = Math.round(p.delta * 100);
        return { text: `${VERDICT_META[p.verdict].label} (${pct > 0 ? "+" : ""}${pct}%)`, n: p.delta, color: verdictColor[p.verdict] };
      },
    },
    {
      key: "metro",
      label: "Metro walk",
      best: "min",
      cell: l => (l.nearestMetroWalkTime == null ? NA : { text: `${l.nearestMetroWalkTime} min`, n: l.nearestMetroWalkTime }),
    },
    ...anchors.map<RowDef>((a, i) => ({
      key: `a-${a.id}`,
      label: a.label,
      best: "min",
      color: ANCHOR_COLORS[i % ANCHOR_COLORS.length],
      cell: l => {
        const m = commutes[l.id]?.[a.id];
        return m == null ? (m === undefined ? { text: "…", n: null } : NA) : { text: fmtMin(m), n: m };
      },
    })),
    ...(anchors.length
      ? [
          {
            key: "fit",
            label: "Life fit",
            best: "max",
            cell: l => {
              const f = fits[l.id];
              return f == null ? NA : { text: `${f}/100`, n: f };
            },
          } satisfies RowDef,
        ]
      : []),
  ];

  const pending = anchors.length > 0 && cols.some(l => anchors.some(a => commutes[l.id]?.[a.id] === undefined));

  return (
    <div>
      {homes.length > MAX && (
        <div className="mb-3">
          <p className="kicker mb-1.5 text-ink-3">Pick up to {MAX} homes</p>
          <div className="flex flex-wrap gap-1.5">
            {homes.map(h => (
              <Chip key={h.id} on={cols.some(c => c.id === h.id)} onClick={() => toggle(h.id)}>
                <span className="font-mono tabular">{rupees(h.rent)}</span>
              </Chip>
            ))}
          </div>
        </div>
      )}
      <div className="-mx-5 overflow-x-auto px-5">
        <table className="w-full min-w-[520px] border-collapse text-left text-[13px]">
          <thead>
            <tr className="border-b border-rule-strong align-bottom">
              <th className="w-[92px] pb-2 pr-2" />
              {cols.map(l => (
                <th key={l.id} className="px-1.5 pb-2 align-bottom font-normal">
                  <span className="block h-10 w-full overflow-hidden rounded-[2px] border border-rule bg-paper-2">
                    {l.images[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={l.images[0]} alt="" className="h-full w-full object-cover" loading="lazy" />
                    )}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-xs font-medium leading-tight">{l.title}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(r => {
              const cells = cols.map(r.cell);
              const nums = cells.map(c => c.n).filter((n): n is number => n !== null);
              const best =
                r.best && nums.length > 1 && new Set(nums).size > 1 ? (r.best === "min" ? Math.min(...nums) : Math.max(...nums)) : null;
              return (
                <tr key={r.key} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-2 align-top">
                    <span className="kicker text-ink-3" style={r.color ? { color: r.color } : undefined}>
                      {r.label}
                    </span>
                  </th>
                  {cells.map((c, i) => {
                    const isBest = best !== null && c.n === best;
                    return (
                      <td
                        key={cols[i].id}
                        className={`px-1.5 py-2 align-top font-mono text-xs tabular ${
                          isBest ? "font-semibold underline decoration-forest decoration-2 underline-offset-4" : ""
                        }`}
                        style={c.color ? { color: c.color } : undefined}
                      >
                        {c.text}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 flex items-center gap-2 text-[11px] text-ink-3">
        <span className="font-semibold underline decoration-forest decoration-2 underline-offset-4">Underlined</span> is the best in its row.
        Move-in cash is deposit plus the first month. {pending && <Spinner size={11} />}
      </p>
    </div>
  );
}
