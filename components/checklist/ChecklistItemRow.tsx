"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { setItemRemarks, setItemStatus } from "@/lib/offline/repository";
import type { ChecklistItemDef } from "@/types/checklist";
import type { ItemStatus } from "@/types/checklist";

export function ChecklistItemRow({ auditId, item }: { auditId: string; item: ChecklistItemDef }) {
  const row = useLiveQuery(() => db?.auditItems.get(`${auditId}:${item.key}`), [auditId, item.key]);

  async function setStatus(status: ItemStatus) {
    await setItemStatus(auditId, item.key, row?.status === status ? "na" : status);
  }

  return (
    <div className="border-t border-border first:border-t-0 py-3.5 space-y-2.5">
      <div>
        <p className="font-semibold text-[14.5px]">{item.label}</p>
        <p className="text-[13px] text-neutral-500 leading-snug">{item.description}</p>
      </div>
      <div className="res">
        <button type="button" data-v="ok" aria-pressed={row?.status === "ok"} onClick={() => setStatus("ok")}>
          <span aria-hidden="true">✓</span>OK
        </button>
        <button type="button" data-v="fail" aria-pressed={row?.status === "fail"} onClick={() => setStatus("fail")}>
          <span aria-hidden="true">✕</span>Not Complied
        </button>
      </div>
      {row?.status === "fail" && (
        <input
          key={row.id}
          type="text"
          defaultValue={row.remarks ?? ""}
          onBlur={(e) => setItemRemarks(auditId, item.key, e.target.value)}
          placeholder="Remarks / action needed"
          className="w-full rounded-md border border-fail/40 bg-fail-bg/40 px-3 py-2 text-sm"
        />
      )}
    </div>
  );
}
