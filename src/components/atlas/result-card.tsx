"use client";

import type { Anchor } from "@/lib/anchors";
import { ANCHOR_COLORS } from "@/lib/anchors";
import type { ScoredListing } from "@/lib/life-fit";
import { VERDICT_META } from "@/lib/life-fit";
import { FURNISHING_LABEL, TYPE_LABEL, rupees } from "@/lib/format";
import { STATION_BY_NAME } from "@/lib/metro";
import { METRO_LINE_COLORS } from "@/data/metro-stations";
import { shortlist, useShortlist } from "@/lib/shortlist";

const VERDICT_TOKEN = { great: "var(--color-great)", fair: "var(--color-fair)", high: "var(--color-high)" } as const;

/** Life-fit score as a printed dial: a ruled square with a filled bar. */
export function FitRing({ value, size = 44 }: { value: number; size?: number }) {
  const color = value >= 75 ? "var(--color-great)" : value >= 55 ? "var(--color-fair)" : value >= 40 ? "var(--color-rust)" : "var(--color-ink-3)";
  return (
    <div className="relative shrink-0 border-[1.5px] border-ink bg-card text-center" style={{ width: size, height: size }} title={`Life fit ${value}/100`}>
      <div className="absolute inset-x-0 bottom-0" style={{ height: `${value}%`, background: color, opacity: 0.22 }} />
      <div className="relative flex h-full flex-col items-center justify-center">
        <span className="font-mono font-semibold leading-none tabular" style={{ fontSize: size * 0.36, color }}>
          {value}
        </span>
        {size >= 40 && <span className="kicker mt-0.5 text-[7.5px] text-ink-3">fit</span>}
      </div>
    </div>
  );
}

export function VerdictPill({ l }: { l: ScoredListing }) {
  const v = l.pulse.verdict;
  if (!v || l.pulse.diff === null) return null;
  const color = VERDICT_TOKEN[v];
  const text = v === "fair" ? "fair price" : `${rupees(Math.abs(l.pulse.diff))} ${l.pulse.diff < 0 ? "under" : "over"}`;
  return (
    <span className="inline-flex items-center gap-1 border px-1 font-mono text-[10.5px] font-semibold" style={{ color, borderColor: color }} title={VERDICT_META[v].label}>
      <span className="h-1.5 w-1.5" style={{ background: color }} />
      {text}
    </span>
  );
}

export function MetroBadge({ name, walk }: { name: string | null; walk: number | null }) {
  if (!name || walk == null) return null;
  const st = STATION_BY_NAME.get(name);
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-[11px] text-ink-3">
      <span className="flex gap-[2px]">
        {(st?.lines ?? ["purple"]).map(line => (
          <span key={line} className="h-2 w-2 rounded-full border border-ink" style={{ background: METRO_LINE_COLORS[line] }} />
        ))}
      </span>
      <span className="truncate">
        {walk <= 25 ? (
          <>
            <span className="font-mono tabular">{walk}m</span> walk to {name}
          </>
        ) : (
          <>
            <span className="font-mono tabular">{((walk * 80) / 1.3 / 1000).toFixed(1)}km</span> to {name}
          </>
        )}
      </span>
    </span>
  );
}

export function HeartButton({ id, size = 16, className = "" }: { id: string; size?: number; className?: string }) {
  const saved = useShortlist().includes(id);
  return (
    <button
      type="button"
      onClick={e => {
        e.stopPropagation();
        shortlist.toggle(id);
      }}
      aria-pressed={saved}
      aria-label={saved ? "Remove from shortlist" : "Save to shortlist"}
      title={saved ? "Saved to your shortlist" : "Save to shortlist"}
      className={`grid place-items-center transition-colors ${saved ? "text-tomato" : "text-ink-3 hover:text-ink"} ${className}`}
    >
      <svg width={size} height={size} viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth={2} aria-hidden="true">
        <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      </svg>
    </button>
  );
}

const RULE_MARK: Record<string, string> = { bachelors: "Bachelors", couples: "Couples", non_veg: "Non-veg", pets: "Pets", visitors: "Visitors" };

export default function ResultCard({
  l,
  anchors,
  selected,
  isNew,
  onSelect,
  onHover,
}: {
  l: ScoredListing;
  anchors: Anchor[];
  selected: boolean;
  isNew?: boolean;
  onSelect: () => void;
  onHover: (on: boolean) => void;
}) {
  const meta = [
    l.propertyType === "FLAT" && l.bedrooms ? `${l.bedrooms} BHK` : TYPE_LABEL[l.propertyType],
    FURNISHING_LABEL[l.furnishing]?.replace("-furnished", ""),
    l.area ? `${l.area.toLocaleString("en-IN")} sqft` : null,
  ].filter(Boolean);
  const allows = l.allows ?? [];

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={e => (e.key === "Enter" || e.key === " ") && onSelect()}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className={`group relative flex w-full cursor-pointer gap-3 border-b border-rule px-5 py-3 text-left transition-colors ${selected ? "bg-card" : "hover:bg-paper-2"} ${!l.inZone ? "opacity-55" : ""}`}
    >
      {selected && <span className="absolute inset-y-0 left-0 w-[3px] bg-tomato" />}
      <div className="relative h-[86px] w-[86px] shrink-0 border-[1.5px] border-ink bg-paper-2">
        {l.images?.[0] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.images[0]} alt="" loading="lazy" className="h-full w-full object-cover grayscale-[0.25] transition duration-300 group-hover:grayscale-0" />
        )}
        {isNew && <span className="absolute -left-1.5 -top-1.5 -rotate-6 border-[1.5px] border-ink bg-tomato px-1 font-mono text-[9px] font-bold text-white">NEW</span>}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span className="font-mono text-[17px] font-semibold tabular">{rupees(l.rent)}</span>
              <span className="text-[11px] text-ink-3">/mo</span>
            </div>
            <p className="truncate font-display text-[14px] leading-snug">{l.title}</p>
          </div>
          <div className="flex shrink-0 items-start gap-2">
            {l.fit !== null && <FitRing value={l.fit} size={36} />}
            <HeartButton id={l.id} />
          </div>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <VerdictPill l={l} />
          <span className="text-[11px] text-ink-3">{meta.join(" · ")}</span>
        </div>
        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          {l.commutes.map(c => {
            const i = anchors.findIndex(a => a.id === c.anchorId);
            const color = ANCHOR_COLORS[Math.max(0, i) % ANCHOR_COLORS.length];
            return (
              <span key={c.anchorId} className="inline-flex items-center gap-1 font-mono text-[11px] tabular" style={{ color: c.hi === null ? "var(--color-ink-3)" : color }}>
                <span className="grid h-3.5 w-3.5 place-items-center rounded-full text-[8px] font-bold text-white" style={{ background: c.hi === null ? "var(--color-ink-3)" : color }}>
                  {i + 1}
                </span>
                {c.hi === null ? `>${c.lo}m` : c.lo === 0 ? `<${c.hi}m` : `${c.lo}–${c.hi}m`}
              </span>
            );
          })}
          <MetroBadge name={l.nearestMetroName} walk={l.nearestMetroWalkTime} />
        </div>
        {allows.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-x-2 text-[10.5px] text-ink-3">
            {Object.keys(RULE_MARK).map(k => (
              <span key={k} className={allows.includes(k) ? "text-ink-2" : "line-through decoration-tomato/70"}>
                {RULE_MARK[k]}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
