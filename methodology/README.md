# Methodology

公開版の方法論はサイトの /methodology（ソース: `app/methodology/page.tsx`）にあります。ここには再現に必要な要点だけを置きます。

- 取得元: `https://rssystem.go.jp/files/{year}/rs/{name}.zip`（`scripts/sources.py`）。ダウンロードページのJSバンドルから特定（2026-11-30）。
- 選定ルール: `data/manifests/selection.json` の `rule`。
- 判定ルールと閾値: `scripts/analyze.py` 冒頭の定数と各 `rule_*` 関数。
- AI判定: `prompts/text_change_review.md`（version 2。「」内は原文どおりであることを validate.py が確認）、キャッシュ `data/findings/ai/text_reviews.json`。
- 出典の行番号: CSV のヘッダーを除くデータ行（1始まり）。`scripts/rslib.read_rows` の `_record`。
