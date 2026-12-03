import type { ItemStatus, SectionKey } from "./checklist";

export type AuditStatus = "draft" | "submitted";
/** Monthly = full monthly audit; adhoc = ad-hoc outlet check. */
export type AuditType = "monthly" | "adhoc";
export type UserRole = "admin" | "auditor";
/** Letter grade derived from pass_rate — see lib/checklist/scoring.ts. */
export type OverallResult = "A+" | "A" | "B" | "C" | "D" | "E";
export type SyncStatus = "pending" | "syncing" | "synced" | "error";

export interface OutletRow {
  id: string;
  code: string;
  name: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ProfileRow {
  id: string;
  full_name: string;
  role?: UserRole;
  created_at: string;
}

export interface AuditRow {
  id: string;
  outlet_id: string;
  inspector_id: string;
  inspection_date: string;
  pic_on_duty: string | null;
  checklist_version: string;
  status: AuditStatus;
  /** Missing on audits made before audit types existed — treat as monthly. */
  audit_type?: AuditType;
  items_checked: number;
  items_ok: number;
  items_failed: number;
  pass_rate: number | null;
  overall_result: OverallResult | null;
  general_remarks: string | null;
  inspected_by_name: string | null;
  /** Unused — signature capture was removed; column stays null. */
  inspected_by_signature_path: string | null;
  inspected_at: string | null;
  verified_by_name: string | null;
  /** Unused — signature capture was removed; column stays null. */
  verified_by_signature_path: string | null;
  verified_at: string | null;
  client_updated_at: string;
  created_at: string;
  updated_at: string;
}

export interface AuditItemRow {
  id: string;
  audit_id: string;
  item_key: string;
  section_key: SectionKey;
  subsection_key: string;
  status: ItemStatus | null;
  remarks: string | null;
}

export interface AuditFindingRow {
  id: string;
  audit_id: string;
  photo_path: string | null;
  finding_title: string;
  area_location: string | null;
  observation: string | null;
  required_action: string | null;
  pic_responsible: string | null;
  target_date: string | null;
  rectified: boolean;
  /** Date the finding was actually fixed — set when marked rectified post-submission. */
  rectified_date: string | null;
  sort_order: number;
  created_at: string;
}

/** A record of *why* a submitted audit was deleted — outlives the audit row itself. */
export interface AuditDeletionRow {
  id: string;
  audit_id: string;
  outlet_id: string | null;
  inspection_date: string | null;
  overall_result: OverallResult | null;
  pass_rate: number | null;
  deleted_by: string | null;
  reason: string;
  deleted_at: string;
}

/** Local (Dexie/IndexedDB) mirrors — same shape plus offline bookkeeping fields. */
export interface LocalAudit extends AuditRow {
  syncStatus: SyncStatus;
  syncError?: string;
}

export interface LocalAuditItem extends AuditItemRow {
  syncStatus: SyncStatus;
}

export interface LocalAuditFinding extends AuditFindingRow {
  syncStatus: SyncStatus;
  localPhotoBlobId?: string;
}

export interface LocalAuditDeletion extends AuditDeletionRow {
  syncStatus: SyncStatus;
}

export type SyncEntityType = "audit" | "item" | "finding" | "photo" | "audit_deletion";

export type SyncOp = "upsert" | "delete";

export interface SyncQueueEntry {
  /** `${entityType}:${entityId}` — used as the Dexie primary key so re-queuing dedupes. */
  id: string;
  entityType: SyncEntityType;
  entityId: string;
  auditId: string;
  op: SyncOp;
  attempts: number;
  nextRetryAt: number;
  lastError?: string;
  createdAt: number;
}
