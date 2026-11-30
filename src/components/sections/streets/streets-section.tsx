"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Chip, Empty, Field, SectionHead, Spinner, TextArea, clientKey } from "@/components/ui/kit";
import { Icon, NOTE_ICON } from "@/components/ui/icon";
import { NOTE_CATEGORIES, NOTE_META, type NoteCategory, type SectionCtx } from "../context";
import NoteCard from "./note-card";
import { errorMessage, type Note } from "./types";

type Sort = "top" | "new";

export default function StreetsSection({ ctx }: { ctx: SectionCtx }) {
  const { bounds, setLayer, setFocusedId, flyTo, requestPick, focusedId } = ctx;
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [cats, setCats] = useState<NoteCategory[]>([]);
  const [sort, setSort] = useState<Sort>("top");
  const [refresh, setRefresh] = useState(0);

  // composer
  const [pin, setPin] = useState<[number, number] | null>(null);
  const [cCat, setCCat] = useState<NoteCategory>("TIP");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);

  // Debounced fetch for the padded viewport.
  const boundsKey = bounds ? bounds.join(",") : null;
  const catKey = cats.join(",");
  useEffect(() => {
    if (!boundsKey) return;
    const [w, s, e, n] = boundsKey.split(",").map(Number);
    const padX = (e - w) * 0.25;
    const padY = (n - s) * 0.25;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const qs = new URLSearchParams({
          swLng: String(Math.max(-180, w - padX)),
          swLat: String(Math.max(-90, s - padY)),
          neLng: String(Math.min(180, e + padX)),
          neLat: String(Math.min(90, n + padY)),
          sort,
          limit: "120",
        });
        if (catKey) qs.set("category", catKey);
        const res = await fetch(`/api/notes?${qs}`, { signal: ctl.signal, headers: { "x-client-key": clientKey() } });
        if (!res.ok) throw new Error();
        const j = await res.json();
        setNotes(j.notes ?? []);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setLoadError(true);
      } finally {
        if (!ctl.signal.aborted) setLoading(false);
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [boundsKey, catKey, sort, refresh]);

  // Hand the points to the map.
  useEffect(() => {
    setLayer("notes", {
      type: "FeatureCollection",
      features: notes.map((n) => ({
        type: "Feature",
        geometry: { type: "Point", coordinates: [n.lng, n.lat] },
        properties: { id: n.id, category: n.category, upvotes: n.upvotes },
      })),
    });
  }, [notes, setLayer]);
  const setLayerRef = useRef(setLayer);
  setLayerRef.current = setLayer;
  useEffect(() => () => setLayerRef.current("notes", null), []);

  const toggleCat = (c: NoteCategory) => setCats((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c]));

  const vote = useCallback(async (n: Note) => {
    const patch = (u: number, v: boolean) => setNotes((p) => p.map((x) => (x.id === n.id ? { ...x, upvotes: u, voted: v } : x)));
    patch(n.upvotes + (n.voted ? -1 : 1), !n.voted);
    try {
      const res = await fetch(`/api/notes/${n.id}/vote`, { method: "POST", headers: { "x-client-key": clientKey() } });
      if (!res.ok) throw new Error();
      const j = await res.json();
      patch(j.upvotes, j.voted);
    } catch {
      patch(n.upvotes, n.voted);
    }
  }, []);

  const bumpReplies = useCallback(
    (id: string) => setNotes((p) => p.map((x) => (x.id === id ? { ...x, replyCount: x.replyCount + 1 } : x))),
    [],
  );

  function focusNote(n: Note) {
    setFocusedId(n.id);
    flyTo([n.lng, n.lat], 15.5);
  }

  function startDrop() {
    setPostError(null);
    requestPick("Click where your note belongs", (p) => setPin([p[0], p[1]]));
  }

  async function post() {
    if (!pin || posting) return;
    setPosting(true);
    setPostError(null);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json", "x-client-key": clientKey() },
        body: JSON.stringify({ lng: pin[0], lat: pin[1], category: cCat, body: body.trim() }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, "Could not post your note."));
      const created: Note = await res.json();
      setNotes((p) => [created, ...p]);
      setPin(null);
      setBody("");
      setFocusedId(created.id);
      setRefresh((r) => r + 1);
    } catch (e) {
      setPostError(e instanceof Error ? e.message : "Could not post your note.");
    } finally {
      setPosting(false);
    }
  }

  const shown = notes;
  const tooShort = body.trim().length < 5;

  return (
    <section className="px-5 pb-10 pt-5">
      <SectionHead
        kicker="Streets"
        title="What the neighbours know"
        deck="Water, power cuts, flooding and late-night walks, from people who live there. Drop a note or ask a question."
      />

      <div className="mt-4 flex flex-wrap gap-1.5">
        {NOTE_CATEGORIES.map((c) => (
          <Chip key={c} on={cats.includes(c)} onClick={() => toggleCat(c)}>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 border border-ink/30" style={{ background: NOTE_META[c].color }} />
              <Icon name={NOTE_ICON[c]} size={12} strokeWidth={2.2} />
              {NOTE_META[c].label}
            </span>
          </Chip>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div className="flex gap-1.5">
          <Chip on={sort === "top"} onClick={() => setSort("top")}>Top</Chip>
          <Chip on={sort === "new"} onClick={() => setSort("new")}>New</Chip>
        </div>
        <Button tone="tomato" size="sm" icon="plus" onClick={startDrop}>
          Drop a note
        </Button>
      </div>

      {pin && (
        <div className="mt-4 border-[1.5px] border-ink bg-card p-3.5 lift-sm">
          <div className="flex items-center justify-between">
            <p className="kicker text-tomato">New note</p>
            <p className="font-mono text-[11px] text-ink-3 tabular">
              {pin[1].toFixed(4)}, {pin[0].toFixed(4)}
            </p>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {NOTE_CATEGORIES.map((c) => (
              <Chip key={c} on={cCat === c} onClick={() => setCCat(c)}>
                {NOTE_META[c].label}
              </Chip>
            ))}
          </div>
          <div className="mt-3">
            <Field label="Your note" hint={`${body.trim().length}/500`}>
              <TextArea
                value={body}
                maxLength={500}
                rows={3}
                placeholder={NOTE_META[cCat].prompt}
                onChange={(e) => setBody(e.target.value)}
              />
            </Field>
          </div>
          {postError && <p className="mt-2 text-xs font-medium text-tomato">{postError}</p>}
          <div className="mt-3 flex items-center gap-2">
            <Button tone="ink" size="sm" onClick={post} disabled={posting || tooShort}>
              {posting ? "Posting" : "Post"}
            </Button>
            <Button tone="plain" size="sm" onClick={() => { setPin(null); setPostError(null); }}>
              Cancel
            </Button>
            <Button tone="plain" size="sm" onClick={startDrop} className="ml-auto">
              Move pin
            </Button>
          </div>
        </div>
      )}

      <div className="mt-4">
        {loading && notes.length === 0 ? (
          <div className="flex justify-center py-10">
            <Spinner />
          </div>
        ) : loadError && notes.length === 0 ? (
          <Empty icon="search" title="Could not load notes" body="Pan the map or try again in a moment." />
        ) : shown.length === 0 ? (
          <Empty icon="pin" title="Nothing here yet" body="Be the first to leave a note for this part of the city." />
        ) : (
          <ul className="border-t border-rule">
            {shown.map((n) => (
              <NoteCard
                key={n.id}
                note={n}
                focused={focusedId === n.id}
                onFocus={focusNote}
                onVote={vote}
                onReplied={bumpReplies}
              />
            ))}
          </ul>
        )}
        {loading && notes.length > 0 && (
          <div className="mt-3 flex justify-center">
            <Spinner size={14} />
          </div>
        )}
      </div>

      <p className="mt-6 text-[11px] text-ink-3">Includes sample notes seeded for the demo.</p>
    </section>
  );
}
