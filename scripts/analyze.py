"""Generate DD Findings from deterministic rules (+ cached AI text reviews).

Usage: python scripts/analyze.py

Inputs : data/programs/*.json, data/normalized/comparisons/*.json,
         data/findings/ai/text_reviews.json (AI semantic reviews, optional)
Outputs: data/findings/{findingId}.json

Numbers in findings come only from the extracted CSV values and from the
calculations shown in each Evidence item. The AI review is used only to decide
whether a text change is substantive and to draft explanations / questions.

Re-running is idempotent: createdAt is preserved, updatedAt changes only when
the finding content changes, and findings no longer produced by any rule are
kept with status "retracted" (never deleted).
"""
from __future__ import annotations

import hashlib
import json
import subprocess
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROGRAMS = ROOT / "data" / "programs"
COMPARE = ROOT / "data" / "normalized" / "comparisons"
FINDINGS = ROOT / "data" / "findings"
AI_REVIEWS = FINDINGS / "ai" / "text_reviews.json"
MANIFEST = ROOT / "data" / "manifests" / "documents.json"

FIELD_JA = {
    "initialBudget": "当初予算（一般会計・特別会計合計）",
    "supplementaryBudget": "補正予算（一般会計・特別会計合計）",
    "carryoverFromPrevious": "前年度から繰越し（一般会計・特別会計合計）",
    "reserveFunds": "予備費等（一般会計・特別会計合計）",
    "totalBudget": "計（一般会計・特別会計歳出予算現額合計）",
    "expenditure": "執行額（一般会計・特別会計合計）",
    "nextYearRequest": "翌年度要求額（一般会計・特別会計合計）",
}

LOW_EXEC_THRESHOLD = 70.0
REQUEST_SWING_PCT = 30.0
REQUEST_SWING_MIN_YEN = 100_000_000
TEXT_AI_SIMILARITY = 0.85


# ---------------------------------------------------------------- helpers
def yen(v: int | None) -> str:
    if v is None:
        return "（記載なし）"
    a = abs(v)
    if a >= 100_000_000:
        s = f"{v / 100_000_000:,.1f}億円"
    elif a >= 1_000_000:
        s = f"{v / 1_000_000:,.1f}百万円"
    else:
        s = f"{v:,}円"
    return s


_docs = {r["documentId"] + r["sha256"]: r for r in json.loads(MANIFEST.read_text(encoding="utf-8"))}
_commit_cache: dict[str, str | None] = {}


def commit_for(path: str) -> str | None:
    if path not in _commit_cache:
        try:
            out = subprocess.run(
                ["git", "log", "--diff-filter=A", "--format=%H", "-1", "--", path],
                cwd=ROOT, capture_output=True, text=True, timeout=30,
            ).stdout.strip()
        except Exception:
            out = ""
        _commit_cache[path] = out or None
    return _commit_cache[path]


def ev(source: dict, field: str, excerpt: str, fiscal_year: int | None = None,
       comparison: str | None = None, calculation: str | None = None) -> dict:
    doc = _docs[source["documentId"] + source["sha256"]]
    csv_name = doc["storagePath"].rsplit("/", 1)[-1].split("_", 1)[1].replace(".zip", ".csv")
    recs = source["records"]
    rows = f"第{recs[0]}行" if len(recs) == 1 else f"第{recs[0]}〜{recs[-1]}行" if recs == list(range(recs[0], recs[-1] + 1)) else "第" + "・".join(map(str, recs[:6])) + ("…" if len(recs) > 6 else "") + "行"
    return {
        "sourceUrl": doc["sourceUrl"],
        "documentId": doc["documentId"],
        "documentTitle": doc["title"],
        "documentSha256": doc["sha256"],
        "reviewYear": doc["fiscalYear"],
        "fiscalYear": fiscal_year,
        "location": f"{csv_name} {rows}（ヘッダー除くデータ行） 項目「{field}」",
        "records": recs,
        "field": field,
        "excerpt": excerpt,
        "comparison": comparison,
        "calculation": calculation,
        "commit": commit_for(doc["storagePath"]),
    }


def is_rounding(values: list[int | None]) -> bool:
    """Earlier figure is a 百万円-rounded version of the later precise one."""
    vs = [v for v in values if v is not None]
    if len(vs) != len(values) or len(vs) < 2:
        return False
    rounded = [v for v in vs if v % 1_000_000 == 0]
    precise = [v for v in vs if v % 1_000_000 != 0]
    if not rounded or not precise:
        return False
    return all(abs(r - p) < 1_000_000 for r in rounded for p in precise)


# ---------------------------------------------------------------- rules
def rule_low_execution(p, c):
    done = [s for s in c["financialSeries"] if s["completed"] and s["executionRate"] is not None]
    last3 = done[-3:]
    low = [s for s in last3 if s["executionRate"] < LOW_EXEC_THRESHOLD]
    if len(last3) < 3 or len(low) < 2:  # the title says "直近3年度"
        return []
    fy_now = max(s["fiscalYear"] for s in c["financialSeries"])
    cur = next((s for s in c["financialSeries"] if s["fiscalYear"] == fy_now), None)
    base = last3[-1]
    if cur is None or cur["initialBudget"] is None or base["initialBudget"] is None:
        return []
    budget_kept = cur["initialBudget"] >= base["initialBudget"]
    request_kept = cur["nextYearRequest"] is not None and cur["nextYearRequest"] >= cur["initialBudget"]
    if not (budget_kept or request_kept):
        return []
    evidence = []
    for s in last3:
        evidence.append(ev(s["source"], FIELD_JA["expenditure"] + " / " + FIELD_JA["totalBudget"],
                           f'{s["fiscalYear"]}年度 執行額 {s["expenditure"]:,}円 / 歳出予算現額 {s["totalBudget"]:,}円',
                           s["fiscalYear"], calculation=f'執行率 = {s["expenditure"]:,} ÷ {s["totalBudget"]:,} = {s["executionRate"]}%'))
    evidence.append(ev(cur["source"], FIELD_JA["initialBudget"] + " / " + FIELD_JA["nextYearRequest"],
                       f'{fy_now}年度 当初予算 {cur["initialBudget"]:,}円 / 翌年度要求額 {cur["nextYearRequest"]:,}円' if cur["nextYearRequest"] is not None else f'{fy_now}年度 当初予算 {cur["initialBudget"]:,}円 / 翌年度要求額 記載なし',
                       fy_now, comparison=f'{base["fiscalYear"]}年度 当初予算 {base["initialBudget"]:,}円'))
    rates = "、".join(f'{s["fiscalYear"]}年度 {s["executionRate"]}%' for s in last3)
    tail = []
    if budget_kept:
        tail.append(f'{fy_now}年度当初予算は{yen(cur["initialBudget"])}（{base["fiscalYear"]}年度 {yen(base["initialBudget"])}）')
    if request_kept:
        tail.append(f'{fy_now + 1}年度要求額は{yen(cur["nextYearRequest"])}')
    return [{
        "rule": "FIN-LOW-EXEC",
        "category": "financial",
        "subcategory": "執行率と予算規模 (Execution vs. Budget)",
        "title": f"直近3年度のうち2年度以上で執行率{LOW_EXEC_THRESHOLD:.0f}%未満、"
                 + ("当初予算は維持・増額" if budget_kept else "翌年度要求額は当初予算以上"),
        "summary": f"直近の決算年度の執行率は{rates}。{'。'.join(tail)}。",
        "fiscalYears": sorted({s["fiscalYear"] for s in last3} | {fy_now}),
        "evidence": evidence,
        "factStatus": "fact",
        "question": "執行率が低い状態が続く理由（翌年度繰越・不用の内訳を含む）と、それを踏まえた予算額・要求額の算定根拠を示してください。",
        "possibleExplanations": [
            "翌年度への繰越（事業の進捗による）で、資金自体は後年度に使われている可能性",
            "災害・保険・価格対策など、発動条件付きで予め枠を確保する性質の事業である可能性",
            "複数年度にわたる契約・工事で、単年度の執行率が低く出る可能性",
        ],
        "note": "このCSVの「執行額」には翌年度繰越額と不用額の区別がないため、未執行額の内訳は本データからは確認できません。",
    }]


def rule_supplementary_dependence(p, c):
    done = [s for s in c["financialSeries"] if s["completed"]]
    if not done:
        return []
    ini = sum(s["initialBudget"] or 0 for s in done)
    extra = sum((s["supplementaryBudget"] or 0) + (s["reserveFunds"] or 0) for s in done)
    if extra <= ini or extra < 1_000_000_000:
        return []
    evidence = [ev(s["source"], FIELD_JA["initialBudget"] + " / " + FIELD_JA["supplementaryBudget"] + " / " + FIELD_JA["reserveFunds"],
                   f'{s["fiscalYear"]}年度 当初 {yen(s["initialBudget"])}（{s["initialBudget"] if s["initialBudget"] is not None else "空欄"}） / 補正 {s["supplementaryBudget"] if s["supplementaryBudget"] is not None else "空欄"} / 予備費等 {s["reserveFunds"] if s["reserveFunds"] is not None else "空欄"}',
                   s["fiscalYear"]) for s in done]
    years = f'{done[0]["fiscalYear"]}〜{done[-1]["fiscalYear"]}年度'
    blank_ini = [s["fiscalYear"] for s in done if s["initialBudget"] is None]
    if len(blank_ini) == len(done):
        ini_text = "当初予算は全年度で空欄（記載なし）"
    elif blank_ini:
        ini_text = f"当初予算の合計は {yen(ini)}（うち{'・'.join(map(str, blank_ini))}年度は空欄）"
    else:
        ini_text = f"当初予算の合計は {yen(ini)}"
    return [{
        "rule": "FIN-SUPP-DEP",
        "category": "financial",
        "subcategory": "補正予算・予備費依存 (Supplementary Dependence)",
        "title": "補正予算・予備費等の合計が当初予算の合計を上回る",
        "summary": f"{years}について、{ini_text}。補正予算と予備費等の合計は {yen(extra)}。",
        "fiscalYears": [s["fiscalYear"] for s in done],
        "evidence": evidence + [{**ev({"documentId": evidence[-1]["documentId"], "sha256": evidence[-1]["documentSha256"], "records": sorted({r for e in evidence for r in e["records"]})}, evidence[-1]["field"], "", evidence[-1]["fiscalYear"]), "excerpt": f"合計: 当初 {ini:,}円 / 補正+予備費等 {extra:,}円",
                                  "calculation": f"Σ当初予算 = {ini:,}円、Σ(補正予算+予備費等) = {extra:,}円（空欄は0として合計）"}],
        "factStatus": "fact",
        "question": "当初予算ではなく補正予算・予備費で措置している理由と、事業の継続期間・終了判断の基準を示してください。",
        "possibleExplanations": [
            "物価・災害など年度途中の事情に対応する臨時的な事業である可能性",
            "当初予算編成時点では所要額を見積もれない性質の事業である可能性",
        ],
        "note": "合計では空欄（記載なし）を0として扱っています。空欄が「0円」を意味するかは原資料からは確認できません。",
    }]


def rule_restatement(p, c):
    out = []
    for r in c["restatements"]:
        vals = [v["value"] for v in r["values"]]
        if is_rounding(vals):
            continue
        field = FIELD_JA[r["field"]]
        evidence = [ev(v["source"], field, f'{v["reviewYear"]}年度シート: {v["value"]:,}円' if v["value"] is not None else f'{v["reviewYear"]}年度シート: 空欄', r["fiscalYear"]) for v in r["values"]]
        a, b = r["values"][0], r["values"][-1]
        diff = (b["value"] - a["value"]) if a["value"] is not None and b["value"] is not None else None
        if diff is not None:
            evidence[-1]["calculation"] = f'{b["value"]:,} − {a["value"]:,} = {diff:,}円'
        out.append({
            "rule": "CON-RESTATE",
            "category": "consistency",
            "subcategory": "過年度数値の変更 (Restated Figures)",
            "title": f"{r['fiscalYear']}年度の「{field.split('（')[0]}」がレビューシートの年度によって異なる",
            "summary": "同じ" + f"{r['fiscalYear']}年度の値が、" + "、".join(f'{v["reviewYear"]}年度シートでは{yen(v["value"])}' for v in r["values"]) + (f"（差 {diff:,}円）" if diff is not None else "") + "。",
            "fiscalYears": [r["fiscalYear"]],
            "evidence": evidence,
            "factStatus": "fact",
            "question": f"{r['fiscalYear']}年度の値が変更された理由（決算確定・集計範囲の変更・誤記訂正など）と、どちらが確定値かを示してください。",
            "possibleExplanations": ["決算の確定に伴う更新", "集計対象（会計・勘定）の範囲の見直し", "前年度シートの記載誤りの訂正"],
            "key": f'{r["fiscalYear"]}-{r["field"]}',
        })
    return out


def rule_end_year(p, c):
    out = []
    sch = c["schedule"]
    for a, b in zip(sch, sch[1:]):
        if (a["endYear"], a["noEndPlanned"]) == (b["endYear"], b["noEndPlanned"]):
            continue

        def desc(s, short=False):
            if s["endYear"] is not None and s["noEndPlanned"] and not short:
                return f'{s["endYear"]}年度（同じシートの「終了予定なし」欄もTRUE）'
            if s["endYear"] is not None:
                return f'{s["endYear"]}年度'
            return "「終了予定なし」" if s["noEndPlanned"] else "空欄"
        if a["endYear"] is not None and b["endYear"] is not None and b["endYear"] > a["endYear"]:
            kind = "延長"
        elif a["endYear"] is not None and b["endYear"] is None:
            kind = "削除"
        elif a["endYear"] is None and b["endYear"] is not None:
            kind = "新たに設定"
        else:
            kind = "変更"
        out.append({
            "rule": "CON-END-YEAR",
            "category": "consistency",
            "subcategory": "事業終了予定年度の変更 (Sunset Change)",
            "title": f"事業終了（予定）年度が{desc(a, True)}から{desc(b, True)}に{kind}",
            "summary": f'{a["reviewYear"]}年度シートでは事業終了（予定）年度が{desc(a)}、{b["reviewYear"]}年度シートでは{desc(b)}。',
            "fiscalYears": [a["reviewYear"], b["reviewYear"]],
            "evidence": [
                ev(a["source"], "事業終了（予定）年度 / 終了予定なし", f'{a["reviewYear"]}年度シート: {desc(a)}', a["reviewYear"]),
                ev(b["source"], "事業終了（予定）年度 / 終了予定なし", f'{b["reviewYear"]}年度シート: {desc(b)}', b["reviewYear"]),
            ],
            "factStatus": "fact",
            "question": "終了予定年度を変更した判断の根拠（当初の終了条件、効果検証の結果、延長の必要性）を示してください。",
            "possibleExplanations": ["政策判断による事業期間の延長・短縮", "制度改正・経済情勢の変化への対応", "記載方法の統一（空欄→明示など）"],
            "key": f'{a["reviewYear"]}-{b["reviewYear"]}',
        })
    return out


def rule_kpi_removed(p, c):
    out = []
    for k in c["kpiChanges"]:
        removed = [x for x in k["removed"] if x["type"] == "アウトカム"]
        if not removed:
            continue
        added = [x for x in k["added"] if x["type"] == "アウトカム"]
        evidence = [ev(x["source"], x["labelField"], f'{k["from"]}年度シート: {x["label"] or "（指標名・目標の記載なし）"}（{x["unit"] or "単位なし"}）', k["from"],
                       comparison=f'{k["to"]}年度シートに同名の成果指標なし') for x in removed]
        evidence += [ev(x["source"], x["labelField"], f'{k["to"]}年度シートで追加: {x["label"] or "（指標名・目標の記載なし）"}（{x["unit"] or "単位なし"}）', k["to"]) for x in added]
        out.append({
            "rule": "CON-KPI-REMOVED",
            "category": "consistency",
            "subcategory": "成果指標の削除・入替 (KPI Removal)",
            "title": f"成果指標（アウトカム）{len(removed)}件が{k['to']}年度シートで見当たらない",
            "summary": f"{k['from']}年度シートにあった成果指標{len(removed)}件が、{k['to']}年度シートに同じ名称で存在しない。同年度に追加された成果指標は{len(added)}件。",
            "fiscalYears": [k["from"], k["to"]],
            "evidence": evidence,
            "factStatus": "fact",
            "question": "削除された成果指標の最終実績と、削除・変更の理由、新しい指標との対応関係を示してください。",
            "possibleExplanations": ["指標の名称変更・統合（実質的に同じ指標）", "事業内容の見直しに伴う指標の再設定", "目標達成による指標の終了"],
            "note": "指標の同一性は「種別＋指標名」の一致で判定しています（全角・半角、空白、先頭の「・」、「※」以降の注記の違いは同じ指標とみなします）。それ以外で名称が変わると削除・追加として表示されます。",
            "key": f'{k["from"]}-{k["to"]}',
        })
    return out


def rule_kpi_target_changed(p, c):
    out = []
    for k in c["kpiChanges"]:
        ch = [t for t in k["targetChanges"] if "year" in t]
        gt = [t for t in k["targetChanges"] if "goalTypeFrom" in t]
        if not ch and not gt:
            continue
        evidence = []
        lines = []
        for t in ch:
            to = "削除（空欄）" if t["to"] is None else f'{t["to"]:g}'
            lines.append(f'「{t["kpi"]}」{t["year"]}年度目標 {t["from"]:g}→{to}{t["unit"] or ""}')
            evidence.append(ev(t["sourceFrom"], "目標値", f'{k["from"]}年度シート: {t["kpi"]} {t["year"]}年度目標 {t["from"]:g}{t["unit"] or ""}', t["year"]))
            evidence.append(ev(t["sourceTo"], "目標値", f'{k["to"]}年度シート: {t["kpi"]} {t["year"]}年度目標 {to}', t["year"]))
        for t in gt:
            lines.append(f'「{t["kpi"]}」成果目標の種類 {t["goalTypeFrom"] or "空欄"}→{t["goalTypeTo"] or "空欄"}')
            evidence.append(ev(t["sourceFrom"], "成果目標の種類", f'{k["from"]}年度シート: {t["goalTypeFrom"] or "空欄"}'))
            evidence.append(ev(t["sourceTo"], "成果目標の種類", f'{k["to"]}年度シート: {t["goalTypeTo"] or "空欄"}'))
        quant_to_qual = any(t["goalTypeFrom"] == "定量的" and t["goalTypeTo"] == "定性的" for t in gt)
        out.append({
            "rule": "CON-KPI-TARGET",
            "category": "consistency",
            "subcategory": "目標値の変更 (Target Revision)" if not quant_to_qual else "定量目標から定性目標へ (Quantitative → Qualitative)",
            "title": f"{k['to']}年度シートで同一年度の目標値・目標の種類が{len(lines)}件変更",
            "summary": "；".join(lines[:6]) + ("…" if len(lines) > 6 else "") + "。",
            "fiscalYears": sorted({k["from"], k["to"]} | {t["year"] for t in ch}),
            "evidence": evidence,
            "factStatus": "fact",
            "question": "同じ年度の目標値（または目標の種類）を変更した理由と、変更前の目標に対する実績評価を示してください。",
            "possibleExplanations": ["実績や環境変化を踏まえた目標の見直し", "上位計画（閣議決定等）の目標改定への追随", "単位・集計方法の変更"],
            "key": f'{k["from"]}-{k["to"]}',
        })
    return out


def rule_request_reason_missing(p, c):
    out = []
    for ry in sorted(p["financials"], key=int):
        e = next((x for x in p["financials"][ry] if x["fiscalYear"] == int(ry)), None)
        if not e or e["initialBudget"] in (None, 0) or e["nextYearRequest"] is None:
            continue
        chg = e["nextYearRequest"] - e["initialBudget"]
        pct = chg / e["initialBudget"] * 100
        if abs(pct) < REQUEST_SWING_PCT or abs(chg) < REQUEST_SWING_MIN_YEN or e["changeReason"]:
            continue
        out.append({
            "rule": "TRN-REASON-MISSING",
            "category": "transparency",
            "subcategory": "増減理由の記載不足 (Missing Explanation)",
            "title": f"{int(ry) + 1}年度要求額が{pct:+.0f}%変動しているが「主な増減理由」が空欄",
            "summary": f"{ry}年度シートで、{ry}年度当初予算 {yen(e['initialBudget'])} に対し{int(ry) + 1}年度要求額は {yen(e['nextYearRequest'])}（{pct:+.1f}%）。「主な増減理由」欄は空欄。",
            "fiscalYears": [int(ry), int(ry) + 1],
            "evidence": [ev(e["source"], FIELD_JA["initialBudget"] + " / " + FIELD_JA["nextYearRequest"] + " / 主な増減理由",
                            f"当初予算 {e['initialBudget']:,}円 / 翌年度要求額 {e['nextYearRequest']:,}円 / 主な増減理由: 空欄", int(ry),
                            calculation=f"({e['nextYearRequest']:,} − {e['initialBudget']:,}) ÷ {e['initialBudget']:,} = {pct:+.1f}%")],
            "factStatus": "fact",
            "question": "要求額が大きく増減した理由を示してください。",
            "possibleExplanations": ["増減理由が別資料（概算要求資料等）に記載されている可能性", "事項要求など金額未確定の要求である可能性"],
            "key": ry,
        })
    return out


def rule_no_recipients(p, c):
    ry = str(max(int(y) for y in p["recipients"]))
    done = [s for s in c["financialSeries"] if s["completed"]]
    last = done[-1] if done else None
    if p["recipients"][ry] or not last or not last["expenditure"]:
        return []
    return [{
        "rule": "TRN-NO-RECIPIENTS",
        "category": "transparency",
        "subcategory": "支出先情報の欠落 (Missing Payee Data)",
        "title": f"{ry}年度シートに支出先の記載がない",
        "summary": f"{last['fiscalYear']}年度の執行額は {yen(last['expenditure'])} だが、{ry}年度シートの支出先（5-1 支出情報）に該当事業の行がない。",
        "fiscalYears": [last["fiscalYear"], int(ry)],
        "evidence": [ev(last["source"], FIELD_JA["expenditure"], f"{last['fiscalYear']}年度 執行額 {last['expenditure']:,}円", last["fiscalYear"],
                        comparison=f"{ry}年度 5-1_支出先_支出情報.csv に予算事業ID {p['id']} の行なし")],
        "factStatus": "fact",
        "question": "資金の支出先（最終的な受取先を含む）を示してください。",
        "possibleExplanations": ["給付・交付金などで支出先の記載が様式上不要とされている可能性", "別の事業シートに支出先がまとめて記載されている可能性"],
    }]


def rule_missing_actuals(p, c):
    ry = str(max(int(y) for y in p["kpis"]))
    # Allow one year of statistical publication lag: the sheet for year N is
    # written during N, so actuals for N-1 may legitimately not exist yet.
    last_closed = int(ry) - 2
    missing = []
    for k in p["kpis"][ry]:
        if k["type"] != "アウトカム" or k["goalType"] == "定性的":
            continue
        tgt = k["values"].get("target", {})
        act = k["values"].get("actual", {})
        yrs = [int(y) for y in tgt if int(y) <= last_closed and y not in act]
        if yrs:
            missing.append((k, sorted(yrs)))
    if not missing:
        return []
    evidence = [ev(k["source"], "目標値 / 実績値", f'{k["indicator"] or k["goal"]}: 目標あり（{"・".join(map(str, yrs))}年度）・実績値空欄', yrs[-1]) for k, yrs in missing]
    return [{
        "rule": "TRN-ACTUAL-MISSING",
        "category": "transparency",
        "subcategory": "実績値の欠落 (Missing Actuals)",
        "title": f"目標年度を過ぎた定量的成果指標{len(missing)}件で実績値が空欄",
        "summary": f"{ry}年度シートで、{last_closed}年度以前に目標値がある定量的成果指標のうち{len(missing)}件に、その年度の実績値が記載されていない。",
        "fiscalYears": sorted({y for _, ys in missing for y in ys}),
        "evidence": evidence,
        "factStatus": "fact",
        "question": "実績値が未記載の理由（統計の公表時期など）と、判明している最新の実績を示してください。",
        "possibleExplanations": ["根拠統計の公表がシート作成時点より後である可能性", "長期アウトカムで中間年の実績を測定していない可能性"],
    }]


def rule_text_change(p, c, reviews):
    out = []
    for t in c["textChanges"]:
        if not t["changed"] or t["similarity"] >= TEXT_AI_SIMILARITY:
            continue
        key = f'{p["id"]}:{t["field"]}:{t["from"]}-{t["to"]}'
        r = reviews.get(key)
        if not r or r.get("inputSha256") != text_input_hash(p, t) or not r.get("substantive"):
            continue
        a, b = p["sheets"][str(t["from"])][t["field"]], p["sheets"][str(t["to"])][t["field"]]
        out.append({
            "rule": "CON-TEXT",
            "category": "consistency",
            "subcategory": f'{t["label"]}の変更 (Narrative Change)',
            "title": r["title"],
            "summary": r["summary"],
            "fiscalYears": [t["from"], t["to"]],
            "evidence": [
                ev(t["sourceFrom"], t["label"], (a or "（空欄）")[:400] + ("…" if a and len(a) > 400 else ""), t["from"]),
                ev(t["sourceTo"], t["label"], (b or "（空欄）")[:400] + ("…" if b and len(b) > 400 else ""), t["to"],
                   comparison=f'文字列類似度 {t["similarity"]}（difflib.SequenceMatcher）'),
            ],
            "factStatus": "analysis",
            "whyItMatters": r.get("whyItMatters"),
            "question": r["question"],
            "possibleExplanations": r.get("possibleExplanations", []),
            "ai": {"model": r["model"], "promptVersion": r["promptVersion"], "reviewedAt": r["reviewedAt"], "changeType": r.get("changeType")},
            "key": f'{t["field"]}-{t["from"]}-{t["to"]}',
        })
    return out


def text_input_hash(p, t) -> str:
    a, b = p["sheets"][str(t["from"])][t["field"]], p["sheets"][str(t["to"])][t["field"]]
    return hashlib.sha256(json.dumps([a, b], ensure_ascii=False).encode()).hexdigest()


RULES = [rule_low_execution, rule_supplementary_dependence, rule_restatement, rule_end_year,
         rule_kpi_removed, rule_kpi_target_changed, rule_request_reason_missing, rule_no_recipients,
         rule_missing_actuals]


def main() -> int:
    FINDINGS.mkdir(parents=True, exist_ok=True)
    reviews = {}
    if AI_REVIEWS.exists():
        reviews = {r["key"]: r for r in json.loads(AI_REVIEWS.read_text(encoding="utf-8"))}
    now = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
    produced: set[str] = set()
    for pp in sorted(PROGRAMS.glob("*.json"), key=lambda x: int(x.stem)):
        p = json.loads(pp.read_text(encoding="utf-8"))
        c = json.loads((COMPARE / pp.name).read_text(encoding="utf-8"))
        items = [f for rule in RULES for f in rule(p, c)] + rule_text_change(p, c, reviews)
        for f in items:
            fid = f"{f['rule'].lower()}-{p['id']}" + (f"-{f.pop('key')}" if "key" in f else "")
            body = {"id": fid, "programId": p["id"], "programName": p["name"], "ministry": p["ministry"], **f}
            body.setdefault("possibleExplanations", [])
            body["detection"] = {"method": "deterministic-rule" if f["rule"] != "CON-TEXT" else "deterministic-diff + ai-semantic-review",
                                 "script": "scripts/analyze.py"}
            write_finding(fid, body, now)
            produced.add(fid)
    retired = 0
    for fp in FINDINGS.glob("*.json"):
        if fp.stem in produced:
            continue
        old = json.loads(fp.read_text(encoding="utf-8"))
        if old.get("status") != "retracted":
            old["status"] = "retracted"
            old["retractionReason"] = "現行データ・現行ルールでは検出されなくなったため（自動判定）"
            old["updatedAt"] = now
            fp.write_text(json.dumps(old, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
            retired += 1
    print(f"findings produced={len(produced)} retracted_now={retired}")
    return 0


def write_finding(fid: str, body: dict, now: str) -> None:
    path = FINDINGS / f"{fid}.json"
    content_hash = hashlib.sha256(json.dumps(body, ensure_ascii=False, sort_keys=True).encode()).hexdigest()
    old = json.loads(path.read_text(encoding="utf-8")) if path.exists() else None
    status = "unreviewed"
    created = now
    updated = now
    if old:
        created = old["createdAt"]
        status = old["status"] if old["status"] != "retracted" else "unreviewed"
        updated = old["updatedAt"] if old.get("contentHash") == content_hash and old["status"] != "retracted" else now
    out = {**body, "status": status, "createdAt": created, "updatedAt": updated, "contentHash": content_hash}
    path.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    raise SystemExit(main())
