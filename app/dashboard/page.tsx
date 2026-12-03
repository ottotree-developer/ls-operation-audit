import Link from "next/link";
import { getDashboardData } from "@/lib/dashboard-queries";
import { AUDIT_TYPES, AUDIT_TYPE_LABEL } from "@/lib/audit-types";
import { getYearSummary } from "@/lib/year-summary";
import { YearOverviewCard } from "@/components/dashboard/YearOverviewCard";
import { getMonthSummary } from "@/lib/month-summary";
import { MonthSummaryCard } from "@/components/dashboard/MonthSummaryCard";
import { TrendLineChart } from "@/components/dashboard/TrendLineChart";
import { PassRateBarChart } from "@/components/dashboard/PassRateBarChart";
import { AttentionOutletsList } from "@/components/dashboard/AttentionOutletsList";
import { RectificationRateBarChart } from "@/components/dashboard/RectificationRateBarChart";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; month?: string; year?: string }>;
}) {
  const { type, month, year } = await searchParams;
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const selMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : thisMonth;
  const filter = AUDIT_TYPES.find((t) => t === type) ?? null;
  const data = await getDashboardData(filter);
  const ms = await getMonthSummary(selMonth);
  const selYear = year && /^\d{4}$/.test(year) ? +year : now.getFullYear();
  const ys = await getYearSummary(selYear);

  if ("error" in data) {
    return (
      <div className="flex-1 px-4 py-6">
        <p className="text-sm text-fail">
          Couldn&apos;t load dashboard data: {data.error}. Make sure this device has internet
          access and Supabase is configured.
        </p>
      </div>
    );
  }

  const sec = (title: string, sub: string, body: React.ReactNode) => (
    <section className="card p-4 pt-4.5 space-y-3">
      <div>
        <h2 className="display text-[16px] font-bold">{title}</h2>
        <p className="text-xs text-neutral-500">{sub}</p>
      </div>
      {body}
    </section>
  );

  return (
    <div className="flex-1 px-4 pt-6 pb-10 space-y-5">
      <div>
        <p className="lbl">Across all outlets{filter ? ` · ${AUDIT_TYPE_LABEL[filter]}` : ""}</p>
        <h1 className="text-xl font-bold mt-1">Dashboard</h1>
      </div>

      <MonthSummaryCard s={ms} thisMonth={thisMonth} href={(m) => `/dashboard?${new URLSearchParams({ month: m, ...(year ? { year } : {}), ...(filter ? { type: filter } : {}) })}`} />
      <YearOverviewCard s={ys} thisYear={now.getFullYear()} href={(y) => `/dashboard?${new URLSearchParams({ year: String(y), ...(month ? { month } : {}), ...(filter ? { type: filter } : {}) })}`} />

      <div className="flex flex-wrap gap-2 text-[13px] font-semibold">
        {[{ k: null as string | null, l: "All audits" }, ...AUDIT_TYPES.map((t) => ({ k: t as string | null, l: AUDIT_TYPE_LABEL[t] }))].map((t) => (
          <Link
            key={t.l}
            href={t.k ? `/dashboard?type=${t.k}` : "/dashboard"}
            className={`rounded-md px-2.5 py-1.5 ${filter === t.k ? "bg-brand text-white" : "bg-sunk text-neutral-600"}`}
          >
            {t.l}
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {AUDIT_TYPES.map((t) => (
          <Link
            key={t}
            href={`/dashboard?type=${t}`}
            className={`card kpi ${filter === t ? "!border-brand" : ""}`}
          >
            <span className="lbl">{AUDIT_TYPE_LABEL[t]}</span>
            <b>{data.byType[t].count}</b>
            <span className="text-xs text-neutral-500">
              {t === "adhoc"
                ? data.byType[t].count
                  ? `${data.byType[t].findings} findings · ${data.byType[t].rectified} rectified`
                  : "No checks yet"
                : data.byType[t].avgPassRate != null
                  ? `${data.byType[t].avgPassRate}% avg pass rate`
                  : "No audits yet"}
            </span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <div className="card kpi">
          <span className="lbl">Total audits</span>
          <b>{data.totalAudits}</b>
          <span className="text-xs text-neutral-500">Submitted{filter ? ` · ${AUDIT_TYPE_LABEL[filter]}` : ""}</span>
        </div>
        {filter !== "adhoc" && (<div className="card kpi">
          <span className="lbl">Avg pass rate</span>
          <b>{data.overallAvgPassRate != null ? `${data.overallAvgPassRate}%` : "—"}</b>
          <span className="text-xs text-neutral-500">{filter ? "Monthly audits" : "Monthly audits only (ad-hoc checks aren’t scored)"}</span>
        </div>)}
        <div className={`card kpi ${filter === "adhoc" ? "" : "col-span-2"}`}>
          <span className="lbl">Findings rectified</span>
          <div className="flex items-end justify-between gap-3">
            <b>{data.overallRectificationRate != null ? `${data.overallRectificationRate}%` : "—"}</b>
            <span className="text-xs text-neutral-500 num pb-1">{data.rectifiedFindings} of {data.totalFindings} findings</span>
          </div>
          <div className="mt-1.5 h-2 rounded-full bg-sunk overflow-hidden"><div className="h-full rounded-full bg-ok" style={{ width: `${data.overallRectificationRate ?? 0}%` }} /></div>
        </div>
      </div>

      {filter !== "adhoc" && sec("Pass Rate Trend", "Average pass rate by month", <TrendLineChart data={data.trend} />)}
      {filter !== "adhoc" && sec("Pass Rate by Outlet", "Average across each outlet’s audits", <PassRateBarChart data={data.outlets} />)}
      {sec("Rectification Rate by Outlet", "Findings marked rectified", <RectificationRateBarChart data={data.outlets} />)}
      {filter !== "adhoc" && sec("Outlets Needing Attention", "Lowest latest pass rate first", <AttentionOutletsList outlets={data.outlets} />)}
    </div>
  );
}
