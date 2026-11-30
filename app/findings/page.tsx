import type { Metadata } from "next";
import { getFindings } from "@/lib/data";
import FindingTable from "@/components/FindingTable";

export const metadata: Metadata = { title: "検出事項 Findings" };

export default function FindingsPage() {
  const rows = getFindings().map(({ id, title, category, subcategory, ministry, programId, programName, fiscalYears, status, factStatus }) =>
    ({ id, title, category, subcategory, ministry, programId, programName, fiscalYears, status, factStatus }));
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">検出事項 <span className="text-base font-normal text-slate-500">DD Findings</span></h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          公開資料から決定論的なルールで検出した確認事項です。「事実」は原資料の記載どうしを比較して確認できる変化、「分析」はAIによる文章比較を含む疑義です。
          いずれも不正の認定ではなく、すべて人によるレビュー前（未レビュー）の状態です。
        </p>
      </div>
      <FindingTable rows={rows} />
    </div>
  );
}
