import type { Metadata } from "next";
import { getComparison, getFindings, getPrograms, getSelection } from "@/lib/data";
import ProgramTable, { type ProgramRow } from "@/components/ProgramTable";

export const metadata: Metadata = { title: "事業一覧 Programs" };

export default function ProgramsPage() {
  const findings = getFindings().filter((f) => f.status !== "retracted");
  const sel = getSelection();
  const years = new Set<number>();
  const rows: ProgramRow[] = getPrograms().map((p) => {
    const byFy: ProgramRow["byFy"] = {};
    for (const s of getComparison(p.id).financialSeries) {
      years.add(s.fiscalYear);
      byFy[s.fiscalYear] = { total: s.totalBudget, initial: s.initialBudget, change: s.initialBudgetChangePct, exec: s.executionRate };
    }
    return { id: p.id, name: p.name, ministry: p.ministry, findings: findings.filter((f) => f.programId === p.id).length, byFy };
  });
  const ys = [...years].sort((a, b) => b - a);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">事業一覧 <span className="text-base font-normal text-slate-500">Programs</span></h1>
        <p className="mt-1 text-sm text-slate-600">選定ルール: {sel.rule}（母集団 {sel.universeSize.toLocaleString()}事業）。</p>
      </div>
      <ProgramTable rows={rows} years={ys} defaultYear={ys.find((y) => rows.some((r) => r.byFy[y]?.exec !== null && r.byFy[y]?.exec !== undefined)) ?? ys[0]} />
    </div>
  );
}
