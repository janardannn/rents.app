export type LngLat = [number, number];
export type AreaGeometry = GeoJSON.Polygon | GeoJSON.MultiPolygon;

const R = 6371008.8;
const rad = (d: number) => (d * Math.PI) / 180;

export function haversine(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function inRing(pt: LngLat, ring: GeoJSON.Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function inPolygonRings(pt: LngLat, rings: GeoJSON.Position[][]): boolean {
  if (!rings.length || !inRing(pt, rings[0])) return false;
  for (let k = 1; k < rings.length; k++) if (inRing(pt, rings[k])) return false;
  return true;
}

export function pointInArea(pt: LngLat, geom: AreaGeometry): boolean {
  if (geom.type === "Polygon") return inPolygonRings(pt, geom.coordinates);
  return geom.coordinates.some(poly => inPolygonRings(pt, poly));
}

export type Bounds = [number, number, number, number]; // w, s, e, n

export function boundsOfArea(geom: AreaGeometry): Bounds {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  for (const poly of polys) for (const [x, y] of poly[0]) {
    if (x < w) w = x;
    if (x > e) e = x;
    if (y < s) s = y;
    if (y > n) n = y;
  }
  return [w, s, e, n];
}

export function unionBounds(list: Bounds[]): Bounds | null {
  if (!list.length) return null;
  return list.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
}

export function inBounds(pt: LngLat, b: Bounds): boolean {
  return pt[0] >= b[0] && pt[0] <= b[2] && pt[1] >= b[1] && pt[1] <= b[3];
}

export function boundsContain(outer: Bounds, inner: Bounds): boolean {
  return inner[0] >= outer[0] && inner[1] >= outer[1] && inner[2] <= outer[2] && inner[3] <= outer[3];
}

export function padBounds(b: Bounds, ratio: number): Bounds {
  const dx = (b[2] - b[0]) * ratio;
  const dy = (b[3] - b[1]) * ratio;
  return [
    Math.max(-180, b[0] - dx),
    Math.max(-85, b[1] - dy),
    Math.min(180, b[2] + dx),
    Math.min(85, b[3] + dy),
  ];
}

/** Precomputes cumulative lengths so points along a line can be sampled every frame. */
export function lineSampler(coords: LngLat[]) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) cum.push(cum[i - 1] + haversine(coords[i - 1], coords[i]));
  const total = cum[cum.length - 1];
  return (fraction: number): LngLat => {
    if (coords.length < 2 || total === 0) return coords[0];
    const target = Math.min(Math.max(fraction, 0), 1) * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= target) lo = mid; else hi = mid;
    }
    const seg = cum[hi] - cum[lo] || 1;
    const t = (target - cum[lo]) / seg;
    return [
      coords[lo][0] + (coords[hi][0] - coords[lo][0]) * t,
      coords[lo][1] + (coords[hi][1] - coords[lo][1]) * t,
    ];
  };
}

/** Approximate area in km² (equirectangular around each ring's mean latitude; fine at city scale). */
export function areaKm2(geom: AreaGeometry): number {
  const ringArea = (ring: GeoJSON.Position[]) => {
    if (ring.length < 3) return 0;
    const lat0 = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const kx = 111.32 * Math.cos(rad(lat0));
    const ky = 110.57;
    let a = 0;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += (ring[j][0] * kx) * (ring[i][1] * ky) - (ring[i][0] * kx) * (ring[j][1] * ky);
    }
    return Math.abs(a) / 2;
  };
  const polys = geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  return polys.reduce((sum, poly) => sum + ringArea(poly[0]) - poly.slice(1).reduce((h, r) => h + ringArea(r), 0), 0);
}
