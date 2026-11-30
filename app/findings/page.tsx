import { jaLabel } from "@/lib/format";
import type { Metadata } from "next";
import { getFindings } from "@/lib/data";
import FindingTable from "@/components/FindingTable";

import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("/findings/", "検出事項",
  "行政事業レビューシートを年度ごとに突き合わせて見つかった検出事項の一覧。執行率、補正予算への依存、過去の数値の食い違い、成果指標の入れ替えなど。すべて原典（ファイル・行・項目）つき。");

export default function FindingsPage() {
  const rows = getFindings().map(({ id, title, category, subcategory, ministry, programId, programName, fiscalYears, status, factStatus }) =>
    ({ id, title, category, subcategory: jaLabel(subcategory), ministry, programId, programName, fiscalYears, status, factStatus }));
  return (
    <div className="space-y-4">
      <div>
        <h1 className="h-page">検出事項</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          公開資料から決定論的なルールで検出した確認事項です。「事実」は原資料の記載どうしを比較して確認できる変化、「分析」はAIによる文章比較を含む疑義です。
          いずれも不正の認定ではなく、すべて人によるレビュー前（未レビュー）の状態です。
        </p>
      </div>
      <FindingTable rows={rows} />
    </div>
  );
}
