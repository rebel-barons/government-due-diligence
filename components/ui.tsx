import Link from "next/link";
import type { DiffLine, Finding } from "@/lib/types";
import { CATEGORY_LABEL, STATUS_LABEL } from "@/lib/format";

const CAT_STYLE: Record<string, string> = {
  financial: "border-navy-200 bg-navy-50 text-navy-700",
  consistency: "border-amber-200 bg-amber-50 text-amber-800",
  transparency: "border-slate-300 bg-slate-50 text-slate-700",
};

export function CategoryChip({ category }: { category: string }) {
  return <span className={`chip ${CAT_STYLE[category] ?? ""}`}>{CATEGORY_LABEL[category] ?? category}</span>;
}

export function StatusChip({ status }: { status: string }) {
  const style = status === "retracted" ? "border-slate-300 text-slate-400 line-through" : "border-slate-300 text-slate-600";
  return <span className={`chip ${style}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function FactChip({ fact }: { fact: string }) {
  return fact === "fact"
    ? <span className="chip border-emerald-200 bg-emerald-50 text-emerald-800">確認された事実 Fact</span>
    : <span className="chip border-violet-200 bg-violet-50 text-violet-800">分析上の疑義 Analysis</span>;
}

export function Missing({ why = "原資料で空欄（記載なし）" }: { why?: string }) {
  return <span className="text-slate-400" title={why}>—</span>;
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card p-3">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="num mt-1 text-xl font-semibold text-navy-900">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}

export function Diff({ lines }: { lines: DiffLine[] }) {
  return (
    <div className="overflow-x-auto rounded border border-slate-200 bg-white font-mono text-xs leading-relaxed">
      {lines.map((l, i) => (
        <div
          key={i}
          className={
            l.op === "+" ? "bg-emerald-50 text-emerald-900" : l.op === "-" ? "bg-rose-50 text-rose-900" : "text-slate-600"
          }
        >
          <span className="inline-block w-6 select-none text-center text-slate-400">{l.op}</span>
          <span className="whitespace-pre-wrap">{l.text}</span>
        </div>
      ))}
    </div>
  );
}

export function FindingRow({ f }: { f: Finding }) {
  return (
    <li className="border-b border-slate-100 py-3 last:border-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <CategoryChip category={f.category} />
        <FactChip fact={f.factStatus} />
        <StatusChip status={f.status} />
        <span className="text-[11px] text-slate-400">{f.fiscalYears.join("・")}年度</span>
      </div>
      <Link href={`/findings/${f.id}/`} className="mt-1 block font-medium text-navy-800 hover:underline">{f.title}</Link>
      <div className="mt-0.5 text-xs text-slate-500">
        <Link href={`/programs/${f.programId}/`} className="hover:underline">{f.programName}</Link>（{f.ministry}）
      </div>
    </li>
  );
}
