import { redirect } from "next/navigation";

/**
 * The old split search page. Everything lives on the map at "/" now; this keeps
 * previously shared /search links working by translating their parameters.
 */
export default async function LegacySearch({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const get = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : (sp[k] as string | undefined));
  const qs = new URLSearchParams();

  const lat = Number(get("lat"));
  const lng = Number(get("lng"));
  if (isFinite(lat) && isFinite(lng) && lat && lng) qs.set("c", `${lng},${lat},14`);
  if (get("propertyType")) qs.set("type", get("propertyType")!);
  if (get("furnishing")) qs.set("furn", get("furnishing")!);
  const owners = get("ownerType")?.split(",").filter(Boolean) ?? [];
  if (owners.length === 1) qs.set("by", owners[0]);
  if (get("bedrooms")) qs.set("bhk", get("bedrooms")!);
  if (get("minRent")) qs.set("min", get("minRent")!);
  if (get("maxRent")) qs.set("max", get("maxRent")!);
  if (get("listing")) qs.set("l", get("listing")!);

  const s = qs.toString();
  redirect(s ? `/?${s}` : "/");
}
