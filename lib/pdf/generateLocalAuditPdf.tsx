import { pdf } from "@react-pdf/renderer";
import { db } from "@/lib/offline/db";
import { fetchAuditorName } from "@/lib/offline/remote-detail";
import { AuditReportDocument, type AuditReportData } from "./AuditReportDocument";

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error ?? new Error("Failed to read photo blob"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Builds the PDF report's data entirely from IndexedDB — no network call —
 * so the report is available immediately after submit, even fully offline.
 * Photos are embedded as base64 data URIs (no signed URL needed, since
 * nothing here has necessarily been uploaded to Supabase yet). This only
 * covers audits present on THIS device; a submitted audit being viewed from
 * a different device falls back to the server route instead (see
 * `app/api/audits/[id]/pdf/route.tsx`), which reads from Supabase.
 */
export async function buildLocalAuditReportData(auditId: string): Promise<AuditReportData | null> {
  const audit = await db.audits.get(auditId);
  if (!audit) return null;

  const [outlet, items, findings] = await Promise.all([
    db.outlets.get(audit.outlet_id),
    db.auditItems.where("audit_id").equals(auditId).toArray(),
    db.auditFindings.where("audit_id").equals(auditId).sortBy("sort_order"),
  ]);

  const findingsWithPhotos = await Promise.all(
    findings.map(async (finding) => {
      let photoUrl: string | null = null;
      if (finding.localPhotoBlobId) {
        const blobRow = await db.photoBlobs.get(finding.localPhotoBlobId);
        if (blobRow) photoUrl = await blobToDataUrl(blobRow.blob);
      }
      return { ...finding, photoUrl };
    })
  );

  return {
    audit,
    outlet: outlet ?? null,
    // The auditor's profile name when online; the name typed at sign-off otherwise.
    inspectorName: (await fetchAuditorName(audit.inspector_id)) || (audit.inspected_by_name ?? ""),
    items,
    findings: findingsWithPhotos,
  };
}

export async function generateLocalAuditPdfBlob(auditId: string): Promise<Blob | null> {
  const data = await buildLocalAuditReportData(auditId);
  if (!data) return null;
  return pdf(<AuditReportDocument data={data} />).toBlob();
}

/** Generates the report from local data and immediately triggers a browser download. */
/** "SBA Audit Report_20102026.pdf" — outlet code, then the inspection date as DDMMYYYY. */
export function auditReportFileName(outletCode: string, inspectionDate: string) {
  const [y, m, d] = inspectionDate.slice(0, 10).split("-");
  return `${outletCode} Audit Report_${d}${m}${y}.pdf`;
}

export async function generateAndDownloadLocalAuditPdf(auditId: string): Promise<boolean> {
  const data = await buildLocalAuditReportData(auditId);
  if (!data) return false;
  const blob = await pdf(<AuditReportDocument data={data} />).toBlob();
  const outletLabel = data.outlet?.code ?? data.outlet?.name ?? auditId;
  downloadPdfBlob(blob, auditReportFileName(outletLabel, data.audit.inspection_date));
  return true;
}

export function downloadPdfBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking immediately can race with the browser's (async, especially on
  // mobile Safari) download handling and silently drop the file — give it
  // a beat first.
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
