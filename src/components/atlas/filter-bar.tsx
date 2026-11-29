"use client";

import { useEffect, useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import type { Filters, SortKey } from "@/lib/filters";
import { BUDGET_MAX, activeFilterCount } from "@/lib/filters";
import type { Furnishing, OwnerType, PropertyType } from "@/types/listing";
import { shortRupees } from "@/lib/format";
import { Icon } from "@/components/ui/icon";

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition ${on ? "border-fg bg-fg text-ink" : "border-line text-fg-2 hover:border-line-strong hover:text-fg"}`}
    >
      {children}
    </button>
  );
}

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter(x => x !== v) : [...list, v];
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-fg-3">{label}</div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export default function FilterBar({
  filters,
  onChange,
  hasAnchors,
}: {
  filters: Filters;
  onChange: (f: Filters) => void;
  hasAnchors: boolean;
}) {
  const [more, setMore] = useState(false);
  const [budget, setBudget] = useState<[number, number]>([filters.minRent, filters.maxRent]);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const extra = activeFilterCount({ ...filters, types: [] });

  useEffect(() => setBudget([filters.minRent, filters.maxRent]), [filters.minRent, filters.maxRent]);

  const types: [PropertyType, string][] = [["PG", "PG"], ["FLAT", "Flat"], ["SHARED", "Shared room"]];
  const sorts: [SortKey, string][] = [
    ["fit", hasAnchors ? "Best life fit" : "Best value"],
    ["deal", "Biggest deal vs area"],
    ["price_asc", "Rent: low to high"],
    ["price_desc", "Rent: high to low"],
    ["metro", "Closest to metro"],
    ["newest", "Newest"],
  ];

  return (
    <>
      {/* Only this compact header is sticky; a tall expanded panel would otherwise pin itself over the results. */}
      <div className="sticky top-0 z-10 mt-5 space-y-2.5 border-y border-line bg-ink-2/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {types.map(([v, label]) => (
            <Chip key={v} on={filters.types.includes(v)} onClick={() => set({ types: toggle(filters.types, v) })}>
              {label}
            </Chip>
          ))}
          <button
            type="button"
            onClick={() => setMore(m => !m)}
            className={`ml-auto flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${more || extra ? "border-coral/60 text-coral" : "border-line text-fg-2 hover:text-fg"}`}
          >
            <Icon name="sliders" size={13} />
            Filters{extra ? ` · ${extra}` : ""}
          </button>
        </div>

        <div className="flex items-center gap-2">
          <label className="relative flex min-w-0 flex-1 items-center">
            <span className="sr-only">Sort</span>
            <select
              value={filters.sort}
              onChange={e => set({ sort: e.target.value as SortKey })}
              className="w-full appearance-none rounded-xl border border-line bg-transparent py-1.5 pl-3 pr-8 text-xs font-medium text-fg-2 outline-none hover:border-line-strong"
            >
              {sorts.map(([v, label]) => (
                <option key={v} value={v} className="bg-ink-2">
                  {label}
                </option>
              ))}
            </select>
            <Icon name="down" size={14} className="pointer-events-none absolute right-2.5 text-fg-3" />
          </label>
          {hasAnchors && (
            <button
              type="button"
              role="switch"
              aria-checked={filters.zoneOnly}
              onClick={() => set({ zoneOnly: !filters.zoneOnly })}
              className="flex shrink-0 items-center gap-2 rounded-xl border border-line px-2.5 py-1.5 text-xs font-medium text-fg-2 hover:text-fg"
            >
              <span className={`relative h-4 w-7 rounded-full transition ${filters.zoneOnly ? "bg-coral" : "bg-white/15"}`}>
                <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${filters.zoneOnly ? "left-3.5" : "left-0.5"}`} />
              </span>
              Only my zone
            </button>
          )}
        </div>
      </div>
      {more && (
        <div className="mx-4 mt-3 space-y-4 rounded-2xl border border-line bg-white/[0.03] p-3.5 animate-fade">
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-fg-3">Monthly rent</span>
              <span className="text-sm font-semibold tabular text-fg">
                {shortRupees(budget[0])} – {budget[1] >= BUDGET_MAX ? "₹1L+" : shortRupees(budget[1])}
              </span>
            </div>
            <Slider.Root
              className="relative flex h-5 w-full touch-none select-none items-center"
              value={budget}
              min={0}
              max={BUDGET_MAX}
              step={1000}
              minStepsBetweenThumbs={2}
              onValueChange={v => setBudget([v[0], v[1]])}
              onValueCommit={v => set({ minRent: v[0], maxRent: v[1] })}
            >
              <Slider.Track className="relative h-1 grow rounded-full bg-white/10">
                <Slider.Range className="absolute h-full rounded-full bg-coral" />
              </Slider.Track>
              {[0, 1].map(i => (
                <Slider.Thumb
                  key={i}
                  aria-label={i ? "Maximum rent" : "Minimum rent"}
                  className="block h-4 w-4 rounded-full border-[3px] border-coral bg-white shadow focus:outline-none focus-visible:ring-4 focus-visible:ring-coral/30"
                />
              ))}
            </Slider.Root>
          </div>
          <Group label="Flat size">
            {[1, 2, 3, 4].map(n => (
              <Chip key={n} on={filters.bhk.includes(n)} onClick={() => set({ bhk: toggle(filters.bhk, n) })}>
                {n === 4 ? "4+ BHK" : `${n} BHK`}
              </Chip>
            ))}
          </Group>
          <Group label="Furnishing">
            {([["FURNISHED", "Furnished"], ["SEMI_FURNISHED", "Semi"], ["UNFURNISHED", "Unfurnished"]] as [Furnishing, string][]).map(([v, label]) => (
              <Chip key={v} on={filters.furnishing.includes(v)} onClick={() => set({ furnishing: toggle(filters.furnishing, v) })}>
                {label}
              </Chip>
            ))}
          </Group>
          <Group label="Listed by">
            {([["INDIVIDUAL", "Owner (no brokerage)"], ["BROKER", "Broker"]] as [OwnerType, string][]).map(([v, label]) => (
              <Chip key={v} on={filters.owners.includes(v)} onClick={() => set({ owners: toggle(filters.owners, v) })}>
                {label}
              </Chip>
            ))}
          </Group>
          <Group label="Walk to metro">
            {[null, 5, 10, 15].map(n => (
              <Chip key={String(n)} on={filters.metroWalk === n} onClick={() => set({ metroWalk: n })}>
                {n === null ? "Any" : `≤ ${n} min`}
              </Chip>
            ))}
          </Group>
          {extra > 0 && (
            <button
              type="button"
              onClick={() => onChange({ ...filters, furnishing: [], owners: [], bhk: [], minRent: 0, maxRent: BUDGET_MAX, metroWalk: null })}
              className="text-xs font-medium text-fg-3 hover:text-fg"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </>
  );
}
