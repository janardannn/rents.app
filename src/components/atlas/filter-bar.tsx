"use client";

import { useEffect, useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import type { Filters, SortKey } from "@/lib/filters";
import { ALLOWS, ALLOW_LABEL, BUDGET_MAX, WATER, WATER_LABEL, activeFilterCount } from "@/lib/filters";
import type { Furnishing, OwnerType, PropertyType } from "@/types/listing";
import { shortRupees } from "@/lib/format";
import { Icon } from "@/components/ui/icon";
import { Chip } from "@/components/ui/kit";

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter(x => x !== v) : [...list, v];
}

function Group({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="kicker text-ink-3">{label}</span>
        {hint && <span className="text-[10.5px] text-ink-3">{hint}</span>}
      </div>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

export default function FilterBar({ filters, onChange, hasAnchors }: { filters: Filters; onChange: (f: Filters) => void; hasAnchors: boolean }) {
  const [more, setMore] = useState(false);
  const [budget, setBudget] = useState<[number, number]>([filters.minRent, filters.maxRent]);
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch });
  const extra = activeFilterCount({ ...filters, types: [] });

  useEffect(() => setBudget([filters.minRent, filters.maxRent]), [filters.minRent, filters.maxRent]);

  const types: [PropertyType, string][] = [["PG", "PG"], ["FLAT", "Flat"], ["SHARED", "Shared"]];
  const sorts: [SortKey, string][] = [
    ["fit", hasAnchors ? "Best life fit" : "Best value"],
    ["deal", "Biggest deal vs area"],
    ["price_asc", "Rent, low to high"],
    ["price_desc", "Rent, high to low"],
    ["metro", "Closest to metro"],
    ["newest", "Newest"],
  ];

  return (
    <>
      {/* Only this compact header is sticky; a tall expanded panel would otherwise pin itself over the results. */}
      <div className="sticky top-0 z-10 mt-4 space-y-2 border-y-2 border-ink bg-paper px-5 py-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {types.map(([v, label]) => (
            <Chip key={v} on={filters.types.includes(v)} onClick={() => set({ types: toggle(filters.types, v) })}>
              {label}
            </Chip>
          ))}
          <button
            type="button"
            onClick={() => setMore(m => !m)}
            aria-expanded={more}
            className={`ml-auto flex shrink-0 items-center gap-1.5 border px-2.5 py-1 text-xs font-semibold transition-colors ${more || extra ? "border-ink bg-card text-ink" : "border-rule text-ink-2 hover:border-ink hover:text-ink"}`}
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
              className="w-full appearance-none border border-rule bg-card py-1 pl-2.5 pr-7 text-xs font-semibold text-ink outline-none hover:border-ink"
            >
              {sorts.map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <Icon name="down" size={13} className="pointer-events-none absolute right-2 text-ink-3" />
          </label>
          {hasAnchors && (
            <button
              type="button"
              role="switch"
              aria-checked={filters.zoneOnly}
              onClick={() => set({ zoneOnly: !filters.zoneOnly })}
              className="flex shrink-0 items-center gap-2 border border-rule bg-card px-2 py-1 text-xs font-semibold text-ink-2 hover:border-ink hover:text-ink"
            >
              <span className={`relative h-3.5 w-6 border border-ink transition-colors ${filters.zoneOnly ? "bg-ink" : "bg-paper"}`}>
                <span className={`absolute top-[1px] h-2.5 w-2.5 transition-all ${filters.zoneOnly ? "left-[11px] bg-paper" : "left-[1px] bg-ink"}`} />
              </span>
              Only my zone
            </button>
          )}
        </div>
      </div>

      {more && (
        <div className="mx-5 mt-3 space-y-4 border-[1.5px] border-ink bg-card p-3.5 animate-fade">
          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <span className="kicker text-ink-3">Monthly rent</span>
              <span className="font-mono text-sm font-semibold tabular">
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
              <Slider.Track className="relative h-[3px] grow bg-rule">
                <Slider.Range className="absolute h-full bg-ink" />
              </Slider.Track>
              {[0, 1].map(i => (
                <Slider.Thumb
                  key={i}
                  aria-label={i ? "Maximum rent" : "Minimum rent"}
                  className="block h-[18px] w-3.5 border-2 border-ink bg-card shadow-[2px_2px_0_var(--color-ink)] focus:outline-none focus-visible:bg-tomato"
                />
              ))}
            </Slider.Root>
          </div>
          <Group label="Must allow" hint="landlord rules">
            {ALLOWS.map(v => (
              <Chip key={v} on={filters.allows.includes(v)} onClick={() => set({ allows: toggle(filters.allows, v) })}>
                {ALLOW_LABEL[v]}
              </Chip>
            ))}
          </Group>
          <Group label="Water source" hint="tankers get pricey in April–May">
            {WATER.map(v => (
              <Chip key={v} on={filters.water.includes(v)} onClick={() => set({ water: toggle(filters.water, v) })}>
                {WATER_LABEL[v]}
              </Chip>
            ))}
          </Group>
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
            {([["INDIVIDUAL", "Owner · no brokerage"], ["BROKER", "Broker"]] as [OwnerType, string][]).map(([v, label]) => (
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
              onClick={() => onChange({ ...filters, furnishing: [], owners: [], bhk: [], allows: [], water: [], minRent: 0, maxRent: BUDGET_MAX, metroWalk: null })}
              className="text-xs font-semibold text-ink-3 underline-offset-2 hover:text-ink hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </>
  );
}
