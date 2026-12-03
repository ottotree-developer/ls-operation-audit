import { createClient } from "@/lib/supabase/server";

export interface MonthAudit { id: string; outletId: string; code: string; name: string; date: string; type: "monthly" | "adhoc"; passRate: number | null; result: string | null; auditor: string; findings: number }
export interface MonthSummary {
  month: string;
  audits: MonthAudit[];
  monthly: number; adhoc: number;
  outletsAudited: number; outletsTotal: number;
  avgScore: number | null;
  notAudited: { id: string; code: string }[];
  byAuditor: { name: string; monthly: number; adhoc: number; avg: number | null }[];
}

/** Everything done in one calendar month (YYYY-MM): which outlets, their marks, and who did the audits. */
export async function getMonthSummary(month: string): Promise<MonthSummary> {
  const supabase = await createClient();
  const [{ data: outlets }, { data: audits }, { data: profiles }] = await Promise.all([
    supabase.from("outlets").select("id, code, name").order("code"),
    supabase.from("audits").select("id, outlet_id, inspector_id, inspection_date, pass_rate, overall_result, audit_type").eq("status", "submitted").order("inspection_date", { ascending: true }),
    supabase.from("profiles").select("id, full_name"),
  ]);
  const O = (outlets ?? []) as { id: string; code: string; name: string | null }[];
  const P = new Map(((profiles ?? []) as { id: string; full_name: string | null }[]).map((p) => [p.id, p.full_name || "Auditor"]));
  const A = ((audits ?? []) as { id: string; outlet_id: string; inspector_id: string; inspection_date: string; pass_rate: number | null; overall_result: string | null; audit_type?: string | null }[]).filter((a) => a.inspection_date.startsWith(month));
  const { data: fs } = A.length ? await supabase.from("audit_findings").select("audit_id").in("audit_id", A.map((a) => a.id)) : { data: [] };
  const fc = new Map<string, number>();
  for (const f of (fs ?? []) as { audit_id: string }[]) fc.set(f.audit_id, (fc.get(f.audit_id) ?? 0) + 1);
  const oMap = new Map(O.map((o) => [o.id, o]));
  const list: MonthAudit[] = A.map((a) => ({
    id: a.id, outletId: a.outlet_id, code: oMap.get(a.outlet_id)?.code ?? "?", name: oMap.get(a.outlet_id)?.name || oMap.get(a.outlet_id)?.code || "Outlet",
    date: a.inspection_date, type: (a.audit_type === "adhoc" ? "adhoc" : "monthly") as "monthly" | "adhoc", passRate: a.pass_rate, result: a.overall_result,
    auditor: P.get(a.inspector_id) ?? "Auditor", findings: fc.get(a.id) ?? 0,
  })).sort((x, y) => (y.passRate ?? -1) - (x.passRate ?? -1));
  const scored = list.filter((a) => a.type === "monthly" && a.passRate != null);
  const monthlyOutlets = new Set(list.filter((a) => a.type === "monthly").map((a) => a.outletId));
  const names = [...new Set(list.map((a) => a.auditor))];
  const byAuditor = names.map((n) => {
    const mine = list.filter((a) => a.auditor === n);
    const sc = mine.filter((a) => a.type === "monthly" && a.passRate != null);
    return { name: n, monthly: mine.filter((a) => a.type === "monthly").length, adhoc: mine.filter((a) => a.type === "adhoc").length, avg: sc.length ? Math.round((sc.reduce((s, a) => s + a.passRate!, 0) / sc.length) * 100) / 100 : null };
  }).sort((a, b) => b.monthly + b.adhoc - (a.monthly + a.adhoc));
  return {
    month, audits: list,
    monthly: list.filter((a) => a.type === "monthly").length, adhoc: list.filter((a) => a.type === "adhoc").length,
    outletsAudited: monthlyOutlets.size, outletsTotal: O.length,
    avgScore: scored.length ? Math.round((scored.reduce((s, a) => s + a.passRate!, 0) / scored.length) * 100) / 100 : null,
    notAudited: O.filter((o) => !monthlyOutlets.has(o.id)).map((o) => ({ id: o.id, code: o.code })),
    byAuditor,
  };
}
