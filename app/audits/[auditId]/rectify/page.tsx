"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { removeFinding, setFindingRectified } from "@/lib/offline/repository";
import {
  deleteRemoteFinding,
  fetchRemoteAuditDetail,
  resolveRemoteFindingPhotoUrls,
  updateRemoteFindingRectified,
  type RemoteAuditDetail,
} from "@/lib/offline/remote-detail";
import { generateAndDownloadLocalAuditPdf } from "@/lib/pdf/generateLocalAuditPdf";
import { RectifyFindingCard } from "@/components/findings/RectifyFindingCard";
import { canManageAudit, useMe } from "@/components/providers/RoleProvider";
import type { AuditFindingRow } from "@/types/audit";

export default function RectifyFindingsPage() {
  const { auditId } = useParams<{ auditId: string }>();

  const [checkedLocal, setCheckedLocal] = useState(false);
  const [remote, setRemote] = useState<RemoteAuditDetail | null | "error">(null);
  const [remotePhotoUrls, setRemotePhotoUrls] = useState<Record<string, string | null>>({});
  const [localPhotoUrls, setLocalPhotoUrls] = useState<Record<string, string>>({});
  const [downloading, setDownloading] = useState(false);
  const me = useMe();

  const localAudit = useLiveQuery(() => db?.audits.get(auditId), [auditId]);
  const localFindings = useLiveQuery(
    () => db?.auditFindings.where("audit_id").equals(auditId).sortBy("sort_order"),
    [auditId],
    []
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const existing = await db.audits.get(auditId);
      if (cancelled) return;
      setCheckedLocal(true);
      if (!existing) {
        try {
          const data = await fetchRemoteAuditDetail(auditId);
          if (cancelled) return;
          setRemote(data ?? "error");
          if (data) setRemotePhotoUrls(await resolveRemoteFindingPhotoUrls(data.findings));
        } catch {
          if (!cancelled) setRemote("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [auditId]);

  // Resolve local photo blobs to object URLs for display.
  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    (async () => {
      const entries = await Promise.all(
        (localFindings ?? []).map(async (f) => {
          if (!f.localPhotoBlobId) return null;
          const row = await db.photoBlobs.get(f.localPhotoBlobId);
          if (!row) return null;
          const url = URL.createObjectURL(row.blob);
          created.push(url);
          return [f.id, url] as const;
        })
      );
      if (cancelled) return;
      setLocalPhotoUrls(Object.fromEntries(entries.filter((e): e is [string, string] => !!e)));
    })();
    return () => {
      cancelled = true;
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [localFindings]);

  async function handleDownload(fn: () => Promise<void>) {
    setDownloading(true);
    try {
      await fn();
    } finally {
      setDownloading(false);
    }
  }

  if (!checkedLocal) return null;

  // Local audit on this device.
  if (localAudit) {
    if (localAudit.status !== "submitted") {
      return (
        <p className="px-4 py-6 text-sm text-neutral-500">
          This audit hasn&apos;t been submitted yet — rectification tracking starts after sign-off.
        </p>
      );
    }
    const canEdit = canManageAudit(me, localAudit);
    return (
      <div className="flex-1 px-4 py-6 space-y-4">
        <Header auditId={auditId} />
        {!canEdit && <ViewOnlyNote />}
        {(localFindings ?? []).length === 0 && (
          <p className="text-sm text-neutral-500">No findings were logged on this audit.</p>
        )}
        {(localFindings ?? []).map((finding, index) => (
          <RectifyFindingCard
            key={finding.id}
            finding={finding}
            number={index + 1}
            photoUrl={localPhotoUrls[finding.id]}
            readOnly={!canEdit}
            onChange={(rectified, date) => setFindingRectified(finding.id, rectified, date)}
            onDelete={() => removeFinding(finding.id)}
          />
        ))}
        <button
          type="button"
          disabled={downloading}
          onClick={() => handleDownload(() => generateAndDownloadLocalAuditPdf(auditId).then(() => {}))}
          className="w-full rounded-md bg-foreground text-white font-semibold py-3 disabled:opacity-60"
        >
          {downloading ? "Generating PDF…" : "Download Updated PDF Report"}
        </button>
      </div>
    );
  }

  // Not on this device — fall back to Supabase.
  if (remote === null) {
    return <p className="px-4 py-6 text-sm text-neutral-500">Loading audit from server…</p>;
  }
  if (remote === "error") {
    return (
      <p className="px-4 py-6 text-sm text-fail">
        Couldn&apos;t find this audit locally or on the server.
      </p>
    );
  }
  if (remote.audit.status !== "submitted") {
    return (
      <p className="px-4 py-6 text-sm text-neutral-500">
        This audit hasn&apos;t been submitted yet — rectification tracking starts after sign-off.
      </p>
    );
  }

  async function handleRemoteChange(finding: AuditFindingRow, rectified: boolean, date: string | null) {
    const { error } = await updateRemoteFindingRectified(finding.id, rectified, date);
    if (error) {
      alert(`Couldn't save: ${error}`);
      return;
    }
    setRemote((prev) =>
      prev && prev !== "error"
        ? {
            ...prev,
            findings: prev.findings.map((f) =>
              f.id === finding.id ? { ...f, rectified, rectified_date: rectified ? date : null } : f
            ),
          }
        : prev
    );
  }

  async function handleRemoteDelete(finding: AuditFindingRow) {
    const { error } = await deleteRemoteFinding(finding);
    if (error) throw new Error(`Couldn't delete: ${error}`);
    setRemote((prev) =>
      prev && prev !== "error" ? { ...prev, findings: prev.findings.filter((f) => f.id !== finding.id) } : prev
    );
  }

  const canEdit = canManageAudit(me, remote.audit);
  return (
    <div className="flex-1 px-4 py-6 space-y-4">
      <Header auditId={auditId} />
      {!canEdit && <ViewOnlyNote />}
      {remote.findings.length === 0 && (
        <p className="text-sm text-neutral-500">No findings were logged on this audit.</p>
      )}
      {remote.findings.map((finding, index) => (
        <RectifyFindingCard
          key={finding.id}
          finding={finding}
          number={index + 1}
          photoUrl={remotePhotoUrls[finding.id]}
          readOnly={!canEdit}
          onChange={(rectified, date) => handleRemoteChange(finding, rectified, date)}
          onDelete={() => handleRemoteDelete(finding)}
        />
      ))}
      <a
        href={`/api/audits/${auditId}/pdf`}
        className="btn w-full py-3"
      >
        Download Updated PDF Report
      </a>
    </div>
  );
}

function ViewOnlyNote() {
  return (
    <p className="rounded-lg bg-sunk text-sm text-neutral-600 px-4 py-3">
      View only — rectification can be updated by the auditor who did this audit, or by an admin.
    </p>
  );
}

function Header({ auditId }: { auditId: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="lbl">Section C · Photo Evidence Log</p>
        <h1 className="text-xl font-bold mt-1">Rectification</h1>
        <p className="text-sm text-neutral-500 mt-1">Update status as issues get fixed.</p>
      </div>
      <Link href={`/audits/${auditId}/detail`} className="btn ghost py-2 px-3 text-[13px] text-brand shrink-0">
        Back to audit →
      </Link>
    </div>
  );
}
