"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;
const BENGALURU = "77.5946,12.9716";

interface Suggestion {
  mapbox_id: string;
  name: string;
  place_formatted?: string;
  feature_type?: string;
}

export interface PickedPlace {
  name: string;
  address: string;
  lng: number;
  lat: number;
}

/** Mapbox Search Box API (POIs like tech parks and colleges, not just addresses). */
export default function PlaceSearch({
  placeholder,
  autoFocus,
  size = "md",
  onPick,
}: {
  placeholder: string;
  autoFocus?: boolean;
  size?: "md" | "lg";
  onPick: (p: PickedPlace) => void;
}) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<Suggestion[]>([]);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const session = useRef<string>("");
  const box = useRef<HTMLDivElement>(null);
  const listId = useId();

  if (!session.current && typeof crypto !== "undefined") session.current = crypto.randomUUID();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setItems([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://api.mapbox.com/search/searchbox/v1/suggest?q=${encodeURIComponent(term)}&session_token=${session.current}` +
            `&country=in&proximity=${BENGALURU}&limit=6&language=en&access_token=${TOKEN}`,
          { signal: ctrl.signal },
        );
        const d = await res.json();
        setItems(d.suggestions ?? []);
        setActive(0);
        setOpen(true);
      } catch {
        /* aborted or offline */
      }
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const choose = async (s: Suggestion) => {
    setBusy(true);
    try {
      const res = await fetch(
        `https://api.mapbox.com/search/searchbox/v1/retrieve/${s.mapbox_id}?session_token=${session.current}&access_token=${TOKEN}`,
      );
      const d = await res.json();
      const f = d.features?.[0];
      if (!f) return;
      const [lng, lat] = f.geometry.coordinates as [number, number];
      onPick({ name: s.name, address: s.place_formatted ?? f.properties?.full_address ?? s.name, lng, lat });
      setQ("");
      setItems([]);
      setOpen(false);
      session.current = crypto.randomUUID();
    } finally {
      setBusy(false);
    }
  };

  const lg = size === "lg";
  return (
    <div ref={box} className="relative w-full">
      <div
        className={`flex items-center gap-3 rounded-2xl border border-line-strong bg-ink-2/90 text-fg transition focus-within:border-coral/70 focus-within:ring-4 focus-within:ring-coral/15 ${lg ? "px-5 py-4" : "px-3.5 py-2.5"}`}
      >
        <Icon name="search" size={lg ? 20 : 16} className="shrink-0 text-fg-3" />
        <input
          value={q}
          autoFocus={autoFocus}
          onChange={e => setQ(e.target.value)}
          onFocus={() => items.length && setOpen(true)}
          onKeyDown={e => {
            if (!open || !items.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive(i => (i + 1) % items.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive(i => (i - 1 + items.length) % items.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              choose(items[active]);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={placeholder}
          className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-3 ${lg ? "text-lg" : "text-sm"}`}
          aria-label={placeholder}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
        />
        {busy && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-fg-3 border-t-coral" />}
      </div>
      {open && items.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-line-strong bg-ink-2 p-1.5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.8)] scroll-thin animate-fade"
        >
          {items.map((s, i) => (
            <li key={s.mapbox_id + i} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseEnter={() => setActive(i)}
                onClick={() => choose(s)}
                className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${i === active ? "bg-white/8" : ""}`}
              >
                <Icon name={s.feature_type === "poi" ? "pin" : "globe"} size={16} className="mt-0.5 shrink-0 text-fg-3" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-fg">{s.name}</span>
                  {s.place_formatted && <span className="block truncate text-xs text-fg-3">{s.place_formatted}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
