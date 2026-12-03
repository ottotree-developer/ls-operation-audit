"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { AuditFindingRow } from "@/types/audit";

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function RectifyFindingCard({
  finding,
  number,
  photoUrl,
  onChange,
  onDelete,
  readOnly = false,
}: {
  finding: AuditFindingRow;
  number: number;
  photoUrl?: string | null;
  onChange: (rectified: boolean, rectifiedDate: string | null) => Promise<void> | void;
  onDelete?: () => Promise<void> | void;
  /** Only the auditor who did the audit, or an admin, may change a finding. */
  readOnly?: boolean;
}) {
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(finding.rectified_date ?? today());

  async function handleToggle(rectified: boolean) {
    setSaving(true);
    try {
      await onChange(rectified, rectified ? date : null);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative card p-4 space-y-3">
      {onDelete && !readOnly && (
        <button
          type="button"
          aria-label="Delete this finding"
          onClick={() => setConfirmOpen(true)}
          className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-full text-fail text-lg leading-none hover:bg-fail-bg"
        >
          ×
        </button>
      )}
      <div className="flex gap-3 pr-6">
        {photoUrl && (
          <button type="button" onClick={() => setOpen(true)} className="shrink-0" aria-label="Open this issue">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={photoUrl}
              alt="Finding photo"
              className="w-20 h-20 object-cover bg-sunk rounded-lg border border-border"
            />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[14.5px]">
            <span className="text-brand font-bold">#{number}</span> {finding.finding_title || "Untitled finding"}
          </p>
          {finding.area_location && (
            <p className="text-xs text-neutral-500 mt-0.5">{finding.area_location}</p>
          )}
          {finding.required_action && (
            <p className="text-xs text-neutral-500 mt-1">{finding.required_action}</p>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="text-[13px] font-semibold text-brand"
      >
        {open ? "Hide issue ▴" : photoUrl ? "Open issue & view photo ▾" : "Open issue ▾"}
      </button>

      {open && (
        <div className="rounded-lg bg-sunk p-3 space-y-3">
          {photoUrl ? (
            <button type="button" onClick={() => setViewing(true)} className="block w-full" aria-label="View photo full screen">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={photoUrl}
                alt={`Photo for ${finding.finding_title || "finding"}`}
                className="w-full max-h-[70vh] object-contain rounded-[8px] bg-black/5"
              />
              <span className="block text-[11px] text-neutral-500 mt-1">Tap the photo for full screen</span>
            </button>
          ) : (
            <p className="text-xs text-neutral-500">No photo was submitted for this issue.</p>
          )}
          <dl className="text-sm space-y-1.5">
            {[
              ["Issue", finding.finding_title],
              ["Area / location", finding.area_location],
              ["Observation", finding.observation],
              ["Required action", finding.required_action],
              ["PIC responsible", finding.pic_responsible],
              ["Target date", finding.target_date],
            ]
              .filter(([, v]) => !!v)
              .map(([k, v]) => (
                <div key={k as string}>
                  <dt className="lbl !text-[10px]">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
          </dl>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <span
          className={`chip ${
            finding.rectified ? "bg-ok-bg text-ok" : "bg-warn-bg text-warn"
          }`}
        >
          {finding.rectified
            ? `Rectified${finding.rectified_date ? ` — ${finding.rectified_date}` : ""}`
            : "Pending"}
        </span>

        {readOnly ? null : finding.rectified ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => handleToggle(false)}
            className="btn ghost py-2 px-3 text-[13px] disabled:opacity-60"
          >
            Mark Pending
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-md border border-border px-2 py-1 text-xs !min-h-[36px]"
            />
            <button
              type="button"
              disabled={saving || !date}
              onClick={() => handleToggle(true)}
              className="btn py-2 px-3 text-[13px] disabled:opacity-60 whitespace-nowrap"
            >
              Mark Rectified
            </button>
          </div>
        )}
      </div>

      {confirmOpen && onDelete && (
        <ConfirmDialog
          title={`Delete finding #${number}?`}
          description="This permanently removes the photo and its details from the audit and the Photo Evidence Log. This can't be undone."
          confirmLabel="Delete"
          onConfirm={async () => {
            await onDelete();
            setConfirmOpen(false);
          }}
          onClose={() => setConfirmOpen(false)}
        />
      )}

      {viewing && photoUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setViewing(false)}
            className="absolute inset-0"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoUrl} alt="Finding photo" className="relative max-w-full max-h-full object-contain" />
        </div>
      )}
    </div>
  );
}
