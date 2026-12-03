import type { AuditType } from "@/types/audit";

export const AUDIT_TYPES: AuditType[] = ["monthly", "adhoc"];

export const AUDIT_TYPE_LABEL: Record<AuditType, string> = {
  monthly: "Monthly Audit",
  adhoc: "Ad-Hoc Outlet Check",
};

export const AUDIT_TYPE_SHORT: Record<AuditType, string> = {
  monthly: "Monthly",
  adhoc: "Ad-Hoc",
};

export const AUDIT_TYPE_CHIP: Record<AuditType, string> = {
  monthly: "bg-brand-bg text-brand",
  adhoc: "bg-warn-bg text-warn",
};

/** Audits made before audit types existed are monthly audits. */
export function auditTypeOf(a: { audit_type?: AuditType | null }): AuditType {
  return a.audit_type === "adhoc" ? "adhoc" : "monthly";
}
