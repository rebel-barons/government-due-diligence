import type { Metadata } from "next";

export const metadata: Metadata = { title: "About" };

const PRINCIPLES: [string, string][] = [
  ["Nonpartisan", "政治的立場に依存しません。対象事業は予算規模だけで機械的に選んでいます。"],
  ["Evidence-based", "すべての指摘に一次資料（ファイル・行・項目）を紐付けます。"],
  ["Reproducible", "原本・スクリプト・プロンプトを公開し、第三者が同じ結果を再現できます。"],
  ["Continuous", "資料を継続的に取得し、差分を記録します。"],
  ["Open", "データ、分析手法、変更履歴を公開します。"],
  ["Accountability", "公開資料から確認できない事項も、確認できないと明示します。"],
];

export default function AboutPage() {
  return (
    <article className="max-w-3xl space-y-6 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold text-navy-900">About</h1>
      <p className="text-lg font-semibold text-navy-800">Democratizing the ability to scrutinize government.</p>
      <p>
        Government Due Diligence（GDD）は、政府が公開する資料を継続的に収集・保存・構造化し、財務的・論理的・時系列的な整合性を検証するオープンソースプロジェクトです。
        単なる予算の可視化ではなく、民間企業に対する財務デューデリジェンスの手法──数字の推移、説明の一貫性、開示の十分性の確認──を政府に適用します。
      </p>
      <section className="rounded border-l-4 border-navy-700 bg-white p-4">
        <h2 className="h-section">党派性の完全な排除 Strictly nonpartisan</h2>
        <p className="mt-2">
          このプロジェクトは、左右いずれの立場にも、与党・野党のいずれにも与しません。特定の政党・政治家・政治団体を支持も批判もしません。
          関わるのは、ただ日本を良くしたいと考える人だけです。見るのは税金の使われ方と、その説明が筋の通ったものかどうか、それだけです。
        </p>
      </section>
      <section>
        <h2 className="h-section">基本原則 Principles</h2>
        <dl className="mt-2 grid gap-3 sm:grid-cols-2">
          {PRINCIPLES.map(([k, v]) => (
            <div key={k} className="card p-3"><dt className="font-semibold text-navy-800">{k}</dt><dd className="mt-1 text-slate-600">{v}</dd></div>
          ))}
        </dl>
      </section>
      <section>
        <h2 className="h-section">このサイトがしないこと</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>不正・違法性の認定</li>
          <li>政治家や政党の評価・ランキング</li>
          <li>公開資料にない数値の推測</li>
        </ul>
      </section>
      <p className="text-xs text-slate-500">出典：行政事業レビュー見える化サイト。本サイトは同サイトのデータを取得・加工して作成した独立のプロジェクトであり、政府機関とは関係ありません。</p>
    </article>
  );
}
