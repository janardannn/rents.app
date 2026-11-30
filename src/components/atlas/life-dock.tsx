"use client";

import { useEffect, useState } from "react";
import type { Anchor, AnchorKind } from "@/lib/anchors";
import { ANCHOR_COLORS, MAX_ANCHORS } from "@/lib/anchors";
import type { Filters } from "@/lib/filters";
import type { ScoredListing } from "@/lib/life-fit";
import { Icon } from "@/components/ui/icon";
import { Empty, Kicker, Spinner } from "@/components/ui/kit";
import { AnchorCard, AnchorEditor } from "./anchor-card";
import FilterBar from "./filter-bar";
import ResultCard from "./result-card";
import type { PickedPlace } from "./place-search";

export interface DockSummary {
  eyebrow: string;
  title: string;
  body: string;
  tone: "neutral" | "good" | "warn" | "busy";
}

const PAGE = 40;

/** The Homes section: the sentence, your places, filters, ranked homes. */
export default function LifeDock({
  summary,
  anchors,
  reach,
  adding,
  onStartAdding,
  onCancelAdding,
  onAddPlace,
  onPickOnMap,
  onAnchorChange,
  onAnchorRemove,
  filters,
  onFilters,
  hasZones,
  results,
  resultsLabel,
  newIds,
  loading,
  selectedId,
  onSelect,
  onHover,
}: {
  summary: DockSummary;
  anchors: Anchor[];
  reach: Record<string, number>;
  adding: boolean;
  onStartAdding: () => void;
  onCancelAdding: () => void;
  onAddPlace: (kind: AnchorKind, p: PickedPlace) => void;
  onPickOnMap: (kind: AnchorKind) => void;
  onAnchorChange: (id: string, patch: Partial<Anchor>) => void;
  onAnchorRemove: (id: string) => void;
  filters: Filters;
  onFilters: (f: Filters) => void;
  hasZones: boolean;
  results: ScoredListing[];
  resultsLabel: string;
  newIds: Set<string>;
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const [shown, setShown] = useState(PAGE);
  useEffect(() => setShown(PAGE), [results.length, filters.sort]);
  const nextKind: AnchorKind = anchors.some(a => a.kind === "work") ? (anchors.some(a => a.kind === "gym") ? "family" : "gym") : "work";
  const newCount = results.filter(l => newIds.has(l.id)).length;

  return (
    <div className="pb-8">
      <header className="px-5 pb-3 pt-5">
        <div className="flex items-center justify-between">
          <Kicker color={summary.tone === "warn" ? "var(--color-mustard)" : undefined}>{summary.eyebrow}</Kicker>
          {newCount > 0 && <span className="border-[1.5px] border-ink bg-tomato px-1.5 font-mono text-[10px] font-bold text-white">{newCount} NEW SINCE LAST VISIT</span>}
        </div>
        <h2 className="mt-1 font-display text-[30px] font-semibold leading-[1.02] tracking-[-0.02em]">
          {summary.tone === "busy" && <Spinner size={18} />} {summary.title}
        </h2>
        <p className="mt-2 border-t border-rule pt-2 text-[13.5px] leading-relaxed text-ink-2">{summary.body}</p>
      </header>

      <section className="px-5">
        <div className="flex items-baseline justify-between border-b-2 border-ink pb-1">
          <span className="kicker text-ink">Your places</span>
          <span className="font-mono text-[10.5px] text-ink-3">{anchors.length}/{MAX_ANCHORS}</span>
        </div>
        {anchors.map((a, i) => (
          <AnchorCard
            key={a.id}
            anchor={a}
            index={i}
            color={ANCHOR_COLORS[i % ANCHOR_COLORS.length]}
            reachable={hasZones ? reach[a.id] ?? 0 : null}
            onChange={patch => onAnchorChange(a.id, patch)}
            onRemove={() => onAnchorRemove(a.id)}
          />
        ))}
        {adding || anchors.length === 0 ? (
          <AnchorEditor defaultKind={nextKind} onPlace={onAddPlace} onPickOnMap={onPickOnMap} onCancel={onCancelAdding} canCancel={anchors.length > 0} />
        ) : (
          anchors.length < MAX_ANCHORS && (
            <button type="button" onClick={onStartAdding} className="flex w-full items-center gap-2 py-3 text-left text-sm font-semibold text-ink-2 hover:text-ink">
              <span className="grid h-8 w-8 place-items-center rounded-full border-[1.5px] border-dashed border-ink">
                <Icon name="plus" size={15} />
              </span>
              Add another place in your life
            </button>
          )
        )}
      </section>

      <FilterBar filters={filters} onChange={onFilters} hasAnchors={hasZones} />

      <div className="flex items-center justify-between px-5 pb-1 pt-3">
        <span className="kicker text-ink-3">{resultsLabel}</span>
        {loading && <Spinner size={13} />}
      </div>
      {results.length === 0 && !loading ? (
        <div className="px-5 pt-2">
          <Empty
            title="Nothing here yet"
            body={hasZones ? "Allow longer trips, loosen a filter, or switch off “only my zone”." : "Pan the map or loosen a filter."}
          />
        </div>
      ) : (
        <div className="border-t border-rule">
          {results.slice(0, shown).map(l => (
            <ResultCard
              key={l.id}
              l={l}
              anchors={anchors}
              selected={l.id === selectedId}
              isNew={newIds.has(l.id)}
              onSelect={() => onSelect(l.id)}
              onHover={on => onHover(on ? l.id : null)}
            />
          ))}
          {results.length > shown && (
            <div className="px-5 pt-3">
              <button
                type="button"
                onClick={() => setShown(s => s + PAGE)}
                className="press lift-sm w-full border-[1.5px] border-ink bg-card py-2 text-xs font-semibold hover:bg-paper-2"
              >
                Show {Math.min(PAGE, results.length - shown)} more
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
