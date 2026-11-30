"use client";

import { useEffect, useState } from "react";

/** 共有リンク。外部スクリプトは読み込まない(リンクのみ)。 */
export function ShareButtons({ title }: { title: string }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(window.location.href.split("#")[0]), []);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(`${title} | 政府デューデリジェンス`);
  const links: [string, string][] = [
    ["X", `https://x.com/intent/post?text=${t}&url=${u}`],
    ["LINE", `https://social-plugins.line.me/lineit/share?url=${u}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["はてなブックマーク", `https://b.hatena.ne.jp/entry/panel/?url=${u}`],
  ];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* クリップボードが使えない環境では何もしない */
    }
  };
  const btn = "border border-rule bg-white px-3 py-1.5 text-xs text-slate-700 hover:border-navy-600 hover:text-navy-600";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-slate-500">共有</span>
      {links.map(([name, href]) => (
        <a key={name} href={url ? href : undefined} target="_blank" rel="noopener noreferrer" className={btn}>{name}</a>
      ))}
      <button type="button" onClick={copy} className={btn}>{copied ? "コピーしました" : "URLをコピー"}</button>
    </div>
  );
}
