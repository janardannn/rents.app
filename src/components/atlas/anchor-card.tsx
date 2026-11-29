"use client";

import { useEffect, useState } from "react";
import type { Anchor, AnchorKind, Frequency, TravelMode } from "@/lib/anchors";
import { FREQ_META, KIND_META, MODE_META } from "@/lib/anchors";
import { Icon, KIND_ICON, MODE_ICON } from "@/components/ui/icon";
import PlaceSearch, { type PickedPlace } from "./place-search";

function Segmented<T extends string>({
  value,
  options,
  onChange,
  color,
}: {
  value: T;
  options: { value: T; label: string; icon?: Parameters<typeof Icon>[0]["name"] }[];
  onChange: (v: T) => void;
  color: string;
}) {
  return (
    <div className="flex rounded-xl bg-white/5 p-1">
      {options.map(o => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition ${on ? "text-ink shadow" : "text-fg-2 hover:text-fg"}`}
            style={on ? { background: color } : undefined}
          >
            {o.icon && <Icon name={o.icon} size={14} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function AnchorCard({
  anchor,
  color,
  reachable,
  onChange,
  onRemove,
}: {
  anchor: Anchor;
  color: string;
  /** Homes inside this anchor's limit, of those loaded. */
  reachable: number | null;
  onChange: (patch: Partial<Anchor>) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [mins, setMins] = useState(anchor.minutes);

  useEffect(() => setMins(anchor.minutes), [anchor.minutes]);
  useEffect(() => {
    if (mins === anchor.minutes) return;
    const t = setTimeout(() => onChange({ minutes: mins }), 280);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mins]);

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-line bg-white/[0.03] transition hover:border-line-strong">
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: color }} />
      <button type="button" onClick={() => setOpen(o => !o)} className="flex w-full items-center gap-3 py-3 pl-4 pr-3 text-left">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink" style={{ background: color }}>
          <Icon name={KIND_ICON[anchor.kind]} size={17} strokeWidth={2.2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-fg">{anchor.label}</span>
          <span className="mt-0.5 flex items-center gap-1.5 text-xs text-fg-3">
            <Icon name={MODE_ICON[anchor.mode]} size={13} />
            <span className="tabular">≤ {mins} min</span>
            <span>·</span>
            <span className="truncate">{FREQ_META[anchor.freq].label.toLowerCase()}</span>
          </span>
        </span>
        {reachable !== null && (
          <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[11px] tabular text-fg-2" title="Homes within this limit">
            {reachable}
          </span>
        )}
        <Icon name={open ? "up" : "down"} size={16} className="shrink-0 text-fg-3" />
      </button>

      {open && (
        <div className="space-y-3.5 border-t border-line px-4 pb-4 pt-3.5 animate-fade">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-fg-3">Name</span>
            <input
              value={anchor.label}
              onChange={e => onChange({ label: e.target.value.slice(0, 40) })}
              className="w-full rounded-xl border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:border-line-strong"
            />
          </label>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-[11px] font-medium uppercase tracking-wider text-fg-3">Longest trip you&apos;ll accept</span>
              <span className="font-display text-lg font-semibold tabular text-fg">{mins} min</span>
            </div>
            <input
              type="range"
              className="range w-full"
              min={5}
              max={60}
              step={5}
              value={mins}
              onChange={e => setMins(Number(e.target.value))}
              style={{ "--range-color": color, "--range-fill": `${((mins - 5) / 55) * 100}%` } as React.CSSProperties}
              aria-label="Maximum one-way travel time"
            />
          </div>
          <div>
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-fg-3">Getting there</span>
            <Segmented<TravelMode>
              value={anchor.mode}
              color={color}
              onChange={mode => onChange({ mode })}
              options={(Object.keys(MODE_META) as TravelMode[]).map(m => ({ value: m, label: MODE_META[m].label, icon: MODE_ICON[m] }))}
            />
            {anchor.mode === "drive" && <p className="mt-1.5 text-[11px] text-fg-3">Measured in typical weekday 9 AM traffic, not empty roads.</p>}
          </div>
          <div>
            <span className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-fg-3">How often</span>
            <Segmented<Frequency>
              value={anchor.freq}
              color={color}
              onChange={freq => onChange({ freq })}
              options={[
                { value: "daily", label: "Weekdays" },
                { value: "often", label: "3× a week" },
                { value: "weekly", label: "Weekly" },
              ]}
            />
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-fg-3">Drag the pin on the map to move it.</span>
            <button type="button" onClick={onRemove} className="rounded-lg px-2 py-1 text-xs font-medium text-high hover:bg-high/10">
              Remove
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const KIND_ORDER: AnchorKind[] = ["work", "study", "gym", "family", "partner", "other"];

export function AnchorEditor({
  defaultKind,
  onPlace,
  onPickOnMap,
  onCancel,
  canCancel,
}: {
  defaultKind: AnchorKind;
  onPlace: (kind: AnchorKind, place: PickedPlace) => void;
  onPickOnMap: (kind: AnchorKind) => void;
  onCancel: () => void;
  canCancel: boolean;
}) {
  const [kind, setKind] = useState<AnchorKind>(defaultKind);
  return (
    <div className="space-y-3 rounded-2xl border border-coral/30 bg-coral/[0.06] p-3.5 animate-rise">
      <div className="flex flex-wrap gap-1.5">
        {KIND_ORDER.map(k => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${k === kind ? "border-coral bg-coral text-white" : "border-line text-fg-2 hover:border-line-strong hover:text-fg"}`}
          >
            <Icon name={KIND_ICON[k]} size={13} />
            {KIND_META[k].label}
          </button>
        ))}
      </div>
      <PlaceSearch key={kind} autoFocus placeholder={`${KIND_META[kind].prompt}: search a name or area`} onPick={p => onPlace(kind, p)} />
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onPickOnMap(kind)} className="flex items-center gap-1.5 text-xs font-medium text-fg-2 hover:text-fg">
          <Icon name="target" size={14} />
          Or click it on the map
        </button>
        {canCancel && (
          <button type="button" onClick={onCancel} className="text-xs text-fg-3 hover:text-fg">
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
