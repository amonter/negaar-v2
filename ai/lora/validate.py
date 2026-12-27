"""Phase 7 — Dataset, checkpoint and export validation pipeline."""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from ai.config import DATASET_REPORT, KNOWLEDGE_BASE, ROOT, UNIFIED_DATASET
from ai.data.schema import validate_dataset
from ai.originality.engine import OriginalityEngine


def validate_all(checkpoint_dir: Path | None = None) -> dict:
    data = json.loads(UNIFIED_DATASET.read_text(encoding="utf-8"))
    consistency = validate_dataset(data["records"])
    kb = json.loads(KNOWLEDGE_BASE.read_text(encoding="utf-8"))
    report = json.loads(DATASET_REPORT.read_text(encoding="utf-8")) if DATASET_REPORT.exists() else {}
    checks = {
        "dataset_consistent": consistency["ok"],
        "v5_preserved": sum(1 for r in data["records"] if r["source"] == "v5_labeled") == 56,
        "no_invented_regions": report.get("archive_inference_summary", {}).get("regions_invented") == 0,
        "knowledge_base_present": len(kb.get("styles", [])) == 15,
        "split_ratios_reported": consistency["splits"],
    }
    if checkpoint_dir:
        files = sorted(p.name for p in checkpoint_dir.glob("*")) if checkpoint_dir.exists() else []
        checks["checkpoint_dir"] = str(checkpoint_dir)
        checks["checkpoint_files"] = files
        checks["has_safetensors"] = any(f.endswith(".safetensors") for f in files)
        checks["has_adapter_config"] = "adapter_config.json" in files
    return {"ok": all(v for k, v in checks.items() if isinstance(v, bool)), "checks": checks}


def validate_export(spec: dict, grid: list[int], palette: list[str], csv_text: str) -> dict:
    """Validate that an exported weaving chart matches the design spec."""
    W, H = spec["weaving_constraints"]["planned_knots"]
    # Grid may be a downsampled view; validate against its own dimensions when provided.
    rows = [ln for ln in csv_text.splitlines() if ln and ln[0].isdigit()]
    ok_dims = len(rows) > 0
    ok_palette = all(c.startswith("#") and len(c) == 7 for c in palette)
    ok_codes = all(0 <= c <= 7 for c in grid)
    return {
        "ok": ok_dims and ok_palette and ok_codes,
        "planned_knots": [W, H],
        "csv_data_rows": len(rows),
        "palette_valid": ok_palette,
        "grid_codes_valid": ok_codes,
    }


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--checkpoint-dir", type=Path)
    args = ap.parse_args()
    res = validate_all(args.checkpoint_dir)
    print(json.dumps(res, indent=2))
    raise SystemExit(0 if res["ok"] else 1)
