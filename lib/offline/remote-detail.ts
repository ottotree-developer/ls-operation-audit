import { v4 as uuid } from "uuid";
import { createClient } from "@/lib/supabase/client";
import { deleteAuditPhotoObjects } from "./sync-engine";
import type { AuditFindingRow, AuditItemRow, AuditRow, OutletRow, ProfileRow } from "@/types/audit";

export interface RemoteAuditDetail {
  audit: AuditRow;
  outlet: OutletRow | null;
  inspectorName: string;
  items: AuditItemRow[];
  findings: AuditFindingRow[];
}

/** Used when an audit isn't in this device's local cache (e.g. viewing history from another device). */
export async function fetchRemoteAuditDetail(auditId: string): Promise<RemoteAuditDetail | null> {
  const supabase = createClient();

  const { data: audit } = await supabase.from("audits").select("*").eq("id", auditId).single<AuditRow>();
  if (!audit) return null;

  const [{ data: outlet }, { data: inspector }, { data: items }, { data: findings }] = await Promise.all([
    supabase.from("outlets").select("*").eq("id", audit.outlet_id).single<OutletRow>(),
    supabase.from("profiles").select("*").eq("id", audit.inspector_id).single<ProfileRow>(),
    supabase.from("audit_items").select("*").eq("audit_id", auditId).returns<AuditItemRow[]>(),
    supabase
      .from("audit_findings")
      .select("*")
      .eq("audit_id", auditId)
      .order("sort_order")
      .returns<AuditFindingRow[]>(),
  ]);

  return {
    audit,
    outlet: outlet ?? null,
    inspectorName: inspector?.full_name ?? "",
    items: items ?? [],
    findings: findings ?? [],
  };
}

/** Resolves signed URLs for remote findings' photos, using the logged-in user's own session (RLS allows it). */
export async function resolveRemoteFindingPhotoUrls(
  findings: AuditFindingRow[]
): Promise<Record<string, string | null>> {
  const supabase = createClient();
  const entries = await Promise.all(
    findings.map(async (f) => {
      if (!f.photo_path) return [f.id, null] as const;
      const { data } = await supabase.storage.from("photos").createSignedUrl(f.photo_path, 300);
      return [f.id, data?.signedUrl ?? null] as const;
    })
  );
  return Object.fromEntries(entries);
}

/**
 * Direct write for a finding that isn't on this device (e.g. rectifying an
 * issue from a different device than the one the audit was taken on). Since
 * there's no local copy to route through the offline queue, this only works
 * while online — which is guaranteed here, since the finding had to be
 * fetched from Supabase in the first place to be shown at all.
 */
export async function updateRemoteFindingRectified(
  findingId: string,
  rectified: boolean,
  rectifiedDate: string | null
): Promise<{ error: string | null }> {
  const supabase = createClient();
  const { error } = await supabase
    .from("audit_findings")
    .update({ rectified, rectified_date: rectified ? rectifiedDate : null })
    .eq("id", findingId);
  return { error: error?.message ?? null };
}

/** Deletes a finding (and its photo) that isn't on this device. Online-only, like the other remote writes. */
export async function deleteRemoteFinding(finding: AuditFindingRow): Promise<{ error: string | null }> {
  const supabase = createClient();
  const { error } = await supabase.from("audit_findings").delete().eq("id", finding.id);
  if (error) return { error: error.message };
  if (finding.photo_path) await supabase.storage.from("photos").remove([finding.photo_path]);
  return { error: null };
}

/**
 * Permanently deletes a submitted audit that isn't on this device (e.g. a
 * manager deleting from the dashboard, not the device that took the audit).
 * Direct writes, since there's no local copy to route through the offline
 * queue — fine here since the audit had to already be fetched from Supabase
 * to be shown at all, so we're online. Logs the reason first (see
 * `deleteSubmittedAudit` in repository.ts for the offline/local equivalent).
 */
export async function deleteRemoteSubmittedAudit(
  audit: AuditRow,
  reason: string
): Promise<{ error: string | null }> {
  if (audit.status !== "submitted") {
    return { error: "Only submitted audits can be deleted this way." };
  }
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    return { error: "A reason is required to delete a submitted audit." };
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { error: logError } = await supabase.from("audit_deletions").insert({
    id: uuid(),
    audit_id: audit.id,
    outlet_id: audit.outlet_id,
    inspection_date: audit.inspection_date,
    overall_result: audit.overall_result,
    pass_rate: audit.pass_rate,
    deleted_by: user?.id ?? audit.inspector_id,
    reason: trimmedReason,
  });
  if (logError) return { error: logError.message };

  await deleteAuditPhotoObjects(audit.id);

  const { error: deleteError } = await supabase.from("audits").delete().eq("id", audit.id);
  if (deleteError) return { error: deleteError.message };

  return { error: null };
}

/** Looks up an auditor's display name (profiles are readable by every signed-in user). */
export async function fetchAuditorName(profileId: string): Promise<string> {
  try {
    const supabase = createClient();
    const { data } = await supabase.from("profiles").select("full_name").eq("id", profileId).single();
    return data?.full_name ?? "";
  } catch {
    return "";
  }
}
