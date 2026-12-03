"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { runSync } from "@/lib/offline/sync-engine";
import { AUDIT_TYPE_LABEL, auditTypeOf } from "@/lib/audit-types";
import { WizardProgress } from "./WizardProgress";
import { LiveScoreBar } from "./LiveScoreBar";

export const stepKey = (auditId: string) => `oia-step:${auditId}`;

export function WizardShell({
  auditId,
  children,
  backHref,
  nextHref,
  nextLabel = "Next",
}: {
  auditId: string;
  children: React.ReactNode;
  backHref?: string;
  nextHref?: string;
  nextLabel?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [saving, setSaving] = useState(false);
  const audit = useLiveQuery(() => db?.audits.get(auditId), [auditId]);
  const outlet = useLiveQuery(
    () => (audit ? db?.outlets.get(audit.outlet_id) : undefined),
    [audit?.outlet_id]
  );

  useEffect(() => {
    if (audit === null) router.replace("/");
    if (audit?.status === "submitted") router.replace(`/audits/${auditId}/detail`);
    // Ad-hoc outlet checks only use Section C (photo evidence) and sign-off.
    if (audit?.audit_type === "adhoc" && /\/section-[ab]$/.test(pathname)) router.replace(`/audits/${auditId}/photos`);
  }, [audit, auditId, router, pathname]);

  // Remember which step the auditor was on, so "Continue draft" reopens it.
  useEffect(() => {
    try {
      localStorage.setItem(stepKey(auditId), pathname);
    } catch {}
  }, [auditId, pathname]);

  async function saveAndExit() {
    setSaving(true);
    try {
      await runSync(true); // push to the cloud now if online; otherwise it stays safe on this device
    } catch {}
    router.push(`/?saved=${auditId}`);
  }

  if (!audit) return null;
  const adhoc = audit.audit_type === "adhoc";
  if (adhoc && /\/section-[ab]$/.test(pathname)) return null;

  return (
    <div className="flex-1 flex flex-col">
      <div className="px-4 pt-5">
        <p className="lbl">
          {AUDIT_TYPE_LABEL[auditTypeOf(audit)]} in progress · {audit.inspection_date}
        </p>
        <h1 className="display text-[22px] font-bold leading-tight mt-0.5">{outlet?.name || outlet?.code}</h1>
      </div>
      <WizardProgress auditId={auditId} />
      {!adhoc && pathname !== `/audits/${auditId}/signoff` && <LiveScoreBar auditId={auditId} />}
      <div className="flex-1 px-4 py-4">{children}</div>
      <div className="sticky bottom-0 bg-background/95 backdrop-blur border-t border-border px-4 py-3 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={saveAndExit}
          disabled={saving}
          className="btn ghost w-full py-2.5 text-[13.5px] disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save & Exit — continue later"}
        </button>
        {backHref && !(adhoc && backHref.endsWith("/section-b")) && (
          <Link
            href={backHref}
            className="btn ghost flex-1"
          >
            Back
          </Link>
        )}
        {nextHref && (
          <Link
            href={nextHref}
            className="btn accent flex-1"
          >
            {nextLabel}
          </Link>
        )}
      </div>
    </div>
  );
}
