"use client";

import type { LightPreset } from "./atlas-map";
import { Icon, type IconName } from "@/components/ui/icon";

export type LightSetting = "auto" | LightPreset;

const LIGHT_ORDER: LightSetting[] = ["auto", "dawn", "day", "dusk", "night"];
const LIGHT_ICON: Record<LightPreset, IconName> = { dawn: "sunrise", day: "sun", dusk: "sunset", night: "moon" };

function RailButton({
  icon,
  label,
  active,
  onClick,
}: {
  icon: IconName;
  label: string;
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`group relative grid h-11 w-11 place-items-center rounded-2xl transition ${active ? "bg-coral text-white" : "text-fg-2 hover:bg-white/8 hover:text-fg"}`}
    >
      <Icon name={icon} size={19} />
      <span className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-fg opacity-0 shadow-lg transition group-hover:opacity-100">
        {label}
      </span>
    </button>
  );
}

export default function MapControls({
  light,
  resolvedLight,
  onLight,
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
  light: LightSetting;
  resolvedLight: LightPreset;
  onLight: (l: LightSetting) => void;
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
  const next = LIGHT_ORDER[(LIGHT_ORDER.indexOf(light) + 1) % LIGHT_ORDER.length];
  return (
    <div className="glass fixed z-20 flex flex-col gap-1 rounded-[22px] p-1.5 transition-[right] duration-500" style={style}>
      <RailButton
        icon={LIGHT_ICON[resolvedLight]}
        label={light === "auto" ? `Light: live Bengaluru time (${resolvedLight})` : `Light: ${light}. Next: ${next}`}
        onClick={() => onLight(next)}
      />
      <RailButton icon="cube" label={pitched ? "Flat map" : "3D city"} active={pitched} onClick={onPitch} />
      <RailButton icon="skyline" label="Rent skyline: median rent per bed" active={skyline} onClick={onSkyline} />
      <RailButton icon="metro" label="Metro stations" active={metro} onClick={onMetro} />
      {canFitZone && <RailButton icon="target" label="Show my whole zone" onClick={onFitZone} />}
    </div>
  );
}

export function SkylineLegend() {
  return (
    <div className="glass pointer-events-none fixed bottom-6 left-1/2 z-20 hidden -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2 text-[11px] text-fg-2 md:flex animate-fade">
      <span className="font-semibold text-fg">Rent skyline</span>
      <span>₹5k</span>
      <span className="h-2 w-40 rounded-full bg-[linear-gradient(90deg,#2dd4bf,#a3e635,#fbbf24,#fb923c,#f43f5e)]" />
      <span>₹25k+ per bed</span>
      <span className="text-fg-3">· taller = pricier</span>
    </div>
  );
}
