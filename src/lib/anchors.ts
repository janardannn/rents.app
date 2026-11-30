import type { AreaGeometry, LngLat } from "@/lib/geo";

export type AnchorKind = "work" | "study" | "gym" | "family" | "partner" | "other";
export type TravelMode = "drive" | "cycle" | "walk";
export type Frequency = "daily" | "often" | "weekly";

/** A place your life happens at: the thing rentals get measured against. */
export interface Anchor {
  id: string;
  kind: AnchorKind;
  label: string;
  lng: number;
  lat: number;
  minutes: number; // longest one-way trip you'd accept
  mode: TravelMode;
  freq: Frequency;
}

export const MAX_ANCHORS = 4;
// Risograph inks for the user's places (tomato is reserved for brand/selection, forest for "great").
export const ANCHOR_COLORS = ["#2b59c3", "#7a3fa0", "#0f8b8d", "#b5651d"];

export const KIND_META: Record<AnchorKind, { label: string; prompt: string }> = {
  work: { label: "Work", prompt: "Office or workplace" },
  study: { label: "College", prompt: "College or coaching" },
  gym: { label: "Gym", prompt: "Gym, studio or court" },
  family: { label: "Family", prompt: "Parents or family" },
  partner: { label: "Partner", prompt: "Partner or best friend" },
  other: { label: "Other", prompt: "Anywhere you go often" },
};

export const MODE_META: Record<TravelMode, { label: string; profile: string; verb: string }> = {
  drive: { label: "Drive", profile: "mapbox/driving-traffic", verb: "by road, in traffic" },
  cycle: { label: "Cycle", profile: "mapbox/cycling", verb: "by cycle" },
  walk: { label: "Walk", profile: "mapbox/walking", verb: "on foot" },
};

export const FREQ_META: Record<Frequency, { label: string; perWeek: number }> = {
  daily: { label: "Every weekday", perWeek: 5 },
  often: { label: "Few times a week", perWeek: 3 },
  weekly: { label: "Once a week", perWeek: 1 },
};

export function anchorColor(anchors: Anchor[], id: string): string {
  const i = anchors.findIndex(a => a.id === id);
  return ANCHOR_COLORS[(i < 0 ? 0 : i) % ANCHOR_COLORS.length];
}

export function newAnchorId(): string {
  return Math.random().toString(36).slice(2, 8);
}

// ---------- URL encoding: kind~label~lng~lat~minutes~mode~freq joined by "|" ----------

const KINDS: AnchorKind[] = ["work", "study", "gym", "family", "partner", "other"];
const MODE_CODE: Record<TravelMode, string> = { drive: "d", cycle: "c", walk: "w" };
const FREQ_CODE: Record<Frequency, string> = { daily: "d", often: "o", weekly: "w" };
const invert = <T extends string>(m: Record<T, string>) =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k])) as Record<string, T>;
const CODE_MODE = invert(MODE_CODE);
const CODE_FREQ = invert(FREQ_CODE);

export function encodeAnchors(anchors: Anchor[]): string {
  return anchors
    .map(a => [a.kind, a.label.replace(/[~|]/g, " "), a.lng.toFixed(5), a.lat.toFixed(5), a.minutes, MODE_CODE[a.mode], FREQ_CODE[a.freq]].join("~"))
    .join("|");
}

export function decodeAnchors(raw: string | null): Anchor[] {
  if (!raw) return [];
  const out: Anchor[] = [];
  for (const part of raw.split("|")) {
    const [kind, label, lng, lat, mins, mode, freq] = part.split("~");
    const x = Number(lng), y = Number(lat), m = Number(mins);
    if (!KINDS.includes(kind as AnchorKind) || !isFinite(x) || !isFinite(y)) continue;
    out.push({
      id: newAnchorId(),
      kind: kind as AnchorKind,
      label: label || KIND_META[kind as AnchorKind].label,
      lng: x,
      lat: y,
      minutes: Math.min(60, Math.max(5, isFinite(m) ? m : 30)),
      mode: CODE_MODE[mode] ?? "drive",
      freq: CODE_FREQ[freq] ?? "daily",
    });
    if (out.length === MAX_ANCHORS) break;
  }
  return out;
}

// ---------- Mapbox Isochrone + Directions ----------

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN!;

/**
 * Commutes are judged on a weekday clock, not at whatever time someone happens to browse.
 * `hour` is the departure time in Bengaluru (default 09:00 rush hour; the time machine moves
 * it, half hours allowed). Returns the next weekday at that time as "YYYY-MM-DDThh:mm"
 * (local time at origin), which only the driving-traffic profile uses.
 */
export const DEFAULT_HOUR = 9;

export function departAt(hour = DEFAULT_HOUR, now = new Date()): string {
  const ist = new Date(now.getTime() + (330 + now.getTimezoneOffset()) * 60000);
  const d = new Date(ist);
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  if (ist.getHours() * 60 + ist.getMinutes() >= h * 60 + m - 15) d.setDate(d.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(h)}:${pad(m)}`;
}

/** @deprecated kept for callers that only need rush hour */
export const rushHourDepartAt = (now = new Date()) => departAt(DEFAULT_HOUR, now);

function departParam(mode: TravelMode, hour: number): string {
  return mode === "drive" ? `&depart_at=${departAt(hour)}` : "";
}

export interface Contour {
  minutes: number;
  geometry: AreaGeometry;
}

/** Three nested contours, e.g. 30 → [10, 20, 30]. */
export function contourSteps(max: number): number[] {
  const steps = [Math.round(max / 3), Math.round((2 * max) / 3), max].map(m => Math.max(5, m));
  return [...new Set(steps)].sort((a, b) => a - b);
}

const isoCache = new Map<string, Promise<Contour[]>>();

export function fetchContours(a: Anchor, hour = DEFAULT_HOUR): Promise<Contour[]> {
  const steps = contourSteps(a.minutes);
  const key = `${a.mode}:${a.lng.toFixed(4)},${a.lat.toFixed(4)}:${steps.join(",")}${departParam(a.mode, hour)}`;
  let p = isoCache.get(key);
  if (!p) {
    const url =
      `https://api.mapbox.com/isochrone/v1/${MODE_META[a.mode].profile}/${a.lng},${a.lat}` +
      `?contours_minutes=${steps.join(",")}&polygons=true&denoise=1&generalize=25${departParam(a.mode, hour)}&access_token=${TOKEN}`;
    p = fetch(url)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`isochrone ${r.status}`))))
      .then((fc: GeoJSON.FeatureCollection) =>
        fc.features
          .map(f => ({ minutes: Number(f.properties?.contour), geometry: f.geometry as AreaGeometry }))
          .sort((x, y) => x.minutes - y.minutes),
      );
    p.catch(() => isoCache.delete(key));
    isoCache.set(key, p);
  }
  return p;
}

export interface Route {
  anchorId: string;
  minutes: number;
  meters: number;
  coords: LngLat[];
}

const routeCache = new Map<string, Promise<Omit<Route, "anchorId">>>();

export function fetchRoute(from: LngLat, a: Anchor, hour = DEFAULT_HOUR): Promise<Route> {
  const key = `${a.mode}:${from[0].toFixed(5)},${from[1].toFixed(5)}:${a.lng.toFixed(5)},${a.lat.toFixed(5)}${departParam(a.mode, hour)}`;
  let p = routeCache.get(key);
  if (!p) {
    const url =
      `https://api.mapbox.com/directions/v5/${MODE_META[a.mode].profile}/${from[0]},${from[1]};${a.lng},${a.lat}` +
      `?geometries=geojson&overview=full${departParam(a.mode, hour)}&access_token=${TOKEN}`;
    p = fetch(url)
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(`directions ${r.status}`))))
      .then(d => {
        const r = d.routes?.[0];
        if (!r) throw new Error("no route");
        return { minutes: r.duration / 60, meters: r.distance, coords: r.geometry.coordinates as LngLat[] };
      });
    p.catch(() => routeCache.delete(key));
    routeCache.set(key, p);
  }
  return p.then(r => ({ ...r, anchorId: a.id }));
}

/** Short place name for a picked point (Mapbox Geocoding v6). */
export async function reverseGeocode(lng: number, lat: number): Promise<{ name: string; full: string; area: string | null } | null> {
  try {
    const res = await fetch(
      `https://api.mapbox.com/search/geocode/v6/reverse?longitude=${lng}&latitude=${lat}&language=en&limit=1&access_token=${TOKEN}`,
    );
    const d = await res.json();
    const p = d.features?.[0]?.properties;
    if (!p) return null;
    const ctx = p.context ?? {};
    return {
      name: p.name_preferred || p.name,
      full: p.full_address || p.place_formatted || p.name,
      // "Kalyan Nagar" reads better than "1st Cross Post 29" in titles and labels.
      area: ctx.locality?.name || ctx.neighborhood?.name || null,
    };
  } catch {
    return null;
  }
}
