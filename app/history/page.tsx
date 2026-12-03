import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { gradeTone } from "@/lib/checklist/scoring";
import { AUDIT_TYPES, AUDIT_TYPE_CHIP, AUDIT_TYPE_LABEL, AUDIT_TYPE_SHORT, auditTypeOf } from "@/lib/audit-types";
import type { AuditRow, OutletRow, ProfileRow } from "@/types/audit";

const GRADE_TEXT_CLASS = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  fail: "bg-fail-bg text-fail",
  muted: "bg-sunk text-neutral-500",
} as const;

export default async function AuditHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const { type } = await searchParams;
  const filter = AUDIT_TYPES.find((t) => t === type) ?? null;
  const supabase = await createClient();

  const [{ data: outlets }, { data: profiles }, { data: allAudits, error }] = await Promise.all([
    supabase.from("outlets").select("*").returns<OutletRow[]>(),
    supabase.from("profiles").select("id, full_name").returns<Pick<ProfileRow, "id" | "full_name">[]>(),
    supabase
      .from("audits")
      .select("*")
      .eq("status", "submitted")
      .order("inspection_date", { ascending: false })
      .returns<AuditRow[]>(),
  ]);

  const { data: findingRows } = await supabase.from("audit_findings").select("audit_id, rectified");
  const fstat = new Map<string, { total: number; done: number }>();
  for (const f of (findingRows ?? []) as { audit_id: string; rectified: boolean }[]) {
    const e = fstat.get(f.audit_id) ?? { total: 0, done: 0 };
    e.total += 1;
    if (f.rectified) e.done += 1;
    fstat.set(f.audit_id, e);
  }
  const outletById = new Map((outlets ?? []).map((o) => [o.id, o]));
  const nameById = new Map((profiles ?? []).map((p) => [p.id, p.full_name]));
  const audits = filter ? (allAudits ?? []).filter((a) => auditTypeOf(a) === filter) : allAudits;

  return (
    <div className="flex-1 px-4 py-6 space-y-4">
      <div>
        <p className="lbl">All submitted audits, every outlet</p>
        <h1 className="text-xl font-bold mt-1">Audit History Record</h1>
      </div>

      <div className="flex gap-2 text-[13px] font-semibold">
        {[{ k: null as string | null, l: "All" }, ...AUDIT_TYPES.map((t) => ({ k: t as string | null, l: AUDIT_TYPE_LABEL[t] }))].map((t) => (
          <Link
            key={t.l}
            href={t.k ? `/history?type=${t.k}` : "/history"}
            className={`rounded-md px-2.5 py-1.5 ${filter === t.k ? "bg-brand text-white" : "bg-sunk text-neutral-600"}`}
          >
            {t.l}
          </Link>
        ))}
      </div>

      {error && (
        <p className="text-sm text-fail">Couldn&apos;t load audit history: {error.message}</p>
      )}

      {audits && audits.length === 0 && (
        <p className="text-sm text-neutral-500">No submitted audits yet.</p>
      )}

      <ul className="card divide-y divide-border overflow-hidden">
        {(audits ?? []).map((audit) => {
          const outlet = outletById.get(audit.outlet_id);
          return (
            <li key={audit.id}>
              <Link
                href={`/audits/${audit.id}/detail`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-sunk"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">
                    {outlet?.name || outlet?.code || "Outlet"}{" "}
                    <span className={`chip ml-1 ${AUDIT_TYPE_CHIP[auditTypeOf(audit)]}`}>{AUDIT_TYPE_SHORT[auditTypeOf(audit)]}</span>
                  </p>
                  <p className="text-xs text-neutral-500">
                    {auditTypeOf(audit) === "adhoc"
                      ? `${audit.inspection_date} · ${fstat.get(audit.id)?.total ?? 0} findings`
                      : `${audit.inspection_date} · ${audit.items_ok} OK · ${audit.items_failed} Not Complied`}
                  </p>
                  <p className="text-xs text-neutral-500">
                    Auditor: {nameById.get(audit.inspector_id) || audit.inspected_by_name || "—"}
                  </p>
                </div>
                <span
                  className={`chip num shrink-0 ${GRADE_TEXT_CLASS[gradeTone(audit.overall_result)]}`}
                >
                  {auditTypeOf(audit) === "adhoc" ? "Photo check" : (audit.overall_result ?? "—")}
                  {audit.pass_rate != null && auditTypeOf(audit) !== "adhoc" ? ` · ${audit.pass_rate}%` : ""}
                </span>
              </Link>
              {(fstat.get(audit.id)?.total ?? 0) > 0 && (
                <Link
                  href={`/audits/${audit.id}/rectify`}
                  className="flex items-center justify-between gap-3 px-4 py-2 bg-sunk text-xs font-semibold text-brand border-t border-border"
                >
                  <span className="text-neutral-600 font-medium">
                    Rectification: {fstat.get(audit.id)?.done} of {fstat.get(audit.id)?.total} done
                  </span>
                  <span>Update rectification →</span>
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
