"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/offline/db";
import { createDraftAudit } from "@/lib/offline/repository";
import { AUDIT_TYPES, AUDIT_TYPE_LABEL } from "@/lib/audit-types";
import type { AuditType } from "@/types/audit";

function today() {
  return new Date().toISOString().slice(0, 10);
}

const TYPE_HELP: Record<AuditType, string> = {
  monthly: "The full monthly operations audit for this outlet.",
  adhoc: "A spot check outside the monthly cycle. Photo evidence only (Section C).",
};

export default function NewAuditPage() {
  const router = useRouter();
  const params = useParams<{ outletId: string }>();
  const searchParams = useSearchParams();
  const inspectorId = searchParams.get("inspector") ?? "";

  const outlet = useLiveQuery(() => db?.outlets.get(params.outletId), [params.outletId]);
  const [step, setStep] = useState<1 | 2>(1);
  const [auditType, setAuditType] = useState<AuditType | null>(null);
  const [inspectionDate, setInspectionDate] = useState(today());
  const [picOnDuty, setPicOnDuty] = useState("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!inspectorId) router.replace("/");
  }, [inspectorId, router]);

  async function handleStart() {
    if (!auditType) return;
    setCreating(true);
    const audit = await createDraftAudit({
      outletId: params.outletId,
      inspectorId,
      inspectionDate,
      picOnDuty: picOnDuty || undefined,
      auditType,
    });
    router.replace(`/audits/${audit.id}/${auditType === "adhoc" ? "photos" : "section-a"}`);
  }

  return (
    <div className="flex-1 px-4 py-6 space-y-6">
      <div>
        <p className="lbl">New audit · Step {step} of 2</p>
        <h1 className="text-xl font-bold mt-1">{outlet?.name || outlet?.code || "Outlet"}</h1>
        {outlet?.name && <p className="text-sm text-neutral-500 mt-1">Loud Speaker {outlet.code}</p>}
      </div>

      {step === 1 ? (
        <>
          <div>
            <h2 className="display text-[17px] font-bold">What kind of audit is this?</h2>
            <p className="text-sm text-neutral-500 mt-1">This shows on the report and splits the dashboard.</p>
          </div>
          <div className="space-y-2.5">
            {AUDIT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setAuditType(t)}
                aria-pressed={auditType === t}
                className={`card w-full text-left px-4 py-4 flex items-center gap-3 ${
                  auditType === t ? "!border-brand ring-2 ring-brand/30" : "hover:border-brand"
                }`}
              >
                <span
                  className={`h-5 w-5 shrink-0 rounded-full border-2 grid place-items-center ${
                    auditType === t ? "border-brand" : "border-border"
                  }`}
                >
                  {auditType === t && <span className="h-2.5 w-2.5 rounded-full bg-brand" />}
                </span>
                <span>
                  <span className="block font-semibold">{AUDIT_TYPE_LABEL[t]}</span>
                  <span className="block text-xs text-neutral-500 mt-0.5">{TYPE_HELP[t]}</span>
                </span>
              </button>
            ))}
          </div>
          <button
            onClick={() => setStep(2)}
            disabled={!auditType}
            className="btn accent w-full py-3 disabled:opacity-60"
          >
            Next
          </button>
        </>
      ) : (
        <>
          <div className="card p-5 space-y-4">
            <p className="text-sm">
              <span className="text-neutral-500">Type: </span>
              <b>{auditType ? AUDIT_TYPE_LABEL[auditType] : ""}</b>{" "}
              <button type="button" onClick={() => setStep(1)} className="text-brand text-xs font-semibold ml-1">
                Change
              </button>
            </p>
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="date">
                Inspection Date
              </label>
              <input
                id="date"
                type="date"
                value={inspectionDate}
                onChange={(e) => setInspectionDate(e.target.value)}
                className="w-full rounded-md border border-border px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" htmlFor="pic">
                PIC on Duty
              </label>
              <input
                id="pic"
                type="text"
                value={picOnDuty}
                onChange={(e) => setPicOnDuty(e.target.value)}
                placeholder="Name of PIC on duty at this outlet"
                className="w-full rounded-md border border-border px-3 py-2"
              />
            </div>
          </div>

          <div className="flex gap-3">
            <button onClick={() => setStep(1)} className="btn ghost flex-1 py-3">
              Back
            </button>
            <button onClick={handleStart} disabled={creating} className="btn accent flex-1 py-3 disabled:opacity-60">
              {creating ? "Starting…" : "Begin Audit"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
