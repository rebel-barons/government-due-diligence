"use client";

import { useEffect, useRef } from "react";
import { GISCUS } from "@/lib/site";

/** 正確性の指摘専用のコメント欄(giscus / GitHub Discussions)。検出事項IDごとにスレッドを分ける。 */
export function Comments({ term }: { term: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !GISCUS.categoryId) return;
    el.innerHTML = "";
    const s = document.createElement("script");
    s.src = "https://giscus.app/client.js";
    s.async = true;
    s.crossOrigin = "anonymous";
    const attrs: Record<string, string> = {
      "data-repo": GISCUS.repo,
      "data-repo-id": GISCUS.repoId,
      "data-category": GISCUS.category,
      "data-category-id": GISCUS.categoryId,
      "data-mapping": "specific",
      "data-term": term,
      "data-strict": "1",
      "data-reactions-enabled": "0",
      "data-emit-metadata": "0",
      "data-input-position": "top",
      "data-theme": "light",
      "data-lang": "ja",
      "data-loading": "lazy",
    };
    for (const [k, v] of Object.entries(attrs)) s.setAttribute(k, v);
    el.appendChild(s);
  }, [term]);

  if (!GISCUS.categoryId) return null;
  return (
    <section className="border-t border-ink pt-4">
      <h2 className="h-section">内容の正確性についての指摘</h2>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">
        原典との食い違い(数字・年度・項目の読み違いなど)の指摘に限ります。政策・政党・個人への意見は削除します。
        書き込みには GitHub アカウントが必要です。指摘が正しかった場合は検出事項を修正または取り下げ、改訂履歴に記録します。
      </p>
      <div ref={ref} className="mt-4" />
    </section>
  );
}
