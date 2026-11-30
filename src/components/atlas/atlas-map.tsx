"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { Anchor, Contour, Route } from "@/lib/anchors";
import { ANCHOR_COLORS } from "@/lib/anchors";
import type { ScoredListing } from "@/lib/life-fit";
import { METRO_LINE_COLORS, METRO_STATIONS } from "@/data/metro-stations";
import { shortRupees } from "@/lib/format";
import { lineSampler, type AreaGeometry, type Bounds, type LngLat } from "@/lib/geo";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

export type LightPreset = "dawn" | "day" | "dusk" | "night";
export type Theme = "day" | "night";

export type CameraCommand =
  | { kind: "fly"; center: LngLat; zoom?: number; pitch?: number; bearing?: number; duration?: number; t: number }
  | { kind: "fit"; bounds: Bounds; maxZoom?: number; t: number };

export interface Padding { top: number; right: number; bottom: number; left: number }

interface Props {
  initial: { center: LngLat; zoom: number; pitch: number };
  listings: ScoredListing[];
  listingsVisible: boolean;
  focus: ScoredListing[];
  selectedId: string | null;
  hasAnchors: boolean;
  anchors: Anchor[];
  contours: Record<string, Contour[] | undefined>;
  lifeZone: AreaGeometry | null;
  routes: Route[];
  skyline: GeoJSON.FeatureCollection | null;
  notes: GeoJSON.FeatureCollection | null;
  reports: GeoJSON.FeatureCollection | null;
  visits: GeoJSON.FeatureCollection | null;
  focusedFeature: string | null;
  showMetro: boolean;
  light: LightPreset;
  theme: Theme;
  pitched: boolean;
  spin: boolean;
  camera: CameraCommand | null;
  padding: Padding;
  picking: boolean;
  draftPin: LngLat | null;
  onPick: (p: LngLat) => void;
  onDraftMove: (p: LngLat) => void;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
  onFeature: (layer: "notes" | "reports", id: string) => void;
  onAnchorMove: (id: string, p: LngLat) => void;
  onViewChange: (bounds: Bounds, zoom: number) => void;
}

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
const CLICKABLE = ["listing-focus", "listing-tags", "listing-dots", "clusters", "note-pins", "report-pins"];

// ---------------------------------------------------------------------------------------
// Print palette per theme (mirrors the CSS tokens; the map can't read CSS variables).
// ---------------------------------------------------------------------------------------
const PAL = {
  day: { paper: "#f3eee4", card: "#fbf8f2", ink: "#1b1916", ink3: "#857d72", tomato: "#e2492f", great: "#1e7a50", fair: "#c98a10", high: "#e2492f" },
  night: { paper: "#0e1a2b", card: "#152740", ink: "#e6edf7", ink3: "#6f819a", tomato: "#ff6b4a", great: "#3ccf8e", fair: "#f2c14e", high: "#ff6b4a" },
} as const;

const NOTE_GLYPH: Record<string, { letter: string; color: string }> = {
  WATER: { letter: "W", color: "#2b59c3" },
  POWER: { letter: "P", color: "#c98a10" },
  FLOOD: { letter: "≈", color: "#0f8b8d" },
  SAFETY: { letter: "S", color: "#7a3fa0" },
  NOISE: { letter: "N", color: "#857d72" },
  FOOD: { letter: "F", color: "#b5651d" },
  GREEN: { letter: "G", color: "#1e7a50" },
  TRANSIT: { letter: "T", color: "#1b1916" },
  TIP: { letter: "!", color: "#e2492f" },
  QUESTION: { letter: "?", color: "#e2492f" },
};
const OUTCOME_COLOR: Record<string, string> = { FULL: "#1e7a50", PARTIAL: "#c98a10", NONE: "#e2492f", NOT_YET: "#857d72" };

const DPR = 2;
let monoFont = "ui-monospace, monospace";
let serifFont = "Georgia, serif";

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

/** Price stamp: ruled box, mono figure, verdict square, a short leg to the point. */
function tagImage(id: string): ImageData {
  const [, theme, variant, verdict, label] = id.split("|") as [string, Theme, "n" | "o" | "s" | "h", string, string];
  const P = PAL[theme];
  const fontPx = (variant === "s" ? 12.5 : 11.5) * DPR;
  const padX = 6 * DPR;
  const h = (variant === "s" ? 22 : 20) * DPR;
  const leg = 5 * DPR;
  const sq = verdict !== "none" ? 6 * DPR : 0;
  const gap = sq ? 4 * DPR : 0;
  const sh = variant === "o" ? 0 : 2 * DPR; // hard offset shadow
  const m = 2 * DPR;
  const [, probe] = canvas(1, 1);
  probe.font = `600 ${fontPx}px ${monoFont}`;
  const w = Math.ceil(padX * 2 + sq + gap + probe.measureText(label).width);
  const [c, ctx] = canvas(w + sh + m * 2, h + leg + sh + m * 2);
  const x = m, y = m;
  const colors = {
    n: { bg: P.card, fg: P.ink, border: P.ink },
    o: { bg: theme === "day" ? "rgba(251,248,242,0.8)" : "rgba(21,39,64,0.8)", fg: P.ink3, border: P.ink3 },
    s: { bg: P.ink, fg: P.card, border: P.ink },
    h: { bg: P.tomato, fg: "#ffffff", border: P.ink },
  }[variant];

  if (sh) {
    ctx.fillStyle = variant === "h" ? P.ink : P.ink;
    ctx.fillRect(x + sh, y + sh, w, h);
  }
  // leg
  ctx.fillStyle = colors.border;
  ctx.fillRect(x + w / 2 - DPR, y + h, 2 * DPR, leg);
  // body
  ctx.fillStyle = colors.bg;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = 1.5 * DPR;
  ctx.strokeStyle = colors.border;
  if (variant === "o") ctx.setLineDash([3 * DPR, 2 * DPR]);
  ctx.strokeRect(x + 0.75 * DPR, y + 0.75 * DPR, w - 1.5 * DPR, h - 1.5 * DPR);
  ctx.setLineDash([]);

  let tx = x + padX;
  if (sq) {
    const vc = verdict === "great" ? P.great : verdict === "fair" ? P.fair : P.high;
    ctx.globalAlpha = variant === "o" ? 0.55 : 1;
    ctx.fillStyle = vc;
    ctx.fillRect(tx, y + h / 2 - sq / 2, sq, sq);
    ctx.globalAlpha = 1;
    tx += sq + gap;
  }
  ctx.font = `600 ${fontPx}px ${monoFont}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = colors.fg;
  ctx.fillText(label, tx, y + h / 2 + 0.5 * DPR);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/** Cluster seal: count in the serif, cheapest rent underneath. */
function clusterImage(id: string): ImageData {
  const [, theme, countS, minS, z] = id.split("|") as [string, Theme, string, string, string];
  const P = PAL[theme];
  const count = Number(countS);
  const rad = (16 + Math.min(12, Math.log2(count) * 2.8)) * DPR;
  const sh = 2.5 * DPR;
  const size = Math.ceil(rad * 2 + sh + 4 * DPR);
  const [, ctx] = canvas(size, size);
  const cx = rad + 2 * DPR;
  const inZone = z === "z";
  ctx.beginPath();
  ctx.arc(cx + sh, cx + sh, rad, 0, Math.PI * 2);
  ctx.fillStyle = P.ink;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cx, rad, 0, Math.PI * 2);
  ctx.fillStyle = inZone ? P.tomato : P.card;
  ctx.fill();
  ctx.lineWidth = 2 * DPR;
  ctx.strokeStyle = P.ink;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cx, rad - 4 * DPR, 0, Math.PI * 2);
  ctx.setLineDash([2 * DPR, 2 * DPR]);
  ctx.lineWidth = 1 * DPR;
  ctx.strokeStyle = inZone ? "rgba(255,255,255,0.7)" : P.ink3;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = inZone ? "#ffffff" : P.ink;
  ctx.font = `700 ${15 * DPR}px ${serifFont}`;
  ctx.fillText(String(count), cx, cx - 4 * DPR);
  ctx.font = `600 ${8.5 * DPR}px ${monoFont}`;
  ctx.fillText(`${shortRupees(Number(minS))}+`, cx, cx + 8 * DPR);
  return ctx.getImageData(0, 0, size, size);
}

/** Street note: a diamond sticker with a legend letter. */
function noteImage(id: string): ImageData {
  const [, theme, cat, big] = id.split("|") as [string, Theme, string, string];
  const P = PAL[theme];
  const g = NOTE_GLYPH[cat] ?? NOTE_GLYPH.TIP;
  const s = (big === "1" ? 13 : 10.5) * DPR;
  const size = Math.ceil(s * 2 + 6 * DPR);
  const [, ctx] = canvas(size, size);
  const cx = size / 2 - DPR;
  const diamond = (ox: number) => {
    ctx.beginPath();
    ctx.moveTo(cx + ox, cx - s + ox);
    ctx.lineTo(cx + s + ox, cx + ox);
    ctx.lineTo(cx + ox, cx + s + ox);
    ctx.lineTo(cx - s + ox, cx + ox);
    ctx.closePath();
  };
  diamond(2 * DPR);
  ctx.fillStyle = P.ink;
  ctx.fill();
  diamond(0);
  ctx.fillStyle = theme === "night" && g.color === "#1b1916" ? "#8fb3dc" : g.color;
  ctx.fill();
  ctx.lineWidth = 1.5 * DPR;
  ctx.strokeStyle = P.ink;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 ${(big === "1" ? 11 : 9) * DPR}px ${monoFont}`;
  ctx.fillText(g.letter, cx, cx + 0.5 * DPR);
  return ctx.getImageData(0, 0, size, size);
}

/** Diagonal risograph hatch for a travel-time zone. */
function hatchImage(color: string): ImageData {
  const n = 9 * DPR;
  const [c, ctx] = canvas(n, n);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.4 * DPR;
  ctx.beginPath();
  for (const o of [-n, 0, n]) {
    ctx.moveTo(o, n);
    ctx.lineTo(o + n, 0);
  }
  ctx.stroke();
  return ctx.getImageData(0, 0, c.width, c.height);
}

function tiltFor(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 50) - 25) / 10; // -2.5° … 2.5°
}

// ---------------------------------------------------------------------------------------

function listingFC(items: ScoredListing[], hasAnchors: boolean): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: items.map(l => {
      const zone = !hasAnchors ? "na" : l.inZone ? "in" : "out";
      return {
        type: "Feature",
        geometry: { type: "Point", coordinates: [l.longitude, l.latitude] },
        properties: {
          id: l.id,
          rent: l.rent,
          label: shortRupees(l.rent),
          verdict: l.pulse.verdict ?? "none",
          zone,
          inZoneN: zone === "in" ? 1 : 0,
          tilt: tiltFor(l.id),
          sortKey: hasAnchors ? (zone === "out" ? 200 : 0) + (100 - (l.fit ?? 0)) : (l.pulse.delta ?? 0) * 100 + 50,
        },
      };
    }),
  };
}

function zonesFC(anchors: Anchor[], contours: Record<string, Contour[] | undefined>): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  anchors.forEach((a, i) => {
    const cs = contours[a.id] ?? [];
    cs.forEach((c, k) =>
      features.push({
        type: "Feature",
        geometry: c.geometry,
        properties: { idx: i % ANCHOR_COLORS.length, color: ANCHOR_COLORS[i % ANCHOR_COLORS.length], outer: k === cs.length - 1 ? 1 : 0 },
      }),
    );
  });
  return { type: "FeatureCollection", features };
}

function maskFC(zone: AreaGeometry | null): GeoJSON.FeatureCollection {
  if (!zone) return EMPTY;
  const holes = (zone.type === "Polygon" ? [zone.coordinates] : zone.coordinates).map(p => p[0]);
  const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  return {
    type: "FeatureCollection",
    features: [
      { type: "Feature", geometry: { type: "Polygon", coordinates: [world, ...holes] }, properties: {} },
      { type: "Feature", geometry: zone, properties: { edge: 1 } },
    ],
  };
}

const METRO_FC: GeoJSON.FeatureCollection = {
  type: "FeatureCollection",
  features: METRO_STATIONS.map(s => ({
    type: "Feature",
    geometry: { type: "Point", coordinates: [s.lng, s.lat] },
    properties: { name: s.name, color: METRO_LINE_COLORS[s.lines[0]], interchange: s.lines.length > 1 ? 1 : 0 },
  })),
};

function setData(map: mapboxgl.Map, id: string, data: GeoJSON.FeatureCollection) {
  (map.getSource(id) as mapboxgl.GeoJSONSource | undefined)?.setData(data);
}

/** Paint/layout values that depend on the theme; reapplied when it flips. */
function applyTheme(map: mapboxgl.Map, theme: Theme) {
  const P = PAL[theme];
  const set = (layer: string, prop: string, value: unknown) => {
    if (map.getLayer(layer)) map.setPaintProperty(layer, prop as never, value as never);
  };
  set("mask", "fill-color", P.paper);
  set("mask", "fill-opacity", theme === "day" ? 0.62 : 0.58);
  set("lifezone-line", "line-color", P.ink);
  set("lifezone-cut", "line-color", P.tomato);
  set("routes-casing", "line-color", P.paper);
  set("route-pulse", "circle-color", P.ink);
  set("route-pulse", "circle-stroke-color", P.paper);
  set("metro-dots", "circle-stroke-color", P.ink);
  set("metro-labels", "text-color", P.ink);
  set("metro-labels", "text-halo-color", P.paper);
  set("listing-dots", "circle-color", ["case", ["==", ["get", "zone"], "out"], P.ink3, P.ink]);
  set("listing-dots", "circle-stroke-color", P.paper);
  set("report-pins", "circle-stroke-color", P.ink);
  set("visits-line", "line-color", P.ink);
  set("visits-stops", "circle-color", ["case", ["==", ["get", "order"], 0], P.tomato, P.ink]);
  set("visits-stops", "circle-stroke-color", P.paper);
  set("visits-labels", "text-color", ["case", ["==", ["get", "order"], 0], "#ffffff", P.paper]);
  const img = (prefix: string) => ["concat", prefix, theme, "|"];
  if (map.getLayer("listing-tags"))
    map.setLayoutProperty("listing-tags", "icon-image", [
      "concat", ...img("tag|").slice(1), ["case", ["==", ["get", "zone"], "out"], "o", "n"], "|", ["get", "verdict"], "|", ["get", "label"],
    ] as never);
  if (map.getLayer("listing-focus"))
    map.setLayoutProperty("listing-focus", "icon-image", ["concat", "tag|", theme, "|", ["get", "variant"], "|", ["get", "verdict"], "|", ["get", "label"]] as never);
  if (map.getLayer("clusters"))
    map.setLayoutProperty("clusters", "icon-image", [
      "concat", "cl|", theme, "|", ["to-string", ["get", "point_count"]], "|", ["to-string", ["get", "minRent"]], "|", ["case", [">", ["get", "inZone"], 0], "z", "n"],
    ] as never);
  if (map.getLayer("note-pins"))
    map.setLayoutProperty("note-pins", "icon-image", ["concat", "note|", theme, "|", ["get", "category"], "|", ["case", [">=", ["get", "upvotes"], 15], "1", "0"]] as never);
}

export default function AtlasMap(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef(props);
  cb.current = props;

  // ---------- init ----------
  useEffect(() => {
    if (!container.current) return;
    const css = getComputedStyle(document.body);
    const mono = css.getPropertyValue("--font-plex-mono").trim();
    const serif = css.getPropertyValue("--font-fraunces").trim();
    if (mono) monoFont = `${mono}, ui-monospace, monospace`;
    if (serif) serifFont = `${serif}, Georgia, serif`;

    const { initial, light } = cb.current;
    const map = new mapboxgl.Map({
      container: container.current,
      style: "mapbox://styles/mapbox/standard",
      center: initial.center,
      zoom: initial.zoom,
      pitch: initial.pitch,
      projection: "globe",
      attributionControl: false,
      config: {
        basemap: { lightPreset: light, theme: "monochrome", showPointOfInterestLabels: false, showTransitLabels: false, show3dObjects: true },
      },
    } as mapboxgl.MapOptions);
    map.addControl(
      new mapboxgl.AttributionControl({ compact: true, customAttribution: "Metro stations © OpenStreetMap contributors" }),
      "bottom-right",
    );
    mapRef.current = map;

    map.on("styleimagemissing", e => {
      const id = e.id as string;
      if (map.hasImage(id)) return;
      if (id.startsWith("tag|")) map.addImage(id, tagImage(id), { pixelRatio: DPR });
      else if (id.startsWith("cl|")) map.addImage(id, clusterImage(id), { pixelRatio: DPR });
      else if (id.startsWith("note|")) map.addImage(id, noteImage(id), { pixelRatio: DPR });
    });

    map.on("style.load", async () => {
      await document.fonts?.ready;
      ANCHOR_COLORS.forEach((color, i) => map.addImage(`hatch-${i}`, hatchImage(color), { pixelRatio: DPR }));

      for (const id of ["zones", "mask", "skyline", "route-pulse", "notes", "reports", "visits", "focus"]) {
        map.addSource(id, { type: "geojson", data: EMPTY });
      }
      map.addSource("routes", { type: "geojson", data: EMPTY, lineMetrics: true });
      map.addSource("metro", { type: "geojson", data: METRO_FC });
      map.addSource("listings", {
        type: "geojson",
        data: EMPTY,
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 48,
        clusterProperties: { minRent: ["min", ["get", "rent"]], inZone: ["+", ["get", "inZoneN"]] },
      });

      const E = { "fill-emissive-strength": 1 };
      map.addLayer({
        id: "zones-hatch", type: "fill", source: "zones", slot: "bottom", filter: ["==", ["get", "outer"], 1],
        paint: { "fill-pattern": ["concat", "hatch-", ["to-string", ["get", "idx"]]], "fill-opacity": 0.6, ...E },
      });
      map.addLayer({
        id: "mask", type: "fill", source: "mask", slot: "middle", filter: ["!", ["has", "edge"]],
        paint: { "fill-color": PAL.day.paper, "fill-opacity": 0.62, ...E },
      });
      map.addLayer({
        id: "zones-line", type: "line", source: "zones", slot: "middle",
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["case", ["==", ["get", "outer"], 1], 1.8, 0.9],
          "line-opacity": ["case", ["==", ["get", "outer"], 1], 1, 0.55],
          "line-dasharray": ["literal", [3, 2]],
          "line-emissive-strength": 1,
        },
      });
      map.addLayer({
        id: "lifezone-line", type: "line", source: "mask", slot: "middle", filter: ["has", "edge"],
        paint: { "line-color": PAL.day.ink, "line-width": 2.4, "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "lifezone-cut", type: "line", source: "mask", slot: "middle", filter: ["has", "edge"],
        paint: { "line-color": PAL.day.tomato, "line-width": 1.2, "line-offset": -4, "line-dasharray": ["literal", [1.5, 2]], "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "skyline", type: "fill-extrusion", source: "skyline", slot: "middle",
        paint: {
          "fill-extrusion-color": ["interpolate", ["linear"], ["get", "median"], 5000, "#0f8b8d", 9000, "#6aa84f", 13000, "#c98a10", 18000, "#d4612a", 25000, "#e2492f"],
          "fill-extrusion-height": ["interpolate", ["linear"], ["get", "median"], 4000, 80, 10000, 700, 20000, 1700, 30000, 2600],
          "fill-extrusion-opacity": 0.85,
          "fill-extrusion-emissive-strength": 0.7,
        },
      });
      map.addLayer({
        id: "routes-casing", type: "line", source: "routes", slot: "middle",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": PAL.day.paper, "line-width": 8, "line-trim-offset": [0, 1], "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "routes-line", type: "line", source: "routes", slot: "middle",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-width": 4, "line-trim-offset": [0, 1], "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "visits-line", type: "line", source: "visits", slot: "middle", filter: ["==", ["geometry-type"], "LineString"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": PAL.day.ink, "line-width": 3, "line-dasharray": ["literal", [2, 1.2]], "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "metro-dots", type: "circle", source: "metro", minzoom: 10,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 2.5, 15, 5.5],
          "circle-color": ["get", "color"],
          "circle-stroke-color": PAL.day.ink,
          "circle-stroke-width": ["case", ["==", ["get", "interchange"], 1], 2.2, 1.2],
          "circle-emissive-strength": 1,
        },
      });
      map.addLayer({
        id: "metro-labels", type: "symbol", source: "metro", minzoom: 13.2,
        layout: {
          "text-field": ["upcase", ["get", "name"]],
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"],
          "text-size": 10,
          "text-letter-spacing": 0.08,
          "text-offset": [0, 1.1],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: { "text-color": PAL.day.ink, "text-halo-color": PAL.day.paper, "text-halo-width": 1.6, "text-emissive-strength": 1 },
      });
      map.addLayer({
        id: "report-pins", type: "circle", source: "reports",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 3.5, 15, 6.5],
          "circle-color": ["match", ["get", "outcome"], "FULL", OUTCOME_COLOR.FULL, "PARTIAL", OUTCOME_COLOR.PARTIAL, "NONE", OUTCOME_COLOR.NONE, OUTCOME_COLOR.NOT_YET],
          "circle-stroke-color": PAL.day.ink,
          "circle-stroke-width": 1.5,
          "circle-emissive-strength": 1,
        },
      });
      map.addLayer({
        id: "note-pins", type: "symbol", source: "notes",
        layout: { "icon-image": "note|day|TIP|0", "icon-allow-overlap": true, "symbol-sort-key": ["-", 0, ["get", "upvotes"]] },
        paint: { "icon-emissive-strength": 1 },
      });
      map.addLayer({
        id: "route-pulse", type: "circle", source: "route-pulse",
        paint: { "circle-radius": 5, "circle-color": PAL.day.ink, "circle-stroke-color": PAL.day.paper, "circle-stroke-width": 2, "circle-emissive-strength": 1 },
      });
      map.addLayer({
        id: "listing-dots", type: "circle", source: "listings", filter: ["!", ["has", "point_count"]],
        paint: { "circle-radius": 3, "circle-color": PAL.day.ink, "circle-stroke-color": PAL.day.paper, "circle-stroke-width": 1, "circle-emissive-strength": 1 },
      });
      map.addLayer({
        id: "clusters", type: "symbol", source: "listings", filter: ["has", "point_count"],
        layout: { "icon-image": "cl|day|1|0|n", "icon-allow-overlap": true },
        paint: { "icon-emissive-strength": 1 },
      });
      map.addLayer({
        id: "listing-tags", type: "symbol", source: "listings", filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": "tag|day|n|none|",
          "icon-anchor": "bottom",
          "icon-rotate": ["get", "tilt"],
          "icon-allow-overlap": false,
          "icon-padding": 1,
          "symbol-sort-key": ["get", "sortKey"],
        },
        paint: { "icon-emissive-strength": 1 },
      });
      map.addLayer({
        id: "listing-focus", type: "symbol", source: "focus",
        layout: { "icon-image": "tag|day|s|none|", "icon-anchor": "bottom", "icon-allow-overlap": true, "icon-ignore-placement": true },
        paint: { "icon-emissive-strength": 1 },
      });
      map.addLayer({
        id: "visits-stops", type: "circle", source: "visits", filter: ["==", ["geometry-type"], "Point"],
        paint: { "circle-radius": 11, "circle-color": PAL.day.ink, "circle-stroke-color": PAL.day.paper, "circle-stroke-width": 2, "circle-emissive-strength": 1 },
      });
      map.addLayer({
        id: "visits-labels", type: "symbol", source: "visits", filter: ["==", ["geometry-type"], "Point"],
        layout: {
          "text-field": ["case", ["==", ["get", "order"], 0], "S", ["to-string", ["get", "order"]]],
          "text-font": ["DIN Pro Bold", "Arial Unicode MS Bold"],
          "text-size": 12,
          "text-allow-overlap": true,
        },
        paint: { "text-color": PAL.day.paper, "text-emissive-strength": 1 },
      });

      applyTheme(map, cb.current.theme);
      setReady(true);
    });

    // ---------- interaction ----------
    map.on("click", e => {
      const p = cb.current;
      if (p.picking) {
        p.onPick([e.lngLat.lng, e.lngLat.lat]);
        return;
      }
      const layers = CLICKABLE.filter(l => map.getLayer(l) && map.getLayoutProperty(l, "visibility") !== "none");
      const f = layers.length ? map.queryRenderedFeatures(e.point, { layers })[0] : undefined;
      if (!f) return;
      const layer = f.layer?.id;
      if (layer === "clusters") {
        const src = map.getSource("listings") as mapboxgl.GeoJSONSource;
        src.getClusterExpansionZoom(f.properties!.cluster_id, (err, zoom) => {
          if (err || zoom == null) return;
          map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as LngLat, zoom: zoom + 0.3, duration: 700 });
        });
        return;
      }
      if (layer === "note-pins") return p.onFeature("notes", f.properties!.id);
      if (layer === "report-pins") return p.onFeature("reports", f.properties!.id);
      if (f.properties?.id) p.onSelect(f.properties.id);
    });

    let hovered: string | null = null;
    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, className: "paper-pop", offset: 12 });
    map.on("mousemove", e => {
      const p = cb.current;
      if (p.picking) {
        map.getCanvas().style.cursor = "crosshair";
        return;
      }
      const layers = CLICKABLE.filter(l => map.getLayer(l) && map.getLayoutProperty(l, "visibility") !== "none");
      const f = layers.length ? map.queryRenderedFeatures(e.point, { layers })[0] : undefined;
      map.getCanvas().style.cursor = f ? "pointer" : "";
      const lid = f?.layer?.id;
      const id = f && (lid === "listing-tags" || lid === "listing-dots" || lid === "listing-focus") ? (f.properties?.id as string) : null;
      if (id !== hovered) {
        hovered = id;
        p.onHover(id);
      }
      const hex = !f && map.getLayer("skyline") && p.skyline ? map.queryRenderedFeatures(e.point, { layers: ["skyline"] })[0] : undefined;
      if (hex) {
        const { median, n } = hex.properties as { median: number; n: number };
        popup
          .setLngLat(e.lngLat)
          .setHTML(`<div style="font-size:12px"><b style="font-family:var(--font-plex-mono)">${shortRupees(median)}</b> per bed / month<div style="opacity:.65;margin-top:2px">median of ${n} listing${n === 1 ? "" : "s"}</div></div>`)
          .addTo(map);
      } else {
        popup.remove();
      }
    });
    map.on("mouseout", () => popup.remove());

    const report = () => {
      const b = map.getBounds();
      if (!b) return;
      cb.current.onViewChange([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], map.getZoom());
    };
    map.on("moveend", report);
    map.once("idle", report);

    // The map sits in a flex cell, so follow the container rather than the window.
    const ro = new ResizeObserver(() => map.resize());
    ro.observe(container.current);

    return () => {
      ro.disconnect();
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const map = mapRef.current;

  // ---------- data ----------
  useEffect(() => {
    if (ready && map) setData(map, "listings", listingFC(props.listings, props.hasAnchors));
  }, [ready, map, props.listings, props.hasAnchors]);

  useEffect(() => {
    if (!ready || !map) return;
    const vis = props.listingsVisible ? "visible" : "none";
    for (const l of ["listing-tags", "listing-dots", "clusters"]) map.setLayoutProperty(l, "visibility", vis);
  }, [ready, map, props.listingsVisible]);

  useEffect(() => {
    if (!ready || !map) return;
    const fc = listingFC(props.focus, props.hasAnchors);
    fc.features.forEach(f => {
      f.properties!.variant = f.properties!.id === props.selectedId ? "s" : "h";
    });
    setData(map, "focus", fc);
  }, [ready, map, props.focus, props.selectedId, props.hasAnchors]);

  useEffect(() => {
    if (ready && map) setData(map, "zones", zonesFC(props.anchors, props.contours));
  }, [ready, map, props.anchors, props.contours]);

  useEffect(() => {
    if (ready && map) setData(map, "mask", maskFC(props.lifeZone));
  }, [ready, map, props.lifeZone]);

  useEffect(() => {
    if (ready && map) setData(map, "notes", props.notes ?? EMPTY);
  }, [ready, map, props.notes]);

  useEffect(() => {
    if (ready && map) setData(map, "reports", props.reports ?? EMPTY);
  }, [ready, map, props.reports]);

  useEffect(() => {
    if (ready && map) setData(map, "visits", props.visits ?? EMPTY);
  }, [ready, map, props.visits]);

  useEffect(() => {
    if (!ready || !map) return;
    setData(map, "skyline", props.skyline ?? EMPTY);
    if (props.skyline && map.getPitch() < 40) map.easeTo({ pitch: 58, duration: 900 });
  }, [ready, map, props.skyline]);

  useEffect(() => {
    if (!ready || !map) return;
    map.setLayoutProperty("metro-dots", "visibility", props.showMetro ? "visible" : "none");
    map.setLayoutProperty("metro-labels", "visibility", props.showMetro ? "visible" : "none");
  }, [ready, map, props.showMetro]);

  useEffect(() => {
    if (ready && map) map.setConfigProperty("basemap", "lightPreset", props.light);
  }, [ready, map, props.light]);

  useEffect(() => {
    if (ready && map) applyTheme(map, props.theme);
  }, [ready, map, props.theme]);

  useEffect(() => {
    if (!map) return;
    map.easeTo({ pitch: props.pitched ? 55 : 0, duration: 700 });
  }, [map, props.pitched]);

  // ---------- routes: draw on, then a dot rides each commute on a loop ----------
  useEffect(() => {
    if (!ready || !map) return;
    const routes = props.routes;
    const color = (id: string) => ANCHOR_COLORS[Math.max(0, props.anchors.findIndex(a => a.id === id)) % ANCHOR_COLORS.length];
    setData(map, "routes", {
      type: "FeatureCollection",
      features: routes.map(r => ({ type: "Feature", geometry: { type: "LineString", coordinates: r.coords }, properties: { color: color(r.anchorId) } })),
    });
    if (!routes.length) {
      setData(map, "route-pulse", EMPTY);
      return;
    }
    const samplers = routes.map(r => ({ at: lineSampler(r.coords), period: Math.min(7000, Math.max(2600, r.minutes * 180)) }));
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = now - start;
      const draw = Math.min(1, t / 1000);
      const eased = 1 - Math.pow(1 - draw, 3);
      map.setPaintProperty("routes-line", "line-trim-offset", [eased, 1]);
      map.setPaintProperty("routes-casing", "line-trim-offset", [eased, 1]);
      if (draw >= 1) {
        setData(map, "route-pulse", {
          type: "FeatureCollection",
          features: samplers.map((s, i) => ({ type: "Feature", geometry: { type: "Point", coordinates: s.at(((t - 1000) / s.period + i * 0.17) % 1) }, properties: {} })),
        });
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [ready, map, props.routes, props.anchors]);

  // ---------- camera ----------
  useEffect(() => {
    const cmd = props.camera;
    if (!map || !cmd) return;
    const padding = props.padding;
    if (cmd.kind === "fly") {
      map.flyTo({
        center: cmd.center,
        zoom: cmd.zoom ?? map.getZoom(),
        pitch: cmd.pitch ?? map.getPitch(),
        bearing: cmd.bearing ?? map.getBearing(),
        duration: cmd.duration ?? 1600,
        padding,
        essential: true,
      });
    } else {
      map.fitBounds([[cmd.bounds[0], cmd.bounds[1]], [cmd.bounds[2], cmd.bounds[3]]], { padding, maxZoom: cmd.maxZoom ?? 14.5, duration: 1500, pitch: map.getPitch() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, props.camera]);

  // ---------- idle globe spin on the front page ----------
  useEffect(() => {
    if (!map || !props.spin) return;
    let stop = false;
    let interacting = false;
    const spin = () => {
      if (stop || interacting || map.getZoom() > 5) return;
      const c = map.getCenter();
      map.easeTo({ center: [c.lng - 6, c.lat], duration: 1000, easing: n => n });
    };
    const down = () => (interacting = true);
    const up = () => {
      interacting = false;
      spin();
    };
    map.on("mousedown", down);
    map.on("touchstart", down);
    map.on("mouseup", up);
    map.on("touchend", up);
    map.on("moveend", spin);
    spin();
    return () => {
      stop = true;
      map.off("mousedown", down);
      map.off("touchstart", down);
      map.off("mouseup", up);
      map.off("touchend", up);
      map.off("moveend", spin);
    };
  }, [map, props.spin]);

  // ---------- DOM markers: anchors (draggable numerals) and the owner's draft pin ----------
  const anchorMarkers = useRef(new Map<string, { marker: mapboxgl.Marker; el: HTMLDivElement }>());
  const [anchorEls, setAnchorEls] = useState<Record<string, HTMLDivElement>>({});

  useEffect(() => {
    if (!map) return;
    const live = anchorMarkers.current;
    const ids = new Set(props.anchors.map(a => a.id));
    for (const [id, m] of live) {
      if (!ids.has(id)) {
        m.marker.remove();
        live.delete(id);
      }
    }
    for (const a of props.anchors) {
      const existing = live.get(a.id);
      if (existing) {
        const cur = existing.marker.getLngLat();
        if (Math.abs(cur.lng - a.lng) > 1e-7 || Math.abs(cur.lat - a.lat) > 1e-7) existing.marker.setLngLat([a.lng, a.lat]);
        continue;
      }
      const el = document.createElement("div");
      el.className = "anchor-marker";
      const marker = new mapboxgl.Marker({ element: el, draggable: true, anchor: "top" }).setLngLat([a.lng, a.lat]).addTo(map);
      marker.on("dragend", () => {
        const ll = marker.getLngLat();
        cb.current.onAnchorMove(a.id, [ll.lng, ll.lat]);
      });
      live.set(a.id, { marker, el });
    }
    setAnchorEls(Object.fromEntries([...live].map(([id, m]) => [id, m.el])));
  }, [map, props.anchors]);

  const draftRef = useRef<mapboxgl.Marker | null>(null);
  const [draftEl, setDraftEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!map) return;
    if (!props.draftPin) {
      draftRef.current?.remove();
      draftRef.current = null;
      setDraftEl(null);
      return;
    }
    if (!draftRef.current) {
      const el = document.createElement("div");
      el.className = "anchor-marker";
      const marker = new mapboxgl.Marker({ element: el, draggable: true, anchor: "bottom" }).setLngLat(props.draftPin).addTo(map);
      marker.on("dragend", () => {
        const ll = marker.getLngLat();
        cb.current.onDraftMove([ll.lng, ll.lat]);
      });
      draftRef.current = marker;
      setDraftEl(el);
    } else {
      draftRef.current.setLngLat(props.draftPin);
    }
  }, [map, props.draftPin]);

  return (
    <>
      {/* mapbox-gl.css forces position:relative on the container, so size it from a wrapper. */}
      <div className="absolute inset-0">
        <div ref={container} className="h-full w-full" />
      </div>
      {props.anchors.map((a, i) => {
        const el = anchorEls[a.id];
        if (!el) return null;
        const color = ANCHOR_COLORS[i % ANCHOR_COLORS.length];
        return createPortal(
          <div className="flex -translate-y-[17px] flex-col items-center" title="Drag to move">
            <span
              className="grid h-[34px] w-[34px] place-items-center rounded-full border-2 border-ink font-display text-[17px] font-bold text-white"
              style={{ background: color, boxShadow: "2px 2px 0 var(--color-ink)" }}
            >
              {i + 1}
            </span>
            <span className="mt-1.5 max-w-[150px] truncate border-[1.5px] border-ink bg-card px-1.5 py-[1px] font-mono text-[10px] font-semibold uppercase tracking-wide text-ink">
              {a.label}
            </span>
          </div>,
          el,
          a.id,
        );
      })}
      {draftEl &&
        createPortal(
          <div className="flex flex-col items-center" title="Drag to adjust">
            <span className="border-[1.5px] border-ink bg-tomato px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-white" style={{ boxShadow: "2px 2px 0 var(--color-ink)" }}>
              Your place
            </span>
            <span className="h-4 w-[2px] bg-ink" />
            <span className="h-2.5 w-2.5 rotate-45 border-2 border-ink bg-tomato" />
          </div>,
          draftEl,
        )}
    </>
  );
}
