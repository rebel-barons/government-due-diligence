"""Normalize RS CSVs into per-program JSON for the selected programs.

Usage: python scripts/normalize.py [--per-ministry 2]

Selection rule (deterministic, documented in methodology/selection.md):
  1. Universe = 予算事業ID present in the 1-2 事業概要 sheet of every review
     year (2024, 2025, 2026) with the same 府省庁 in each year.
  2. Size metric = FY2024 歳出予算現額（計）as reported in the latest review
     year's 2-1 sheet.
  3. For each 政策所管府省庁 (latest year), take the top N programs by the
     metric (default N=2). Programs with a missing metric are not ranked.

Outputs:
  data/normalized/universe.json   all universe programs with the size metric
  data/manifests/selection.json   rule + selected ids
  data/programs/{id}.json         full extraction for each selected program
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import sources  # noqa: E402
from rslib import ROOT, clean, latest_documents, read_rows, to_bool, to_int, to_num  # noqa: E402

YEARS = sources.REVIEW_YEARS
LATEST = max(YEARS)
METRIC_FY = 2024
OUT_PROGRAMS = ROOT / "data" / "programs"


def src(doc: dict, *records: int) -> dict:
    return {
        "documentId": doc["documentId"],
        "sha256": doc["sha256"],
        "records": sorted(set(records)),
    }


def by_id(rows: list[dict]) -> dict[str, list[dict]]:
    out: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        out[r["予算事業ID"]].append(r)
    return out


def sheet_summary(rows: list[dict], doc: dict) -> dict:
    r = rows[0]
    return {
        "name": clean(r["事業名"]),
        "ministry": clean(r["府省庁"]),
        "policyMinistry": clean(r["政策所管府省庁"]),
        "bureau": " / ".join(x for x in (clean(r[k]) for k in ("局・庁", "部", "課", "室")) if x) or None,
        "purpose": clean(r["事業の目的"]),
        "issues": clean(r["現状・課題"]),
        "overview": clean(r["事業の概要"]),
        "overviewUrl": clean(r["事業概要URL"]),
        "category": clean(r["事業区分"]),
        "startYear": to_int(r["事業開始年度"]),
        "startYearUnknown": to_bool(r["開始年度不明"]),
        "endYear": to_int(r["事業終了（予定）年度"]),
        "noEndPlanned": to_bool(r["終了予定なし"]),
        "majorExpense": clean(r["主要経費"]),
        "methods": [k.split("ー", 1)[1] for k in r if k.startswith("実施方法ー") and to_bool(r[k])],
        "note": clean(r["備考"]),
        "source": src(doc, *(x["_record"] for x in rows)),
    }


FIN = {
    "initialBudget": "当初予算（一般会計・特別会計合計）",
    "supplementaryBudget": "補正予算（一般会計・特別会計合計）",
    "carryoverFromPrevious": "前年度から繰越し（一般会計・特別会計合計）",
    "reserveFunds": "予備費等（一般会計・特別会計合計）",
    "totalBudget": "計（一般会計・特別会計歳出予算現額合計）",
    "expenditure": "執行額（一般会計・特別会計合計）",
    "nextYearRequest": "翌年度要求額（一般会計・特別会計合計）",
}


def financials(rows: list[dict], doc: dict) -> list[dict]:
    """One entry per 予算年度. The 合計 columns repeat on every account row;
    we take the first row and cite every row of that 予算年度."""
    groups: dict[int, list[dict]] = defaultdict(list)
    for r in rows:
        groups[int(r["予算年度"])].append(r)
    out = []
    for fy in sorted(groups):
        g = groups[fy]
        r = g[0]
        entry = {"fiscalYear": fy}
        for key, col in FIN.items():
            entry[key] = to_int(r[col])
        entry["executionRateReported"] = to_num(r["執行率"])
        entry["changeReason"] = clean(r["主な増減理由"])
        entry["remarks"] = clean(r["その他特記事項"])
        entry["accounts"] = sorted({" ".join(x for x in (clean(a["会計"]), clean(a["勘定"])) if x) for a in g if clean(a["会計"])})
        entry["source"] = src(doc, *(a["_record"] for a in g))
        out.append(entry)
    return out


def kpis(rows: list[dict], doc: dict) -> list[dict]:
    groups: dict[str, list[dict]] = defaultdict(list)
    order: list[str] = []
    for r in rows:
        # One outcome number can carry several indicators (4 rows each:
        # 目標年度/目標値/実績値/達成率), so group by number, indicator AND goal
        # (a placeholder indicator "-" can repeat under different goals).
        n = (r["アクティビティ・アウトプット・アウトカムの番号"], r["活動指標／成果指標"],
             r.get("活動目標／成果目標", r.get("アクティビティ／活動目標／成果目標")))
        if n not in groups:
            order.append(n)
        groups[n].append(r)
    out = []
    for n in order:
        g = groups[n]
        r = g[0]
        goal = r.get("活動目標／成果目標")
        activity = r.get("アクティビティの内容")
        goal_field = "活動目標／成果目標"
        if "アクティビティ／活動目標／成果目標" in r:  # 2024/2025 layout
            goal_field = "アクティビティ／活動目標／成果目標"
            merged = r["アクティビティ／活動目標／成果目標"]
            if r["種別（アクティビティ・アウトプット・アウトカム）"] == "アクティビティ":
                activity, goal = merged, None
            else:
                activity, goal = None, merged
        values: dict[str, dict[str, float]] = {}
        for row in g:
            kind = {"目標年度": "targetYear", "目標値": "target", "実績値": "actual", "達成率": "achievement"}.get(
                row["目標年度／目標値／実績値／達成率"]
            )
            if not kind:
                continue
            vals = {k: to_num(v) for k, v in row.items() if k.isdigit() and to_num(v) is not None}
            if vals:
                values[kind] = vals
        out.append({
            "number": n[0],
            "type": clean(r["種別（アクティビティ・アウトプット・アウトカム）"]),
            # 2024 sheets say "3.長期", later ones "長期": strip the ordinal prefix
            "period": re.sub(r"^\d+\.", "", clean(r["アウトカムの期間"]) or "") or None,
            "goalType": clean(r["成果目標の種類"]),
            "activity": clean(activity),
            "goal": clean(goal),
            "goalField": goal_field,
            "indicator": clean(r["活動指標／成果指標"]),
            "unit": clean(r["単位"]),
            "direction": clean(r["改善の上向き／下向き"]),
            "dataSource": clean(r["成果実績及び目標値の根拠として用いた統計・データ名（出典）"]),
            "qualitativeReason": clean(r["定性的なアウトカム目標を設定している理由"]),
            "qualitativeResult": clean(r["定性的なアウトカムに関する成果実績"]),
            "values": values,
            "source": src(doc, *(x["_record"] for x in g)),
        })
    return out


def recipients(rows: list[dict], doc: dict) -> list[dict]:
    out = []
    for r in rows:
        name = clean(r["支出先名"])
        if not name and not clean(r["支出先ブロック名"]):
            continue
        out.append({
            "block": clean(r["支出先ブロック番号"]),
            "blockName": clean(r["支出先ブロック名"]),
            "role": clean(r["事業を行う上での役割"]),
            "blockTotal": to_int(r["ブロックの合計支出額"]),
            "name": name,
            "corporateNumber": clean(r["法人番号"]),
            "isOther": to_bool(r["その他支出先"]),
            "recipientTotal": to_int(r["支出先の合計支出額"]),
            "contractSummary": clean(r["契約概要"]),
            "amount": to_int(r["金額"]),
            "contractMethod": clean(r["契約方式等"]),
            "bidders": to_int(r["入札者数"]) if (r["入札者数"] or "").strip().isdigit() else None,
            "winRate": to_num(r["落札率（％）"]),
            "source": src(doc, r["_record"]),
        })
    return out


INSPECT = {
    "selfCheck": "事業所管部局による点検・改善ー点検結果",
    "improvementDirection": "事業所管部局による点検・改善ー改善の方向性",
    "externalReviewTarget": "外部有識者による点検ー点検対象",
    "externalReviewFinding": "外部有識者による点検ー所見",
    "teamFinding": "行政事業レビュー推進チームの所見",
    "teamFindingDetail": "行政事業レビュー推進チームの所見の詳細",
    "reflection": "所見を踏まえた改善点／概算要求における反映状況",
    "reflectionDetail": "所見を踏まえた改善点／概算要求における反映状況の詳細",
}


def inspection(rows: list[dict], doc: dict) -> dict:
    r = rows[0]
    out = {k: clean(r.get(c)) for k, c in INSPECT.items()}
    out["reflectedAmountGeneral"] = to_int(r.get("反映額（一般会計）"))
    out["source"] = src(doc, *(x["_record"] for x in rows))
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--per-ministry", type=int, default=2)
    args = ap.parse_args()

    docs = latest_documents()
    d = lambda code, y: docs[sources.document_id(code, y)]  # noqa: E731

    print("loading CSVs ...")
    data = {
        y: {code: by_id(read_rows(d(code, y))) for code in ("1-2", "2-1", "3-1", "4-1", "5-1")}
        for y in YEARS
    }

    # 1. universe
    ids = set.intersection(*(set(data[y]["1-2"]) for y in YEARS))
    universe = []
    for pid in ids:
        mins = {data[y]["1-2"][pid][0]["府省庁"] for y in YEARS}
        if len(mins) != 1:
            continue
        latest = data[LATEST]["1-2"][pid][0]
        fin = [r for r in data[LATEST]["2-1"].get(pid, []) if r["予算年度"] == str(METRIC_FY)]
        metric = to_int(fin[0]["計（一般会計・特別会計歳出予算現額合計）"]) if fin else None
        universe.append({
            "id": pid,
            "name": clean(latest["事業名"]),
            "ministry": clean(latest["府省庁"]),
            "policyMinistry": clean(latest["政策所管府省庁"]),
            "metricFy2024TotalBudget": metric,
        })
    universe.sort(key=lambda u: int(u["id"]))

    # 2-3. selection
    groups: dict[str, list[dict]] = defaultdict(list)
    for u in universe:
        if u["metricFy2024TotalBudget"] is not None:
            groups[u["policyMinistry"]].append(u)
    selected = []
    for pm in sorted(groups):
        ranked = sorted(groups[pm], key=lambda u: (-u["metricFy2024TotalBudget"], int(u["id"])))
        for rank, u in enumerate(ranked[: args.per_ministry], start=1):
            selected.append({**u, "rankInMinistry": rank})

    (ROOT / "data" / "normalized").mkdir(parents=True, exist_ok=True)
    (ROOT / "data" / "normalized" / "universe.json").write_text(
        json.dumps(universe, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    (ROOT / "data" / "manifests" / "selection.json").write_text(json.dumps({
        "rule": (
            "予算事業IDが2024・2025・2026年度の全レビューシート（1-2 事業概要等）に存在し、府省庁が3年とも同一の事業を母集団とし、"
            f"政策所管府省庁ごとに、{LATEST}年度シート2-1の{METRIC_FY}年度「歳出予算現額（計）」の上位{args.per_ministry}事業を選定"
        ),
        "universeSize": len(universe),
        "perMinistry": args.per_ministry,
        "metric": f"FY{METRIC_FY} 歳出予算現額（一般会計・特別会計合計）, review year {LATEST}",
        "selected": [{"id": s["id"], "name": s["name"], "policyMinistry": s["policyMinistry"], "rankInMinistry": s["rankInMinistry"], "metric": s["metricFy2024TotalBudget"]} for s in selected],
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    # per-program extraction
    OUT_PROGRAMS.mkdir(parents=True, exist_ok=True)
    for old in OUT_PROGRAMS.glob("*.json"):
        old.unlink()
    for s in selected:
        pid = s["id"]
        prog = {
            "id": pid,
            "name": s["name"],
            "ministry": s["ministry"],
            "policyMinistry": s["policyMinistry"],
            "selection": {"rankInMinistry": s["rankInMinistry"], "metric": s["metricFy2024TotalBudget"]},
            "reviewYears": YEARS,
            "sheets": {}, "financials": {}, "kpis": {}, "recipients": {}, "inspection": {},
        }
        for y in YEARS:
            prog["sheets"][y] = sheet_summary(data[y]["1-2"][pid], d("1-2", y))
            prog["financials"][y] = financials(data[y]["2-1"].get(pid, []), d("2-1", y))
            prog["kpis"][y] = kpis(data[y]["3-1"].get(pid, []), d("3-1", y))
            prog["recipients"][y] = recipients(data[y]["5-1"].get(pid, []), d("5-1", y))
            rows = data[y]["4-1"].get(pid)
            prog["inspection"][y] = inspection(rows, d("4-1", y)) if rows else None
        (OUT_PROGRAMS / f"{pid}.json").write_text(
            json.dumps(prog, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"universe={len(universe)} selected={len(selected)} ministries={len(groups)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
