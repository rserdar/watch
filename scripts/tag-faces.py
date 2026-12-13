"""Rebuild tags from explicit text evidence and reviewed local thumbnails.

Display review records are keyed by package, never by list order. Feature tags
mean the feature is mentioned, not that every untagged feature is unsupported.
"""
from __future__ import annotations
import argparse
from collections import Counter
import json
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / 'src/data/temalar.json'
REVIEW_PATH = Path(__file__).with_name('display-review.json')
DISPLAY_TAGS = {'Analog', 'Dijital', 'Hibrit'}

def normalize(text: str) -> str:
    return ''.join(c for c in unicodedata.normalize('NFKD', text.casefold().replace('ı', 'i')) if not unicodedata.combining(c))

def evidence_text(text: str) -> str:
    text = normalize(text)
    text = re.sub(r'https?://\S+|\b[\w.-]+\.(?:com|net|org)\S*', ' ', text)
    return re.sub(r'\b(?:google\s+)?pixel\s+watch\b|\bgalaxy\s+watch\s+\d+(?:\s+classic)?', ' ', text)

HYBRID_RE = re.compile(r'\b(?:hybrid|hibrit)\b|analog\s*(?:&|ve|and|\+|/)\s*digital|analog\s*(?:&|ve|and|\+|/)\s*dijital|(?:digital|dijital)\s*(?:&|ve|and|\+|/)\s*analog')
ANALOG_RE = re.compile(r'\b(?:analog|analogue|ibreli|akrep|yelkovan|mechanical|mekanik|skeleton|tourbillon)\b')
DIGITAL_RE = re.compile(r'\b(?:digital|dijital|lcd|led|binary|terminal)\b')
FEATURE_PATTERNS = tuple((name, re.compile(pattern)) for name, pattern in (
    ('Hava Durumu', r'\bweather\b|hava\s*(?:durumu|tahmini)|\bforecast\b|\bsicaklik\w*|\btemperature\b|\bhumidity\b|\bnem\b|\buv\b'),
    ('Adım Sayısı', r'\bsteps?\b|\badim\w*|\bpedometer\b'),
    ('Pil', r'\bbattery\b|\bbatarya\w*|\bpil(?:i|in|ini|iniz|inizin|inizi|ler|leri)?\b|\bsarj\w*'),
    ('Nabız', r'\bheart[ -]*rate\b|\bbpm\b|\bnabiz\w*|kalp\s*atis\w*'),
    ('AOD', r'\baod\b|\balways[\s-]*on\b|surekli\s*(?:acik\s*)?ekran|her\s*zaman\s*(?:acik\s*)?ekran\w*'),
    ('Tarih', r'\bdate\b|\btarih\w*|\btakvim\w*|\bcalendar\b|\bweekday\b|day\s+of\s+(?:the\s+)?week|haftanin\s+gunu'),
))

def classify_display(title: str, description: str) -> str | None:
    title, description = evidence_text(title), evidence_text(description)
    # Explicit mixed display evidence wins over a marketing title such as Classic.
    if HYBRID_RE.search(title) or HYBRID_RE.search(description):
        return 'Hibrit'
    for text in (title, description):
        analog, digital = bool(ANALOG_RE.search(text)), bool(DIGITAL_RE.search(text))
        if analog and digital:
            return 'Hibrit'
        if analog:
            return 'Analog'
        if digital:
            return 'Dijital'
    return None

def feature_tags(text: str) -> list[str]:
    lines = evidence_text(text).splitlines()
    result = []
    for name, pattern in FEATURE_PATTERNS:
        for line in lines:
            if name == 'Pil':
                line = re.sub(r'\b(?:pil|batarya)\s*dostu\b|\bbattery[ -]*(?:friendly|efficient|saving)\b', '', line)
            if re.search(r'\b(?:desteklenmez|desteklemiyor|yoktur|unsupported|not supported)\b', line):
                continue
            if pattern.search(line):
                result.append(name)
                break
    return result

def tags_for(face: dict, reviews: dict) -> list[str]:
    if face.get('confidence') == 'app':
        return ['Uygulama']
    description = face.get('fullDescription') or face.get('description', '')
    review = reviews.get(face['key'])
    if review and review.get('evidence') == face.get('thumb'):
        display = review['display']
        if display not in DISPLAY_TAGS:
            raise ValueError(f"Invalid reviewed display: {face['key']}")
    else:
        display = classify_display(face.get('title', ''), description)
    return ([display] if display else []) + feature_tags(face.get('title', '') + '\n' + description)

def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Check without writing')
    args = parser.parse_args()
    data = json.loads(DATA_PATH.read_text(encoding='utf-8'))
    reviews = json.loads(REVIEW_PATH.read_text(encoding='utf-8'))
    changes, counts = 0, Counter()
    for face in data['faces']:
        tags = tags_for(face, reviews)
        changes += tags != face.get('tags', [])
        face['tags'] = tags
        counts.update(tags)
    if not args.check:
        DATA_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'records': len(data['faces']), 'changed': changes, 'tags': counts}, ensure_ascii=True))
    if args.check and changes:
        raise SystemExit(1)

if __name__ == '__main__':
    main()
