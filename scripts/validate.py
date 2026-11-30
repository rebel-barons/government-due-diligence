"""Integrity checks. Exit code 1 on any failure.

Usage: python scripts/validate.py

1. Every manifest document exists on disk and its SHA-256 matches.
2. Program money fields are integers or null (never floats, never "" ).
3. Every finding has the required fields, a valid status and >= 1 evidence.
4. Every evidence item points to a manifest document, and every cited CSV
   record in that document really belongs to the finding's program
   (予算事業ID matches). This re-reads the original ZIPs.
5. In AI-drafted text findings (CON-TEXT), every phrase in 「」 really occurs
   in the old or new source text (width/whitespace-insensitive; "…" may skip).
"""
from __future__ import annotations

import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from rslib import ROOT, manifest, read_rows  # noqa: E402

STATUSES = {"unreviewed", "verified", "clarification_required", "resolved", "retracted"}
REQUIRED = {"id", "programId", "category", "title", "summary", "fiscalYears", "evidence", "question", "status", "createdAt", "updatedAt"}
MONEY = {"initialBudget", "supplementaryBudget", "carryoverFromPrevious", "reserveFunds", "totalBudget",
         "expenditure", "nextYearRequest", "amount", "blockTotal", "recipientTotal", "reflectedAmountGeneral"}

errors: list[str] = []


def _n(s: str) -> str:
    return re.sub(r"\s+", "", unicodedata.normalize("NFKC", s or ""))


def quotes_in_source(f: dict, texts: list[str]) -> list[str]:
    """「」 phrases in the AI-drafted fields that occur in none of the source texts."""
    src = [_n(t) for t in texts]
    bad = []
    for field in ("title", "summary", "whyItMatters", "question"):
        for q in re.findall(r"「([^「」]+)」", f.get(field) or ""):
            parts = [x for x in re.split(r"…|\.\.\.", _n(q)) if x]
            if not any(all(x in t for x in parts) for t in src):
                bad.append(f"{field}: 「{q}」")
    return bad


def err(msg: str) -> None:
    errors.append(msg)


def walk_money(obj, where: str) -> None:
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in MONEY and v is not None and not (isinstance(v, int) and not isinstance(v, bool)):
                err(f"{where}: {k} must be int or null, got {v!r}")
            walk_money(v, where)
    elif isinstance(obj, list):
        for v in obj:
            walk_money(v, where)


def main() -> int:
    docs = {}
    for d in manifest():
        p = ROOT / d["storagePath"]
        if not p.exists():
            err(f"missing original: {d['storagePath']}")
            continue
        if hashlib.sha256(p.read_bytes()).hexdigest() != d["sha256"]:
            err(f"hash mismatch: {d['storagePath']}")
        docs[(d["documentId"], d["sha256"])] = d

    for pp in (ROOT / "data" / "programs").glob("*.json"):
        walk_money(json.loads(pp.read_text(encoding="utf-8")), pp.name)

    rows_cache: dict[tuple, dict[int, str]] = {}
    findings = list((ROOT / "data" / "findings").glob("*.json"))
    for fp in findings:
        f = json.loads(fp.read_text(encoding="utf-8"))
        missing = REQUIRED - f.keys()
        if missing:
            err(f"{fp.name}: missing {sorted(missing)}")
            continue
        if f["status"] not in STATUSES:
            err(f"{fp.name}: bad status {f['status']}")
        if not f["evidence"]:
            err(f"{fp.name}: no evidence")
        for e in f["evidence"]:
            key = (e["documentId"], e["documentSha256"])
            if key not in docs:
                err(f"{fp.name}: evidence cites unknown document {key}")
                continue
            if not e.get("sourceUrl") or not e.get("excerpt"):
                err(f"{fp.name}: evidence without sourceUrl/excerpt")
            if key not in rows_cache:
                rows_cache[key] = {r["_record"]: r for r in read_rows(docs[key])}
            for rec in e["records"]:
                pid = (rows_cache[key].get(rec) or {}).get("予算事業ID")
                if pid != f["programId"]:
                    err(f"{fp.name}: {e['documentId']} record {rec} is program {pid}, not {f['programId']}")

        if f.get("rule") == "CON-TEXT" and f["status"] != "retracted":
            texts = [rows_cache[(e["documentId"], e["documentSha256"])][e["records"][0]].get(e["field"], "") for e in f["evidence"]]
            for b in quotes_in_source(f, texts):
                err(f"{fp.name}: quoted phrase not in source text — {b}")

    print(f"documents={len(docs)} findings={len(findings)} errors={len(errors)}")
    for e in errors[:50]:
        print("ERROR", e)
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
