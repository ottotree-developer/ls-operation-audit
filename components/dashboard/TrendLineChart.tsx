"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyTrendPoint } from "@/lib/dashboard-queries";

export function TrendLineChart({ data }: { data: MonthlyTrendPoint[] }) {
  if (data.length === 0) {
    return <p className="text-sm text-neutral-500">Not enough audit history for a trend yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="month" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
        <Tooltip formatter={(value) => `${value}%`} />
        <Line type="monotone" dataKey="avgPassRate" stroke="#37352F" strokeWidth={1.75} dot={{ r: 3, fill: "#fff", stroke: "#37352F", strokeWidth: 1.5 }} activeDot={{ r: 4.5, fill: "#37352F", stroke: "#fff" }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
