"""Use only Google Play Library.json; never extract the ZIP or retain purchase metadata."""
import argparse
import json
import re
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode
from zipfile import ZipFile

PACK = re.compile(r"^[A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*){2,}$", re.ASCII)
STRONG = re.compile(
    r"watch[\s_-]*face|saat\s*(?:kadran|yüzü|temas)|samwatch|샘워치|watch\s*dial|\bkadran\b|"
    r"hmkwatch|hanswatch|\bvot watch\b|\bnighty\b|^com\.(?:wearmaster|digitalwings)\.|"
    r"^(?:ml2u|celest|dadam|exd|futorum|prado|nwf|watchbase|oogly)\b|"
    r"^(?:celest|dadam|exd|nwf)\s*\d", re.I)
CANDIDATE = re.compile(
    r"\bwear[\s_-]*os\b|\banalog\b|\bhybrid\b|\bwatch\b|^\w*Dial\b|"
    r"^(?:mj|acro|iw|db|cla|iwf|omg|rw|la|sh|per|nw|jf)\s*\d{2,}\b|"
    r"\b(?:sporty|retro|lcd)\b.{0,24}\b(?:clock|digital|dash)\b", re.I)
# Intentional exclusion from the old gallery is preserved; avoid common companion apps.
EXCLUDE = re.compile(
    r"^nighty\s+analog\s+0?2\b|^com\.[\w.]*nighty[._]?analog[._]?0?2$|"
    r"^daily weather forecast\b|^wear os by google\b|^facer watch faces\b|"
    r"^watchmaker watch faces\b|^galaxy wearable\b|^pixel watch\b|"
    r"watch face (?:studio|editor)\b|^photo wear\b|^watch face designer\b", re.I)
OVERRIDES = json.loads(Path(__file__).with_name("verified-play.json").read_text(encoding="utf-8"))
EPOCH = datetime(1970, 1, 1, tzinfo=timezone.utc)
def stamp(value):
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (AttributeError, ValueError):
        return EPOCH

def normalized(title):
    return re.sub(r"\s+", " ", unicodedata.normalize("NFC", title).strip())

def run(source):
    with ZipFile(source) as z:
        desc = next((x for x in z.infolist()
                     if x.filename.rstrip("/") == "Takeout/Google Play Store/Library.json"), None)
        if not desc or desc.file_size > 30_000_000:
            raise SystemExit("Google Play Store/Library.json bulunamadı ya da beklenenden büyük.")
        with z.open(desc) as f:
            raw = json.load(f)
    apps = 0
    dismissed = 0
    rows = {}
    for entry in raw:
        record = entry.get("libraryDoc", {})
        doc = record.get("doc", {})
        if doc.get("documentType") != "Android Apps" or not isinstance(doc.get("title"), str):
            continue
        apps += 1
        name = normalized(doc["title"])
        if not name or EXCLUDE.search(name):
            dismissed += 1
            continue
        strong = bool(STRONG.search(name))
        if not strong and not CANDIDATE.search(name):
            continue
        matching_id = OVERRIDES.get(name)
        package = matching_id or (name if PACK.fullmatch(name) else None)
        # Exact title matches are provisional; only a package ID establishes app identity.
        key = package or ("title:" + name.casefold())
        when = stamp(record.get("acquisitionTime"))
        if key in rows:
            previous_when, previous = rows[key]
            when = max(previous_when, when)
            if matching_id is None and (previous.get("linkType") == "verified" or previous_when >= when):
                rows[key] = (when, previous)
                continue
        params = {"id": package} if package else {"q": name, "c": "apps"}
        url = "https://play.google.com/store/" + ("apps/details?" if package else "search?") + urlencode(params)
        rows[key] = (when, {"key": key, "title": name, "confidence": "strong" if strong else "candidate",
                           "linkType": ("verified" if matching_id else "direct") if package else "search", "url": url})
    result = [x[1] for x in sorted(rows.values(), key=lambda x: (x[0], x[1]["title"].casefold()), reverse=True)]
    assert len({x["key"] for x in result}) == len(result)
    return {"faces": result, "meta": {"total": len(result),
        "strong": sum(x["confidence"] == "strong" for x in result),
        "candidates": sum(x["confidence"] == "candidate" for x in result),
        "direct": sum(x["linkType"] != "search" for x in result)}}, {"apps": apps, "dismissed": dismissed}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("zip")
    ap.add_argument("output", nargs="?", default="src/data/temalar.json")
    args = ap.parse_args()
    data, info = run(args.zip)
    out = Path(args.output)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({**info, **data["meta"]}, ensure_ascii=False))
