"""Build the standalone, offline preview from the same data and code as Astro."""
import json
from pathlib import Path
import sys
root = Path(__file__).resolve().parents[1]
src = root / "src"
data = json.dumps(json.loads((src / "data/temalar.json").read_text(encoding="utf-8")), ensure_ascii=False, separators=(",", ":"))
for ch, replacement in (("<", r"\u003c"), (">", r"\u003e"), ("&", r"\u0026")):
    data = data.replace(ch, replacement)
css = (src / "styles/gallery.css").read_text(encoding="utf-8")
app = (src / "gallery.html").read_text(encoding="utf-8")
js = (src / "gallery.js").read_text(encoding="utf-8")
assert "</script" not in js.lower()
out = ("<!doctype html>\n<html lang=\"tr\"><head><meta charset=\"utf-8\">"
       "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
       "<meta name=\"robots\" content=\"noindex,nofollow\">"
       "<meta name=\"referrer\" content=\"no-referrer\">"
       "<meta name=\"theme-color\" content=\"#101418\"><title>Saat Tema Galerisi</title>"
       f"<style>{css}</style></head><body>{app}"
       f'<script id="gallery-data" type="application/json">{data}</script>\n'
       f'<script>{js}</script></body></html>')
Path(sys.argv[1]).write_text(out, encoding="utf-8")
