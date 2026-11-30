"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SectionHead, clientKey } from "@/components/ui/kit";
import { padBounds } from "@/lib/geo";
import type { SectionCtx } from "../context";
import FairCheck from "./fair-check";
import ReportFeed from "./feed";
import DepositLeague from "./league";
import type { LedgerReport, LocalityStat } from "./types";

export default function LedgerSection({ ctx }: { ctx: SectionCtx }) {
  const [reports, setReports] = useState<LedgerReport[]>([]);
  const [localities, setLocalities] = useState<LocalityStat[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);

  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const bounds = ctx.bounds;
  const key = bounds ? bounds.map(n => n.toFixed(4)).join(",") : "";

  useEffect(() => {
    if (!bounds) return;
    const b = padBounds(bounds, 0.25);
    const ac = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const q = new URLSearchParams({ swLng: String(b[0]), swLat: String(b[1]), neLng: String(b[2]), neLat: String(b[3]), limit: "300" });
        const r = await fetch(`/api/reports?${q}`, { signal: ac.signal, headers: { "x-client-key": clientKey() } });
        if (!r.ok) return;
        const d = await r.json();
        setReports(d.reports ?? []);
        setLocalities(d.localities ?? []);
      } catch {
        /* aborted or offline */
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ac.abort();
    };
    // `key` stands in for `bounds` so a new array with equal values doesn't refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  useEffect(() => {
    ctxRef.current.setLayer("reports", {
      type: "FeatureCollection",
      features: reports.map(r => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [r.lng, r.lat] },
        properties: { id: r.id, outcome: r.depositOutcome, rent: r.rent },
      })),
    });
  }, [reports]);

  useEffect(() => () => ctxRef.current.setLayer("reports", null), []);

  const onFocus = useCallback((r: LedgerReport) => {
    ctxRef.current.setFocusedId(r.id);
    ctxRef.current.flyTo([r.lng, r.lat], 15.5);
  }, []);

  return (
    <div className="space-y-8 px-5 pt-5 pb-10">
      <SectionHead
        kicker="The Ledger"
        title="What Bengaluru actually pays"
        deck="Rent, deposits and what came back, reported anonymously by the people who live here. Nobody else tracks this."
      />
      <FairCheck ctx={ctx} onPosted={() => setVersion(v => v + 1)} />
      <DepositLeague rows={localities} loading={loading} />
      <ReportFeed reports={reports} focusedId={ctx.focusedId} onFocus={onFocus} />
      <p className="border-t border-rule pt-3 text-[11px] leading-snug text-ink-3">
        Includes sample reports seeded for the demo. Reports are anonymous.
      </p>
    </div>
  );
}
