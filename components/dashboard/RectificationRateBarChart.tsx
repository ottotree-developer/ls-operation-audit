"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";
import type { OutletSummary } from "@/lib/dashboard-queries";

export function RectificationRateBarChart({ data }: { data: OutletSummary[] }) {
  const chartData = data
    .filter((o) => o.totalFindings > 0)
    .map((o) => ({
      code: o.code,
      rate: o.rectificationRate ?? 0,
      total: o.totalFindings,
      rectified: o.rectifiedFindings,
    }));

  if (chartData.length === 0) {
    return <p className="text-sm text-neutral-500">No Photo Evidence Log findings logged yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="code" tick={{ fontSize: 10 }} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
        <Tooltip
          formatter={(value, _name, item) => [
            `${value}% (${item.payload.rectified}/${item.payload.total})`,
            "Rectified",
          ]}
        />
        <Bar dataKey="rate" radius={[5, 5, 0, 0]} maxBarSize={22}>
          {chartData.map((entry, i) => (
            <Cell key={i} fill={entry.rate < 50 ? "#D9726E" : entry.rate < 90 ? "#D5A85A" : "#6C9B7D"} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
