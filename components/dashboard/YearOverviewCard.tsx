import Link from "next/link";
import type { YearSummary } from "@/lib/year-summary";
import { gradeForPassRate, gradeTone } from "@/lib/checklist/scoring";

const M = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
const MFULL = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CELL = { ok: "bg-ok-bg text-ok", warn: "bg-warn-bg text-warn", fail: "bg-fail-bg text-fail", muted: "bg-sunk text-muted" } as const;

export function YearOverviewCard({ s, thisYear, href }: { s: YearSummary; thisYear: number; href: (y: number) => string }) {
  const t = s.totals;
  const max = Math.max(1, ...s.months.map((m) => m.monthly + m.adhoc));
  const rectPct = t.findings ? Math.round((t.rectified / t.findings) * 100) : null;
  return (
    <section className="card p-4 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[16px] font-semibold">Year Overview</h2>
          <p className="text-xs text-muted">All audits in {s.year}, month by month</p>
        </div>
        <div className="flex items-center gap-1 text-sm font-semibold">
          <Link href={href(s.year - 1)} aria-label="Previous year" className="grid h-8 w-8 place-items-center rounded-md bg-sunk hover:bg-hover">‹</Link>
          <span className="num px-1 text-[13px]">{s.year}</span>
          {s.year < thisYear ? <Link href={href(s.year + 1)} aria-label="Next year" className="grid h-8 w-8 place-items-center rounded-md bg-sunk hover:bg-hover">›</Link> : <span className="grid h-8 w-8 place-items-center rounded-md bg-sunk opacity-30">›</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Audits in {s.year}</span><b className="block text-2xl font-semibold">{t.audits}</b><span className="text-xs text-muted">{t.monthly} monthly · {t.adhoc} ad-hoc</span></div>
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Outlets covered</span><b className="block text-2xl font-semibold">{t.outletsCovered}<span className="text-base text-faint"> / {t.outletsTotal}</span></b><span className="text-xs text-muted">monthly audits</span></div>
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Average mark</span><b className="block text-2xl font-semibold">{t.avg != null ? `${t.avg}%` : "—"}</b><span className="text-xs text-muted">{t.avg != null ? `Grade ${gradeForPassRate(t.avg)}` : "monthly audits"}</span></div>
        <div className="rounded-lg bg-sunk p-3"><span className="lbl">Findings fixed</span><b className="block text-2xl font-semibold">{rectPct != null ? `${rectPct}%` : "—"}</b><span className="text-xs text-muted">{t.rectified} of {t.findings} findings</span></div>
      </div>

      <div>
        <h3 className="lbl mb-2">Audits per month</h3>
        <div className="grid grid-cols-12 gap-1">
          {s.months.map((m) => {
            const n = m.monthly + m.adhoc;
            return (
              <div key={m.month} className="flex flex-col items-center gap-1" title={`${MFULL[m.month]}: ${m.monthly} monthly, ${m.adhoc} ad-hoc${m.avg != null ? `, avg ${m.avg}%` : ""}`}>
                <span className="num h-3.5 text-[10px] text-muted">{n || ""}</span>
                <div className="flex h-16 w-full items-end overflow-hidden rounded-[3px] bg-sunk">
                  <div className="flex w-full flex-col justify-end" style={{ height: `${(n / max) * 100}%` }}>
                    {m.adhoc > 0 && <div className="bg-[#D3D1CB]" style={{ flex: m.adhoc }} />}
                    {m.monthly > 0 && <div className="bg-foreground/80" style={{ flex: m.monthly }} />}
                  </div>
                </div>
                <span className="text-[10px] text-faint">{M[m.month]}</span>
                <span className="num text-[9px] leading-none text-muted">{m.avg != null ? Math.round(m.avg) : "–"}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 flex flex-wrap gap-x-3 text-[10.5px] text-muted">
          <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-foreground/80" />Monthly</span>
          <span className="flex items-center gap-1"><i className="inline-block h-2.5 w-2.5 rounded-[3px] bg-[#D3D1CB]" />Ad-hoc</span>
          <span>Number under the month = average pass %</span>
        </p>
      </div>

      <div>
        <h3 className="lbl mb-2">Outlet × month — pass rate</h3>
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full table-fixed border-separate border-spacing-[2px] text-center">
            <thead>
              <tr>
                <th className="w-10" />
                {M.map((m, i) => <th key={i} className="text-[10px] font-medium text-faint">{m}</th>)}
                <th className="w-9 text-right text-[10px] font-medium text-faint">Avg</th>
              </tr>
            </thead>
            <tbody>
              {s.outlets.map((o) => (
                <tr key={o.id}>
                  <th className="text-left text-[11px] font-semibold"><Link href={`/outlets/${o.id}/history`} className="hover:underline">{o.code}</Link></th>
                  {o.cells.map((c, i) => (
                    <td key={i} title={c ? `${o.name} · ${MFULL[i]}${c.rate != null ? ` · ${c.rate}%` : ""}${c.adhoc ? ` · ${c.adhoc} ad-hoc` : ""}` : `${o.name} · ${MFULL[i]} · not audited`}
                      className={`h-6 rounded-[3px] text-[9.5px] font-semibold num ${c ? (c.rate != null ? CELL[gradeTone(gradeForPassRate(c.rate))] : "bg-sunk text-muted") : "bg-sunk/60"}`}>
                      {c ? (c.rate != null ? Math.round(c.rate) : "•") : ""}
                    </td>
                  ))}
                  <td className="text-right text-[11px] font-semibold num text-muted">{o.avg != null ? `${Math.round(o.avg)}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 flex flex-wrap gap-x-3 text-[10.5px] text-muted">
          <span>Green = A/A+ · Yellow = B/C · Red = D/E · • = ad-hoc check only · blank = not audited</span>
        </p>
      </div>
    </section>
  );
}
