"""AI semantic review of narrative text changes (the only place an LLM is used).

The deterministic diff (scripts/compare.py) decides WHICH text changes are
candidates (similarity < 0.85). The LLM only classifies each candidate as
substantive or editorial and drafts the explanation and DD question.
Reviews are cached in data/findings/ai/text_reviews.json keyed by an input
hash, so analysis can be re-run without calling any model.

Usage:
  python scripts/ai_review.py export          write pending items to data/work/ai_queue.json
  python scripts/ai_review.py import FILE     merge reviews produced elsewhere (e.g. a Claude Code batch)
  python scripts/ai_review.py api             call the Claude API for pending items
                                              (needs ANTHROPIC_API_KEY; costs money; never run in CI)
"""
from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from analyze import AI_REVIEWS, COMPARE, PROGRAMS, TEXT_AI_SIMILARITY, text_input_hash  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
QUEUE = ROOT / "data" / "work" / "ai_queue.json"
PROMPT = ROOT / "prompts" / "text_change_review.md"
PROMPT_VERSION = "text_change_review/1"
REQUIRED = {"substantive", "changeType", "title", "summary", "whyItMatters", "possibleExplanations", "question"}
CHANGE_TYPES = {"scope_expanded", "scope_narrowed", "purpose_changed", "problem_restated",
                "method_changed", "content_replaced", "editorial"}


def now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def load_reviews() -> dict[str, dict]:
    if AI_REVIEWS.exists():
        return {r["key"]: r for r in json.loads(AI_REVIEWS.read_text(encoding="utf-8"))}
    return {}


def save_reviews(reviews: dict[str, dict]) -> None:
    AI_REVIEWS.parent.mkdir(parents=True, exist_ok=True)
    AI_REVIEWS.write_text(json.dumps(sorted(reviews.values(), key=lambda r: r["key"]),
                                     ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def pending() -> list[dict]:
    reviews = load_reviews()
    items = []
    for pp in sorted(PROGRAMS.glob("*.json"), key=lambda x: int(x.stem)):
        p = json.loads(pp.read_text(encoding="utf-8"))
        c = json.loads((COMPARE / pp.name).read_text(encoding="utf-8"))
        for t in c["textChanges"]:
            if not t["changed"] or t["similarity"] >= TEXT_AI_SIMILARITY:
                continue
            key = f'{p["id"]}:{t["field"]}:{t["from"]}-{t["to"]}'
            h = text_input_hash(p, t)
            if key in reviews and reviews[key]["inputSha256"] == h:
                continue
            items.append({
                "key": key, "inputSha256": h, "programName": p["name"], "ministry": p["ministry"],
                "field": t["label"], "fromYear": t["from"], "toYear": t["to"],
                "before": p["sheets"][str(t["from"])][t["field"]],
                "after": p["sheets"][str(t["to"])][t["field"]],
            })
    return items


def validate(r: dict) -> None:
    missing = REQUIRED - r.keys()
    if missing:
        raise ValueError(f'{r.get("key")}: missing {missing}')
    if r["changeType"] not in CHANGE_TYPES:
        raise ValueError(f'{r["key"]}: bad changeType {r["changeType"]}')
    if not isinstance(r["substantive"], bool) or not isinstance(r["possibleExplanations"], list):
        raise ValueError(f'{r["key"]}: bad types')
    if not r.get("model"):
        raise ValueError(f'{r["key"]}: model is required')


def do_import(path: str) -> None:
    incoming = json.loads(Path(path).read_text(encoding="utf-8"))
    queue = {q["key"]: q for q in pending()}
    reviews = load_reviews()
    for r in incoming:
        q = queue.get(r["key"])
        if not q or q["inputSha256"] != r["inputSha256"]:
            raise ValueError(f'{r["key"]}: not pending or input hash mismatch')
        r.setdefault("promptVersion", PROMPT_VERSION)
        r.setdefault("reviewedAt", now())
        validate(r)
        reviews[r["key"]] = r
    save_reviews(reviews)
    print(f"imported {len(incoming)} reviews")


def do_api() -> None:
    import anthropic  # pip install anthropic

    client = anthropic.Anthropic()
    system = PROMPT.read_text(encoding="utf-8")
    schema = {
        "type": "object", "additionalProperties": False, "required": sorted(REQUIRED),
        "properties": {
            "substantive": {"type": "boolean"},
            "changeType": {"type": "string", "enum": sorted(CHANGE_TYPES)},
            "title": {"type": "string"}, "summary": {"type": "string"},
            "whyItMatters": {"type": "string"},
            "possibleExplanations": {"type": "array", "items": {"type": "string"}},
            "question": {"type": "string"},
        },
    }
    reviews = load_reviews()
    for q in pending():
        user = (f"事業名: {q['programName']}（{q['ministry']}）\n項目: {q['field']}\n\n"
                f"【{q['fromYear']}年度シート】\n{q['before'] or '（空欄）'}\n\n"
                f"【{q['toYear']}年度シート】\n{q['after'] or '（空欄）'}")
        resp = client.beta.messages.create(
            model="claude-opus-5-5", max_tokens=4000, system=system,
            betas=["server-side-fallback-2026-07-01"], fallbacks="default",
            output_config={"effort": "high", "format": {"type": "json_schema", "schema": schema}},
            messages=[{"role": "user", "content": user}],
        )
        if resp.stop_reason == "refusal":
            print(f"refused: {q['key']}")
            continue
        text = "".join(b.text for b in resp.content if b.type == "text")
        r = {**json.loads(text), "key": q["key"], "inputSha256": q["inputSha256"], "model": resp.model,
             "promptVersion": PROMPT_VERSION, "reviewedAt": now()}
        validate(r)
        reviews[r["key"]] = r
        save_reviews(reviews)
        print(f"reviewed {q['key']} substantive={r['substantive']}")


def main() -> int:
    cmd = sys.argv[1] if len(sys.argv) > 1 else "export"
    if cmd == "export":
        items = pending()
        QUEUE.parent.mkdir(parents=True, exist_ok=True)
        QUEUE.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"{len(items)} pending -> {QUEUE.relative_to(ROOT).as_posix()}")
    elif cmd == "import":
        do_import(sys.argv[2])
    elif cmd == "api":
        do_api()
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
