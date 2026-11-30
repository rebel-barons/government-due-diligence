import type { Metadata } from "next";
import Link from "next/link";
import { getFindings, gitLog, REPO_URL } from "@/lib/data";
import { CategoryChip, FactChip, StatusChip } from "@/components/ui";
import { shortDate, jaLabel } from "@/lib/format";
import { clip, pageMeta } from "@/lib/seo";
import { ShareButtons } from "@/components/Share";
import { Comments } from "@/components/Comments";

export function generateStaticParams() {
  return getFindings().map((f) => ({ id: f.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const f = getFindings().find((x) => x.id === id);
  if (!f) return { title: id };
  const status = f.status === "retracted" ? "（取り下げ）" : "";
  return pageMeta(`/findings/${f.id}/`, `${status}${f.programName}：${f.title}`, clip(`${status}${f.ministry}「${f.programName}」の検出事項。${f.summary}`));
}

const WHY: Record<string, string> = {
  "FIN-LOW-EXEC": "使われない予算が続いているのに同規模の予算が確保されている場合、予算額の算定根拠や、資金が実際にどこに残っているかを確認する必要があります。",
  "FIN-SUPP-DEP": "補正予算・予備費は当初予算より審議の機会が限られます。恒常的に補正で措置される事業は、当初予算での計上や終了判断の基準を確認する必要があります。",
  "CON-RESTATE": "過去の確定値がシートによって異なると、どの数字に基づいて評価・予算査定が行われたのかが分からなくなります。",
  "CON-END-YEAR": "終了予定年度は事業の見直しの約束です。変更や削除がある場合は、その判断の根拠が説明されるべきです。",
  "CON-KPI-REMOVED": "成果指標が入れ替わると、過去の目標に対する達成状況を経年で追えなくなります。",
  "CON-KPI-TARGET": "同じ年度の目標値が後から変わると、達成率の評価が変わります。変更理由と変更前の目標に対する実績が必要です。",
  "TRN-REASON-MISSING": "要求額の大きな増減は、予算査定上もっとも説明が求められる点です。",
  "TRN-NO-RECIPIENTS": "支出先が分からなければ、資金の流れを追跡できません。",
  "TRN-ACTUAL-MISSING": "目標年度を過ぎても実績がなければ、事業の効果を評価できません。",
};

export default async function FindingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = getFindings().find((x) => x.id === id)!;
  const history = gitLog(`data/findings/${id}.json`);
  const docs = [...new Map(f.evidence.map((e) => [e.documentId, e])).values()];
  const n = (i: number, t: string) => (
    <h2 className="flex items-baseline gap-2 text-base font-semibold text-navy-900">
      <span className="num text-xs text-navy-400">{i}.</span>{t}
    </h2>
  );

  return (
    <article className="max-w-4xl space-y-6">
      <div>
        <p className="text-xs text-slate-500"><Link href="/findings/" className="hover:underline">検出事項</Link> / <span className="num">{f.id}</span></p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <CategoryChip category={f.category} /><FactChip fact={f.factStatus} /><StatusChip status={f.status} />
          <span className="chip border-slate-200 text-slate-500">{jaLabel(f.subcategory)}</span>
        </div>
        <h1 className="mt-2 font-serif text-2xl font-black leading-snug text-ink sm:text-3xl">{f.title}</h1>
        <p className="mt-1 text-sm text-slate-600">
          <Link href={`/programs/${f.programId}/`} className="link">{f.programName}</Link>（{f.ministry}、予算事業ID {f.programId}）
        </p>
        <div className="mt-4"><ShareButtons title={f.title} /></div>
        {f.status === "retracted" && <p className="mt-2 rounded border border-slate-300 bg-slate-50 p-2 text-sm">取り下げ: {f.retractionReason}</p>}
      </div>

      <section>{n(1, "何が変わったか")}<p className="mt-2 text-sm leading-relaxed">{f.summary}</p></section>

      <section>
        {n(2, "根拠は何を示しているか")}
        <div className="mt-2 space-y-2">
          {f.evidence.map((e, i) => (
            <div key={i} className="card pt-3 pb-2 text-sm">
              <div className="whitespace-pre-wrap font-mono text-xs text-slate-800">{e.excerpt}</div>
              {e.calculation && <div className="mt-1 text-xs text-navy-700">計算: <span className="num">{e.calculation}</span></div>}
              {e.comparison && <div className="mt-1 text-xs text-slate-600">比較: {e.comparison}</div>}
              <div className="mt-1 text-[11px] text-slate-500">
                <a href={e.sourceUrl} className="link">{e.documentTitle}</a>　{e.location}
                {e.commit && <>　commit <span className="num">{REPO_URL ? <a className="link" href={`${REPO_URL}/commit/${e.commit}`}>{e.commit.slice(0, 7)}</a> : e.commit.slice(0, 7)}</span></>}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        {n(3, "なぜ重要か")}
        <p className="mt-2 text-sm">{f.whyItMatters ?? WHY[f.rule]}</p>
      </section>

      <section>
        {n(4, "何が不明か")}
        {f.note && <p className="mt-2 text-sm">{f.note}</p>}
        <p className="mt-2 text-sm text-slate-600">公開資料からは理由が確認できません。考えられる合理的な説明（未検証）:</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{f.possibleExplanations.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section>
        {n(5, "DD質問")}
        <blockquote className="mt-2 border-l-4 border-navy-600 bg-white p-3 text-sm">{f.question}</blockquote>
      </section>

      <section>
        {n(6, "原典資料")}
        <ul className="mt-2 space-y-1 text-sm">
          {docs.map((e) => (
            <li key={e.documentId}><a href={e.sourceUrl} className="link">{e.documentTitle}</a> <span className="num text-[11px] text-slate-400">sha256:{e.documentSha256.slice(0, 16)}</span></li>
          ))}
        </ul>
      </section>

      <section>
        {n(7, "改訂履歴")}
        <ul className="mt-2 space-y-1 text-xs text-slate-600">
          <li>作成 {shortDate(f.createdAt)}　最終更新 {shortDate(f.updatedAt)}　検出方法: {f.detection.method}（{f.detection.script}{f.ai ? `、AI: ${f.ai.model} / ${f.ai.promptVersion}` : ""}）</li>
          {history.map((h) => (
            <li key={h.hash}><span className="num">{REPO_URL ? <a className="link" href={`${REPO_URL}/commit/${h.hash}`}>{h.hash.slice(0, 7)}</a> : h.hash.slice(0, 7)}</span> {shortDate(h.date)} {h.subject}</li>
          ))}
          {history.length === 0 && <li>Git履歴はこのビルド環境では取得できませんでした。リポジトリの data/findings/{f.id}.json の履歴を参照してください。</li>}
        </ul>
      </section>

      <Comments term={f.id} />
    </article>
  );
}
