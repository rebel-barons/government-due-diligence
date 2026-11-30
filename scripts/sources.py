"""Source registry for 行政事業レビュー見える化サイト (RS system) CSV downloads.

The public download page https://rssystem.go.jp/download-csv is a SPA; the ZIP
files are served from https://rssystem.go.jp/files/{year}/rs/{name}.zip
(path resolved from the site's JS bundle on 2026-11-30).
"""
from urllib.parse import quote

BASE = "https://rssystem.go.jp/files/{year}/rs/"
LICENSE = "公共データ利用規約（第1.0版）(PDL1.0) — 出典：行政事業レビュー見える化サイト"
PUBLISHER = "内閣官房 行政改革推進本部事務局（行政事業レビュー見える化サイト）"
REVIEW_YEARS = [2024, 2025, 2026]

FILES = [
    ("1-1", "基本情報_組織情報"),
    ("1-2", "基本情報_事業概要等"),
    ("1-3", "基本情報_政策・施策、法令等"),
    ("1-4", "基本情報_補助率等"),
    ("1-5", "基本情報_関連事業"),
    ("2-1", "予算・執行_サマリ"),
    ("2-2", "予算・執行_予算種別・歳出予算項目"),
    ("3-1", "効果発現経路_目標・実績"),
    ("3-2", "効果発現経路_目標のつながり"),
    ("4-1", "点検・評価"),
    ("5-1", "支出先_支出情報"),
    ("5-2", "支出先_支出ブロックのつながり"),
    ("5-3", "支出先_費目・使途"),
    ("5-4", "支出先_国庫債務負担行為等による契約"),
    ("6-1", "その他備考"),
]


def file_name(code: str, label: str, year: int) -> str:
    return f"{code}_RS_{year}_{label}.zip"


def url(code: str, label: str, year: int) -> str:
    return BASE.format(year=year) + quote(file_name(code, label, year))


def document_id(code: str, year: int) -> str:
    return f"rs-{year}-{code}"
