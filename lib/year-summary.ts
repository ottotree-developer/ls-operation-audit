import { createClient } from "@/lib/supabase/server";

export interface YearMonth { month: number; monthly: number; adhoc: number; outlets: number; avg: number | null }
export interface YearOutletRow { id: string; code: string; name: string; cells: ({ rate: number | null; adhoc: number; n: number } | null)[]; avg: number | null; count: number }
export interface YearSummary {
  year: number;
  months: YearMonth[];
  outlets: YearOutletRow[];
  totals: { audits: number; monthly: number; adhoc: number; outletsCovered: number; outletsTotal: number; avg: number | null; findings: number; rectified: number };
  years: number[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** A full calendar year of submitted audits: per-month totals plus an outlet × month grid of pass rates. */
export async function getYearSummary(year: number): Promise<YearSummary> {
  const supabase = await createClient();
  const [{ data: outlets }, { data: audits }] = await Promise.all([
    supabase.from("outlets").select("id, code, name").order("code"),
    supabase.from("audits").select("id, outlet_id, inspection_date, pass_rate, audit_type").eq("status", "submitted"),
  ]);
  const O = (outlets ?? []) as { id: string; code: string; name: string | null }[];
  const all = (audits ?? []) as { id: string; outlet_id: string; inspection_date: string; pass_rate: number | null; audit_type?: string | null }[];
  const years = [...new Set(all.map((a) => +a.inspection_date.slice(0, 4)))].sort((a, b) => a - b);
  const A = all.filter((a) => a.inspection_date.startsWith(`${year}-`));
  const { data: fs } = A.length
    ? await supabase.from("audit_findings").select("audit_id, rectified").in("audit_id", A.map((a) => a.id))
    : { data: [] };
  const F = (fs ?? []) as { rectified: boolean }[];
  const isAdhoc = (a: { audit_type?: string | null }) => a.audit_type === "adhoc";
  const mi = (a: { inspection_date: string }) => +a.inspection_date.slice(5, 7) - 1;

  const months: YearMonth[] = Array.from({ length: 12 }, (_, m) => {
    const rows = A.filter((a) => mi(a) === m);
    const monthly = rows.filter((a) => !isAdhoc(a));
    const scored = monthly.filter((a) => a.pass_rate != null);
    return {
      month: m, monthly: monthly.length, adhoc: rows.length - monthly.length,
      outlets: new Set(monthly.map((a) => a.outlet_id)).size,
      avg: scored.length ? r2(scored.reduce((s, a) => s + a.pass_rate!, 0) / scored.length) : null,
    };
  });

  const rows: YearOutletRow[] = O.map((o) => {
    const mine = A.filter((a) => a.outlet_id === o.id);
    const cells = Array.from({ length: 12 }, (_, m) => {
      const inM = mine.filter((a) => mi(a) === m);
      if (!inM.length) return null;
      const sc = inM.filter((a) => !isAdhoc(a) && a.pass_rate != null);
      return { rate: sc.length ? r2(sc.reduce((s, a) => s + a.pass_rate!, 0) / sc.length) : null, adhoc: inM.filter(isAdhoc).length, n: inM.length };
    });
    const scored = mine.filter((a) => !isAdhoc(a) && a.pass_rate != null);
    return { id: o.id, code: o.code, name: o.name || o.code, cells, count: mine.length, avg: scored.length ? r2(scored.reduce((s, a) => s + a.pass_rate!, 0) / scored.length) : null };
  });

  const scoredAll = A.filter((a) => !isAdhoc(a) && a.pass_rate != null);
  return {
    year, months, outlets: rows, years,
    totals: {
      audits: A.length, monthly: A.filter((a) => !isAdhoc(a)).length, adhoc: A.filter(isAdhoc).length,
      outletsCovered: new Set(A.filter((a) => !isAdhoc(a)).map((a) => a.outlet_id)).size, outletsTotal: O.length,
      avg: scoredAll.length ? r2(scoredAll.reduce((s, a) => s + a.pass_rate!, 0) / scoredAll.length) : null,
      findings: F.length, rectified: F.filter((f) => f.rectified).length,
    },
  };
}
