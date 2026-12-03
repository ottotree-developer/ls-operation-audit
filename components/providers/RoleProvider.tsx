"use client";

import { createContext, useContext } from "react";
import type { AuditRow, UserRole } from "@/types/audit";

export type Me = { id: string; name: string; role: UserRole };

const MeContext = createContext<Me | null>(null);

export function RoleProvider({ me, children }: { me: Me | null; children: React.ReactNode }) {
  return <MeContext.Provider value={me}>{children}</MeContext.Provider>;
}

export function useMe() {
  return useContext(MeContext);
}

/** Admins can manage every audit; auditors only their own. */
export function canManageAudit(me: Me | null, audit: Pick<AuditRow, "inspector_id"> | null | undefined) {
  if (!me || !audit) return false;
  return me.role === "admin" || audit.inspector_id === me.id;
}
