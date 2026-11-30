"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/kit";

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
  const list = useRef<HTMLUListElement>(null);
  const listId = useId();
  const [pos, setPos] = useState<React.CSSProperties | null>(null);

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
      const t = e.target as Node;
      if (box.current?.contains(t) || list.current?.contains(t)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const showList = open && items.length > 0;

  // The list is portalled to <body> with fixed positioning: the search box lives inside
  // scroll areas, sticky headers and animated (transformed) wrappers, and any of those
  // would otherwise trap it under neighbouring content. Track the input on scroll/resize
  // and flip above it when there isn't room below (e.g. the mobile bottom sheet).
  useLayoutEffect(() => {
    if (!showList) return;
    const place = () => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const gap = 8;
      const below = window.innerHeight - r.bottom - gap - 12;
      const above = r.top - gap - 12;
      const flip = below < 200 && above > below;
      setPos({
        position: "fixed",
        left: r.left,
        width: r.width,
        maxHeight: Math.max(120, Math.min(320, flip ? above : below)),
        ...(flip ? { bottom: window.innerHeight - r.top + gap } : { top: r.bottom + gap }),
      });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [showList]);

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
        className={`flex items-center gap-3 rounded-[3px] border-[1.5px] border-ink bg-card text-ink transition-shadow focus-within:lift-sm ${lg ? "px-5 py-4" : "px-3.5 py-2.5"}`}
      >
        <Icon name="search" size={lg ? 20 : 16} className="shrink-0 text-ink-3" />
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
          className={`min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3 ${lg ? "font-display text-lg" : "text-sm"}`}
          aria-label={placeholder}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
        />
        {busy && <Spinner />}
      </div>
      {showList &&
        pos &&
        createPortal(
          <ul
            ref={list}
            id={listId}
            role="listbox"
            style={pos}
            className="lift z-[100] overflow-y-auto rounded-[3px] border-[1.5px] border-ink bg-card scroll-thin animate-fade"
          >
            {items.map((s, i) => (
              <li key={s.mapbox_id + i} role="option" aria-selected={i === active}>
                <button
                  type="button"
                  onMouseEnter={() => setActive(i)}
                  onClick={() => choose(s)}
                  className={`flex w-full items-start gap-3 border-l-[3px] px-3 py-2.5 text-left transition-colors ${i > 0 ? "border-t border-t-rule" : ""} ${i === active ? "border-l-ink bg-paper-2" : "border-l-transparent hover:bg-paper-2"}`}
                >
                  <Icon name={s.feature_type === "poi" ? "pin" : "globe"} size={16} className="mt-0.5 shrink-0 text-ink-3" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-ink">{s.name}</span>
                    {s.place_formatted && <span className="block truncate text-xs text-ink-3">{s.place_formatted}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}
