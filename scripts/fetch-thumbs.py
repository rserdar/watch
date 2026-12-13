"""Fetch Google Play app icons/previews for direct/verified faces and save mini WebP thumbnails."""
from __future__ import annotations

import concurrent.futures
import io
import json
import re
import time
import urllib.request
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
DATA_PATH = ROOT / "src" / "data" / "temalar.json"
THUMBS_DIR = ROOT / "public" / "thumbs"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    )
}

OG_IMAGE_RE = re.compile(
    r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\']([^"\']+)["\']',
    re.I,
)
OG_IMAGE_REV_RE = re.compile(
    r'<meta[^>]+content=["\']([^"\']+)["\'][^>]+property=["\']og:image["\']',
    re.I,
)


def safe_filename(key: str) -> str:
    return re.sub(r"[^A-Za-z0-9._-]+", "_", key)


def fetch_url(url: str) -> bytes | None:
    req = urllib.request.Request(url, headers=HEADERS)
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                return None
            if attempt == 2:
                return None
            time.sleep(0.8 * (attempt + 1))
        except Exception:
            if attempt == 2:
                return None
            time.sleep(0.8 * (attempt + 1))
    return None


def find_image_url(pkg: str) -> str | None:
    for hl, gl in (("en", "US"), ("tr", "TR")):
        raw = fetch_url(f"https://play.google.com/store/apps/details?id={pkg}&hl={hl}&gl={gl}")
        if not raw:
            continue
        html_text = raw.decode("utf-8", "ignore")
        m = OG_IMAGE_RE.search(html_text) or OG_IMAGE_REV_RE.search(html_text)
        if m:
            img_url = m.group(1)
            # Request clean 256px icon without -br30 blur/border suffix
            return re.sub(r"=[^/]+$", "=s256", img_url)
    return None


def process_face(face: dict) -> tuple[str, str | None]:
    pkg = face["key"]
    fname = f"{safe_filename(pkg)}.webp"
    out_path = THUMBS_DIR / fname
    rel_path = f"thumbs/{fname}"

    if out_path.exists() and out_path.stat().st_size > 0:
        return pkg, rel_path

    img_url = find_image_url(pkg)
    if not img_url:
        return pkg, None

    img_bytes = fetch_url(img_url)
    if not img_bytes:
        return pkg, None

    try:
        with Image.open(io.BytesIO(img_bytes)) as im:
            if im.mode not in ("RGB", "RGBA"):
                im = im.convert("RGBA")
            im.thumbnail((256, 256), Image.Resampling.LANCZOS)
            out_path.parent.mkdir(parents=True, exist_ok=True)
            im.save(out_path, format="WEBP", quality=82, method=6)
        return pkg, rel_path
    except Exception:
        return pkg, None


def main() -> None:
    THUMBS_DIR.mkdir(parents=True, exist_ok=True)
    data = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    targets = [f for f in data["faces"] if f.get("linkType") != "search"]
    print(f"Fetching WebP thumbnails for {len(targets)} Play-linked watch faces...")

    results: dict[str, str] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        for idx, (pkg, rel) in enumerate(pool.map(process_face, targets), 1):
            if rel:
                results[pkg] = rel
            if idx % 50 == 0 or idx == len(targets):
                print(f"  Progress: {idx}/{len(targets)} (saved: {len(results)})")

    for face in data["faces"]:
        rel = results.get(face["key"])
        if rel:
            face["thumb"] = rel
        else:
            face.pop("thumb", None)

    DATA_PATH.write_text(
        json.dumps(data, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Done! Saved {len(results)}/{len(targets)} WebP thumbnails into public/thumbs/.")


if __name__ == "__main__":
    main()
