import { v4 as uuid } from "uuid";
import { db } from "./db";
import { createClient } from "@/lib/supabase/client";
import { CHECKLIST_VERSION, findItemDef, findSubsectionDef } from "@/lib/checklist-template";
import { computeScore } from "@/lib/checklist/scoring";
import type {
  AuditType,
  AuditFindingRow,
  AuditItemRow,
  AuditRow,
  LocalAudit,
  LocalAuditDeletion,
  LocalAuditFinding,
  LocalAuditItem,
  SyncEntityType,
  SyncOp,
} from "@/types/audit";
import type { ItemStatus } from "@/types/checklist";

/** Pull-sync: refresh the local outlet cache so outlet picking works offline. Best-effort. */
export async function pullOutlets() {
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from("outlets")
      .select("*")
      .order("code", { ascending: true });
    if (error || !data) return;
    await db.outlets.bulkPut(data);
    // Drop outlets deleted on the server (and this device's copies of their audits).
    const live = new Set(data.map((o: { id: string }) => o.id));
    const gone = (await db.outlets.toArray()).filter((o) => !live.has(o.id)).map((o) => o.id);
    if (gone.length > 0) {
      const audits = await db.audits.where("outlet_id").anyOf(gone).toArray();
      const ids = audits.map((a) => a.id);
      if (ids.length > 0) {
        const findings = await db.auditFindings.filter((f) => ids.includes(f.audit_id)).toArray();
        const blobs = findings.map((f) => f.localPhotoBlobId).filter((x): x is string => !!x);
        if (blobs.length > 0) await db.photoBlobs.bulkDelete(blobs);
        await db.auditFindings.bulkDelete(findings.map((f) => f.id));
        await db.auditItems.filter((i) => ids.includes(i.audit_id)).delete();
        await db.syncQueue.filter((e) => ids.includes(e.auditId)).delete();
        await db.audits.bulkDelete(ids);
      }
      await db.outlets.bulkDelete(gone);
    }
  } catch {
    // Offline or unreachable — the existing local cache (if any) is used as-is.
  }
}

/**
 * Brings this auditor's saved drafts from the server onto this device, so a
 * draft started on one phone can be continued on another. Drafts already on
 * this device (or deleted here and awaiting sync) are left alone. Best-effort.
 */
export async function pullMyDrafts(userId: string) {
  try {
    const supabase = createClient();
    const { data: drafts, error } = await supabase
      .from("audits")
      .select("*")
      .eq("status", "draft")
      .eq("inspector_id", userId)
      .returns<AuditRow[]>();
    if (error || !drafts) return;
    for (const d of drafts) {
      if (await db.audits.get(d.id)) continue;
      if (await db.syncQueue.get(`audit:${d.id}`)) continue;
      const [{ data: items }, { data: findings }] = await Promise.all([
        supabase.from("audit_items").select("*").eq("audit_id", d.id).returns<AuditItemRow[]>(),
        supabase.from("audit_findings").select("*").eq("audit_id", d.id).returns<AuditFindingRow[]>(),
      ]);
      await db.audits.put({ ...d, syncStatus: "synced" });
      await db.auditItems.bulkPut(
        (items ?? []).map((i) => ({ ...i, id: itemRowId(d.id, i.item_key), syncStatus: "synced" as const }))
      );
      for (const f of findings ?? []) {
        let localPhotoBlobId: string | undefined;
        if (f.photo_path) {
          const { data: blob } = await supabase.storage.from("photos").download(f.photo_path);
          if (blob) localPhotoBlobId = await savePhotoBlob(blob);
        }
        await db.auditFindings.put({ ...f, syncStatus: "synced", localPhotoBlobId });
      }
    }
  } catch {
    // Offline — drafts already on this device still work.
  }
}

export async function listOutlets() {
  return db.outlets.orderBy("code").toArray();
}

function itemRowId(auditId: string, itemKey: string) {
  return `${auditId}:${itemKey}`;
}

async function enqueue(
  entityType: SyncEntityType,
  entityId: string,
  auditId: string,
  op: SyncOp = "upsert"
) {
  const id = `${entityType}:${entityId}`;
  await db.syncQueue.put({
    id,
    entityType,
    entityId,
    auditId,
    op,
    attempts: 0,
    nextRetryAt: Date.now(),
    createdAt: Date.now(),
  });
}

export async function createDraftAudit(params: {
  outletId: string;
  inspectorId: string;
  inspectionDate: string;
  picOnDuty?: string;
  auditType: AuditType;
}): Promise<LocalAudit> {
  const now = new Date().toISOString();
  const audit: LocalAudit = {
    id: uuid(),
    outlet_id: params.outletId,
    inspector_id: params.inspectorId,
    inspection_date: params.inspectionDate,
    pic_on_duty: params.picOnDuty ?? null,
    checklist_version: CHECKLIST_VERSION,
    status: "draft",
    audit_type: params.auditType,
    items_checked: 0,
    items_ok: 0,
    items_failed: 0,
    pass_rate: null,
    overall_result: null,
    general_remarks: null,
    inspected_by_name: null,
    inspected_by_signature_path: null,
    inspected_at: null,
    verified_by_name: null,
    verified_by_signature_path: null,
    verified_at: null,
    client_updated_at: now,
    created_at: now,
    updated_at: now,
    syncStatus: "pending",
  };
  await db.audits.put(audit);
  await enqueue("audit", audit.id, audit.id);
  return audit;
}

export async function getAudit(auditId: string) {
  return db.audits.get(auditId);
}

export async function listAudits() {
  return db.audits.orderBy("inspection_date").reverse().toArray();
}

export async function listAuditsByOutlet(outletId: string) {
  return db.audits.where("outlet_id").equals(outletId).reverse().sortBy("inspection_date");
}

async function touchAudit(auditId: string) {
  const audit = await db.audits.get(auditId);
  if (!audit) return;
  await db.audits.put({
    ...audit,
    client_updated_at: new Date().toISOString(),
    syncStatus: "pending",
  });
  await enqueue("audit", auditId, auditId);
}

export async function setItemStatus(auditId: string, itemKey: string, status: ItemStatus) {
  const found = findItemDef(itemKey);
  if (!found) throw new Error(`Unknown checklist item: ${itemKey}`);
  const id = itemRowId(auditId, itemKey);
  const existing = await db.auditItems.get(id);
  const row: LocalAuditItem = {
    id,
    audit_id: auditId,
    item_key: itemKey,
    section_key: found.section.key,
    subsection_key: found.subsection.key,
    status,
    remarks: existing?.remarks ?? null,
    syncStatus: "pending",
  };
  await db.auditItems.put(row);
  await enqueue("item", id, auditId);
  await recomputeAuditScore(auditId);
  await touchAudit(auditId);
}

export async function setItemRemarks(auditId: string, itemKey: string, remarks: string) {
  const found = findItemDef(itemKey);
  if (!found) throw new Error(`Unknown checklist item: ${itemKey}`);
  const id = itemRowId(auditId, itemKey);
  const existing = await db.auditItems.get(id);
  const row: LocalAuditItem = {
    id,
    audit_id: auditId,
    item_key: itemKey,
    section_key: found.section.key,
    subsection_key: found.subsection.key,
    status: existing?.status ?? null,
    remarks,
    syncStatus: "pending",
  };
  await db.auditItems.put(row);
  await enqueue("item", id, auditId);
  await touchAudit(auditId);
}

/**
 * Marks every item in a subsection as "na" (Not Available — e.g. this
 * outlet has no smoking room) or clears them back to unchecked. Runs as one
 * transaction so the UI never sees a half-toggled subsection, and touches
 * the score/sync-queue once at the end rather than per item.
 */
export async function setSubsectionAvailability(
  auditId: string,
  subsectionKey: string,
  available: boolean
) {
  const found = findSubsectionDef(subsectionKey);
  if (!found) throw new Error(`Unknown checklist subsection: ${subsectionKey}`);
  const { section, subsection } = found;

  await db.transaction("rw", db.auditItems, db.syncQueue, db.audits, async () => {
    for (const item of subsection.items) {
      const id = itemRowId(auditId, item.key);
      const row: LocalAuditItem = {
        id,
        audit_id: auditId,
        item_key: item.key,
        section_key: section.key,
        subsection_key: subsection.key,
        status: available ? null : "na",
        remarks: null,
        syncStatus: "pending",
      };
      await db.auditItems.put(row);
      await enqueue("item", id, auditId);
    }
    await recomputeAuditScore(auditId);
    await touchAudit(auditId);
  });
}

export async function getItemsForAudit(auditId: string) {
  const rows = await db.auditItems.where("audit_id").equals(auditId).toArray();
  const byKey: Record<string, LocalAuditItem> = {};
  for (const row of rows) byKey[row.item_key] = row;
  return byKey;
}

async function recomputeAuditScore(auditId: string) {
  const items = await getItemsForAudit(auditId);
  const statusByKey: Record<string, ItemStatus | null | undefined> = {};
  for (const [key, row] of Object.entries(items)) statusByKey[key] = row.status;
  const score = computeScore(statusByKey);
  const audit = await db.audits.get(auditId);
  if (!audit) return;
  await db.audits.put({
    ...audit,
    items_checked: score.itemsChecked,
    items_ok: score.itemsOk,
    items_failed: score.itemsFailed,
    pass_rate: score.passRate,
    overall_result: score.overallResult,
  });
}

export async function savePhotoBlob(blob: Blob): Promise<string> {
  const id = uuid();
  await db.photoBlobs.put({ id, blob });
  return id;
}

export async function addFinding(
  auditId: string,
  data: {
    findingTitle: string;
    areaLocation?: string;
    requiredAction?: string;
    photoBlobId?: string;
  }
): Promise<LocalAuditFinding> {
  const existing = await db.auditFindings.where("audit_id").equals(auditId).toArray();
  const nextOrder = existing.reduce((max, f) => Math.max(max, f.sort_order + 1), 0);
  const finding: LocalAuditFinding = {
    id: uuid(),
    audit_id: auditId,
    photo_path: null,
    finding_title: data.findingTitle,
    area_location: data.areaLocation ?? null,
    observation: null,
    required_action: data.requiredAction ?? null,
    pic_responsible: null,
    target_date: null,
    rectified: false,
    rectified_date: null,
    sort_order: nextOrder,
    created_at: new Date().toISOString(),
    syncStatus: "pending",
    localPhotoBlobId: data.photoBlobId,
  };
  await db.auditFindings.put(finding);
  await enqueue("finding", finding.id, auditId);
  if (data.photoBlobId) await enqueue("photo", finding.id, auditId);
  await touchAudit(auditId);
  return finding;
}

export async function updateFinding(
  findingId: string,
  patch: Partial<
    Pick<
      LocalAuditFinding,
      | "finding_title"
      | "area_location"
      | "required_action"
      | "rectified"
      | "rectified_date"
      | "localPhotoBlobId"
    >
  >
) {
  const existing = await db.auditFindings.get(findingId);
  if (!existing) return;
  const updated: LocalAuditFinding = { ...existing, ...patch, syncStatus: "pending" };
  await db.auditFindings.put(updated);
  await enqueue("finding", findingId, existing.audit_id);
  if (patch.localPhotoBlobId) await enqueue("photo", findingId, existing.audit_id);
  await touchAudit(existing.audit_id);
}

/** Swaps a finding's photo (retake or crop), discarding the previous local blob. */
export async function replaceFindingPhoto(findingId: string, newBlobId: string) {
  const existing = await db.auditFindings.get(findingId);
  if (!existing) return;
  const oldBlobId = existing.localPhotoBlobId;
  await updateFinding(findingId, { localPhotoBlobId: newBlobId });
  if (oldBlobId && oldBlobId !== newBlobId) await db.photoBlobs.delete(oldBlobId);
}

/**
 * Sets a finding's rectification status. Works regardless of the parent
 * audit's status — this is specifically meant to be usable after an audit is
 * submitted, as a follow-up workflow (the checklist itself stays locked, but
 * findings can still be marked fixed). Marking rectified requires a date;
 * marking pending again clears it.
 */
export async function setFindingRectified(
  findingId: string,
  rectified: boolean,
  rectifiedDate: string | null
) {
  await updateFinding(findingId, {
    rectified,
    rectified_date: rectified ? rectifiedDate : null,
  });
}

/** Sets one rectification due date on every finding of an audit (null clears it). */
export async function setRectificationDue(auditId: string, dueDate: string | null) {
  const rows = await db.auditFindings.where("audit_id").equals(auditId).toArray();
  for (const f of rows) {
    await db.auditFindings.put({ ...f, target_date: dueDate, syncStatus: "pending" });
    await enqueue("finding", f.id, auditId);
  }
  await touchAudit(auditId);
}

/** Moves a finding one place earlier (-1) or later (+1) in the Section C sequence. */
export async function moveFinding(findingId: string, dir: -1 | 1) {
  const f = await db.auditFindings.get(findingId);
  if (!f) return;
  const rows = await db.auditFindings.where("audit_id").equals(f.audit_id).sortBy("sort_order");
  const i = rows.findIndex((r) => r.id === findingId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= rows.length) return;
  const reordered = [...rows];
  [reordered[i], reordered[j]] = [reordered[j], reordered[i]];
  // Renumber 0..n so the order stays unambiguous even if old sort_orders had gaps or ties.
  for (let k = 0; k < reordered.length; k++) {
    if (reordered[k].sort_order === k && reordered[k].id !== f.id && reordered[k].id !== rows[j].id) continue;
    await db.auditFindings.put({ ...reordered[k], sort_order: k, syncStatus: "pending" });
    await enqueue("finding", reordered[k].id, f.audit_id);
  }
  await touchAudit(f.audit_id);
}

export async function removeFinding(findingId: string) {
  const existing = await db.auditFindings.get(findingId);
  if (!existing) return;
  await db.auditFindings.delete(findingId);
  if (existing.localPhotoBlobId) await db.photoBlobs.delete(existing.localPhotoBlobId);
  // Always queue the server delete: finding rows are never flagged "synced" locally,
  // so we can't tell whether it already reached the server. Deleting a missing row is a no-op.
  await db.syncQueue.delete(`photo:${findingId}`);
  await enqueue("finding", findingId, existing.audit_id, "delete");
  await touchAudit(existing.audit_id);
}

export async function getFindingsForAudit(auditId: string) {
  return db.auditFindings.where("audit_id").equals(auditId).sortBy("sort_order");
}

export async function submitAudit(
  auditId: string,
  signoff: {
    generalRemarks?: string;
    inspectedByName: string;
    verifiedByName?: string;
  }
) {
  const audit = await db.audits.get(auditId);
  if (!audit) throw new Error("Audit not found");
  const now = new Date().toISOString();
  const updated: LocalAudit = {
    ...audit,
    status: "submitted",
    general_remarks: signoff.generalRemarks ?? null,
    inspected_by_name: signoff.inspectedByName,
    inspected_at: now,
    verified_by_name: signoff.verifiedByName ?? null,
    verified_at: signoff.verifiedByName ? now : null,
    client_updated_at: now,
    syncStatus: "pending",
  };
  await db.audits.put(updated);
  await enqueue("audit", auditId, auditId);
  return updated;
}

/**
 * Deletes a draft audit and everything under it (items, findings, local
 * photo blobs) from this device, and clears any queued-but-not-yet-synced
 * changes for it. A single delete op is then queued so — if this draft had
 * already synced to Supabase before being deleted — the sync engine removes
 * it (and any uploaded photos) server-side too. This is for drafts only —
 * an abandoned/erroneous in-progress audit — since it needs no justification.
 * A submitted audit goes through `deleteSubmittedAudit` instead, which
 * requires a reason. (A draft never has signatures — those are only
 * captured at submit time, which flips status away from "draft" — so
 * there's nothing signature-related to clean up here.)
 */
export async function deleteDraftAudit(auditId: string) {
  const audit = await db.audits.get(auditId);
  if (!audit) return;
  if (audit.status !== "draft") {
    throw new Error("Only draft audits can be deleted this way — use deleteSubmittedAudit instead");
  }

  const findings = await db.auditFindings.where("audit_id").equals(auditId).toArray();
  const photoBlobIds = findings.map((f) => f.localPhotoBlobId).filter((id): id is string => !!id);
  if (photoBlobIds.length > 0) await db.photoBlobs.bulkDelete(photoBlobIds);

  await db.auditItems.where("audit_id").equals(auditId).delete();
  await db.auditFindings.where("audit_id").equals(auditId).delete();
  await db.audits.delete(auditId);
  await db.syncQueue.where("auditId").equals(auditId).delete();

  await enqueue("audit", auditId, auditId, "delete");
}

/**
 * Permanently deletes a *submitted* audit — a completed, official record —
 * which is deliberately harder to do than clearing a draft: a reason is
 * required and gets logged independently (see migration 0004), surviving
 * the audit row itself, so there's a durable answer to "why was this
 * deleted" even though the audit's own data is gone.
 */
export async function deleteSubmittedAudit(auditId: string, reason: string) {
  const audit = await db.audits.get(auditId);
  if (!audit) return;
  if (audit.status !== "submitted") {
    throw new Error("Only submitted audits can be deleted this way — use deleteDraftAudit instead");
  }
  const trimmedReason = reason.trim();
  if (!trimmedReason) {
    throw new Error("A reason is required to delete a submitted audit");
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const deletionLog: LocalAuditDeletion = {
    id: uuid(),
    audit_id: auditId,
    outlet_id: audit.outlet_id,
    inspection_date: audit.inspection_date,
    overall_result: audit.overall_result,
    pass_rate: audit.pass_rate,
    deleted_by: user?.id ?? audit.inspector_id,
    reason: trimmedReason,
    deleted_at: new Date().toISOString(),
    syncStatus: "pending",
  };
  await db.auditDeletions.put(deletionLog);
  await enqueue("audit_deletion", deletionLog.id, auditId);

  const findings = await db.auditFindings.where("audit_id").equals(auditId).toArray();
  const photoBlobIds = findings.map((f) => f.localPhotoBlobId).filter((id): id is string => !!id);
  if (photoBlobIds.length > 0) await db.photoBlobs.bulkDelete(photoBlobIds);

  await db.auditItems.where("audit_id").equals(auditId).delete();
  await db.auditFindings.where("audit_id").equals(auditId).delete();
  await db.audits.delete(auditId);
  // Clear stale queue entries for this audit's own rows, but keep the
  // deletion-log entry just queued above.
  await db.syncQueue
    .where("auditId")
    .equals(auditId)
    .and((e) => e.entityType !== "audit_deletion")
    .delete();

  await enqueue("audit", auditId, auditId, "delete");
}

export async function pendingSyncCount() {
  return db.syncQueue.count();
}

export async function erroredSyncCount() {
  return db.syncQueue.filter((e) => e.attempts >= 10).count();
}

/**
 * Wipes every locally-stored table on this device — audits, items, findings,
 * photo/signature blobs, the sync queue, the cached outlet list, and the
 * local deletion log. Does not touch Supabase; this is purely for this
 * device's own copy (e.g. after an admin has cleared the server-side data
 * separately, so nothing here tries to re-sync stale local records, or just
 * to reset a test device to a clean slate).
 */
export async function clearAllLocalData() {
  await db.transaction(
    "rw",
    [db.outlets, db.audits, db.auditItems, db.auditFindings, db.photoBlobs, db.syncQueue, db.auditDeletions],
    async () => {
      await Promise.all([
        db.outlets.clear(),
        db.audits.clear(),
        db.auditItems.clear(),
        db.auditFindings.clear(),
        db.photoBlobs.clear(),
        db.syncQueue.clear(),
        db.auditDeletions.clear(),
      ]);
    }
  );
}
