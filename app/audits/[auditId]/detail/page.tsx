"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { deleteSubmittedAudit } from "@/lib/offline/repository";
import {
  deleteRemoteSubmittedAudit,
  fetchAuditorName,
  fetchRemoteAuditDetail,
  type RemoteAuditDetail,
} from "@/lib/offline/remote-detail";
import { generateAndDownloadLocalAuditPdf } from "@/lib/pdf/generateLocalAuditPdf";
import { AuditReportView } from "@/components/audit/AuditReportView";
import { canManageAudit, useMe } from "@/components/providers/RoleProvider";

export default function AuditDetailPage() {
  const { auditId } = useParams<{ auditId: string }>();
  const router = useRouter();

  const [checkedLocal, setCheckedLocal] = useState(false);
  const [remote, setRemote] = useState<RemoteAuditDetail | null | "error">(null);
  const me = useMe();
  const [localAuditorName, setLocalAuditorName] = useState("");

  const localAudit = useLiveQuery(() => db?.audits.get(auditId), [auditId]);
  const localItems = useLiveQuery(
    () => db?.auditItems.where("audit_id").equals(auditId).toArray(),
    [auditId],
    []
  );
  const localFindings = useLiveQuery(
    () => db?.auditFindings.where("audit_id").equals(auditId).sortBy("sort_order"),
    [auditId],
    []
  );
  const localInspectorId = localAudit?.inspector_id;
  useEffect(() => {
    if (localInspectorId) fetchAuditorName(localInspectorId).then(setLocalAuditorName);
  }, [localInspectorId]);
  const outletId = localAudit?.outlet_id;
  const localOutlet = useLiveQuery(
    () => (outletId ? db?.outlets.get(outletId) : undefined),
    [outletId]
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
          if (!cancelled) setRemote(data ?? "error");
        } catch {
          if (!cancelled) setRemote("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [auditId]);

  if (!checkedLocal) return null;

  if (localAudit) {
    return (
      <AuditReportView
        audit={localAudit}
        outlet={localOutlet}
        auditorName={localAuditorName}
        canManage={canManageAudit(me, localAudit)}
        items={localItems ?? []}
        findings={localFindings ?? []}
        onDownloadPdf={async () => {
          await generateAndDownloadLocalAuditPdf(auditId);
        }}
        onDeleteConfirm={
          localAudit.status === "submitted" && canManageAudit(me, localAudit)
            ? async (reason) => {
                await deleteSubmittedAudit(auditId, reason);
                router.replace("/history");
              }
            : undefined
        }
      />
    );
  }

  if (remote === null) {
    return <p className="px-4 py-6 text-sm text-neutral-500">Loading audit from server…</p>;
  }

  if (remote === "error") {
    return (
      <p className="px-4 py-6 text-sm text-fail">
        Couldn&apos;t find this audit locally or on the server. It may not have synced yet from
        the device it was created on.
      </p>
    );
  }

  return (
    <AuditReportView
      audit={remote.audit}
      outlet={remote.outlet}
      auditorName={remote.inspectorName}
      canManage={canManageAudit(me, remote.audit)}
      items={remote.items}
      findings={remote.findings}
      pdfHref={`/api/audits/${auditId}/pdf`}
      onDeleteConfirm={
        remote.audit.status === "submitted" && canManageAudit(me, remote.audit)
          ? async (reason) => {
              const result = await deleteRemoteSubmittedAudit(remote.audit, reason);
              if (!result.error) router.replace("/history");
              return result;
            }
          : undefined
      }
    />
  );
}
