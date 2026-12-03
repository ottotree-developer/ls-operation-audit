"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CHECKLIST_TEMPLATE } from "@/lib/checklist-template";
import { gradeTone } from "@/lib/checklist/scoring";
import { DeleteAuditDialog } from "./DeleteAuditDialog";
import { db } from "@/lib/offline/db";
import { createClient } from "@/lib/supabase/client";
import { AUDIT_TYPE_CHIP, AUDIT_TYPE_LABEL, auditTypeOf } from "@/lib/audit-types";
import type { AuditFindingRow, AuditItemRow, AuditRow, OutletRow } from "@/types/audit";

/** Resolves each finding's photo to something an <img> can show: the local copy first, else a signed URL. */
type FindingWithBlob = AuditFindingRow & { localPhotoBlobId?: string };

function useFindingPhotos(findings: FindingWithBlob[]) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = findings.map((f) => `${f.id}:${f.localPhotoBlobId ?? ""}:${f.photo_path ?? ""}`).join("|");
  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    (async () => {
      const out: Record<string, string> = {};
      const supabase = createClient();
      for (const f of findings) {
        try {
          const blobId = f.localPhotoBlobId;
          const row = blobId ? await db.photoBlobs.get(blobId) : undefined;
          if (row) {
            const u = URL.createObjectURL(row.blob);
            created.push(u);
            out[f.id] = u;
          } else if (f.photo_path) {
            const { data } = await supabase.storage.from("photos").createSignedUrl(f.photo_path, 600);
            if (data?.signedUrl) out[f.id] = data.signedUrl;
          }
        } catch {
          // no photo for this one
        }
      }
      if (!cancelled) setUrls(out);
    })();
    return () => {
      cancelled = true;
      created.forEach((u) => URL.revokeObjectURL(u));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return urls;
}

function ReportPhoto({ url, alt }: { url: string; alt: string }) {
  const [big, setBig] = useState(false);
  return (
    <button type="button" onClick={() => setBig((v) => !v)} className="block mt-2 text-left" aria-label={big ? "Shrink photo" : "Enlarge photo"}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={alt}
        className={big ? "w-full max-h-[70vh] object-contain rounded-[8px] bg-black/5" : "h-24 w-24 object-cover rounded-[8px] border border-border"}
      />
    </button>
  );
}

export function AuditReportView({
  audit,
  outlet,
  items,
  findings,
  pdfHref,
  onDownloadPdf,
  pdfUnavailableReason,
  onDeleteConfirm,
  auditorName,
  canManage = true,
}: {
  audit: AuditRow;
  outlet: OutletRow | null | undefined;
  items: AuditItemRow[];
  findings: AuditFindingRow[];
  /** Server route — used when this audit isn't on this device (viewed from elsewhere). */
  pdfHref?: string;
  /** Generates the report from local data on this device. Takes priority over `pdfHref`. */
  onDownloadPdf?: () => Promise<void>;
  pdfUnavailableReason?: string;
  /** Present → shows "Delete Audit". Caller handles the actual delete + navigating away on success. */
  onDeleteConfirm?: (reason: string) => Promise<{ error: string | null } | void>;
  /** Who carried out the audit. */
  auditorName?: string;
  /** Admin, or the auditor who did this audit. Others get a read-only view. */
  canManage?: boolean;
}) {
  const [generating, setGenerating] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  async function handleDownloadClick() {
    if (!onDownloadPdf || generating) return;
    setGenerating(true);
    try {
      await onDownloadPdf();
    } finally {
      setGenerating(false);
    }
  }

  const adhoc = auditTypeOf(audit) === "adhoc";
  const photoUrls = useFindingPhotos(findings);
  const rectifiedCount = findings.filter((f) => f.rectified).length;
  const statusByKey = Object.fromEntries(items.map((i) => [i.item_key, i]));
  const resultTone = gradeTone(audit.overall_result);
  const resultToneClasses = {
    ok: "bg-ok-bg text-ok",
    warn: "bg-warn-bg text-warn",
    fail: "bg-fail-bg text-fail",
    muted: "bg-sunk text-neutral-500",
  }[resultTone];

  return (
    <div className="flex-1 px-4 py-6 space-y-6">
      <div>
        <p className="lbl">Audit report · {audit.inspection_date}</p>
        <h1 className="text-xl font-bold mt-1">{outlet?.name || outlet?.code}</h1>
        <p className="mt-1">
          <span className={`chip ${AUDIT_TYPE_CHIP[auditTypeOf(audit)]}`}>{AUDIT_TYPE_LABEL[auditTypeOf(audit)]}</span>
        </p>
        <p className="text-sm text-neutral-500 mt-2">
          Auditor: <b className="text-foreground font-semibold">{auditorName || audit.inspected_by_name || "—"}</b>
        </p>
        <p className="text-sm text-neutral-500">PIC on duty: {audit.pic_on_duty || "—"}</p>
      </div>

      {adhoc ? (
        <div className="card overflow-hidden">
          <div className="grid grid-cols-3 divide-x divide-border bg-surface">
            <Stat label="Findings" value={findings.length} />
            <Stat label="Rectified" value={rectifiedCount} tone="ok" />
            <Stat label="Pending" value={findings.length - rectifiedCount} tone={findings.length - rectifiedCount > 0 ? "fail" : undefined} />
          </div>
          <p className="text-center py-2 text-sm text-neutral-500 bg-sunk">Ad-hoc check — photo evidence only, no checklist score.</p>
        </div>
      ) : (
      <div className="card overflow-hidden">
        <div className="grid grid-cols-4 divide-x divide-border bg-surface">
          <Stat label="Checked" value={audit.items_checked} />
          <Stat label="OK" value={audit.items_ok} tone="ok" />
          <Stat label="Not Complied" value={audit.items_failed} tone="fail" />
          <Stat label="Pass Rate" value={audit.pass_rate != null ? `${audit.pass_rate}%` : "—"} />
        </div>
        <div className={`text-center py-2 font-bold text-sm ${resultToneClasses}`}>
          Overall Result: {audit.overall_result ?? "—"}
        </div>
      </div>
      )}

      {findings.length > 0 && (
        <Link href={`/audits/${audit.id}/rectify`} className="btn accent w-full py-3">
          {canManage ? "Update rectification" : "View rectification"} · {rectifiedCount} of {findings.length} rectified
        </Link>
      )}

      {audit.general_remarks && (
        <div>
          <h2 className="lbl mb-1">General Remarks</h2>
          <p className="text-sm">{audit.general_remarks}</p>
        </div>
      )}

      {(adhoc ? [] : CHECKLIST_TEMPLATE).map((section) => (
        <div key={section.key}>
          <div className="mb-2.5 flex items-center gap-3">
            <span className="display grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-brand text-[15px] font-bold text-white">{section.key}</span>
            <div><p className="lbl">Section {section.key}</p><h2 className="display text-[17px] font-bold leading-tight lowercase first-letter:uppercase">{section.label}</h2></div>
          </div>
          {section.subsections.map((sub) => {
            const failedItems = sub.items.filter((i) => statusByKey[i.key]?.status === "fail");
            if (failedItems.length === 0) return null;
            return (
              <div key={sub.key} className="card mb-2 px-4 py-3">
                <p className="lbl mb-1">{sub.label}</p>
                {failedItems.map((item) => (
                  <div key={item.key} className="text-sm flex items-start gap-2 py-1">
                    <span className="chip bg-fail-bg text-fail mt-0.5 shrink-0">Not complied</span>
                    <span>
                      {item.label}
                      {statusByKey[item.key]?.remarks && (
                        <span className="text-neutral-500"> — {statusByKey[item.key]?.remarks}</span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ))}
      {!adhoc && items.length > 0 && items.every((i) => i.status !== "fail") && (
        <p className="text-sm text-ok font-medium">Nothing marked Not Complied — full pass.</p>
      )}

      {findings.length > 0 && (
        <div>
          <div className="mb-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="display grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-brand text-[15px] font-bold text-white">C</span>
              <div><p className="lbl">Section C</p><h2 className="display text-[17px] font-bold leading-tight">Photo Evidence Log</h2></div>
            </div>
            <Link
              href={`/audits/${audit.id}/rectify`}
              className="btn ghost py-2 px-3 text-[13px] text-brand shrink-0"
            >
              {canManage ? "Update rectification →" : "View rectification →"}
            </Link>
          </div>
          <ul className="card divide-y divide-border overflow-hidden">
            {findings.map((f, index) => (
              <li key={f.id} className="px-4 py-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">
                    <span className="text-brand font-bold">#{index + 1}</span> {f.finding_title || "Untitled finding"}
                  </span>
                  <span
                    className={`chip ${f.rectified ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"}`}
                  >
                    {f.rectified ? `Rectified${f.rectified_date ? ` — ${f.rectified_date}` : ""}` : "Pending"}
                  </span>
                </div>
                {photoUrls[f.id] && <ReportPhoto url={photoUrls[f.id]} alt={`Photo for ${f.finding_title || "finding"}`} />}
                {f.area_location && (
                  <p className="text-neutral-500 text-xs mt-0.5">{f.area_location}</p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        {onDownloadPdf ? (
          <button
            type="button"
            onClick={handleDownloadClick}
            disabled={generating}
            className="btn w-full py-3 disabled:opacity-60"
          >
            {generating ? "Generating PDF…" : "Download PDF Report"}
          </button>
        ) : pdfHref ? (
          <a
            href={pdfHref}
            className="btn w-full py-3"
          >
            Download PDF Report
          </a>
        ) : (
          <p className="text-sm text-neutral-500 text-center py-3">
            {pdfUnavailableReason ?? "PDF report unavailable."}
          </p>
        )}

        {canManage && onDeleteConfirm && (
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="btn ghost w-full text-fail"
          >
            Delete Audit
          </button>
        )}
      </div>

      {deleteOpen && canManage && onDeleteConfirm && (
        <DeleteAuditDialog
          outletLabel={outlet?.name || outlet?.code || "this outlet"}
          onDownloadPdf={onDownloadPdf}
          pdfHref={!onDownloadPdf ? pdfHref : undefined}
          onConfirmDelete={onDeleteConfirm}
          onClose={() => setDeleteOpen(false)}
        />
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: "ok" | "fail" }) {
  return (
    <div className="px-2 py-3 text-center">
      <p className={`display text-[22px] font-bold num ${tone === "ok" ? "text-ok" : tone === "fail" ? "text-fail" : ""}`}>
        {value}
      </p>
      <p className="lbl !text-[10px]">{label}</p>
    </div>
  );
}
