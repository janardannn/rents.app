"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Empty, Field, SectionHead, Spinner, Stamp, TextInput, clientKey } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import { decodeAnchors } from "@/lib/anchors";
import { shortlist, useShortlist } from "@/lib/shortlist";
import type { ListingResult } from "@/types/listing";
import type { SectionCtx } from "../context";
import BoardVotes from "./board-votes";
import Compare from "./compare";
import { apiError, copyText, useCommutes, useListings, type BoardData, type BoardVoteRow } from "./data";
import HomeRow from "./home-row";
import Planner from "./planner";

type View = "list" | "compare" | "plan";
const NAME_KEY = "rents-voter-name";

export default function ShortlistSection({
  ctx,
  boardCode,
  onBoardCode,
}: {
  ctx: SectionCtx;
  boardCode: string | null;
  onBoardCode: (code: string | null) => void;
}) {
  const localIds = useShortlist();
  const [board, setBoard] = useState<BoardData | null>(null);
  const [boardError, setBoardError] = useState<string | null>(null);
  const [view, setView] = useState<View>("list");

  // ---------- board polling ----------
  useEffect(() => {
    setBoard(null);
    setBoardError(null);
    if (!boardCode) return;
    let dead = false;
    const load = async () => {
      try {
        const res = await fetch(`/api/boards/${encodeURIComponent(boardCode)}`, { cache: "no-store" });
        if (dead) return;
        if (!res.ok) {
          setBoardError(res.status === 404 ? "This shared list does not exist." : await apiError(res, "Could not load the list."));
          return;
        }
        setBoard(await res.json());
        setBoardError(null);
      } catch {
        if (!dead) setBoardError("Could not reach the server.");
      }
    };
    void load();
    const t = setInterval(() => {
      if (!document.hidden) void load();
    }, 10000);
    return () => {
      dead = true;
      clearInterval(t);
    };
  }, [boardCode]);

  const boardIds = board?.listingIds;
  const ids = useMemo(() => (boardCode ? (boardIds ?? []) : localIds), [boardCode, boardIds, localIds]);
  const { listings, loading, error } = useListings(ids);
  const homes = useMemo(() => (boardCode ? listings.filter(l => ids.includes(l.id)) : listings.filter(l => localIds.includes(l.id))), [boardCode, listings, ids, localIds]);

  const boardAnchors = useMemo(() => decodeAnchors(board?.anchors ?? null), [board?.anchors]);
  const anchors = ctx.anchors.length ? ctx.anchors : boardAnchors;
  const commutes = useCommutes(homes, anchors);
  const planCtx = useMemo(() => ({ ...ctx, anchors }), [ctx, anchors]);

  const open = (l: ListingResult) => {
    ctx.openListing(l.id);
    ctx.flyTo([l.longitude, l.latitude], 15);
  };

  // ---------- voting ----------
  const [voter, setVoter] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState("");
  const [voting, setVoting] = useState(false);
  const [voteError, setVoteError] = useState<string | null>(null);
  useEffect(() => {
    try {
      setVoter(localStorage.getItem(NAME_KEY));
    } catch {
      /* ignore */
    }
  }, []);

  const saveName = () => {
    const n = nameDraft.trim().slice(0, 30);
    if (!n) return;
    setVoter(n);
    try {
      localStorage.setItem(NAME_KEY, n);
    } catch {
      /* ignore */
    }
  };

  const vote = async (listingId: string, v: 1 | -1 | 0, comment?: string) => {
    if (!boardCode || !voter) return;
    setVoting(true);
    setVoteError(null);
    try {
      const res = await fetch(`/api/boards/${encodeURIComponent(boardCode)}/vote`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listingId, voter, vote: v, ...(comment !== undefined ? { comment } : {}) }),
      });
      if (!res.ok) throw new Error(await apiError(res, "Could not save your vote."));
      const j = (await res.json()) as { votes: BoardVoteRow[] };
      setBoard(b => (b ? { ...b, votes: j.votes } : b));
    } catch (e) {
      setVoteError((e as Error).message);
    } finally {
      setVoting(false);
    }
  };

  // ---------- sharing / merging ----------
  const [sharing, setSharing] = useState(false);
  const [shareTitle, setShareTitle] = useState("");
  const [shareBusy, setShareBusy] = useState(false);
  const [shareMsg, setShareMsg] = useState<{ tone: "ok" | "bad"; text: string } | null>(null);

  const share = async () => {
    setShareBusy(true);
    setShareMsg(null);
    try {
      const res = await fetch("/api/boards", {
        method: "POST",
        headers: { "content-type": "application/json", "x-client-key": clientKey() },
        body: JSON.stringify({
          title: shareTitle.trim() || undefined,
          listingIds: localIds.slice(0, 30),
          anchors: new URLSearchParams(location.search).get("a") || undefined,
        }),
      });
      if (!res.ok) throw new Error(await apiError(res, "Could not create the shared list."));
      const { code } = (await res.json()) as { code: string };
      const url = `${location.origin}/?board=${code}`;
      const copied = await copyText(url);
      setShareMsg({ tone: "ok", text: copied ? `Link copied: ${url}` : `Share this link: ${url}` });
      setSharing(false);
      setShareTitle("");
      onBoardCode(code);
    } catch (e) {
      setShareMsg({ tone: "bad", text: (e as Error).message });
    } finally {
      setShareBusy(false);
    }
  };

  const copyBoardLink = async () => {
    const url = `${location.origin}/?board=${boardCode}`;
    setShareMsg({ tone: "ok", text: (await copyText(url)) ? `Link copied: ${url}` : `Share this link: ${url}` });
  };

  const [merging, setMerging] = useState(false);
  const toAdd = board ? localIds.filter(id => !board.listingIds.includes(id)) : [];
  const merge = async () => {
    if (!board || !boardCode) return;
    setMerging(true);
    setVoteError(null);
    try {
      const merged = [...board.listingIds, ...toAdd].slice(0, 30);
      const res = await fetch(`/api/boards/${encodeURIComponent(boardCode)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ listingIds: merged }),
      });
      if (!res.ok) throw new Error(await apiError(res, "Could not update the list."));
      setBoard(await res.json());
    } catch (e) {
      setVoteError((e as Error).message);
    } finally {
      setMerging(false);
    }
  };

  const leave = useCallback(() => {
    setView("list");
    onBoardCode(null);
  }, [onBoardCode]);

  // Leaving a board (or switching) returns to the list view.
  useEffect(() => setView("list"), [boardCode]);

  // ---------- render ----------
  const title = boardCode ? (board?.title ?? "Shared list") : "Your short list";
  const deck = boardCode
    ? "Everyone with the link can vote and leave a note. New votes show up here every few seconds."
    : "Homes you saved with the heart. Compare them, share the list for votes, or plan a day of visits.";

  const empty = !boardCode && localIds.length === 0;

  return (
    <div className="space-y-4 px-5 pb-8 pt-5">
      <SectionHead
        kicker="Shortlist"
        title={title}
        deck={deck}
        aside={boardCode ? <Stamp className="text-ink-2">Board {boardCode}</Stamp> : undefined}
      />

      {empty ? (
        <Empty
          icon="heart"
          title="Nothing saved yet"
          body="Tap the heart on any home, on the map or in the list, and it lands here."
        />
      ) : (
        <>
          {boardCode && boardError && !board && (
            <div className="border border-rule px-4 py-4 text-sm">
              <p className="font-medium text-tomato">{boardError}</p>
              <Button size="sm" className="mt-3" onClick={leave}>Leave board</Button>
            </div>
          )}

          {boardCode && !boardError && !board && (
            <p className="flex items-center gap-2 text-sm text-ink-3"><Spinner size={14} /> Opening the shared list…</p>
          )}

          {boardCode && board && !voter && (
            <form
              className="border border-rule-strong bg-paper-2 p-3"
              onSubmit={e => {
                e.preventDefault();
                saveName();
              }}
            >
              <Field label="Your name" hint="Shown next to your votes. Asked once.">
                <div className="flex gap-2">
                  <TextInput value={nameDraft} maxLength={30} onChange={e => setNameDraft(e.target.value)} placeholder="e.g. Asha" />
                  <Button type="submit" tone="ink" disabled={!nameDraft.trim()}>Join</Button>
                </div>
              </Field>
            </form>
          )}

          {boardCode && board && voter && (
            <p className="flex items-center gap-1.5 text-xs text-ink-3">
              <Icon name="user" size={13} /> Voting as <span className="font-semibold text-ink">{voter}</span>
              <button type="button" className="ink-link ml-1" onClick={() => { setVoter(null); setNameDraft(voter); }}>change</button>
            </p>
          )}

          {(!boardCode || board) && (
            <div className="flex flex-wrap items-center gap-2">
              {view !== "list" ? (
                <Button size="sm" icon="left" onClick={() => setView("list")}>Back to list</Button>
              ) : (
                <>
                  <Button size="sm" icon="scale" disabled={homes.length < 2} onClick={() => setView("compare")}>Compare</Button>
                  <Button size="sm" icon="route" disabled={homes.length < 1} onClick={() => setView("plan")}>Plan visits</Button>
                  {!boardCode ? (
                    <Button size="sm" tone="ink" icon="users" onClick={() => setSharing(s => !s)} aria-expanded={sharing}>Share for votes</Button>
                  ) : (
                    <Button size="sm" icon="link" onClick={copyBoardLink}>Copy link</Button>
                  )}
                </>
              )}
            </div>
          )}

          {sharing && !boardCode && view === "list" && (
            <form
              className="border border-rule-strong bg-paper-2 p-3"
              onSubmit={e => {
                e.preventDefault();
                void share();
              }}
            >
              <Field label="Name this list" hint="Your flatmates and family see this at the top. Anyone with the link can vote.">
                <div className="flex gap-2">
                  <TextInput value={shareTitle} maxLength={80} onChange={e => setShareTitle(e.target.value)} placeholder="Our Koramangala shortlist" />
                  <Button type="submit" tone="tomato" disabled={shareBusy}>{shareBusy ? "Creating…" : "Create link"}</Button>
                </div>
              </Field>
            </form>
          )}

          {shareMsg && (
            <p className={`break-all text-xs ${shareMsg.tone === "ok" ? "text-forest" : "font-medium text-tomato"}`} role="status">{shareMsg.text}</p>
          )}
          {voteError && <p className="text-xs font-medium text-tomato">{voteError}</p>}

          {view === "compare" && homes.length >= 2 && <Compare homes={homes} anchors={anchors} />}
          {view === "plan" && homes.length >= 1 && <Planner homes={homes} ctx={planCtx} />}

          {view === "list" && (boardCode ? !!board : true) && (
            <>
              {loading && homes.length === 0 && (
                <p className="flex items-center gap-2 text-sm text-ink-3"><Spinner size={14} /> Loading your homes…</p>
              )}
              {error && <p className="text-xs font-medium text-tomato">Could not load the homes. Check your connection.</p>}
              {!loading && !error && homes.length === 0 && (
                <Empty icon="home" title="These homes are no longer listed" body="They may have been rented out or removed." />
              )}
              {homes.length > 0 && (
                <ul className="border-t border-rule">
                  {homes.map(h => (
                    <HomeRow
                      key={h.id}
                      home={h}
                      anchors={anchors}
                      commutes={commutes[h.id]}
                      onOpen={() => open(h)}
                      action={
                        !boardCode ? (
                          <button
                            type="button"
                            onClick={() => shortlist.remove(h.id)}
                            aria-label={`Remove ${h.title} from your short list`}
                            className="h-7 w-7 shrink-0 self-start rounded-[3px] border border-transparent text-ink-3 hover:border-rule hover:text-ink"
                          >
                            <Icon name="x" size={14} className="mx-auto" />
                          </button>
                        ) : undefined
                      }
                    >
                      {boardCode && board && (
                        <BoardVotes
                          votes={board.votes.filter(v => v.listingId === h.id)}
                          me={voter}
                          busy={voting}
                          onVote={(v, c) => vote(h.id, v, c)}
                        />
                      )}
                    </HomeRow>
                  ))}
                </ul>
              )}

              {boardCode && board && (
                <div className="flex flex-wrap items-center gap-2 border-t border-rule-strong pt-3">
                  {toAdd.length > 0 && (
                    <Button size="sm" icon="plus" onClick={merge} disabled={merging || board.listingIds.length >= 30}>
                      Add my shortlist to this board ({toAdd.length})
                    </Button>
                  )}
                  <Button size="sm" tone="plain" onClick={leave}>Leave board</Button>
                </div>
              )}
            </>
          )}

          {boardCode && board && view !== "list" && (
            <div className="border-t border-rule-strong pt-3">
              <Button size="sm" tone="plain" onClick={leave}>Leave board</Button>
            </div>
          )}
        </>
      )}

    </div>
  );
}
