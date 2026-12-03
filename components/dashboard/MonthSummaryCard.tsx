import Link from "next/link";
import type { MonthSummary } from "@/lib/month-summary";
import { gradeForPassRate, gradeTone } from "@/lib/checklist/scoring";

const TONE = { ok: "bg-ok-bg text-ok", warn: "bg-warn-bg text-warn", fail: "bg-fail-bg text-fail", muted: "bg-sunk text-neutral-500" } as const;

function shift(m: string, n: number) {
  const [y, mo] = m.split("-").map(Number);
  const d = new Date(y, mo - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
const label = (m: string) => new Date(m + "-01T00:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export function MonthSummaryCard({ s, thisMonth, href }: { s: MonthSummary; thisMonth: string; href: (m: string) => string }) {
  const next = shift(s.month, 1);
  return (
    <section className="card p-4 pt-4.5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div><h2 className="display text-[16px] font-bold">Monthly Audit Summary</h2><p className="text-xs text-neutral-500">What was audited in {label(s.month)}</p></div>
        <div className="flex items-center gap-1 text-sm font-semibold">
          <Link href={href(shift(s.month, -1))} aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-lg bg-sunk">‹</Link>
          <span className="num px-1 text-[13px]">{s.month}</span>
          {next <= thisMonth ? <Link href={href(next)} aria-label="Next month" className="grid h-8 w-8 place-items-center rounded-lg bg-sunk">›</Link> : <span className="grid h-8 w-8 place-items-center rounded-lg bg-sunk opacity-30">›</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Audits done</span><b className="display block text-2xl">{s.audits.length}</b><span className="text-xs text-neutral-500">{s.monthly} monthly · {s.adhoc} ad-hoc</span></div>
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Outlets audited</span><b className="display block text-2xl">{s.outletsAudited}<span className="text-base text-neutral-400"> / {s.outletsTotal}</span></b><span className="text-xs text-neutral-500">monthly audits</span></div>
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Average mark</span><b className="display block text-2xl">{s.avgScore != null ? `${s.avgScore}%` : "—"}</b><span className="text-xs text-neutral-500">monthly audits</span></div>
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Auditors active</span><b className="display block text-2xl">{s.byAuditor.length}</b><span className="text-xs text-neutral-500">{s.audits.reduce((n, a) => n + a.findings, 0)} findings raised</span></div>
      </div>

      <div>
        <h3 className="lbl mb-1.5">Outlets audited &amp; marks</h3>
        {s.audits.length === 0 ? <p className="text-sm text-neutral-500">No audits submitted in this month.</p> : (
          <ul className="-mx-4 divide-y divide-border border-y border-border">
            {s.audits.map((a) => (
              <li key={a.id}>
                <Link href={`/audits/${a.id}/detail`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-sunk">
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{a.name} <span className={`chip ml-1 ${a.type === "adhoc" ? "bg-warn-bg text-warn" : "bg-brand-bg text-brand"}`}>{a.type === "adhoc" ? "Ad-Hoc" : "Monthly"}</span></span>
                    <span className="block text-xs text-neutral-500 num">{a.date} · {a.auditor} · {a.findings} finding{a.findings === 1 ? "" : "s"}</span>
                  </span>
                  {a.type === "adhoc" || a.passRate == null
                    ? <span className="chip bg-sunk text-neutral-500 shrink-0">Photo check</span>
                    : <span className={`chip num shrink-0 ${TONE[gradeTone(gradeForPassRate(a.passRate))]}`}>{gradeForPassRate(a.passRate)} · {a.passRate}%</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {s.byAuditor.length > 0 && (
        <div>
          <h3 className="lbl mb-1.5">Audits completed by auditor</h3>
          <ul className="space-y-1.5">
            {s.byAuditor.map((u) => (
              <li key={u.name} className="flex items-center justify-between text-sm">
                <span className="font-semibold">{u.name}</span>
                <span className="text-xs text-neutral-500 num">{u.monthly} monthly · {u.adhoc} ad-hoc{u.avg != null ? ` · avg ${u.avg}%` : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {s.notAudited.length > 0 && (
        <div>
          <h3 className="lbl mb-1.5">Not yet audited this month ({s.notAudited.length})</h3>
          <div className="flex flex-wrap gap-1.5">{s.notAudited.map((o) => <Link key={o.id} href={`/outlets/${o.id}/history`} className="chip bg-sunk text-neutral-600">{o.code}</Link>)}</div>
        </div>
      )}
    </section>
  );
}
