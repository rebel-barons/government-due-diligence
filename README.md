# Government Due Diligence (GDD)

**Every yen deserves an explanation.** — すべての税金に、説明を。

公開サイト: https://rebel-barons.github.io/government-due-diligence/

政府が公開する資料を継続的に収集・保存・構造化し、財務的・論理的・時系列的な整合性を検証するオープンソースプロジェクトです。民間企業の財務デューデリジェンスの手法を、政府の公開資料に適用します。

> 検出事項（Findings）は公開資料から機械的に抽出した確認事項であり、不正や違法性を認定するものではありません。

**党派性の完全な排除。** このプロジェクトは、左右いずれの立場にも、与党・野党のいずれにも与しません。特定の政党・政治家・政治団体を支持も批判もしません。関わるのは、ただ日本を良くしたいと考える人だけです。

## MVP の範囲

| 項目 | 内容 |
|---|---|
| データソース | 行政事業レビュー見える化サイト（https://rssystem.go.jp/）の公開CSV 15種類 × 2024・2025・2026年度 = 45ファイル |
| 対象事業 | 45事業（23府省庁。政策所管府省庁ごとに予算規模上位2事業を機械的に選定） |
| 比較年度 | 財務 2021〜2026年度、文章・成果指標・支出先はレビューシート3年度分 |
| 検出事項 | 決定論的ルール9種＋AIによる文章比較1種（[方法論](app/methodology/page.tsx)） |

利用条件: 公共データ利用規約（第1.0版）。出典：行政事業レビュー見える化サイト。

## 起動方法

```bash
npm ci
npm run dev          # http://localhost:3000
npm run build        # 静的サイトを out/ に出力（Vercel にそのままデプロイ可能）
```

Python 3.12 / Node.js 22 以上を想定しています。

## データの取得と分析

```bash
pip install -r requirements.txt
python scripts/ingest.py       # 原本ZIPを取得（data/raw/ に保存、既存は上書きしない）
python scripts/normalize.py    # 母集団・選定・事業ごとの構造化データ（data/programs/）
python scripts/compare.py      # 年度間比較（data/normalized/comparisons/）
python scripts/ai_review.py export   # AIで判定すべき文章差分を書き出す（data/work/ai_queue.json）
python scripts/analyze.py      # 検出事項を生成（data/findings/）
python scripts/validate.py     # 原本ハッシュ・出典行・金額型の検証
python -m pytest tests -q
```

`npm run pipeline` で normalize → compare → analyze → validate をまとめて実行できます。

### AI の使い方

AIは「文章の変更が実質的か」の判定と、要約・考えられる説明・DD質問の下書きにだけ使います。数値は一切扱わせません。

- どの差分をAIに見せるかは文字列類似度（0.85未満）で決定論的に決まります。
- 判定結果は入力ハッシュとともに `data/findings/ai/text_reviews.json` に保存され、再分析ではモデルを呼びません。
- 判定の取り込み方法は2通りです。
  - Claude Code などで `data/work/ai_queue.json` を判定し、`python scripts/ai_review.py import <file>` で取り込む（MVPはこの方法）
  - `python scripts/ai_review.py api`（`ANTHROPIC_API_KEY` が必要、API利用料が発生します。CIでは実行しません）
- プロンプト: [`prompts/text_change_review.md`](prompts/text_change_review.md)

## データ構成

```
data/
├── raw/rs/{年度}/{sha256先頭12桁}_{ファイル名}.zip   原本（変更・上書きしない）
├── manifests/documents.json   資料ごとのメタデータ（URL・取得日時・SHA-256・利用条件・版）
├── manifests/selection.json   対象事業の選定ルールと結果
├── normalized/universe.json   母集団（3年度とも存在する4,807事業）
├── normalized/comparisons/    事業ごとの年度間比較
├── programs/{id}.json         事業ごとの構造化データ（金額は円単位の整数、空欄は null）
└── findings/{id}.json         検出事項（ai/ にAI判定のキャッシュ）
```

- 原本は Git で管理しています（約82MB）。量が増えた段階でオブジェクトストレージへ移し、`storagePath` を差し替える想定です。
- 出典の「行」は CSV のヘッダーを除くデータ行番号です（セル内改行があるためエディタの行番号とは一致しません）。
- 検出事項は削除しません。ルールに該当しなくなったものは `retracted` として理由とともに残ります。

## Git による履歴管理

- 資料の取得ごとに原本・マニフェストの差分をコミットします。検出事項の Evidence には、原本を追加したコミットのハッシュが入ります。
- 構造化データ・検出事項の変更履歴は Git の履歴そのものです。検出事項ページの「改訂履歴」はビルド時に `git log` から生成します。
- `.github/workflows/refresh-data.yml` は手動実行のみです（定期実行・自動公開・Issue自動起票は無効）。
- `.github/workflows/ci.yml` は分析を再実行し、コミット済みのデータと差分が出ないこと（再現性）を確認します。

## 制約・未解決事項

- 2023年度以前のレビューシート（旧データベース、様式が異なる）は未取り込みです。
- CSV の「執行額」には翌年度繰越と不用額の区別がないため、未執行額の内訳は分かりません。
- 成果指標の同一性は名称の完全一致で判定しているため、名称変更も削除・追加として検出されます。
- 予算書・決算書・会計検査院報告など、他の資料との突き合わせは未実装です。
- 全検出事項は人によるレビュー前（`unreviewed`）です。

## ライセンス

コードのライセンスは未設定です（公開前に決定）。データは出典の利用条件（PDL1.0）に従います。
