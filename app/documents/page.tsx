import type { Metadata } from "next";
import { getDocuments } from "@/lib/data";

import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta("/documents/", "収集済み資料",
  "取得した行政事業レビューの原本（CSVのZIP）の一覧。取得元URL、取得日時、SHA-256 を記録し、原本は変更せずに保存しています。");

export default function DocumentsPage() {
  const docs = [...getDocuments()].sort((a, b) => a.documentId.localeCompare(b.documentId, "ja", { numeric: true }) || a.version - b.version);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="h-page">収集済み資料</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          取得した原本（ZIP）はそのまま保存し、上書きしません。同じURLの資料が更新された場合は新しい版として追加し、旧版も保持します（「版」列）。
          ハッシュ値（SHA-256）で原本の同一性を確認できます。
        </p>
      </div>
      <ul className="border-b border-rule sm:hidden">
        {docs.map((d) => (
          <li key={d.documentId + d.sha256} className="border-t border-rule py-3 text-xs">
            <a className="link text-sm" href={d.sourceUrl}>{d.title}</a>
            <div className="mt-1 text-slate-500">
              <span className="num">{d.documentId}</span> ・ 第{d.version}版 ・ {(d.bytes / 1024).toLocaleString("ja-JP", { maximumFractionDigits: 0 })} KB ・ 取得 <span className="num">{d.retrievedAt.replace("T", " ").slice(0, 16)}</span> UTC
            </div>
            <div className="num mt-1 break-all text-[11px] text-slate-400">SHA-256 {d.sha256}</div>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto border-t border-ink sm:block">
        <table className="tbl">
          <thead><tr><th>資料ID</th><th>版</th><th>資料名</th><th>年度</th><th>取得日時 (UTC)</th><th>配信元の更新日時</th><th className="r">サイズ</th><th>SHA-256</th></tr></thead>
          <tbody>
            {docs.map((d) => (
              <tr key={d.documentId + d.sha256}>
                <td className="num whitespace-nowrap text-xs">{d.documentId}</td>
                <td className="num text-xs">v{d.version}{d.supersedes ? `（前版 ${d.supersedes.slice(0, 8)}）` : ""}</td>
                <td className="text-xs"><a className="link" href={d.sourceUrl}>{d.title}</a></td>
                <td className="num text-xs">{d.fiscalYear}</td>
                <td className="num whitespace-nowrap text-xs">{d.retrievedAt.replace("T", " ").slice(0, 16)}</td>
                <td className="whitespace-nowrap text-xs">{d.upstreamLastModified ?? "—"}</td>
                <td className="r num text-xs">{(d.bytes / 1024).toLocaleString("ja-JP", { maximumFractionDigits: 0 })} KB</td>
                <td className="num text-[11px] text-slate-500" title={d.sha256}>{d.sha256.slice(0, 16)}…</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">利用条件: {docs[0]?.license}。公表日は配信元に記載がないため空欄（配信元サーバーの更新日時を併記）。</p>
    </div>
  );
}
