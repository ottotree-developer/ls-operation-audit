"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";
import { gradeForPassRate, gradeTone } from "@/lib/checklist/scoring";
import type { OutletSummary } from "@/lib/dashboard-queries";

const TONE_COLOR = { ok: "#6C9B7D", warn: "#D5A85A", fail: "#D9726E", muted: "#C7C6C3" } as const;

export function PassRateBarChart({ data }: { data: OutletSummary[] }) {
  const chartData = data
    .filter((o) => o.avgPassRate != null)
    .map((o) => ({ code: o.code, passRate: o.avgPassRate ?? 0 }));

  if (chartData.length === 0) {
    return <p className="text-sm text-neutral-500">No submitted audits yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="code" tick={{ fontSize: 10 }} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
        <Tooltip formatter={(value) => `${value}%`} />
        <Bar dataKey="passRate" radius={[5, 5, 0, 0]} maxBarSize={22}>
          {chartData.map((entry, i) => (
            <Cell key={i} fill={TONE_COLOR[gradeTone(gradeForPassRate(entry.passRate))]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
