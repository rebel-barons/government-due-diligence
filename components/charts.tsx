"use client";

import { Bar, CartesianGrid, ComposedChart, Legend, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type ChartRow = { fy: string; budget: number | null; expenditure: number | null; initial: number | null };

const oku = (v: number) => (v / 1e8).toLocaleString("ja-JP", { maximumFractionDigits: 1 });
const label = (v: unknown) => (typeof v === "number" ? `${oku(v)}億円` : "記載なし");

/** Budget (歳出予算現額) vs expenditure (執行額) per fiscal year. Missing values stay gaps. */
export function BudgetChart({ rows }: { rows: ChartRow[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <ComposedChart data={rows} margin={{ top: 20, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="#dde2ea" vertical={false} />
          <XAxis dataKey="fy" tick={{ fontSize: 11 }} />
          <YAxis tickFormatter={oku} tick={{ fontSize: 11 }} width={64} label={{ value: "億円", angle: 0, position: "top", fontSize: 10, offset: 8 }} />
          <Tooltip formatter={(v) => label(v)} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="budget" name="歳出予算現額" fill="#c3cfe4" />
          <Bar dataKey="expenditure" name="執行額" fill="#2b55a0" />
          <Line dataKey="initial" name="当初予算" stroke="#142038" strokeDasharray="4 3" dot={{ r: 2 }} connectNulls={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export type TotalRow = { fy: string; initial: number; supplementary: number; n: number };

export function TotalsChart({ rows }: { rows: TotalRow[] }) {
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <ComposedChart data={rows} margin={{ top: 20, right: 8, left: 8, bottom: 0 }}>
          <CartesianGrid stroke="#dde2ea" vertical={false} />
          <XAxis dataKey="fy" tick={{ fontSize: 11 }} />
          <YAxis tickFormatter={(v: number) => (v / 1e12).toFixed(0)} tick={{ fontSize: 11 }} width={40} label={{ value: "兆円", position: "top", fontSize: 10, offset: 8 }} />
          <Tooltip formatter={(v) => (typeof v === "number" ? `${(v / 1e12).toFixed(2)}兆円` : "")} />
          <Legend wrapperStyle={{ fontSize: 11 }} />
          <Bar dataKey="initial" stackId="a" name="当初予算" fill="#2b55a0" />
          <Bar dataKey="supplementary" stackId="a" name="補正予算" fill="#9fb3d6" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
