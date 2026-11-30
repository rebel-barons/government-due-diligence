import { ShareButtons } from "@/components/Share";
import Link from "next/link";
import { getComparison, getDocuments, getFindings, getPrograms, REPO_URL } from "@/lib/data";
import { siteUrl } from "@/lib/seo";
import { TotalsChart, type TotalRow } from "@/components/charts";
import { FindingRow } from "@/components/ui";

const CAT_ORDER: Record<string, number> = { financial: 0, consistency: 1, transparency: 2 };

export default function Home() {
  const programs = getPrograms();
  const findings = getFindings().filter((f) => f.status !== "retracted");
  const docs = getDocuments();
  const reviewed = findings.filter((f) => f.status !== "unreviewed").length;
  const latest = docs.map((d) => d.lastCheckedAt).sort().at(-1) ?? "";
  const reviewYears = [...new Set(docs.map((d) => d.fiscalYear))].sort();
  const ministries = new Set(programs.map((p) => p.ministry).filter(Boolean)).size;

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
  const recent = [...findings]
    .sort(
      (a, b) =>
        b.updatedAt.localeCompare(a.updatedAt) ||
        (CAT_ORDER[a.category] ?? 9) - (CAT_ORDER[b.category] ?? 9) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 6);

  const facts: [string, string][] = [
    [programs.length.toLocaleString(), "分析した事業"],
    [ministries.toLocaleString(), "府省庁"],
    [reviewYears.length.toLocaleString(), `年度分のレビューシート(${reviewYears.join("・")})`],
    [findings.length.toLocaleString(), reviewed === 0 ? "検出事項(すべて確認前)" : `検出事項(うち確認済み ${reviewed})`],
  ];

  // Structured data for search engines (schema.org Dataset). Every number comes from the data above.
  const dataset = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "行政事業レビュー 検出事項データセット（政府デューデリジェンス）",
    description: `行政事業レビューシート（${reviewYears.join("・")}年度版）から府省庁ごとに予算規模の大きい${programs.length}事業を選び、予算・執行額・成果指標・文章を年度間で突き合わせた検出事項${findings.length}件。各検出事項に原典（ファイル・行・項目・SHA-256）を付けています。`,
    url: siteUrl("/"),
    ...(REPO_URL ? { sameAs: REPO_URL } : {}),
    creator: { "@type": "Organization", name: "Government Due Diligence（オープンソースプロジェクト）", url: REPO_URL || siteUrl("/") },
    isBasedOn: "https://rssystem.go.jp/",
    inLanguage: "ja",
    isAccessibleForFree: true,
    spatialCoverage: "日本",
    temporalCoverage: `${Math.min(...reviewYears)}/${Math.max(...reviewYears)}`,
    keywords: ["行政事業レビュー", "予算", "執行率", "補正予算", "成果指標", "デューデリジェンス"],
    ...(REPO_URL ? { distribution: [{ "@type": "DataDownload", encodingFormat: "application/zip", contentUrl: `${REPO_URL}/archive/refs/heads/main.zip` }] } : {}),
  };

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dataset).replace(/</g, "\\u003c") }} />
      <section className="border-b-[3px] border-double border-ink pb-12 pt-8 sm:pt-14">
        <p className="kicker">GOVERNMENT DUE DILIGENCE</p>
        <h1 className="mt-4 font-serif text-[clamp(2.25rem,6vw,4rem)] font-black leading-tight text-ink">
          すべての税金に、<br />
          <span className="hl">説明を。</span>
        </h1>
        <p className="mt-6 max-w-2xl text-[15px] leading-loose text-slate-700">
          企業の買収前に行う財務デューデリジェンスの手法で、国の行政事業レビューを年度ごとに突き合わせています。
          数字の計算はすべてプログラムで行い、検出事項には必ず原典を付けています。
        </p>
        <div className="mt-6"><ShareButtons title="すべての税金に、説明を。" /></div>
      </section>

      <div className="grid grid-cols-2 border-b border-ink sm:grid-cols-4">
        {facts.map(([v, l], i) => (
          <div
            key={l}
            className={[
              "border-rule py-5",
              i % 2 === 0 ? "border-r" : "pl-4",
              i === 3 ? "sm:border-r-0" : "sm:border-r",
              i === 0 ? "" : "sm:pl-4",
            ].join(" ")}
          >
            <div className="font-serif text-3xl font-bold tabular-nums text-ink sm:text-4xl">{v}</div>
            <div className="mt-1 text-xs text-slate-500">{l}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-right text-[11px] text-slate-400">原本の最終取得 {latest.slice(0, 10)} {latest.slice(11, 16)} UTC</p>

      <section className="mt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="h-section">最近の検出事項</h2>
          <Link href="/findings/" className="link text-xs">すべて見る({findings.length}件)</Link>
        </div>
        <p className="mt-1 text-[13px] text-slate-500">確認前の機械的な検出です。説明がつく場合も多く、不正を示すものではありません。</p>
        <ul className="mt-4">{recent.map((f) => <FindingRow key={f.id} f={f} />)}</ul>
      </section>

      <section className="card mt-12 pt-4">
        <h2 className="h-section">予算規模の推移</h2>
        <p className="mt-1 text-xs text-slate-500">
          分析対象{programs.length}事業の当初予算・補正予算の合計(各年度について最新のレビューシートの値)。空欄は合計に含めていません。
        </p>
        <TotalsChart rows={totals} />
        <p className="text-[11px] text-slate-400">各年度で値が記載されている事業数: {totals.map((t) => `${t.fy}年度 ${t.n}`).join(" / ")}</p>
      </section>
    </div>
  );
}
