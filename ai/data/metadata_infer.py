"""Metadata inference for UNLABELED images only.

Design principles:
- Never invent geographic provenance. `region` is always None for unlabeled
  images because a photograph alone cannot verify where a carpet was woven.
- Color, symmetry, border and medallion features are measured from pixels.
- Motif/style suggestions come from nearest verified v5 records with an
  explicit similarity score; low-confidence suggestions are left unset.
"""
from __future__ import annotations

import colorsys
from typing import Any

from ai.config import MOTIF_MATCH_MIN
from ai.data.vision import descriptor_similarity

# Representative v5-compatible dye tokens by hue/lightness family.
DYE_TOKENS: dict[str, tuple[str, str, str]] = {
    "red": ("madder_red", "deep_oxblood_red", "pomegranate_crimson"),
    "blue": ("midnight_indigo", "indigo", "lapis_indigo"),
    "cream": ("ivory", "undyed_ivory", "warm_cream"),
    "gold": ("saffron_gold", "antique_gold", "ochre"),
    "green": ("forest_green", "sage_green", "emerald_green"),
    "brown": ("walnut_brown", "espresso_brown", "terracotta"),
    "black": ("charcoal_black", "charcoal", "charcoal_slate"),
    "teal": ("turquoise", "deep_teal", "mineral_teal"),
    "gray": ("pearl_gray", "slate_gray", "taupe"),
}


def hex_to_family(hex_color: str) -> str:
    h = hex_color.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
    hue, light, sat = colorsys.rgb_to_hls(r, g, b)
    deg = hue * 360.0
    if light > 0.78 and sat < 0.35:
        return "cream"
    if light < 0.16:
        return "black"
    if sat < 0.16:
        return "gray"
    if 160 <= deg <= 205:
        return "teal"
    if 205 < deg <= 265:
        return "blue"
    if 85 < deg <= 160:
        return "green"
    if 35 < deg <= 85:
        return "gold"
    if 18 < deg <= 35 and light < 0.48:
        return "brown"
    if deg <= 18 or deg > 330:
        return "red" if light < 0.55 else "brown"
    return "brown"


def palette_from_colors(dominant: list[dict[str, Any]]) -> list[str]:
    """Map measured dominant colors to v5-compatible dye tokens (deduplicated)."""
    out: list[str] = []
    for item in dominant:
        fam = hex_to_family(item["hex"])
        # pick token by lightness tier for a little more fidelity
        h = item["hex"].lstrip("#")
        r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))
        light = colorsys.rgb_to_hls(r, g, b)[1]
        tier = 2 if light > 0.62 else (0 if light < 0.30 else 1)
        token = DYE_TOKENS[fam][tier]
        if token not in out:
            out.append(token)
    return out


def infer_symmetry(sym: dict[str, float]) -> tuple[str, float]:
    h, v, r180 = sym["horizontal"], sym["vertical"], sym["rot180"]
    best = min(h, v, r180)
    conf = round(max(0.0, min(1.0, 1.0 - best * 1.6)), 3)
    if best < 0.30:
        label = "bilateral" if min(h, v) < r180 else "rotational_180"
    elif best < 0.65:
        label = "approximate_symmetry"
    else:
        label = "asymmetric_or_photo_angle"
    return label, conf


def infer_border(border: dict[str, float], sym: dict[str, float]) -> tuple[str, float]:
    # A photographed carpet usually shows a distinct framed border band.
    contrast = border["contrast"]
    conf = round(max(0.0, min(1.0, contrast / 35.0)), 3)
    if contrast >= 18:
        return "distinct_framed_border", conf
    if contrast >= 8:
        return "subtle_border", conf
    return "border_not_detected", conf


def infer_medallion(im_descriptor: dict[str, Any]) -> tuple[bool, float]:
    """Central focal contrast vs. surrounding field (weak heuristic)."""
    sym = im_descriptor.get("symmetry", {})
    score = 1.0 - min(sym.get("horizontal", 1.0), sym.get("vertical", 1.0))
    conf = round(max(0.0, min(0.75, score)), 3)
    return (conf >= 0.35), conf


def infer_metadata(visual: dict[str, Any], labeled_records: list[dict[str, Any]]) -> dict[str, Any]:
    """Infer standardized v5-compatible metadata for one unlabeled image."""
    dominant = visual.get("dominant_colors", [])
    palette = palette_from_colors(dominant)
    sym_label, sym_conf = infer_symmetry(visual.get("symmetry", {}))
    border_label, border_conf = infer_border(visual.get("border", {}), visual.get("symmetry", {}))
    has_medallion, med_conf = infer_medallion(visual)

    # Nearest verified v5 records by local perceptual similarity.
    ranked = sorted(
        ((descriptor_similarity(visual, r["visual"]), r) for r in labeled_records),
        key=lambda x: -x[0],
    )
    top = ranked[:3]
    best_score, best_rec = top[0] if top else (0.0, None)
    inferred_style = None
    motifs: list[str] = []
    if best_rec and best_score >= MOTIF_MATCH_MIN:
        inferred_style = best_rec["v5"]["class_label"]
        motifs = list(best_rec["metadata"].get("primary_motifs") or [])

    overall = round(
        0.35 * best_score + 0.25 * sym_conf + 0.20 * border_conf + 0.20 * med_conf, 3
    )
    return {
        "region": None,  # never invented from pixels
        "weave_type": None,  # cannot be verified from an overhead image alone
        "primary_motifs": motifs,
        "color_palette": palette,
        "dominant_colors": [c["hex"] for c in dominant],
        "border_style": border_label,
        "central_medallion": has_medallion,
        "symmetry_type": sym_label,
        "confidence_score": overall,
        "inference": {
            "method": "local_perceptual_nearest_neighbor + pixel_geometry",
            "region_policy": "unverified_from_image_left_null",
            "nearest_verified": [
                {
                    "record_id": r["record_id"],
                    "class_label": r["v5"]["class_label"],
                    "similarity": score,
                }
                for score, r in top
            ],
        },
        "inferred_style": inferred_style,
    }
