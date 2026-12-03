"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { deleteDraftAudit, pullMyDrafts, pullOutlets } from "@/lib/offline/repository";
import { AUDIT_TYPE_CHIP, AUDIT_TYPE_SHORT, auditTypeOf } from "@/lib/audit-types";
import { TOTAL_ITEM_COUNT } from "@/lib/checklist-template";
import { gradeTone } from "@/lib/checklist/scoring";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export function HomeScreen({
  inspectorId,
  inspectorEmail,
}: {
  inspectorId: string;
  inspectorEmail: string;
}) {
  const router = useRouter();

  const savedId = useSearchParams().get("saved");

  useEffect(() => {
    pullOutlets();
    pullMyDrafts(inspectorId);
  }, [inspectorId]);

  const outlets = useLiveQuery(() => db?.outlets.orderBy("code").toArray(), [], []);
  const drafts = useLiveQuery(
    () =>
      db?.audits
        .where("status")
        .equals("draft")
        .reverse()
        .sortBy("client_updated_at")
        .then((rows) => rows.filter((a) => a.inspector_id === inspectorId)),
    [inspectorId],
    []
  );
  const recent = useLiveQuery(
    () =>
      db?.audits
        .where("status")
        .equals("submitted")
        .reverse()
        .sortBy("inspection_date")
        .then((rows) => rows.slice(0, 5)),
    [],
    []
  );
  const outletById = new Map((outlets ?? []).map((o) => [o.id, o]));
  const [deleteTarget, setDeleteTarget] = useState<{ auditId: string; outletLabel: string } | null>(
    null
  );

  function resumeHref(auditId: string, type: "monthly" | "adhoc") {
    try {
      const last = localStorage.getItem(`oia-step:${auditId}`);
      if (last && last.startsWith(`/audits/${auditId}/`)) return last;
    } catch {}
    return `/audits/${auditId}/${type === "adhoc" ? "photos" : "section-a"}`;
  }

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const PILL = { ok: "bg-ok-bg text-ok", warn: "bg-warn-bg text-warn", fail: "bg-fail-bg text-fail", muted: "bg-sunk text-neutral-500" } as const;

  return (
    <div className="flex-1 px-4 pt-6 pb-10 space-y-8">
      <div>
        <p className="lbl">{greet}</p>
        <h1 className="text-xl font-bold mt-1">Which outlet are you auditing today?</h1>
        <p className="text-sm text-neutral-500 mt-1.5">Signed in as {inspectorEmail}</p>
      </div>

      {savedId && (
        <p className="rounded-lg bg-ok-bg text-ok text-sm font-medium px-4 py-3">
          Audit saved. Pick it up under &quot;Saved drafts&quot; below whenever you&apos;re ready
          {drafts?.find((d) => d.id === savedId)?.syncStatus === "synced"
            ? " — it's also saved to the cloud, so you can continue from any device."
            : " — it's stored on this device and will upload when you're back online."}
        </p>
      )}

      {drafts && drafts.length > 0 && (
        <section>
          <h2 className="lbl mb-2.5">Saved drafts · continue where you left off</h2>
          <ul className="space-y-2">
            {drafts.map((audit) => {
              const outlet = outletById.get(audit.outlet_id);
              const outletLabel = outlet?.name || outlet?.code || "Outlet";
              const pct = Math.round(((audit.items_checked ?? 0) / TOTAL_ITEM_COUNT) * 100);
              return (
                <li key={audit.id} className="card flex items-stretch gap-2 hover:border-brand">
                  <Link href={resumeHref(audit.id, auditTypeOf(audit))} className="flex-1 min-w-0 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-semibold truncate">
                        {outletLabel}{" "}
                        <span className={`chip ml-1 ${AUDIT_TYPE_CHIP[auditTypeOf(audit)]}`}>{AUDIT_TYPE_SHORT[auditTypeOf(audit)]}</span>
                      </span>
                      <span className="text-xs text-neutral-500 num shrink-0">{audit.inspection_date}</span>
                    </div>
                    <div className="mt-2 h-1.5 rounded-full bg-sunk overflow-hidden"><div className="h-full rounded-full bg-brand" style={{ width: `${auditTypeOf(audit) === "adhoc" ? 0 : pct}%` }} /></div>
                    <span className="mt-1.5 block text-xs text-neutral-500 num">
                      {auditTypeOf(audit) === "adhoc" ? "Ad-hoc check" : `${audit.items_checked}/${TOTAL_ITEM_COUNT} items checked`} · saved{" "}
                      {new Date(audit.client_updated_at).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {audit.syncStatus === "synced" ? " · in cloud" : " · on this device"}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget({ auditId: audit.id, outletLabel })}
                    aria-label={`Delete draft audit for ${outletLabel}`}
                    className="px-4 text-xs font-semibold text-fail shrink-0 border-l border-border"
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <div className="flex items-baseline justify-between mb-2.5">
          <h2 className="lbl">Start a new audit</h2>
          <span className="text-xs text-neutral-500 num">{(outlets ?? []).length} outlets</span>
        </div>
        {outlets && outlets.length === 0 && (
          <p className="text-sm text-neutral-500">
            No outlets cached yet. Connect to the internet once to load the outlet list.
          </p>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {(outlets ?? []).map((outlet) => (
            <button
              key={outlet.id}
              onClick={() => router.push(`/audits/new/${outlet.id}?inspector=${inspectorId}`)}
              className="card group px-3.5 py-3.5 text-left hover:border-brand"
            >
              <div className="flex items-center justify-between">
                <span className="display text-[19px] font-bold tracking-tight">{outlet.code}</span>
                <span className="text-neutral-400 group-hover:text-brand text-sm" aria-hidden="true">→</span>
              </div>
              <div className="text-xs text-neutral-500 truncate mt-0.5">{outlet.name || "Unnamed"}</div>
            </button>
          ))}
        </div>
      </section>

      <section>
        <div className="flex items-baseline justify-between mb-2.5">
          <h2 className="lbl">Recent audits</h2>
          <Link href="/dashboard" className="text-xs text-brand font-semibold">
            Dashboard →
          </Link>
        </div>
        {recent && recent.length > 0 ? (
          <ul className="card divide-y divide-border overflow-hidden">
            {recent.map((audit) => {
              const outlet = outletById.get(audit.outlet_id);
              return (
                <li key={audit.id}>
                  <Link href={`/audits/${audit.id}/detail`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-sunk">
                    <span className="min-w-0">
                      <span className="block font-semibold truncate">{outlet?.name || outlet?.code} <span className={`chip ml-1 ${AUDIT_TYPE_CHIP[auditTypeOf(audit)]}`}>{AUDIT_TYPE_SHORT[auditTypeOf(audit)]}</span></span>
                      <span className="block text-xs text-neutral-500 num">{audit.inspection_date}</span>
                    </span>
                    <span className={`chip num ${PILL[gradeTone(audit.overall_result)]}`}>
                      {auditTypeOf(audit) === "adhoc" ? "Photo check" : (audit.overall_result ?? "—")}
                      {audit.pass_rate != null && auditTypeOf(audit) !== "adhoc" ? ` · ${audit.pass_rate}%` : ""}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">No submitted audits on this device yet.</p>
        )}
      </section>

      {deleteTarget && (
        <ConfirmDialog
          title="Delete this draft?"
          description={`This deletes the draft audit for ${deleteTarget.outletLabel}. This can't be undone.`}
          confirmLabel="Delete Draft"
          onConfirm={async () => {
            await deleteDraftAudit(deleteTarget.auditId);
            setDeleteTarget(null);
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
}
