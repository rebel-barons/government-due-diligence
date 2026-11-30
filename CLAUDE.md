# CLAUDE.md — Government Due Diligence

独立のオープンソースプロジェクト。特定の企業・団体とは関係しない。

## 守ること
- 党派性を完全に排除する。左右・与野党のどちらにも与さず、政党・政治家・政治団体を支持も批判もしない。ただ日本を良くしたい人のためのプロジェクト。文言・選定・ルールに政治的な色を持ち込まない。
- 架空のデータを実データとして表示しない。検出事項の件数を満たすために疑義を作らない。
- 原本（data/raw）は変更・上書き・削除しない。更新は新しい版として追加する（scripts/ingest.py）。
- 金額は円単位の整数。空欄は null で、0 と混同しない。画面では「—」。
- 数値の計算は決定論的なコード（compare.py / analyze.py）で行う。AIに数値を推測・計算させない。
- AIは文章差分の判定と下書きだけ（scripts/ai_review.py、prompts/）。判定は入力ハッシュつきでキャッシュする。
- すべての検出事項に原典（documentId・SHA-256・データ行・項目・原文）を付ける。validate.py が 0 エラーであること。
- 検出事項は削除しない。該当しなくなったら retracted として理由を残す。
- APIキー・認証情報をコミットしない。外部公開・課金を伴う操作・Public リポジトリ作成は事前に確認する。

## 手順
1. `python scripts/ingest.py` → 原本とマニフェストをコミット
2. `npm run pipeline`（normalize → compare → analyze → validate）
3. 文章差分のAI判定が未処理なら `python scripts/ai_review.py export` → 判定 → `import`
4. `python -m pytest tests -q` と `npx tsc --noEmit` と `npm run build`
5. 生成データをコミット（CIは再実行して差分が出ないことを確認する）
