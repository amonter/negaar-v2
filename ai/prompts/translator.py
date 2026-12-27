"""Phase 4 — Prompt Translator, Enhancer, Templates & Regional Prompt Library.

Converts a validated CarpetDesignSpec (plus UI selections and optional concept
blend) into an expert positive prompt, negative prompt, LoRA weight and
inference parameters for a future Flux/SDXL LoRA pipeline.
"""
from __future__ import annotations

from typing import Any

from ai.grammar.engine import build_spec, load_kb

NEGATIVE_BASE = (
    "perspective, tilted angle, curled edges, folds, shadows, furniture, room background, "
    "people, text, watermarks, logos, 3d render, photorealistic room staging, "
    "color jitter, hue shift, oversaturated synthetic dyes, blurry motifs, duplicate reference image"
)

PROMPT_TEMPLATES = {
    "production": (
        "Orthographic 90-degree overhead view of a flat, border-to-border hand-knotted "
        "Afghan carpet, {region_phrase}{style_phrase}, {motifs}, {border}, {symmetry}, "
        "natural vegetable dye palette of {palette}, weaving grid legible, clean edges, "
        "ultra high resolution textile scan, suitable for knot-by-knot weaving map conversion"
    ),
    "concept_blend": (
        "Orthographic 90-degree overhead flat Afghan carpet fusing {primary_style} structure "
        "with {secondary_concept}, preserving authentic {region_phrase} border hierarchy, "
        "{motifs}, {palette}, natural vegetable dyes, no perspective, production-ready"
    ),
    "recolor": (
        "Orthographic 90-degree overhead flat Afghan carpet, {style_phrase}, identical "
        "motif geometry and border hierarchy, recolored with natural vegetable dyes {palette}, "
        "preserving knot structure and proportions"
    ),
}

REGIONAL_LIBRARY: dict[str, dict[str, Any]] = {
    "HERATI_MAHI_CLASSIC": {
        "phrase": "in the Herati (mahi) tradition",
        "notes": "flowing vines, leaves and diamonds around a central rosette",
        "weave": "hand-knotted pile",
    },
    "KHAL_MOHAMMADI_PAFILI": {
        "phrase": "in the Khal Mohammadi tradition",
        "notes": "deep oxblood red field with elephant-foot (pa fili) guls",
        "weave": "hand-knotted pile",
    },
    "BALOCHI_WESTERN": {
        "phrase": "in the Baluchi weaving tradition",
        "notes": "bold geometric tribal motifs and dark ground",
        "weave": "hand-knotted pile",
    },
    "TURKMEN_NORTH": {
        "phrase": "in the northern Turkmen-style tradition",
        "notes": "repeating gul medallions and guard borders",
        "weave": "hand-knotted pile",
    },
    "HAZARAGI_BAMIAN": {
        "phrase": "in the Hazaragi tradition associated with Bamian",
        "notes": "geometric medallions and bold contrasting borders",
        "weave": "hand-knotted pile",
    },
    "CHOBI_VEGETABLE_DYE": {
        "phrase": "in the Chobi vegetable-dye tradition",
        "notes": "soft natural vegetable dye palette, understated field",
        "weave": "hand-knotted pile",
    },
    "CHECHAK_BALKH": {
        "phrase": "in the Chechak tradition documented for Balkh",
        "notes": "dense geometric star-blossom lattice",
        "weave": "hand-knotted pile",
    },
    "AFGHAN_KAZAK_KUNDUZ_MODERN": {
        "phrase": "in the contemporary Afghan Kazak style documented for Kunduz",
        "notes": "bold geometric medallions with vivid natural dyes",
        "weave": "hand-knotted pile",
    },
    "QARQIN_SOUMAK_SUZANI": {
        "phrase": "in the Soumak/Suzani-inspired Qarqin tradition",
        "notes": "embroidered-looking geometric motifs on a flat weave",
        "weave": "soumak flatweave",
    },
}


def build_regional_library(kb: dict[str, Any] | None = None) -> dict[str, dict[str, Any]]:
    """Extend static regional phrases with every v5 class (documented only)."""
    kb = kb or load_kb()
    lib = dict(REGIONAL_LIBRARY)
    for s in kb["styles"]:
        cl = s["class_label"]
        if cl not in lib:
            region = s.get("region") or "Afghan"
            lib[cl] = {
                "phrase": f"in the documented {cl.replace('_', ' ').title()} tradition",
                "notes": ", ".join(s.get("motif_taxonomy", [])[:3]),
                "weave": s.get("weave_type") or "hand-knotted",
                "region": region,
            }
        else:
            lib[cl]["region"] = s.get("region") or ""
    return lib


def enhance(spec: dict[str, Any], *, template: str = "production",
            concept_blend: str | None = None, authenticity: float = 0.85) -> dict[str, Any]:
    """Expand a validated spec into an expert generation prompt bundle."""
    lib = build_regional_library()
    cl = spec["design_class"]
    entry = lib.get(cl, {"phrase": "in an authentic Afghan carpet tradition", "notes": "", "weave": "hand-knotted"})
    region = spec["cultural_identity"]["region"]
    region_phrase = f"associated with {region}, " if region else ""
    style_phrase = entry["phrase"]
    motifs = ", ".join(spec["motif_placement"]["repertoire"][:6]) or "traditional geometric motifs"
    palette = ", ".join(spec["color_allocation"]["tokens"])
    border = spec["border_hierarchy"]["style"].replace("_", " ")
    sym = spec["symmetry"]["axes"].replace("_", " ")
    w, h = spec["layout"]["size_cm"]
    kpsi = spec["weaving_constraints"]["planned_kpsi"]

    if concept_blend and template == "production":
        template = "concept_blend"
    fmt = {
        "region_phrase": region_phrase, "style_phrase": style_phrase, "motifs": motifs,
        "border": border, "symmetry": sym, "palette": palette,
        "primary_style": cl.replace("_", " ").title(),
        "secondary_concept": concept_blend,
    }
    positive = PROMPT_TEMPLATES[template].format(**fmt)
    positive += (
        f". Size {w:g} x {h:g} cm, planned density ~{kpsi} knots per square inch, "
        f"dye characteristics: natural madder, indigo, walnut and vegetable dyes, "
        f"weave structure: {entry['weave']}."
    )
    if concept_blend:
        positive += f" Creative direction: {concept_blend}; preserve authentic {cl.replace('_', ' ').title()} identity."
    if spec["user_description"]:
        positive += f" User brief: {spec['user_description'][:300]}"

    # LoRA weight and inference parameters scale honestly with authenticity slider.
    a = max(0.0, min(1.0, float(authenticity)))
    return {
        "positive_prompt": positive,
        "negative_prompt": NEGATIVE_BASE,
        "lora_weight": round(0.55 + 0.40 * a, 2),
        "inference_params": {
            "steps": 30,
            "guidance_scale": 7.0,
            "sampler": "dpmpp_2m",
            "scheduler": "karras",
            "clip_skip": 1,
            "seed": "random",
            "output_view": "orthographic_top_down_flat",
            "color_augmentation": False,
        },
        "design_spec": spec,
        "regional_entry": entry,
        "region_policy": "documented_v5_only",
    }


def translate_ui(payload: dict[str, Any]) -> dict[str, Any]:
    """One-call entry point from the studio UI selections -> prompt bundle."""
    spec = build_spec(
        desc=payload.get("desc", ""),
        style=payload.get("style"),
        region=payload.get("region"),
        size_cm=tuple(payload.get("size_cm") or [120, 180]),
        knot_density_kpsi=payload.get("knot_density_kpsi"),
        palette=payload.get("palette"),
        border_style=payload.get("border_style"),
        complexity=float(payload.get("complexity") or 0.55),
        symmetry=payload.get("symmetry"),
        variations=int(payload.get("variations") or 4),
    )
    return enhance(
        spec,
        template=payload.get("template", "production"),
        concept_blend=payload.get("concept_blend"),
        authenticity=float(payload.get("authenticity") or 0.85),
    )


if __name__ == "__main__":
    bundle = translate_ui({"desc": "Design a modern Herat carpet", "size_cm": [120, 180]})
    print(bundle["positive_prompt"][:500])
