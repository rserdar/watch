"""Resolve Google Play package IDs for search-only entries in src/data/temalar.json."""
from __future__ import annotations

import concurrent.futures
import html
import json
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "src" / "data" / "temalar.json"
VERIFIED_PATH = Path(__file__).with_name("verified-play.json")

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    )
}

CARD_RE = re.compile(
    r'<a\b([^>]*href="/store/apps/details\?id=([A-Za-z0-9_.]+)"[^>]*)>(.*?)</a>',
    re.S,
)
ARIA_RE = re.compile(r'aria-label="([^"]+)"')


def norm(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.replace("ı", "i").replace("İ", "i").lower()
    text = re.sub(r"[^a-z0-9]+", " ", text).strip()
    return text


def fetch_candidates(query: str, hl: str, gl: str) -> list[tuple[str, str]]:
    url = (
        "https://play.google.com/store/search?q="
        + urllib.parse.quote(query)
        + f"&c=apps&hl={hl}&gl={gl}"
    )
    req = urllib.request.Request(url, headers=HEADERS)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                body = resp.read().decode("utf-8", "ignore")
            break
        except Exception:
            if attempt == 2:
                return []
            time.sleep(1.0 * (attempt + 1))

    results: list[tuple[str, str]] = []
    seen_pkgs: set[str] = set()
    for attrs, pkg, inner in CARD_RE.findall(body):
        if pkg in seen_pkgs:
            continue
        aria = ARIA_RE.search(attrs)
        if aria:
            title = html.unescape(aria.group(1)).strip()
        else:
            cleaned = re.sub(r"<[^>]+>", "\n", html.unescape(inner))
            parts = [p.strip() for p in cleaned.splitlines() if p.strip()]
            title = parts[0] if parts else ""
        if title:
            seen_pkgs.add(pkg)
            results.append((pkg, title))
    return results


def is_match(target: str, candidate: str) -> bool:
    nt = norm(target)
    nc = norm(candidate)
    if not nt or not nc:
        return False
    if nt == nc:
        return True
    # Match when one has an extra "watch face" / "wear os" suffix or subtitle
    strip_suffix = lambda s: re.sub(
        r"\b(watch\s*face|watchface|wear\s*os|saat\s*yuzu)\b", "", s
    ).strip()
    nt_s = re.sub(r"\s+", " ", strip_suffix(nt))
    nc_s = re.sub(r"\s+", " ", strip_suffix(nc))
    if nt_s and nt_s == nc_s:
        return True
    # Prefix match if target is reasonably specific (>= 12 chars and >= 2 words)
    if len(nt) >= 12 and len(nt.split()) >= 2 and (nc.startswith(nt + " ") or nt.startswith(nc + " ")):
        return True
    return False


def resolve_one(title: str) -> tuple[str, str | None, str | None]:
    for hl, gl in (("en", "US"), ("tr", "TR")):
        candidates = fetch_candidates(title, hl, gl)
        for pkg, cand_title in candidates[:8]:
            if is_match(title, cand_title):
                return title, pkg, cand_title
    return title, None, None


def main() -> None:
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    verified: dict[str, str] = json.loads(VERIFIED_PATH.read_text(encoding="utf-8"))

    targets = [f["title"] for f in data["faces"] if f["linkType"] == "search"]
    print(f"Resolving {len(targets)} search-only watch faces...")

    found: dict[str, str] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
        for idx, (title, pkg, _cand) in enumerate(pool.map(resolve_one, targets), 1):
            if pkg:
                found[title] = pkg
                verified[title] = pkg
            if idx % 50 == 0 or idx == len(targets):
                print(f"  Progress: {idx}/{len(targets)} (matched: {len(found)})")

    existing_keys = {f["key"] for f in data["faces"] if f["linkType"] != "search"}
    updated_faces = []
    skipped_dups = 0
    for face in data["faces"]:
        if face["linkType"] == "search" and face["title"] in found:
            pkg = found[face["title"]]
            if pkg in existing_keys:
                # Avoid duplicate package keys; keep existing verified/direct entry
                skipped_dups += 1
                continue
            existing_keys.add(pkg)
            face = {
                **face,
                "key": pkg,
                "linkType": "verified",
                "url": f"https://play.google.com/store/apps/details?id={pkg}",
            }
        updated_faces.append(face)

    data["faces"] = updated_faces
    data["meta"] = {
        "total": len(updated_faces),
        "strong": sum(f["confidence"] == "strong" for f in updated_faces),
        "candidates": sum(f["confidence"] == "candidate" for f in updated_faces),
        "direct": sum(f["linkType"] != "search" for f in updated_faces),
    }

    VERIFIED_PATH.write_text(
        json.dumps(dict(sorted(verified.items())), ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    DATA_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print(
        f"Done! Matched {len(found)}/{len(targets)} "
        f"(deduplicated: {skipped_dups}). "
        f"New meta: {json.dumps(data['meta'])}"
    )


if __name__ == "__main__":
    main()
