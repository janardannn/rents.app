"use client";

import Logo from "@/components/logo";
import { Icon, type IconName } from "@/components/ui/icon";
import { Kicker } from "@/components/ui/kit";
import PlaceSearch, { type PickedPlace } from "./place-search";

function editionDate(): string {
  return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date());
}

const ARTICLES: { n: string; icon: IconName; kicker: string; title: string; body: string }[] = [
  { n: "01", icon: "pin", kicker: "How it works", title: "Pin your places", body: "Office, college, gym, family. Set the longest trip you would accept to each and watch the city redraw by real travel time." },
  { n: "02", icon: "receipt", kicker: "The ledger", title: "Read the ledger", body: "What renters really pay, and whether deposits come back. Real numbers from real tenancies, not asking prices." },
  { n: "03", icon: "newspaper", kicker: "The streets", title: "Ask the street", body: "Water, power, flooding: straight from people who live there, street by street." },
];

export default function Intro({
  onPlace,
  onExplore,
  homes,
}: {
  onPlace: (p: PickedPlace) => void;
  onExplore: () => void;
  homes: number | null;
}) {
  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex">
      <section className="pointer-events-auto flex h-full w-full flex-col overflow-y-auto border-r-2 border-ink bg-paper text-ink scroll-thin md:w-[58%]">
        <header className="shrink-0 border-b-2 border-ink px-5 pt-4 md:px-10">
          <div className="flex items-end justify-between gap-4 pb-3">
            <Logo size={34} href={null} />
            <span className="kicker hidden text-[10px] text-ink-3 sm:inline">Vol. 1 · Free</span>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-rule-strong py-1.5">
            <span className="kicker text-[10px] text-ink-2">The Bengaluru rent paper</span>
            <span className="kicker text-[10px] text-ink-3">{editionDate()}</span>
          </div>
        </header>

        <main className="flex flex-1 flex-col px-5 pt-8 pb-8 md:px-10 md:pt-10">
          <div className="animate-rise">
            <Kicker>Front page</Kicker>
            <h1 className="mt-2 font-display text-[52px] font-semibold leading-[0.95] tracking-[-0.03em] sm:text-7xl lg:text-[88px]">
              Live where
              <br />
              your life is<span className="text-tomato">.</span>
            </h1>
            <p className="mt-5 max-w-xl border-t border-rule pt-4 text-[15px] leading-relaxed text-ink-2 md:text-base">
              Pin the places your days revolve around. We redraw Bengaluru by real travel time, traffic included, and show which rents are actually fair.
            </p>
          </div>

          <div className="mt-7 w-full max-w-xl animate-rise" style={{ animationDelay: "120ms" }}>
            <PlaceSearch size="lg" autoFocus placeholder="Where do you work or study?" onPick={onPlace} />
            <button
              type="button"
              onClick={onExplore}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 transition-colors hover:text-tomato"
            >
              <span className="ink-link">Just browse the city</span>
              <Icon name="arrow" size={15} />
            </button>
          </div>

          <div className="mt-10 grid border-y-2 border-ink md:mt-12 md:grid-cols-3 md:divide-x md:divide-rule">
            {ARTICLES.map((a, i) => (
              <article
                key={a.n}
                className={`py-4 animate-rise md:px-4 md:first:pl-0 md:last:pr-0 ${i > 0 ? "border-t border-rule md:border-t-0" : ""}`}
                style={{ animationDelay: `${200 + i * 80}ms` }}
              >
                <div className="flex items-center justify-between">
                  <Kicker>{a.kicker}</Kicker>
                  <span className="font-mono text-[11px] text-ink-3">{a.n}</span>
                </div>
                <h2 className="mt-1.5 flex items-center gap-2 font-display text-xl font-semibold leading-tight">
                  <Icon name={a.icon} size={17} className="shrink-0 text-ink-2" />
                  {a.title}
                </h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">{a.body}</p>
              </article>
            ))}
          </div>

          <p className="mt-auto pt-5 font-mono text-[11px] tabular text-ink-3">
            Bengaluru{homes ? ` · ${homes.toLocaleString("en-IN")} homes listed` : ""} · 87 metro stations · traffic-aware travel times
          </p>
        </main>
      </section>
    </div>
  );
}
