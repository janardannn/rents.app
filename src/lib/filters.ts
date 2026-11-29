import type { Furnishing, OwnerType, PropertyType } from "@/types/listing";

export type SortKey = "fit" | "deal" | "price_asc" | "price_desc" | "metro" | "newest";

export interface Filters {
  types: PropertyType[];
  furnishing: Furnishing[];
  owners: OwnerType[];
  /** BHK counts for flats; 4 means 4+. */
  bhk: number[];
  minRent: number;
  maxRent: number; // BUDGET_MAX means no upper limit
  metroWalk: number | null;
  sort: SortKey;
  zoneOnly: boolean;
}

export const BUDGET_MAX = 100000;

export const DEFAULT_FILTERS: Filters = {
  types: [],
  furnishing: [],
  owners: [],
  bhk: [],
  minRent: 0,
  maxRent: BUDGET_MAX,
  metroWalk: null,
  sort: "fit",
  zoneOnly: true,
};

const TYPES: PropertyType[] = ["PG", "FLAT", "SHARED"];
const FURN: Furnishing[] = ["FURNISHED", "SEMI_FURNISHED", "UNFURNISHED"];
const OWNERS: OwnerType[] = ["INDIVIDUAL", "BROKER"];
const SORTS: SortKey[] = ["fit", "deal", "price_asc", "price_desc", "metro", "newest"];

function list<T extends string>(raw: string | null, allowed: T[]): T[] {
  return (raw?.split(",") ?? []).filter((v): v is T => allowed.includes(v as T));
}

export function parseFilters(sp: URLSearchParams): Filters {
  const num = (k: string) => {
    const v = sp.get(k);
    return v !== null && v !== "" && isFinite(Number(v)) ? Number(v) : null;
  };
  const sort = sp.get("sort") as SortKey | null;
  return {
    types: list(sp.get("type"), TYPES),
    furnishing: list(sp.get("furn"), FURN),
    owners: list(sp.get("by"), OWNERS),
    bhk: (sp.get("bhk")?.split(",") ?? []).map(Number).filter(n => n >= 1 && n <= 4),
    minRent: num("min") ?? 0,
    maxRent: num("max") ?? BUDGET_MAX,
    metroWalk: num("metro"),
    sort: sort && SORTS.includes(sort) ? sort : "fit",
    zoneOnly: sp.get("zone") !== "all",
  };
}

/** Writes non-default filters into the page URL params. */
export function writeFilters(f: Filters, sp: URLSearchParams) {
  const set = (k: string, v: string | null) => (v ? sp.set(k, v) : sp.delete(k));
  set("type", f.types.join(","));
  set("furn", f.furnishing.join(","));
  set("by", f.owners.join(","));
  set("bhk", f.bhk.join(","));
  set("min", f.minRent > 0 ? String(f.minRent) : null);
  set("max", f.maxRent < BUDGET_MAX ? String(f.maxRent) : null);
  set("metro", f.metroWalk ? String(f.metroWalk) : null);
  set("sort", f.sort !== "fit" ? f.sort : null);
  set("zone", f.zoneOnly ? null : "all");
}

/** Server-side filters for /api/listings/bbox. Sorting and zone filtering stay client-side. */
export function apiFilterParams(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.types.length && f.types.length < TYPES.length) p.set("propertyType", f.types.join(","));
  if (f.furnishing.length && f.furnishing.length < FURN.length) p.set("furnishing", f.furnishing.join(","));
  if (f.owners.length === 1) p.set("ownerType", f.owners[0]);
  if (f.bhk.length) p.set("bedrooms", f.bhk.join(","));
  if (f.minRent > 0) p.set("minRent", String(f.minRent));
  if (f.maxRent < BUDGET_MAX) p.set("maxRent", String(f.maxRent));
  if (f.metroWalk) p.set("metroWalk", String(f.metroWalk));
  return p;
}

export function activeFilterCount(f: Filters): number {
  return (
    (f.types.length ? 1 : 0) +
    (f.furnishing.length ? 1 : 0) +
    (f.owners.length ? 1 : 0) +
    (f.bhk.length ? 1 : 0) +
    (f.minRent > 0 || f.maxRent < BUDGET_MAX ? 1 : 0) +
    (f.metroWalk ? 1 : 0)
  );
}
