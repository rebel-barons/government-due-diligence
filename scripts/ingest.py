"""Download RS-system CSV ZIPs, keep originals immutable, record a manifest.

Usage: python scripts/ingest.py [--years 2024 2025 2026] [--only 1-2 2-1]

- Originals: data/raw/rs/{year}/{sha256[:12]}_{file}.zip  (never overwritten;
  a changed upstream file gets a new name, the old one is kept)
- Manifest:  data/manifests/documents.json (one record per document version)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import sources  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "rs"
MANIFEST = ROOT / "data" / "manifests" / "documents.json"
UA = "government-due-diligence-ingest/0.1 (+open data research)"


def load_manifest() -> list[dict]:
    if MANIFEST.exists():
        return json.loads(MANIFEST.read_text(encoding="utf-8"))
    return []


def save_manifest(records: list[dict]) -> None:
    records.sort(key=lambda r: (r["documentId"], r["retrievedAt"]))
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(records, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def fetch(url: str) -> tuple[bytes, dict]:
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=180) as r:
        return r.read(), dict(r.headers)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--years", nargs="*", type=int, default=sources.REVIEW_YEARS)
    ap.add_argument("--only", nargs="*", default=None)
    args = ap.parse_args()

    records = load_manifest()
    known = {(r["documentId"], r["sha256"]) for r in records}
    changed = 0
    for year in args.years:
        for code, label in sources.FILES:
            if args.only and code not in args.only:
                continue
            doc_id = sources.document_id(code, year)
            url = sources.url(code, label, year)
            body, headers = fetch(url)
            sha = hashlib.sha256(body).hexdigest()
            name = sources.file_name(code, label, year)
            dest = RAW / str(year) / f"{sha[:12]}_{name}"
            now = datetime.now(timezone.utc).replace(microsecond=0).isoformat()
            if (doc_id, sha) in known:
                for r in records:
                    if r["documentId"] == doc_id and r["sha256"] == sha:
                        r["lastCheckedAt"] = now
                print(f"unchanged {doc_id}")
                continue
            dest.parent.mkdir(parents=True, exist_ok=True)
            if not dest.exists():
                dest.write_bytes(body)
            prior = [r for r in records if r["documentId"] == doc_id]
            records.append({
                "documentId": doc_id,
                "version": len(prior) + 1,
                "sourceUrl": url,
                "publisher": sources.PUBLISHER,
                "ministry": "全府省庁（行政事業レビューシート）",
                "title": f"行政事業レビュー {year}年度 {code} {label}（CSV）",
                "fiscalYear": year,
                "publishedAt": None,
                "upstreamLastModified": headers.get("Last-Modified"),
                "retrievedAt": now,
                "lastCheckedAt": now,
                "sha256": sha,
                "bytes": len(body),
                "format": "zip/csv",
                "storagePath": dest.relative_to(ROOT).as_posix(),
                "extraction": "zipfile + csv (UTF-8 BOM) via scripts/normalize.py",
                "license": sources.LICENSE,
                "supersedes": prior[-1]["sha256"] if prior else None,
            })
            known.add((doc_id, sha))
            changed += 1
            print(f"stored    {doc_id} {len(body):>9} {sha[:12]}")
    save_manifest(records)
    print(f"done: {changed} new document versions")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
