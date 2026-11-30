"use client";

import { useEffect, useState } from "react";
import Logo from "@/components/logo";
import UserMenu from "@/components/user-menu";
import { Icon, type IconName } from "@/components/ui/icon";
import type { SectionId } from "@/components/sections/context";

const SECTIONS: { id: SectionId; label: string; icon: IconName; blurb: string }[] = [
  { id: "homes", label: "Homes", icon: "home", blurb: "Find by your life" },
  { id: "ledger", label: "Ledger", icon: "receipt", blurb: "What renters pay" },
  { id: "streets", label: "Streets", icon: "newspaper", blurb: "What locals know" },
  { id: "shortlist", label: "Shortlist", icon: "bookmark", blurb: "Decide together" },
];

function editionDate(): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
}

export default function Masthead({
  section,
  onSection,
  shortlistCount,
  onFairCheck,
  onListPlace,
  compact,
}: {
  section: SectionId;
  onSection: (s: SectionId) => void;
  shortlistCount: number;
  onFairCheck: () => void;
  onListPlace: () => void;
  compact: boolean;
}) {
  return (
    <header className="relative z-30 shrink-0 border-b-2 border-ink bg-paper">
      <div className="flex h-[56px] items-center gap-2 px-3 md:gap-4 md:px-5">
        <div className="flex shrink-0 flex-col justify-center">
          <Logo size={compact ? 24 : 26} withWord={!compact} />
          {!compact && (
            <span className="kicker mt-0.5 text-[9px] text-ink-3">The Bengaluru rent paper · {editionDate()}</span>
          )}
        </div>

        <nav aria-label="Sections" className="ml-0 flex min-w-0 flex-1 items-stretch gap-1 self-stretch overflow-x-auto no-scrollbar md:ml-6">
          {SECTIONS.map(s => {
            const on = s.id === section;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => onSection(s.id)}
                aria-current={on ? "page" : undefined}
                className={`group relative flex shrink-0 items-center gap-1.5 px-2 text-[13.5px] font-semibold transition-colors md:px-3 ${on ? "text-ink" : "text-ink-3 hover:text-ink"}`}
              >
                <Icon name={s.icon} size={15} strokeWidth={2} />
                {/* On phones only the active section is labelled, so all four tabs fit. */}
                <span className={on ? "" : "hidden sm:inline"}>{s.label}</span>
                {s.id === "shortlist" && shortlistCount > 0 && (
                  <span className="ml-0.5 rounded-[2px] bg-tomato px-1 font-mono text-[10px] leading-4 text-white">{shortlistCount}</span>
                )}
                <span className={`absolute inset-x-2 bottom-0 h-[3px] transition-colors ${on ? "bg-ink" : "bg-transparent group-hover:bg-rule"}`} />
              </button>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {!compact && (
            <>
              <button
                type="button"
                onClick={onFairCheck}
                className="press lift-sm hidden items-center gap-1.5 rounded-[3px] border-[1.5px] border-ink bg-tomato px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-tomato-deep lg:inline-flex"
              >
                <Icon name="scale" size={15} strokeWidth={2} />
                Is my rent fair?
              </button>
              <button
                type="button"
                onClick={onListPlace}
                className="press lift-sm inline-flex items-center gap-1.5 rounded-[3px] border-[1.5px] border-ink bg-card px-3 py-1.5 text-[13px] font-semibold hover:bg-paper-2"
              >
                <Icon name="housePlus" size={15} strokeWidth={2} />
                <span className="hidden xl:inline">List your place</span>
              </button>
            </>
          )}
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

interface TickerItem {
  locality: string;
  perBed: number;
  vsCity: number;
  n: number;
}

/** Inverted strip under the masthead: paid rent per bed by locality vs the city median. */
export function Ticker() {
  const [data, setData] = useState<{ city: number | null; localities: TickerItem[] } | null>(null);
  useEffect(() => {
    fetch("/api/insights/ticker")
      .then(r => r.json())
      .then(setData)
      .catch(() => {});
  }, []);
  if (!data?.localities?.length) return <div className="h-7 shrink-0 border-b border-[#1b1916] bg-[#1b1916]" />;

  const fmt = (n: number) => (n >= 1000 ? `₹${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : `₹${n}`);
  const items = [...data.localities].sort((a, b) => b.vsCity - a.vsCity);
  const strip = (key: string) => (
    <div key={key} className="flex shrink-0 items-center">
      {items.map(t => (
        <span key={key + t.locality} className="flex items-center gap-1.5 px-4">
          <span className="text-[#f3eee4]/90">{t.locality.toUpperCase()}</span>
          <span className="text-[#f3eee4]">{fmt(t.perBed)}</span>
          <span className={t.vsCity > 3 ? "text-[#ff8a70]" : t.vsCity < -3 ? "text-[#7be3a8]" : "text-[#f3eee4]/60"}>
            {t.vsCity > 0 ? "▲" : t.vsCity < 0 ? "▼" : "■"} {Math.abs(t.vsCity)}%
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div className="group relative flex h-7 shrink-0 items-center overflow-hidden border-b border-[#1b1916] bg-[#1b1916] font-mono text-[11px] font-medium tracking-wide">
      <div className="z-10 flex h-full shrink-0 items-center gap-2 border-r border-white/20 bg-tomato px-3 text-white">
        <span className="font-semibold">RENT INDEX</span>
        <span className="hidden text-white/80 sm:inline">paid / bed · city {data.city ? fmt(data.city) : ""}</span>
      </div>
      <div className="flex animate-ticker group-hover:[animation-play-state:paused]">
        {strip("a")}
        {strip("b")}
      </div>
    </div>
  );
}
