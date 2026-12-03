"use client";

import { useState } from "react";

/**
 * Replaces window.confirm() everywhere in the app — many mobile browsers
 * silently block or auto-reject the native confirm/alert/prompt dialogs
 * once a PWA is installed and running standalone (added to home screen),
 * which makes window.confirm() actions look like they just do nothing.
 */
export function ConfirmDialog({
  title,
  description,
  confirmLabel = "Confirm",
  destructive = true,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleConfirm() {
    setBusy(true);
    setError("");
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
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
        <div>
          <h2 className={`font-bold text-base ${destructive ? "text-fail" : ""}`}>{title}</h2>
          <p className="text-sm text-neutral-500 mt-1">{description}</p>
        </div>
        {error && <p className="text-sm text-fail">{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="flex-1 rounded-md border border-border py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={busy}
            className={`flex-1 rounded-md py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${
              destructive ? "bg-fail" : "bg-foreground"
            }`}
          >
            {busy ? "Working…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
