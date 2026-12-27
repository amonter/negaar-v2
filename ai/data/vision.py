"""Lightweight visual descriptors (PIL + NumPy, no GPU required).

Used for deduplication, metadata inference, and the local originality fallback.
A CLIP/DINO adapter in ai/originality/engine.py can replace these embeddings
when a GPU environment is available.
"""
from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from ai.config import JPEG_QUALITY, MAX_IMAGE_SIDE


def load_rgb(path: str | Path, max_side: int = MAX_IMAGE_SIDE) -> Image.Image:
    im = Image.open(path)
    if im.mode not in ("RGB", "L"):
        im = im.convert("RGB")
    elif im.mode == "L":
        im = im.convert("RGB")
    if max(im.size) > max_side:
        im.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    return im


def save_optimized(im: Image.Image, path: str | Path) -> None:
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    if im.mode != "RGB":
        im = im.convert("RGB")
    im.save(path, format="JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)


def _gray(im: Image.Image, size: tuple[int, int] = (32, 32)) -> np.ndarray:
    return np.asarray(im.convert("L").resize(size, Image.Resampling.LANCZOS), dtype=np.float32)


def dhash(im: Image.Image, n: int = 16) -> str:
    a = _gray(im, (n + 1, n))
    return "".join("1" if v else "0" for v in (a[:, 1:] > a[:, :-1]).ravel())


def phash(im: Image.Image, n: int = 16) -> str:
    """Perceptual hash via DCT-II on a 64x64 grayscale thumbnail."""
    a = _gray(im, (64, 64))
    # Separable cosine transform matrix
    k = np.arange(64)[:, None]
    x = np.arange(64)[None, :]
    c = np.cos(np.pi * (2 * x + 1) * k / 128.0)
    c[0] *= 1.0 / np.sqrt(2.0)
    dct = (c.T @ a @ c)[:n, :n]
    med = np.median(dct.flatten()[1:])
    return "".join("1" if v else "0" for v in (dct > med).ravel())


def hamming(a: str, b: str) -> int:
    return sum(x != y for x, y in zip(a, b))


def dominant_colors(im: Image.Image, top_k: int = 5, bins: int = 4) -> list[dict[str, Any]]:
    """Quantized RGB k-bucket dominant colors (deterministic, no random init)."""
    small = im.resize((96, 96), Image.Resampling.LANCZOS).convert("RGB")
    arr = np.asarray(small, dtype=np.float32)
    q = np.clip((arr // (256 / bins)).astype(np.int32), 0, bins - 1)
    codes = (q[:, :, 0] * bins + q[:, :, 1]) * bins + q[:, :, 2]
    flat = codes.ravel()
    uniq, counts = np.unique(flat, return_counts=True)
    order = np.argsort(-counts)[:top_k]
    step = 256 / bins
    out = []
    for idx in order:
        c = int(uniq[idx])
        r = (c // (bins * bins)) * step + step / 2
        g = ((c // bins) % bins) * step + step / 2
        b = (c % bins) * step + step / 2
        out.append({
            "hex": "#{:02x}{:02x}{:02x}".format(int(r), int(g), int(b)),
            "share": round(float(counts[idx]) / flat.size, 4),
        })
    return out


def color_histogram(im: Image.Image, bins: int = 4) -> list[float]:
    small = im.resize((48, 48), Image.Resampling.LANCZOS).convert("RGB")
    arr = np.asarray(small, dtype=np.float32) // (256 / bins)
    codes = (arr[:, :, 0] * bins + arr[:, :, 1]) * bins + arr[:, :, 2]
    hist = np.bincount(codes.astype(np.int32).ravel(), minlength=bins ** 3).astype(np.float32)
    return (hist / hist.sum()).tolist()


def symmetry_metrics(im: Image.Image) -> dict[str, float]:
    """Normalized mean absolute error vs. mirrored / rotated versions (0 = exact)."""
    a = _gray(im, (64, 64))
    scale = max(float(a.mean()), 1.0)
    return {
        "horizontal": round(float(np.abs(a - np.fliplr(a)).mean() / scale), 4),
        "vertical": round(float(np.abs(a - np.flipud(a)).mean() / scale), 4),
        "rot180": round(float(np.abs(a - np.flipud(np.fliplr(a))).mean() / scale), 4),
        "rot90": round(float(np.abs(a - np.rot90(a)).mean() / scale), 4),
    }


def border_metrics(im: Image.Image) -> dict[str, float]:
    """Frame vs. field color/edge contrast, used for border hierarchy heuristics."""
    a = _gray(im, (64, 64))
    k = 7  # ~11% frame depth
    frame = np.concatenate([a[:k].ravel(), a[-k:].ravel(), a[k:-k, :k].ravel(), a[k:-k, -k:].ravel()])
    field = a[k:-k, k:-k].ravel()
    return {
        "frame_mean": round(float(frame.mean()), 2),
        "field_mean": round(float(field.mean()), 2),
        "frame_std": round(float(frame.std()), 2),
        "contrast": round(float(abs(frame.mean() - field.mean())), 2),
    }


def visual_descriptor(path: str | Path) -> dict[str, Any]:
    im = load_rgb(path)
    return {
        "width": im.width,
        "height": im.height,
        "phash": phash(im),
        "dhash": dhash(im),
        "dominant_colors": dominant_colors(im),
        "histogram": [round(v, 5) for v in color_histogram(im)],
        "symmetry": symmetry_metrics(im),
        "border": border_metrics(im),
    }


def descriptor_similarity(a: dict[str, Any], b: dict[str, Any]) -> float:
    """Composite 0..1 similarity from pHash, dHash, color histogram."""
    ph = 1.0 - hamming(a.get("phash", ""), b.get("phash", "")) / 256.0
    dh = 1.0 - hamming(a.get("dhash", ""), b.get("dhash", "")) / 256.0
    ha = np.asarray(a.get("histogram") or [], dtype=np.float32)
    hb = np.asarray(b.get("histogram") or [], dtype=np.float32)
    hist = float(1.0 - 0.5 * np.abs(ha - hb).sum()) if ha.size and ha.size == hb.size else 0.0
    return round(max(0.0, min(1.0, 0.45 * ph + 0.30 * dh + 0.25 * hist)), 4)
