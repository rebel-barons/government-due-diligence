import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { pageMeta, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMeta("/", null, "すべての税金に、説明を。行政事業レビューを年度ごとに突き合わせ、原典つきで検出事項を公開する独立のオープンソースプロジェクト。"),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
};

const NAV = [
  ["/programs/", "事業"],
  ["/findings/", "検出事項"],
  ["/documents/", "資料"],
  ["/methodology/", "方法論"],
  ["/about/", "この活動について"],
] as const;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@600;700;900&family=Noto+Sans+JP:wght@400;500;700&family=JetBrains+Mono:wght@400;600&display=swap"
        />
      </head>
      <body className="min-h-screen">
        <header className="border-b border-ink">
          <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-6 gap-y-2 px-4 pb-3 pt-4">
            <Link href="/" className="font-serif text-lg font-black tracking-wider text-ink">政府デューデリジェンス</Link>
            <nav className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-slate-500">
              {NAV.map(([href, label]) => (
                <Link key={href} href={href} className="hover:text-ink">{label}</Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <footer className="mt-16 border-t border-ink">
          <div className="mx-auto max-w-6xl space-y-1 px-4 pb-12 pt-6 text-xs leading-relaxed text-slate-500">
            <p>出典：行政事業レビュー見える化サイト（https://rssystem.go.jp/）。公共データ利用規約（第1.0版）に基づき、本サイトが取得・加工して作成。</p>
            <p>検出事項は公開資料から機械的に抽出した確認事項であり、不正や違法性を認定するものではありません。</p>
            <p>特定の政党・団体とは関係しない独立のオープンソースプロジェクトです。</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
