export type PropType = "PG" | "FLAT" | "SHARED";
export type Outcome = "FULL" | "PARTIAL" | "NONE" | "NOT_YET";

export interface LedgerReport {
  id: string;
  lng: number;
  lat: number;
  locality: string;
  propertyType: PropType;
  bedrooms: number | null;
  rent: number;
  deposit: number | null;
  maintenance: number | null;
  movedInYear: number | null;
  lastHikePct: number | null;
  depositOutcome: Outcome | null;
  depositDeducted: number | null;
  landlordRating: number | null;
  waterRating: number | null;
  note: string | null;
  createdAt: string;
}

export interface LocalityStat {
  locality: string;
  n: number;
  medianRent: number;
  avgHikePct: number | null;
  depositKnown: number;
  depositFullPct: number | null;
  avgDeductionPct: number | null;
  waterAvg: number | null;
  landlordAvg: number | null;
}

export interface FairResult {
  n: number;
  fromListings: number;
  fromReports: number;
  p25: number | null;
  median: number | null;
  p75: number | null;
  percentile: number | null;
  verdict: "great" | "fair" | "high" | null;
  depositMonthsMedian: number | null;
}

export const TYPE_NAME: Record<PropType, string> = { PG: "PG", FLAT: "Flat", SHARED: "Shared" };

/** "2BHK Flat", "PG", "Shared room" */
export function typeLabel(t: PropType, bedrooms: number | null): string {
  if (t === "FLAT") return bedrooms ? `${bedrooms}BHK` : "Flat";
  return t === "PG" ? "PG" : "Shared room";
}

/** forest / mustard / tomato token by value; `goodHigh` flips the scale. */
export function toneColor(v: number | null, good: number, ok: number, goodHigh = true): string | undefined {
  if (v == null) return undefined;
  const g = goodHigh ? v >= good : v <= good;
  if (g) return "var(--color-forest)";
  const o = goodHigh ? v >= ok : v <= ok;
  return o ? "var(--color-mustard)" : "var(--color-tomato)";
}
