"use client";

import { useEffect, useRef, useState } from "react";
import type { Anchor, AnchorKind } from "@/lib/anchors";
import { ANCHOR_COLORS, MAX_ANCHORS } from "@/lib/anchors";
import type { Filters } from "@/lib/filters";
import type { ScoredListing } from "@/lib/life-fit";
import Logo from "@/components/logo";
import { Icon } from "@/components/ui/icon";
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

export default function LifeDock({
  isDesktop,
  expanded,
  onToggleExpanded,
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
  loading,
  selectedId,
  onSelect,
  onHover,
}: {
  isDesktop: boolean;
  expanded: boolean;
  onToggleExpanded: () => void;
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
  loading: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const [shown, setShown] = useState(PAGE);
  const listTop = useRef<HTMLDivElement>(null);
  useEffect(() => setShown(PAGE), [results.length, filters.sort]);

  const nextKind: AnchorKind = anchors.some(a => a.kind === "work") ? (anchors.some(a => a.kind === "gym") ? "family" : "gym") : "work";
  const toneColor = { neutral: "text-fg", good: "text-fg", warn: "text-fair", busy: "text-fg-2" }[summary.tone];

  return (
    <section
      aria-label="Your places and results"
      className={`glass fixed z-30 flex flex-col overflow-hidden transition-[height] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)]
        ${isDesktop ? "bottom-4 left-4 top-4 w-[404px] rounded-[28px]" : `bottom-0 left-0 right-0 rounded-t-[28px] ${expanded ? "h-[84dvh]" : "h-[38dvh]"}`}`}
    >
      {!isDesktop && (
        <button type="button" onClick={onToggleExpanded} aria-label={expanded ? "Collapse panel" : "Expand panel"} className="flex justify-center pb-1 pt-2.5">
          <span className="h-1.5 w-11 rounded-full bg-white/25" />
        </button>
      )}

      <div className="flex-1 overflow-y-auto scroll-thin">
        {/* Header: the interface says what it found, in a sentence */}
        <div className="px-5 pb-4 pt-4 md:pt-5">
          {isDesktop && (
            <div className="mb-5">
              <Logo size={26} />
            </div>
          )}
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-coral">{summary.eyebrow}</p>
          <h2 className={`mt-1.5 font-display text-[26px] font-semibold leading-[1.08] tracking-[-0.02em] ${toneColor}`}>
            {summary.tone === "busy" && <span className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/15 border-t-coral align-middle" />}
            {summary.title}
          </h2>
          <p className="mt-2 text-[13.5px] leading-relaxed text-fg-2">{summary.body}</p>
        </div>

        {/* Places */}
        <div className="space-y-2 px-4">
          {anchors.map((a, i) => (
            <AnchorCard
              key={a.id}
              anchor={a}
              color={ANCHOR_COLORS[i % ANCHOR_COLORS.length]}
              reachable={hasZones ? reach[a.id] ?? 0 : null}
              onChange={patch => onAnchorChange(a.id, patch)}
              onRemove={() => onAnchorRemove(a.id)}
            />
          ))}
          {adding || anchors.length === 0 ? (
            <AnchorEditor
              defaultKind={nextKind}
              onPlace={onAddPlace}
              onPickOnMap={onPickOnMap}
              onCancel={onCancelAdding}
              canCancel={anchors.length > 0}
            />
          ) : (
            anchors.length < MAX_ANCHORS && (
              <button
                type="button"
                onClick={onStartAdding}
                className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line-strong px-4 py-3 text-left text-sm text-fg-2 transition hover:border-coral/60 hover:text-fg"
              >
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white/5">
                  <Icon name="plus" size={17} />
                </span>
                Add another place in your life
              </button>
            )
          )}
        </div>

        {/* Filters + results */}
        <div className="sticky top-0 z-10 mt-5 border-y border-line bg-ink-2/95 px-4 py-3 backdrop-blur" ref={listTop}>
          <FilterBar filters={filters} onChange={onFilters} hasAnchors={hasZones} />
        </div>

        <div className="px-2 pb-6 pt-2">
          <div className="flex items-center justify-between px-2.5 py-2 text-xs text-fg-3">
            <span>{resultsLabel}</span>
            {loading && <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/15 border-t-coral" />}
          </div>
          {results.length === 0 && !loading ? (
            <div className="px-6 py-10 text-center">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white/5 text-fg-3">
                <Icon name="search" size={22} />
              </div>
              <p className="mt-3 text-sm font-medium text-fg-2">Nothing here yet</p>
              <p className="mt-1 text-xs text-fg-3">
                {hasZones ? "Allow longer trips, loosen a filter, or turn off “only my zone”." : "Pan the map or loosen a filter."}
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              {results.slice(0, shown).map(l => (
                <ResultCard
                  key={l.id}
                  l={l}
                  anchors={anchors}
                  selected={l.id === selectedId}
                  onSelect={() => onSelect(l.id)}
                  onHover={on => onHover(on ? l.id : null)}
                />
              ))}
              {results.length > shown && (
                <button
                  type="button"
                  onClick={() => setShown(s => s + PAGE)}
                  className="mx-auto mt-2 block rounded-full border border-line px-4 py-2 text-xs font-medium text-fg-2 hover:text-fg"
                >
                  Show {Math.min(PAGE, results.length - shown)} more
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
