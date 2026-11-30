"""Unit tests for parsing and deterministic rules. Run: python -m pytest tests -q"""
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))

from rslib import to_int, to_num  # noqa: E402
from compare import pct, text_diff  # noqa: E402
import analyze  # noqa: E402


def test_blank_is_missing_not_zero():
    assert to_int("") is None
    assert to_int("   ") is None
    assert to_int(None) is None
    assert to_int("0") == 0


def test_int_parsing():
    assert to_int("33498000") == 33498000
    assert to_int("-100000000") == -100000000
    assert to_int("1,234") == 1234
    with pytest.raises(ValueError):
        to_int("12.5")
    assert to_num("33.6") == 33.6
    assert to_num("abc") is None


def test_pct_handles_missing_and_zero_denominator():
    assert pct(None, 10) is None
    assert pct(5, None) is None
    assert pct(5, 0) is None
    assert pct(1, 3) == 33.3


def test_text_diff_segments_on_sentence():
    d = text_diff("Aです。Bです。", "Aです。Cです。")
    assert d["changed"]
    assert [l["op"] for l in d["lines"]] == [" ", "-", "+"]
    assert text_diff("同じ。", "同じ。")["changed"] is False


def test_rounding_detection():
    assert analyze.is_rounding([6705000000, 6705035000, 6705035000])
    assert not analyze.is_rounding([9775642000, 7265846000])  # real restatement
    assert not analyze.is_rounding([None, 1000000])


def _series(rates_budget):
    out = []
    for fy, (exp, total, ini, req, done) in rates_budget.items():
        out.append({
            "fiscalYear": fy, "completed": done, "expenditure": exp, "totalBudget": total,
            "initialBudget": ini, "nextYearRequest": req,
            "executionRate": round(exp / total * 100, 1) if done and exp is not None else None,
            "source": {"documentId": "rs-2026-2-1", "sha256": "x", "records": [1]},
        })
    return out


def test_low_exec_rule_requires_two_low_years_and_kept_budget(monkeypatch):
    monkeypatch.setattr(analyze, "ev", lambda *a, **k: {})
    low = {"financialSeries": _series({
        2023: (50, 100, 100, 100, True), 2024: (60, 100, 100, 100, True),
        2025: (90, 100, 100, 100, True), 2026: (None, 100, 100, 120, False)})}
    out = analyze.rule_low_execution({}, low)
    assert len(out) == 1
    assert out[0]["title"] == "直近3年度のうち2年度以上で執行率70%未満、当初予算は維持・増額"
    req_only = {"financialSeries": _series({
        2023: (50, 100, 100, 100, True), 2024: (60, 100, 100, 100, True),
        2025: (90, 100, 100, 100, True), 2026: (None, 100, 90, 120, False)})}
    assert analyze.rule_low_execution({}, req_only)[0]["title"].endswith("翌年度要求額は当初予算以上")
    two_years = {"financialSeries": _series({
        2024: (60, 100, 100, 100, True), 2025: (60, 100, 100, 100, True), 2026: (None, 100, 100, 120, False)})}
    assert analyze.rule_low_execution({}, two_years) == []
    one_low = {"financialSeries": _series({
        2023: (50, 100, 100, 100, True), 2024: (90, 100, 100, 100, True),
        2025: (90, 100, 100, 100, True), 2026: (None, 100, 100, 120, False)})}
    assert analyze.rule_low_execution({}, one_low) == []
    cut = {"financialSeries": _series({
        2023: (50, 100, 100, 100, True), 2024: (60, 100, 100, 100, True),
        2025: (60, 100, 100, 100, True), 2026: (None, 100, 80, 70, False)})}
    assert analyze.rule_low_execution({}, cut) == []


def test_end_year_rule(monkeypatch):
    monkeypatch.setattr(analyze, "ev", lambda *a, **k: {})
    s = lambda ry, end, none: {"reviewYear": ry, "endYear": end, "noEndPlanned": none, "source": {}}  # noqa: E731
    c = {"schedule": [s(2024, 2024, False), s(2025, 2026, False), s(2026, 2026, False)]}
    out = analyze.rule_end_year({}, c)
    assert len(out) == 1 and "延長" in out[0]["title"]
    c2 = {"schedule": [s(2024, 2025, True), s(2025, 2030, False), s(2026, 2030, False)]}
    assert len(analyze.rule_end_year({}, c2)) == 1


def _kpi_rows(rows):
    base = {"アクティビティ・アウトプット・アウトカムの番号": "301", "種別（アクティビティ・アウトプット・アウトカム）": "アウトカム",
            "アウトカムの期間": "", "成果目標の種類": "定量的", "アクティビティの内容": "", "活動目標／成果目標": "G",
            "単位": "件", "改善の上向き／下向き": "", "成果実績及び目標値の根拠として用いた統計・データ名（出典）": "",
            "定性的なアウトカム目標を設定している理由": "", "定性的なアウトカムに関する成果実績": ""}
    out = []
    for i, (ind, kind, vals) in enumerate(rows, start=1):
        out.append({**base, "活動指標／成果指標": ind, "目標年度／目標値／実績値／達成率": kind, **vals, "_record": i})
    return out


def test_kpis_split_several_indicators_under_one_number():
    from normalize import kpis
    doc = {"documentId": "d", "sha256": "s"}
    rows = _kpi_rows([("A指標", "目標値", {"2025": "90"}), ("A指標", "実績値", {"2024": "84"}),
                      ("B指標", "目標値", {"2026": "90"}), ("B指標", "実績値", {"2025": "79"})])
    out = kpis(rows, doc)
    assert [k["indicator"] for k in out] == ["A指標", "B指標"]
    assert out[0]["values"]["target"] == {"2025": 90.0}  # not overwritten by B's rows
    assert out[1]["values"]["actual"] == {"2025": 79.0}


def test_kpi_name_identity():
    from compare import kpi_name
    assert kpi_name("ＭＯＣ等の締結数") == kpi_name("MOC等の締結数")
    assert kpi_name("・可動機数（可動率）") == kpi_name("可動機数（可動率）")
    assert kpi_name("指標X  ※2026年度より短期アウトカムに変更。") == kpi_name("指標X")
    assert kpi_name("--") == "" and kpi_name("－") == "" and kpi_name("ー") == ""
    assert kpi_name("CBPR認証企業数") != kpi_name("APEC CBPR認証取得企業数")
