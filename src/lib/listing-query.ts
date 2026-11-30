import type { ListingFilterInput } from "@/lib/validations/listing";

/** Columns every listing endpoint returns. Expects `listings l JOIN users u`. */
export const LISTING_COLUMNS = `
  l."id", l."title", l."rent", l."deposit", l."maintenance", l."propertyType", l."furnishing",
  l."bedrooms", l."bathrooms", l."area", l."amenities", l."allows", l."pgGender", l."waterSource", l."powerBackup", l."address", l."images",
  l."availableFrom", l."createdAt",
  l."nearestMetroName", l."nearestMetroWalkTime",
  ST_X(l."location"::geometry) AS longitude,
  ST_Y(l."location"::geometry) AS latitude,
  u."name" AS "ownerName", u."ownerType" AS "ownerType"`;

/** Same type (and same BHK for flats) within 3 km — the comparison set for fair-price verdicts. */
export const COMPARABLE = `
  c."id" <> l."id"
  AND c."propertyType" = l."propertyType"
  AND (l."propertyType" <> 'FLAT' OR c."bedrooms" IS NOT DISTINCT FROM l."bedrooms")
  AND ST_DWithin(c."location", l."location", 3000)`;

export const PULSE_JOIN = `
  LEFT JOIN LATERAL (
    SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY c."rent")::int AS "areaMedian",
           count(*)::int AS "compCount"
    FROM listings c
    WHERE ${COMPARABLE}
  ) pulse ON true`;

/**
 * Appends WHERE clauses for the shared filters. Multi-value filters are passed as one
 * comma-joined text param so the SQL stays parameterised whatever the selection size.
 */
export function filterClauses(f: ListingFilterInput, values: unknown[]): string[] {
  const clauses: string[] = [];
  const param = (v: unknown) => {
    values.push(v);
    return `$${values.length}`;
  };

  if (f.propertyType.length) clauses.push(`l."propertyType"::text = ANY(string_to_array(${param(f.propertyType.join(","))}, ','))`);
  if (f.ownerType.length) clauses.push(`u."ownerType"::text = ANY(string_to_array(${param(f.ownerType.join(","))}, ','))`);
  if (f.furnishing.length) clauses.push(`l."furnishing"::text = ANY(string_to_array(${param(f.furnishing.join(","))}, ','))`);
  if (f.bedrooms.length) {
    const exact = f.bedrooms.filter(b => b < 4);
    const plus = f.bedrooms.some(b => b >= 4);
    const parts = [`l."propertyType" <> 'FLAT'`];
    if (exact.length) parts.push(`l."bedrooms" = ANY(string_to_array(${param(exact.join(","))}, ',')::int[])`);
    if (plus) parts.push(`l."bedrooms" >= 4`);
    clauses.push(`(${parts.join(" OR ")})`);
  }
  if (f.allows.length) clauses.push(`l."allows" @> string_to_array(${param(f.allows.join(","))}, ',')`);
  if (f.water.length) clauses.push(`l."waterSource" = ANY(string_to_array(${param(f.water.join(","))}, ','))`);
  if (f.minRent !== undefined) clauses.push(`l."rent" >= ${param(f.minRent)}`);
  if (f.maxRent !== undefined) clauses.push(`l."rent" <= ${param(f.maxRent)}`);
  if (f.metroWalk !== undefined) clauses.push(`l."nearestMetroWalkTime" <= ${param(f.metroWalk)}`);
  return clauses;
}
