"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import type { LngLat } from "@/lib/geo";
import { reverseGeocode } from "@/lib/anchors";
import { rentPulse, VERDICT_META } from "@/lib/life-fit";
import { rupees, shortRupees } from "@/lib/format";
import type { Furnishing, PropertyType } from "@/types/listing";
import { Icon } from "@/components/ui/icon";
import { Button, Chip, Field, Kicker, Spinner, TextArea, TextInput, fieldClass } from "@/components/ui/kit";

const AMENITIES: Record<PropertyType, string[]> = {
  FLAT: ["Lift", "Power Backup", "Covered Parking", "Security", "Gym", "Swimming Pool", "Gated Society", "Balcony", "Piped Gas", "Water Purifier", "CCTV", "Pet Friendly"],
  PG: ["WiFi", "Meals", "Laundry", "Housekeeping", "AC", "Power Backup", "CCTV", "Geyser", "Attached Bathroom", "Biometric Entry"],
  SHARED: ["WiFi", "Washing Machine", "Fridge", "Kitchen Access", "Balcony", "Power Backup", "Housekeeping", "Attached Bathroom"],
};

interface AreaStats {
  n: number;
  p25: number | null;
  median: number | null;
  p75: number | null;
  metro: { name: string; walkMinutes: number; distance: number };
}

const labelCls = "kicker mb-1.5 block text-ink-3";

const ALLOWS: [string, string][] = [
  ["bachelors", "Bachelors"],
  ["couples", "Couples"],
  ["non_veg", "Non-veg"],
  ["pets", "Pets"],
  ["visitors", "Visitors"],
];
const WATER: [string, string][] = [["CAUVERY", "Cauvery"], ["BOREWELL", "Borewell"], ["TANKER", "Tanker"], ["MIXED", "Mixed"]];
const POWER: [string, string][] = [["FULL", "Full"], ["PARTIAL", "Partial"], ["NONE", "None"]];
const PG_GENDER: [string, string][] = [["MALE", "Men"], ["FEMALE", "Women"], ["ANY", "Any"]];

export default function ListPlace({
  pin,
  onClose,
  onCreated,
}: {
  pin: LngLat | null;
  onClose: () => void;
  onCreated: (id: string, at: LngLat) => void;
}) {
  const { data: session, status, update } = useSession();
  const [hosting, setHosting] = useState(false);
  const [hostError, setHostError] = useState("");

  const [type, setType] = useState<PropertyType>("FLAT");
  const [bhk, setBhk] = useState(2);
  const [form, setForm] = useState({
    title: "", rent: "", deposit: "", maintenance: "", area: "", floor: "", totalFloors: "", bathrooms: "",
    furnishing: "SEMI_FURNISHED" as Furnishing, availableFrom: "", images: "", description: "", address: "",
  });
  const [amenities, setAmenities] = useState<string[]>([]);
  const [allows, setAllows] = useState<string[]>([]);
  const [pgGender, setPgGender] = useState<string | null>(null);
  const [waterSource, setWaterSource] = useState<string | null>(null);
  const [powerBackup, setPowerBackup] = useState<string | null>(null);
  const [place, setPlace] = useState<string>("");
  const [stats, setStats] = useState<AreaStats | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  // Address + locality from the pin.
  useEffect(() => {
    if (!pin) return;
    let live = true;
    reverseGeocode(pin[0], pin[1]).then(r => {
      if (!live || !r) return;
      setPlace(r.area ?? r.name);
      setForm(f => ({ ...f, address: r.full }));
    });
    return () => {
      live = false;
    };
  }, [pin]);

  // What similar homes around the pin rent for.
  useEffect(() => {
    if (!pin) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams({ longitude: String(pin[0]), latitude: String(pin[1]), propertyType: type });
    if (type === "FLAT") qs.set("bedrooms", String(bhk));
    fetch(`/api/insights/pulse?${qs}`, { signal: ctrl.signal })
      .then(r => r.json())
      .then(setStats)
      .catch(() => {});
    return () => ctrl.abort();
  }, [pin, type, bhk]);

  const rentNum = Number(form.rent) || 0;
  const pulse = stats ? rentPulse(rentNum, stats.median, stats.n) : null;
  const suggestedTitle = useMemo(() => {
    const where = place ? ` in ${place}` : "";
    return type === "FLAT" ? `${bhk} BHK flat${where}` : type === "PG" ? `PG${where}` : `Room in a shared flat${where}`;
  }, [type, bhk, place]);

  const becomeHost = async (ownerType: "INDIVIDUAL" | "BROKER") => {
    setHosting(true);
    setHostError("");
    try {
      const res = await fetch("/api/me/host", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ownerType }) });
      if (!res.ok) throw new Error((await res.json()).error ?? "Something went wrong");
      await update();
    } catch (e) {
      setHostError((e as Error).message);
    } finally {
      setHosting(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin) return;
    const num = (v: string) => (v.trim() === "" ? undefined : Number(v));
    const body = {
      title: form.title.trim() || suggestedTitle,
      description: form.description.trim(),
      rent: num(form.rent),
      deposit: num(form.deposit),
      maintenance: num(form.maintenance),
      propertyType: type,
      furnishing: form.furnishing,
      bedrooms: type === "FLAT" ? bhk : undefined,
      bathrooms: num(form.bathrooms),
      floor: num(form.floor),
      totalFloors: num(form.totalFloors),
      area: num(form.area),
      amenities,
      allows,
      pgGender: type === "PG" ? pgGender ?? undefined : undefined,
      waterSource: waterSource ?? undefined,
      powerBackup: powerBackup ?? undefined,
      availableFrom: form.availableFrom ? new Date(form.availableFrom).toISOString() : undefined,
      address: form.address.trim(),
      longitude: pin[0],
      latitude: pin[1],
      images: form.images.split(/\s+/).map(s => s.trim()).filter(Boolean),
    };
    const local: Record<string, string> = {};
    if (!body.rent || body.rent <= 0) local.rent = "Enter the monthly rent";
    if (body.description.length < 10) local.description = "A couple of sentences, at least 10 characters";
    if (body.address.length < 5) local.address = "Add the address";
    setErrors(local);
    if (Object.keys(local).length) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/listings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) {
        const fe = typeof data.error === "object" ? Object.fromEntries(Object.entries(data.error as Record<string, string[]>).map(([k, v]) => [k, v[0]])) : { form: data.error };
        setErrors(fe);
        return;
      }
      onCreated(data.id, pin);
    } finally {
      setSubmitting(false);
    }
  };

  const role = session?.user?.role;

  return (
    <aside className="fixed inset-0 z-40 flex flex-col overflow-hidden border-l-2 border-ink bg-paper text-ink md:absolute md:inset-y-0 md:left-auto md:right-0 md:w-[440px] animate-rise">
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-rule-strong bg-paper px-5 py-4">
        <div>
          <Kicker>For owners and brokers</Kicker>
          <h2 className="mt-0.5 font-display text-[28px] font-semibold leading-[1.05] tracking-[-0.015em]">List your place</h2>
        </div>
        <button onClick={onClose} aria-label="Close" className="press grid h-9 w-9 shrink-0 place-items-center rounded-[3px] border-[1.5px] border-ink bg-card hover:bg-paper-2">
          <Icon name="x" size={16} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto scroll-thin">
        {status === "loading" ? (
          <div className="grid h-40 place-items-center">
            <Spinner size={28} />
          </div>
        ) : !session ? (
          <div className="p-6">
            <p className="font-display text-xl font-semibold">Sign in to list a place</p>
            <p className="mt-1.5 text-sm text-ink-2">Renters reach you on WhatsApp or by phone. We only show your number to signed-in renters.</p>
            <div className="mt-5 flex gap-2">
              <Link href={`/login?callbackUrl=${encodeURIComponent("/?list=1")}`} className="press lift-sm rounded-[3px] border-[1.5px] border-ink bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-ink-2">
                Sign in
              </Link>
              <Link href={`/register?host=1&callbackUrl=${encodeURIComponent("/?list=1")}`} className="press lift-sm rounded-[3px] border-[1.5px] border-ink bg-card px-4 py-2 text-sm font-semibold hover:bg-paper-2">
                Create an account
              </Link>
            </div>
          </div>
        ) : role === "ADMIN" ? (
          <p className="p-6 text-sm text-ink-2">Admin accounts can&apos;t list places. Sign in with an owner account.</p>
        ) : role !== "OWNER" ? (
          <div className="p-6">
            <p className="font-display text-xl font-semibold">Are you the owner or a broker?</p>
            <p className="mt-1.5 text-sm text-ink-2">Renters can filter for owner-listed homes to avoid brokerage, so pick honestly.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {([["INDIVIDUAL", "I own it", "home"], ["BROKER", "I'm a broker", "briefcase"]] as const).map(([v, label, icon]) => (
                <button
                  key={v}
                  disabled={hosting}
                  onClick={() => becomeHost(v)}
                  className="press flex flex-col items-start gap-3 rounded-[3px] border-[1.5px] border-ink bg-card p-4 text-left transition-colors hover:bg-paper-2 disabled:opacity-50"
                >
                  <Icon name={icon} size={20} className="text-tomato" />
                  <span className="text-sm font-semibold">{label}</span>
                </button>
              ))}
            </div>
            {hostError && <p className="mt-3 text-sm font-medium text-tomato">{hostError}</p>}
          </div>
        ) : !pin ? (
          <div className="p-6">
            <div className="grid h-12 w-12 place-items-center rounded-[3px] border-[1.5px] border-ink bg-card text-tomato">
              <Icon name="target" size={24} />
            </div>
            <p className="mt-4 font-display text-xl font-semibold">Drop a pin on your building</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              Click the map where the place is. Zoom in for accuracy; you can drag the pin afterwards. We&apos;ll fill in the address,
              the nearest metro, and what similar homes around it rent for.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5 p-5" noValidate>
            <div className="rounded-[3px] border border-rule bg-card p-3.5">
              <div className="flex items-start gap-3">
                <Icon name="pin" size={18} className="mt-0.5 shrink-0 text-tomato" />
                <div className="min-w-0 text-sm">
                  <div className="font-semibold">{place || "Pinned location"}</div>
                  {stats?.metro && (
                    <div className="mt-0.5 text-xs text-ink-3">
                      {stats.metro.walkMinutes <= 25
                        ? `${stats.metro.walkMinutes} min walk to ${stats.metro.name} metro`
                        : `${(stats.metro.distance / 1000).toFixed(1)} km to ${stats.metro.name} metro`}{" "}
                      · drag the pin to adjust
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div>
              <span className={labelCls}>What are you listing?</span>
              <div className="grid grid-cols-3 gap-1.5">
                {([["FLAT", "Whole flat"], ["PG", "PG bed"], ["SHARED", "Shared room"]] as [PropertyType, string][]).map(([v, l]) => (
                  <Chip
                    key={v}
                    on={type === v}
                    onClick={() => {
                      setType(v);
                      setAmenities([]);
                    }}
                    className="py-2.5 text-sm"
                  >
                    {l}
                  </Chip>
                ))}
              </div>
            </div>

            {type === "FLAT" && (
              <div>
                <span className={labelCls}>Bedrooms</span>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <Chip key={n} on={bhk === n} onClick={() => setBhk(n)} className="h-10 flex-1 font-mono text-sm tabular">
                      {n} BHK
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Field label="Monthly rent (₹)" error={errors.rent}>
                <TextInput inputMode="numeric" className="font-mono text-lg" value={form.rent} onChange={set("rent")} placeholder={stats?.median ? String(stats.median) : "25000"} />
              </Field>
              {stats && (
                <div className="mt-2 border-l-[3px] border-ink bg-paper-2 p-3 text-xs leading-relaxed text-ink-2">
                  {stats.n >= 3 && stats.median ? (
                    <>
                      Similar homes within 3 km rent for{" "}
                      <span className="font-mono font-semibold text-ink">
                        {shortRupees(stats.p25!)} to {shortRupees(stats.p75!)}
                      </span>{" "}
                      (median {rupees(stats.median)}, {stats.n} listings).
                      {pulse?.verdict && rentNum > 0 && (
                        <span className="mt-1 block font-semibold" style={{ color: VERDICT_META[pulse.verdict].color }}>
                          {pulse.verdict === "great"
                            ? "Priced below the area: expect fast enquiries."
                            : pulse.verdict === "fair"
                              ? "Priced in line with the area."
                              : "Priced above the area: renters will see it flagged."}
                        </span>
                      )}
                    </>
                  ) : (
                    <>Too few similar listings nearby to suggest a price. You might be among the first here.</>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Deposit (₹)" error={errors.deposit}>
                <TextInput inputMode="numeric" className="font-mono" value={form.deposit} onChange={set("deposit")} placeholder={rentNum ? String(rentNum * (type === "FLAT" ? 6 : 2)) : ""} />
              </Field>
              <Field label="Maintenance (₹/mo)" error={errors.maintenance}>
                <TextInput inputMode="numeric" className="font-mono" value={form.maintenance} onChange={set("maintenance")} placeholder="0" />
              </Field>
              <Field label="Area (sqft)" error={errors.area}>
                <TextInput inputMode="numeric" className="font-mono" value={form.area} onChange={set("area")} />
              </Field>
              <Field label="Bathrooms" error={errors.bathrooms}>
                <TextInput inputMode="numeric" className="font-mono" value={form.bathrooms} onChange={set("bathrooms")} />
              </Field>
              <Field label="Floor" error={errors.floor}>
                <TextInput inputMode="numeric" className="font-mono" value={form.floor} onChange={set("floor")} placeholder="0 = ground" />
              </Field>
              <Field label="Floors in building" error={errors.totalFloors}>
                <TextInput inputMode="numeric" className="font-mono" value={form.totalFloors} onChange={set("totalFloors")} />
              </Field>
              <Field label="Furnishing">
                <select className={fieldClass} value={form.furnishing} onChange={set("furnishing")}>
                  <option value="FURNISHED">Furnished</option>
                  <option value="SEMI_FURNISHED">Semi-furnished</option>
                  <option value="UNFURNISHED">Unfurnished</option>
                </select>
              </Field>
              <Field label="Available from">
                <TextInput type="date" value={form.availableFrom} onChange={set("availableFrom")} />
              </Field>
            </div>

            <div>
              <span className={labelCls}>House rules: who is welcome</span>
              <div className="flex flex-wrap gap-1.5">
                {ALLOWS.map(([v, l]) => (
                  <Chip key={v} on={allows.includes(v)} onClick={() => setAllows(list => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]))}>
                    {l}
                  </Chip>
                ))}
              </div>
              <p className="mt-1.5 text-[11px] text-ink-3">Pick everything you allow. Renters filter on these.</p>
            </div>

            {type === "PG" && (
              <div>
                <span className={labelCls}>PG is for</span>
                <div className="flex gap-1.5">
                  {PG_GENDER.map(([v, l]) => (
                    <Chip key={v} on={pgGender === v} onClick={() => setPgGender(pgGender === v ? null : v)}>
                      {l}
                    </Chip>
                  ))}
                </div>
              </div>
            )}

            <div>
              <span className={labelCls}>Water source</span>
              <div className="flex flex-wrap gap-1.5">
                {WATER.map(([v, l]) => (
                  <Chip key={v} on={waterSource === v} onClick={() => setWaterSource(waterSource === v ? null : v)}>
                    {l}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <span className={labelCls}>Power backup</span>
              <div className="flex flex-wrap gap-1.5">
                {POWER.map(([v, l]) => (
                  <Chip key={v} on={powerBackup === v} onClick={() => setPowerBackup(powerBackup === v ? null : v)}>
                    {l}
                  </Chip>
                ))}
              </div>
            </div>

            <div>
              <span className={labelCls}>Amenities</span>
              <div className="flex flex-wrap gap-1.5">
                {AMENITIES[type].map(a => (
                  <Chip key={a} on={amenities.includes(a)} onClick={() => setAmenities(list => (list.includes(a) ? list.filter(x => x !== a) : [...list, a]))}>
                    {a}
                  </Chip>
                ))}
              </div>
            </div>

            <Field label="Title" error={errors.title}>
              <TextInput value={form.title} onChange={set("title")} placeholder={suggestedTitle} maxLength={200} />
            </Field>
            <Field label="Address" error={errors.address}>
              <TextInput value={form.address} onChange={set("address")} />
            </Field>
            <Field label="Describe it" error={errors.description}>
              <TextArea className="min-h-24" value={form.description} onChange={set("description")} maxLength={2000} placeholder="Light, ventilation, who it suits, house rules…" />
            </Field>
            <Field label="Photo links (one per line, up to 10)" error={errors.images}>
              <TextArea className="min-h-16 font-mono text-xs" value={form.images} onChange={set("images")} placeholder="https://…" />
            </Field>
            {errors.form && <p className="text-sm font-medium text-tomato">{errors.form}</p>}
          </form>
        )}
      </div>

      {session && role === "OWNER" && pin && (
        <footer className="border-t border-rule-strong bg-paper p-4">
          <Button tone="ink" size="lg" onClick={submit} disabled={submitting} className="w-full">
            {submitting ? <Spinner size={14} /> : <Icon name="check" size={16} />}
            Publish listing
          </Button>
        </footer>
      )}
    </aside>
  );
}
