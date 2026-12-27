"""Central configuration for the NEGAAR AI platform."""
from __future__ import annotations

import os
from pathlib import Path

# Repo root = parent of ai/
ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
IMAGES_DIR = DATA_DIR / "images"
SHEETS_DIR = DATA_DIR / "sheets"
UNIFIED_DATASET = DATA_DIR / "unified_dataset.json"
DATASET_REPORT = DATA_DIR / "dataset_report.json"
KNOWLEDGE_BASE = ROOT / "ai" / "knowledge" / "knowledge_base.json"

# Source dataset (author's finalized v5 single source of truth)
DEFAULT_SOURCE_DIR = Path(
    os.environ.get(
        "NEGAAR_SOURCE_DIR",
        "/Users/amonter5/Downloads/neegar_carpet",
    )
)
V5_JSON = DEFAULT_SOURCE_DIR / "afghan_carpet_image_backed_dataset_v5.json"
DRIVE_ARCHIVE = DEFAULT_SOURCE_DIR / "drive_archive"
V5_CATALOG_PDF = DEFAULT_SOURCE_DIR / "afghan_carpet_visual_catalog_v5 (1).pdf"

# Split ratios for newly ingested (previously unlabeled) images
SPLIT_RATIOS = {"train": 0.75, "val": 0.15, "test": 0.10}

# Perceptual similarity thresholds (local fallback; CLIP/DINO thresholds live in originality)
DEDUP_PHASH_MAX = 6
DEDUP_DHASH_MAX = 8
MOTIF_MATCH_MIN = 0.78

# Image processing
MAX_IMAGE_SIDE = 1024
JPEG_QUALITY = 88
