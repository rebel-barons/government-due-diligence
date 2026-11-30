"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

export type FindingLite = {
  id: string; title: string; category: string; subcategory: string; ministry: string; programId: string;
  programName: string; fiscalYears: number[]; status: string; factStatus: string;
};

const CAT: Record<string, string> = { financial: "財務", consistency: "整合性", transparency: "透明性" };
const STATUS: Record<string, string> = {
  unreviewed: "未レビュー", verified: "確認済み", clarification_required: "説明待ち", resolved: "解消", retracted: "取り下げ",
};

export default function FindingTable({ rows }: { rows: FindingLite[] }) {
  const [cat, setCat] = useState("");
  const [ministry, setMinistry] = useState("");
  const [year, setYear] = useState("");
  const [status, setStatus] = useState("");
  const ministries = useMemo(() => [...new Set(rows.map((r) => r.ministry))].sort(), [rows]);
  const years = useMemo(() => [...new Set(rows.flatMap((r) => r.fiscalYears))].sort((a, b) => b - a), [rows]);
  const subs = useMemo(() => [...new Set(rows.map((r) => r.subcategory))].sort(), [rows]);
  const [sub, setSub] = useState("");
  const shown = rows.filter((r) =>
    (!cat || r.category === cat) && (!sub || r.subcategory === sub) && (!ministry || r.ministry === ministry) &&
    (!year || r.fiscalYears.includes(Number(year))) && (!status || r.status === status));
  const sel = "rounded border border-slate-300 bg-white px-2 py-1 text-sm";
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <select className={sel} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="カテゴリー">
          <option value="">すべてのカテゴリー</option>
          {Object.entries(CAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className={sel} value={sub} onChange={(e) => setSub(e.target.value)} aria-label="種類">
          <option value="">すべての種類</option>
          {subs.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select className={sel} value={ministry} onChange={(e) => setMinistry(e.target.value)} aria-label="府省庁">
          <option value="">すべての府省庁</option>
          {ministries.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select className={sel} value={year} onChange={(e) => setYear(e.target.value)} aria-label="年度">
          <option value="">すべての年度</option>
          {years.map((y) => <option key={y} value={y}>{y}年度</option>)}
        </select>
        <select className={sel} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="ステータス">
          <option value="">すべてのステータス</option>
          {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <span className="ml-auto text-xs text-slate-500">{shown.length}件</span>
      </div>
      <ul className="mt-3 border-b border-rule sm:hidden">
        {shown.map((r) => (
          <li key={r.id} className="border-t border-rule py-4">
            <div className="text-[11px] text-slate-500">
              {CAT[r.category]} ・ {r.subcategory}
            </div>
            <Link href={`/findings/${r.id}/`} className="mt-1 block font-serif font-bold leading-snug text-ink">{r.title}</Link>
            <div className="mt-1 text-xs text-slate-500">
              {r.ministry} ・ <Link href={`/programs/${r.programId}/`} className="underline decoration-rule">{r.programName}</Link>
            </div>
            <div className="mt-1 text-[11px] text-slate-400">
              {r.fiscalYears.join("・")}年度 ・ {r.factStatus === "fact" ? "事実" : "分析"} ・ {STATUS[r.status]}
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 hidden overflow-x-auto border-t border-ink sm:block">
        <table className="tbl">
          <thead><tr><th>カテゴリー</th><th>検出事項</th><th>事業</th><th>年度</th><th>区分</th><th>ステータス</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="whitespace-nowrap text-xs">{CAT[r.category]}<div className="text-[11px] text-slate-400">{r.subcategory}</div></td>
                <td><Link href={`/findings/${r.id}/`} className="text-navy-800 hover:underline">{r.title}</Link></td>
                <td className="text-xs"><Link href={`/programs/${r.programId}/`} className="hover:underline">{r.programName}</Link><div className="text-slate-400">{r.ministry}</div></td>
                <td className="num whitespace-nowrap text-xs">{r.fiscalYears.join("・")}</td>
                <td className="whitespace-nowrap text-xs">{r.factStatus === "fact" ? "事実" : "分析"}</td>
                <td className="whitespace-nowrap text-xs">{STATUS[r.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
