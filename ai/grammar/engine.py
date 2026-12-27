"""Phase 3 — Internal Design Grammar Engine.

Produces and validates a structured CarpetDesignSpec BEFORE any image or
knot-grid generation begins. This is the single source of composition truth
shared by the procedural engine, the prompt translator, and a future LoRA
inference pipeline.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from ai.config import KNOWLEDGE_BASE


class GrammarValidationError(ValueError):
    pass


def load_kb(path: Path = KNOWLEDGE_BASE) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def _match_style(kb: dict[str, Any], style: str | None, desc: str) -> dict[str, Any] | None:
    styles = kb["styles"]
    if style:
        key = style.upper()
        for s in styles:
            if s["class_label"] == key or key in s["class_label"]:
                return s
    text = (desc or "").lower()
    hints = {
        "herati": ["herati", "herat", "mahi", "هراتی", "ماهی", "هرات"],
        "khal_mohammadi": ["khal mohammadi", "خالمحمدی"],
        "baluchi": ["baluchi", "balochi", "بلوچی"],
        "turkmen": ["turkmen", "ترکمن"],
        "chechak": ["chechak", "چچک"],
        "hazaragi": ["hazaragi", "hazara", "هزاره"],
        "chobi": ["chobi", "چوبی"],
        "kazak": ["kazak", "قزاق"],
        "qarqin": ["qarqin", "soumak", "قرقین"],
        "badakhshan": ["badakhshan", "بدخشان"],
    }
    for needle, words in hints.items():
        if any(w in text for w in words):
            for s in styles:
                if needle in s["class_label"].lower():
                    return s
    return None


def build_spec(
    kb: dict[str, Any] | None = None,
    *,
    desc: str = "",
    style: str | None = None,
    region: str | None = None,
    size_cm: tuple[float, float] = (120, 180),
    knot_density_kpsi: int | None = None,
    palette: list[str] | None = None,
    border_style: str | None = None,
    complexity: float = 0.55,
    symmetry: str | None = None,
    variations: int = 4,
) -> dict[str, Any]:
    """Create a validated structured carpet specification."""
    kb = kb or load_kb()
    matched = _match_style(kb, style, desc)
    cl = matched["class_label"] if matched else (style.upper() if style else "TRADITIONAL_AFGHAN")

    # Cultural identity: region only from v5-verified style; explicit user region
    # is allowed as a user input but never auto-inferred from an image.
    verified_region = matched["region"] if matched else None
    if region and verified_region and region.strip().lower() not in verified_region.lower():
        raise GrammarValidationError(
            f"Region '{region}' conflicts with documented v5 region '{verified_region}' for {cl}"
        )
    chosen_region = region or verified_region

    base_palette = list(matched["color_palette"]) if matched else ["madder_red", "midnight_indigo", "ivory", "saffron_gold"]
    chosen_palette = (palette or base_palette)[:8]
    if not chosen_palette:
        raise GrammarValidationError("Color allocation must contain at least one yarn color")

    w_cm, h_cm = float(size_cm[0]), float(size_cm[1])
    if not (20 <= w_cm <= 600 and 20 <= h_cm <= 600):
        raise GrammarValidationError("Dimensions must be between 20 and 600 cm")
    aspect = round(w_cm / h_cm, 4)

    # Border hierarchy follows the v5 measured contrast plus optional user override.
    emphasis = (matched or {}).get("composition_rules", {}).get("border_emphasis", "moderate")
    bstyle = border_style or ("multi_guard_framed" if emphasis == "high" else "classic_framed")
    hierarchy = ["outer_guard", "main_border", "inner_guard", "field"]
    if bstyle == "minimal":
        hierarchy = ["outer_guard", "field"]

    motifs = list((matched or {}).get("motif_taxonomy") or ["geometric_repeating"])
    sym = symmetry or ((matched or {}).get("composition_rules") and "bilateral") or "bilateral"
    if sym not in ("bilateral", "rotational", "approximate_symmetry", "asymmetric"):
        raise GrammarValidationError(f"Unsupported symmetry type: {sym}")

    kpsi = knot_density_kpsi if knot_density_kpsi else int((matched or {}).get("knot_density_kpsi") or 160)
    if not (10 <= kpsi <= 400):
        raise GrammarValidationError("Knot density must be between 10 and 400 kpsi")
    knots_w = round((w_cm / 2.54) * (kpsi ** 0.5))
    knots_h = round((h_cm / 2.54) * (kpsi ** 0.5))

    spec = {
        "schema_version": "2.0",
        "design_class": cl,
        "style_name_fa": (matched or {}).get("style_name_fa"),
        "user_description": desc,
        "cultural_identity": {
            "region": chosen_region,
            "region_source": "user_input" if region else ("v5_verified" if verified_region else "unspecified"),
            "weave_type": (matched or {}).get("weave_type"),
            "attribution_policy": "documented_v5_only",
        },
        "layout": {
            "size_cm": [w_cm, h_cm],
            "aspect_ratio": aspect,
            "orientation": "portrait" if h_cm > w_cm else ("landscape" if w_cm > h_cm else "square"),
            "view": "orthographic_top_down_90deg",
        },
        "border_hierarchy": {
            "style": bstyle,
            "bands": hierarchy,
            "preserve_border_to_border_framing": True,
        },
        "medallion_structure": {
            "type": "central_medallion" if (matched and "medallion" in " ".join(motifs).lower()) else "repeating_field",
            "corner_spandrels": bstyle != "minimal",
            "proportion": round(0.30 + 0.25 * float(complexity), 3),
        },
        "motif_placement": {
            "repertoire": motifs,
            "density": round(float(complexity), 3),
            "rhythm": "symmetric_repeat",
        },
        "symmetry": {"axes": sym, "axes_count": 2 if sym == "bilateral" else (4 if sym == "rotational" else 1)},
        "color_allocation": {
            "tokens": chosen_palette,
            "yarn_count_limit": 8,
            "preserve_natural_dye_identity": True,
            "forbidden_augmentations": ["ColorJitter", "HueShift", "SaturationShift"],
        },
        "weaving_constraints": {
            "planned_kpsi": kpsi,
            "planned_knots": [knots_w, knots_h],
            "grid_cell_means_one_knot": True,
            "flat_no_perspective_no_shadows": True,
            "no_furniture_or_background_objects": True,
            "estimate_only": True,
        },
        "generation": {
            "variations": max(1, min(12, int(variations))),
            "originality_threshold": 0.86,
            "require_validation_before_render": True,
        },
    }
    validate_spec(spec)
    return spec


def validate_spec(spec: dict[str, Any]) -> list[str]:
    """Return validation errors; raise if called with strict=True."""
    errors: list[str] = []
    if not spec.get("layout") or not spec.get("border_hierarchy"):
        errors.append("missing layout or border hierarchy")
    if not (1 <= len(spec.get("color_allocation", {}).get("tokens", [])) <= 8):
        errors.append("color allocation must have 1..8 yarn tokens")
    if spec.get("cultural_identity", {}).get("region_source") not in (
        "user_input", "v5_verified", "unspecified"
    ):
        errors.append("invalid region source")
    if not spec.get("weaving_constraints", {}).get("grid_cell_means_one_knot"):
        errors.append("weaving constraint missing")
    if errors:
        raise GrammarValidationError("; ".join(errors))
    return errors


if __name__ == "__main__":
    s = build_spec(desc="A traditional Herati carpet with madder red and indigo", size_cm=(120, 180))
    print(json.dumps(s, ensure_ascii=False, indent=2)[:1200])
