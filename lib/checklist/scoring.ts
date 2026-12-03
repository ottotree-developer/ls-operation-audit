import { TOTAL_ITEM_COUNT } from "@/lib/checklist-template";
import type { ItemStatus } from "@/types/checklist";
import type { OverallResult } from "@/types/audit";

export interface ScoreSummary {
  itemsChecked: number;
  itemsOk: number;
  itemsFailed: number;
  passRate: number | null;
  overallResult: OverallResult | null;
  totalItems: number;
}

/**
 * Letter grade bands, by pass rate:
 *   A+ 91–100 · A 81–90 · B 71–80 · C 61–70 · D 51–60 · E below 51
 * (50 falls into E — the lower bound of D is 51, so anything under that has
 * nowhere else to go.)
 */
export function gradeForPassRate(passRate: number): OverallResult {
  if (passRate >= 91) return "A+";
  if (passRate >= 81) return "A";
  if (passRate >= 71) return "B";
  if (passRate >= 61) return "C";
  if (passRate >= 51) return "D";
  return "E";
}

export type GradeTone = "ok" | "warn" | "fail" | "muted";

/** A+/A read as good, B/C as caution, D/E as a real problem — used for badge colors. */
export function gradeTone(grade: OverallResult | null | undefined): GradeTone {
  if (!grade) return "muted";
  if (grade === "A+" || grade === "A") return "ok";
  if (grade === "B" || grade === "C") return "warn";
  return "fail";
}

/**
 * Pure function: derive the sign-off summary from a map of item statuses.
 * An item marked "na" (its subsection was flagged Not Available for this
 * outlet) is excluded entirely — it doesn't count as checked, OK, or failed,
 * and it doesn't count toward the total either, so the pass rate and
 * "items checked" total only reflect what actually applies to this outlet.
 */
export function computeScore(statusByItemKey: Record<string, ItemStatus | null | undefined>): ScoreSummary {
  let itemsOk = 0;
  let itemsFailed = 0;
  let itemsChecked = 0;
  let itemsNotApplicable = 0;

  for (const status of Object.values(statusByItemKey)) {
    if (status === "ok") {
      itemsOk++;
      itemsChecked++;
    } else if (status === "fail") {
      itemsFailed++;
      itemsChecked++;
    } else if (status === "na") {
      itemsNotApplicable++;
    }
  }

  const scorable = itemsOk + itemsFailed;
  const passRate = scorable > 0 ? Math.round((itemsOk / scorable) * 10000) / 100 : null;
  const overallResult: OverallResult | null = passRate === null ? null : gradeForPassRate(passRate);

  return {
    itemsChecked,
    itemsOk,
    itemsFailed,
    passRate,
    overallResult,
    totalItems: TOTAL_ITEM_COUNT - itemsNotApplicable,
  };
}
