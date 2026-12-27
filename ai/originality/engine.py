"""Phase 5 — Originality Engine (CLIP/DINO with local perceptual fallback).

Compares a candidate generated design against the unified dataset. Rejects
candidates exceeding the configured similarity threshold so outputs remain
structurally original rather than copies of training images.

The CLIP path activates lazily when `torch` + `open_clip` are installed in a
GPU environment; otherwise deterministic pHash/dHash/color-histogram
descriptors are used (no GPU required).
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from ai.config import UNIFIED_DATASET
from ai.data.vision import descriptor_similarity, load_rgb

DEFAULT_THRESHOLD = 0.86


def _descriptor(im: Image.Image) -> dict[str, Any]:
    from ai.data.vision import border_metrics, color_histogram, dhash, dominant_colors, phash, symmetry_metrics
    return {
        "phash": phash(im), "dhash": dhash(im),
        "dominant_colors": dominant_colors(im),
        "histogram": [round(v, 5) for v in color_histogram(im)],
        "symmetry": symmetry_metrics(im), "border": border_metrics(im),
    }


def _local_vector(d: dict[str, Any]) -> np.ndarray:
    bits = d["phash"] + d["dhash"]
    vec = np.concatenate([
        np.array([1.0 if c == "1" else 0.0 for c in bits], dtype=np.float32),
        np.array(d["histogram"], dtype=np.float32),
    ])
    return vec / max(float(np.linalg.norm(vec)), 1e-6)


class OriginalityEngine:
    def __init__(self, dataset_path: Path = UNIFIED_DATASET, threshold: float = DEFAULT_THRESHOLD):
        self.threshold = float(threshold)
        data = json.loads(dataset_path.read_text(encoding="utf-8"))
        self.records = [r for r in data["records"] if Path(r["image_path"]).exists()]
        self.backend = "local_perceptual"
        self._cache: dict[str, Any] = {}
        self._model = None
        self._preprocess = None
        self._try_init_clip()

    def _try_init_clip(self) -> None:
        """Optional GPU/CI path: CLIP ViT-B/32 via open_clip_torch."""
        try:
            import open_clip
            model, _, preprocess = open_clip.create_model_and_transforms(
                "ViT-B-32", pretrained="laion2b_s34b_b79k"
            )
            model.eval()
            self._model = model
            self._preprocess = preprocess
            self.backend = "clip_vit_b_32"
        except Exception:
            # Offline or no weights: local perceptual fallback stays active.
            return

    def _clip_embed(self, im: Image.Image) -> np.ndarray:
        import torch

        x = self._preprocess(im).unsqueeze(0)
        with torch.no_grad():
            z = self._model.encode_image(x)
        z = z / z.norm(dim=-1, keepdim=True)
        return z.cpu().numpy().ravel()

    def _embed(self, im: Image.Image) -> np.ndarray:
        return self._clip_embed(im) if self._model is not None else _local_vector(_descriptor(im))

    def check(self, image: str | Path | Image.Image, threshold: float | None = None) -> dict[str, Any]:
        """Return {accepted, max_similarity, nearest_record_id, backend, threshold}."""
        thr = self.threshold if threshold is None else float(threshold)
        im = load_rgb(image) if isinstance(image, (str, Path)) else image.convert("RGB")
        if self._model is not None:
            emb = self._embed(im)
            best_id, best = None, -1.0
            for r in self.records:
                rid = r["record_id"]
                if rid not in self._cache:
                    self._cache[rid] = self._clip_embed(load_rgb(r["image_path"]))
                s = float(np.clip(np.dot(emb, self._cache[rid]), -1.0, 1.0))
                if s > best:
                    best, best_id = s, rid
            # CLIP cosine scores for related images typically sit 0.55..1.0
            best = max(0.0, min(1.0, (best - 0.55) / 0.45))
        else:
            cand = _descriptor(im)
            best_id, best = None, -1.0
            for r in self.records:
                rid = r["record_id"]
                if rid not in self._cache:
                    self._cache[rid] = _descriptor(load_rgb(r["image_path"]))
                s = descriptor_similarity(cand, self._cache[rid])
                if s > best:
                    best, best_id = s, rid
        return {
            "accepted": best <= thr,
            "max_similarity": round(best, 4),
            "nearest_record_id": best_id,
            "backend": self.backend,
            "threshold": thr,
        }


if __name__ == "__main__":
    eng = OriginalityEngine()
    print(eng.check(eng.records[0]["image_path"]))
