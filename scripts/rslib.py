"""Shared helpers: read RS CSVs straight from the immutable raw ZIPs."""
from __future__ import annotations

import csv
import io
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "data" / "manifests" / "documents.json"


def manifest() -> list[dict]:
    return json.loads(MANIFEST.read_text(encoding="utf-8"))


def latest_documents() -> dict[str, dict]:
    """documentId -> latest manifest record."""
    out: dict[str, dict] = {}
    for r in manifest():
        cur = out.get(r["documentId"])
        if cur is None or r["version"] > cur["version"]:
            out[r["documentId"]] = r
    return out


def read_rows(doc: dict) -> list[dict]:
    """Rows of the single CSV inside a document ZIP.

    Each row gets `_record`: the 1-based data-record number (header excluded),
    which is what Evidence cites as the CSV row.
    """
    path = ROOT / doc["storagePath"]
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if n.lower().endswith(".csv")]
        if len(names) != 1:
            raise ValueError(f"{path}: expected one CSV, got {names}")
        text = z.read(names[0]).decode("utf-8-sig")
    rows = []
    for i, row in enumerate(csv.DictReader(io.StringIO(text)), start=1):
        row["_record"] = i
        rows.append(row)
    return rows


_INT = re.compile(r"^-?\d+$")
_NUM = re.compile(r"^-?\d+(\.\d+)?$")


def to_int(v: str | None) -> int | None:
    """Yen amount. Blank -> None (missing). Never coerces blank to 0."""
    if v is None:
        return None
    s = v.strip().replace(",", "")
    if s == "":
        return None
    if _INT.match(s):
        return int(s)
    if _NUM.match(s) and float(s).is_integer():
        return int(float(s))
    raise ValueError(f"not an integer amount: {v!r}")


def to_num(v: str | None) -> float | None:
    if v is None:
        return None
    s = v.strip().replace(",", "")
    if s == "" or not _NUM.match(s):
        return None
    return float(s)


def to_bool(v: str | None) -> bool | None:
    if v is None or v.strip() == "":
        return None
    return v.strip().upper() == "TRUE"


def clean(v: str | None) -> str | None:
    if v is None:
        return None
    s = v.replace("\r\n", "\n").strip()
    return s or None
