"""Phase 2 — Build the reusable Afghan Carpet Knowledge Base from verified data.

Every cultural/regional statement in the KB is sourced directly from the
immutable v5 records; nothing is invented. Aggregate visual statistics are
measured from the unified dataset images.
"""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path
from typing import Any

import numpy as np

from ai.config import KNOWLEDGE_BASE, UNIFIED_DATASET


def build_knowledge_base(dataset_path: Path = UNIFIED_DATASET,
                         out_path: Path = KNOWLEDGE_BASE) -> dict[str, Any]:
    data = json.loads(dataset_path.read_text(encoding="utf-8"))
    records = data["records"]
    verified = [r for r in records if r["source"] == "v5_labeled"]

    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in verified:
        groups[r["v5"]["class_label"]].append(r)

    palette_tokens: set[str] = set()
    motif_tokens: set[str] = set()
    styles: list[dict[str, Any]] = []
    for label in sorted(groups):
        rows = groups[label]
        v0 = rows[0]["v5"]
        motifs = sorted({m for r in rows for m in (r["v5"].get("primary_motifs") or [])})
        pal = sorted({c for r in rows for c in (r["v5"].get("color_palette") or [])})
        palette_tokens.update(pal)
        motif_tokens.update(motifs)
        dom = [c["hex"] for r in rows for c in (r["visual"].get("dominant_colors") or [])]
        sym = np.mean([min(r["visual"]["symmetry"]["horizontal"],
                           r["visual"]["symmetry"]["vertical"])
                       for r in rows])
        contrast = np.mean([r["visual"]["border"]["contrast"] for r in rows])
        styles.append({
            "class_label": label,
            "style_name_fa": v0.get("style_name_fa"),
            "region": v0.get("region"),
            "weave_type": v0.get("weave_type"),
            "knot_density_kpsi": v0.get("knot_density_kpsi"),
            "motif_taxonomy": motifs,
            "color_palette": pal,
            "measured_dominant_colors": dom[:24],
            "geometry": {
                "avg_bilateral_symmetry_error": round(float(sym), 4),
                "avg_border_contrast": round(float(contrast), 2),
                "visual_complexity": round(float(np.mean([
                    1.0 - min(r["visual"]["symmetry"]["horizontal"],
                              r["visual"]["symmetry"]["vertical"]) for r in rows
                ])), 4),
            },
            "composition_rules": _composition_rules(pal, motifs, contrast),
            "cultural_identity": {
                "source": "afghan_carpet_image_backed_dataset_v5.json",
                "verified_samples": len(rows),
                "sample_ids": [r["record_id"] for r in rows],
                "attribution_policy": "region recorded only as stated in v5; never inferred from pixels",
            },
            "confidence": "verified",
        })

    kb = {
        "schema_version": "2.0",
        "name": "NEGAAR Afghan Carpet Knowledge Base",
        "sources": {
            "single_source_of_truth": "afghan_carpet_image_backed_dataset_v5.json",
            "unified_records": len(records),
            "verified_labeled_records": len(verified),
            "unlabeled_inferred_records": sum(1 for r in records if r["source"] != "v5_labeled"),
        },
        "heritage_policy": {
            "no_invented_history": True,
            "no_pixel_based_region_claims": True,
            "separate_motif_from_provenance": True,
            "note": "Regional and historical references are limited to documented v5 metadata.",
        },
        "motif_taxonomy": sorted(motif_tokens),
        "color_lexicon": sorted(palette_tokens),
        "styles": styles,
        "composition_rules_global": {
            "border_hierarchy": ["outer_guard", "main_border", "inner_guard", "field"],
            "symmetry_default": "bilateral_or_rotational",
            "weaving_constraints": [
                "flat_orthographic_top_down",
                "border_to_border_framing",
                "no_perspective_no_shadows",
                "palette_quantizable_to_yarn_colors",
            ],
            "color_fidelity": "natural_vegetable_dye_preserved_no_color_augmentation",
        },
    }
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(kb, ensure_ascii=False, indent=2), encoding="utf-8")
    return kb


def _composition_rules(palette: list[str], motifs: list[str], border_contrast: float) -> dict[str, Any]:
    return {
        "palette_limit": min(8, max(4, len(palette))),
        "palette_hint": palette[:5],
        "motif_repertoire": motifs[:6],
        "border_emphasis": "high" if border_contrast >= 18 else "moderate",
        "field_ratio": "balanced" if border_contrast >= 12 else "field_dominant",
        "preserve_natural_dye_identity": True,
    }


if __name__ == "__main__":
    kb = build_knowledge_base()
    print(f"Knowledge base written: {len(kb['styles'])} styles, "
          f"{len(kb['motif_taxonomy'])} motifs, {len(kb['color_lexicon'])} dye tokens")
