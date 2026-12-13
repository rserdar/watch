"""Fetch Google Play descriptions for active entries in src/data/temalar.json."""
from __future__ import annotations

import concurrent.futures
import html
import json
import re
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "src" / "data" / "temalar.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    )
}

DIV_DESC_RE = re.compile(
    r'<div[^>]+data-g-id=["\']description["\'][^>]*>(.*?)</div>',
    re.S | re.I,
)
META_DESC_RE = re.compile(
    r'<meta[^>]+name=["\']description["\'][^>]+content=["\']([^"\']+)["\']',
    re.I,
)
META_DESC_REV_RE = re.compile(
    r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+name=["\']description["\']',
    re.I,
)


def fetch_html(url: str) -> str | None:
    req = urllib.request.Request(url, headers=HEADERS)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return resp.read().decode("utf-8", "ignore")
        except Exception:
            if attempt == 2:
                return None
            time.sleep(0.8 * (attempt + 1))
    return None


def clean_html_text(raw_html: str) -> str:
    txt = re.sub(r"<br\s*/?>", "\n", raw_html, flags=re.I)
    txt = re.sub(r"</p\s*>", "\n", txt, flags=re.I)
    txt = re.sub(r"<[^>]+>", "", txt)
    txt = html.unescape(txt)
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in txt.splitlines()]
    cleaned = "\n".join(line for line in lines if line)
    return cleaned.strip()


def trim_description(text: str, max_len: int = 480) -> str:
    if len(text) <= max_len:
        return text
    cut = text[:max_len]
    last_space = cut.rfind(" ")
    if last_space > max_len // 2:
        cut = cut[:last_space]
    return cut.rstrip(".,;:!? ") + "…"


def fetch_one(face: dict) -> tuple[str, str | None]:
    pkg = face["key"]
    for hl, gl in (("tr", "TR"), ("en", "US")):
        body = fetch_html(f"https://play.google.com/store/apps/details?id={pkg}&hl={hl}&gl={gl}")
        if not body:
            continue
        m_div = DIV_DESC_RE.search(body)
        if m_div:
            desc = clean_html_text(m_div.group(1))
            if desc:
                return pkg, desc
        m_meta = META_DESC_RE.search(body) or META_DESC_REV_RE.search(body)
        if m_meta:
            desc = html.unescape(m_meta.group(1)).strip()
            if desc:
                return pkg, desc
    return pkg, None


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))

    # Ensure Pujie Watch Faces is classified under apps
    for face in data["faces"]:
        if face["key"] == "com.pujie.wristwear.pujieblack":
            face["confidence"] = "app"

    data["meta"] = {
        "total": len(data["faces"]),
        "strong": sum(f["confidence"] == "strong" for f in data["faces"]),
        "candidates": sum(f["confidence"] == "candidate" for f in data["faces"]),
        "apps": sum(f["confidence"] == "app" for f in data["faces"]),
        "direct": sum(f["linkType"] != "search" for f in data["faces"]),
    }

    targets = data["faces"]
    print(f"Fetching Google Play descriptions for {len(targets)} active items...")

    descriptions: dict[str, str] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for idx, (pkg, desc) in enumerate(pool.map(fetch_one, targets), 1):
            if desc:
                descriptions[pkg] = desc
            if idx % 50 == 0 or idx == len(targets):
                print(f"  Progress: {idx}/{len(targets)} (fetched: {len(descriptions)})")

    for face in data["faces"]:
        desc = descriptions.get(face["key"])
        if desc:
            face["description"] = trim_description(desc)
            face["fullDescription"] = desc

    DATA_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Done! Saved descriptions for {len(descriptions)}/{len(targets)} items.")


if __name__ == "__main__":
    main()
