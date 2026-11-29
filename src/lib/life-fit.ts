import type { Anchor, Contour } from "@/lib/anchors";
import { FREQ_META } from "@/lib/anchors";
import { pointInArea, type LngLat } from "@/lib/geo";
import type { ListingResult } from "@/types/listing";

export type Verdict = "great" | "fair" | "high";

export interface Pulse {
  verdict: Verdict | null;
  /** (rent - median) / median; negative = cheaper than the area */
  delta: number | null;
  diff: number | null; // rupees vs median
}

/** Fair-price verdict against comparable listings within 3 km. Needs 3+ comps to judge. */
export function rentPulse(rent: number, median: number | null, n: number): Pulse {
  if (!median || n < 3) return { verdict: null, delta: null, diff: null };
  const delta = (rent - median) / median;
  const verdict: Verdict = delta <= -0.08 ? "great" : delta >= 0.12 ? "high" : "fair";
  return { verdict, delta, diff: rent - median };
}

export const VERDICT_META: Record<Verdict, { label: string; color: string }> = {
  great: { label: "Below area rate", color: "#34d399" },
  fair: { label: "Fair for the area", color: "#fbbf24" },
  high: { label: "Above area rate", color: "#fb7185" },
};

export interface CommuteEstimate {
  anchorId: string;
  /** Lower/upper bound from the nested isochrone contours; hi=null means beyond your limit. */
  lo: number;
  hi: number | null;
  est: number | null;
}

export function estimateCommute(pt: LngLat, anchor: Anchor, contours: Contour[]): CommuteEstimate {
  let prev = 0;
  for (const c of contours) {
    if (pointInArea(pt, c.geometry)) {
      const est = prev === 0 ? c.minutes * 0.6 : (prev + c.minutes) / 2;
      return { anchorId: anchor.id, lo: prev, hi: c.minutes, est };
    }
    prev = c.minutes;
  }
  return { anchorId: anchor.id, lo: prev, hi: null, est: null };
}

export interface ScoredListing extends ListingResult {
  pulse: Pulse;
  commutes: CommuteEstimate[];
  /** True when inside every anchor's limit (or there are no anchors yet). */
  inZone: boolean;
  /** 0–100, only when anchors exist. */
  fit: number | null;
  /** Hours per month spent commuting to all anchors, round trips. */
  lifeHours: number | null;
  perBed: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function scoreListing(
  l: ListingResult,
  anchors: Anchor[],
  contoursById: Record<string, Contour[] | undefined>,
): ScoredListing {
  const pulse = rentPulse(l.rent, l.areaMedian, l.compCount);
  const perBed = l.propertyType === "FLAT" ? Math.round(l.rent / Math.max(1, l.bedrooms ?? 1)) : l.rent;
  const ready = anchors.filter(a => contoursById[a.id]?.length);

  if (!ready.length) {
    return { ...l, pulse, perBed, commutes: [], inZone: true, fit: null, lifeHours: null };
  }

  const pt: LngLat = [l.longitude, l.latitude];
  const commutes = ready.map(a => estimateCommute(pt, a, contoursById[a.id]!));
  const inZone = commutes.every(c => c.hi !== null);

  let wSum = 0, sSum = 0, hours = 0;
  ready.forEach((a, i) => {
    const w = FREQ_META[a.freq].perWeek;
    const c = commutes[i];
    const s = c.est === null ? 0 : clamp(1 - c.est / (a.minutes * 1.2), 0.05, 1);
    wSum += w;
    sSum += w * s;
    // Out-of-reach anchors count at 1.5x the limit so the cost still shows up.
    const oneWay = c.est ?? a.minutes * 1.5;
    hours += (2 * oneWay * w * 4.33) / 60;
  });

  const commute = wSum ? sSum / wSum : 0;
  const price = pulse.delta === null ? 0.5 : clamp(0.5 - pulse.delta * 1.6, 0, 1);
  const walk = l.nearestMetroWalkTime;
  const metro = walk == null ? 0 : walk <= 8 ? 1 : walk <= 15 ? 0.5 : 0;
  let fit = Math.round(100 * (0.68 * commute + 0.24 * price + 0.08 * metro));
  if (!inZone) fit = Math.min(fit, 39);

  return { ...l, pulse, perBed, commutes, inZone, fit, lifeHours: Math.round(hours) };
}
