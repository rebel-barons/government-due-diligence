"""Deterministic year-over-year comparison for each selected program.

Usage: python scripts/compare.py
Input : data/programs/{id}.json
Output: data/normalized/comparisons/{id}.json

All numbers here are computed by code. No LLM is involved.
"""
from __future__ import annotations

import difflib
import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROGRAMS = ROOT / "data" / "programs"
OUT = ROOT / "data" / "normalized" / "comparisons"

FIN_FIELDS = [
    "initialBudget", "supplementaryBudget", "carryoverFromPrevious", "reserveFunds",
    "totalBudget", "expenditure", "nextYearRequest",
]
TEXT_FIELDS = {"purpose": "事業の目的", "issues": "現状・課題", "overview": "事業の概要"}


def segments(text: str | None) -> list[str]:
    if not text:
        return []
    out = []
    for line in text.split("\n"):
        parts = re.split(r"(?<=。)", line)
        out.extend(p.strip() for p in parts if p.strip())
    return out


def text_diff(a: str | None, b: str | None) -> dict:
    sa, sb = segments(a), segments(b)
    lines = []
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(a=sa, b=sb, autojunk=False).get_opcodes():
        if op == "equal":
            lines += [{"op": " ", "text": s} for s in sa[i1:i2]]
        else:
            lines += [{"op": "-", "text": s} for s in sa[i1:i2]]
            lines += [{"op": "+", "text": s} for s in sb[j1:j2]]
    ratio = difflib.SequenceMatcher(a=a or "", b=b or "", autojunk=False).ratio()
    return {
        "changed": (a or "") != (b or ""),
        "similarity": round(ratio, 4),
        "added": sum(1 for l in lines if l["op"] == "+"),
        "removed": sum(1 for l in lines if l["op"] == "-"),
        "lines": lines,
    }


def pct(a: int | None, b: int | None) -> float | None:
    if a is None or b is None or b == 0:
        return None
    return round(a / b * 100, 1)


def financial_series(prog: dict) -> tuple[list[dict], list[dict]]:
    years = sorted(prog["financials"], key=int)
    by_fy: dict[int, dict[str, dict]] = {}
    for ry in years:
        for e in prog["financials"][ry]:
            by_fy.setdefault(e["fiscalYear"], {})[ry] = e
    series, restatements = [], []
    for fy in sorted(by_fy):
        reports = by_fy[fy]
        latest_ry = max(reports, key=int)
        e = reports[latest_ry]
        complete = fy < int(latest_ry)
        row = {k: e[k] for k in FIN_FIELDS}
        row.update({
            "fiscalYear": fy,
            "reportedIn": int(latest_ry),
            "completed": complete,
            "executionRate": pct(e["expenditure"], e["totalBudget"]) if complete else None,
            "executionRateReported": e["executionRateReported"],
            "unexecuted": (e["totalBudget"] - e["expenditure"]) if complete and e["totalBudget"] is not None and e["expenditure"] is not None else None,
            "changeReason": e["changeReason"],
            "source": e["source"],
        })
        series.append(row)
        # restatement: same FY, completed in every compared sheet, value differs
        done = {ry: r for ry, r in reports.items() if fy < int(ry)}
        if len(done) >= 2:
            for f in FIN_FIELDS:
                vals = {ry: r[f] for ry, r in done.items()}
                if len(set(vals.values())) > 1:
                    restatements.append({
                        "fiscalYear": fy, "field": f,
                        "values": [{"reviewYear": int(ry), "value": v, "source": done[ry]["source"]} for ry, v in sorted(vals.items(), key=lambda x: int(x[0]))],
                    })
    for prev, cur in zip(series, series[1:]):
        cur["initialBudgetChangePct"] = pct((cur["initialBudget"] or 0) - prev["initialBudget"], prev["initialBudget"]) if cur["initialBudget"] is not None and prev["initialBudget"] is not None else None
    if series:
        series[0]["initialBudgetChangePct"] = None
    return series, restatements


def kpi_name(s: str | None) -> str:
    """Identity of an indicator name across sheets.

    Width (ＭＯＣ/MOC), whitespace, a leading bullet (・) and a trailing
    explanatory note (※...) do not change which indicator it is.
    """
    s = unicodedata.normalize("NFKC", s or "").split("※")[0]
    s = re.sub(r"\s+", "", s).lstrip("・･")
    # "-", "--", "－", "ー" etc. are placeholders for "no indicator entered".
    return "" if re.fullmatch(r"[-－ー―‐ｰ]*", s) else s


def kpi_label(k: dict) -> str | None:
    """The first real name among indicator / goal / activity (placeholders skipped)."""
    for v in (k["indicator"], k["goal"], k["activity"]):
        if kpi_name(v):
            return v
    return None


def kpi_label_field(k: dict) -> str:
    """Source column of kpi_label(k), for Evidence.field."""
    if kpi_name(k["indicator"]):
        return "活動指標／成果指標"
    if kpi_name(k["goal"]):
        return k.get("goalField") or "活動目標／成果目標"
    return "アクティビティの内容"


def kpi_key(k: dict) -> str:
    return f'{k["type"]}|{kpi_name(kpi_label(k))}'


def keyed(kpis: list[dict]) -> dict[str, dict]:
    """kpi_key -> kpi; a repeated key within one sheet gets #2, #3... so none is lost."""
    out: dict[str, dict] = {}
    for k in kpis:
        if k["type"] == "アクティビティ":
            continue
        if kpi_label(k) is None and not any(k["values"].values()):
            continue  # an unfilled template row (name is only "-" and no numbers)
        base = kpi_key(k)
        key, i = base, 1
        while key in out:
            i += 1
            key = f"{base}#{i}"
        out[key] = k
    return out


def kpi_changes(prog: dict) -> list[dict]:
    years = sorted(prog["kpis"], key=int)
    out = []
    for a, b in zip(years, years[1:]):
        ka = keyed(prog["kpis"][a])
        kb = keyed(prog["kpis"][b])
        removed = [ka[x] for x in ka if x not in kb]
        added = [kb[x] for x in kb if x not in ka]
        target_changes = []
        for x in [x for x in ka if x in kb]:  # sheet order, not set order (reproducible)
            ta, tb = ka[x]["values"].get("target", {}), kb[x]["values"].get("target", {})
            for yr in sorted(ta.keys() & tb.keys()):
                if ta[yr] != tb[yr]:
                    target_changes.append({"kpi": kpi_label(kb[x]), "unit": kb[x]["unit"], "year": int(yr), "from": ta[yr], "to": tb[yr], "sourceFrom": ka[x]["source"], "sourceTo": kb[x]["source"]})
            for yr in sorted(ta.keys() - tb.keys()):
                if int(yr) >= int(b) - 1:
                    target_changes.append({"kpi": kpi_label(kb[x]), "unit": kb[x]["unit"], "year": int(yr), "from": ta[yr], "to": None, "sourceFrom": ka[x]["source"], "sourceTo": kb[x]["source"]})
            if ka[x]["goalType"] != kb[x]["goalType"]:
                target_changes.append({"kpi": kpi_label(kb[x]), "goalTypeFrom": ka[x]["goalType"], "goalTypeTo": kb[x]["goalType"], "sourceFrom": ka[x]["source"], "sourceTo": kb[x]["source"]})
        out.append({
            "from": int(a), "to": int(b),
            "removed": [{"type": k["type"], "indicator": k["indicator"], "goal": k["goal"], "label": kpi_label(k), "labelField": kpi_label_field(k), "unit": k["unit"], "source": k["source"]} for k in removed],
            "added": [{"type": k["type"], "indicator": k["indicator"], "goal": k["goal"], "label": kpi_label(k), "labelField": kpi_label_field(k), "unit": k["unit"], "source": k["source"]} for k in added],
            "targetChanges": target_changes,
        })
    return out


def recipient_profile(rows: list[dict]) -> dict:
    """Concentration over named recipients (recipientTotal, one per recipient per block)."""
    totals: dict[str, int] = {}
    seen = set()
    for r in rows:
        if not r["name"] or r["recipientTotal"] is None:
            continue
        k = (r["block"], r["name"])
        if k in seen:
            continue
        seen.add(k)
        totals[r["name"]] = totals.get(r["name"], 0) + r["recipientTotal"]
    s = sum(v for v in totals.values() if v > 0)
    ranked = sorted(totals.items(), key=lambda x: -x[1])
    hhi = round(sum((v / s * 100) ** 2 for v in totals.values() if v > 0)) if s else None
    return {
        "recipientCount": len(totals),
        "total": s if totals else None,
        "hhi": hhi,
        "top": [{"name": n, "amount": v, "share": round(v / s * 100, 1) if s else None} for n, v in ranked[:10]],
        "rowsWithoutName": sum(1 for r in rows if not r["name"]),
    }


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"):
        old.unlink()
    n = 0
    for p in sorted(PROGRAMS.glob("*.json")):
        prog = json.loads(p.read_text(encoding="utf-8"))
        years = sorted(prog["sheets"], key=int)
        series, restatements = financial_series(prog)
        texts = []
        for a, b in zip(years, years[1:]):
            sa, sb = prog["sheets"][a], prog["sheets"][b]
            for f, label in TEXT_FIELDS.items():
                diff = text_diff(sa[f], sb[f])
                texts.append({"field": f, "label": label, "from": int(a), "to": int(b), **diff,
                              "sourceFrom": sa["source"], "sourceTo": sb["source"]})
        schedule = [{"reviewYear": int(y), "startYear": prog["sheets"][y]["startYear"], "endYear": prog["sheets"][y]["endYear"],
                     "noEndPlanned": prog["sheets"][y]["noEndPlanned"], "source": prog["sheets"][y]["source"]} for y in years]
        rec = {y: recipient_profile(prog["recipients"][y]) for y in years}
        top_sets = {y: {t["name"] for t in rec[y]["top"][:5]} for y in years}
        rec_changes = [{"from": int(a), "to": int(b), "enteredTop5": sorted(top_sets[b] - top_sets[a]), "leftTop5": sorted(top_sets[a] - top_sets[b])}
                       for a, b in zip(years, years[1:])]
        out = {
            "id": prog["id"],
            "financialSeries": series,
            "restatements": restatements,
            "textChanges": texts,
            "schedule": schedule,
            "kpiChanges": kpi_changes(prog),
            "recipients": rec,
            "recipientChanges": rec_changes,
        }
        (OUT / p.name).write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        n += 1
    print(f"compared {n} programs")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
