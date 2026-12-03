"use client";

import { useState } from "react";

function friendlyError(message: string): string {
  if (/schema cache|does not exist|relation .* does not exist/i.test(message)) {
    return "The database isn't fully set up yet (a pending migration hasn't been run). Nothing was deleted — ask whoever manages the Supabase project to check for pending migrations.";
  }
  return message;
}

export function DeleteAuditDialog({
  outletLabel,
  onDownloadPdf,
  pdfHref,
  onConfirmDelete,
  onClose,
}: {
  outletLabel: string;
  /** Generates the report from local data on this device. Takes priority over `pdfHref`. */
  onDownloadPdf?: () => Promise<void>;
  /** Server route — used when this audit isn't on this device. */
  pdfHref?: string;
  onConfirmDelete: (reason: string) => Promise<{ error: string | null } | void>;
  onClose: () => void;
}) {
  const [step, setStep] = useState<"reason" | "confirm">("reason");
  const [reason, setReason] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  async function handleDownload() {
    if (!onDownloadPdf) return;
    setDownloading(true);
    try {
      await onDownloadPdf();
      setDownloaded(true);
    } catch {
      setError("Couldn't generate the PDF. You can still delete without it, or try again.");
    } finally {
      setDownloading(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError("");
    try {
      const result = await onConfirmDelete(reason.trim());
      if (result && "error" in result && result.error) {
        setError(friendlyError(result.error));
        setDeleting(false);
      }
      // On success the caller navigates away — no need to touch state further.
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to delete this audit.";
      setError(friendlyError(message));
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-black/50"
      />
      <div className="relative w-full max-w-sm rounded-t-xl sm:rounded-xl bg-surface p-5 shadow-xl space-y-4">
        {step === "reason" ? (
          <>
            <div>
              <h2 className="font-bold text-base">Delete this audit?</h2>
              <p className="text-sm text-neutral-500 mt-1">
                {outletLabel} — this permanently removes the submitted audit record. Please give a
                reason before continuing; it&apos;s kept on file even after the audit is gone.
              </p>
            </div>
            <textarea
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason for deleting this audit (required)"
              rows={3}
              className="w-full rounded-md border border-border px-3 py-2 text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-md border border-border py-2.5 text-sm font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reason.trim()}
                onClick={() => setStep("confirm")}
                className="flex-1 rounded-md bg-foreground text-white py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                Continue
              </button>
            </div>
          </>
        ) : (
          <>
            <div>
              <h2 className="font-bold text-base text-fail">Permanently delete audit</h2>
              <p className="text-sm text-neutral-500 mt-1">
                This can&apos;t be undone. Make sure you have a copy of the report if you need one
                — once deleted, it&apos;s gone from every device and the dashboard.
              </p>
            </div>

            {(onDownloadPdf || pdfHref) && (
              <div className="rounded-md border border-border p-3">
                <p className="text-xs font-semibold mb-2">Download the report first?</p>
                {onDownloadPdf ? (
                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={downloading}
                    className="w-full rounded-md border border-border py-2 text-sm font-medium disabled:opacity-60"
                  >
                    {downloading
                      ? "Generating PDF…"
                      : downloaded
                        ? "Downloaded — download again"
                        : "Download PDF Report"}
                  </button>
                ) : (
                  <a
                    href={pdfHref}
                    onClick={() => setDownloaded(true)}
                    className="block w-full text-center rounded-md border border-border py-2 text-sm font-medium"
                  >
                    Download PDF Report
                  </a>
                )}
              </div>
            )}

            {error && <p className="text-sm text-fail">{error}</p>}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={deleting}
                className="flex-1 rounded-md border border-border py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 rounded-md bg-fail text-white py-2.5 text-sm font-semibold disabled:opacity-60"
              >
                {deleting ? "Deleting…" : "Delete Permanently"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
