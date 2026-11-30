"use client";

import { useEffect, useState } from "react";
import PlaceSearch from "@/components/atlas/place-search";
import { Button, Chip, Field, Kicker, Spinner, Stamp, TextArea, TextInput, clientKey } from "@/components/ui/kit";
import { reverseGeocode } from "@/lib/anchors";
import { rupees } from "@/lib/format";
import { OUTCOME_META, type SectionCtx } from "../context";
import { TYPE_NAME, typeLabel, type FairResult, type Outcome, type PropType } from "./types";

interface Place {
  name: string;
  lng: number;
  lat: number;
}

const VERDICT: Record<"great" | "fair" | "high", { label: string; color: string }> = {
  great: { label: "Below market", color: "var(--color-forest)" },
  fair: { label: "Fair", color: "var(--color-mustard)" },
  high: { label: "Above market", color: "var(--color-tomato)" },
};

const digits = (s: string) => s.replace(/\D/g, "");
const num = (s: string) => (s ? Number(s) : undefined);

function RatingPicker({ value, onChange }: { value: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map(n => (
        <Chip key={n} on={value === n} onClick={() => onChange(value === n ? null : n)} className="w-9 font-mono tabular">
          {n}
        </Chip>
      ))}
    </div>
  );
}

/** Horizontal p25–p75 band, median tick, and the user's marker. */
function Band({ r, rent }: { r: FairResult; rent: number }) {
  if (r.p25 == null || r.p75 == null || r.median == null) return null;
  const lo = Math.min(r.p25, rent) * 0.88;
  const hi = Math.max(r.p75, rent) * 1.08;
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  const color = r.verdict ? VERDICT[r.verdict].color : "var(--color-ink)";
  return (
    <div className="mt-5 mb-1">
      <div className="relative h-8">
        <div className="absolute top-3 right-0 left-0 h-px bg-rule-strong" />
        <div className="absolute top-1.5 h-4 border border-ink bg-paper-2" style={{ left: at(r.p25), width: `calc(${at(r.p75)} - ${at(r.p25)})` }} />
        <div className="absolute top-0.5 h-6 w-[2px] bg-ink" style={{ left: at(r.median) }} />
        <div className="absolute top-0 h-8 w-[3px] -translate-x-[1px]" style={{ left: at(rent), background: color }} />
      </div>
      <div className="relative mt-1 h-7 font-mono text-[10.5px] tabular text-ink-3">
        <span className="absolute -translate-x-1/2" style={{ left: at(r.p25) }}>{rupees(r.p25)}</span>
        <span className="absolute -translate-x-1/2 font-semibold text-ink" style={{ left: at(r.median), top: 12 }}>median {rupees(r.median)}</span>
        <span className="absolute -translate-x-1/2" style={{ left: at(r.p75) }}>{rupees(r.p75)}</span>
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-3">
        <span className="inline-block h-2.5 w-[3px]" style={{ background: color }} /> you
        <span className="ml-2 inline-block h-2.5 w-3 border border-ink bg-paper-2" /> middle half of homes
      </p>
    </div>
  );
}

export default function FairCheck({ ctx, onPosted }: { ctx: SectionCtx; onPosted: () => void }) {
  const [place, setPlace] = useState<Place | null>(null);
  const [type, setType] = useState<PropType>("FLAT");
  const [bhk, setBhk] = useState(2);
  const [rent, setRent] = useState("");
  const [res, setRes] = useState<FairResult | null>(null);
  const [checked, setChecked] = useState<{ rent: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [open, setOpen] = useState(false);
  const [deposit, setDeposit] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [deducted, setDeducted] = useState("");
  const [hike, setHike] = useState("");
  const [landlord, setLandlord] = useState<number | null>(null);
  const [water, setWater] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [posting, setPosting] = useState(false);
  const [postErr, setPostErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  // Any input change invalidates the shown result.
  useEffect(() => {
    setRes(null);
    setChecked(null);
    setDone(false);
  }, [place, type, bhk, rent]);

  function pickOnMap() {
    ctx.requestPick("Click where you live", async p => {
      const g = await reverseGeocode(p[0], p[1]);
      setPlace({ name: g?.area ?? g?.name ?? "Pinned spot", lng: p[0], lat: p[1] });
    });
  }

  const rentN = Number(rent);
  const canCheck = !!place && rentN >= 1000 && rentN <= 500000;

  async function check() {
    if (!place || !canCheck) return;
    setLoading(true);
    setErr(null);
    try {
      const q = new URLSearchParams({ lng: String(place.lng), lat: String(place.lat), propertyType: type, rent: String(rentN) });
      if (type === "FLAT") q.set("bedrooms", String(bhk));
      const r = await fetch(`/api/reports/fair?${q}`, { headers: { "x-client-key": clientKey() } });
      if (!r.ok) throw new Error();
      setRes(await r.json());
      setChecked({ rent: rentN });
    } catch {
      setErr("Couldn't run the check. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  }

  async function submit() {
    if (!place || !canCheck) return;
    setPosting(true);
    setPostErr(null);
    const dep = num(deposit);
    const cut = outcome === "PARTIAL" || outcome === "NONE" ? num(deducted) ?? (outcome === "NONE" ? dep : undefined) : undefined;
    const body = {
      lng: place.lng,
      lat: place.lat,
      locality: place.name,
      propertyType: type,
      bedrooms: type === "FLAT" ? bhk : undefined,
      rent: rentN,
      deposit: dep,
      depositOutcome: outcome ?? undefined,
      depositDeducted: cut,
      lastHikePct: num(hike),
      landlordRating: landlord ?? undefined,
      waterRating: water ?? undefined,
      note: note.trim() || undefined,
    };
    try {
      const r = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json", "x-client-key": clientKey() },
        body: JSON.stringify(body),
      });
      if (!r.ok) {
        const j = await r.json().catch(() => null);
        if (typeof j?.error === "string") setPostErr(j.error);
        else {
          const f = j?.error?.fieldErrors as Record<string, string[]> | undefined;
          setPostErr(f ? Object.values(f).flat()[0] ?? "Check the details and try again." : "Check the details and try again.");
        }
        return;
      }
      setDone(true);
      setOpen(false);
      onPosted();
    } catch {
      setPostErr("Couldn't save. Check your connection.");
    } finally {
      setPosting(false);
    }
  }

  const diff = res?.median != null && checked ? checked.rent - res.median : null;
  const lessThanPct = res?.percentile != null ? Math.round(res.percentile) : null;
  const verdict = res?.verdict ? VERDICT[res.verdict] : null;

  function shareLine() {
    if (!place || !checked || diff == null) return "";
    const what = type === "FLAT" ? `${bhk}BHK` : typeLabel(type, null);
    const rel = diff === 0 ? "right at" : `${rupees(Math.abs(diff))} ${diff < 0 ? "under" : "over"}`;
    return `My ${what} in ${place.name} is ${rel} the area median — checked on rents.app`;
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareLine());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  }

  return (
    <section className="border-[1.5px] border-dashed border-ink bg-card px-4 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <Kicker>Is my rent fair?</Kicker>
        <span className="font-mono text-[10.5px] text-ink-3">free · no sign-up</span>
      </div>
      <h3 className="mt-1 font-display text-[22px] font-semibold leading-tight">Check what you pay against the neighbourhood</h3>

      <div className="mt-4 space-y-3.5">
        <Field label="Where you live">
          {place ? (
            <div className="flex items-center justify-between gap-2 border-[1.5px] border-rule bg-paper px-3 py-2 text-sm">
              <span className="truncate font-medium">{place.name}</span>
              <button type="button" className="kicker shrink-0 text-ink-3 hover:text-ink" onClick={() => setPlace(null)}>Change</button>
            </div>
          ) : (
            <div className="space-y-2">
              <PlaceSearch placeholder="Search your area or street" onPick={p => setPlace({ name: p.name, lng: p.lng, lat: p.lat })} />
              <Button size="sm" icon="pin" onClick={pickOnMap}>Pick on map</Button>
            </div>
          )}
        </Field>

        <Field label="Type">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(TYPE_NAME) as PropType[]).map(t => (
              <Chip key={t} on={type === t} onClick={() => setType(t)}>{TYPE_NAME[t]}</Chip>
            ))}
            {type === "FLAT" && (
              <span className="ml-2 flex items-center gap-1.5">
                {[1, 2, 3, 4].map(b => (
                  <Chip key={b} on={bhk === b} onClick={() => setBhk(b)} className="font-mono tabular">{b === 4 ? "4+" : b} BHK</Chip>
                ))}
              </span>
            )}
          </div>
        </Field>

        <Field label="Monthly rent (₹)">
          <TextInput
            inputMode="numeric"
            placeholder="e.g. 26000"
            className="font-mono tabular"
            value={rent ? Number(rent).toLocaleString("en-IN") : ""}
            onChange={e => setRent(digits(e.target.value).slice(0, 6))}
            onKeyDown={e => e.key === "Enter" && check()}
          />
        </Field>

        <Button tone="tomato" className="w-full" disabled={!canCheck || loading} onClick={check}>
          {loading ? <Spinner size={14} /> : "Check my rent"}
        </Button>
        {err && <p className="text-xs font-medium text-tomato">{err}</p>}
      </div>

      {res && checked && (
        <div className="mt-5 border-t border-dashed border-ink pt-4">
          {res.verdict == null || res.median == null ? (
            <p className="font-display text-lg leading-snug">
              Only {res.n} comparable {res.n === 1 ? "home" : "homes"} within 3 km, too few to judge. Add yours to the ledger and help the next renter.
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <p className="font-display text-[24px] leading-[1.15] font-semibold tracking-[-0.01em]">
                  You pay <span className="font-mono tabular" style={{ color: verdict?.color }}>{rupees(Math.abs(diff ?? 0))}</span>{" "}
                  {diff != null && diff < 0 ? "less" : "more"} than the median
                  {lessThanPct != null && (
                    <>
                      , {lessThanPct >= 50 ? "less than" : "more than"}{" "}
                      <span className="font-mono tabular">{lessThanPct >= 50 ? lessThanPct : 100 - lessThanPct}%</span> of similar homes
                    </>
                  )}{" "}
                  within 3 km.
                </p>
                {verdict && (
                  <Stamp color={verdict.color} className="mt-1 shrink-0 -rotate-3 text-[11px]">{verdict.label}</Stamp>
                )}
              </div>
              <Band r={res} rent={checked.rent} />
              <p className="mt-2 text-[11.5px] text-ink-3">
                Based on <span className="font-mono tabular">{res.fromListings}</span> listings + <span className="font-mono tabular">{res.fromReports}</span> renter reports.
                {res.depositMonthsMedian != null && (
                  <> Typical deposit here: <span className="font-mono tabular">{res.depositMonthsMedian.toFixed(1)}</span> months.</>
                )}
              </p>
              <div className="mt-3">
                <Button size="sm" icon={copied ? "check" : "link"} onClick={copy}>{copied ? "Copied" : "Copy"}</Button>
              </div>
            </>
          )}

          {done ? (
            <div className="mt-4 border border-dashed border-forest px-3 py-3">
              <p className="font-display text-lg font-semibold" style={{ color: "var(--color-forest)" }}>It&apos;s on the record. Thank you.</p>
              <p className="mt-0.5 text-xs text-ink-2">Your report is anonymous and now counts toward the numbers above. You can add up to 5 a day.</p>
            </div>
          ) : !open ? (
            <Button tone="ink" className="mt-4 w-full" icon="receipt" onClick={() => setOpen(true)}>Add it to the ledger — anonymous</Button>
          ) : (
            <div className="mt-4 space-y-3.5 border-t border-rule pt-4">
              <Kicker color="var(--color-ink-3)">The rest of your receipt (all optional)</Kicker>
              <Field label="Deposit paid (₹)">
                <TextInput inputMode="numeric" className="font-mono tabular" placeholder="e.g. 100000" value={deposit ? Number(deposit).toLocaleString("en-IN") : ""} onChange={e => setDeposit(digits(e.target.value).slice(0, 7))} />
              </Field>
              <Field label="Did you get it back?">
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(OUTCOME_META) as Outcome[]).map(o => (
                    <Chip key={o} on={outcome === o} onClick={() => setOutcome(outcome === o ? null : o)}>{OUTCOME_META[o].label}</Chip>
                  ))}
                </div>
              </Field>
              {(outcome === "PARTIAL" || outcome === "NONE") && (
                <Field label="Amount withheld (₹)" hint={outcome === "NONE" ? "Leave blank to count the whole deposit." : undefined}>
                  <TextInput inputMode="numeric" className="font-mono tabular" value={deducted ? Number(deducted).toLocaleString("en-IN") : ""} onChange={e => setDeducted(digits(e.target.value).slice(0, 7))} />
                </Field>
              )}
              <Field label="Last rent hike (%)">
                <TextInput inputMode="numeric" className="font-mono tabular" placeholder="e.g. 8" value={hike} onChange={e => setHike(digits(e.target.value).slice(0, 3))} />
              </Field>
              <div className="grid grid-cols-1 gap-3.5 min-[420px]:grid-cols-2">
                <Field label="Landlord (1–5)"><RatingPicker value={landlord} onChange={setLandlord} /></Field>
                <Field label="Water (1–5)"><RatingPicker value={water} onChange={setWater} /></Field>
              </div>
              <Field label="One line for the next renter" hint={`${note.length}/300`}>
                <TextArea maxLength={300} rows={2} placeholder="What you wish you'd known" value={note} onChange={e => setNote(e.target.value)} />
              </Field>
              {postErr && <p className="text-xs font-medium text-tomato">{postErr}</p>}
              <div className="flex gap-2">
                <Button tone="tomato" disabled={posting} onClick={submit}>{posting ? <Spinner size={14} /> : "Add to the ledger"}</Button>
                <Button tone="plain" onClick={() => setOpen(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
