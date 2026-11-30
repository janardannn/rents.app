"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { Anchor, Route } from "@/lib/anchors";
import { ANCHOR_COLORS, FREQ_META, MODE_META } from "@/lib/anchors";
import type { ScoredListing } from "@/lib/life-fit";
import { VERDICT_META, rentPulse } from "@/lib/life-fit";
import type { ListingDetail } from "@/types/listing";
import { FURNISHING_LABEL, OWNER_LABEL, TYPE_LABEL, availability, km, minutes, relativeDays, rupees, shortRupees } from "@/lib/format";
import { STATION_BY_NAME } from "@/lib/metro";
import { METRO_LINE_COLORS } from "@/data/metro-stations";
import { ALLOW_LABEL, WATER_LABEL } from "@/lib/filters";
import { Icon, KIND_ICON, MODE_ICON } from "@/components/ui/icon";
import { Kicker, Stamp, Spinner, clientKey } from "@/components/ui/kit";
import { NeighbourReport } from "@/components/sections/ledger/neighbours";
import { FitRing, HeartButton } from "./result-card";

const VERDICT_TOKEN = { great: "var(--color-great)", fair: "var(--color-fair)", high: "var(--color-high)" } as const;

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t-2 border-ink px-5 py-4">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="kicker text-ink">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Row({ k, v, strong }: { k: React.ReactNode; v: React.ReactNode; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 border-b border-dashed border-rule py-1.5 text-sm ${strong ? "font-semibold" : ""}`}>
      <dt className="text-ink-2">{k}</dt>
      <dd className="text-right font-mono tabular">{v}</dd>
    </div>
  );
}

function PulseBar({ d }: { d: ListingDetail }) {
  const { p10, p25, median, p75, p90, n } = d.comps;
  const pulse = rentPulse(d.rent, median, n);
  if (!median || n < 3 || p10 == null || p90 == null || p25 == null || p75 == null) {
    return <p className="text-sm text-ink-3">Not enough similar listings within 3 km to judge this rent yet.</p>;
  }
  const lo = Math.min(p10, d.rent) * 0.92;
  const hi = Math.max(p90, d.rent) * 1.08;
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const color = pulse.verdict ? VERDICT_TOKEN[pulse.verdict] : "var(--color-ink)";
  const what = d.propertyType === "FLAT" && d.bedrooms ? `${d.bedrooms} BHK flats` : d.propertyType === "PG" ? "PGs" : "shared rooms";
  return (
    <div>
      <p className="font-display text-[21px] font-semibold leading-snug">
        {pulse.diff! < 0 ? (
          <>
            <span style={{ color }}>{rupees(-pulse.diff!)} less</span> than similar homes nearby.
          </>
        ) : pulse.diff! > 0 ? (
          <>
            <span style={{ color }}>{rupees(pulse.diff!)} more</span> than similar homes nearby.
          </>
        ) : (
          <>Right at the area median.</>
        )}
      </p>
      <div className="relative mb-2 mt-8 h-3 border-[1.5px] border-ink bg-card">
        <div className="absolute inset-y-0 bg-paper-2" style={{ left: pos(p25), width: `calc(${pos(p75)} - ${pos(p25)})`, backgroundImage: "repeating-linear-gradient(45deg, var(--color-rule) 0 1px, transparent 1px 5px)" }} />
        <div className="absolute -top-1.5 h-5 w-[2px] bg-ink" style={{ left: pos(median) }} />
        <div className="absolute -top-6 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-ink-2" style={{ left: pos(median) }}>
          median {shortRupees(median)}
        </div>
        <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 border-2 border-ink" style={{ left: pos(d.rent), background: color }} title={`This home: ${rupees(d.rent)}`} />
      </div>
      <div className="flex justify-between font-mono text-[10px] tabular text-ink-3">
        <span>{shortRupees(p10)}</span>
        <span>{shortRupees(p90)}</span>
      </div>
      <p className="mt-2 text-xs text-ink-3">Compared with {n} {what} within 3 km; the hatched band is the middle half of the market.</p>
    </div>
  );
}

const ELECTRICITY: Record<number, number> = { 1: 900, 2: 1500, 3: 2200, 4: 3000 };
const WATER_COST: Record<string, number> = { CAUVERY: 300, BOREWELL: 250, MIXED: 650, TANKER: 1800 };

function negotiationMessage(d: ListingDetail): string | null {
  const { median, n } = d.comps;
  if (!median || n < 3) return null;
  const first = d.ownerName?.split(" ")[0] ?? "there";
  const what = d.propertyType === "FLAT" && d.bedrooms ? `${d.bedrooms} BHK flats` : d.propertyType === "PG" ? "PGs" : "shared rooms";
  const days = Math.max(1, Math.round((Date.now() - new Date(d.createdAt).getTime()) / 86400000));
  const pulse = rentPulse(d.rent, median, n);
  const round = (x: number) => Math.round(x / 500) * 500;
  const months = d.deposit ? Math.round(d.deposit / d.rent) : 0;
  const lines = [`Hi ${first}, I'm interested in "${d.title}".`];
  lines.push(`Similar ${what} within 3 km go for about ${rupees(median)} a month (median of ${n} on rents.app)${days >= 10 ? `, and yours has been up for ${days} days` : ""}.`);
  if (pulse.verdict === "high") lines.push(`Would you consider ${rupees(round(Math.max(median, d.rent * 0.9)))} per month?`);
  else if (pulse.verdict === "fair") lines.push(`Would you consider ${rupees(round(d.rent * 0.95))} per month if I sign for 11 months?`);
  if (months >= 6) lines.push(`Could we also keep the deposit at ${Math.min(4, months - 2)} months' rent instead of ${months}?`);
  else if (pulse.verdict === "great" && months >= 3) lines.push(`The rent is fair. Could we do a ${months - 1}-month deposit?`);
  lines.push("I can move in soon. Thanks!");
  return lines.join(" ");
}

export default function ListingDrawer({
  listingId,
  scored,
  anchors,
  routes,
  bestHours,
  hour,
  onClose,
  onLoaded,
}: {
  listingId: string | null;
  scored: ScoredListing | null;
  anchors: Anchor[];
  routes: Route[];
  bestHours: number | null;
  hour: number;
  onClose: () => void;
  onLoaded: (d: ListingDetail) => void;
}) {
  const [detail, setDetail] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [missing, setMissing] = useState(false);
  const [img, setImg] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [cabs, setCabs] = useState(false);
  const [flagged, setFlagged] = useState<string | null>(null);

  useEffect(() => {
    if (!listingId) {
      setDetail(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setMissing(false);
    setImg(0);
    setFlagged(null);
    fetch(`/api/listings/${listingId}`, { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: ListingDetail) => {
        setDetail(d);
        onLoaded(d);
      })
      .catch(e => {
        if ((e as Error)?.name !== "AbortError") setMissing(true);
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingId]);

  const images = detail?.images ?? [];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (lightbox) {
        if (e.key === "Escape") setLightbox(false);
        if (e.key === "ArrowLeft") setImg(i => (i - 1 + images.length) % images.length);
        if (e.key === "ArrowRight") setImg(i => (i + 1) % images.length);
      } else if (e.key === "Escape" && listingId) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, images.length, listingId, onClose]);

  const copy = (key: string, text: string) =>
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(key);
      setTimeout(() => setCopied(c => (c === key ? null : c)), 2200);
    });

  const flag = async (kind: "RENTED" | "FAKE" | "BROKER") => {
    if (!detail) return;
    const res = await fetch(`/api/listings/${detail.id}/flag`, { method: "POST", headers: { "Content-Type": "application/json", "x-client-key": clientKey() }, body: JSON.stringify({ kind }) });
    if (res.ok) {
      const { flags } = await res.json();
      setDetail(d => (d ? { ...d, flags } : d));
      setFlagged(kind);
    }
  };

  const d = detail;
  const routeFor = (id: string) => routes.find(r => r.anchorId === id);

  const cost = useMemo(() => {
    if (!d) return null;
    const electricity = d.propertyType === "PG" ? 0 : d.propertyType === "SHARED" ? 600 : ELECTRICITY[Math.min(4, d.bedrooms ?? 1)] ?? 1500;
    const water = d.propertyType === "PG" ? 0 : WATER_COST[d.waterSource ?? "MIXED"] ?? 600;
    const internet = (d.amenities ?? []).some(a => /wifi/i.test(a)) ? 0 : 700;
    let commute = 0;
    for (const a of anchors) {
      const r = routeFor(a.id);
      if (!r || a.mode !== "drive") continue;
      commute += (r.meters / 1000) * 2 * FREQ_META[a.freq].perWeek * 4.33 * (cabs ? 18 : 6);
    }
    commute = Math.round(commute / 50) * 50;
    const total = d.rent + (d.maintenance ?? 0) + electricity + water + internet + commute;
    return { electricity, water, internet, commute, total };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d, anchors, routes, cabs]);

  const hours = anchors.length
    ? anchors.reduce((h, a) => {
        const r = routeFor(a.id);
        const est = scored?.commutes.find(c => c.anchorId === a.id)?.est ?? a.minutes * 1.5;
        return h + (2 * (r ? r.minutes : est) * FREQ_META[a.freq].perWeek * 4.33) / 60;
      }, 0)
    : null;

  const open = !!listingId;
  const moveIn = d ? d.rent + (d.deposit ?? 0) + (d.maintenance ?? 0) : 0;
  const station = d?.nearestMetroName ? STATION_BY_NAME.get(d.nearestMetroName) : undefined;
  const callbackUrl = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";
  const message = d ? negotiationMessage(d) : null;
  const pulse = d ? rentPulse(d.rent, d.comps.median, d.comps.n) : null;
  const hourLabel = `${hour % 12 === 0 ? 12 : Math.floor(hour % 12)}${hour % 1 ? ":30" : ""} ${hour >= 12 ? "PM" : "AM"}`;

  return (
    <aside
      aria-hidden={!open}
      className={`z-40 flex flex-col overflow-hidden bg-paper transition-transform duration-300 ease-out
        fixed inset-0 md:absolute md:inset-y-0 md:left-auto md:right-0 md:w-[470px] md:border-l-2 md:border-ink
        ${open ? "translate-x-0" : "pointer-events-none translate-x-full"}`}
    >
      {loading && !d ? (
        <div className="grid flex-1 place-items-center">
          <Spinner size={26} />
        </div>
      ) : missing ? (
        <div className="grid flex-1 place-items-center p-8 text-center">
          <div>
            <p className="font-display text-2xl font-semibold">This listing is gone</p>
            <p className="mt-1 text-sm text-ink-3">It may have been rented out or removed.</p>
            <button onClick={onClose} className="press lift-sm mt-4 border-[1.5px] border-ink bg-card px-4 py-2 text-sm font-semibold">
              Back to the map
            </button>
          </div>
        </div>
      ) : d ? (
        <>
          <div className="flex items-center justify-between border-b-2 border-ink bg-paper px-4 py-2">
            <button onClick={onClose} className="flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink">
              <Icon name="x" size={16} /> Close
            </button>
            <div className="flex items-center gap-3">
              <button onClick={() => copy("share", window.location.href)} className="flex items-center gap-1.5 text-xs font-semibold text-ink-2 hover:text-ink">
                <Icon name={copied === "share" ? "check" : "link"} size={14} />
                {copied === "share" ? "Copied, with your places" : "Share"}
              </button>
              <HeartButton id={d.id} size={18} />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto scroll-thin">
            {/* Photo */}
            <div className="relative mx-5 mt-4 h-60 border-[1.5px] border-ink bg-paper-2 lift-sm">
              {images.length > 0 && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={images[img]} alt={d.title} onClick={() => setLightbox(true)} className="h-full w-full cursor-zoom-in object-cover" />
              )}
              {images.length > 1 && (
                <>
                  <button onClick={() => setImg(i => (i - 1 + images.length) % images.length)} aria-label="Previous photo" className="absolute left-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center border-[1.5px] border-ink bg-card hover:bg-paper-2">
                    <Icon name="left" size={16} />
                  </button>
                  <button onClick={() => setImg(i => (i + 1) % images.length)} aria-label="Next photo" className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center border-[1.5px] border-ink bg-card hover:bg-paper-2">
                    <Icon name="right" size={16} />
                  </button>
                  <span className="absolute bottom-2 right-2 border border-ink bg-card px-1.5 font-mono text-[10px]">
                    {img + 1}/{images.length}
                  </span>
                </>
              )}
            </div>

            {/* Headline */}
            <div className="px-5 pb-4 pt-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Kicker>{TYPE_LABEL[d.propertyType]}</Kicker>
                {d.ownerType && <span className="kicker text-ink-3">· {OWNER_LABEL[d.ownerType]}{d.ownerType === "INDIVIDUAL" ? ", no brokerage" : ""}</span>}
                <span className="kicker text-ink-3">· listed {relativeDays(d.createdAt)}</span>
              </div>
              <h2 className="mt-1 font-display text-[28px] font-semibold leading-[1.05] tracking-[-0.015em]">{d.title}</h2>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-2">
                <Icon name="pin" size={14} className="shrink-0 text-ink-3" />
                <span className="truncate">{d.address}</span>
              </p>
              <div className="mt-4 flex items-end justify-between gap-3 border-t border-rule pt-3">
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-mono text-[32px] font-semibold leading-none tabular">{rupees(d.rent)}</span>
                    <span className="text-sm text-ink-3">/ month</span>
                  </div>
                  {pulse?.verdict && (
                    <div className="mt-2">
                      <Stamp color={VERDICT_TOKEN[pulse.verdict]}>{VERDICT_META[pulse.verdict].label}</Stamp>
                    </div>
                  )}
                </div>
                {scored?.fit != null && <FitRing value={scored.fit} size={58} />}
              </div>
              {(d.flags?.RENTED ?? 0) + (d.flags?.FAKE ?? 0) + (d.flags?.BROKER ?? 0) > 0 && (
                <div className="mt-3 flex items-start gap-2 border-[1.5px] border-tomato bg-card p-2.5 text-[13px] text-ink">
                  <Icon name="flag" size={15} className="mt-0.5 shrink-0 text-tomato" />
                  <span>
                    {[
                      d.flags.RENTED ? `${d.flags.RENTED} renter${d.flags.RENTED > 1 ? "s say" : " says"} it's already rented` : null,
                      d.flags.FAKE ? `${d.flags.FAKE} flagged it as fake` : null,
                      d.flags.BROKER ? `${d.flags.BROKER} say${d.flags.BROKER > 1 ? "" : "s"} a broker is posing as the owner` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    . Call before you visit.
                  </span>
                </div>
              )}
            </div>

            <Section title="The facts">
              <dl>
                <Row k="Size" v={d.propertyType === "FLAT" && d.bedrooms ? `${d.bedrooms} BHK` : TYPE_LABEL[d.propertyType]} />
                {d.area ? <Row k="Area" v={`${d.area.toLocaleString("en-IN")} sqft · ${rupees(Math.round(d.rent / d.area))}/sqft`} /> : null}
                {d.floor != null && <Row k="Floor" v={`${d.floor === 0 ? "Ground" : d.floor}${d.totalFloors ? ` of ${d.totalFloors}` : ""}`} />}
                <Row k="Furnishing" v={FURNISHING_LABEL[d.furnishing]} />
                {d.bathrooms ? <Row k="Bathrooms" v={d.bathrooms} /> : null}
                <Row k="Move in" v={availability(d.availableFrom)} />
                {d.waterSource && <Row k="Water" v={WATER_LABEL[d.waterSource] ?? d.waterSource} />}
                {d.powerBackup && <Row k="Power backup" v={d.powerBackup === "FULL" ? "Full" : d.powerBackup === "PARTIAL" ? "Partial" : "None"} />}
                {d.pgGender && <Row k="PG for" v={d.pgGender === "FEMALE" ? "Women" : d.pgGender === "MALE" ? "Men" : "Anyone"} />}
              </dl>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {Object.keys(ALLOW_LABEL).map(k => {
                  const ok = (d.allows ?? []).includes(k);
                  return (
                    <span key={k} className={`inline-flex items-center gap-1 border px-1.5 py-0.5 text-[11px] font-semibold ${ok ? "border-ink text-ink" : "border-rule text-ink-3 line-through"}`}>
                      <Icon name={ok ? "check" : "x"} size={11} strokeWidth={2.4} />
                      {ALLOW_LABEL[k]}
                    </span>
                  );
                })}
              </div>
            </Section>

            {anchors.length > 0 && (
              <Section title={`Your commute · weekday ${hourLabel}`} aside={<span className="font-mono text-[10px] text-ink-3">{routes.length ? "live routes" : "estimating…"}</span>}>
                <ul>
                  {anchors.map((a, i) => {
                    const r = routeFor(a.id);
                    const est = scored?.commutes.find(c => c.anchorId === a.id);
                    const mins = r?.minutes ?? est?.est ?? null;
                    const over = mins !== null && mins > a.minutes;
                    return (
                      <li key={a.id} className="flex items-center gap-3 border-b border-dashed border-rule py-2">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-[13px] font-bold text-white" style={{ background: ANCHOR_COLORS[i % ANCHOR_COLORS.length] }}>
                          {i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 truncate text-sm font-semibold">
                            <Icon name={KIND_ICON[a.kind]} size={13} className="text-ink-3" />
                            {a.label}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-ink-3">
                            <Icon name={MODE_ICON[a.mode]} size={12} />
                            {MODE_META[a.mode].verb}
                            {r && <> · {km(r.meters)}</>}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`font-mono text-base font-semibold tabular ${over ? "text-tomato" : ""}`}>{mins === null ? `>${a.minutes}m` : `${r ? "" : "~"}${minutes(mins)}`}</div>
                          {over && <div className="text-[10px] text-tomato">over your {a.minutes} min limit</div>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {hours !== null && (
                  <p className="mt-3 border-l-[3px] border-tomato pl-3 text-sm leading-snug text-ink-2">
                    Living here costs about <span className="font-mono font-semibold text-ink">{Math.round(hours)} hours a month</span> on the road.
                    {bestHours !== null && hours - bestHours >= 2 && <span className="text-ink-3"> The best-fit home in your zone needs about {Math.round(bestHours)}.</span>}
                  </p>
                )}
              </Section>
            )}

            {cost && (
              <Section
                title="What it really costs"
                aside={
                  anchors.some(a => a.mode === "drive") ? (
                    <button onClick={() => setCabs(c => !c)} className="text-[11px] font-semibold text-ink-2 underline-offset-2 hover:underline">
                      {cabs ? "I'll use cabs ✓" : "I drive myself ✓"}
                    </button>
                  ) : undefined
                }
              >
                <dl>
                  <Row k="Rent" v={rupees(d.rent)} />
                  <Row k="Maintenance" v={d.maintenance ? rupees(d.maintenance) : "included"} />
                  <Row k="Electricity (est.)" v={cost.electricity ? rupees(cost.electricity) : "usually included"} />
                  <Row k={`Water (est., ${WATER_LABEL[d.waterSource ?? ""] ?? "mixed"})`} v={cost.water ? rupees(cost.water) : "included"} />
                  <Row k="Internet (est.)" v={cost.internet ? rupees(cost.internet) : "included"} />
                  {cost.commute > 0 && <Row k={cabs ? "Cabs to your places (est.)" : "Fuel to your places (est.)"} v={rupees(cost.commute)} />}
                  <Row k="True monthly cost" v={rupees(cost.total)} strong />
                </dl>
                <div className="mt-3 flex items-center justify-between border-[1.5px] border-ink bg-card px-3 py-2">
                  <span className="text-sm text-ink-2">
                    Cash to move in
                    {d.deposit ? <span className="text-ink-3"> · deposit {Math.round(d.deposit / d.rent)}× rent</span> : null}
                  </span>
                  <span className="font-mono text-base font-semibold tabular">{rupees(moveIn)}</span>
                </div>
              </Section>
            )}

            <Section title="Is the rent fair?">
              <PulseBar d={d} />
              {message && (
                <div className="mt-4 border-[1.5px] border-dashed border-ink bg-card p-3">
                  <Kicker>Negotiate with numbers</Kicker>
                  <p className="mt-1.5 font-display text-[14px] italic leading-relaxed text-ink-2">&ldquo;{message}&rdquo;</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button onClick={() => copy("msg", message)} className="press lift-sm inline-flex items-center gap-1.5 border-[1.5px] border-ink bg-card px-2.5 py-1 text-xs font-semibold">
                      <Icon name={copied === "msg" ? "check" : "copy"} size={13} />
                      {copied === "msg" ? "Copied" : "Copy message"}
                    </button>
                    {d.ownerPhone && (
                      <a
                        href={`https://wa.me/91${d.ownerPhone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(message)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="press lift-sm inline-flex items-center gap-1.5 border-[1.5px] border-ink bg-ink px-2.5 py-1 text-xs font-semibold text-paper"
                      >
                        <Icon name="send" size={13} />
                        Send on WhatsApp
                      </a>
                    )}
                  </div>
                </div>
              )}
            </Section>

            <Section title="What the neighbours say">
              <NeighbourReport listingId={d.id} />
            </Section>

            {d.nearestMetroName && d.nearestMetroWalkTime != null && (
              <Section title="Metro">
                <div className="flex items-center gap-3">
                  <Icon name="metro" size={22} className="shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{d.nearestMetroName}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-3">
                      {(station?.lines ?? []).map(l => (
                        <span key={l} className="inline-flex items-center gap-1 capitalize">
                          <span className="h-2 w-2 rounded-full border border-ink" style={{ background: METRO_LINE_COLORS[l] }} />
                          {l} line
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right font-mono">
                    {d.nearestMetroWalkTime <= 25 ? (
                      <>
                        <div className="text-base font-semibold tabular">{d.nearestMetroWalkTime} min</div>
                        <div className="text-[10px] text-ink-3">walk{d.nearestMetroDistance ? ` · ${km(d.nearestMetroDistance)}` : ""}</div>
                      </>
                    ) : (
                      <>
                        <div className="text-base font-semibold tabular">{d.nearestMetroDistance ? km(d.nearestMetroDistance) : "far"}</div>
                        <div className="text-[10px] text-ink-3">too far to walk</div>
                      </>
                    )}
                  </div>
                </div>
              </Section>
            )}

            {d.amenities?.length > 0 && (
              <Section title="Amenities">
                <p className="text-sm leading-relaxed text-ink-2">{d.amenities.join(" · ")}</p>
              </Section>
            )}

            {d.description && (
              <Section title="From the lister">
                <p className="whitespace-pre-line font-display text-[15px] leading-relaxed text-ink-2">{d.description}</p>
              </Section>
            )}

            <Section title="Keep listings honest">
              {flagged ? (
                <p className="text-sm text-ink-2">Thanks. Other renters will see your report.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {([["RENTED", "Already rented"], ["FAKE", "Looks fake"], ["BROKER", "Broker posing as owner"]] as const).map(([k, label]) => (
                    <button key={k} onClick={() => flag(k)} className="inline-flex items-center gap-1.5 border border-rule bg-card px-2 py-1 text-xs font-semibold text-ink-2 hover:border-ink hover:text-ink">
                      <Icon name="flag" size={12} />
                      {label}
                      {d.flags?.[k] ? <span className="font-mono text-tomato">{d.flags[k]}</span> : null}
                    </button>
                  ))}
                </div>
              )}
            </Section>
          </div>

          {/* Contact */}
          <div className="border-t-2 border-ink bg-paper px-4 py-3">
            <div className="mb-2.5 flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center border-[1.5px] border-ink bg-card font-display text-sm font-semibold">{d.ownerName?.[0]?.toUpperCase() ?? "?"}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{d.ownerName}</div>
                <div className="text-[11px] text-ink-3">{d.ownerType ? OWNER_LABEL[d.ownerType] : "Lister"}</div>
              </div>
            </div>
            {d.contactLocked ? (
              <Link href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`} className="press lift-sm flex w-full items-center justify-center gap-2 border-[1.5px] border-ink bg-tomato py-2.5 text-sm font-semibold text-white">
                <Icon name="lock" size={15} />
                Sign in to see the number
              </Link>
            ) : d.ownerPhone ? (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/91${d.ownerPhone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(`Hi, I'm interested in "${d.title}" on rents.app`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press lift-sm flex items-center justify-center gap-2 border-[1.5px] border-ink bg-ink py-2.5 text-sm font-semibold text-paper"
                >
                  <Icon name="chat" size={15} />
                  WhatsApp
                </a>
                <a href={`tel:${d.ownerPhone}`} className="press lift-sm flex items-center justify-center gap-2 border-[1.5px] border-ink bg-card py-2.5 text-sm font-semibold">
                  <Icon name="phone" size={15} />
                  Call
                </a>
              </div>
            ) : (
              <p className="text-center text-sm text-ink-3">The lister hasn&apos;t shared a number.</p>
            )}
          </div>

          {lightbox &&
            images.length > 0 &&
            createPortal(
              <div className="fixed inset-0 z-[100] grid place-items-center bg-[#1b1916]/95 animate-fade" onClick={() => setLightbox(false)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={images[img]} alt={d.title} className="max-h-[88vh] max-w-[92vw] border-4 border-[#fbf8f2] object-contain" onClick={e => e.stopPropagation()} />
                <button onClick={() => setLightbox(false)} aria-label="Close photos" className="absolute right-5 top-5 grid h-10 w-10 place-items-center border-2 border-[#fbf8f2] text-[#fbf8f2]">
                  <Icon name="x" size={18} />
                </button>
              </div>,
              document.body,
            )}
        </>
      ) : null}
    </aside>
  );
}
