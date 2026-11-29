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

const input = "w-full rounded-xl border border-line bg-ink-2 px-3 py-2.5 text-sm text-fg outline-none transition placeholder:text-fg-3 focus:border-coral/60";
const labelCls = "mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-fg-3";

function Field({ label, error, children, className = "" }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className={labelCls}>{label}</span>
      {children}
      {error && <span className="mt-1 block text-xs text-high">{error}</span>}
    </label>
  );
}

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
    <aside className="glass fixed inset-0 z-40 flex flex-col overflow-hidden md:inset-auto md:bottom-4 md:right-4 md:top-4 md:w-[440px] md:rounded-[28px] animate-rise">
      <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-coral">For owners and brokers</p>
          <h2 className="font-display text-2xl font-semibold">List your place</h2>
        </div>
        <button onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full bg-white/8 hover:bg-white/15">
          <Icon name="x" size={17} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto scroll-thin">
        {status === "loading" ? (
          <div className="grid h-40 place-items-center">
            <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-white/10 border-t-coral" />
          </div>
        ) : !session ? (
          <div className="p-6">
            <p className="font-display text-xl font-semibold">Sign in to list a place</p>
            <p className="mt-1.5 text-sm text-fg-2">Renters reach you on WhatsApp or by phone. We only show your number to signed-in renters.</p>
            <div className="mt-5 flex gap-2">
              <Link href={`/login?callbackUrl=${encodeURIComponent("/?list=1")}`} className="rounded-full bg-coral px-5 py-2.5 text-sm font-semibold text-white hover:bg-coral-deep">
                Sign in
              </Link>
              <Link href={`/register?host=1&callbackUrl=${encodeURIComponent("/?list=1")}`} className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-white/15">
                Create an account
              </Link>
            </div>
          </div>
        ) : role === "ADMIN" ? (
          <p className="p-6 text-sm text-fg-2">Admin accounts can&apos;t list places. Sign in with an owner account.</p>
        ) : role !== "OWNER" ? (
          <div className="p-6">
            <p className="font-display text-xl font-semibold">Are you the owner or a broker?</p>
            <p className="mt-1.5 text-sm text-fg-2">Renters can filter for owner-listed homes to avoid brokerage, so pick honestly.</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              {([["INDIVIDUAL", "I own it", "home"], ["BROKER", "I'm a broker", "briefcase"]] as const).map(([v, label, icon]) => (
                <button
                  key={v}
                  disabled={hosting}
                  onClick={() => becomeHost(v)}
                  className="flex flex-col items-start gap-3 rounded-2xl border border-line p-4 text-left transition hover:border-coral/60 hover:bg-coral/5 disabled:opacity-50"
                >
                  <Icon name={icon} size={20} className="text-coral" />
                  <span className="text-sm font-semibold">{label}</span>
                </button>
              ))}
            </div>
            {hostError && <p className="mt-3 text-sm text-high">{hostError}</p>}
          </div>
        ) : !pin ? (
          <div className="p-6">
            <div className="grid h-14 w-14 place-items-center rounded-2xl bg-coral/15 text-coral">
              <Icon name="target" size={26} />
            </div>
            <p className="mt-4 font-display text-xl font-semibold">Drop a pin on your building</p>
            <p className="mt-1.5 text-sm text-fg-2">
              Click the map where the place is. Zoom in for accuracy; you can drag the pin afterwards. We&apos;ll fill in the address,
              the nearest metro, and what similar homes around it rent for.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5 p-5" noValidate>
            <div className="rounded-2xl border border-line bg-white/[0.03] p-3.5">
              <div className="flex items-start gap-3">
                <Icon name="pin" size={18} className="mt-0.5 shrink-0 text-coral" />
                <div className="min-w-0 text-sm">
                  <div className="font-medium">{place || "Pinned location"}</div>
                  {stats?.metro && (
                    <div className="mt-0.5 text-xs text-fg-3">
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
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      setType(v);
                      setAmenities([]);
                    }}
                    className={`rounded-xl border px-2 py-2.5 text-sm font-medium transition ${type === v ? "border-coral bg-coral/15 text-fg" : "border-line text-fg-2 hover:text-fg"}`}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            {type === "FLAT" && (
              <div>
                <span className={labelCls}>Bedrooms</span>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map(n => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setBhk(n)}
                      className={`h-10 flex-1 rounded-xl border text-sm font-medium transition ${bhk === n ? "border-coral bg-coral/15" : "border-line text-fg-2 hover:text-fg"}`}
                    >
                      {n} BHK
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Field label="Monthly rent (₹)" error={errors.rent}>
                <input inputMode="numeric" className={`${input} font-display text-lg`} value={form.rent} onChange={set("rent")} placeholder={stats?.median ? String(stats.median) : "25000"} />
              </Field>
              {stats && (
                <div className="mt-2 rounded-xl bg-white/[0.04] p-3 text-xs leading-relaxed text-fg-2">
                  {stats.n >= 3 && stats.median ? (
                    <>
                      Similar homes within 3 km rent for{" "}
                      <span className="font-semibold text-fg">
                        {shortRupees(stats.p25!)} to {shortRupees(stats.p75!)}
                      </span>{" "}
                      (median {rupees(stats.median)}, {stats.n} listings).
                      {pulse?.verdict && rentNum > 0 && (
                        <span className="mt-1 block font-medium" style={{ color: VERDICT_META[pulse.verdict].color }}>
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
                <input inputMode="numeric" className={input} value={form.deposit} onChange={set("deposit")} placeholder={rentNum ? String(rentNum * (type === "FLAT" ? 6 : 2)) : ""} />
              </Field>
              <Field label="Maintenance (₹/mo)" error={errors.maintenance}>
                <input inputMode="numeric" className={input} value={form.maintenance} onChange={set("maintenance")} placeholder="0" />
              </Field>
              <Field label="Area (sqft)" error={errors.area}>
                <input inputMode="numeric" className={input} value={form.area} onChange={set("area")} />
              </Field>
              <Field label="Bathrooms" error={errors.bathrooms}>
                <input inputMode="numeric" className={input} value={form.bathrooms} onChange={set("bathrooms")} />
              </Field>
              <Field label="Floor" error={errors.floor}>
                <input inputMode="numeric" className={input} value={form.floor} onChange={set("floor")} placeholder="0 = ground" />
              </Field>
              <Field label="Floors in building" error={errors.totalFloors}>
                <input inputMode="numeric" className={input} value={form.totalFloors} onChange={set("totalFloors")} />
              </Field>
              <Field label="Furnishing">
                <select className={input} value={form.furnishing} onChange={set("furnishing")}>
                  <option value="FURNISHED">Furnished</option>
                  <option value="SEMI_FURNISHED">Semi-furnished</option>
                  <option value="UNFURNISHED">Unfurnished</option>
                </select>
              </Field>
              <Field label="Available from">
                <input type="date" className={input} value={form.availableFrom} onChange={set("availableFrom")} />
              </Field>
            </div>

            <div>
              <span className={labelCls}>Amenities</span>
              <div className="flex flex-wrap gap-1.5">
                {AMENITIES[type].map(a => {
                  const on = amenities.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setAmenities(list => (on ? list.filter(x => x !== a) : [...list, a]))}
                      className={`rounded-full border px-2.5 py-1 text-xs transition ${on ? "border-fg bg-fg text-ink" : "border-line text-fg-2 hover:text-fg"}`}
                    >
                      {a}
                    </button>
                  );
                })}
              </div>
            </div>

            <Field label="Title" error={errors.title}>
              <input className={input} value={form.title} onChange={set("title")} placeholder={suggestedTitle} maxLength={200} />
            </Field>
            <Field label="Address" error={errors.address}>
              <input className={input} value={form.address} onChange={set("address")} />
            </Field>
            <Field label="Describe it" error={errors.description}>
              <textarea className={`${input} min-h-24 resize-y`} value={form.description} onChange={set("description")} maxLength={2000} placeholder="Light, ventilation, who it suits, house rules…" />
            </Field>
            <Field label="Photo links (one per line, up to 10)" error={errors.images}>
              <textarea className={`${input} min-h-16 resize-y font-mono text-xs`} value={form.images} onChange={set("images")} placeholder="https://…" />
            </Field>
            {errors.form && <p className="text-sm text-high">{errors.form}</p>}
          </form>
        )}
      </div>

      {session && role === "OWNER" && pin && (
        <footer className="border-t border-line bg-ink/60 p-4">
          <button
            onClick={submit}
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-coral py-3 text-sm font-semibold text-white transition hover:bg-coral-deep disabled:opacity-60"
          >
            {submitting ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : <Icon name="check" size={16} />}
            Publish listing
          </button>
        </footer>
      )}
    </aside>
  );
}
