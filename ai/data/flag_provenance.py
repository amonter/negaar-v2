"""Flag image records lacking verified museum/archival sources.

Adds `record_type` and `is_synthetic` to every record in data/unified_dataset.json
without modifying any existing fields, v5 metadata, grid data, or pipeline logic.
Verified reference datasets get `record_type: "verified_reference"`, `is_synthetic: false`.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
UNIFIED = ROOT / 'data' / 'unified_dataset.json'
VERIFIED_FILES = [
    'afghan_carpet_styles.json',
    'natural_dyes_and_materials.json',
    'weaving_production_benchmarks.json',
]

NOTES = {
    'v5_labeled': (
        'AI-generated 2x2 sheet tile from the author\'s v5 dataset (14 sheets x 4 tiles); '
        'style/region labels are author-provided, not verified against museum or archival sources.'
    ),
    'drive_archive': (
        'Image from the author\'s Google Drive archive with no verified museum/archival '
        'source URL; flagged so it is not misrepresented as a documented historical artifact.'
    ),
}


def main() -> int:
    doc = json.loads(UNIFIED.read_text(encoding='utf-8'))
    counts = {}
    for rec in doc['records']:
        src = rec.get('source')
        rec['record_type'] = 'synthetic_reference'
        rec['is_synthetic'] = True
        rec['provenance_note'] = NOTES.get(src, 'No verified museum/archival source URL.')
        counts[src] = counts.get(src, 0) + 1
    UNIFIED.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding='utf-8')

    for fname in VERIFIED_FILES:
        path = ROOT / 'data' / fname
        vdoc = json.loads(path.read_text(encoding='utf-8'))
        for rec in vdoc['records']:
            rec['record_type'] = 'verified_reference'
            rec['is_synthetic'] = False
        path.write_text(json.dumps(vdoc, ensure_ascii=False, indent=2), encoding='utf-8')

    print('Flagged unified_dataset.json records:', counts, 'total:', len(doc['records']))
    print('Marked verified reference datasets:', len(VERIFIED_FILES))
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
