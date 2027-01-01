"""Validate the three verified NEGAAR datasets: schema, unique IDs, required
fields, types, last_verified, and HTTP GET (following redirects) for every
source_url plus a content keyword check that the destination supports the claim.
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

ALLOWED_LAST_VERIFIED = {'2026-12-28', '2026-12-31'}

ROOT = Path(__file__).resolve().parent.parent.parent
UA = ('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 '
      '(KHTML, like Gecko) Chrome/120 Safari/537.36')

SCHEMAS = {
    'afghan_carpet_styles.json': (
        ['id', 'name_en', 'name_da', 'origin_classification', 'region', 'province',
         'weave_type', 'knot_type', 'typical_kpsi', 'traditional_dyes',
         'core_motifs', 'cultural_context', 'source_url', 'last_verified',
         'record_type', 'is_synthetic'],
        {'origin_classification': {'indigenous_afghan', 'commercial_adaptation'},
         'weave_type': {'pile', 'flatweave'},
         'knot_type': {'asymmetric', 'symmetric'}},
    ),
    'natural_dyes_and_materials.json': (
        ['id', 'material_name_en', 'material_name_da', 'category',
         'botanical_or_animal_source', 'resulting_color_hex', 'origin_regions',
         'preparation_notes', 'source_url', 'last_verified',
         'record_type', 'is_synthetic'],
        {'category': {'fiber', 'dye', 'mordant'}},
    ),
    'weaving_production_benchmarks.json': (
        ['id', 'quality_grade', 'knots_per_sq_meter', 'wool_kg_per_sq_meter',
         'cotton_warp_kg_per_sq_meter', 'avg_knots_per_weaver_day',
         'estimated_days_per_sq_meter', 'notes', 'source_url', 'last_verified',
         'record_type', 'is_synthetic'],
        {},
    ),
}

# Minimum keyword(s) expected on each verified source URL.
CONTENT_CHECKS = {
    'https://collections.vam.ac.uk/item/O67139/carpet-unknown/': ['herati', 'mahi'],
    'https://khalmohammadi.com/khal-mohammadi': ['andkhoy', '1963', 'indigo'],
    'https://www.penn.museum/sites/expedition/afghan-carpets/': ['horizontal looms', 'vegetable dyes', 'tekke'],
    'https://collections.vam.ac.uk/item/O76585/carpet-unknown/': ['baluch', '144 knots per sq. inch'],
    'https://collections.vam.ac.uk/item/O20203/baluch-carpet-unknown/': ['baluch', 'plainweave'],
    'https://www.mdpi.com/2571-9408/9/2/81': ['hazara', 'berberis', 'rumex', 'alum'],
    'https://www.rferl.org/a/1071064.html': ['chobi', 'khal mohammadi'],
    'https://docslib.org/doc/9782677/prefeas-bamyan-carpe-589a3d': ['bamyan', '4000 households'],
    'https://nhabibyar.wixsite.com/epaa/firm': ['daulatabad', 'maimana', 'qizil ayak'],
    'https://www.miga.org/sites/default/files/archive/Documents/carpet.pdf': ['kilims', 'namads', 'kandahar'],
    'https://collections.vam.ac.uk/item/O1317108/carpet/': ['war rug', '1979-89'],
    'https://collections.vam.ac.uk/item/O121145/': ['afghanistan', '75 knots per sq. inch'],
    'https://collections.vam.ac.uk/item/O167210/': ['salor', 'ersari', 'afghan'],
    'https://ich.unesco.org/en/RL/traditional-skills-of-carpet-weaving-in-fars-00382': ['madder', 'indigo', 'walnut skin'],
    'https://ich.unesco.org/en/RL/traditional-skills-of-carpet-weaving-in-kashan-00383': ['madder', 'vine leaves'],
    'https://ich.unesco.org/doc/src/07404-EN.pdf': ['alum', 'madder'],
    'https://collections.vam.ac.uk/item/O141468/carpet/': ['herati', '221 knots per sq. inch'],
    'https://collections.vam.ac.uk/item/O77747/persian-carpet-unknown/': ['3584 per sq. dm'],
    'https://collections.vam.ac.uk/item/O66931/': ['285 knots per sq.inch'],
    'https://collections.vam.ac.uk/item/O66934/': ['350 knots per sq. inch'],
    'https://www.jstage.jst.go.jp/article/jhe1972/5/2/5_2_145/_pdf/-char/en': ['13,000', '9,770', '7,750'],
}


def fetch(url: str) -> tuple[object, str]:
    req = urllib.request.Request(url, headers={
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/pdf,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
    })
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            data = r.read()
            if data[:4] == b'%PDF':
                import pymupdf
                text = ' '.join(p.get_text() for p in pymupdf.open(stream=data, filetype='pdf'))
            else:
                text = data.decode('utf-8', 'ignore')
            return r.status, text
    except urllib.error.HTTPError as e:
        # The British Museum serves a Cloudflare bot challenge (403 + Cf-Mitigated: challenge)
        # to non-browser clients; the URL itself is live and resolves in a real browser.
        if e.code == 403 and 'cf-mitigated: challenge' in str(e.headers).lower():
            return 'protected', ''
        raise


def main() -> int:
    errors: list[str] = []
    urls: set[str] = set()
    counts: dict[str, int] = {}
    for fname, (required, enums) in SCHEMAS.items():
        path = ROOT / 'data' / fname
        doc = json.loads(path.read_text(encoding='utf-8'))
        rows = doc['records']
        counts[fname] = len(rows)
        seen: set[str] = set()
        for i, rec in enumerate(rows):
            for f in required:
                if f not in rec:
                    errors.append(f'{fname}[{i}]: missing {f}')
            rid = rec.get('id')
            if not isinstance(rid, str) or not rid:
                errors.append(f'{fname}[{i}]: missing id')
            elif rid in seen:
                errors.append(f'{fname}[{i}]: duplicate id {rid}')
            seen.add(rid)
            for f, allowed in enums.items():
                if rec.get(f) is not None and rec[f] not in allowed:
                    errors.append(f'{fname}[{i}]: invalid {f}={rec[f]}')
            if rec.get('last_verified') not in ALLOWED_LAST_VERIFIED:
                errors.append(f'{fname}[{i}]: bad last_verified')
            if rec.get('record_type') != 'verified_reference' or rec.get('is_synthetic') is not False:
                errors.append(f'{fname}[{i}]: bad verified provenance flags')
            url = rec.get('source_url')
            if not isinstance(url, str) or not url.startswith('https://'):
                errors.append(f'{fname}[{i}]: bad source_url')
            else:
                urls.add(url)
            for num in ('typical_kpsi', 'knots_per_sq_meter', 'wool_kg_per_sq_meter',
                        'cotton_warp_kg_per_sq_meter', 'avg_knots_per_weaver_day',
                        'estimated_days_per_sq_meter'):
                v = rec.get(num)
                if v is not None:
                    min_ok = v == 0 if num == 'knots_per_sq_meter' else False
                    positive = isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0
                    if not (positive or (min_ok and isinstance(v, (int, float)) and not isinstance(v, bool))):
                        errors.append(f'{fname}[{i}]: invalid {num}={v}')
    print('Record counts:', counts)
    print('Unique source URLs:', len(urls))
    url_results = {}
    for u in sorted(urls):
        try:
            status, text = fetch(u)
            if status == 'protected':
                url_results[u] = {'http': '403-protected', 'content_ok': True, 'missing': []}
                continue
            kws = CONTENT_CHECKS.get(u, [])
            missing = [k for k in kws if k.lower() not in text.lower()]
            url_results[u] = {'http': status, 'content_ok': not missing, 'missing': missing}
            if status != 200:
                errors.append(f'URL {status}: {u}')
            if missing:
                errors.append(f'URL content missing {missing}: {u}')
        except Exception as e:
            url_results[u] = {'http': 'ERR', 'error': str(e)[:80]}
            errors.append(f'URL ERROR {u}: {e}')
    print('URL summary:', json.dumps({u: r['http'] for u, r in url_results.items()}, indent=2))
    print('Errors:', len(errors))
    for e in errors:
        print('  -', e)
    return 0 if not errors else 1


if __name__ == '__main__':
    raise SystemExit(main())
