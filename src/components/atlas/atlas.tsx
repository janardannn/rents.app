"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import { intersect } from "@turf/intersect";
import { feature, featureCollection } from "@turf/helpers";
import type { Anchor, AnchorKind, Contour, Frequency, Route, TravelMode } from "@/lib/anchors";
import { DEFAULT_HOUR, KIND_META, MAX_ANCHORS, decodeAnchors, encodeAnchors, fetchContours, fetchRoute, newAnchorId, reverseGeocode } from "@/lib/anchors";
import { apiFilterParams, parseFilters, writeFilters, type Filters, type SortKey } from "@/lib/filters";
import { scoreListing, type ScoredListing } from "@/lib/life-fit";
import { areaKm2, boundsContain, boundsOfArea, inBounds, padBounds, unionBounds, type AreaGeometry, type Bounds, type LngLat } from "@/lib/geo";
import type { ListingDetail, ListingResult } from "@/types/listing";
import { readLocal, useMedia, writeLocal } from "@/hooks/use-media";
import { useShortlist } from "@/lib/shortlist";
import { Icon } from "@/components/ui/icon";
import Masthead, { Ticker } from "@/components/shell/masthead";
import type { SectionCtx, SectionId } from "@/components/sections/context";
import LedgerSection from "@/components/sections/ledger/ledger-section";
import StreetsSection from "@/components/sections/streets/streets-section";
import ShortlistSection from "@/components/sections/shortlist/shortlist-section";
import AtlasMap, { type CameraCommand, type LightPreset, type Theme } from "./atlas-map";
import LifeDock, { type DockSummary } from "./life-dock";
import ListingDrawer from "./listing-drawer";
import MapRail, { SkylineLegend, TimeMachine } from "./map-controls";
import Intro from "./intro";
import ListPlace from "./list-place";
import type { PickedPlace } from "./place-search";

const BENGALURU: LngLat = [77.615, 12.955];
const SECTIONS: SectionId[] = ["homes", "ledger", "streets", "shortlist"];

const KIND_DEFAULTS: Record<AnchorKind, { minutes: number; mode: TravelMode; freq: Frequency }> = {
  work: { minutes: 35, mode: "drive", freq: "daily" },
  study: { minutes: 30, mode: "drive", freq: "daily" },
  gym: { minutes: 15, mode: "walk", freq: "often" },
  family: { minutes: 45, mode: "drive", freq: "weekly" },
  partner: { minutes: 30, mode: "drive", freq: "often" },
  other: { minutes: 30, mode: "drive", freq: "weekly" },
};

/** The weekday clock sets the light and, after dark, the blueprint theme. */
function lightFor(hour: number): LightPreset {
  if (hour < 6 || hour >= 19.5) return "night";
  if (hour < 7) return "dawn";
  if (hour < 17.5) return "day";
  return "dusk";
}
const themeFor = (hour: number): Theme => (hour < 6 || hour >= 19 ? "night" : "day");

function sortListings(list: ScoredListing[], sort: SortKey, hasZones: boolean): ScoredListing[] {
  const byDelta = (a: ScoredListing, b: ScoredListing) => (a.pulse.delta ?? 1) - (b.pulse.delta ?? 1);
  const out = [...list];
  switch (sort) {
    case "fit":
      return hasZones ? out.sort((a, b) => (b.fit ?? 0) - (a.fit ?? 0) || a.rent - b.rent) : out.sort(byDelta);
    case "deal":
      return out.sort(byDelta);
    case "price_asc":
      return out.sort((a, b) => a.rent - b.rent);
    case "price_desc":
      return out.sort((a, b) => b.rent - a.rent);
    case "metro":
      return out.sort((a, b) => (a.nearestMetroWalkTime ?? 999) - (b.nearestMetroWalkTime ?? 999));
    case "newest":
      return out.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }
}

function joinWords(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

type Layers = { notes: GeoJSON.FeatureCollection | null; reports: GeoJSON.FeatureCollection | null; visits: GeoJSON.FeatureCollection | null };

export default function Atlas() {
  const sp = useSearchParams();
  const isDesktop = useMedia("(min-width: 900px)", true);
  const { data: session } = useSession();
  const saved = useShortlist();

  // ---------- initial state: URL first, then this browser's last session ----------
  const init = useRef<{
    anchors: Anchor[];
    filters: Filters;
    listing: string | null;
    list: boolean;
    center: [number, number, number] | null;
    intro: boolean;
    section: SectionId;
    board: string | null;
    lastSeen: number | null;
  } | null>(null);
  if (!init.current) {
    const fromUrl = decodeAnchors(sp.get("a"));
    const anchors = fromUrl.length ? fromUrl : decodeAnchors(readLocal<string | null>("rents-anchors", null));
    const c = sp.get("c")?.split(",").map(Number);
    const center = c && c.length >= 2 && c.every(isFinite) ? ([c[0], c[1], c[2] ?? 13] as [number, number, number]) : null;
    const listing = sp.get("l");
    const list = sp.get("list") === "1";
    const board = sp.get("board");
    const s = sp.get("s") as SectionId | null;
    init.current = {
      anchors,
      filters: parseFilters(new URLSearchParams(sp.toString())),
      listing,
      list,
      center,
      board,
      section: board ? "shortlist" : s && SECTIONS.includes(s) ? s : "homes",
      intro: !anchors.length && !listing && !center && !list && !board && !s && !readLocal("rents-intro-done", false),
      lastSeen: readLocal<number | null>("rents-last-seen", null),
    };
  }
  const boot = init.current;

  const [section, setSection] = useState<SectionId>(boot.section);
  const [boardCode, setBoardCode] = useState<string | null>(boot.board);
  const [anchors, setAnchors] = useState<Anchor[]>(boot.anchors);
  const [filters, setFilters] = useState<Filters>(boot.filters);
  const [selectedId, setSelectedId] = useState<string | null>(boot.listing);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [raw, setRaw] = useState<ListingResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [contours, setContours] = useState<Record<string, Contour[]>>({});
  const [zoneBusy, setZoneBusy] = useState(0);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [view, setView] = useState<{ bounds: Bounds; zoom: number } | null>(null);
  const [hour, setHour] = useState(DEFAULT_HOUR);
  const [zoneHour, setZoneHour] = useState(DEFAULT_HOUR);
  const [playing, setPlaying] = useState(false);
  const [pitched, setPitched] = useState(() => readLocal("rents-3d", true));
  const [showSkyline, setShowSkyline] = useState(false);
  const [skyline, setSkyline] = useState<GeoJSON.FeatureCollection | null>(null);
  const [showMetro, setShowMetro] = useState(true);
  const [camera, setCamera] = useState<CameraCommand | null>(null);
  const [intro, setIntro] = useState(boot.intro);
  const [adding, setAdding] = useState(false);
  const [pickKind, setPickKind] = useState<AnchorKind | null>(null);
  const [pickReq, setPickReq] = useState<{ prompt: string; onPick: (p: LngLat) => void } | null>(null);
  const [listing, setListing] = useState(boot.list);
  const [draftPin, setDraftPin] = useState<LngLat | null>(null);
  const [detail, setDetail] = useState<ListingDetail | null>(null);
  const [layers, setLayers] = useState<Layers>({ notes: null, reports: null, visits: null });
  const [focusedFeature, setFocusedFeature] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const fitPending = useRef(boot.anchors.length > 0 && !boot.listing);
  const zoneReq = useRef<Record<string, string>>({});
  const lastFetch = useRef<{ key: string; bounds: Bounds } | null>(null);
  const areaAt9 = useRef<number | null>(null);

  const say = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(t => (t === msg ? null : t)), 3200);
  }, []);

  // ---------- theme follows the weekday clock ----------
  const theme = themeFor(hour);
  const light = lightFor(hour);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "night" ? "#0e1a2b" : "#f3eee4");
  }, [theme]);

  // Zones are re-measured only when the clock settles (scrubbing would hammer the API).
  useEffect(() => {
    const t = window.setTimeout(() => setZoneHour(hour), playing ? 0 : 350);
    return () => window.clearTimeout(t);
  }, [hour, playing]);

  // "New since your last visit": remember this visit a few seconds in.
  useEffect(() => {
    const t = window.setTimeout(() => writeLocal("rents-last-seen", Date.now()), 5000);
    return () => window.clearTimeout(t);
  }, []);

  // ---------- persistence: URL is the shareable state ----------
  useEffect(() => {
    const qs = new URLSearchParams();
    if (anchors.length) qs.set("a", encodeAnchors(anchors));
    writeFilters(filters, qs);
    if (selectedId && !listing) qs.set("l", selectedId);
    if (listing) qs.set("list", "1");
    if (section !== "homes") qs.set("s", section);
    if (boardCode) qs.set("board", boardCode);
    const s = qs.toString();
    window.history.replaceState(null, "", s ? `/?${s}` : "/");
  }, [anchors, filters, selectedId, listing, section, boardCode]);

  useEffect(() => writeLocal("rents-anchors", anchors.length ? encodeAnchors(anchors) : null), [anchors]);
  useEffect(() => writeLocal("rents-3d", pitched), [pitched]);

  // ---------- travel-time zones (re-measured for the clock's hour) ----------
  useEffect(() => {
    const ids = new Set(anchors.map(a => a.id));
    setContours(prev => {
      const next = Object.fromEntries(Object.entries(prev).filter(([id]) => ids.has(id)));
      return Object.keys(next).length === Object.keys(prev).length ? prev : next;
    });
    for (const a of anchors) {
      const h = a.mode === "drive" ? zoneHour : DEFAULT_HOUR;
      const key = `${a.mode}:${a.lng.toFixed(5)}:${a.lat.toFixed(5)}:${a.minutes}:${h}`;
      if (zoneReq.current[a.id] === key) continue;
      zoneReq.current[a.id] = key;
      setZoneBusy(n => n + 1);
      fetchContours(a, h)
        .then(cs => {
          if (zoneReq.current[a.id] === key) setContours(prev => ({ ...prev, [a.id]: cs }));
        })
        .catch(() => say(`Couldn't map travel times for ${a.label}. Try again in a moment.`))
        .finally(() => setZoneBusy(n => n - 1));
    }
  }, [anchors, zoneHour, say]);

  const zonesReady = anchors.length > 0 && anchors.every(a => contours[a.id]?.length);
  const hasDrive = anchors.some(a => a.mode === "drive");

  const { lifeZone, conflict, zoneBounds } = useMemo(() => {
    const ready = anchors.filter(a => contours[a.id]?.length);
    const outers = ready.map(a => contours[a.id]!.at(-1)!.geometry);
    const zb = unionBounds(outers.map(boundsOfArea));
    if (!outers.length) return { lifeZone: null, conflict: false, zoneBounds: zb };
    if (outers.length === 1) return { lifeZone: outers[0], conflict: false, zoneBounds: zb };
    try {
      const r = intersect(featureCollection(outers.map(g => feature(g))));
      return { lifeZone: (r?.geometry as AreaGeometry) ?? null, conflict: !r, zoneBounds: zb };
    } catch {
      return { lifeZone: null, conflict: false, zoneBounds: zb };
    }
  }, [anchors, contours]);

  // Reach at the current hour vs 9 AM, for the time machine's one-liner.
  const zoneArea = lifeZone ? areaKm2(lifeZone) : null;
  if (zoneHour === DEFAULT_HOUR && zonesReady && zoneArea !== null) areaAt9.current = zoneArea;
  const reachDelta = zoneArea !== null && areaAt9.current && zoneHour !== DEFAULT_HOUR && zonesReady ? Math.round(((zoneArea - areaAt9.current) / areaAt9.current) * 100) : null;
  const anchorsBaseKey = anchorsKeyNoHour(anchors);
  useEffect(() => {
    areaAt9.current = null;
  }, [anchorsBaseKey]);

  useEffect(() => {
    if (!zonesReady || !fitPending.current) return;
    fitPending.current = false;
    const b = lifeZone ? boundsOfArea(lifeZone) : zoneBounds;
    if (b) setCamera({ kind: "fit", bounds: b, maxZoom: 14, t: Date.now() });
  }, [zonesReady, lifeZone, zoneBounds]);

  // ---------- listings ----------
  const apiQs = apiFilterParams(filters).toString();
  useEffect(() => {
    if (!view) return;
    let target = padBounds(view.bounds, 0.6);
    if (zoneBounds) target = unionBounds([target, zoneBounds])!;
    const key = `${apiQs}|${refreshKey}`;
    const last = lastFetch.current;
    if (last && last.key === key && boundsContain(last.bounds, view.bounds) && (!zoneBounds || boundsContain(last.bounds, zoneBounds))) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      setLoading(true);
      const qs = new URLSearchParams(apiQs);
      qs.set("swLng", String(target[0]));
      qs.set("swLat", String(target[1]));
      qs.set("neLng", String(target[2]));
      qs.set("neLat", String(target[3]));
      fetch(`/api/listings/bbox?${qs}`, { signal: ctrl.signal })
        .then(r => r.json())
        .then(d => {
          setRaw(d.listings ?? []);
          lastFetch.current = { key, bounds: target };
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 160);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [view, apiQs, zoneBounds, refreshKey]);

  // ---------- scoring ----------
  const scored = useMemo(() => raw.map(l => scoreListing(l, anchors, contours)), [raw, anchors, contours]);
  const hasZones = zonesReady;
  const pool = useMemo(() => (hasZones && filters.zoneOnly ? scored.filter(l => l.inZone) : scored), [scored, hasZones, filters.zoneOnly]);
  const sorted = useMemo(() => sortListings(pool, filters.sort, hasZones), [pool, filters.sort, hasZones]);
  const results = useMemo(
    () => (hasZones && filters.zoneOnly ? sorted : sorted.filter(l => view && inBounds([l.longitude, l.latitude], view.bounds))),
    [sorted, hasZones, filters.zoneOnly, view],
  );
  const inZoneCount = useMemo(() => scored.filter(l => l.inZone).length, [scored]);
  const reach = useMemo(() => {
    const r: Record<string, number> = {};
    for (const l of scored) for (const c of l.commutes) if (c.hi !== null) r[c.anchorId] = (r[c.anchorId] ?? 0) + 1;
    return r;
  }, [scored]);
  const bestHours = useMemo(() => {
    const hs = scored.filter(l => l.inZone && l.lifeHours !== null).map(l => l.lifeHours!);
    return hs.length ? Math.min(...hs) : null;
  }, [scored]);
  const newIds = useMemo(() => new Set(boot.lastSeen ? raw.filter(l => +new Date(l.createdAt) > boot.lastSeen!).map(l => l.id) : []), [raw, boot.lastSeen]);

  const selected: ScoredListing | null = useMemo(() => {
    if (!selectedId) return null;
    const hit = scored.find(l => l.id === selectedId);
    if (hit) return hit;
    return detail && detail.id === selectedId ? scoreListing(detail, anchors, contours) : null;
  }, [selectedId, scored, detail, anchors, contours]);

  const focus = useMemo(() => {
    const out: ScoredListing[] = [];
    if (selected) out.push(selected);
    const h = hoverId && hoverId !== selectedId ? scored.find(l => l.id === hoverId) : null;
    if (h) out.push(h);
    return out;
  }, [selected, hoverId, selectedId, scored]);

  // ---------- routes from the selected home, at the clock's hour ----------
  const selKey = selected ? `${selected.id}:${selected.longitude}:${selected.latitude}` : null;
  const anchorsKey = encodeAnchors(anchors);
  useEffect(() => {
    if (!selected || !anchors.length || listing) {
      setRoutes([]);
      return;
    }
    let live = true;
    const from: LngLat = [selected.longitude, selected.latitude];
    Promise.allSettled(anchors.map(a => fetchRoute(from, a, zoneHour))).then(rs => {
      if (live) setRoutes(rs.flatMap(r => (r.status === "fulfilled" ? [r.value] : [])));
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selKey, anchorsKey, listing, zoneHour]);

  // ---------- rent skyline ----------
  const skylineType = filters.types.length === 1 ? filters.types[0] : "";
  useEffect(() => {
    if (!showSkyline) {
      setSkyline(null);
      return;
    }
    const ctrl = new AbortController();
    fetch(`/api/insights/skyline${skylineType ? `?propertyType=${skylineType}` : ""}`, { signal: ctrl.signal })
      .then(r => r.json())
      .then(setSkyline)
      .catch(() => {});
    return () => ctrl.abort();
  }, [showSkyline, skylineType]);

  // ---------- actions ----------
  const articleOpen = !!selectedId || listing;
  const padding = intro && isDesktop
    ? { top: 0, bottom: 0, left: Math.round(window.innerWidth * 0.58), right: 0 } // front page covers the left 58%
    : isDesktop
      ? { top: 50, bottom: section === "homes" ? 150 : 50, left: 50, right: articleOpen ? 510 : 80 }
      : { top: 60, bottom: Math.round(window.innerHeight * 0.42), left: 30, right: 30 };

  // Centre the spinning globe in the strip the front page leaves visible.
  useEffect(() => {
    if (boot.intro && isDesktop) setCamera({ kind: "fly", center: [78, 18], zoom: 2.2, duration: 0, t: Date.now() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addAnchor = useCallback(
    (kind: AnchorKind, p: { name: string; lng: number; lat: number }) => {
      if (anchors.length >= MAX_ANCHORS) {
        say(`Up to ${MAX_ANCHORS} places for now.`);
        return;
      }
      const a: Anchor = { id: newAnchorId(), kind, label: p.name.slice(0, 40) || KIND_META[kind].label, lng: p.lng, lat: p.lat, ...KIND_DEFAULTS[kind] };
      fitPending.current = true;
      setAnchors(list => [...list, a]);
      setAdding(false);
      setPickKind(null);
    },
    [anchors.length, say],
  );

  const select = useCallback(
    (id: string, from: "map" | "list") => {
      setListing(false);
      setSelectedId(id);
      const l = scored.find(x => x.id === id);
      if (l && from === "list") {
        const z = view?.zoom ?? 12;
        setCamera({ kind: "fly", center: [l.longitude, l.latitude], zoom: z < 13 ? 14.5 : undefined, duration: 1200, t: Date.now() });
      }
      if (!isDesktop) setSheetOpen(false);
    },
    [scored, view, isDesktop],
  );

  const openListFlow = () => {
    setSelectedId(null);
    setListing(true);
    setDraftPin(null);
    setAdding(false);
    setPickKind(null);
  };

  const listingPick = listing && !draftPin && session?.user?.role === "OWNER";
  const picking = !!pickReq || pickKind !== null || listingPick;
  const pickPrompt = pickReq?.prompt ?? (pickKind ? `Click the map to place ${KIND_META[pickKind].label.toLowerCase()}` : "Click the map where your place is");

  const onPick = async (p: LngLat) => {
    if (pickReq) {
      const req = pickReq;
      setPickReq(null);
      req.onPick(p);
      if (!isDesktop) setSheetOpen(true);
    } else if (pickKind) {
      const kind = pickKind;
      setPickKind(null);
      const g = await reverseGeocode(p[0], p[1]);
      const name = g?.area ? `${KIND_META[kind].label}, ${g.area}` : g?.name ?? KIND_META[kind].label;
      addAnchor(kind, { name, lng: p[0], lat: p[1] });
    } else if (listingPick) {
      setDraftPin(p);
      if ((view?.zoom ?? 0) < 15) setCamera({ kind: "fly", center: p, zoom: 16, duration: 1000, t: Date.now() });
    }
  };

  const cancelPick = () => {
    setPickReq(null);
    setPickKind(null);
    if (listingPick) setListing(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (pickReq || pickKind) {
        setPickReq(null);
        setPickKind(null);
      } else if (listing) {
        setListing(false);
        setDraftPin(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pickReq, pickKind, listing]);

  const finishIntro = () => {
    setIntro(false);
    writeLocal("rents-intro-done", true);
  };

  // ---------- section context ----------
  const setLayer = useCallback((layer: keyof Layers, fc: GeoJSON.FeatureCollection | null) => setLayers(prev => ({ ...prev, [layer]: fc })), []);
  const requestPick = useCallback(
    (prompt: string, cb: (p: LngLat) => void) => {
      setPickReq({ prompt, onPick: cb });
      if (!isDesktop) setSheetOpen(false);
    },
    [isDesktop],
  );
  const flyTo = useCallback((p: LngLat, zoom?: number) => setCamera({ kind: "fly", center: p, zoom, duration: 1200, t: Date.now() }), []);
  const fitBounds = useCallback((b: Bounds) => setCamera({ kind: "fit", bounds: b, maxZoom: 15, t: Date.now() }), []);
  const openListing = useCallback((id: string) => {
    setListing(false);
    setSelectedId(id);
  }, []);
  const ctx: SectionCtx = useMemo(
    () => ({
      bounds: view?.bounds ?? null,
      anchors,
      isDesktop,
      signedIn: !!session?.user,
      userName: session?.user?.name ?? null,
      requestPick,
      flyTo,
      setLayer,
      focusedId: focusedFeature,
      setFocusedId: setFocusedFeature,
      openListing,
      fitBounds,
    }),
    [view, anchors, isDesktop, session, requestPick, flyTo, setLayer, focusedFeature, openListing, fitBounds],
  );

  const changeSection = (s: SectionId) => {
    setSection(s);
    setFocusedFeature(null);
    if (!isDesktop) setSheetOpen(true);
  };

  // ---------- the sentence at the top of Homes ----------
  const summary: DockSummary = useMemo(() => {
    if (!anchors.length) {
      return {
        eyebrow: "Start with your life",
        title: "Where do your days happen?",
        body: "Add your office or college first, then your gym, family or partner. Every home gets scored on how much of your week it gives back.",
        tone: "neutral",
      };
    }
    if (!zonesReady) return { eyebrow: "Measuring", title: "Measuring travel times…", body: "Asking the road network how far you can get at this hour.", tone: "busy" };
    if (conflict) {
      return {
        eyebrow: "Too far apart",
        title: "No single home reaches all of these",
        body: "Your places are too spread out for these limits. Allow longer trips, or switch one to a faster way of getting there.",
        tone: "warn",
      };
    }
    const parts = anchors.map(a => `${a.minutes} min of ${a.label}${a.mode === "walk" ? " on foot" : a.mode === "cycle" ? " by cycle" : ""}`);
    const n = inZoneCount;
    return {
      eyebrow: anchors.length > 1 ? "Your zone" : "Within reach",
      title: n === 0 ? "No homes fit yet" : `${n} home${n === 1 ? "" : "s"} fit your life`,
      body: `Within ${joinWords(parts)}${hasDrive ? ` in weekday traffic at ${clockLabel(zoneHour)}` : ""}. Drag a pin, a slider or the clock and watch the city redraw.`,
      tone: n ? "good" : "warn",
    };
  }, [anchors, zonesReady, conflict, inZoneCount, hasDrive, zoneHour]);

  const resultsLabel =
    hasZones && filters.zoneOnly
      ? `${results.length} in your zone · ${filters.sort === "fit" ? "ranked by life fit" : "sorted"}`
      : `${results.length} in view${hasZones ? " · faded = outside your zone" : ""}`;

  const initialView = useMemo(() => {
    if (boot.intro) return { center: [80, 16] as LngLat, zoom: isDesktop ? 2.3 : 1.5, pitch: 0 };
    if (boot.center) return { center: [boot.center[0], boot.center[1]] as LngLat, zoom: boot.center[2], pitch: pitched ? 50 : 0 };
    return { center: BENGALURU, zoom: 11.3, pitch: pitched ? 50 : 0 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sectionContent =
    section === "homes" ? (
      <LifeDock
        summary={summary}
        anchors={anchors}
        reach={reach}
        adding={adding}
        onStartAdding={() => setAdding(true)}
        onCancelAdding={() => setAdding(false)}
        onAddPlace={(kind, p) => addAnchor(kind, p)}
        onPickOnMap={kind => {
          setPickKind(kind);
          if (!isDesktop) setSheetOpen(false);
        }}
        onAnchorChange={(id, patch) => setAnchors(list => list.map(a => (a.id === id ? { ...a, ...patch } : a)))}
        onAnchorRemove={id => setAnchors(list => list.filter(a => a.id !== id))}
        filters={filters}
        onFilters={setFilters}
        hasZones={hasZones}
        results={results}
        resultsLabel={resultsLabel}
        newIds={newIds}
        loading={loading}
        selectedId={selectedId}
        onSelect={id => select(id, "list")}
        onHover={setHoverId}
      />
    ) : section === "ledger" ? (
      <LedgerSection ctx={ctx} />
    ) : section === "streets" ? (
      <StreetsSection ctx={ctx} />
    ) : (
      <ShortlistSection
        ctx={ctx}
        boardCode={boardCode}
        onBoardCode={code => {
          setBoardCode(code);
          if (code) setSection("shortlist");
        }}
      />
    );

  const listingsOnMap = section === "homes" || section === "shortlist";

  return (
    <main className="fixed inset-0 flex flex-col overflow-hidden bg-paper text-ink">
      {!intro && (
        <>
          <Masthead
            section={section}
            onSection={changeSection}
            shortlistCount={saved.length}
            onFairCheck={() => changeSection("ledger")}
            onListPlace={openListFlow}
            compact={!isDesktop}
          />
          <Ticker />
        </>
      )}

      <div className="relative flex min-h-0 flex-1">
        {isDesktop && !intro && (
          <aside className="relative z-10 flex w-[440px] shrink-0 flex-col border-r-2 border-ink bg-paper">
            <div key={section} className="flex-1 overflow-y-auto scroll-thin animate-fade">
              {sectionContent}
            </div>
          </aside>
        )}

        <div className="relative min-w-0 flex-1">
          <AtlasMap
            initial={initialView}
            listings={pool}
            listingsVisible={listingsOnMap}
            focus={focus}
            selectedId={selectedId}
            hasAnchors={hasZones}
            anchors={anchors}
            contours={contours}
            lifeZone={lifeZone}
            routes={routes}
            skyline={skyline}
            notes={section === "streets" ? layers.notes : null}
            reports={section === "ledger" ? layers.reports : null}
            visits={section === "shortlist" ? layers.visits : null}
            focusedFeature={focusedFeature}
            showMetro={showMetro}
            light={light}
            theme={theme}
            pitched={pitched}
            spin={intro}
            camera={camera}
            padding={padding}
            picking={picking}
            draftPin={draftPin}
            onPick={onPick}
            onDraftMove={setDraftPin}
            onSelect={id => select(id, "map")}
            onHover={setHoverId}
            onFeature={(_, id) => {
              setFocusedFeature(id);
              if (!isDesktop) setSheetOpen(true);
            }}
            onAnchorMove={(id, p) => setAnchors(list => list.map(a => (a.id === id ? { ...a, lng: p[0], lat: p[1] } : a)))}
            onViewChange={(bounds, zoom) => setView({ bounds, zoom })}
          />

          {!intro && (
            <>
              <MapRail
                style={isDesktop ? { top: 16, right: articleOpen ? 486 : 16 } : { top: 12, right: 12 }}
                pitched={pitched}
                onPitch={() => setPitched(p => !p)}
                skyline={showSkyline}
                onSkyline={() => setShowSkyline(s => !s)}
                metro={showMetro}
                onMetro={() => setShowMetro(m => !m)}
                canFitZone={hasZones}
                onFitZone={() => {
                  const b = lifeZone ? boundsOfArea(lifeZone) : zoneBounds;
                  if (b) setCamera({ kind: "fit", bounds: b, maxZoom: 14, t: Date.now() });
                }}
              />
              {section === "homes" && (isDesktop || !sheetOpen) && (
                <TimeMachine
                  style={isDesktop ? { bottom: 20, left: 20 } : { bottom: "calc(38dvh + 12px)", left: 12, right: 12, width: "auto" }}
                  hour={hour}
                  onHour={setHour}
                  playing={playing}
                  onPlaying={setPlaying}
                  hasDrive={hasDrive}
                  reachDelta={reachDelta}
                  busy={zoneBusy > 0 && hasDrive}
                />
              )}
              {showSkyline && <SkylineLegend style={{ top: 16, left: 16 }} />}
            </>
          )}

          <ListingDrawer
            listingId={listing ? null : selectedId}
            scored={selected}
            anchors={hasZones ? anchors : []}
            routes={routes}
            bestHours={bestHours}
            hour={zoneHour}
            onClose={() => setSelectedId(null)}
            onLoaded={d => {
              setDetail(d);
              if (boot.listing === d.id && !raw.some(l => l.id === d.id)) {
                setIntro(false);
                setCamera({ kind: "fly", center: [d.longitude, d.latitude], zoom: 15.2, pitch: pitched ? 55 : 0, duration: 2400, t: Date.now() });
              }
            }}
          />

          {listing && (
            <ListPlace
              pin={draftPin}
              onClose={() => {
                setListing(false);
                setDraftPin(null);
              }}
              onCreated={(id, at) => {
                setListing(false);
                setDraftPin(null);
                lastFetch.current = null;
                setRefreshKey(k => k + 1);
                setSelectedId(id);
                setCamera({ kind: "fly", center: at, zoom: 16, duration: 1400, t: Date.now() });
                say("Your listing is live on the map.");
              }}
            />
          )}

          {picking && (
            <div className="absolute left-1/2 top-4 z-40 flex -translate-x-1/2 items-center gap-3 border-[1.5px] border-ink bg-card py-1.5 pl-3 pr-1.5 text-sm font-semibold lift animate-rise">
              <Icon name="target" size={16} className="text-tomato" />
              <span>{pickPrompt}</span>
              <button type="button" onClick={cancelPick} className="border border-ink bg-paper-2 px-2 py-0.5 font-mono text-xs">
                ESC
              </button>
            </div>
          )}
        </div>
      </div>

      {!isDesktop && !intro && (
        <section className={`fixed inset-x-0 bottom-0 z-30 flex flex-col border-t-2 border-ink bg-paper transition-[height] duration-300 ${sheetOpen ? "h-[78dvh]" : "h-[38dvh]"}`}>
          <button type="button" onClick={() => setSheetOpen(o => !o)} aria-label={sheetOpen ? "Collapse" : "Expand"} className="flex shrink-0 justify-center py-2">
            <span className="h-1 w-10 bg-ink" />
          </button>
          <div key={section} className="min-h-0 flex-1 overflow-y-auto scroll-thin">
            {sectionContent}
          </div>
        </section>
      )}

      {intro && (
        <Intro
          homes={raw.length || null}
          onPlace={(p: PickedPlace) => {
            finishIntro();
            addAnchor("work", p);
            setCamera({ kind: "fly", center: [p.lng, p.lat], zoom: 11.8, pitch: pitched ? 50 : 0, duration: 3000, t: Date.now() });
          }}
          onExplore={() => {
            finishIntro();
            setCamera({ kind: "fly", center: BENGALURU, zoom: 11.6, pitch: pitched ? 50 : 0, duration: 3000, t: Date.now() });
          }}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 border-[1.5px] border-ink bg-card px-4 py-2 text-sm font-semibold lift animate-rise" role="status">
          {toast}
        </div>
      )}
    </main>
  );
}

function clockLabel(h: number): string {
  const hh = Math.floor(h);
  return `${hh % 12 === 0 ? 12 : hh % 12}${h % 1 ? ":30" : ""} ${hh >= 12 ? "PM" : "AM"}`;
}

/** Anchor identity without the clock: resets the 9 AM baseline when places change. */
function anchorsKeyNoHour(anchors: Anchor[]): string {
  return anchors.map(a => `${a.mode}${a.lng.toFixed(4)}${a.lat.toFixed(4)}${a.minutes}`).join("|");
}
