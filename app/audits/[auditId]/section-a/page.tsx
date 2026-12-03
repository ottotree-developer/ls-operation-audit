"use client";

import { useParams } from "next/navigation";
import { WizardShell } from "@/components/checklist/WizardShell";
import { ChecklistSection } from "@/components/checklist/ChecklistSection";
import { CHECKLIST_TEMPLATE } from "@/lib/checklist-template";

export default function SectionAPage() {
  const { auditId } = useParams<{ auditId: string }>();
  const section = CHECKLIST_TEMPLATE.find((s) => s.key === "A")!;

  return (
    <WizardShell auditId={auditId} nextHref={`/audits/${auditId}/section-b`} nextLabel="Next: Section B">
      <ChecklistSection auditId={auditId} section={section} />
    </WizardShell>
  );
}
