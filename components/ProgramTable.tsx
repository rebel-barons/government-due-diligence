"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type ProgramRow = {
  id: string;
  name: string;
  ministry: string;
  findings: number;
  byFy: Record<string, { total: number | null; initial: number | null; change: number | null; exec: number | null }>;
};

const m = (v: number | null) =>
  v === null ? "—" : (v / 1e6).toLocaleString("ja-JP", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const p = (v: number | null, signed = false) => (v === null ? "—" : `${signed && v > 0 ? "+" : ""}${v.toFixed(1)}%`);

type SortKey = "budget" | "change" | "exec" | "findings" | "id";

export default function ProgramTable({ rows, years, defaultYear }: { rows: ProgramRow[]; years: number[]; defaultYear: number }) {
  const [q, setQ] = useState("");
  const [ministry, setMinistry] = useState("");
  const [year, setYear] = useState(String(defaultYear));
  const [sort, setSort] = useState<SortKey>("budget");
  const [onlyFindings, setOnlyFindings] = useState(false);
  const ministries = useMemo(() => [...new Set(rows.map((r) => r.ministry))].sort(), [rows]);

  const shown = useMemo(() => {
    const key = (r: ProgramRow): number | null => {
      const y = r.byFy[year];
      if (sort === "budget") return y?.total ?? null;
      if (sort === "change") return y?.change ?? null;
      if (sort === "exec") return y?.exec ?? null;
      if (sort === "findings") return r.findings;
      return -Number(r.id);
    };
    return rows
      .filter((r) => (!q || r.name.includes(q) || r.id === q) && (!ministry || r.ministry === ministry) && (!onlyFindings || r.findings > 0))
      .sort((a, b) => {
        const ka = key(a), kb = key(b);
        if (ka === null && kb === null) return Number(a.id) - Number(b.id);
        if (ka === null) return 1; // missing values always last
        if (kb === null) return -1;
        return sort === "exec" ? ka - kb : kb - ka;
      });
  }, [rows, q, ministry, year, sort, onlyFindings]);

  const sel = "rounded border border-slate-300 bg-white px-2 py-1 text-sm";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="事業名・ID で検索" className={`${sel} w-56`} />
        <select value={ministry} onChange={(e) => setMinistry(e.target.value)} className={sel}>
          <option value="">すべての府省庁</option>
          {ministries.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select value={year} onChange={(e) => setYear(e.target.value)} className={sel} aria-label="年度">
          {years.map((y) => <option key={y} value={y}>{y}年度</option>)}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className={sel} aria-label="並び順">
          <option value="budget">予算額順</option>
          <option value="change">当初予算増減率順</option>
          <option value="exec">執行率が低い順</option>
          <option value="findings">検出事項の多い順</option>
          <option value="id">事業ID順</option>
        </select>
        <label className="flex items-center gap-1 text-sm text-slate-600">
          <input type="checkbox" checked={onlyFindings} onChange={(e) => setOnlyFindings(e.target.checked)} /> 検出事項あり
        </label>
        <span className="ml-auto text-xs text-slate-500">{shown.length}件</span>
      </div>
      <div className="mt-3 overflow-x-auto card">
        <table className="tbl">
          <thead>
            <tr>
              <th>ID</th><th>事業名 Program</th><th>府省庁</th>
              <th className="r">歳出予算現額<br />(百万円)</th>
              <th className="r">当初予算<br />前年度比</th>
              <th className="r">執行率</th>
              <th className="r">検出事項</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => {
              const y = r.byFy[year];
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="num text-xs text-slate-500">{r.id}</td>
                  <td><Link href={`/programs/${r.id}/`} className="text-navy-800 hover:underline">{r.name}</Link></td>
                  <td className="whitespace-nowrap text-xs">{r.ministry}</td>
                  <td className="r num">{m(y?.total ?? null)}</td>
                  <td className="r num">{p(y?.change ?? null, true)}</td>
                  <td className="r num">{p(y?.exec ?? null)}</td>
                  <td className="r num">{r.findings || ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-slate-400">「—」は原資料で空欄、または未確定（当年度の執行額など）。執行率 = 執行額 ÷ 歳出予算現額（本サイトで計算）。</p>
    </div>
  );
}
