"use client";

import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { areaProgress, type AreaProgress } from "@/lib/checklist/live-score";
import { ChecklistSubsection } from "./ChecklistSubsection";
import type { ChecklistSectionDef } from "@/types/checklist";

const STATE_LABEL: Record<AreaProgress["state"], string> = { todo: "Not started", doing: "In progress", done: "Completed", na: "Not available" };

export function ChecklistSection({ auditId, section }: { auditId: string; section: ChecklistSectionDef }) {
  const storeKey = `oia-area:${auditId}:${section.key}`;
  // Reopen the area the auditor was last working on.
  const [selected, setSelected] = useState<string | null>(() => {
    try {
      const v = typeof window === "undefined" ? null : sessionStorage.getItem(storeKey);
      return v && section.subsections.some((s) => s.key === v) ? v : null;
    } catch {
      return null;
    }
  });
  const bodyRef = useRef<HTMLDivElement>(null);
  const rows = useLiveQuery(() => db?.auditItems.where("audit_id").equals(auditId).toArray(), [auditId], []);
  const areas = areaProgress(section.key, rows ?? []);

  function pick(key: string | null) {
    setSelected(key);
    try {
      if (key) sessionStorage.setItem(storeKey, key);
      else sessionStorage.removeItem(storeKey);
    } catch {}
    requestAnimationFrame(() => (key ? bodyRef.current : document.getElementById(`areas-${section.key}`))?.scrollIntoView({ block: "start", behavior: "smooth" }));
  }

  const doneCount = areas.filter((a) => a.state === "done" || a.state === "na").length;
  const sub = section.subsections.find((s) => s.key === selected) ?? null;
  const idx = sub ? section.subsections.findIndex((s) => s.key === sub.key) : -1;
  const nextArea = idx >= 0 ? section.subsections.slice(idx + 1).find((s) => areas.find((a) => a.key === s.key)?.state !== "done") ?? section.subsections[idx + 1] : null;

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-hover text-[15px] font-semibold text-foreground">{section.key}</span>
        <div className="min-w-0 flex-1">
          <p className="lbl">Section {section.key}</p>
          <h2 className="text-[18px] font-semibold leading-tight tracking-[-0.01em] lowercase first-letter:uppercase">{section.label}</h2>
        </div>
        <span className="chip bg-sunk text-neutral-600 num shrink-0">{doneCount}/{areas.length} areas</span>
      </div>

      <div id={`areas-${section.key}`} className="scroll-mt-28">
        <p className="mb-2 text-[13px] text-neutral-500">Choose the area you are checking — in any order.</p>
        <div className="grid grid-cols-4 gap-1.5">
          {areas.map((a) => {
            const on = a.key === selected;
            const look =
              a.state === "done" ? "border-[#BFD9C4] bg-[#EDF3EC]"
              : a.state === "doing" ? "border-[#EEDCA6] bg-[#FBF3DB]"
              : a.state === "na" ? "border-border bg-sunk opacity-60"
              : "border-border bg-surface";
            return (
              <button
                key={a.key}
                type="button"
                aria-pressed={on}
                aria-label={`${a.label}: ${STATE_LABEL[a.state]}${a.state === "na" ? "" : `, ${a.checked} of ${a.total} checked`}${a.failed ? `, ${a.failed} not complied` : ""}`}
                onClick={() => pick(on ? null : a.key)}
                className={`relative flex min-h-[74px] flex-col justify-between rounded-lg border px-1.5 py-1.5 text-left transition-colors ${look} ${on ? "ring-2 ring-foreground/80 ring-offset-1 ring-offset-background" : ""}`}
              >
                <span className="text-[10.5px] font-semibold leading-[1.2] [overflow-wrap:anywhere] line-clamp-3">{a.label}</span>
                <span className="mt-1 flex items-center justify-between text-[10px] num text-neutral-600">
                  <span className={`font-semibold ${a.state === "done" ? "text-ok" : ""}`}>{a.state === "na" ? "N/A" : a.state === "done" ? "✓ Completed" : `${a.checked}/${a.total}`}</span>
                  {a.failed > 0 && <b className="text-fail">{a.failed}✕</b>}
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-neutral-500">
          <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-[3px] border border-border bg-surface" />Not started</span>
          <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-[3px] border border-[#EEDCA6] bg-[#FBF3DB]" />In progress</span>
          <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-[3px] border border-[#BFD9C4] bg-[#EDF3EC]" />Completed</span>
        </p>
      </div>

      <div ref={bodyRef} className="mt-4 scroll-mt-28">
        {sub ? (
          <>
            <ChecklistSubsection key={sub.key} auditId={auditId} subsection={sub} />
            <div className="flex gap-2">
              <button type="button" onClick={() => pick(null)} className="btn ghost flex-1 py-2.5 text-[13.5px]">‹ All areas</button>
              {nextArea && (
                <button type="button" onClick={() => pick(nextArea.key)} className="btn accent flex-1 py-2.5 text-[13.5px]">Next: {nextArea.label} ›</button>
              )}
            </div>
          </>
        ) : (
          <p className="rounded-lg bg-sunk px-4 py-5 text-center text-sm text-neutral-500">Tap an area above to open its check list.</p>
        )}
      </div>
    </div>
  );
}
