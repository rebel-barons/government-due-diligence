import type { Metadata } from "next";
import { getSelection } from "@/lib/data";

export const metadata: Metadata = { title: "方法論 Methodology" };

const RULES: [string, string, string][] = [
  ["FIN-LOW-EXEC", "執行率と予算規模", "直近3決算年度のうち2年度以上で執行率（執行額÷歳出予算現額）が70%未満、かつ当年度当初予算が直近決算年度の当初予算以上、または翌年度要求額が当年度当初予算以上。"],
  ["FIN-SUPP-DEP", "補正予算・予備費依存", "決算済み年度の合計で、補正予算＋予備費等が当初予算を上回り、かつ10億円以上。空欄は0として合計し、その旨を明記。"],
  ["CON-RESTATE", "過年度数値の変更", "同じ年度・同じ項目の決算済みの値が、レビューシートの年度によって異なる。古いシートの値が百万円単位に丸められているだけの差（差が100万円未満）は除外し、事業ページに注記。"],
  ["CON-END-YEAR", "終了予定年度の変更", "事業終了（予定）年度または「終了予定なし」が、連続するシート間で変わった。"],
  ["CON-KPI-REMOVED", "成果指標の削除・入替", "前年度シートのアウトカム指標（種別＋指標名の完全一致）が翌年度シートにない。"],
  ["CON-KPI-TARGET", "目標値の変更", "同一指標・同一年度の目標値、または成果目標の種類（定量的／定性的）が、連続するシート間で変わった。"],
  ["CON-TEXT", "説明文の変更", "事業の目的・現状・課題・事業の概要の文字列類似度が0.85未満の変更を候補とし、AIが実質的な変更（対象・目的・手段・範囲・終了条件の変化）と判定したもの。"],
  ["TRN-REASON-MISSING", "増減理由の記載不足", "翌年度要求額が当年度当初予算から±30%以上かつ1億円以上変動しているのに「主な増減理由」が空欄。"],
  ["TRN-NO-RECIPIENTS", "支出先情報の欠落", "直近決算年度の執行額があるのに、最新シートの支出先（5-1）に該当事業の行がない。"],
  ["TRN-ACTUAL-MISSING", "実績値の欠落", "最新シートで、作成年度の2年前以前に目標値がある定量的アウトカム指標の実績値が空欄（統計公表の遅れを考慮し1年分は猶予）。"],
];

export default function MethodologyPage() {
  const sel = getSelection();
  return (
    <article className="max-w-3xl space-y-8 text-sm leading-relaxed">
      <h1 className="text-2xl font-bold text-navy-900">方法論 <span className="text-base font-normal text-slate-500">Methodology</span></h1>

      <section className="space-y-2">
        <h2 className="h-section">1. データ収集 Data collection</h2>
        <p>行政事業レビュー見える化サイト（https://rssystem.go.jp/）が公開するレビューシートのCSV（ZIP、15種類）を、2024・2025・2026年度の3年度分取得しています（計45ファイル）。配信URLはサイトのダウンロードページの実装から特定した <code className="num">https://rssystem.go.jp/files/&#123;年度&#125;/rs/&#123;ファイル名&#125;.zip</code> です。</p>
        <p>取得した原本はハッシュ値（SHA-256）付きで保存し、上書きしません。同じURLの内容が変わった場合は新しい版として追加し、旧版を残します。取得日時、配信元の更新日時、利用条件（公共データ利用規約 第1.0版）を資料ごとに記録しています。</p>
        <p>2023年度以前のレビューシート（行政改革推進本部事務局のデータベース）は様式が異なり、MVPでは対象外です。各シートには過去5年度分程度の予算・執行額が含まれるため、財務データは2021〜2026年度を比較できます。</p>
      </section>

      <section className="space-y-2">
        <h2 className="h-section">2. 対象事業の選定 Selection</h2>
        <p>{sel.rule}。母集団は{sel.universeSize.toLocaleString()}事業です。選定は予算規模だけで機械的に行い、検出事項の有無では選んでいません。</p>
        <p>予算事業IDは年度をまたいで同じ番号が使われています。IDが同じでも府省庁が異なる事業は、同一事業と確認できないため母集団から除外しています。</p>
      </section>

      <section className="space-y-2">
        <h2 className="h-section">3. データの扱い Data handling</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>金額は円単位の整数で保持します。空欄は「記載なし（null）」として扱い、0とは区別します。画面では「—」で表示します。</li>
          <li>当初予算・補正予算・前年度繰越・予備費等・歳出予算現額・執行額・翌年度要求額を別の項目として扱い、混同しません。</li>
          <li>各年度の値は、その年度を含む最新のレビューシートの値を使います。年度途中（シート作成年度）の執行額は未確定として扱います。</li>
          <li>出典の「行」は、CSVのヘッダーを除いたデータ行の番号（1始まり）です。1つのセルに改行を含む行があるため、テキストエディタの行番号とは一致しません。</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="h-section">4. 分析ルール Analysis rules</h2>
        <p>数値の計算はすべて決定論的なコード（scripts/compare.py・scripts/analyze.py）で行います。同じ入力からは常に同じ結果になります。</p>
        <div className="card overflow-x-auto">
          <table className="tbl">
            <thead><tr><th>ルール</th><th>内容</th><th>条件</th></tr></thead>
            <tbody>{RULES.map(([id, name, cond]) => <tr key={id}><td className="num whitespace-nowrap text-xs">{id}</td><td className="whitespace-nowrap">{name}</td><td className="text-xs">{cond}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2">
        <h2 className="h-section">5. AIの利用 Use of AI</h2>
        <p>AIを使うのは、説明文の変更が実質的か（言い回しの修正にすぎないか）の判定と、変更内容の要約・考えられる説明・DD質問の下書きだけです。AIに数値を推測・計算させることはありません。</p>
        <p>どの文章を比較するかは文字列類似度（決定論的）で決め、AIの判定結果は入力のハッシュ値とともに data/findings/ai/text_reviews.json に保存します。プロンプトは prompts/text_change_review.md で公開しています。MVPではClaude Code（claude-opus-5-5）によるバッチ分析で判定しました。</p>
      </section>

      <section className="space-y-2">
        <h2 className="h-section">6. 検出事項の位置づけ Status of findings</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>検出事項は不正や違法性の認定ではありません。「事実」（原資料の記載どうしの比較で確認できる変化）と「分析」（AIの判定を含む疑義）を区別して表示します。</li>
          <li>合理的な説明が考えられる場合は併記します。公開資料から確認できない点は「何が不明か」に明記します。</li>
          <li>ステータスは 未レビュー / 確認済み / 説明待ち / 解消 / 取り下げ の5段階です。現時点ではすべて人によるレビュー前です。</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="h-section">7. 制約 Limitations</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>CSVの「執行額」には翌年度繰越と不用額の区別がないため、未執行額の内訳は分かりません。</li>
          <li>成果指標の同一性は名称の完全一致で判定するため、名称の軽微な変更も削除・追加として検出されます。</li>
          <li>支出先は再委託などの階層構造を含むため、支出先の合計は事業の執行額と一致しません。</li>
          <li>対象は45事業・3年度分です。全事業・全年度を網羅していません。</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="h-section">8. 訂正方針 Corrections</h2>
        <p>検出事項は削除せず、誤りが分かった場合は内容を更新し、該当しなくなったものは「取り下げ」として理由とともに残します。変更はすべてGitの履歴に残り、各検出事項のページの「改訂履歴」から確認できます。誤りの指摘はリポジトリのIssue・Pull Requestで受け付けます。</p>
      </section>
    </article>
  );
}
