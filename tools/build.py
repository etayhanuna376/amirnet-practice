"""Validate all question files and balance the position of the correct answer.

Usage: python tools/build.py          (validate + rebalance in place + print counts)
       python tools/build.py --dump   (also print every question with its key, for review)

Balancing is deterministic: questions are processed in file order and each gets a target
position cycling 0,1,2,3 (shuffled per block of 4, seeded by id), so A-D stay balanced.
Options, explanations and traps move together, so explanations stay aligned.
Explanations must never mention option numbers.
"""
import json, random, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
FILES = ["reading", "completion", "restatements", "grammar", "wordform"]
APP_JS = (ROOT / "js" / "app.js").read_text(encoding="utf-8")
TRAPS = set(re.findall(r"(\w+): '", APP_JS.split("const TRAPS = {")[1].split("};")[0]))

errors = []


def err(qid, msg):
    errors.append(f"{qid}: {msg}")


def validate(q, passages):
    qid = q.get("id", "?")
    for k in ("id", "subtype", "options", "answer", "explanations", "traps"):
        if k not in q:
            err(qid, f"missing {k}")
            return
    n = len(q["options"])
    if n != 4:
        err(qid, f"{n} options")
    if len(q["explanations"]) != n or len(q["traps"]) != n:
        err(qid, "explanations/traps length mismatch")
    if not 0 <= q["answer"] < n:
        err(qid, "answer out of range")
    if q["traps"][q["answer"]] is not None:
        err(qid, "correct option has a trap")
    for i, t in enumerate(q["traps"]):
        if i != q["answer"] and t not in TRAPS:
            err(qid, f"unknown/missing trap {t!r} on option {i}")
    if len(set(o.strip().lower() for o in q["options"])) != n:
        err(qid, "duplicate options")
    for e in q["explanations"]:
        if re.search(r"(תשובה|אפשרות)\s*\(?[1-4א-ד]\)?(?![\w])|\([1-4]\)", e):
            err(qid, f"explanation references an option number: {e[:40]}")
    if "passageId" in q:
        p = passages.get(q["passageId"])
        if not p:
            err(qid, "unknown passage")
        elif "highlight" in q:
            h = q["highlight"]
            if h["text"] not in p["paragraphs"][h["p"] - 1]:
                err(qid, f"highlight '{h['text']}' not in paragraph {h['p']}")
    if "kw" in q:
        for pair in q["kw"]:
            if len(pair) != 2:
                err(qid, f"bad kw {pair}")


def rebalance(qs):
    for start in range(0, len(qs), 4):
        block = qs[start:start + 4]
        targets = [0, 1, 2, 3]
        random.Random(block[0]["id"]).shuffle(targets)
        for q, t in zip(block, targets):
            order = list(range(4))
            order.remove(q["answer"])
            random.Random(q["id"] + "x").shuffle(order)
            order.insert(t, q["answer"])
            for k in ("options", "explanations", "traps"):
                q[k] = [q[k][i] for i in order]
            q["answer"] = t


def load_batches():
    """New content is written to tools/batches/*.json as {"file": ..., "passages": [...], "questions": [...]}
    (or {"file": "vocab", "words": [...]}) and merged here; items whose id already exists are skipped."""
    out = {}
    for b in sorted((ROOT / "tools" / "batches").glob("*.json")):
        doc = json.loads(b.read_text(encoding="utf-8"))
        slot = out.setdefault(doc["file"], {"passages": [], "questions": [], "words": []})
        for k in slot:
            slot[k] += doc.get(k, [])
    return out


def main():
    dump = "--dump" in sys.argv
    summary = {}
    batches = load_batches()
    for f in FILES:
        path = DATA / f"{f}.json"
        doc = json.loads(path.read_text(encoding="utf-8"))
        add = batches.get(f)
        if add:
            have_p = {p["id"] for p in doc.get("passages", [])}
            have_q = {q["id"] for q in doc["questions"]}
            if add["passages"]:
                doc.setdefault("passages", []).extend(p for p in add["passages"] if p["id"] not in have_p)
            doc["questions"].extend(q for q in add["questions"] if q["id"] not in have_q)
        passages = {p["id"]: p for p in doc.get("passages", [])}
        qs = doc["questions"]
        ids = [q["id"] for q in qs]
        for d in {i for i in ids if ids.count(i) > 1}:
            err(d, "duplicate id")
        for q in qs:
            validate(q, passages)
        if errors:
            continue
        rebalance(qs)
        path.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
        for p in passages.values():
            wc = sum(len(x.split()) for x in p["paragraphs"])
            if not 250 <= wc <= 450:
                print(f"  note: passage {p['id']} has {wc} words")
        summary[f] = (len(qs), Counter(q["subtype"] for q in qs), Counter(q["answer"] for q in qs), len(passages))
        if dump:
            for q in qs:
                print(f"\n[{q['id']}] {q.get('sentence', '')} {q['question'] if 'question' in q else ''}")
                for i, o in enumerate(q["options"]):
                    print(f"   {'*' if i == q['answer'] else ' '}({i + 1}) {o}")
    vocab = json.loads((DATA / "vocab.json").read_text(encoding="utf-8"))
    if batches.get("vocab"):
        have = {v[0].lower() for v in vocab}
        for v in batches["vocab"]["words"]:
            if v[0].lower() not in have:
                vocab.append(v)
                have.add(v[0].lower())
        vocab.sort(key=lambda v: v[0].lower())
        (DATA / "vocab.json").write_text("[\n" + ",\n".join(json.dumps(v, ensure_ascii=False) for v in vocab) + "\n]\n", encoding="utf-8")
    for v in vocab:
        if len(v) != 4 or not all(v):
            errors.append(f"vocab entry malformed: {v}")
    words = [v[0].lower() for v in vocab]
    dups = {w for w in words if words.count(w) > 1}
    if dups:
        errors.append(f"vocab duplicates: {sorted(dups)}")
    if errors:
        print("ERRORS:")
        print("\n".join("  " + e for e in errors))
        sys.exit(1)
    print("OK")
    for f, (n, subs, ans, np) in summary.items():
        print(f"{f:13} {n:4} questions" + (f", {np} passages" if np else "") + f" | subtypes {dict(subs)} | answer positions {dict(sorted(ans.items()))}")
    print(f"vocab         {len(vocab):4} words")


main()
