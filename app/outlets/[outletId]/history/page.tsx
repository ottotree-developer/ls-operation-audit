import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { gradeTone } from "@/lib/checklist/scoring";
import type { AuditRow, OutletRow } from "@/types/audit";

const GRADE_TEXT_CLASS = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  fail: "bg-fail-bg text-fail",
  muted: "bg-sunk text-neutral-500",
} as const;

export default async function OutletHistoryPage({
  params,
}: {
  params: Promise<{ outletId: string }>;
}) {
  const { outletId } = await params;
  const supabase = await createClient();

  const [{ data: outlet }, { data: audits, error }] = await Promise.all([
    supabase.from("outlets").select("*").eq("id", outletId).single<OutletRow>(),
    supabase
      .from("audits")
      .select("*")
      .eq("outlet_id", outletId)
      .eq("status", "submitted")
      .order("inspection_date", { ascending: false })
      .returns<AuditRow[]>(),
  ]);

  return (
    <div className="flex-1 px-4 py-6 space-y-4">
      <div>
        <h1 className="text-xl font-bold">{outlet?.name || outlet?.code || "Outlet"}</h1>
        <p className="text-sm text-neutral-500">Audit history</p>
      </div>

      {error && (
        <p className="text-sm text-fail">
          Couldn&apos;t load history: {error.message}
        </p>
      )}

      {audits && audits.length === 0 && (
        <p className="text-sm text-neutral-500">No submitted audits for this outlet yet.</p>
      )}

      <ul className="card divide-y divide-border overflow-hidden">
        {(audits ?? []).map((audit) => (
          <li key={audit.id}>
            <Link
              href={`/audits/${audit.id}/detail`}
              className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-sunk"
            >
              <div>
                <p className="font-medium text-sm">{audit.inspection_date}</p>
                <p className="text-xs text-neutral-500">
                  {audit.items_ok} OK · {audit.items_failed} Not Complied
                </p>
              </div>
              <span className={`chip num ${GRADE_TEXT_CLASS[gradeTone(audit.overall_result)]}`}>
                {audit.overall_result ?? "—"}
                {audit.pass_rate != null ? ` · ${audit.pass_rate}%` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
