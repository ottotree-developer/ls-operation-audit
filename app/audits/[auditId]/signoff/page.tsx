"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { WizardShell } from "@/components/checklist/WizardShell";
import { SummaryPanel } from "@/components/signoff/SummaryPanel";
import { useLiveQuery } from "dexie-react-hooks";
import { setRectificationDue, submitAudit } from "@/lib/offline/repository";
import { db } from "@/lib/offline/db";
import { runSync } from "@/lib/offline/sync-engine";
import { generateAndDownloadLocalAuditPdf } from "@/lib/pdf/generateLocalAuditPdf";

export default function SignoffPage() {
  const { auditId } = useParams<{ auditId: string }>();
  const router = useRouter();

  const [generalRemarks, setGeneralRemarks] = useState("");
  const [inspectedByName, setInspectedByName] = useState("");
  const [verifiedByName, setVerifiedByName] = useState("");
  const [step, setStep] = useState<"idle" | "submitting" | "generating-pdf">("idle");
  const [error, setError] = useState("");
  const [hasDue, setHasDue] = useState<"" | "yes" | "no">("");
  const [dueDate, setDueDate] = useState("");
  const findingCount = useLiveQuery(() => db?.auditFindings.where("audit_id").equals(auditId).count(), [auditId], 0) ?? 0;
  const todayIso = new Date().toISOString().slice(0, 10);

  async function handleSubmit() {
    if (!inspectedByName.trim()) {
      setError("Inspected By name is required.");
      return;
    }
    const audit = await db.audits.get(auditId);
    if (audit?.audit_type === "adhoc" && (await db.auditFindings.where("audit_id").equals(auditId).count()) === 0) {
      setError("Add at least one photo finding in Section C before submitting an ad-hoc check.");
      return;
    }
    if (findingCount > 0 && hasDue === "") {
      setError("Please say whether the outlet has a due date to complete the rectification.");
      return;
    }
    if (hasDue === "yes" && !dueDate) {
      setError("Please pick the rectification due date.");
      return;
    }
    setError("");
    setStep("submitting");
    if (findingCount > 0) await setRectificationDue(auditId, hasDue === "yes" ? dueDate : null);
    await submitAudit(auditId, {
      generalRemarks,
      inspectedByName,
      verifiedByName: verifiedByName || undefined,
    });

    void runSync(true); // upload right away rather than waiting for the next timed sync

    setStep("generating-pdf");
    try {
      await generateAndDownloadLocalAuditPdf(auditId);
    } catch (err) {
      // Non-fatal — the audit is already submitted either way, and the
      // report can still be regenerated from the detail page.
      console.error("PDF generation failed", err);
    }

    router.replace(`/audits/${auditId}/detail`);
  }

  const submitting = step !== "idle";
  const buttonLabel =
    step === "submitting"
      ? "Submitting…"
      : step === "generating-pdf"
        ? "Generating PDF report…"
        : "Submit Audit";

  return (
    <WizardShell auditId={auditId} backHref={`/audits/${auditId}/photos`}>
      <div className="space-y-5">
        <SummaryPanel auditId={auditId} />

        <div>
          <label className="block text-sm font-medium mb-1">
            General Remarks / Follow-up Actions
          </label>
          <textarea
            value={generalRemarks}
            onChange={(e) => setGeneralRemarks(e.target.value)}
            rows={3}
            className="w-full rounded-md border border-border px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium">Inspected By — Name</label>
          <input
            value={inspectedByName}
            onChange={(e) => setInspectedByName(e.target.value)}
            className="w-full rounded-md border border-border px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium">Verified By (PIC) — Name</label>
          <input
            value={verifiedByName}
            onChange={(e) => setVerifiedByName(e.target.value)}
            className="w-full rounded-md border border-border px-3 py-2 text-sm"
          />
        </div>

        {findingCount > 0 && (
          <div className="card p-4 space-y-3">
            <div>
              <p className="text-sm font-semibold">Rectification due date</p>
              <p className="text-xs text-neutral-500 mt-0.5">Is there a date the outlet must complete the {findingCount} finding{findingCount === 1 ? "" : "s"} in Section C by? It will be printed in the audit report PDF.</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[13px] font-semibold">
              {([["yes", "Yes, set a due date"], ["no", "No due date"]] as const).map(([k, l]) => (
                <button key={k} type="button" onClick={() => setHasDue(k)} className={`rounded-lg px-3 py-2.5 border ${hasDue === k ? "border-brand bg-brand-bg text-brand" : "border-border text-neutral-600"}`}>{l}</button>
              ))}
            </div>
            {hasDue === "yes" && (
              <label className="block text-xs font-semibold text-neutral-600">Complete rectification by
                <input type="date" min={todayIso} value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="mt-1 w-full rounded-md border border-border px-3 py-2 text-sm font-normal" />
              </label>
            )}
          </div>
        )}

        {error && <p className="text-sm text-fail">{error}</p>}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting}
          className="btn accent w-full py-3 disabled:opacity-60"
        >
          {buttonLabel}
        </button>
      </div>
    </WizardShell>
  );
}
