import type { Metadata } from "next";
import { getDocuments } from "@/lib/data";

export const metadata: Metadata = { title: "収集済み資料 Documents" };

export default function DocumentsPage() {
  const docs = [...getDocuments()].sort((a, b) => a.documentId.localeCompare(b.documentId, "ja", { numeric: true }) || a.version - b.version);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">収集済み資料 <span className="text-base font-normal text-slate-500">Documents</span></h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          取得した原本（ZIP）はそのまま保存し、上書きしません。同じURLの資料が更新された場合は新しい版として追加し、旧版も保持します（「版」列）。
          ハッシュ値（SHA-256）で原本の同一性を確認できます。
        </p>
      </div>
      <div className="card overflow-x-auto">
        <table className="tbl">
          <thead><tr><th>Document ID</th><th>版</th><th>資料名</th><th>年度</th><th>取得日時 (UTC)</th><th>配信元の更新日時</th><th className="r">サイズ</th><th>SHA-256</th></tr></thead>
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
