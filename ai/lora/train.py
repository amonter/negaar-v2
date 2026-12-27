"""Phase 7 — Cloud GPU LoRA training preparation & launcher.

Local (no GPU): validate dataset/config/color policy and generate a complete
cloud training bundle (captions, kohya_ss dataset config, launch script).
Cloud GPU: run `--launch` to execute the real training command immediately.

Usage:
    python3 -m ai.lora.train --config ai/lora/config_flux.json --dry-run
    python3 -m ai.lora.train --config ai/lora/config_flux.json --prepare
    # On a 24-48GB GPU host with kohya_ss installed:
    bash checkpoints/cloud_bundle/TRAIN_COMMAND.sh
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

from ai.config import KNOWLEDGE_BASE, ROOT, UNIFIED_DATASET
from ai.data.schema import validate_dataset
from ai.lora.dataset_loader import AfghanCarpetDataset, caption_for

BUNDLE_DIR = ROOT / "checkpoints" / "cloud_bundle"


def validate_environment(config: dict) -> list[str]:
    issues = []
    try:
        import torch
    except ImportError:
        return ["missing package: torch (install on cloud GPU)"]
    if not torch.cuda.is_available():
        issues.append("CUDA GPU not available; run on a cloud GPU")
    else:
        vram = torch.cuda.get_device_properties(0).total_memory / 1e9
        need = 40 if "FLUX" in config.get("model", "").upper() else 24
        if vram < need:
            issues.append(f"GPU VRAM {vram:.1f}GB < recommended {need}GB")
        if config.get("mixed_precision") == "bf16" and not torch.cuda.is_bf16_supported():
            issues.append("bf16 unsupported on this GPU; switch config to fp16")
    for mod in ("diffusers", "peft", "accelerate", "transformers", "torchvision"):
        try:
            __import__(mod)
        except ImportError:
            issues.append(f"missing package: {mod}")
    return issues


def prepare_bundle(config: dict, bundle_dir: Path = BUNDLE_DIR) -> Path:
    """Write a self-contained cloud training bundle from the unified dataset."""
    bundle_dir.mkdir(parents=True, exist_ok=True)
    data = json.loads(UNIFIED_DATASET.read_text(encoding="utf-8"))
    records = data["records"]
    # kohya_ss expects caption sidecar files next to each image.
    for r in records:
        src = ROOT / r["image_path"]
        if not src.exists():
            continue
        (bundle_dir / f"{src.stem}.txt").write_text(caption_for(r), encoding="utf-8")
    kohya_cfg = {
        "general": {
            "enable_bucket": True,
            "bucket_reso_steps": 64,
            "min_bucket_reso": 512,
            "max_bucket_reso": config["resolution"],
            "resolution": config["resolution"],
        },
        "dataset": [
            {
                "subset": "negaar_afghan_carpets",
                "image_dir": str(ROOT / "data" / "images"),
                "caption_extension": ".txt",
                "num_repeats": 1,
                "shuffle_caption": False,
                "keep_tokens": 0,
            }
        ],
    }
    (bundle_dir / "dataset_config.json").write_text(json.dumps(kohya_cfg, indent=2), encoding="utf-8")
    # Copy captions next to the images used by kohya_ss (sidecar convention).
    for r in records:
        src = ROOT / r["image_path"]
        if src.exists():
            (src.parent / f"{src.stem}.txt").write_text(caption_for(r), encoding="utf-8")

    is_flux = "FLUX" in config.get("model", "").upper()
    trainer = "train_network.py" if not is_flux else "flux_train_network.py"
    cmd = [
        "python", f"$KOHYA_SS_DIR/scripts/{trainer}",
        "--dataset_config", str(bundle_dir / "dataset_config.json"),
        "--pretrained_model_name_or_path", config["model"],
        "--output_dir", str(ROOT / config["output_dir"]),
        "--network_module", "networks.lora" if not is_flux else "networks.lora_flux",
        "--network_dim", str(config["rank"]),
        "--network_alpha", str(config["lora_alpha"]),
        "--learning_rate", str(config["learning_rate"]),
        "--lr_scheduler", config["lr_scheduler"],
        "--lr_warmup_steps", str(config["lr_warmup_steps"]),
        "--max_train_steps", str(config["max_train_steps"]),
        "--save_every_n_steps", str(config["save_steps"]),
        "--mixed_precision", config["mixed_precision"],
        "--gradient_checkpointing",
        "--gradient_accumulation_steps", str(config["gradient_accumulation_steps"]),
        "--train_batch_size", str(config["train_batch_size"]),
        "--cache_latents",
        "--no_half_vae" if not is_flux else "--disable_noise",
        "--seed", "2026",
    ]
    script = "#!/usr/bin/env bash\nset -euo pipefail\n: \"${KOHYA_SS_DIR:?set KOHYA_SS_DIR to your kohya_ss install}\"\n"
    script += " ".join(cmd) + "\n"
    sh = bundle_dir / "TRAIN_COMMAND.sh"
    sh.write_text(script, encoding="utf-8")
    os.chmod(sh, 0o755)
    return sh


def train(config_path: Path, dry_run: bool = False, prepare: bool = False, launch: bool = False) -> int:
    config = json.loads(config_path.read_text(encoding="utf-8"))
    data = json.loads(UNIFIED_DATASET.read_text(encoding="utf-8"))
    consistency = validate_dataset(data["records"])
    if not consistency["ok"]:
        print("Dataset errors:", consistency["errors"], file=sys.stderr)
        return 1
    cp = config["color_policy"]
    if cp.get("color_augmentation") or any(f in cp["forbidden"] for f in config["geometry_augmentations"]):
        print("Color-altering augmentation detected; aborting.", file=sys.stderr)
        return 1
    if not KNOWLEDGE_BASE.exists():
        print("Knowledge base missing; run python3 -m ai.knowledge.build_kb", file=sys.stderr)
        return 1
    splits = {s: len(AfghanCarpetDataset(s)) for s in ("train", "val", "test")}
    print("Dataset:", splits, "| consistent:", consistency["ok"])
    print("Config:", config["model"], "rank", config["rank"], "res", config["resolution"])
    env = validate_environment(config)
    if env:
        print("Cloud GPU environment requirements:", *env, sep="\n  - ")
    if dry_run:
        print("DRY RUN OK — dataset, KB, color policy and config are valid.")
        return 0
    sh = prepare_bundle(config)
    print("Cloud bundle prepared:", sh)
    if launch:
        if env:
            print("Cannot launch: environment requirements unmet.", file=sys.stderr)
            return 2
        return subprocess.call(["bash", str(sh)])
    return 0


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", type=Path, default=Path(__file__).with_name("config_flux.json"))
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--prepare", action="store_true")
    ap.add_argument("--launch", action="store_true")
    args = ap.parse_args()
    raise SystemExit(train(args.config, args.dry_run, args.prepare, args.launch))
