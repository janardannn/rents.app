"use client";

import { useMemo, useState } from "react";
import { Chip, Empty, Kicker } from "@/components/ui/kit";
import { shortRupees } from "@/lib/format";
import { toneColor, type LocalityStat } from "./types";

type Sort = "return" | "rent";

const COLS = "grid grid-cols-[minmax(0,1fr)_46px_46px_52px_40px_24px] items-baseline gap-x-2";

export default function DepositLeague({ rows, loading }: { rows: LocalityStat[]; loading: boolean }) {
  const [sort, setSort] = useState<Sort>("return");

  const sorted = useMemo(() => {
    const r = [...rows];
    if (sort === "rent") return r.sort((a, b) => b.medianRent - a.medianRent);
    return r.sort((a, b) => (b.depositFullPct ?? -1) - (a.depositFullPct ?? -1) || b.n - a.n);
  }, [rows, sort]);

  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <div>
          <Kicker>Deposit league</Kicker>
          <h3 className="font-display text-xl font-semibold leading-tight">Who gives deposits back</h3>
        </div>
        <div className="flex gap-1.5">
          <Chip on={sort === "return"} onClick={() => setSort("return")}>Return</Chip>
          <Chip on={sort === "rent"} onClick={() => setSort("rent")}>Rent</Chip>
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="mt-3">
          <Empty icon="receipt" title={loading ? "Reading the ledger" : "Too few reports here"} body="Areas appear once three renters have reported. Zoom out or pan the map." />
        </div>
      ) : (
        <div className="mt-3 border-y border-rule-strong">
          <div className={`${COLS} border-b border-rule-strong py-1.5`}>
            <span className="kicker text-ink-3">Area</span>
            <span className="kicker text-right text-ink-3">Back</span>
            <span className="kicker text-right text-ink-3">Cut</span>
            <span className="kicker text-right text-ink-3">Rent</span>
            <span className="kicker text-right text-ink-3">Hike</span>
            <span className="kicker text-right text-ink-3">n</span>
          </div>
          {sorted.map(r => (
            <div key={r.locality} className={`${COLS} border-b border-rule py-2 last:border-b-0`}>
              <span className="truncate text-[13px] font-medium">{r.locality}</span>
              <span
                className="text-right font-mono text-[12.5px] font-semibold tabular"
                style={{ color: toneColor(r.depositFullPct, 70, 45) }}
                title={`${r.depositKnown} renters with a known outcome`}
              >
                {r.depositFullPct == null ? "–" : `${Math.round(r.depositFullPct)}%`}
              </span>
              <span className="text-right font-mono text-[12.5px] tabular" style={{ color: toneColor(r.avgDeductionPct, 15, 35, false) }}>
                {r.avgDeductionPct == null ? "–" : `${Math.round(r.avgDeductionPct)}%`}
              </span>
              <span className="text-right font-mono text-[12.5px] tabular">{shortRupees(r.medianRent)}</span>
              <span className="text-right font-mono text-[12.5px] tabular text-ink-2">{r.avgHikePct == null ? "–" : `${Math.round(r.avgHikePct)}%`}</span>
              <span className="text-right font-mono text-[11px] tabular text-ink-3">{r.n}</span>
            </div>
          ))}
        </div>
      )}
      <p className="mt-2 text-[11px] leading-snug text-ink-3">
        Back: share of renters who got the whole deposit. Cut: average share withheld when it wasn&apos;t. Hike: average last rent increase.
      </p>
    </section>
  );
}
