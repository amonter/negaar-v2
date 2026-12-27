"""Phase 7 — Inference pipeline (grammar -> prompt -> provider -> originality -> export).

Works offline today with ProceduralProvider, and switches to LoRAProvider
automatically when NEGAAR_LORA_ENDPOINT is configured and a checkpoint is live.
"""
from __future__ import annotations

import argparse
import base64
import io
import json
from pathlib import Path
from typing import Any

from PIL import Image

from ai.engine.provider import LoRAProvider, ProceduralProvider
from ai.grammar.engine import build_spec
from ai.lora.validate import validate_export
from ai.originality.engine import OriginalityEngine
from ai.prompts.translator import enhance
from ai.data.vision import dominant_colors


def export_png(im: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, format="PNG")


def export_csv(grid: list[int], W: int, H: int, palette: list[str], path: Path) -> str:
    lines = ["row," + ",".join(str(i + 1) for i in range(W))]
    for y in range(H):
        lines.append(str(y + 1) + "," + ",".join(str(grid[y * W + x] + 1) for x in range(W)))
    lines.append("")
    lines.append("color,code")
    for i, hexv in enumerate(palette):
        lines.append(f"{i + 1},{hexv}")
    text = "\ufeff" + "\n".join(lines) + "\n"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return text


def run(payload: dict[str, Any], out_dir: Path = Path("output"), provider_name: str = "auto") -> list[dict[str, Any]]:
    spec = build_spec(
        desc=payload.get("desc", ""), style=payload.get("style"),
        region=payload.get("region"), size_cm=tuple(payload.get("size_cm") or [120, 180]),
        knot_density_kpsi=payload.get("knot_density_kpsi"), palette=payload.get("palette"),
        border_style=payload.get("border_style"), complexity=float(payload.get("complexity") or 0.55),
        variations=int(payload.get("variations") or 4),
    )
    prompt_bundle = enhance(spec, concept_blend=payload.get("concept_blend"))
    originality = OriginalityEngine()
    if provider_name == "lora" or (provider_name == "auto" and __import__("os").environ.get("NEGAAR_LORA_ENDPOINT")):
        provider: Any = LoRAProvider(originality=originality)
    else:
        provider = ProceduralProvider()
    designs = provider.generate(spec, count=spec["generation"]["variations"])

    results = []
    for i, d in enumerate(designs):
        stem = f"{spec['design_class'].lower()}_{i + 1}"
        grid = d.get("grid")
        palette = d["palette"]
        gate = d.get("originality")
        if grid:
            W, H = d["W"], d["H"]
            csv_path = out_dir / f"{stem}.csv"
            csv_text = export_csv(grid, W, H, palette, csv_path)
            val = validate_export(spec, grid, palette, csv_text)
            # Render the knot grid to PNG for visual preview + originality check.
            cell = max(1, 400 // W)
            im = Image.new("RGB", (W * cell, H * cell), "#ffffff")
            px = im.load()
            for y in range(H):
                for x in range(W):
                    color = palette[grid[y * W + x] % len(palette)]
                    for dy in range(cell):
                        for dx in range(cell):
                            px[x * cell + dx, y * cell + dy] = tuple(int(color[k:k + 2], 16) for k in (1, 3, 5))
            png_path = out_dir / f"{stem}.png"
            export_png(im, png_path)
            if gate is None:
                gate = originality.check(im)
        else:
            im = d["image"]
            png_path = out_dir / f"{stem}.png"
            export_png(im, png_path)
            dom = [c["hex"] for c in dominant_colors(im)]
            val = {"ok": bool((gate or {}).get("accepted", True)), "measured_colors": dom}
        results.append({
            "id": d["id"], "provider": d["provider"], "design_class": spec["design_class"],
            "spec": spec, "prompt": prompt_bundle, "validation": val,
            "originality": gate,
        })
    return results


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--desc", default="Traditional red Herati carpet")
    ap.add_argument("--style", default=None)
    ap.add_argument("--size", default="120x180")
    ap.add_argument("--count", type=int, default=4)
    ap.add_argument("--provider", default="auto", choices=["auto", "procedural", "lora"])
    ap.add_argument("--out", type=Path, default=Path("output"))
    a = ap.parse_args()
    w, h = map(float, a.size.lower().split("x"))
    res = run({"desc": a.desc, "style": a.style, "size_cm": [w, h], "variations": a.count},
              a.out, a.provider)
    print(json.dumps({"generated": len(res), "first": res[0] if res else None},
                     ensure_ascii=False, indent=2)[:1200])
