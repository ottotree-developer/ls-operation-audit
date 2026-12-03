"use client";

import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { onSyncActivity, isSyncing, runSync } from "@/lib/offline/sync-engine";

export function SyncStatusBadge() {
  const [syncing, setSyncing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const unsubscribe = onSyncActivity(() => setSyncing(isSyncing()));
    return () => {
      unsubscribe();
    };
  }, []);

  const pending = useLiveQuery(() => db?.syncQueue.count(), [], 0);
  const erroredEntries = useLiveQuery(
    () => db?.syncQueue.filter((e) => e.attempts >= 10).toArray(),
    [],
    []
  );

  const pendingCount = pending ?? 0;
  const erroredCount = (erroredEntries ?? []).length;

  type Tone = "ok" | "warn" | "error";
  let label: string;
  let tone: Tone;

  if (erroredCount > 0) {
    label = `${erroredCount} need${erroredCount === 1 ? "s" : ""} attention`;
    tone = "error";
  } else if (syncing) {
    label = "Syncing…";
    tone = "warn";
  } else if (pendingCount > 0) {
    label = `${pendingCount} pending sync`;
    tone = "warn";
  } else {
    label = "All synced";
    tone = "ok";
  }

  const toneClasses: Record<Tone, string> = {
    ok: "text-muted hover:bg-hover",
    warn: "text-warn hover:bg-warn-bg",
    error: "bg-fail-bg text-fail",
  };

  // Dedupe error messages so "90 stuck items" doesn't mean showing 90 lines —
  // in practice they almost always boil down to one or two root causes.
  const errorSummary = new Map<string, number>();
  for (const entry of erroredEntries ?? []) {
    const msg = entry.lastError ?? "Unknown error";
    errorSummary.set(msg, (errorSummary.get(msg) ?? 0) + 1);
  }

  return (
    <div className="relative">
      <button
        onClick={() => (tone === "error" ? setShowDetails((v) => !v) : runSync(true))}
        className={`chip !py-1 ${toneClasses[tone]}`}
        title={tone === "error" ? "Tap to see what's wrong" : "Tap to retry sync now"}
      >
        <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${tone === "ok" ? "bg-ok" : tone === "warn" ? "bg-warn" : "bg-fail"} ${syncing ? "animate-pulse" : ""}`} />
        {label}
      </button>

      {showDetails && tone === "error" && (
        <div className="absolute right-0 top-full mt-2 w-72 max-w-[80vw] card p-3 shadow-lg z-20 text-left">
          <p className="text-xs font-semibold text-foreground mb-1">
            {erroredCount} item{erroredCount === 1 ? "" : "s"} won&apos;t sync
          </p>
          <p className="text-[11px] text-neutral-500 mb-2">
            Nothing is lost — everything stays saved on this device. These just keep failing when
            trying to reach the server:
          </p>
          <ul className="space-y-1.5 mb-2">
            {[...errorSummary.entries()].map(([msg, count]) => (
              <li key={msg} className="text-[11px] text-fail bg-red-50 rounded px-2 py-1.5">
                {count > 1 ? `(×${count}) ` : ""}
                {msg}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-neutral-500 mb-2">
            This almost always means the app was updated but the database wasn&apos;t — ask
            whoever manages the Supabase project to check for a pending migration.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setShowDetails(false);
                runSync(true);
              }}
              className="flex-1 text-xs font-semibold rounded-md bg-foreground text-white py-1.5"
            >
              Retry now
            </button>
            <button
              onClick={() => setShowDetails(false)}
              className="flex-1 text-xs font-medium rounded-md border border-border py-1.5"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
