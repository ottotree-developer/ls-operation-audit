"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/offline/db";
import { removeFinding, replaceFindingPhoto, updateFinding } from "@/lib/offline/repository";
import { PhotoCapture } from "./PhotoCapture";
import type { LocalAuditFinding } from "@/types/audit";

export function FindingCard({ finding, number, total, onMove }: { finding: LocalAuditFinding; number: number; total?: number; onMove?: (dir: -1 | 1) => void }) {
  const [fields, setFields] = useState({
    finding_title: finding.finding_title,
    area_location: finding.area_location ?? "",
    required_action: finding.required_action ?? "",
  });
  const [previewUrl, setPreviewUrl] = useState<string | undefined>();

  useEffect(() => {
    let revoke: string | undefined;
    (async () => {
      if (finding.localPhotoBlobId) {
        const row = await db.photoBlobs.get(finding.localPhotoBlobId);
        if (row) {
          const url = URL.createObjectURL(row.blob);
          revoke = url;
          setPreviewUrl(url);
        }
      }
    })();
    return () => {
      if (revoke) URL.revokeObjectURL(revoke);
    };
  }, [finding.localPhotoBlobId]);

  function field(name: keyof typeof fields) {
    return {
      value: fields[name],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        setFields((f) => ({ ...f, [name]: e.target.value })),
      onBlur: () => updateFinding(finding.id, { [name]: fields[name] || null }),
    };
  }

  return (
    <div className="card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <span className="display text-[15px] font-bold text-brand">Finding #{number}</span>
        <span className="flex items-center gap-1 ml-auto mr-3">
          {onMove && (
            <>
              <button type="button" onClick={() => onMove(-1)} disabled={number <= 1} aria-label={`Move finding ${number} earlier`} className="grid h-8 w-8 place-items-center rounded-lg bg-sunk text-neutral-600 disabled:opacity-30">↑</button>
              <button type="button" onClick={() => onMove(1)} disabled={total != null && number >= total} aria-label={`Move finding ${number} later`} className="grid h-8 w-8 place-items-center rounded-lg bg-sunk text-neutral-600 disabled:opacity-30">↓</button>
            </>
          )}
        </span>
        <button
          type="button"
          onClick={() => removeFinding(finding.id)}
          className="text-xs text-fail font-medium"
        >
          Remove
        </button>
      </div>

      <PhotoCapture
        previewUrl={previewUrl}
        onCaptured={(blobId, url) => {
          setPreviewUrl(url);
          replaceFindingPhoto(finding.id, blobId);
        }}
      />

      <input
        {...field("finding_title")}
        placeholder="Finding title (e.g. Chiller door not sealing)"
        className="w-full rounded-md border border-border px-3 py-2 text-sm font-medium"
      />
      <input
        {...field("area_location")}
        placeholder="Area / Location"
        className="w-full rounded-md border border-border px-3 py-2 text-sm"
      />
      <textarea
        {...field("required_action")}
        placeholder="Required Action"
        rows={2}
        className="w-full rounded-md border border-border px-3 py-2 text-sm"
      />
    </div>
  );
}
