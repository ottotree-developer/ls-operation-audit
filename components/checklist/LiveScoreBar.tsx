"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { liveScore } from "@/lib/checklist/live-score";
import { gradeTone } from "@/lib/checklist/scoring";

const TONE = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  fail: "bg-fail-bg text-fail",
  muted: "bg-sunk text-neutral-500",
} as const;

/** Slim sticky strip with the running score; tap it for the breakdown. */
export function LiveScoreBar({ auditId }: { auditId: string }) {
  const [open, setOpen] = useState(false);
  const rows = useLiveQuery(() => db?.auditItems.where("audit_id").equals(auditId).toArray(), [auditId], []);
  const { overall, sections } = liveScore(rows ?? []);
  const grade = overall.overallResult;
  const pct = overall.totalItems ? Math.round((overall.itemsChecked / overall.totalItems) * 100) : 0;
  const remaining = Math.max(0, overall.totalItems - overall.itemsChecked);

  return (
    <div className="sticky top-12 z-[5] border-b border-border bg-background/95 backdrop-blur">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-2 text-left"
      >
        <span className={`chip num shrink-0 !px-2.5 !py-1 font-bold ${TONE[gradeTone(grade)]}`}>{grade ?? "–"}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <b className="display num text-[17px] leading-none">{overall.passRate != null ? `${overall.passRate}%` : "—"}</b>
            <span className="text-[11px] text-neutral-500 truncate">live score · {overall.itemsChecked}/{overall.totalItems} checked</span>
          </span>
          <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-sunk">
            <span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
          </span>
        </span>
        {overall.itemsFailed > 0 && <span className="chip shrink-0 bg-fail-bg text-fail num">{overall.itemsFailed} ✕</span>}
        <span aria-hidden className={`shrink-0 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-border px-4 pb-3.5 pt-3">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[["OK", overall.itemsOk, "text-ok"], ["Not complied", overall.itemsFailed, overall.itemsFailed ? "text-fail" : ""], ["Left", remaining, ""], ["Pass rate", overall.passRate != null ? `${overall.passRate}%` : "—", ""]].map(([l, v, c]) => (
              <div key={l as string} className="rounded-lg bg-sunk px-1 py-2">
                <b className={`display num block text-[17px] ${c}`}>{v}</b>
                <span className="lbl !text-[9.5px]">{l}</span>
              </div>
            ))}
          </div>
          <ul className="space-y-1.5">
            {sections.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="min-w-0 truncate"><b>Section {s.key}</b> <span className="text-neutral-500">· {s.label}</span></span>
                <span className="num shrink-0 text-neutral-600">
                  {s.score.itemsChecked}/{s.score.totalItems} · <b className="text-foreground">{s.score.passRate != null ? `${s.score.passRate}%` : "—"}</b>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] leading-snug text-neutral-500">
            Score = items marked OK ÷ items checked so far (N/A areas are left out). It updates as you go and settles once every item is checked.
            Grades: A+ 91–100 · A 81–90 · B 71–80 · C 61–70 · D 51–60 · E under 51.
          </p>
        </div>
      )}
    </div>
  );
}
