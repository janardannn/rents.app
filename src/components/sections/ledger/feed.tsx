"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Empty, Kicker, Pips, Stamp, timeAgo } from "@/components/ui/kit";
import { rupees } from "@/lib/format";
import { OUTCOME_META } from "../context";
import { typeLabel, type LedgerReport } from "./types";

const PAGE = 20;

export default function ReportFeed({
  reports,
  focusedId,
  onFocus,
}: {
  reports: LedgerReport[];
  focusedId: string | null;
  onFocus: (r: LedgerReport) => void;
}) {
  const [shown, setShown] = useState(PAGE);
  const refs = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    if (!focusedId) return;
    const idx = reports.findIndex(r => r.id === focusedId);
    if (idx < 0) return;
    if (idx >= shown) {
      setShown(idx + 1);
      return;
    }
    refs.current.get(focusedId)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [focusedId, reports, shown]);

  return (
    <section>
      <Kicker>Recent receipts</Kicker>
      <h3 className="font-display text-xl font-semibold leading-tight">Reports in view</h3>

      {reports.length === 0 ? (
        <div className="mt-3">
          <Empty icon="receipt" title="No receipts here yet" body="Be the first to put your rent on the record." />
        </div>
      ) : (
        <ul className="mt-3 border-t border-rule-strong">
          {reports.slice(0, shown).map(r => {
            const on = r.id === focusedId;
            const o = r.depositOutcome ? OUTCOME_META[r.depositOutcome] : null;
            const months = r.deposit != null && r.rent ? r.deposit / r.rent : null;
            return (
              <li
                key={r.id}
                ref={el => {
                  if (el) refs.current.set(r.id, el);
                  else refs.current.delete(r.id);
                }}
                className={`border-b border-dashed border-rule ${on ? "bg-paper-2" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => onFocus(r)}
                  className={`block w-full border-l-[3px] px-2.5 py-3 text-left transition-colors hover:bg-paper-2 ${on ? "border-tomato" : "border-transparent"}`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-mono text-[17px] font-semibold tabular">
                      {rupees(r.rent)}
                      <span className="text-[11px] font-normal text-ink-3"> /mo</span>
                    </span>
                    <span className="font-mono text-[11px] tabular text-ink-3">{timeAgo(r.createdAt)}</span>
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-ink-2">
                    <span className="font-mono tabular">{typeLabel(r.propertyType, r.bedrooms)}</span> · {r.locality}
                  </div>

                  <dl className="mt-2 grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-1 border-t border-dashed border-rule pt-2 text-[12px]">
                    {r.deposit != null && (
                      <>
                        <dt className="text-ink-3">Deposit</dt>
                        <dd className="font-mono tabular">
                          {rupees(r.deposit)}
                          {months != null && <span className="text-ink-3"> · {months.toFixed(months % 1 ? 1 : 0)} mo</span>}
                        </dd>
                      </>
                    )}
                    {o && (
                      <>
                        <dt className="text-ink-3">Returned</dt>
                        <dd className="flex flex-wrap items-center gap-2">
                          <Stamp color={o.color}>{o.label}</Stamp>
                          {r.depositDeducted != null && r.depositDeducted > 0 && (
                            <span className="font-mono tabular" style={{ color: "var(--color-tomato)" }}>
                              {rupees(r.depositDeducted)} cut
                            </span>
                          )}
                        </dd>
                      </>
                    )}
                    {r.lastHikePct != null && (
                      <>
                        <dt className="text-ink-3">Last hike</dt>
                        <dd className="font-mono tabular">{r.lastHikePct}%</dd>
                      </>
                    )}
                    {r.landlordRating != null && (
                      <>
                        <dt className="text-ink-3">Landlord</dt>
                        <dd><Pips value={r.landlordRating} /></dd>
                      </>
                    )}
                    {r.waterRating != null && (
                      <>
                        <dt className="text-ink-3">Water</dt>
                        <dd><Pips value={r.waterRating} /></dd>
                      </>
                    )}
                  </dl>

                  {r.note && <p className="mt-2 text-[12.5px] italic leading-snug text-ink-2">&ldquo;{r.note}&rdquo;</p>}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {shown < reports.length && (
        <div className="mt-3 text-center">
          <Button size="sm" onClick={() => setShown(s => s + PAGE)}>
            Show {Math.min(PAGE, reports.length - shown)} more
          </Button>
        </div>
      )}
    </section>
  );
}
