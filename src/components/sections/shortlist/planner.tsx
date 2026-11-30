"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Chip, Field, Spinner, Stamp, TextInput } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { ANCHOR_COLORS, type Anchor } from "@/lib/anchors";
import type { Bounds, LngLat } from "@/lib/geo";
import { minutes as fmtMin, rupees } from "@/lib/format";
import type { ListingResult } from "@/types/listing";
import type { SectionCtx } from "../context";
import { copyText } from "./data";

const MAX_STOPS = 11;
const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;

interface Stop {
  home: ListingResult;
  arrive: Date;
  travelMin: number;
}

interface Plan {
  start: { point: LngLat; label: string };
  stops: Stop[];
  backAt: Date;
  backMin: number;
  totalMin: number;
  startAt: Date;
  route: GeoJSON.LineString;
}

function nextSaturday(): string {
  const d = new Date();
  let add = (6 - d.getDay() + 7) % 7;
  if (add === 0 && d.getHours() >= 10) add = 7;
  d.setDate(d.getDate() + add);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T10:00`;
}

const clock = (d: Date) => d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
const dayLabel = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });

function scheduleText(plan: Plan, visitMin: number): string {
  const lines = [`Visit plan, ${dayLabel(plan.stops[0]?.arrive ?? plan.backAt)}`, `Start: ${plan.start.label}`, ""];
  plan.stops.forEach((s, i) => {
    lines.push(
      `${i + 1}. ${clock(s.arrive)}  ${s.home.title} (${rupees(s.home.rent)}), ${fmtMin(s.travelMin)} drive, ${visitMin} min visit`,
    );
  });
  lines.push("", `Back at start ~${clock(plan.backAt)}. Total ${fmtMin(plan.totalMin)}.`);
  return lines.join("\n");
}

function mapsUrl(plan: Plan): string {
  const pts = [plan.start.point, ...plan.stops.map(s => [s.home.longitude, s.home.latitude] as LngLat), plan.start.point];
  return "https://www.google.com/maps/dir/" + pts.map(p => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join("/");
}

export default function Planner({ homes, ctx }: { homes: ListingResult[]; ctx: SectionCtx }) {
  const { anchors, setLayer, fitBounds, requestPick } = ctx;
  const [startId, setStartId] = useState<string>(anchors[0]?.id ?? "pick");
  const [picked, setPicked] = useState<LngLat | null>(null);
  const [when, setWhen] = useState("");
  const [visitMin, setVisitMin] = useState(20);
  const [sel, setSel] = useState<string[]>(() => homes.slice(0, MAX_STOPS).map(h => h.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => setWhen(nextSaturday()), []);

  const setLayerRef = useRef(setLayer);
  setLayerRef.current = setLayer;
  useEffect(() => () => setLayerRef.current("visits", null), []);

  const startAnchor: Anchor | undefined = anchors.find(a => a.id === startId);
  const startPoint: LngLat | null = startAnchor ? [startAnchor.lng, startAnchor.lat] : picked;
  const chosen = useMemo(() => sel.map(id => homes.find(h => h.id === id)).filter((h): h is ListingResult => !!h), [sel, homes]);

  const toggle = (id: string) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : s.length >= MAX_STOPS ? s : [...s, id]));

  const pick = () => {
    setStartId("pick");
    requestPick("Click the map to set where you start from", p => setPicked(p));
  };

  const run = async () => {
    if (!startPoint || chosen.length === 0 || !TOKEN) {
      setError(!TOKEN ? "Map token missing." : "Choose a start point and at least one home.");
      return;
    }
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const coords = [startPoint, ...chosen.map(h => [h.longitude, h.latitude] as LngLat)];
      const path = coords.map(c => `${c[0].toFixed(6)},${c[1].toFixed(6)}`).join(";");
      const url = `https://api.mapbox.com/optimized-trips/v1/mapbox/driving/${path}?source=first&roundtrip=true&geometries=geojson&overview=full&access_token=${TOKEN}`;
      const res = await fetch(url);
      const j = await res.json();
      if (!res.ok || j.code !== "Ok" || !j.trips?.[0]) throw new Error(j.message || "No route found between these homes.");

      const legs: number[] = j.trips[0].legs.map((l: { duration: number }) => l.duration / 60);
      // waypoints[i].waypoint_index = position of input i in the trip (0 = start).
      const order: number[] = [];
      (j.waypoints as { waypoint_index: number }[]).forEach((w, i) => {
        order[w.waypoint_index] = i;
      });

      const t0 = new Date(when || nextSaturday());
      let t = t0.getTime();
      const stops: Stop[] = [];
      for (let k = 1; k < order.length; k++) {
        t += legs[k - 1] * 60000;
        stops.push({ home: chosen[order[k] - 1], arrive: new Date(t), travelMin: legs[k - 1] });
        t += visitMin * 60000;
      }
      const backMin = legs[order.length - 1] ?? 0;
      t += backMin * 60000;
      const route = j.trips[0].geometry as GeoJSON.LineString;
      const label = startAnchor?.label ?? "Picked point";
      const next: Plan = {
        start: { point: startPoint, label },
        stops,
        backAt: new Date(t),
        backMin,
        totalMin: (t - t0.getTime()) / 60000,
        startAt: t0,
        route,
      };
      setPlan(next);

      const features: GeoJSON.Feature[] = [
        { type: "Feature", geometry: route, properties: { kind: "route" } },
        { type: "Feature", geometry: { type: "Point", coordinates: startPoint }, properties: { id: "start", order: 0, label } },
        ...stops.map<GeoJSON.Feature>((s, i) => ({
          type: "Feature",
          geometry: { type: "Point", coordinates: [s.home.longitude, s.home.latitude] },
          properties: { id: s.home.id, order: i + 1, label: s.home.title },
        })),
      ];
      setLayer("visits", { type: "FeatureCollection", features });
      let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
      for (const [x, y] of [...route.coordinates, startPoint]) {
        w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y);
      }
      fitBounds([w, s, e, n] as Bounds);
    } catch (err) {
      setPlan(null);
      setLayer("visits", null);
      setError((err as Error).message || "Could not plan the route.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!plan) return;
    setNote((await copyText(scheduleText(plan, visitMin))) ? "Schedule copied." : "Could not copy, select the text instead.");
  };

  return (
    <div className="space-y-4">
      <div>
        <p className="kicker mb-1.5 text-ink-3">Start from</p>
        <div className="flex flex-wrap gap-1.5">
          {anchors.map((a, i) => (
            <Chip key={a.id} on={startId === a.id} onClick={() => setStartId(a.id)}>
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: ANCHOR_COLORS[i % ANCHOR_COLORS.length] }} />
              {a.label}
            </Chip>
          ))}
          <Chip on={startId === "pick"} onClick={pick}>
            {picked && startId === "pick" ? "Picked on map" : "Pick on map"}
          </Chip>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Start time">
          <TextInput type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} />
        </Field>
        <Field label="Minutes per visit">
          <TextInput
            type="number"
            min={5}
            max={90}
            step={5}
            value={visitMin}
            onChange={e => setVisitMin(Math.max(5, Math.min(90, Number(e.target.value) || 20)))}
            className="font-mono tabular"
          />
        </Field>
      </div>

      <div>
        <p className="kicker mb-1.5 text-ink-3">
          Homes to visit <span className="font-mono tabular">{chosen.length}</span>/{Math.min(homes.length, MAX_STOPS)}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {homes.map(h => (
            <Chip key={h.id} on={sel.includes(h.id)} onClick={() => toggle(h.id)} className="max-w-full">
              <span className="font-mono tabular">{rupees(h.rent)}</span>
              <span className="ml-1.5 inline-block max-w-[120px] truncate align-bottom font-normal">{h.title}</span>
            </Chip>
          ))}
        </div>
      </div>

      <Button tone="tomato" icon="route" onClick={run} disabled={busy || !startPoint || chosen.length === 0}>
        {busy ? "Planning…" : plan ? "Plan again" : "Plan the day"}
      </Button>
      {busy && <Spinner size={14} />}
      {error && <p className="text-xs font-medium text-tomato">{error}</p>}
      {!startPoint && startId === "pick" && <p className="text-xs text-ink-3">Click the map to choose a start point.</p>}

      {plan && (
        <section className="border-t border-rule-strong pt-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="kicker text-tomato">{dayLabel(plan.stops[0]?.arrive ?? plan.backAt)}</p>
            <p className="font-mono text-xs tabular text-ink-2">{fmtMin(plan.totalMin)} door to door</p>
          </div>
          <ol className="mt-1">
            <li className="flex items-center gap-3 border-b border-rule py-2 text-[13px]">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] border-[1.5px] border-ink font-mono text-[11px] font-semibold">S</span>
              <span className="w-[68px] shrink-0 font-mono text-xs tabular">{clock(plan.startAt)}</span>
              <span className="min-w-0 flex-1 truncate text-ink-2">Leave {plan.start.label}</span>
            </li>
            {plan.stops.map((s, i) => (
              <li key={s.home.id} className="flex items-start gap-3 border-b border-rule py-2 text-[13px]">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px] bg-ink font-mono text-[11px] font-semibold text-paper">{i + 1}</span>
                <span className="w-[68px] shrink-0 pt-0.5 font-mono text-xs tabular">{clock(s.arrive)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{s.home.title}</span>
                  <span className="block text-xs text-ink-3">
                    <span className="font-mono tabular">{rupees(s.home.rent)}</span> · {fmtMin(s.travelMin)} from previous
                  </span>
                </span>
              </li>
            ))}
            <li className="flex items-center gap-3 border-b border-rule py-2 text-[13px] text-ink-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center"><Icon name="clock" size={14} /></span>
              <span className="w-[68px] shrink-0 font-mono text-xs tabular">{clock(plan.backAt)}</span>
              <span className="min-w-0 flex-1">Back at start, {fmtMin(plan.backMin)} drive</span>
            </li>
          </ol>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button size="sm" icon="copy" onClick={copy}>Copy schedule</Button>
            <a
              href={mapsUrl(plan)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[3px] border-[1.5px] border-ink bg-card px-2.5 py-1 text-xs font-semibold text-ink lift-sm press hover:bg-paper-2"
            >
              <Icon name="link" size={13} strokeWidth={2} /> Open in Google Maps
            </a>
            <Stamp className="text-ink-3">Drive times, no traffic</Stamp>
          </div>
          {note && <p className="mt-2 text-xs text-ink-2" role="status">{note}</p>}
        </section>
      )}
    </div>
  );
}
