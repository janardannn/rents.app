"use client";

import { useState } from "react";
import { Button, TextInput, timeAgo } from "@/components/ui/kit";
import { Icon } from "@/components/ui/icon";
import type { BoardVoteRow } from "./data";

/** Thumbs, tallies, voters and comments for one home on a shared board. */
export default function BoardVotes({
  votes,
  me,
  busy,
  onVote,
}: {
  votes: BoardVoteRow[];
  me: string | null;
  busy: boolean;
  onVote: (vote: 1 | -1 | 0, comment?: string) => void;
}) {
  const mine = me ? votes.find(v => v.voter.toLowerCase() === me.toLowerCase()) : undefined;
  const up = votes.filter(v => v.vote > 0);
  const down = votes.filter(v => v.vote < 0);
  const [draft, setDraft] = useState<string | null>(null);
  const comments = votes.filter(v => v.comment);
  const text = draft ?? mine?.comment ?? "";

  const btn = (dir: 1 | -1) => {
    const on = mine?.vote === dir;
    return (
      <button
        type="button"
        disabled={busy || !me}
        onClick={() => onVote(on ? 0 : dir)}
        aria-pressed={on}
        aria-label={dir === 1 ? "Vote for this home" : "Vote against this home"}
        className={`inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
          on
            ? dir === 1
              ? "border-forest bg-forest text-paper"
              : "border-tomato bg-tomato text-paper"
            : "border-rule bg-card text-ink-2 hover:border-ink hover:text-ink"
        }`}
      >
        <Icon name="thumb" size={14} strokeWidth={2} style={dir === -1 ? { transform: "rotate(180deg)" } : undefined} />
        <span className="font-mono tabular">{dir === 1 ? up.length : down.length}</span>
      </button>
    );
  };

  return (
    <div className="mt-2 pl-[84px]">
      <div className="flex flex-wrap items-center gap-2">
        {btn(1)}
        {btn(-1)}
        {votes.length > 0 && (
          <span className="text-xs text-ink-3">
            {up.length > 0 && <span className="text-forest">{up.map(v => v.voter).join(", ")}</span>}
            {up.length > 0 && down.length > 0 && " · "}
            {down.length > 0 && <span className="text-tomato">{down.map(v => v.voter).join(", ")}</span>}
          </span>
        )}
      </div>

      {comments.length > 0 && (
        <ul className="mt-2 space-y-1">
          {comments.map(c => (
            <li key={c.voter} className="border-l-2 border-rule pl-2 text-xs leading-snug">
              <span className="font-semibold">{c.voter}</span>{" "}
              <span className="text-ink-3">{timeAgo(c.createdAt)}</span>
              <span className="block text-ink-2">{c.comment}</span>
            </li>
          ))}
        </ul>
      )}

      {mine ? (
        <form
          className="mt-2 flex gap-2"
          onSubmit={e => {
            e.preventDefault();
            onVote(mine.vote > 0 ? 1 : -1, text.trim());
            setDraft(null);
          }}
        >
          <TextInput
            value={text}
            maxLength={200}
            onChange={e => setDraft(e.target.value)}
            placeholder="Add a note for the others"
            aria-label="Your comment"
            className="!py-1 !text-xs"
          />
          <Button size="sm" type="submit" disabled={busy || text.trim() === (mine.comment ?? "")}>
            Save
          </Button>
        </form>
      ) : (
        me && <p className="mt-1.5 text-[11px] text-ink-3">Vote to leave a note.</p>
      )}
    </div>
  );
}
