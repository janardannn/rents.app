"use client";

import Logo from "@/components/logo";
import { Icon } from "@/components/ui/icon";
import PlaceSearch, { type PickedPlace } from "./place-search";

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
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(12,11,14,0.35)_0%,rgba(12,11,14,0.82)_62%,rgba(12,11,14,0.96)_100%)]" />

      <header className="pointer-events-auto relative flex items-center justify-between px-5 py-5 md:px-8">
        <Logo size={30} href={null} />
      </header>

      <main className="relative flex flex-1 flex-col items-center justify-center px-5 pb-10 text-center">
        <p className="mb-5 flex items-center gap-2 rounded-full border border-line bg-ink/60 px-3 py-1.5 text-[12px] text-fg-2 backdrop-blur animate-rise">
          <span className="h-1.5 w-1.5 rounded-full bg-great shadow-[0_0_10px_#34d399]" />
          Bengaluru{homes ? ` · ${homes} homes` : ""} · 87 metro stations · traffic-aware
        </p>
        <h1 className="font-display text-[44px] font-bold leading-[0.95] tracking-[-0.03em] text-fg animate-rise sm:text-7xl md:text-[88px]">
          Live where
          <br />
          <span className="text-coral">your life</span> is.
        </h1>
        <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-fg-2 animate-rise md:text-base" style={{ animationDelay: "80ms" }}>
          Pin the places your days revolve around: office, college, gym, the people you love. We redraw the city by
          real travel time, Bengaluru traffic included, and show which rents are actually fair.
        </p>

        <div className="pointer-events-auto mt-8 w-full max-w-xl animate-rise" style={{ animationDelay: "160ms" }}>
          <PlaceSearch size="lg" autoFocus placeholder="Where do you work or study?" onPick={onPlace} />
          <button
            type="button"
            onClick={onExplore}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-fg-2 transition hover:text-fg"
          >
            Just browse the city
            <Icon name="arrow" size={15} />
          </button>
        </div>
      </main>

      <footer className="relative hidden grid-cols-3 gap-4 px-8 pb-8 md:grid">
        {[
          ["01", "Pin your places", "Work, college, gym, family. Set the longest trip you'd accept to each."],
          ["02", "See your real city", "Travel-time zones intersect into the area where your life fits."],
          ["03", "Rent with numbers", "Every home scored on time saved and judged against nearby rents."],
        ].map(([n, t, d], i) => (
          <div key={n} className="rounded-2xl border border-line bg-ink/50 p-4 text-left backdrop-blur animate-rise" style={{ animationDelay: `${240 + i * 80}ms` }}>
            <div className="font-mono text-[11px] text-coral">{n}</div>
            <div className="mt-1 font-display text-base font-semibold">{t}</div>
            <div className="mt-1 text-[13px] leading-snug text-fg-3">{d}</div>
          </div>
        ))}
      </footer>
    </div>
  );
}
