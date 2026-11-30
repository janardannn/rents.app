"use client";

import { useEffect, useRef } from "react";
import { Icon, type IconName } from "@/components/ui/icon";

function RailButton({ icon, label, active, onClick }: { icon: IconName; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={label}
      className={`group relative grid h-10 w-10 place-items-center border-b border-rule last:border-b-0 transition-colors ${active ? "bg-ink text-paper" : "bg-card text-ink hover:bg-paper-2"}`}
    >
      <Icon name={icon} size={18} strokeWidth={2} />
      <span className="pointer-events-none absolute right-full mr-2 whitespace-nowrap border-[1.5px] border-ink bg-card px-2 py-1 text-xs font-semibold text-ink opacity-0 lift-sm transition-opacity group-hover:opacity-100">
        {label}
      </span>
    </button>
  );
}

export default function MapRail({
  pitched,
  onPitch,
  skyline,
  onSkyline,
  metro,
  onMetro,
  canFitZone,
  onFitZone,
  style,
}: {
  pitched: boolean;
  onPitch: () => void;
  skyline: boolean;
  onSkyline: () => void;
  metro: boolean;
  onMetro: () => void;
  canFitZone: boolean;
  onFitZone: () => void;
  style?: React.CSSProperties;
}) {
  return (
    <div className="absolute z-20 flex flex-col overflow-hidden border-[1.5px] border-ink lift-sm transition-[right] duration-300" style={style}>
      <RailButton icon="cube" label={pitched ? "Flat map" : "3D city"} active={pitched} onClick={onPitch} />
      <RailButton icon="skyline" label="Rent skyline (median rent per bed)" active={skyline} onClick={onSkyline} />
      <RailButton icon="metro" label="Metro stations" active={metro} onClick={onMetro} />
      {canFitZone && <RailButton icon="target" label="Show my whole zone" onClick={onFitZone} />}
    </div>
  );
}

export function SkylineLegend({ style }: { style?: React.CSSProperties }) {
  return (
    <div className="pointer-events-none absolute z-20 hidden items-center gap-3 border-[1.5px] border-ink bg-card px-3 py-1.5 text-[11px] text-ink-2 lift-sm md:flex animate-fade" style={style}>
      <span className="kicker text-ink">Rent skyline</span>
      <span className="font-mono">₹5k</span>
      <span className="flex h-2.5 w-36 border border-ink">
        {["#0f8b8d", "#6aa84f", "#c98a10", "#d4612a", "#e2492f"].map(c => (
          <span key={c} className="flex-1" style={{ background: c }} />
        ))}
      </span>
      <span className="font-mono">₹25k+ / bed</span>
    </div>
  );
}

export function formatHour(h: number): string {
  const hh = Math.floor(h);
  const mm = h % 1 ? "30" : "00";
  const suffix = hh >= 12 ? "PM" : "AM";
  const twelve = hh % 12 === 0 ? 12 : hh % 12;
  return `${twelve}:${mm} ${suffix}`;
}

/**
 * The weekday clock. Drives depart_at for every drive zone and route, the map's light and
 * the paper/blueprint theme. Play sweeps the day so you can watch your reach breathe.
 */
export function TimeMachine({
  hour,
  onHour,
  playing,
  onPlaying,
  hasDrive,
  reachDelta,
  busy,
  style,
}: {
  hour: number;
  onHour: (h: number) => void;
  playing: boolean;
  onPlaying: (p: boolean) => void;
  hasDrive: boolean;
  /** % change in zone area vs 9 AM (negative = smaller), when known */
  reachDelta: number | null;
  busy: boolean;
  style?: React.CSSProperties;
}) {
  const hourRef = useRef(hour);
  hourRef.current = hour;
  useEffect(() => {
    if (!playing) return;
    const t = window.setInterval(() => {
      const next = hourRef.current + 1;
      if (next > 23) {
        onPlaying(false);
        onHour(9);
      } else onHour(next);
    }, 1400);
    return () => window.clearInterval(t);
  }, [playing, onHour, onPlaying]);

  const fill = ((hour - 6) / 17) * 100;
  const rush = (hour >= 8 && hour <= 10.5) || (hour >= 17 && hour <= 20);
  return (
    <div className="absolute z-20 w-[min(560px,calc(100%-2rem))] border-[1.5px] border-ink bg-card px-4 pb-3 pt-2.5 lift" style={style}>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onPlaying(!playing)}
          aria-label={playing ? "Pause the day" : "Play through the day"}
          className="press grid h-8 w-8 shrink-0 place-items-center border-[1.5px] border-ink bg-ink text-paper"
        >
          <Icon name={playing ? "pause" : "play"} size={14} strokeWidth={2.2} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="kicker text-ink-3">Weekday clock</span>
            {rush && <span className="kicker text-tomato">rush hour</span>}
            {busy && <span className="kicker text-ink-3">· measuring…</span>}
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-lg font-semibold tabular">{formatHour(hour)}</span>
            <span className="truncate text-xs text-ink-2">
              {!hasDrive
                ? "Add a place you drive to and watch traffic reshape your zone."
                : reachDelta === null || Math.abs(reachDelta) < 2
                  ? "Your drive zones at this hour."
                  : reachDelta < 0
                    ? `Your reach is ${Math.abs(reachDelta)}% smaller than at 9 AM.`
                    : `Your reach is ${reachDelta}% bigger than at 9 AM.`}
            </span>
          </div>
        </div>
      </div>
      <input
        type="range"
        className="range mt-2 w-full"
        min={6}
        max={23}
        step={0.5}
        value={hour}
        onChange={e => {
          onPlaying(false);
          onHour(Number(e.target.value));
        }}
        style={{ "--range-fill": `${fill}%` } as React.CSSProperties}
        aria-label="Time of day"
      />
      <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-3">
        {[6, 9, 12, 15, 18, 21, 23].map(h => (
          <button key={h} type="button" onClick={() => onHour(h)} className="hover:text-ink">
            {h === 12 ? "12P" : h > 12 ? `${h - 12}P` : `${h}A`}
          </button>
        ))}
      </div>
    </div>
  );
}
