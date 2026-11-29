"use client";

import type { Anchor } from "@/lib/anchors";
import { ANCHOR_COLORS } from "@/lib/anchors";
import type { ScoredListing } from "@/lib/life-fit";
import { VERDICT_META } from "@/lib/life-fit";
import { FURNISHING_LABEL, TYPE_LABEL, rupees } from "@/lib/format";
import { STATION_BY_NAME } from "@/lib/metro";
import { METRO_LINE_COLORS } from "@/data/metro-stations";
import { Icon } from "@/components/ui/icon";

export function FitRing({ value, size = 44 }: { value: number; size?: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  const color = value >= 75 ? "#34d399" : value >= 55 ? "#fbbf24" : value >= 40 ? "#fb923c" : "#847e78";
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} title={`Life fit ${value}/100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={3.5} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * c} ${c}`}
        />
      </svg>
      <span className="absolute font-display text-[13px] font-bold tabular text-fg">{value}</span>
    </div>
  );
}

export function VerdictPill({ l }: { l: ScoredListing }) {
  const v = l.pulse.verdict;
  if (!v || l.pulse.diff === null) return null;
  const meta = VERDICT_META[v];
  const diff = Math.abs(l.pulse.diff);
  const text = v === "fair" ? "Fair price" : `${rupees(diff)} ${l.pulse.diff < 0 ? "under" : "over"}`;
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10.5px] font-semibold" style={{ color: meta.color, background: `${meta.color}1a` }}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.color }} />
      {text}
    </span>
  );
}

export function MetroBadge({ name, walk }: { name: string | null; walk: number | null }) {
  if (!name || walk == null) return null;
  const st = STATION_BY_NAME.get(name);
  return (
    <span className="inline-flex min-w-0 items-center gap-1 text-[11px] text-fg-3">
      <span className="flex -space-x-0.5">
        {(st?.lines ?? ["purple"]).map(line => (
          <span key={line} className="h-2 w-2 rounded-full ring-1 ring-ink" style={{ background: METRO_LINE_COLORS[line] }} />
        ))}
      </span>
      <span className="truncate">
        {walk <= 25 ? (
          <>
            <span className="tabular">{walk}</span> min walk to {name}
          </>
        ) : (
          // Too far to walk: show the distance instead of a silly walking time.
          <>
            <span className="tabular">{((walk * 80) / 1.3 / 1000).toFixed(1)} km</span> to {name} metro
          </>
        )}
      </span>
    </span>
  );
}

export default function ResultCard({
  l,
  anchors,
  selected,
  onSelect,
  onHover,
}: {
  l: ScoredListing;
  anchors: Anchor[];
  selected: boolean;
  onSelect: () => void;
  onHover: (on: boolean) => void;
}) {
  const meta = [
    l.propertyType === "FLAT" && l.bedrooms ? `${l.bedrooms} BHK` : TYPE_LABEL[l.propertyType],
    FURNISHING_LABEL[l.furnishing]?.replace("-furnished", ""),
    l.area ? `${l.area.toLocaleString("en-IN")} sqft` : null,
  ].filter(Boolean);

  return (
    <button
      type="button"
      onClick={onSelect}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      className={`group flex w-full gap-3 rounded-2xl border p-2.5 text-left transition ${selected ? "border-coral/60 bg-coral/[0.08]" : "border-transparent hover:border-line hover:bg-white/[0.03]"} ${!l.inZone ? "opacity-55" : ""}`}
    >
      <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-ink-3">
        {l.images?.[0] && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={l.images[0]} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        )}
        <span className="absolute left-1.5 top-1.5 rounded-md bg-ink/75 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-fg backdrop-blur">
          {TYPE_LABEL[l.propertyType]}
        </span>
      </div>

      <div className="min-w-0 flex-1 py-0.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span className="font-display text-[17px] font-semibold tabular text-fg">{rupees(l.rent)}</span>
              <span className="text-[11px] text-fg-3">/mo</span>
            </div>
            <p className="truncate text-[13px] text-fg-2">{l.title}</p>
          </div>
          {l.fit !== null && <FitRing value={l.fit} size={38} />}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <VerdictPill l={l} />
          <span className="text-[11px] text-fg-3">{meta.join(" · ")}</span>
        </div>
        <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
          {l.commutes.map(c => {
            const i = anchors.findIndex(a => a.id === c.anchorId);
            const color = ANCHOR_COLORS[Math.max(0, i) % ANCHOR_COLORS.length];
            return (
              <span key={c.anchorId} className="inline-flex items-center gap-1 text-[11px] tabular" style={{ color: c.hi === null ? "#847e78" : color }}>
                <Icon name="clock" size={11} />
                {c.hi === null ? `>${c.lo}m` : c.lo === 0 ? `<${c.hi}m` : `${c.lo}–${c.hi}m`}
              </span>
            );
          })}
          <MetroBadge name={l.nearestMetroName} walk={l.nearestMetroWalkTime} />
        </div>
      </div>
    </button>
  );
}
