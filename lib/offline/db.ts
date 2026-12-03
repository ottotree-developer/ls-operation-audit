import Dexie, { type Table } from "dexie";
import type {
  LocalAudit,
  LocalAuditDeletion,
  LocalAuditFinding,
  LocalAuditItem,
  OutletRow,
  SyncQueueEntry,
} from "@/types/audit";

export interface LocalBlob {
  id: string;
  blob: Blob;
}

const V1_STORES = {
  outlets: "id, code",
  audits: "id, outlet_id, status, syncStatus, inspection_date",
  auditItems: "id, audit_id, [audit_id+item_key], syncStatus",
  auditFindings: "id, audit_id, sort_order, syncStatus",
  photoBlobs: "id",
  syncQueue: "id, auditId, entityType, nextRetryAt",
};

export class OfflineDB extends Dexie {
  outlets!: Table<OutletRow, string>;
  audits!: Table<LocalAudit, string>;
  auditItems!: Table<LocalAuditItem, string>;
  auditFindings!: Table<LocalAuditFinding, string>;
  photoBlobs!: Table<LocalBlob, string>;
  syncQueue!: Table<SyncQueueEntry, string>;
  auditDeletions!: Table<LocalAuditDeletion, string>;

  constructor() {
    super("outlet-inspection");
    // Real users already have a v1 database in their browser — each later
    // version must re-list every existing store (Dexie treats an omitted
    // store as deleted) and only adds what's new.
    this.version(1).stores(V1_STORES);
    this.version(2).stores({
      ...V1_STORES,
      auditDeletions: "id, audit_id, syncStatus",
    });
  }
}

// A Dexie instance can only be constructed in the browser (it needs
// IndexedDB). Route Handlers / Server Components must never import this.
export const db = typeof window !== "undefined" ? new OfflineDB() : (null as unknown as OfflineDB);
