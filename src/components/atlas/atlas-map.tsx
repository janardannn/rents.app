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
import { Icon, KIND_ICON } from "@/components/ui/icon";

mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

export type LightPreset = "dawn" | "day" | "dusk" | "night";

export type CameraCommand =
  | { kind: "fly"; center: LngLat; zoom?: number; pitch?: number; bearing?: number; duration?: number; t: number }
  | { kind: "fit"; bounds: Bounds; maxZoom?: number; t: number };

export interface Padding { top: number; right: number; bottom: number; left: number }

interface Props {
  initial: { center: LngLat; zoom: number; pitch: number };
  listings: ScoredListing[];
  focus: ScoredListing[]; // selected + hovered, drawn above everything and never clustered
  selectedId: string | null;
  hasAnchors: boolean;
  anchors: Anchor[];
  contours: Record<string, Contour[] | undefined>;
  lifeZone: AreaGeometry | null;
  routes: Route[];
  skyline: GeoJSON.FeatureCollection | null;
  showMetro: boolean;
  light: LightPreset;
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
  onAnchorMove: (id: string, p: LngLat) => void;
  onViewChange: (bounds: Bounds, zoom: number) => void;
}

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
const LISTING_LAYERS = ["listing-focus", "listing-tags", "listing-dots", "clusters"];
const MASK_OPACITY: Record<LightPreset, number> = { dawn: 0.4, day: 0.32, dusk: 0.45, night: 0.55 };

// ---------------------------------------------------------------------------------------
// Canvas-drawn symbols. Map text can't render "₹" (the basemap glyph sets predate it), so
// price tags and cluster bubbles are drawn on demand via `styleimagemissing`.
// ---------------------------------------------------------------------------------------

const DPR = 2;
let uiFont = "system-ui, sans-serif";

const VERDICT_DOT: Record<string, string> = { great: "#10b981", fair: "#f59e0b", high: "#f43f5e" };

function tagImage(id: string): ImageData {
  const [, variant, verdict, label] = id.split("|");
  const fontPx = (variant === "s" ? 13.5 : 12.5) * DPR;
  const padX = 9 * DPR;
  const h = (variant === "s" ? 27 : 24) * DPR;
  const tip = 5 * DPR;
  const dot = verdict !== "none" ? 7 * DPR : 0;
  const gap = dot ? 5 * DPR : 0;
  const m = 6 * DPR; // margin for the shadow

  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = `650 ${fontPx}px ${uiFont}`;
  const tw = probe.measureText(label).width;
  const w = Math.ceil(padX * 2 + dot + gap + tw);

  const c = document.createElement("canvas");
  c.width = w + m * 2;
  c.height = h + tip + m * 2;
  const ctx = c.getContext("2d")!;
  const x = m, y = m, r = h / 2;

  const palette = {
    n: { bg: "#ffffff", fg: "#141217", stroke: "" },
    o: { bg: "rgba(28,25,32,0.92)", fg: "#9a948e", stroke: "rgba(255,255,255,0.10)" },
    s: { bg: "#f75c5f", fg: "#ffffff", stroke: "#ffffff" },
    h: { bg: "#141217", fg: "#ffffff", stroke: "rgba(255,255,255,0.55)" },
  }[variant as "n" | "o" | "s" | "h"];

  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arc(x + w - r, y + r, r, -Math.PI / 2, Math.PI / 2);
  ctx.lineTo(x + w / 2 + tip, y + h);
  ctx.lineTo(x + w / 2, y + h + tip);
  ctx.lineTo(x + w / 2 - tip, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.arc(x + r, y + r, r, Math.PI / 2, (3 * Math.PI) / 2);
  ctx.closePath();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 5 * DPR;
  ctx.shadowOffsetY = 1.5 * DPR;
  ctx.fillStyle = palette.bg;
  ctx.fill();
  ctx.shadowColor = "transparent";
  if (palette.stroke) {
    ctx.lineWidth = (variant === "s" ? 2 : 1) * DPR;
    ctx.strokeStyle = palette.stroke;
    ctx.stroke();
  }

  let tx = x + padX;
  if (dot) {
    ctx.beginPath();
    ctx.arc(tx + dot / 2, y + h / 2, dot / 2, 0, Math.PI * 2);
    ctx.fillStyle = VERDICT_DOT[verdict] ?? "#888";
    ctx.globalAlpha = variant === "o" ? 0.55 : 1;
    ctx.fill();
    ctx.globalAlpha = 1;
    if (variant === "s") {
      ctx.lineWidth = 1.5 * DPR;
      ctx.strokeStyle = "#fff";
      ctx.stroke();
    }
    tx += dot + gap;
  }
  ctx.font = `650 ${fontPx}px ${uiFont}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = palette.fg;
  ctx.fillText(label, tx, y + h / 2 + 0.5 * DPR);
  return ctx.getImageData(0, 0, c.width, c.height);
}

function clusterImage(id: string): ImageData {
  const [, countS, minS, z] = id.split("|");
  const count = Number(countS);
  const rad = (17 + Math.min(13, Math.log2(count) * 3)) * DPR;
  const m = 8 * DPR;
  const size = Math.ceil(rad * 2 + m * 2);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const cx = size / 2;

  ctx.beginPath();
  ctx.arc(cx, cx, rad, 0, Math.PI * 2);
  ctx.shadowColor = z === "z" ? "rgba(247,92,95,0.55)" : "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 8 * DPR;
  ctx.fillStyle = z === "z" ? "#f75c5f" : "rgba(22,20,26,0.92)";
  ctx.fill();
  ctx.shadowColor = "transparent";
  ctx.lineWidth = 1.5 * DPR;
  ctx.strokeStyle = z === "z" ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.22)";
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.font = `700 ${14 * DPR}px ${uiFont}`;
  ctx.fillText(String(count), cx, cx - 4.5 * DPR);
  ctx.font = `500 ${9.5 * DPR}px ${uiFont}`;
  ctx.fillStyle = z === "z" ? "rgba(255,255,255,0.9)" : "rgba(255,255,255,0.62)";
  ctx.fillText(`${shortRupees(Number(minS))}+`, cx, cx + 8 * DPR);
  return ctx.getImageData(0, 0, size, size);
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
          // Lower sorts first and wins label collisions: best fit, then deals.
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
        properties: { color: ANCHOR_COLORS[i % ANCHOR_COLORS.length], outer: k === cs.length - 1 ? 1 : 0 },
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

export default function AtlasMap(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [ready, setReady] = useState(false);
  const cb = useRef(props);
  cb.current = props;

  // ---------- init ----------
  useEffect(() => {
    if (!container.current) return;
    const fam = getComputedStyle(document.body).getPropertyValue("--font-geist-sans").trim();
    if (fam) uiFont = `${fam}, system-ui, sans-serif`;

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
        basemap: { lightPreset: light, showPointOfInterestLabels: false, showTransitLabels: false, show3dObjects: true },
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
    });

    map.on("style.load", async () => {
      await document.fonts?.ready;

      map.addSource("zones", { type: "geojson", data: EMPTY });
      map.addSource("mask", { type: "geojson", data: EMPTY });
      map.addSource("skyline", { type: "geojson", data: EMPTY });
      map.addSource("routes", { type: "geojson", data: EMPTY, lineMetrics: true });
      map.addSource("route-pulse", { type: "geojson", data: EMPTY });
      map.addSource("metro", { type: "geojson", data: METRO_FC });
      map.addSource("listings", {
        type: "geojson",
        data: EMPTY,
        cluster: true,
        clusterMaxZoom: 12,
        clusterRadius: 46,
        clusterProperties: { minRent: ["min", ["get", "rent"]], inZone: ["+", ["get", "inZoneN"]] },
      });
      map.addSource("focus", { type: "geojson", data: EMPTY });

      map.addLayer({
        id: "zones-fill", type: "fill", source: "zones", slot: "bottom",
        paint: { "fill-color": ["get", "color"], "fill-opacity": 0.07, "fill-emissive-strength": 1 },
      });
      map.addLayer({
        id: "mask", type: "fill", source: "mask", slot: "middle", filter: ["!", ["has", "edge"]],
        paint: { "fill-color": "#050409", "fill-opacity": MASK_OPACITY[light], "fill-emissive-strength": 1 },
      });
      map.addLayer({
        id: "zones-line", type: "line", source: "zones", slot: "middle",
        paint: {
          "line-color": ["get", "color"],
          "line-width": ["case", ["==", ["get", "outer"], 1], 1.6, 0.8],
          "line-opacity": ["case", ["==", ["get", "outer"], 1], 0.85, 0.35],
          "line-dasharray": [2, 1.5],
          "line-emissive-strength": 1,
        },
      });
      map.addLayer({
        id: "lifezone-glow", type: "line", source: "mask", slot: "middle", filter: ["has", "edge"],
        paint: { "line-color": "#f75c5f", "line-width": 9, "line-blur": 7, "line-opacity": 0.55, "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "lifezone-line", type: "line", source: "mask", slot: "middle", filter: ["has", "edge"],
        paint: { "line-color": "#ffd9d4", "line-width": 1.6, "line-opacity": 0.95, "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "skyline", type: "fill-extrusion", source: "skyline", slot: "middle",
        paint: {
          "fill-extrusion-color": ["interpolate", ["linear"], ["get", "median"], 5000, "#2dd4bf", 9000, "#a3e635", 13000, "#fbbf24", 18000, "#fb923c", 25000, "#f43f5e"],
          "fill-extrusion-height": ["interpolate", ["linear"], ["get", "median"], 4000, 80, 10000, 700, 20000, 1700, 30000, 2600],
          "fill-extrusion-opacity": 0.8,
          "fill-extrusion-emissive-strength": 0.85,
        },
      });
      map.addLayer({
        id: "routes-glow", type: "line", source: "routes", slot: "middle",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-width": 12, "line-blur": 9, "line-opacity": 0.55, "line-trim-offset": [0, 1], "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "routes-line", type: "line", source: "routes", slot: "middle",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-width": 3.5, "line-trim-offset": [0, 1], "line-emissive-strength": 1 },
      });
      map.addLayer({
        id: "metro-dots", type: "circle", source: "metro", slot: "top", minzoom: 10,
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 2.5, 15, 6],
          "circle-color": ["get", "color"],
          "circle-stroke-color": ["case", ["==", ["get", "interchange"], 1], "#ffffff", "rgba(255,255,255,0.85)"],
          "circle-stroke-width": ["case", ["==", ["get", "interchange"], 1], 2.5, 1.2],
          "circle-emissive-strength": 1,
        },
      });
      map.addLayer({
        id: "metro-labels", type: "symbol", source: "metro", minzoom: 13.2,
        layout: {
          "text-field": ["get", "name"],
          "text-font": ["DIN Pro Medium", "Arial Unicode MS Regular"],
          "text-size": 11,
          "text-offset": [0, 1.1],
          "text-anchor": "top",
          "text-optional": true,
        },
        paint: { "text-color": "#ffffff", "text-halo-color": "rgba(0,0,0,0.75)", "text-halo-width": 1.4, "text-emissive-strength": 1 },
      });
      map.addLayer({
        id: "route-pulse", type: "circle", source: "route-pulse",
        paint: {
          "circle-radius": 5.5,
          "circle-color": ["get", "color"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 2,
          "circle-emissive-strength": 1,
        },
      });
      map.addLayer({
        id: "listing-dots", type: "circle", source: "listings", filter: ["!", ["has", "point_count"]],
        paint: {
          "circle-radius": 3.5,
          "circle-color": ["case", ["==", ["get", "zone"], "out"], "#57525c", "#ffffff"],
          "circle-stroke-color": "rgba(0,0,0,0.5)",
          "circle-stroke-width": 1,
          "circle-emissive-strength": 1,
        },
      });
      map.addLayer({
        id: "clusters", type: "symbol", source: "listings", filter: ["has", "point_count"],
        layout: {
          "icon-image": [
            "concat", "cl|", ["to-string", ["get", "point_count"]], "|", ["to-string", ["get", "minRent"]], "|",
            ["case", [">", ["get", "inZone"], 0], "z", "n"],
          ],
          "icon-allow-overlap": true,
        },
        paint: { "icon-emissive-strength": 1 },
      });
      map.addLayer({
        id: "listing-tags", type: "symbol", source: "listings", filter: ["!", ["has", "point_count"]],
        layout: {
          "icon-image": [
            "concat", "tag|", ["case", ["==", ["get", "zone"], "out"], "o", "n"], "|", ["get", "verdict"], "|", ["get", "label"],
          ],
          "icon-anchor": "bottom",
          "icon-offset": [0, -2],
          "icon-allow-overlap": false,
          "icon-padding": 1,
          "symbol-sort-key": ["get", "sortKey"],
        },
        paint: { "icon-emissive-strength": 1 },
      });
      map.addLayer({
        id: "listing-focus", type: "symbol", source: "focus",
        layout: {
          "icon-image": ["concat", "tag|", ["get", "variant"], "|", ["get", "verdict"], "|", ["get", "label"]],
          "icon-anchor": "bottom",
          "icon-offset": [0, -2],
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
        },
        paint: { "icon-emissive-strength": 1 },
      });

      setReady(true);
    });

    // ---------- interaction ----------
    map.on("click", e => {
      const p = cb.current;
      if (p.picking) {
        p.onPick([e.lngLat.lng, e.lngLat.lat]);
        return;
      }
      const f = map.queryRenderedFeatures(e.point, { layers: LISTING_LAYERS.filter(l => map.getLayer(l)) })[0];
      if (!f) return;
      if (f.layer?.id === "clusters") {
        const src = map.getSource("listings") as mapboxgl.GeoJSONSource;
        src.getClusterExpansionZoom(f.properties!.cluster_id, (err, zoom) => {
          if (err || zoom == null) return;
          map.easeTo({ center: (f.geometry as GeoJSON.Point).coordinates as LngLat, zoom: zoom + 0.3, duration: 700 });
        });
        return;
      }
      if (f.properties?.id) p.onSelect(f.properties.id);
    });

    let hovered: string | null = null;
    const popup = new mapboxgl.Popup({ closeButton: false, closeOnClick: false, className: "skyline-pop", offset: 12 });
    map.on("mousemove", e => {
      const p = cb.current;
      if (p.picking) {
        map.getCanvas().style.cursor = "crosshair";
        return;
      }
      const layers = LISTING_LAYERS.filter(l => map.getLayer(l));
      const f = layers.length ? map.queryRenderedFeatures(e.point, { layers })[0] : undefined;
      map.getCanvas().style.cursor = f ? "pointer" : "";
      const id = f && f.layer?.id !== "clusters" ? (f.properties?.id as string) : null;
      if (id !== hovered) {
        hovered = id;
        p.onHover(id);
      }
      const hex = !f && map.getLayer("skyline") && p.skyline ? map.queryRenderedFeatures(e.point, { layers: ["skyline"] })[0] : undefined;
      if (hex) {
        const { median, n } = hex.properties as { median: number; n: number };
        popup
          .setLngLat(e.lngLat)
          .setHTML(`<div style="font-size:12px"><b>${shortRupees(median)}</b> / bed / month<div style="opacity:.6;margin-top:2px">median of ${n} listing${n === 1 ? "" : "s"}</div></div>`)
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

    return () => {
      popup.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const map = mapRef.current;

  // ---------- data ----------
  useEffect(() => {
    if (!ready || !map) return;
    (map.getSource("listings") as mapboxgl.GeoJSONSource).setData(listingFC(props.listings, props.hasAnchors));
  }, [ready, map, props.listings, props.hasAnchors]);

  useEffect(() => {
    if (!ready || !map) return;
    const fc = listingFC(props.focus, props.hasAnchors);
    fc.features.forEach(f => {
      f.properties!.variant = f.properties!.id === props.selectedId ? "s" : "h";
    });
    (map.getSource("focus") as mapboxgl.GeoJSONSource).setData(fc);
  }, [ready, map, props.focus, props.selectedId, props.hasAnchors]);

  useEffect(() => {
    if (!ready || !map) return;
    (map.getSource("zones") as mapboxgl.GeoJSONSource).setData(zonesFC(props.anchors, props.contours));
  }, [ready, map, props.anchors, props.contours]);

  useEffect(() => {
    if (!ready || !map) return;
    (map.getSource("mask") as mapboxgl.GeoJSONSource).setData(maskFC(props.lifeZone));
  }, [ready, map, props.lifeZone]);

  useEffect(() => {
    if (!ready || !map) return;
    (map.getSource("skyline") as mapboxgl.GeoJSONSource).setData(props.skyline ?? EMPTY);
    if (props.skyline && map.getPitch() < 40) map.easeTo({ pitch: 58, duration: 900 });
  }, [ready, map, props.skyline]);

  useEffect(() => {
    if (!ready || !map) return;
    map.setLayoutProperty("metro-dots", "visibility", props.showMetro ? "visible" : "none");
    map.setLayoutProperty("metro-labels", "visibility", props.showMetro ? "visible" : "none");
  }, [ready, map, props.showMetro]);

  useEffect(() => {
    if (!ready || !map) return;
    map.setConfigProperty("basemap", "lightPreset", props.light);
    map.setPaintProperty("mask", "fill-opacity", MASK_OPACITY[props.light]);
  }, [ready, map, props.light]);

  useEffect(() => {
    if (!map) return;
    map.easeTo({ pitch: props.pitched ? 58 : 0, duration: 700 });
  }, [map, props.pitched]);

  // ---------- routes: draw-on, then a dot travels each commute on a loop ----------
  useEffect(() => {
    if (!ready || !map) return;
    const routes = props.routes;
    const color = (id: string) => ANCHOR_COLORS[Math.max(0, props.anchors.findIndex(a => a.id === id)) % ANCHOR_COLORS.length];
    (map.getSource("routes") as mapboxgl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: routes.map(r => ({ type: "Feature", geometry: { type: "LineString", coordinates: r.coords }, properties: { color: color(r.anchorId) } })),
    });
    const pulseSrc = map.getSource("route-pulse") as mapboxgl.GeoJSONSource;
    if (!routes.length) {
      pulseSrc.setData(EMPTY);
      return;
    }
    const samplers = routes.map(r => ({ at: lineSampler(r.coords), period: Math.min(7000, Math.max(2600, r.minutes * 180)), color: color(r.anchorId) }));
    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const t = now - start;
      const draw = Math.min(1, t / 1100);
      const eased = 1 - Math.pow(1 - draw, 3);
      map.setPaintProperty("routes-line", "line-trim-offset", [eased, 1]);
      map.setPaintProperty("routes-glow", "line-trim-offset", [eased, 1]);
      if (draw >= 1) {
        pulseSrc.setData({
          type: "FeatureCollection",
          features: samplers.map((s, i) => ({
            type: "Feature",
            geometry: { type: "Point", coordinates: s.at(((t - 1100) / s.period + i * 0.17) % 1) },
            properties: { color: s.color },
          })),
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
      map.fitBounds(
        [[cmd.bounds[0], cmd.bounds[1]], [cmd.bounds[2], cmd.bounds[3]]],
        { padding, maxZoom: cmd.maxZoom ?? 14.5, duration: 1600, pitch: map.getPitch() },
      );
    }
    // Padding is read at command time only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, props.camera]);

  // ---------- idle globe spin on the intro ----------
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

  // ---------- DOM markers: anchors (draggable) and the owner's draft pin ----------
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
      const marker = new mapboxgl.Marker({ element: el, draggable: true, anchor: "center" }).setLngLat([a.lng, a.lat]).addTo(map);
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
          <div className="relative flex flex-col items-center" title="Drag to move">
            <span className="absolute top-0 h-10 w-10 rounded-full animate-ping-slow" style={{ background: color }} />
            <span
              className="relative grid h-10 w-10 place-items-center rounded-full text-ink shadow-[0_6px_18px_rgba(0,0,0,0.5)] ring-[3px] ring-white"
              style={{ background: color }}
            >
              <Icon name={KIND_ICON[a.kind]} size={19} strokeWidth={2.2} />
            </span>
            <span className="mt-1.5 max-w-[140px] truncate rounded-full bg-ink/85 px-2 py-0.5 text-[11px] font-semibold text-fg backdrop-blur">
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
            <span className="rounded-full bg-coral px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg">Your place</span>
            <span className="h-3 w-[3px] bg-coral" />
            <span className="grid h-9 w-9 place-items-center rounded-full bg-coral text-white ring-4 ring-white/90 shadow-xl">
              <Icon name="home" size={18} strokeWidth={2.3} />
            </span>
          </div>,
          draftEl,
        )}
    </>
  );
}
