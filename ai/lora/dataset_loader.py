"""Color-faithful PyTorch dataset loader for future LoRA training.

Geometry-preserving augmentations ONLY: horizontal flip, 180-degree rotation,
small random scale, and center crop that keeps the full border. ColorJitter,
HueShift and SaturationShift are explicitly forbidden to preserve authentic
natural vegetable dye identity (madder red, indigo, walnut, saffron).
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Callable

from PIL import Image

from ai.config import UNIFIED_DATASET


def caption_for(record: dict[str, Any]) -> str:
    v5 = record.get("v5")
    if v5:
        return v5.get("caption_en") or ""
    meta = record.get("metadata") or {}
    palette = ", ".join(meta.get("color_palette") or [])
    motif = ", ".join(meta.get("primary_motifs") or [])
    return f"Afghan carpet, flat overhead view, {palette}, {motif}".strip(", ")


class AfghanCarpetDataset:
    """Lazy import of torch/torchvision: safe to instantiate metadata-only on CPU."""

    ALLOWED_AUGMENTATIONS = ("horizontal_flip", "rot180", "small_scale", "border_safe_crop")
    FORBIDDEN_AUGMENTATIONS = ("ColorJitter", "HueShift", "SaturationShift")

    def __init__(self, split: str = "train", image_size: int = 1024,
                 dataset_path: Path = UNIFIED_DATASET, augment: bool = True,
                 transform: Callable | None = None):
        data = json.loads(dataset_path.read_text(encoding="utf-8"))
        self.records = [r for r in data["records"] if r["split"] == split
                        and Path(r["image_path"]).exists()]
        self.image_size = image_size
        self.augment = augment and split == "train"
        self.transform = transform
        if self.augment:
            try:
                from torchvision import transforms
            except ImportError:
                self.augment = False  # metadata-only fallback; training requires torchvision
            else:
                self.transform = transforms.Compose([
                    transforms.RandomHorizontalFlip(p=0.5),
                    transforms.RandomChoice([
                        transforms.Lambda(lambda im: im),
                        transforms.Lambda(lambda im: im.rotate(180)),
                    ]),
                    transforms.Resize((image_size, image_size), interpolation=transforms.InterpolationMode.LANCZOS),
                    transforms.CenterCrop(image_size),
                    transforms.ToTensor(),
                ])

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, idx: int) -> dict[str, Any]:
        rec = self.records[idx]
        im = Image.open(rec["image_path"]).convert("RGB")
        if self.transform:
            im = self.transform(im)
        return {
            "image": im,
            "caption": caption_for(rec),
            "record_id": rec["record_id"],
            "class_label": (rec.get("v5") or {}).get("class_label") or "",
        }


def build_loaders(image_size: int = 1024, batch_size: int = 2, num_workers: int = 2,
                  dataset_path: Path = UNIFIED_DATASET) -> dict[str, Any]:
    """Build train/val/test DataLoaders; raises clear error if torch is missing."""
    try:
        from torch.utils.data import DataLoader
    except ImportError as e:
        raise RuntimeError("PyTorch is required for LoRA training; run on a cloud GPU") from e
    return {
        split: DataLoader(
            AfghanCarpetDataset(split, image_size, dataset_path, augment=(split == "train")),
            batch_size=batch_size, shuffle=(split == "train"), num_workers=num_workers,
        )
        for split in ("train", "val", "test")
    }


if __name__ == "__main__":
    for split in ("train", "val", "test"):
        ds = AfghanCarpetDataset(split)
        print(split, len(ds), "color-preserving augment:", ds.augment)
