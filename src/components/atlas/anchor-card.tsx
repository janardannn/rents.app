"use client";

import { useEffect, useState } from "react";
import type { Anchor, AnchorKind, Frequency, TravelMode } from "@/lib/anchors";
import { FREQ_META, KIND_META, MODE_META } from "@/lib/anchors";
import { Icon, KIND_ICON, MODE_ICON, type IconName } from "@/components/ui/icon";
import PlaceSearch, { type PickedPlace } from "./place-search";

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: { value: T; label: string; icon?: IconName }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex border-[1.5px] border-ink">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={on}
            className={`flex flex-1 items-center justify-center gap-1.5 px-2 py-1.5 text-xs font-semibold transition-colors ${i ? "border-l-[1.5px] border-ink" : ""} ${on ? "bg-ink text-paper" : "bg-card text-ink-2 hover:text-ink"}`}
          >
            {o.icon && <Icon name={o.icon} size={13} strokeWidth={2} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function AnchorCard({
  anchor,
  index,
  color,
  reachable,
  onChange,
  onRemove,
}: {
  anchor: Anchor;
  index: number;
  color: string;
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
    <div className="border-b border-rule">
      <button type="button" onClick={() => setOpen(o => !o)} className="flex w-full items-center gap-3 py-3 text-left">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink font-display text-[15px] font-bold text-white"
          style={{ background: color, boxShadow: "2px 2px 0 var(--color-ink)" }}
        >
          {index + 1}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <Icon name={KIND_ICON[anchor.kind]} size={13} className="shrink-0 text-ink-3" />
            <span className="truncate font-display text-[16px] font-semibold leading-tight">{anchor.label}</span>
          </span>
          <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-ink-3">
            <Icon name={MODE_ICON[anchor.mode]} size={12} />
            ≤{mins}m · {FREQ_META[anchor.freq].label.toLowerCase()}
          </span>
        </span>
        {reachable !== null && (
          <span className="shrink-0 text-right">
            <span className="block font-mono text-sm font-semibold tabular">{reachable}</span>
            <span className="kicker block text-[9px] text-ink-3">homes</span>
          </span>
        )}
        <Icon name={open ? "up" : "down"} size={15} className="shrink-0 text-ink-3" />
      </button>

      {open && (
        <div className="space-y-3.5 pb-4 pl-11 animate-fade">
          <label className="block">
            <span className="kicker mb-1 block text-ink-3">Name</span>
            <input
              value={anchor.label}
              onChange={e => onChange({ label: e.target.value.slice(0, 40) })}
              className="w-full border-[1.5px] border-rule bg-card px-2.5 py-1.5 text-sm outline-none focus:border-ink"
            />
          </label>
          <div>
            <div className="mb-2 flex items-baseline justify-between">
              <span className="kicker text-ink-3">Longest trip you&apos;d accept</span>
              <span className="font-mono text-base font-semibold tabular">{mins} min</span>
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
            <span className="kicker mb-1.5 block text-ink-3">Getting there</span>
            <Segmented<TravelMode>
              value={anchor.mode}
              onChange={mode => onChange({ mode })}
              options={(Object.keys(MODE_META) as TravelMode[]).map(m => ({ value: m, label: MODE_META[m].label, icon: MODE_ICON[m] }))}
            />
            {anchor.mode === "drive" && <p className="mt-1.5 text-[11px] text-ink-3">Measured in real traffic at the weekday clock&apos;s time.</p>}
          </div>
          <div>
            <span className="kicker mb-1.5 block text-ink-3">How often</span>
            <Segmented<Frequency>
              value={anchor.freq}
              onChange={freq => onChange({ freq })}
              options={[
                { value: "daily", label: "Weekdays" },
                { value: "often", label: "3× a week" },
                { value: "weekly", label: "Weekly" },
              ]}
            />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-ink-3">Drag its numbered pin on the map to move it.</span>
            <button type="button" onClick={onRemove} className="text-xs font-semibold text-tomato hover:underline">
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
    <div className="my-3 space-y-3 border-[1.5px] border-dashed border-ink bg-card p-3 animate-rise">
      <div className="flex flex-wrap gap-1.5">
        {KIND_ORDER.map(k => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            aria-pressed={k === kind}
            className={`flex items-center gap-1.5 border px-2 py-1 text-xs font-semibold transition-colors ${k === kind ? "border-ink bg-ink text-paper" : "border-rule text-ink-2 hover:border-ink hover:text-ink"}`}
          >
            <Icon name={KIND_ICON[k]} size={12} />
            {KIND_META[k].label}
          </button>
        ))}
      </div>
      <PlaceSearch key={kind} autoFocus placeholder={`${KIND_META[kind].prompt}: search a name or area`} onPick={p => onPlace(kind, p)} />
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => onPickOnMap(kind)} className="flex items-center gap-1.5 text-xs font-semibold text-ink-2 hover:text-ink">
          <Icon name="target" size={14} />
          Or click it on the map
        </button>
        {canCancel && (
          <button type="button" onClick={onCancel} className="text-xs text-ink-3 hover:text-ink">
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
