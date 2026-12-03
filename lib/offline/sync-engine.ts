import { v5 as uuidv5 } from "uuid";
import { createClient } from "@/lib/supabase/client";
import { db } from "./db";
import { pullOutlets } from "./repository";
import type { SyncQueueEntry } from "@/types/audit";

// Local item ids are "<auditId>:<itemKey>", but audit_items.id is a uuid column — derive a stable uuid from it.
const ITEM_ID_NAMESPACE = "6f1d3c52-8a0e-4b57-9c1a-2d7e5b4f9a10";

const MAX_BACKOFF_MS = 5 * 60 * 1000;
const BASE_BACKOFF_MS = 5 * 1000;
const MAX_ATTEMPTS_BEFORE_ALERT = 10;
const REACHABILITY_TIMEOUT_MS = 5000;

const ENTITY_PRIORITY: Record<SyncQueueEntry["entityType"], number> = {
  audit_deletion: 0,
  audit: 0,
  item: 1,
  photo: 2,
  finding: 3,
};

let syncing = false;
const listeners = new Set<() => void>();

export function onSyncActivity(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function notify() {
  listeners.forEach((cb) => cb());
}

async function isReachable(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;
  try {
    const supabase = createClient();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REACHABILITY_TIMEOUT_MS);
    const { error } = await supabase.from("outlets").select("id").limit(1).abortSignal(controller.signal);
    clearTimeout(timeout);
    return !error;
  } catch {
    return false;
  }
}

function backoffFor(attempts: number) {
  return Math.min(BASE_BACKOFF_MS * 2 ** attempts, MAX_BACKOFF_MS);
}

async function markFailure(entry: SyncQueueEntry, error: unknown) {
  const attempts = entry.attempts + 1;
  await db.syncQueue.put({
    ...entry,
    attempts,
    nextRetryAt: Date.now() + backoffFor(attempts),
    lastError: error instanceof Error ? error.message : String(error),
  });
}

async function markSuccess(entry: SyncQueueEntry) {
  await db.syncQueue.delete(entry.id);
}

export async function deleteAuditPhotoObjects(auditId: string) {
  const supabase = createClient();
  const { data: files } = await supabase.storage.from("photos").list(auditId);
  if (!files || files.length === 0) return;
  await supabase.storage.from("photos").remove(files.map((f) => `${auditId}/${f.name}`));
}

async function syncAuditEntry(entry: SyncQueueEntry) {
  const supabase = createClient();

  if (entry.op === "delete") {
    // Cascades to audit_items/audit_findings via FK on delete cascade — but
    // Storage objects aren't covered by that, so clean those up explicitly
    // (harmless no-op if this draft never actually made it to the server —
    // and a draft never has signatures, since those are only captured at
    // submit time, which is also when status stops being "draft").
    await deleteAuditPhotoObjects(entry.entityId);
    const { error } = await supabase.from("audits").delete().eq("id", entry.entityId);
    if (error) throw error;
    return markSuccess(entry);
  }

  const audit = await db.audits.get(entry.entityId);
  if (!audit) return markSuccess(entry);

  const row = {
    id: audit.id,
    outlet_id: audit.outlet_id,
    inspector_id: audit.inspector_id,
    inspection_date: audit.inspection_date,
    pic_on_duty: audit.pic_on_duty,
    checklist_version: audit.checklist_version,
    status: audit.status,
    audit_type: audit.audit_type ?? "monthly",
    items_checked: audit.items_checked,
    items_ok: audit.items_ok,
    items_failed: audit.items_failed,
    pass_rate: audit.pass_rate,
    overall_result: audit.overall_result,
    general_remarks: audit.general_remarks,
    inspected_by_name: audit.inspected_by_name,
    inspected_by_signature_path: audit.inspected_by_signature_path,
    inspected_at: audit.inspected_at,
    verified_by_name: audit.verified_by_name,
    verified_by_signature_path: audit.verified_by_signature_path,
    verified_at: audit.verified_at,
    client_updated_at: audit.client_updated_at,
  };

  const { error } = await supabase.from("audits").upsert(row, { onConflict: "id" });
  if (error) throw error;
  await markSuccess(entry);
}

async function syncItemEntry(entry: SyncQueueEntry) {
  const supabase = createClient();
  const item = await db.auditItems.get(entry.entityId);
  if (!item) return markSuccess(entry);

  const { error } = await supabase.from("audit_items").upsert(
    {
      id: uuidv5(item.id, ITEM_ID_NAMESPACE),
      audit_id: item.audit_id,
      item_key: item.item_key,
      section_key: item.section_key,
      subsection_key: item.subsection_key,
      status: item.status,
      remarks: item.remarks,
    },
    { onConflict: "audit_id,item_key" }
  );
  if (error) throw error;
  await markSuccess(entry);
}

async function syncPhotoEntry(entry: SyncQueueEntry) {
  const supabase = createClient();
  const finding = await db.auditFindings.get(entry.entityId);
  if (!finding || !finding.localPhotoBlobId) return markSuccess(entry);

  const blobRow = await db.photoBlobs.get(finding.localPhotoBlobId);
  if (!blobRow) return markSuccess(entry);

  const path = `${finding.audit_id}/${finding.id}.jpg`;
  const { error } = await supabase.storage.from("photos").upload(path, blobRow.blob, {
    upsert: true,
    contentType: "image/jpeg",
  });
  if (error) throw error;

  await db.auditFindings.put({ ...finding, photo_path: path });
  await db.syncQueue.put({
    id: `finding:${finding.id}`,
    entityType: "finding",
    entityId: finding.id,
    auditId: finding.audit_id,
    op: "upsert",
    attempts: 0,
    nextRetryAt: Date.now(),
    createdAt: Date.now(),
  });
  await markSuccess(entry);
}

async function syncFindingEntry(entry: SyncQueueEntry) {
  const supabase = createClient();

  if (entry.op === "delete") {
    const { error } = await supabase.from("audit_findings").delete().eq("id", entry.entityId);
    if (error) throw error;
    await supabase.storage.from("photos").remove([`${entry.auditId}/${entry.entityId}.jpg`]);
    return markSuccess(entry);
  }

  const finding = await db.auditFindings.get(entry.entityId);
  if (!finding) return markSuccess(entry);
  if (finding.localPhotoBlobId && !finding.photo_path) {
    // Photo hasn't finished uploading yet — wait for that entry to run first.
    return;
  }

  const { error } = await supabase.from("audit_findings").upsert(
    {
      id: finding.id,
      audit_id: finding.audit_id,
      photo_path: finding.photo_path,
      finding_title: finding.finding_title,
      area_location: finding.area_location,
      observation: finding.observation,
      required_action: finding.required_action,
      pic_responsible: finding.pic_responsible,
      target_date: finding.target_date,
      rectified: finding.rectified,
      rectified_date: finding.rectified_date,
      sort_order: finding.sort_order,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
  await markSuccess(entry);
}

async function syncAuditDeletionEntry(entry: SyncQueueEntry) {
  const supabase = createClient();
  const log = await db.auditDeletions.get(entry.entityId);
  if (!log) return markSuccess(entry);

  const { error } = await supabase.from("audit_deletions").upsert(
    {
      id: log.id,
      audit_id: log.audit_id,
      outlet_id: log.outlet_id,
      inspection_date: log.inspection_date,
      overall_result: log.overall_result,
      pass_rate: log.pass_rate,
      deleted_by: log.deleted_by,
      reason: log.reason,
      deleted_at: log.deleted_at,
    },
    { onConflict: "id" }
  );
  if (error) throw error;
  await markSuccess(entry);
}

async function processEntry(entry: SyncQueueEntry) {
  switch (entry.entityType) {
    case "audit":
      return syncAuditEntry(entry);
    case "audit_deletion":
      return syncAuditDeletionEntry(entry);
    case "item":
      return syncItemEntry(entry);
    case "photo":
      return syncPhotoEntry(entry);
    case "finding":
      return syncFindingEntry(entry);
  }
}

async function refreshAuditSyncStatus(auditId: string) {
  const remaining = await db.syncQueue.where("auditId").equals(auditId).toArray();
  const audit = await db.audits.get(auditId);
  if (!audit) return;
  if (remaining.length === 0) {
    await db.audits.put({ ...audit, syncStatus: "synced" });
  } else if (remaining.some((e) => e.attempts >= MAX_ATTEMPTS_BEFORE_ALERT)) {
    await db.audits.put({ ...audit, syncStatus: "error" });
  } else {
    await db.audits.put({ ...audit, syncStatus: "pending" });
  }
}

/**
 * @param force Skip each entry's backoff schedule and retry it immediately
 * regardless of `nextRetryAt`. Used when the user explicitly asks to retry
 * now (tapping the sync badge) — otherwise a batch of entries that failed
 * repeatedly before some underlying issue got fixed could sit waiting on a
 * backoff timer (up to 5 min each) that's now pointless to still honor.
 */
export async function runSync(force = false) {
  if (syncing || !db) return;
  syncing = true;
  notify();
  try {
    const online = await isReachable();
    if (!online) return;

    await pullOutlets();

    const now = Date.now();
    const due = force
      ? await db.syncQueue.toArray()
      : await db.syncQueue.where("nextRetryAt").belowOrEqual(now).toArray();
    if (due.length === 0) return;

    const byAudit = new Map<string, SyncQueueEntry[]>();
    for (const entry of due) {
      const list = byAudit.get(entry.auditId) ?? [];
      list.push(entry);
      byAudit.set(entry.auditId, list);
    }

    for (const [auditId, entries] of byAudit) {
      entries.sort((a, b) => ENTITY_PRIORITY[a.entityType] - ENTITY_PRIORITY[b.entityType]);
      for (const entry of entries) {
        try {
          await processEntry(entry);
        } catch (err) {
          await markFailure(entry, err);
        }
      }
      await refreshAuditSyncStatus(auditId);
      notify();
    }
  } finally {
    syncing = false;
    notify();
  }
}

let started = false;

export function startSyncEngine() {
  if (started || typeof window === "undefined") return;
  started = true;

  runSync();
  window.addEventListener("online", () => runSync());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") runSync();
  });
  setInterval(() => runSync(), 60_000);
}

export function isSyncing() {
  return syncing;
}
