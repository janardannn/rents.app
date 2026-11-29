"use client";

import { useEffect, useState } from "react";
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
import { Icon, KIND_ICON, MODE_ICON } from "@/components/ui/icon";
import { FitRing } from "./result-card";

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-5 py-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-3">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function PulseBar({ d }: { d: ListingDetail }) {
  const { p10, p25, median, p75, p90, n } = d.comps;
  const pulse = rentPulse(d.rent, median, n);
  if (!median || n < 3 || p10 == null || p90 == null || p25 == null || p75 == null) {
    return <p className="text-sm text-fg-3">Not enough similar listings within 3 km to judge this rent yet.</p>;
  }
  const lo = Math.min(p10, d.rent) * 0.92;
  const hi = Math.max(p90, d.rent) * 1.08;
  const pos = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const meta = pulse.verdict ? VERDICT_META[pulse.verdict] : null;
  const what = d.propertyType === "FLAT" && d.bedrooms ? `${d.bedrooms} BHK flats` : d.propertyType === "PG" ? "PGs" : "shared rooms";

  return (
    <div>
      <p className="font-display text-xl font-semibold leading-snug text-fg">
        {pulse.diff! < 0 ? (
          <>
            <span style={{ color: meta?.color }}>{rupees(-pulse.diff!)} less</span> than similar homes nearby
          </>
        ) : pulse.diff! > 0 ? (
          <>
            <span style={{ color: meta?.color }}>{rupees(pulse.diff!)} more</span> than similar homes nearby
          </>
        ) : (
          <>Right at the area median</>
        )}
      </p>
      <div className="relative mb-2 mt-7 h-2 rounded-full bg-white/[0.06]">
        <div className="absolute inset-y-0 rounded-full bg-white/15" style={{ left: pos(p25), width: `calc(${pos(p75)} - ${pos(p25)})` }} />
        <div className="absolute -top-1 h-4 w-0.5 bg-fg-2" style={{ left: pos(median) }} />
        <div className="absolute -top-6 -translate-x-1/2 whitespace-nowrap text-[10px] text-fg-3" style={{ left: pos(median) }}>
          median {shortRupees(median)}
        </div>
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-ink ring-2 ring-coral"
          style={{ left: pos(d.rent), background: meta?.color ?? "#f75c5f" }}
          title={`This home: ${rupees(d.rent)}`}
        />
      </div>
      <div className="flex justify-between text-[10px] tabular text-fg-3">
        <span>{shortRupees(p10)}</span>
        <span>{shortRupees(p90)}</span>
      </div>
      <p className="mt-2 text-xs text-fg-3">
        Compared with {n} {what} within 3 km. The band is the middle half of the market.
      </p>
    </div>
  );
}

export default function ListingDrawer({
  listingId,
  scored,
  anchors,
  routes,
  bestHours,
  onClose,
  onLoaded,
}: {
  listingId: string | null;
  scored: ScoredListing | null;
  anchors: Anchor[];
  routes: Route[];
  bestHours: number | null;
  onClose: () => void;
  onLoaded: (d: ListingDetail) => void;
}) {
  const [detail, setDetail] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [missing, setMissing] = useState(false);
  const [img, setImg] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!listingId) {
      setDetail(null);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setMissing(false);
    setImg(0);
    fetch(`/api/listings/${listingId}`, { signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: ListingDetail) => {
        setDetail(d);
        onLoaded(d);
      })
      .catch(e => {
        if (e !== undefined && (e as Error)?.name !== "AbortError") setMissing(true);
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
      } else if (e.key === "Escape" && listingId) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox, images.length, listingId, onClose]);

  const share = () => {
    navigator.clipboard?.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    });
  };

  const open = !!listingId;
  const d = detail;
  const routeFor = (id: string) => routes.find(r => r.anchorId === id);
  const exactHours = anchors.length
    ? anchors.reduce((h, a) => {
        const r = routeFor(a.id);
        const est = scored?.commutes.find(c => c.anchorId === a.id)?.est ?? a.minutes * 1.5;
        return h + (2 * (r ? r.minutes : est) * FREQ_META[a.freq].perWeek * 4.33) / 60;
      }, 0)
    : null;
  const moveIn = d ? d.rent + (d.deposit ?? 0) + (d.maintenance ?? 0) : 0;
  const station = d?.nearestMetroName ? STATION_BY_NAME.get(d.nearestMetroName) : undefined;
  const callbackUrl = typeof window !== "undefined" ? window.location.pathname + window.location.search : "/";

  return (
    <aside
      aria-hidden={!open}
      className={`glass fixed z-40 flex flex-col overflow-hidden transition-all duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]
        inset-0 md:inset-auto md:bottom-4 md:right-4 md:top-4 md:w-[440px] md:rounded-[28px]
        ${open ? "translate-x-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0 md:translate-x-[110%] md:translate-y-0"}`}
    >
      {loading && !d ? (
        <div className="grid flex-1 place-items-center">
          <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-white/10 border-t-coral" />
        </div>
      ) : missing ? (
        <div className="grid flex-1 place-items-center p-8 text-center">
          <div>
            <p className="font-display text-xl font-semibold">This listing is gone</p>
            <p className="mt-1 text-sm text-fg-3">It may have been rented out or removed.</p>
            <button onClick={onClose} className="mt-4 rounded-full bg-white/10 px-4 py-2 text-sm hover:bg-white/15">
              Back to the map
            </button>
          </div>
        </div>
      ) : d ? (
        <>
          <div className="flex-1 overflow-y-auto scroll-thin">
            {/* Gallery */}
            <div className="relative h-64 shrink-0 bg-ink-3">
              {images.length > 0 && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={images[img]} alt={d.title} onClick={() => setLightbox(true)} className="h-full w-full cursor-zoom-in object-cover" />
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/10 to-ink/40" />
              <div className="absolute left-4 right-4 top-4 flex items-center justify-between">
                <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-ink/70 text-fg backdrop-blur hover:bg-ink">
                  <Icon name="x" size={17} />
                </button>
                <button onClick={share} className="flex items-center gap-1.5 rounded-full bg-ink/70 px-3 py-2 text-xs font-medium text-fg backdrop-blur hover:bg-ink">
                  <Icon name={copied ? "check" : "link"} size={14} />
                  {copied ? "Link copied, with your places" : "Share"}
                </button>
              </div>
              {images.length > 1 && (
                <>
                  <button
                    onClick={() => setImg(i => (i - 1 + images.length) % images.length)}
                    aria-label="Previous photo"
                    className="absolute left-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-ink/60 backdrop-blur hover:bg-ink"
                  >
                    <Icon name="left" size={16} />
                  </button>
                  <button
                    onClick={() => setImg(i => (i + 1) % images.length)}
                    aria-label="Next photo"
                    className="absolute right-3 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-ink/60 backdrop-blur hover:bg-ink"
                  >
                    <Icon name="right" size={16} />
                  </button>
                  <div className="absolute bottom-24 left-1/2 flex -translate-x-1/2 gap-1.5">
                    {images.map((_, i) => (
                      <span key={i} className={`h-1.5 rounded-full transition-all ${i === img ? "w-5 bg-white" : "w-1.5 bg-white/45"}`} />
                    ))}
                  </div>
                </>
              )}
              <div className="absolute bottom-4 left-5 right-5">
                <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-fg-2">
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 uppercase tracking-wide">{TYPE_LABEL[d.propertyType]}</span>
                  {d.ownerType && <span className="rounded-md bg-white/10 px-1.5 py-0.5">{OWNER_LABEL[d.ownerType]}</span>}
                  <span>listed {relativeDays(d.createdAt)}</span>
                </div>
                <h2 className="font-display text-[22px] font-semibold leading-tight text-fg">{d.title}</h2>
              </div>
            </div>

            {/* Headline numbers */}
            <div className="flex items-end justify-between gap-4 px-5 pb-5 pt-4">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-[34px] font-bold leading-none tabular">{rupees(d.rent)}</span>
                  <span className="text-sm text-fg-3">/ month</span>
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm text-fg-2">
                  <Icon name="pin" size={14} className="text-fg-3" />
                  <span className="truncate">{d.address}</span>
                </p>
              </div>
              {scored?.fit != null && (
                <div className="flex flex-col items-center gap-1">
                  <FitRing value={scored.fit} size={56} />
                  <span className="text-[10px] uppercase tracking-wider text-fg-3">Life fit</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-px border-t border-line bg-line text-center">
              {[
                { k: "Size", v: d.propertyType === "FLAT" && d.bedrooms ? `${d.bedrooms} BHK` : TYPE_LABEL[d.propertyType] },
                { k: "Area", v: d.area ? `${d.area.toLocaleString("en-IN")} sqft` : "—" },
                { k: "Floor", v: d.floor != null ? `${d.floor === 0 ? "G" : d.floor}${d.totalFloors ? ` of ${d.totalFloors}` : ""}` : "—" },
                { k: "Furnishing", v: FURNISHING_LABEL[d.furnishing] },
                { k: "Bathrooms", v: d.bathrooms ?? "—" },
                { k: "Move in", v: availability(d.availableFrom) },
              ].map(x => (
                <div key={x.k} className="bg-ink-2/60 px-2 py-3">
                  <div className="text-[10px] uppercase tracking-wider text-fg-3">{x.k}</div>
                  <div className="mt-0.5 truncate text-[13px] font-medium text-fg">{x.v}</div>
                </div>
              ))}
            </div>

            {anchors.length > 0 && (
              <Section
                title="Your commute"
                aside={exactHours !== null && <span className="text-[11px] text-fg-3">{routes.length ? "live routes, typical traffic" : "estimating…"}</span>}
              >
                <ul className="space-y-2.5">
                  {anchors.map((a, i) => {
                    const r = routeFor(a.id);
                    const est = scored?.commutes.find(c => c.anchorId === a.id);
                    const color = ANCHOR_COLORS[i % ANCHOR_COLORS.length];
                    const mins = r?.minutes ?? est?.est ?? null;
                    const over = mins !== null && mins > a.minutes;
                    return (
                      <li key={a.id} className="flex items-center gap-3">
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink" style={{ background: color }}>
                          <Icon name={KIND_ICON[a.kind]} size={15} strokeWidth={2.2} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-fg">{a.label}</div>
                          <div className="flex items-center gap-1 text-[11px] text-fg-3">
                            <Icon name={MODE_ICON[a.mode]} size={12} />
                            {MODE_META[a.mode].verb}
                            {r && <> · {km(r.meters)}</>}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`font-display text-lg font-semibold tabular ${over ? "text-high" : "text-fg"}`}>
                            {mins === null ? `>${a.minutes} min` : `${r ? "" : "~"}${minutes(mins)}`}
                          </div>
                          {over && <div className="text-[10px] text-high">over your {a.minutes} min limit</div>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {exactHours !== null && (
                  <div className="mt-4 flex items-center gap-3 rounded-2xl bg-white/[0.04] p-3.5">
                    <Icon name="clock" size={20} className="shrink-0 text-coral" />
                    <p className="text-sm leading-snug text-fg-2">
                      Living here costs about{" "}
                      <span className="font-display text-base font-semibold tabular text-fg">{Math.round(exactHours)} hours a month</span> on the road.
                      {bestHours !== null && exactHours - bestHours >= 2 && (
                        <span className="text-fg-3"> The best-fit home in your zone needs about {Math.round(bestHours)}.</span>
                      )}
                    </p>
                  </div>
                )}
              </Section>
            )}

            <Section title="Is the rent fair?">
              <PulseBar d={d} />
            </Section>

            <Section title="Money">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-fg-2">Rent</dt><dd className="tabular">{rupees(d.rent)}</dd></div>
                <div className="flex justify-between"><dt className="text-fg-2">Maintenance</dt><dd className="tabular">{d.maintenance ? rupees(d.maintenance) : "Included"}</dd></div>
                <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>Every month</dt><dd className="tabular">{rupees(d.rent + (d.maintenance ?? 0))}</dd></div>
                {d.deposit ? (
                  <div className="flex justify-between text-fg-2">
                    <dt>Deposit <span className="text-fg-3">({Math.round(d.deposit / d.rent)} months)</span></dt>
                    <dd className="tabular">{rupees(d.deposit)}</dd>
                  </div>
                ) : null}
              </dl>
              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line p-3">
                <Icon name="wallet" size={18} className="shrink-0 text-fg-3" />
                <p className="text-sm text-fg-2">
                  Cash to move in: <span className="font-semibold tabular text-fg">{rupees(moveIn)}</span>
                  <span className="text-fg-3"> (deposit + first month)</span>
                </p>
              </div>
            </Section>

            {d.nearestMetroName && d.nearestMetroWalkTime != null && (
              <Section title="Metro">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/[0.06]">
                    <Icon name="metro" size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{d.nearestMetroName}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-fg-3">
                      {(station?.lines ?? []).map(l => (
                        <span key={l} className="inline-flex items-center gap-1 capitalize">
                          <span className="h-2 w-2 rounded-full" style={{ background: METRO_LINE_COLORS[l] }} />
                          {l} line
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="text-right">
                    {d.nearestMetroWalkTime <= 25 ? (
                      <>
                        <div className="font-display text-lg font-semibold tabular">{d.nearestMetroWalkTime} min</div>
                        <div className="text-[10px] text-fg-3">walk{d.nearestMetroDistance ? ` · ${km(d.nearestMetroDistance)} away` : ""}</div>
                      </>
                    ) : (
                      <>
                        <div className="font-display text-lg font-semibold tabular">{d.nearestMetroDistance ? km(d.nearestMetroDistance) : "Far"}</div>
                        <div className="text-[10px] text-fg-3">too far to walk</div>
                      </>
                    )}
                  </div>
                </div>
              </Section>
            )}

            {d.amenities?.length > 0 && (
              <Section title="Amenities">
                <div className="flex flex-wrap gap-1.5">
                  {d.amenities.map(a => (
                    <span key={a} className="rounded-full border border-line px-2.5 py-1 text-xs text-fg-2">{a}</span>
                  ))}
                </div>
              </Section>
            )}

            {d.description && (
              <Section title="About this place">
                <p className="whitespace-pre-line text-sm leading-relaxed text-fg-2">{d.description}</p>
              </Section>
            )}
          </div>

          {/* Contact */}
          <div className="border-t border-line bg-ink/60 p-4">
            <div className="mb-3 flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-white/10 font-display text-sm font-semibold">
                {d.ownerName?.[0]?.toUpperCase() ?? "?"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{d.ownerName}</div>
                <div className="text-[11px] text-fg-3">{d.ownerType ? OWNER_LABEL[d.ownerType] : "Lister"}{d.ownerType === "INDIVIDUAL" ? " · no brokerage" : ""}</div>
              </div>
            </div>
            {d.contactLocked ? (
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-sm font-semibold text-white transition hover:bg-coral-deep"
              >
                <Icon name="lock" size={16} />
                Sign in to see the number
              </Link>
            ) : d.ownerPhone ? (
              <div className="grid grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/91${d.ownerPhone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(`Hi, I'm interested in "${d.title}" on rents.app`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 rounded-2xl bg-[#25D366] py-3 text-sm font-semibold text-ink transition hover:brightness-110"
                >
                  <Icon name="chat" size={16} />
                  WhatsApp
                </a>
                <a href={`tel:${d.ownerPhone}`} className="flex items-center justify-center gap-2 rounded-2xl bg-white/10 py-3 text-sm font-semibold transition hover:bg-white/15">
                  <Icon name="phone" size={16} />
                  Call
                </a>
              </div>
            ) : (
              <p className="text-center text-sm text-fg-3">The lister hasn&apos;t shared a number.</p>
            )}
          </div>

          {lightbox &&
            images.length > 0 &&
            createPortal(
              <div className="fixed inset-0 z-[100] grid place-items-center bg-black/95 animate-fade" onClick={() => setLightbox(false)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={images[img]} alt={d.title} className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain" onClick={e => e.stopPropagation()} />
                <button onClick={() => setLightbox(false)} aria-label="Close photos" className="absolute right-5 top-5 grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20">
                  <Icon name="x" size={18} />
                </button>
                <span className="absolute bottom-6 text-sm tabular text-white/60">{img + 1} / {images.length}</span>
              </div>,
              document.body,
            )}
        </>
      ) : null}
    </aside>
  );
}
