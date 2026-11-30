"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Spinner, Stamp, TextInput, clientKey, timeAgo } from "@/components/ui/kit";
import { Icon, NOTE_ICON } from "@/components/ui/icon";
import { NOTE_META } from "../context";
import { errorMessage, type Note, type Reply } from "./types";

interface Props {
  note: Note;
  focused: boolean;
  onFocus: (n: Note) => void;
  onVote: (n: Note) => void;
  onReplied: (id: string) => void;
}

export default function NoteCard({ note, focused, onFocus, onVote, onReplied }: Props) {
  const meta = NOTE_META[note.category];
  const ref = useRef<HTMLLIElement>(null);
  const [open, setOpen] = useState(false);
  const [replies, setReplies] = useState<Reply[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const isQuestion = note.category === "QUESTION";

  useEffect(() => {
    if (focused) ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focused]);

  useEffect(() => {
    if (!open || replies) return;
    let live = true;
    setLoading(true);
    fetch(`/api/notes/${note.id}/replies`, { headers: { "x-client-key": clientKey() } })
      .then((r) => r.json())
      .then((j) => live && setReplies(j.replies ?? []))
      .catch(() => live && setReplies([]))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [open, replies, note.id]);

  async function send() {
    const body = draft.trim();
    if (body.length < 2 || sending) return;
    setSending(true);
    setErr(null);
    try {
      const res = await fetch(`/api/notes/${note.id}/replies`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-client-key": clientKey() },
        body: JSON.stringify({ body }),
      });
      if (!res.ok) throw new Error(await errorMessage(res, "Could not post your reply."));
      const r: Reply = await res.json();
      setReplies((prev) => [...(prev ?? []), r]);
      setDraft("");
      onReplied(note.id);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not post your reply.");
    } finally {
      setSending(false);
    }
  }

  return (
    <li
      ref={ref}
      className={`border-b border-rule py-4 transition-colors ${focused ? "-mx-5 border-l-[3px] bg-paper-2 px-[17px]" : ""}`}
      style={focused ? { borderLeftColor: meta.color } : undefined}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={() => onFocus(note)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onFocus(note);
          }
        }}
        className="cursor-pointer"
      >
        <Stamp color={meta.color}>
          <Icon name={NOTE_ICON[note.category]} size={11} strokeWidth={2.2} />
          {meta.label}
        </Stamp>
        <p className="mt-2 text-[14.5px] leading-snug text-ink">{note.body}</p>
        <p className="mt-2 text-[11.5px] text-ink-3">
          {note.authorName}
          {note.locality ? ` · ${note.locality}` : ""} · {timeAgo(note.createdAt)}
        </p>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onVote(note)}
          aria-pressed={note.voted}
          aria-label={note.voted ? "Remove upvote" : "Upvote"}
          className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2 py-1 text-xs font-semibold transition-colors ${
            note.voted ? "border-ink bg-ink text-paper" : "border-rule bg-card text-ink-2 hover:border-ink hover:text-ink"
          }`}
        >
          <Icon name="up" size={12} strokeWidth={2.4} />
          <span className="font-mono tabular">{note.upvotes}</span>
        </button>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 rounded-[3px] border border-transparent px-2 py-1 text-xs font-semibold text-ink-2 hover:border-rule hover:text-ink"
        >
          <span className="font-mono tabular">{note.replyCount}</span> {note.replyCount === 1 ? "reply" : "replies"}
          {isQuestion && note.replyCount === 0 && <span className="text-tomato">· Answer this</span>}
        </button>
      </div>

      {open && (
        <div className="mt-3 border-l-2 border-rule pl-3">
          {loading && <Spinner size={14} />}
          <ul className="space-y-3">
            {replies?.map((r) => (
              <li key={r.id}>
                <p className="text-[13.5px] leading-snug text-ink">{r.body}</p>
                <p className="mt-0.5 text-[11px] text-ink-3">
                  {r.authorName} · {timeAgo(r.createdAt)}
                </p>
              </li>
            ))}
          </ul>
          {replies && replies.length === 0 && <p className="text-xs text-ink-3">{isQuestion ? "No answers yet. Be the first." : "No replies yet."}</p>}
          <div className="mt-3 flex gap-2">
            <TextInput
              value={draft}
              maxLength={400}
              placeholder={isQuestion ? "Answer this" : "Add a reply"}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              aria-label="Reply"
            />
            <Button tone="ink" size="sm" onClick={send} disabled={sending || draft.trim().length < 2}>
              Reply
            </Button>
          </div>
          {err && <p className="mt-1 text-xs font-medium text-tomato">{err}</p>}
        </div>
      )}
    </li>
  );
}
