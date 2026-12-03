"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";

const STEPS = [
  { key: "section-a", label: "A · Front" },
  { key: "section-b", label: "B · Back" },
  { key: "photos", label: "C (Photo Evidence)" },
  { key: "signoff", label: "Sign-off" },
] as const;

export function WizardProgress({ auditId }: { auditId: string }) {
  const pathname = usePathname();
  const audit = useLiveQuery(() => db?.audits.get(auditId), [auditId]);
  const steps = audit?.audit_type === "adhoc" ? STEPS.filter((s) => s.key === "photos" || s.key === "signoff") : STEPS;
  const at = steps.findIndex((s) => pathname === `/audits/${auditId}/${s.key}`);

  return (
    <nav className="steps px-4 pt-3" aria-label="Audit steps">
      {steps.map((step, i) => {
        const href = `/audits/${auditId}/${step.key}`;
        return (
          <Link key={step.key} href={href} className={i === at ? "on" : i < at ? "done" : ""} aria-current={i === at ? "step" : undefined}>
            {step.key === "photos" ? "C · Photos" : step.label}
          </Link>
        );
      })}
    </nav>
  );
}
