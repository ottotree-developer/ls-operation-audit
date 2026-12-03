import { createClient } from "@/lib/supabase/server";
import type { AuditType } from "@/types/audit";

export interface OutletSummary {
  outletId: string;
  code: string;
  name: string | null;
  auditCount: number;
  avgPassRate: number | null;
  latestPassRate: number | null;
  latestDate: string | null;
  totalFindings: number;
  rectifiedFindings: number;
  rectificationRate: number | null;
}

export interface MonthlyTrendPoint {
  month: string;
  avgPassRate: number;
}

export interface TypeSummary {
  count: number;
  avgPassRate: number | null;
  findings: number;
  rectified: number;
}

export interface DashboardData {
  /** Counts and averages for each audit type, regardless of the filter. */
  byType: Record<AuditType, TypeSummary>;
  totalAudits: number;
  overallAvgPassRate: number | null;
  totalFindings: number;
  rectifiedFindings: number;
  overallRectificationRate: number | null;
  outlets: OutletSummary[];
  trend: MonthlyTrendPoint[];
}

export async function getDashboardData(filter: AuditType | null = null): Promise<DashboardData | { error: string }> {
  try {
    const supabase = await createClient();

    const [{ data: outlets, error: outletsError }, { data: audits, error: auditsError }] =
      await Promise.all([
        supabase.from("outlets").select("id, code, name").order("code"),
        supabase
          .from("audits")
          .select("id, outlet_id, inspection_date, pass_rate, overall_result, audit_type")
          .eq("status", "submitted")
          .order("inspection_date", { ascending: true }),
      ]);

    if (outletsError) throw outletsError;
    if (auditsError) throw auditsError;

    const outletList = outlets ?? [];
    const everyAudit = audits ?? [];
    const { data: everyFinding } = everyAudit.length
      ? await supabase.from("audit_findings").select("audit_id, rectified").in("audit_id", everyAudit.map((a) => a.id))
      : { data: [] as { audit_id: string; rectified: boolean }[] };
    const typeOf = (a: { audit_type?: string | null }): AuditType => (a.audit_type === "adhoc" ? "adhoc" : "monthly");
    const summarise = (t: AuditType): TypeSummary => {
      const rows = everyAudit.filter((a) => typeOf(a) === t);
      const rated = rows.filter((r) => r.pass_rate != null);
      const ids = new Set(rows.map((r) => r.id));
      const fs = (everyFinding ?? []).filter((f) => ids.has(f.audit_id));
      return {
        findings: fs.length,
        rectified: fs.filter((f) => f.rectified).length,
        count: rows.length,
        avgPassRate:
          rated.length > 0
            ? Math.round((rated.reduce((sum, r) => sum + (r.pass_rate ?? 0), 0) / rated.length) * 100) / 100
            : null,
      };
    };
    const byType = { monthly: summarise("monthly"), adhoc: summarise("adhoc") };
    const auditList = filter ? everyAudit.filter((a) => typeOf(a) === filter) : everyAudit;
    const auditIds = auditList.map((a) => a.id);

    const { data: findings, error: findingsError } =
      auditIds.length > 0
        ? await supabase.from("audit_findings").select("audit_id, rectified").in("audit_id", auditIds)
        : { data: [], error: null };
    if (findingsError) throw findingsError;

    const outletIdByAuditId = new Map(auditList.map((a) => [a.id, a.outlet_id]));

    const byOutlet = new Map<string, typeof auditList>();
    for (const audit of auditList) {
      const list = byOutlet.get(audit.outlet_id) ?? [];
      list.push(audit);
      byOutlet.set(audit.outlet_id, list);
    }

    const findingsByOutlet = new Map<string, { total: number; rectified: number }>();
    for (const finding of findings ?? []) {
      const outletId = outletIdByAuditId.get(finding.audit_id);
      if (!outletId) continue;
      const entry = findingsByOutlet.get(outletId) ?? { total: 0, rectified: 0 };
      entry.total += 1;
      if (finding.rectified) entry.rectified += 1;
      findingsByOutlet.set(outletId, entry);
    }

    const outletSummaries: OutletSummary[] = outletList.map((outlet) => {
      const rows = byOutlet.get(outlet.id) ?? [];
      const rated = rows.filter((r) => r.pass_rate != null);
      const avg =
        rated.length > 0
          ? Math.round((rated.reduce((sum, r) => sum + (r.pass_rate ?? 0), 0) / rated.length) * 100) / 100
          : null;
      const latest = rows[rows.length - 1];
      const findingStats = findingsByOutlet.get(outlet.id) ?? { total: 0, rectified: 0 };
      return {
        outletId: outlet.id,
        code: outlet.code,
        name: outlet.name,
        auditCount: rows.length,
        avgPassRate: avg,
        latestPassRate: latest?.pass_rate ?? null,
        latestDate: latest?.inspection_date ?? null,
        totalFindings: findingStats.total,
        rectifiedFindings: findingStats.rectified,
        rectificationRate:
          findingStats.total > 0
            ? Math.round((findingStats.rectified / findingStats.total) * 10000) / 100
            : null,
      };
    });

    const ratedAudits = auditList.filter((a) => a.pass_rate != null);
    const overallAvgPassRate =
      ratedAudits.length > 0
        ? Math.round(
            (ratedAudits.reduce((sum, a) => sum + (a.pass_rate ?? 0), 0) / ratedAudits.length) * 100
          ) / 100
        : null;

    const totalFindings = findings?.length ?? 0;
    const rectifiedFindings = (findings ?? []).filter((f) => f.rectified).length;
    const overallRectificationRate =
      totalFindings > 0 ? Math.round((rectifiedFindings / totalFindings) * 10000) / 100 : null;

    const byMonth = new Map<string, number[]>();
    for (const audit of ratedAudits) {
      const month = audit.inspection_date.slice(0, 7);
      const list = byMonth.get(month) ?? [];
      list.push(audit.pass_rate ?? 0);
      byMonth.set(month, list);
    }
    const trend: MonthlyTrendPoint[] = [...byMonth.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([month, rates]) => ({
        month,
        avgPassRate: Math.round((rates.reduce((s, r) => s + r, 0) / rates.length) * 100) / 100,
      }));

    return {
      byType,
      totalAudits: auditList.length,
      overallAvgPassRate,
      totalFindings,
      rectifiedFindings,
      overallRectificationRate,
      outlets: outletSummaries,
      trend,
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to load dashboard data" };
  }
}
