import type { Metadata } from "next";
import { getComparison, getFindings, getPrograms, getSelection } from "@/lib/data";
import ProgramTable, { type ProgramRow } from "@/components/ProgramTable";

import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("/programs/", "事業一覧",
  "府省庁ごとに予算規模の大きい事業を選び、行政事業レビューシートの予算・執行額・成果指標を年度ごとに比較した一覧。");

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
        <h1 className="h-page">事業一覧</h1>
        <p className="mt-1 text-sm text-slate-600">選定ルール: {sel.rule}（母集団 {sel.universeSize.toLocaleString()}事業）。</p>
      </div>
      <ProgramTable rows={rows} years={ys} defaultYear={ys.find((y) => rows.some((r) => r.byFy[y]?.exec !== null && r.byFy[y]?.exec !== undefined)) ?? ys[0]} />
    </div>
  );
}
