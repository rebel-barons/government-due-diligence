import { ShareButtons } from "@/components/Share";
import type { Metadata } from "next";
import Link from "next/link";
import { getComparison, getDocuments, getFindings, getProgram, getPrograms, latestYear } from "@/lib/data";
import type { DocumentRecord, KPI, SourceRef } from "@/lib/types";
import { BudgetChart } from "@/components/charts";
import { clip, pageMeta } from "@/lib/seo";
import { Diff, FindingRow, Missing } from "@/components/ui";
import { m, pct, yenExact, yenShort } from "@/lib/format";

export function generateStaticParams() {
  return getPrograms().map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const p = getProgram(id);
  const n = getFindings().filter((f) => f.programId === id && f.status !== "retracted").length;
  const years = `${Math.min(...p.reviewYears)}〜${Math.max(...p.reviewYears)}`;
  return pageMeta(`/programs/${id}/`, p.name,
    clip(`${p.ministry}「${p.name}」の予算・執行額・成果指標を、行政事業レビューシート${years}年度版で突き合わせた結果。検出事項${n}件（原典つき）。`));
}

function Cite({ src, docs }: { src: SourceRef; docs: Map<string, DocumentRecord> }) {
  const d = docs.get(src.documentId + src.sha256);
  if (!d) return null;
  const r = src.records;
  return (
    <a href={d.sourceUrl} className="link text-[11px]" title={`${d.title} / SHA-256 ${d.sha256}`}>
      {d.documentId} 行{r.length === 1 ? r[0] : `${r[0]}–${r.at(-1)}`}
    </a>
  );
}

function Money({ v }: { v: number | null }) {
  return v === null ? <Missing /> : <span title={yenExact(v)}>{m(v)}</span>;
}

// "-", "--", "－", "ー" are placeholders for "no indicator entered" (same rule as compare.kpi_name).
const isPlaceholder = (s: string | null) => !s || /^[\s\-－ー―‐ｰ]*$/.test(s);

function kpiLabel(k: KPI) {
  return [k.indicator, k.goal, k.activity].find((s) => !isPlaceholder(s)) ?? "（名称なし）";
}

export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = getProgram(id);
  const c = getComparison(id);
  const docs = new Map(getDocuments().map((d) => [d.documentId + d.sha256, d]));
  const findings = getFindings().filter((f) => f.programId === id);
  const ly = latestYear(p);
  const s = p.sheets[ly];
  const years = p.reviewYears.map(String);
  const chart = c.financialSeries.map((f) => ({ fy: `${f.fiscalYear}`, budget: f.totalBudget, expenditure: f.completed ? f.expenditure : null, initial: f.initialBudget }));
  const rounding = c.restatements.filter((r) => !findings.some((f) => f.id === `con-restate-${id}-${r.fiscalYear}-${r.field}`));

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-slate-500">
          <Link href="/programs/" className="hover:underline">事業一覧</Link> / 予算事業ID <span className="num">{p.id}</span>
        </p>
        <h1 className="mt-1 font-serif text-2xl font-black leading-snug text-ink sm:text-3xl">{p.name}</h1>
        <p className="mt-1 text-sm text-slate-600">{s.ministry}{s.bureau ? ` / ${s.bureau}` : ""}　事業区分: {s.category ?? <Missing />}　主要経費: {s.majorExpense ?? <Missing />}</p>
        <div className="mt-4"><ShareButtons title={p.name} /></div>
      </div>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="card pt-4 pb-2 lg:col-span-2">
          <h2 className="h-section">事業概要（{ly}年度シート）</h2>
          <dl className="mt-2 space-y-3 text-sm">
            <div><dt className="text-xs text-slate-500">事業の目的</dt><dd className="whitespace-pre-wrap">{s.purpose ?? <Missing />}</dd></div>
            <div><dt className="text-xs text-slate-500">事業の概要</dt><dd className="whitespace-pre-wrap">{s.overview ?? <Missing />}</dd></div>
          </dl>
          <div className="mt-2"><Cite src={s.source} docs={docs} /></div>
        </div>
        <div className="card pt-4 pb-2 text-sm">
          <h2 className="h-section">事業期間</h2>
          <table className="tbl mt-2">
            <thead><tr><th>シート</th><th>開始</th><th>終了（予定）</th></tr></thead>
            <tbody>
              {c.schedule.map((x) => (
                <tr key={x.reviewYear}>
                  <td className="num">{x.reviewYear}</td>
                  <td className="num">{x.startYear ?? <Missing />}</td>
                  <td className="num">{x.endYear ?? (x.noEndPlanned ? "終了予定なし" : <Missing />)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-slate-500">実施方法: {s.methods.length ? s.methods.join("・") : <Missing />}</p>
          {s.overviewUrl && <p className="mt-1 text-xs"><a className="link" href={s.overviewUrl}>府省庁の事業概要ページ</a></p>}
        </div>
      </section>

      <section className="card pt-4 pb-2">
        <h2 className="h-section">予算・執行額の推移</h2>
        <BudgetChart rows={chart} />
        <div className="mt-3 overflow-x-auto">
          <table className="tbl">
            <thead>
              <tr>
                <th>年度</th><th className="r">当初予算</th><th className="r">補正予算</th><th className="r">前年度繰越</th><th className="r">予備費等</th>
                <th className="r">歳出予算現額</th><th className="r">執行額</th><th className="r">執行率</th><th className="r">未執行額</th><th className="r">翌年度要求額</th><th>出典</th>
              </tr>
            </thead>
            <tbody>
              {c.financialSeries.map((f) => (
                <tr key={f.fiscalYear}>
                  <td className="num">{f.fiscalYear}</td>
                  <td className="r num"><Money v={f.initialBudget} /></td>
                  <td className="r num"><Money v={f.supplementaryBudget} /></td>
                  <td className="r num"><Money v={f.carryoverFromPrevious} /></td>
                  <td className="r num"><Money v={f.reserveFunds} /></td>
                  <td className="r num"><Money v={f.totalBudget} /></td>
                  <td className="r num">{f.completed ? <Money v={f.expenditure} /> : <Missing why="年度途中のため未確定" />}</td>
                  <td className="r num">{pct(f.executionRate)}</td>
                  <td className="r num">{f.completed ? <Money v={f.unexecuted} /> : <Missing why="年度途中のため未確定" />}</td>
                  <td className="r num"><Money v={f.nextYearRequest} /></td>
                  <td className="whitespace-nowrap"><Cite src={f.source} docs={docs} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11px] text-slate-400">
          単位: 百万円（セルにカーソルを合わせると円単位の原データ）。各年度は最新のレビューシートの値。「—」は原資料で空欄。未執行額 = 歳出予算現額 − 執行額（翌年度繰越と不用額の内訳は本データにありません）。
        </p>
        {rounding.length > 0 && (
          <p className="mt-1 text-[11px] text-slate-400">
            表示精度の差: {rounding.map((r) => `${r.fiscalYear}年度 ${r.field}（${r.values.map((v) => `${v.reviewYear}年度シート ${yenShort(v.value)}`).join(" / ")}）`).join("、")}。古いシートが百万円単位に丸められた値のため、検出事項としては扱っていません。
          </p>
        )}
      </section>

      {findings.length > 0 && (
        <section className="card pt-4 pb-2">
          <h2 className="h-section">検出事項（{findings.length}件）</h2>
          <ul className="mt-1">{findings.map((f) => <FindingRow key={f.id} f={f} />)}</ul>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="h-section">説明の変遷</h2>
        <p className="text-xs text-slate-500">レビューシートの文章を年度間で比較（文単位の差分。<span className="text-rose-700">−</span> 削除 / <span className="text-emerald-700">+</span> 追加）。</p>
        {c.textChanges.filter((t) => t.changed).length === 0 && <p className="text-sm text-slate-500">3年度とも同一の記載です。</p>}
        {c.textChanges.map((t) =>
          t.changed ? (
            <details key={`${t.field}-${t.from}`} className="card pt-3 pb-2" open={t.similarity < 0.85}>
              <summary className="cursor-pointer text-sm">
                <span className="font-medium">{t.label}</span>　{t.from} → {t.to}年度シート
                <span className="ml-2 text-xs text-slate-500">+{t.added} / −{t.removed}文　類似度 {t.similarity.toFixed(2)}</span>
              </summary>
              <div className="mt-2"><Diff lines={t.lines} /></div>
            </details>
          ) : null,
        )}
      </section>

      <section className="card pt-4 pb-2">
        <h2 className="h-section">成果指標の変遷</h2>
        <div className="mt-2 space-y-4">
          {years.map((y) => {
            const ks = p.kpis[y].filter((k) => k.type !== "アクティビティ");
            return (
              <div key={y}>
                <h3 className="text-sm font-semibold text-navy-700">{y}年度シート（アウトプット・アウトカム {ks.length}件）</h3>
                {ks.length === 0 ? <p className="text-xs text-slate-500">記載なし</p> : (
                  <div className="overflow-x-auto">
                    <table className="tbl mt-1">
                      <thead><tr><th>種別</th><th>指標</th><th>単位</th><th>目標の種類</th><th>目標値（年度:値）</th><th>実績値（年度:値）</th><th>出典</th></tr></thead>
                      <tbody>
                        {ks.map((k, i) => (
                          <tr key={k.number + kpiLabel(k) + i}>
                            <td className="whitespace-nowrap text-xs">{k.type}{k.period ? `（${k.period}）` : ""}</td>
                            <td className="max-w-xs">{kpiLabel(k)}</td>
                            <td className="text-xs">{k.unit ?? <Missing />}</td>
                            <td className="text-xs">{k.goalType ?? <Missing />}</td>
                            <td className="num text-xs">{Object.entries(k.values.target ?? {}).map(([yy, v]) => `${yy}:${v.toLocaleString()}`).join(" ") || <Missing />}</td>
                            <td className="num text-xs">{Object.entries(k.values.actual ?? {}).map(([yy, v]) => `${yy}:${v.toLocaleString()}`).join(" ") || <Missing />}</td>
                            <td><Cite src={k.source} docs={docs} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="card pt-4 pb-2">
        <h2 className="h-section">支出先の変遷</h2>
        <div className="mt-2 grid gap-4 md:grid-cols-3">
          {years.map((y) => {
            const r = c.recipients[y];
            return (
              <div key={y}>
                <h3 className="text-sm font-semibold text-navy-700">{y}年度シート</h3>
                <p className="text-xs text-slate-500">
                  支出先 {r.recipientCount}者　合計 {yenShort(r.total)}　HHI {r.hhi ?? "—"}
                </p>
                {r.top.length === 0 ? <p className="mt-1 text-xs text-slate-500">支出先の記載なし</p> : (
                  <table className="tbl mt-1">
                    <tbody>
                      {r.top.slice(0, 8).map((t) => (
                        <tr key={t.name}><td className="text-xs">{t.name}</td><td className="r num text-xs">{pct(t.share)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-slate-400">シェアは同一シート内の支出先合計に対する比率。支出ブロックは階層構造（再委託等）のため、合計は事業の執行額と一致しません。HHI = シェア(%)の二乗和（10,000 = 1者に集中）。</p>
      </section>

      <section className="card pt-4 pb-2">
        <h2 className="h-section">原典資料</h2>
        <ul className="mt-2 space-y-1 text-xs">
          {[...new Set(Object.values(p.sheets).map((x) => x.source.documentId + x.source.sha256)
            .concat(c.financialSeries.map((f) => f.source.documentId + f.source.sha256)))]
            .map((k) => docs.get(k)).filter(Boolean).map((d) => (
              <li key={d!.documentId}><a className="link" href={d!.sourceUrl}>{d!.title}</a> <span className="num text-slate-400">sha256:{d!.sha256.slice(0, 12)}</span></li>
            ))}
        </ul>
      </section>
    </div>
  );
}
