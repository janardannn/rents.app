"use client";

import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { Stamp } from "@/components/ui/kit";
import { ANCHOR_COLORS, type Anchor } from "@/lib/anchors";
import { rupees, minutes as fmtMin } from "@/lib/format";
import { VERDICT_META, rentPulse } from "@/lib/life-fit";
import type { ListingResult } from "@/types/listing";
import { homeMeta, verdictColor } from "./data";

export default function HomeRow({
  home,
  anchors,
  commutes,
  onOpen,
  action,
  children,
}: {
  home: ListingResult;
  anchors: Anchor[];
  commutes?: Record<string, number | null | undefined>;
  onOpen: () => void;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const pulse = rentPulse(home.rent, home.areaMedian, home.compCount);
  return (
    <li className="border-b border-rule py-3">
      <div className="flex gap-3">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 gap-3 text-left" aria-label={`Open ${home.title}`}>
          <span className="flex h-[72px] w-[72px] shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-rule bg-paper-2">
            {home.images[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={home.images[0]} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <Icon name="home" size={22} className="text-ink-3" />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-mono text-[15px] font-semibold tabular">{rupees(home.rent)}</span>
              {pulse.verdict && (
                <Stamp color={verdictColor[pulse.verdict]}>{VERDICT_META[pulse.verdict].label}</Stamp>
              )}
            </span>
            <span className="mt-0.5 block truncate text-[13.5px] font-medium leading-snug">{home.title}</span>
            <span className="block text-xs text-ink-3">{homeMeta(home)}</span>
          </span>
        </button>
        {action}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[84px] text-xs text-ink-2">
        {home.nearestMetroWalkTime != null && (
          <span className="inline-flex items-center gap-1" title={home.nearestMetroName ?? undefined}>
            <Icon name="metro" size={13} className="text-ink-3" />
            <span className="font-mono tabular">{home.nearestMetroWalkTime} min</span> walk
          </span>
        )}
        {anchors.map((a, i) => {
          const m = commutes?.[a.id];
          return (
            <span key={a.id} className="inline-flex items-center gap-1" title={`${a.label} at 9am`}>
              <span className="h-2 w-2 rounded-full" style={{ background: ANCHOR_COLORS[i % ANCHOR_COLORS.length] }} />
              <span className="max-w-[72px] truncate">{a.label}</span>
              <span className="font-mono tabular" style={{ color: ANCHOR_COLORS[i % ANCHOR_COLORS.length] }}>
                {m === undefined ? "…" : m === null ? "–" : fmtMin(m)}
              </span>
            </span>
          );
        })}
      </div>
      {children}
    </li>
  );
}
