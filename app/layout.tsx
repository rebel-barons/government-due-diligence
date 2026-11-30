import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Government Due Diligence", template: "%s | Government Due Diligence" },
  description: "Every yen deserves an explanation. AIとオープンデータで、政府の予算・支出・説明を継続的に検証する。",
};

const NAV = [
  ["/programs/", "事業 Programs"],
  ["/findings/", "検出事項 Findings"],
  ["/documents/", "資料 Documents"],
  ["/methodology/", "方法論 Methodology"],
  ["/about/", "About"],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className="min-h-screen">
        <header className="border-b border-navy-800 bg-navy-900 text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="font-mono text-sm font-bold tracking-tight">GDD</span>
              <span className="text-sm font-semibold">Government Due Diligence</span>
            </Link>
            <nav className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-navy-100">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-white">{label}</Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="mt-12 border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl space-y-1 px-4 py-6 text-xs text-slate-500">
            <p>出典：行政事業レビュー見える化サイト（https://rssystem.go.jp/）。公共データ利用規約（第1.0版）に基づき、本サイトが取得・加工して作成。</p>
            <p>検出事項（Findings）は公開資料から機械的に抽出した確認事項であり、不正や違法性を認定するものではありません。</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
