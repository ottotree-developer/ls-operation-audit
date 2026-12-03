"use client";

import { useParams } from "next/navigation";
import { WizardShell } from "@/components/checklist/WizardShell";
import { ChecklistSection } from "@/components/checklist/ChecklistSection";
import { CHECKLIST_TEMPLATE } from "@/lib/checklist-template";

export default function SectionBPage() {
  const { auditId } = useParams<{ auditId: string }>();
  const section = CHECKLIST_TEMPLATE.find((s) => s.key === "B")!;

  return (
    <WizardShell
      auditId={auditId}
      backHref={`/audits/${auditId}/section-a`}
      nextHref={`/audits/${auditId}/photos`}
      nextLabel="Next: C (Photo Evidence)"
    >
      <ChecklistSection auditId={auditId} section={section} />
    </WizardShell>
  );
}
