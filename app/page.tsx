import Link from "next/link";
import { getComparison, getDocuments, getFindings, getPrograms } from "@/lib/data";
import { TotalsChart, type TotalRow } from "@/components/charts";
import { FindingRow, Stat } from "@/components/ui";

export default function Home() {
  const programs = getPrograms();
  const findings = getFindings().filter((f) => f.status !== "retracted");
  const docs = getDocuments();
  const open = findings.filter((f) => f.status !== "resolved");
  const latest = docs.map((d) => d.lastCheckedAt).sort().at(-1) ?? "";
  const reviewYears = [...new Set(docs.map((d) => d.fiscalYear))].sort();

  const byFy = new Map<number, TotalRow>();
  for (const p of programs) {
    for (const s of getComparison(p.id).financialSeries) {
      const r = byFy.get(s.fiscalYear) ?? { fy: `${s.fiscalYear}`, initial: 0, supplementary: 0, n: 0 };
      if (s.initialBudget !== null || s.supplementaryBudget !== null) r.n += 1;
      r.initial += s.initialBudget ?? 0;
      r.supplementary += s.supplementaryBudget ?? 0;
      byFy.set(s.fiscalYear, r);
    }
  }
  const totals = [...byFy.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r);
  const fys = totals.map((t) => Number(t.fy));
  const recent = [...findings].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id)).slice(0, 8);

  return (
    <div className="space-y-8">
      <section className="border-b border-slate-200 pb-6">
        <p className="font-mono text-xs uppercase tracking-widest text-navy-400">Government Due Diligence</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-navy-900 sm:text-4xl">Every yen deserves an explanation.</h1>
        <p className="mt-1 text-lg text-navy-700">すべての税金に、説明を。</p>
        <p className="mt-3 max-w-2xl text-sm text-slate-600">
          AIとオープンデータで、政府の予算・支出・説明を継続的に検証する。民間企業の財務デューデリジェンスの手法を、政府の公開資料に適用します。
        </p>
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="収集済み資料 Documents" value={docs.length.toLocaleString()} sub="CSV（ZIP）原本" />
        <Stat label="分析対象事業 Programs" value={programs.length.toLocaleString()} />
        <Stat label="分析対象年度 Years" value={`${fys[0]}–${fys.at(-1)}`} sub={`レビューシート ${reviewYears.join("・")}年度`} />
        <Stat label="検出事項 Findings" value={findings.length.toLocaleString()} />
        <Stat label="未解決 Open" value={open.length.toLocaleString()} sub="未レビュー・説明待ち含む" />
        <Stat label="最新取得 Last fetched" value={latest.slice(0, 10)} sub={latest.slice(11, 16) + " UTC"} />
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="card p-4 lg:col-span-3">
          <h2 className="h-section">予算規模の推移 Budget trend</h2>
          <p className="mt-1 text-xs text-slate-500">
            分析対象{programs.length}事業の当初予算・補正予算の合計（各年度について最新のレビューシートの値）。空欄は合計に含めていません。
          </p>
          <TotalsChart rows={totals} />
          <p className="text-[11px] text-slate-400">各年度で値が記載されている事業数: {totals.map((t) => `${t.fy}年度 ${t.n}`).join(" / ")}</p>
        </section>
        <section className="card p-4 lg:col-span-2">
          <div className="flex items-baseline justify-between">
            <h2 className="h-section">最新の検出事項 Latest findings</h2>
            <Link href="/findings/" className="link text-xs">すべて見る</Link>
          </div>
          <ul className="mt-1">{recent.map((f) => <FindingRow key={f.id} f={f} />)}</ul>
        </section>
      </div>
    </div>
  );
}
