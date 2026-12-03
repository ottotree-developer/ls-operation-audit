"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { setSubsectionAvailability } from "@/lib/offline/repository";
import { ChecklistItemRow } from "./ChecklistItemRow";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { ChecklistSubsectionDef } from "@/types/checklist";

export function ChecklistSubsection({
  auditId,
  subsection,
}: {
  auditId: string;
  subsection: ChecklistSubsectionDef;
}) {
  const [confirmingNa, setConfirmingNa] = useState(false);

  const items = useLiveQuery(
    () =>
      db?.auditItems
        .where("audit_id")
        .equals(auditId)
        .and((row) => row.subsection_key === subsection.key)
        .toArray(),
    [auditId, subsection.key],
    []
  );

  const rows = items ?? [];
  const checked = rows.filter((i) => i.status === "ok" || i.status === "fail").length;
  const notComplied = rows.filter((i) => i.status === "fail").length;
  const notAvailable =
    rows.length === subsection.items.length && rows.every((i) => i.status === "na");

  function handleToggleClick() {
    if (notAvailable) {
      setSubsectionAvailability(auditId, subsection.key, true);
    } else {
      setConfirmingNa(true);
    }
  }

  return (
    <div className="card overflow-hidden mb-3">
      <div className="stage-h">
        <h3>{subsection.label}</h3>
        <div className="flex items-center gap-2 shrink-0">
          {!notAvailable && (
            <span className="text-xs num text-muted">
              {checked}/{subsection.items.length}
              {notComplied > 0 && (
                <span className="text-fail font-medium"> · {notComplied} not complied</span>
              )}
            </span>
          )}
          <button
            type="button"
            onClick={handleToggleClick}
            className={`chip border ${
              notAvailable
                ? "bg-foreground text-white border-foreground"
                : "border-border bg-surface text-muted hover:bg-hover"
            }`}
          >
            {notAvailable ? "Not Available" : "Mark N/A"}
          </button>
        </div>
      </div>
      {notAvailable ? (
        <div className="bg-surface px-4 py-3 text-sm text-neutral-500">
          Marked Not Available — excluded from this audit&apos;s scoring.
        </div>
      ) : (
        <div className="bg-surface px-4">
          {subsection.items.map((item) => (
            <ChecklistItemRow key={item.key} auditId={auditId} item={item} />
          ))}
        </div>
      )}

      {confirmingNa && (
        <ConfirmDialog
          title="Mark as Not Available?"
          description={`"${subsection.label}" and its items will be excluded from this audit's scoring.`}
          confirmLabel="Mark N/A"
          destructive={false}
          onConfirm={async () => {
            await setSubsectionAvailability(auditId, subsection.key, false);
            setConfirmingNa(false);
          }}
          onClose={() => setConfirmingNa(false)}
        />
      )}
    </div>
  );
}
