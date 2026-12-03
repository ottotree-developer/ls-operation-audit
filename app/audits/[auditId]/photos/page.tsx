"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { addFinding, moveFinding, savePhotoBlob } from "@/lib/offline/repository";
import { resizeImageFile } from "@/lib/offline/image";
import { WizardShell } from "@/components/checklist/WizardShell";
import { FindingCard } from "@/components/findings/FindingCard";

export default function PhotosPage() {
  const { auditId } = useParams<{ auditId: string }>();
  const findings = useLiveQuery(
    () => db?.auditFindings.where("audit_id").equals(auditId).sortBy("sort_order"),
    [auditId],
    []
  );

  const multiInputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [failed, setFailed] = useState(0);

  async function handleMultiple(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/") || f.type === "");
    e.target.value = "";
    if (files.length === 0) return;
    setFailed(0);
    setProgress({ done: 0, total: files.length });
    let failures = 0;
    for (let i = 0; i < files.length; i++) {
      try {
        const compressed = await resizeImageFile(files[i]);
        const blobId = await savePhotoBlob(compressed);
        await addFinding(auditId, { findingTitle: "", photoBlobId: blobId });
      } catch {
        failures++;
      }
      setProgress({ done: i + 1, total: files.length });
    }
    setFailed(failures);
    setProgress(null);
    window.scrollTo({ top: 0 });
  }

  return (
    <WizardShell
      auditId={auditId}
      backHref={`/audits/${auditId}/section-b`}
      nextHref={`/audits/${auditId}/signoff`}
      nextLabel="Next: Sign-off"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-hover text-[15px] font-semibold text-foreground">C</span>
            <div><p className="lbl">Section C</p><h2 className="text-[18px] font-semibold leading-tight tracking-[-0.01em]">Photo Evidence Log</h2></div>
          </div>
          <button
            type="button"
            onClick={() => addFinding(auditId, { findingTitle: "" })}
            className="btn ghost py-2 px-3 text-[13px] text-brand whitespace-nowrap shrink-0"
          >
            + Add Finding
          </button>
        </div>

        <input
          ref={multiInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleMultiple}
          className="hidden"
        />
        <button
          type="button"
          disabled={progress !== null}
          onClick={() => multiInputRef.current?.click()}
          className="w-full rounded-lg border-[1.5px] border-dashed border-brand/60 bg-brand-bg/50 text-brand font-semibold text-sm py-4 disabled:opacity-60"
        >
          {progress
            ? `Adding photos… ${progress.done} / ${progress.total}`
            : "Upload Multiple Photos (one finding per photo)"}
        </button>
        {failed > 0 && (
          <p className="text-sm text-fail">
            {failed} photo{failed === 1 ? "" : "s"} couldn&apos;t be added. Please try those again.
          </p>
        )}

        {(!findings || findings.length === 0) && (
          <p className="text-sm text-neutral-500">
            No findings logged. Only add an entry here if something needs follow-up —
            everything else is already captured by the OK/Not Complied checklist.
          </p>
        )}

        {(findings ?? []).map((finding, index) => (
          <FindingCard key={finding.id} finding={finding} number={index + 1} total={findings?.length} onMove={(d) => moveFinding(finding.id, d)} />
        ))}
        {(findings?.length ?? 0) > 1 && (
          <p className="text-xs text-neutral-500">Use the ↑ ↓ buttons to arrange the findings in the order they should appear in the report.</p>
        )}
      </div>
    </WizardShell>
  );
}
