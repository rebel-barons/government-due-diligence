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
    assert len(analyze.rule_low_execution({}, low)) == 1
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
