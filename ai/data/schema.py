"""Unified dataset schema and consistency checks.

The v5 metadata is immutable: every original field is preserved verbatim under
`v5`. Only records that had no v5 label receive inferred metadata, and every
inferred field carries its method and confidence.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

REQUIRED_V5_FIELDS = (
    "sample_id", "batch_sheet", "tile_pos", "image_filename", "split",
    "class_label", "style_name_fa", "region", "weave_type",
    "knot_density_kpsi", "primary_motifs", "color_palette", "caption_en",
)

METADATA_FIELDS = (
    "region", "weave_type", "primary_motifs", "color_palette",
    "dominant_colors", "border_style", "central_medallion",
    "symmetry_type", "confidence_score",
)


def make_labeled_record(v5: dict[str, Any], image_path: str, visual: dict[str, Any]) -> dict[str, Any]:
    """Wrap an immutable v5 record with its resolved image + visual descriptor."""
    return {
        "record_id": v5["sample_id"],
        "source": "v5_labeled",
        "label_source": "verified",
        "image_path": image_path,
        "image_filename": v5["image_filename"],
        "split": v5["split"],
        "metadata": {
            "region": v5.get("region"),
            "weave_type": v5.get("weave_type"),
            "primary_motifs": list(v5.get("primary_motifs") or []),
            "color_palette": list(v5.get("color_palette") or []),
            "dominant_colors": visual.get("dominant_colors", []),
            "border_style": None,
            "central_medallion": None,
            "symmetry_type": None,
            "confidence_score": 1.0,
        },
        "visual": visual,
        "v5": dict(v5),  # never mutated
    }


def make_archive_record(record_id: str, image_path: str, visual: dict[str, Any],
                        metadata: dict[str, Any]) -> dict[str, Any]:
    return {
        "record_id": record_id,
        "source": "drive_archive",
        "label_source": "inferred" if metadata.get("confidence_score", 0) > 0 else "unlabeled",
        "image_path": image_path,
        "image_filename": Path(image_path).name,
        "split": None,
        "metadata": metadata,
        "visual": visual,
        "v5": None,
    }


def validate_record(rec: dict[str, Any]) -> list[str]:
    errors: list[str] = []
    for key in ("record_id", "source", "label_source", "image_path", "split", "metadata", "visual"):
        if key not in rec:
            errors.append(f"missing {key}")
    if not Path(rec.get("image_path", "")).exists():
        errors.append("image file missing")
    if rec.get("split") not in ("train", "val", "test"):
        errors.append("invalid split")
    if rec.get("source") == "v5_labeled":
        v5 = rec.get("v5") or {}
        for f in REQUIRED_V5_FIELDS:
            if f not in v5:
                errors.append(f"v5 missing {f}")
        if rec["record_id"] != v5.get("sample_id"):
            errors.append("id mismatch")
    meta = rec.get("metadata") or {}
    score = meta.get("confidence_score")
    if score is not None and not (0.0 <= float(score) <= 1.0):
        errors.append("confidence out of range")
    return errors


def validate_dataset(records: list[dict[str, Any]]) -> dict[str, Any]:
    """Return a consistency report; never silently drops anomalies."""
    errors: list[str] = []
    seen_ids: set[str] = set()
    splits: dict[str, int] = {"train": 0, "val": 0, "test": 0}
    sources: dict[str, int] = {}
    classes: dict[str, int] = {}
    for rec in records:
        rid = rec["record_id"]
        if rid in seen_ids:
            errors.append(f"duplicate record_id: {rid}")
        seen_ids.add(rid)
        errors.extend(f"{rid}: {e}" for e in validate_record(rec))
        splits[rec["split"]] = splits.get(rec["split"], 0) + 1
        sources[rec["source"]] = sources.get(rec["source"], 0) + 1
        cls = (rec.get("v5") or {}).get("class_label") or rec["metadata"].get("inferred_style")
        if cls:
            classes[cls] = classes.get(cls, 0) + 1
    return {
        "total": len(records),
        "splits": splits,
        "sources": sources,
        "classes": classes,
        "errors": errors,
        "ok": not errors,
    }
