import Link from "next/link";
import type { DiffLine, Finding } from "@/lib/types";
import { CATEGORY_LABEL, STATUS_LABEL } from "@/lib/format";

const CAT_STYLE: Record<string, string> = {
  financial: "border-navy-600 bg-navy-600 text-white",
  consistency: "border-navy-600 text-navy-600",
  transparency: "border-slate-400 text-slate-600",
};

export function CategoryChip({ category }: { category: string }) {
  return <span className={`chip ${CAT_STYLE[category] ?? ""}`}>{CATEGORY_LABEL[category] ?? category}</span>;
}

export function StatusChip({ status }: { status: string }) {
  const style = status === "retracted" ? "border-slate-300 text-slate-400 line-through" : "border-transparent px-0 text-slate-500";
  return <span className={`chip ${style}`}>{STATUS_LABEL[status] ?? status}</span>;
}

export function FactChip({ fact }: { fact: string }) {
  return fact === "fact"
    ? <span className="chip border-transparent px-0 text-slate-500">確認された事実</span>
    : <span className="chip border-transparent px-0 text-slate-500">分析上の疑義</span>;
}

export function Missing({ why = "原資料で空欄（記載なし）" }: { why?: string }) {
  return <span className="text-slate-400" title={why}>—</span>;
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="card pt-3 pb-2">
      <div className="text-[11px] text-slate-500">{label}</div>
      <div className="num mt-1 text-xl font-semibold text-navy-900">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-slate-400">{sub}</div>}
    </div>
  );
}

export function Diff({ lines }: { lines: DiffLine[] }) {
  return (
    <div className="overflow-x-auto border border-rule bg-white font-mono text-xs leading-relaxed">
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
    <li className="grid gap-x-6 gap-y-2 border-t border-rule py-5 sm:grid-cols-[1fr_12rem]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <CategoryChip category={f.category} />
          <span className="text-xs text-slate-500">
            {f.ministry} ・ <Link href={`/programs/${f.programId}/`} className="hover:underline">{f.programName}</Link>
          </span>
        </div>
        <Link href={`/findings/${f.id}/`} className="mt-2 block font-serif text-lg font-bold leading-snug text-ink hover:text-navy-600">
          {f.title}
        </Link>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">{f.summary}</p>
      </div>
      <div className="text-xs leading-relaxed text-slate-500 sm:border-l sm:border-rule sm:pl-4">
        <div>対象 {f.fiscalYears.join("・")}年度</div>
        <div className="mt-1 flex flex-wrap gap-x-2">
          <FactChip fact={f.factStatus} />
          <StatusChip status={f.status} />
        </div>
      </div>
    </li>
  );
}
