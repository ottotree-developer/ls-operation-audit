import { CHECKLIST_TEMPLATE } from "@/lib/checklist-template";
import { computeScore, type ScoreSummary } from "@/lib/checklist/scoring";
import type { ItemStatus } from "@/types/checklist";

type Row = { item_key: string; status: ItemStatus | null };

export interface AreaProgress {
  key: string;
  label: string;
  total: number;
  checked: number;
  failed: number;
  notAvailable: boolean;
  state: "todo" | "doing" | "done" | "na";
}

/** Per-area completion for one section (A or B), from the saved item rows. */
export function areaProgress(sectionKey: string, rows: Row[]): AreaProgress[] {
  const byKey = new Map(rows.map((r) => [r.item_key, r.status]));
  const section = CHECKLIST_TEMPLATE.find((s) => s.key === sectionKey)!;
  return section.subsections.map((sub) => {
    const statuses = sub.items.map((i) => byKey.get(i.key) ?? null);
    const notAvailable = statuses.length > 0 && statuses.every((s) => s === "na");
    const checked = statuses.filter((s) => s === "ok" || s === "fail").length;
    const failed = statuses.filter((s) => s === "fail").length;
    // An item set to N/A on its own is settled too, so it counts as done.
    const settled = statuses.filter((s) => s === "ok" || s === "fail" || s === "na").length;
    const state = notAvailable ? "na" : settled === sub.items.length ? "done" : checked > 0 || settled > 0 ? "doing" : "todo";
    return { key: sub.key, label: sub.label, total: sub.items.length, checked, failed, notAvailable, state };
  });
}

export interface SectionScore { key: string; label: string; score: ScoreSummary }

/** Overall running score plus the same score for each section. */
export function liveScore(rows: Row[]): { overall: ScoreSummary; sections: SectionScore[] } {
  const all = Object.fromEntries(rows.map((r) => [r.item_key, r.status]));
  const sections = CHECKLIST_TEMPLATE.map((sec) => {
    const keys = new Set(sec.subsections.flatMap((s) => s.items.map((i) => i.key)));
    const sub = Object.fromEntries(rows.filter((r) => keys.has(r.item_key)).map((r) => [r.item_key, r.status]));
    const score = computeScore(sub);
    // computeScore's total is the whole checklist; for a section it is this section's item count.
    const na = Object.values(sub).filter((v) => v === "na").length;
    return { key: sec.key, label: sec.label, score: { ...score, totalItems: keys.size - na } };
  });
  return { overall: computeScore(all), sections };
}
