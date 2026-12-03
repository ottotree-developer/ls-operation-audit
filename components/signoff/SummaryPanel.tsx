"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { computeScore, gradeTone } from "@/lib/checklist/scoring";
import { auditTypeOf } from "@/lib/audit-types";

export function SummaryPanel({ auditId }: { auditId: string }) {
  const items = useLiveQuery(
    () => db?.auditItems.where("audit_id").equals(auditId).toArray(),
    [auditId],
    []
  );

  const audit = useLiveQuery(() => db?.audits.get(auditId), [auditId]);
  const findings = useLiveQuery(() => db?.auditFindings.where("audit_id").equals(auditId).toArray(), [auditId], []);
  const statusByKey = Object.fromEntries((items ?? []).map((i) => [i.item_key, i.status]));
  const score = computeScore(statusByKey);
  const tone = gradeTone(score.overallResult);
  const toneClasses = {
    ok: "bg-ok-bg text-ok",
    warn: "bg-warn-bg text-warn",
    fail: "bg-fail-bg text-fail",
    muted: "bg-neutral-100 text-neutral-500",
  }[tone];

  if (audit && auditTypeOf(audit) === "adhoc") {
    const n = (findings ?? []).length;
    return (
      <div className="card overflow-hidden">
        <div className="stage-h"><h3>Ad-Hoc Check Summary</h3></div>
        <div className="grid grid-cols-2 divide-x divide-border bg-surface">
          <Stat label="Findings logged" value={n} tone={n > 0 ? "fail" : undefined} />
          <Stat label="With photo" value={(findings ?? []).filter((f) => f.localPhotoBlobId || f.photo_path).length} />
        </div>
        <p className="text-center py-2 text-sm text-neutral-500 bg-sunk">Photo evidence only — no checklist score.</p>
      </div>
    );
  }

  return (
    <div className="card overflow-hidden">
      <div className="stage-h"><h3>Inspection Summary</h3></div>
      <div className="grid grid-cols-4 divide-x divide-border bg-surface">
        <Stat label="Checked" value={`${score.itemsChecked}/${score.totalItems}`} />
        <Stat label="OK" value={score.itemsOk} tone="ok" />
        <Stat label="Not Complied" value={score.itemsFailed} tone="fail" />
        <Stat label="Pass Rate" value={score.passRate != null ? `${score.passRate}%` : "—"} />
      </div>
      <div className={`text-center py-2 font-bold text-sm ${toneClasses}`}>
        {score.overallResult ? `Overall Result: ${score.overallResult}` : "No items checked yet"}
      </div>
      {score.totalItems - score.itemsChecked > 0 && (
        <p className="bg-warn-bg px-4 py-2 text-center text-xs text-warn">
          {score.totalItems - score.itemsChecked} item{score.totalItems - score.itemsChecked === 1 ? " is" : "s are"} not checked yet and left out of the pass rate. Go back to complete them if needed.
        </p>
      )}
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string | number;
  tone?: "ok" | "fail";
}) {
  return (
    <div className="px-2 py-3 text-center">
      <p
        className={`display text-[22px] font-bold num ${tone === "ok" ? "text-ok" : tone === "fail" ? "text-fail" : ""}`}
      >
        {value}
      </p>
      <p className="lbl !text-[10px]">{label}</p>
    </div>
  );
}
