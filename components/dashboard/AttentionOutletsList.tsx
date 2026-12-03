import Link from "next/link";
import { gradeForPassRate, gradeTone } from "@/lib/checklist/scoring";
import type { OutletSummary } from "@/lib/dashboard-queries";

const GRADE_TEXT_CLASS = {
  ok: "bg-ok-bg text-ok",
  warn: "bg-warn-bg text-warn",
  fail: "bg-fail-bg text-fail",
  muted: "bg-sunk text-neutral-500",
} as const;

export function AttentionOutletsList({ outlets }: { outlets: OutletSummary[] }) {
  const withData = outlets.filter((o) => o.latestPassRate != null);
  const sorted = [...withData].sort((a, b) => (a.latestPassRate ?? 0) - (b.latestPassRate ?? 0));
  const top = sorted.slice(0, 5);

  if (top.length === 0) {
    return <p className="text-sm text-neutral-500">No submitted audits yet.</p>;
  }

  return (
    <ul className="-mx-4 -mb-4 divide-y divide-border border-t border-border">
      {top.map((outlet) => (
        <li key={outlet.outletId}>
          <Link
            href={`/outlets/${outlet.outletId}/history`}
            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-sunk"
          >
            <div>
              <p className="font-semibold text-sm">{outlet.name || outlet.code}</p>
              <p className="text-xs text-neutral-500">Last audit: {outlet.latestDate}</p>
            </div>
            <span
              className={`chip num ${GRADE_TEXT_CLASS[gradeTone(gradeForPassRate(outlet.latestPassRate ?? 0))]}`}
            >
              {gradeForPassRate(outlet.latestPassRate ?? 0)} · {outlet.latestPassRate}%
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
