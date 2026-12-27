"""Phase 1 — Data ingestion, 2x2 sheet splitting, dedupe, inference, split.

Usage:
    python3 -m ai.data.ingest

The v5 JSON is the immutable single source of truth for all 56 labeled tiles.
Only unlabeled archive images receive inferred metadata.
"""
from __future__ import annotations

import hashlib
import json
import re
from collections import defaultdict
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from ai.config import (
    DATASET_REPORT,
    DEDUP_DHASH_MAX,
    DEDUP_PHASH_MAX,
    DRIVE_ARCHIVE,
    IMAGES_DIR,
    SHEETS_DIR,
    SPLIT_RATIOS,
    UNIFIED_DATASET,
    V5_CATALOG_PDF,
    V5_JSON,
)
from ai.data.metadata_infer import infer_metadata
from ai.data.schema import make_archive_record, make_labeled_record, validate_dataset
from ai.data.vision import descriptor_similarity, hamming, load_rgb, save_optimized, visual_descriptor

# Exact batch-sheet -> catalog image order from the Dari PDF's sheet labels.
PDF_SHEET_ORDER = [
    "image__6MFgD.png", "image_zrDqO8.png", "image_qaybT5.png", "image_TR7jFT.png",
    "image_Z77jHd.png", "image_0af9wN.png", "image_OI5FBi.png", "image_5qn5M9.png",
    "image_DMKku_.png", "image_AdGA9P.png",
]
TILE_BOXES = {
    "top_left": (0, 0, 0.5, 0.5),
    "top_right": (0.5, 0, 1.0, 0.5),
    "bottom_left": (0, 0.5, 0.5, 1.0),
    "bottom_right": (0.5, 0.5, 1.0, 1.0),
}


def md5_file(path: Path) -> str:
    return hashlib.md5(path.read_bytes()).hexdigest()


def extract_pdf_sheets(pdf_path: Path, out_dir: Path) -> dict[str, Path]:
    """Extract the 10 embedded 2x2 sheets and name them by their v5 batch_sheet."""
    import pymupdf

    out_dir.mkdir(parents=True, exist_ok=True)
    doc = pymupdf.open(pdf_path)
    seen: set[str] = set()
    imgs: list[Path] = []
    for page in doc:
        for img in page.get_images(full=True):
            info = doc.extract_image(img[0])
            digest = hashlib.md5(info["image"]).hexdigest()
            if digest in seen or info["width"] < 800:
                continue
            seen.add(digest)
            fn = out_dir / f"pdf_sheet_{len(imgs):02d}.{info['ext']}"
            fn.write_bytes(info["image"])
            imgs.append(fn)
    doc.close()
    if len(imgs) != len(PDF_SHEET_ORDER):
        raise RuntimeError(f"Expected {len(PDF_SHEET_ORDER)} PDF sheets, found {len(imgs)}")
    return dict(zip(PDF_SHEET_ORDER, imgs))


def prepare_batches(source_dir: Path, sheets_dir: Path, v5_samples: list[dict[str, Any]]) -> dict[str, Path]:
    """Resolve all 14 batch sheets (10 from PDF, 4 BATCH_NEW from Drive archive)."""
    sheets_dir.mkdir(parents=True, exist_ok=True)
    by_batch = extract_pdf_sheets(V5_CATALOG_PDF if source_dir == V5_JSON.parent else source_dir / V5_CATALOG_PDF.name,
                                  sheets_dir / "pdf")
    drive_sheets = sorted(
        p for p in (source_dir / "drive_archive").glob("image_*.jpg")
        if Image.open(p).size == (895, 1120)
    )
    pdf_hashes = {md5_file(p) for p in by_batch.values()}
    unmatched = [p for p in drive_sheets if md5_file(p) not in pdf_hashes]

    # Collision-aware global assignment of the 4 BATCH_NEW sheets.
    # Picking by caption color alone caused 4 tile-level duplicates against the
    # 40 PDF-labeled tiles; this searches permutations to minimise collisions.
    new_batches = ["BATCH_NEW_01", "BATCH_NEW_02", "BATCH_NEW_03", "BATCH_NEW_04"]
    caption_tokens: dict[str, set[str]] = defaultdict(set)
    for s in v5_samples:
        if s["batch_sheet"] in new_batches:
            caption_tokens[s["batch_sheet"]].update(s.get("color_palette") or [])

    def tile_desc(sheet: Path, pos: str) -> dict[str, Any]:
        im = load_rgb(sheet, max_side=4096)
        w, h = im.size
        fx0, fy0, fx1, fy1 = TILE_BOXES[pos]
        tile = im.crop((int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h)))
        tw, th = tile.size
        tile = tile.crop((int(tw * 0.01), int(th * 0.01), int(tw * 0.99), int(th * 0.99)))
        from ai.data.vision import (
            border_metrics, color_histogram, dhash, dominant_colors, phash, symmetry_metrics,
        )
        return {
            "phash": phash(tile), "dhash": dhash(tile),
            "dominant_colors": dominant_colors(tile),
            "histogram": [round(v, 5) for v in color_histogram(tile)],
            "symmetry": symmetry_metrics(tile), "border": border_metrics(tile),
        }

    fixed = [
        (s["sample_id"], tile_desc(by_batch[s["batch_sheet"]], s["tile_pos"]))
        for s in v5_samples if s["batch_sheet"] in by_batch
    ]
    new_samples = [s for s in v5_samples if s["batch_sheet"] in new_batches]
    cached: dict[tuple[str, Path], tuple[float, dict[str, dict[str, Any]]]] = {}
    for b in new_batches:
        for p in unmatched:
            im = load_rgb(p)
            cap = _token_match_score(im, caption_tokens[b])
            tiles = {s["sample_id"]: tile_desc(p, s["tile_pos"])
                     for s in new_samples if s["batch_sheet"] == b}
            cached[(b, p)] = (cap, tiles)

    def collision_cost(tiles: dict[str, dict[str, Any]]) -> float:
        cost = 0.0
        for sid, d in tiles.items():
            for other_id, od in fixed + [(k, v) for k, v in tiles.items() if k != sid]:
                if hamming(d["phash"], od["phash"]) <= DEDUP_PHASH_MAX and \
                   hamming(d["dhash"], od["dhash"]) <= DEDUP_DHASH_MAX:
                    cost += 1.0
        return cost

    import itertools
    best_perm, best_score = None, -1e9
    for perm in itertools.permutations(unmatched, len(new_batches)):
        mapping = dict(zip(new_batches, perm))
        cap = sum(cached[(b, mapping[b])][0] for b in new_batches)
        tiles = {sid: d for b in new_batches for sid, d in cached[(b, mapping[b])][1].items()}
        cost = collision_cost(tiles)
        score = cap - 10.0 * cost
        if score > best_score:
            best_score, best_perm = score, perm
    by_batch.update(dict(zip(new_batches, best_perm)))
    return by_batch


def _token_family(token: str) -> str:
    from ai.data.metadata_infer import hex_to_family
    if "red" in token or "crimson" in token or "ruby" in token or "burgundy" in token or "oxblood" in token:
        return hex_to_family("#7a1f2b")
    if "blue" in token or "indigo" in token or "navy" in token or "lapis" in token:
        return hex_to_family("#2b3a67")
    if any(k in token for k in ("ivory", "cream", "alabaster", "sand", "pearl", "snow", "oatmeal")):
        return hex_to_family("#e8dcc3")
    if any(k in token for k in ("gold", "ochre", "yellow", "saffron", "mustard")):
        return hex_to_family("#c9a227")
    if "green" in token or "sage" in token or "eucalyptus" in token:
        return hex_to_family("#1d3a2b")
    if "black" in token or "charcoal" in token or "slate" in token:
        return hex_to_family("#1b1b1e")
    if any(k in token for k in ("terracotta", "rust", "brown", "tan", "camel", "yak", "espresso", "walnut", "taupe", "rose", "blush")):
        return hex_to_family("#b46a3c")
    if "teal" in token or "turquoise" in token:
        return hex_to_family("#2b6777")
    return hex_to_family("#9fb0c8")


def _token_match_score(im: Image.Image, tokens: set[str]) -> float:
    """Score how well a sheet's average tile colors match caption palette tokens."""
    from ai.data.metadata_infer import hex_to_family
    from ai.data.vision import dominant_colors

    w, h = im.size
    token_fams = {_token_family(t) for t in tokens}
    scores = []
    for (fx0, fy0, fx1, fy1) in TILE_BOXES.values():
        tile = im.crop((int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h)))
        fams = {hex_to_family(c["hex"]) for c in dominant_colors(tile)}
        scores.append(len(fams & token_fams) / max(1, len(token_fams)))
    return float(np.mean(scores))


def split_sheets(by_batch: dict[str, Path], v5_samples: list[dict[str, Any]]) -> dict[str, Path]:
    """Split each 2x2 sheet into its four labeled single-carpet tiles."""
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    out: dict[str, Path] = {}
    for s in v5_samples:
        sheet = by_batch.get(s["batch_sheet"])
        if sheet is None:
            raise RuntimeError(f"Missing sheet for batch {s['batch_sheet']}")
        im = load_rgb(sheet, max_side=4096)
        w, h = im.size
        fx0, fy0, fx1, fy1 = TILE_BOXES[s["tile_pos"]]
        tile = im.crop((int(fx0 * w), int(fy0 * h), int(fx1 * w), int(fy1 * h)))
        # Trim thin sheet gutters (~1%) while preserving the full carpet border.
        tw, th = tile.size
        tile = tile.crop((int(tw * 0.01), int(th * 0.01), int(tw * 0.99), int(th * 0.99)))
        dest = IMAGES_DIR / f"{s['sample_id']}.jpg"
        save_optimized(tile, dest)
        out[s["sample_id"]] = dest
    return out


def dedupe_records(records: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Remove exact and perceptual duplicates; verified v5 records always win."""
    ordered = sorted(records, key=lambda r: 0 if r["source"] == "v5_labeled" else 1)
    kept: list[dict[str, Any]] = []
    removed: list[dict[str, Any]] = []
    hashes: dict[str, str] = {}
    for rec in ordered:
        v = rec["visual"]
        digest = md5_file(Path(rec["image_path"]))
        dup_of = hashes.get(digest)
        if dup_of is None:
            for other in kept:
                ov = other["visual"]
                if hamming(v["phash"], ov["phash"]) <= DEDUP_PHASH_MAX and \
                   hamming(v["dhash"], ov["dhash"]) <= DEDUP_DHASH_MAX:
                    dup_of = other["record_id"]
                    break
        if dup_of:
            rec["duplicate_of"] = dup_of
            removed.append(rec)
        else:
            hashes[digest] = rec["record_id"]
            kept.append(rec)
    return kept, removed


def stratified_split(records: list[dict[str, Any]], seed: int = 2026) -> list[dict[str, Any]]:
    """Preserve existing v5 splits; stratified 75/15/10 for unlabeled records."""
    rng = np.random.default_rng(seed)
    groups: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in records:
        if r["source"] == "v5_labeled":
            continue
        key = r["metadata"].get("inferred_style") or "unclassified"
        groups[key].append(r)
    for key, items in groups.items():
        order = rng.permutation(len(items))
        n = len(items)
        n_val = max(1, round(n * SPLIT_RATIOS["val"])) if n >= 4 else 0
        n_test = max(1, round(n * SPLIT_RATIOS["test"])) if n >= 6 else 0
        n_train = max(0, n - n_val - n_test)
        for idx, rec in zip(order, items):
            rec["split"] = "train" if idx < n_train else ("val" if idx < n_train + n_val else "test")
    return records


def run(source_dir: Path = V5_JSON.parent) -> dict[str, Any]:
    v5_path = source_dir / V5_JSON.name
    v5 = json.loads(v5_path.read_text(encoding="utf-8"))
    samples = v5["samples"]
    print(f"[1/6] Loaded v5 metadata: {len(samples)} labeled samples, {v5['dataset_info']['total_classes']} classes")

    by_batch = prepare_batches(source_dir, SHEETS_DIR, samples)
    print(f"[2/6] Resolved {len(by_batch)} 2x2 sheets (10 PDF-labeled + 4 BATCH_NEW visual match)")

    tile_paths = split_sheets(by_batch, samples)
    labeled: list[dict[str, Any]] = []
    for s in samples:
        p = tile_paths[s["sample_id"]]
        labeled.append(make_labeled_record(s, str(p.relative_to(UNIFIED_DATASET.parent.parent)), visual_descriptor(p)))
    print(f"[3/6] Split {len(labeled)} labeled tiles into {IMAGES_DIR}")

    # Second image archive (Drive download), excluding the 14 sheets.
    sheet_hashes = {md5_file(p) for p in by_batch.values()}
    archive_files = sorted(
        p for p in (source_dir / "drive_archive").iterdir()
        if p.is_file() and md5_file(p) not in sheet_hashes
        and p.suffix.lower() in (".jpg", ".jpeg", ".png", ".webp")
    )
    archive: list[dict[str, Any]] = []
    for p in archive_files:
        vis = visual_descriptor(p)
        meta = infer_metadata(vis, labeled)
        stem = re.sub(r"[^A-Za-z0-9_-]+", "_", p.stem).strip("_")
        rid = f"ARC_{stem[:40]}"
        # save optimized copy inside repo
        dest = IMAGES_DIR / f"archive_{rid}.jpg"
        save_optimized(load_rgb(p), dest)
        rec = make_archive_record(rid, str(dest.relative_to(UNIFIED_DATASET.parent.parent)), vis, meta)
        archive.append(rec)
    print(f"[4/6] Ingested {len(archive)} unlabeled archive images with honest inference")

    all_records, removed = dedupe_records(labeled + archive)
    stratified_split(all_records)
    consistency = validate_dataset(all_records)
    print(f"[5/6] Deduped {len(removed)} duplicates; consistency ok={consistency['ok']}")

    out = {
        "schema_version": "2.0",
        "source_of_truth": "afghan_carpet_image_backed_dataset_v5.json",
        "records": all_records,
    }
    UNIFIED_DATASET.parent.mkdir(parents=True, exist_ok=True)
    UNIFIED_DATASET.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    report = {
        "consistency": consistency,
        "sheet_mapping": {k: Path(v).name for k, v in by_batch.items()},
        "removed_duplicates": [
            {"record_id": r["record_id"], "duplicate_of": r.get("duplicate_of"),
             "image": Path(r["image_path"]).name}
            for r in removed
        ],
        "archive_inference_summary": {
            "total": len(archive),
            "with_style_suggestion": sum(1 for r in archive if r["metadata"].get("inferred_style")),
            "regions_invented": 0,
        },
    }
    DATASET_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[6/6] Wrote {UNIFIED_DATASET} ({len(all_records)} records) and {DATASET_REPORT}")
    return report


if __name__ == "__main__":
    run()
