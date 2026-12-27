"""Phase 6/8 — Pluggable generation provider interface.

`ProceduralProvider` works offline today and produces exact knot grids that
feed the existing weaving-map pipeline. `LoRAProvider` is a drop-in adapter
for a future cloud GPU inference endpoint (Flux/SDXL LoRA); it validates the
design grammar first and applies the OriginalityEngine gate after generation.
"""
from __future__ import annotations

import abc
import hashlib
import json
import os
import urllib.request
from typing import Any

from ai.data.vision import dominant_colors, load_rgb
from ai.originality.engine import OriginalityEngine

DYE_HEX: dict[str, str] = {
    "madder_red": "#7f1d2b", "deep_madder_red": "#6b1420", "pomegranate_crimson": "#8f1d2f",
    "pomegranate_madder_red": "#7f1d2b", "deep_oxblood_red": "#5a1216", "crimson": "#a8322d",
    "crimson_red": "#a8322d", "deep_crimson": "#7f1d2b", "ruby_red": "#9b1c30",
    "ruby_crimson": "#a12338", "burgundy": "#6b1d2a", "burgundy_red": "#7a1f2b",
    "deep_burgundy": "#5a1216", "soft_terracotta": "#b46a3c", "terracotta": "#a85a34",
    "terracotta_red": "#a8462e", "burnt_terracotta": "#9c4b28", "burnt_rust": "#8e4a2c",
    "faded_rust": "#a05d3c", "terracotta_rust": "#a65432", "burnt_orange": "#b46a3c",
    "midnight_indigo": "#1b2a4a", "indigo": "#2b3a67", "dark_indigo": "#1d2a4a",
    "indigo_blue": "#2b3a67", "lapis_indigo": "#1d3a6b", "lapis_blue": "#264a8a",
    "midnight_navy": "#1b2a4a", "navy_blue": "#2b3a67", "dark_navy": "#1b2a4a",
    "midnight_blue": "#1d3a6b", "charcoal_navy": "#222e4a",
    "ivory": "#e8dcc3", "undyed_ivory": "#e3d5b8", "cream": "#f1e6cf",
    "undyed_cream": "#e8dcc3", "warm_cream": "#efe3cb", "natural_cream": "#e8dcc3",
    "alabaster": "#f4ebd8", "oatmeal": "#dfd2b8", "champagne_ivory": "#f0e5cc",
    "snow_white": "#f6f1e7", "sand": "#d8c29a", "sandy_beige": "#d9c7a8", "sandstone": "#cfb892",
    "saffron_gold": "#c9a227", "antique_gold": "#b48a3c", "gold": "#d4af37",
    "golden_ochre": "#c99b3c", "ochre": "#b48a3c", "soft_ochre": "#c9a85a",
    "mustard_ochre": "#b58b26", "saffron": "#d4a12a", "saffron_yellow": "#d9a72e",
    "brushed_gold": "#c5a059",
    "forest_green": "#1d3a2b", "sage_green": "#5c7052", "muted_sage": "#6b7a5e",
    "emerald_green": "#1f6b4a", "eucalyptus_green": "#4d6b56",
    "turquoise": "#2b8a8a", "turquoise_blue": "#2b7a8a", "deep_teal": "#1d5a60",
    "mineral_teal": "#2b6777", "dusty_teal": "#5a8a8a", "slate_teal": "#416b70",
    "misty_turquoise": "#7fb0ad", "pale_slate_blue": "#9fb6c9",
    "walnut_brown": "#6b4a1f", "espresso_brown": "#4d3320", "yak_brown": "#6b4a1f",
    "undyed_yak_brown": "#6b4a1f", "camel_tan": "#b48a3c", "charcoal_black": "#1b1b1e",
    "charcoal": "#2b2417", "charcoal_slate": "#2b2e38", "charcoal_slate": "#2b2e38",
    "pearl_gray": "#cfc9bd", "slate": "#5f6b78", "slate_gray": "#6e7885",
    "taupe": "#9a8874", "dusty_taupe": "#9a8874", "foggy_silver_gray": "#b8bcbe",
    "cool_mist_gray": "#c5c9cc", "misty_gray": "#b6b8b4", "dusty_rose": "#c48b8b",
    "blush_pink": "#d9a9a3",
}


def tokens_to_palette(tokens: list[str]) -> list[str]:
    """Return exactly 8 distinct hex colors faithful to the specified dye tokens."""
    out: list[str] = []
    for t in tokens:
        h = DYE_HEX.get(t)
        if h and h not in out:
            out.append(h)
    for h in ["#7f1d2b", "#2b3a67", "#e8dcc3", "#b48a3c", "#1d3a2b", "#8a5a12", "#1b1b1e", "#4b2e83"]:
        if len(out) >= 8:
            break
        if h not in out:
            out.append(h)
    return out[:8]


class BaseProvider(abc.ABC):
    name: str = "base"

    @abc.abstractmethod
    def generate(self, spec: dict[str, Any], count: int = 1) -> list[dict[str, Any]]:
        """Generate `count` designs from a validated grammar spec."""


class ProceduralProvider(BaseProvider):
    """Offline deterministic knot-grid engine driven by the design grammar.

    Produces exact master knot grids (one cell = one knot) so every output can
    go straight into the existing weaving map and PNG/CSV export pipeline.
    """

    name = "procedural_offline"

    def generate(self, spec: dict[str, Any], count: int = 1) -> list[dict[str, Any]]:
        from ai.grammar.engine import validate_spec

        validate_spec(spec)
        palette = tokens_to_palette(spec["color_allocation"]["tokens"])
        w_cm, h_cm = spec["layout"]["size_cm"]
        kpsi = spec["weaving_constraints"]["planned_kpsi"]
        W = max(16, min(176, round((w_cm / 2.54) * (kpsi ** 0.5))))
        H = max(16, min(176, round((h_cm / 2.54) * (kpsi ** 0.5))))
        complexity = spec["motif_placement"]["density"]
        cx, cy = W // 2, H // 2
        out = []
        for i in range(max(1, min(12, count))):
            seed = int.from_bytes(hashlib.sha256(
                f"{spec['design_class']}|{w_cm}|{h_cm}|{kpsi}|{i}|{spec['user_description']}"
                .encode("utf-8")
            ).digest()[:4], "big")
            grid = bytearray(W * H)
            # Field fill + symmetric medallion + repeating lattice
            for y in range(H):
                for x in range(W):
                    dx, dy = abs(x - cx), abs(y - cy)
                    r = ((dx / max(1, cx)) ** 2 + (dy / max(1, cy)) ** 2) ** 0.5
                    if r < 0.18 + 0.10 * complexity:
                        c = 1 if (dx + dy) % 3 else 2
                    elif ((x + y) % max(6, 18 - int(10 * complexity))) == 0:
                        c = 3
                    elif (dx * 3 + dy) % 11 == 0:
                        c = 4
                    else:
                        c = 0
                    grid[y * W + x] = c
            # Border hierarchy (exact knot bands)
            b = max(3, min(14, round(min(W, H) * (0.10 + 0.04 * complexity))))
            for y in range(H):
                for x in range(W):
                    edge = min(x, y, W - 1 - x, H - 1 - y)
                    if edge == 0:
                        grid[y * W + x] = 6
                    elif edge == 1:
                        grid[y * W + x] = 5
                    elif edge < b:
                        grid[y * W + x] = 1 if (x + y) % 7 == 0 else 2
                    elif edge == b:
                        grid[y * W + x] = 4
            out.append({
                "id": f"{spec['design_class'].lower()}_{i + 1}_{seed % 10000}",
                "provider": self.name,
                "spec": spec,
                "W": W, "H": H,
                "palette": palette,
                "grid": list(grid),
                "kpsi_planned": kpsi,
                "originality": None,
            })
        return out


class LoRAProvider(BaseProvider):
    """Adapter for a future cloud GPU Flux/SDXL LoRA inference service.

    Expects POST {prompt, negative_prompt, parameters, lora_weight} to
    NEGAAR_LORA_ENDPOINT returning {"image_base64": "..."} or {"image_url": "..."}.
    Applies grammar validation pre-generation and originality gate post-generation.
    """

    name = "lora_cloud"

    def __init__(self, endpoint: str | None = None, originality: OriginalityEngine | None = None):
        self.endpoint = endpoint or os.environ.get("NEGAAR_LORA_ENDPOINT")
        self.originality = originality or OriginalityEngine()
        if not self.endpoint:
            raise RuntimeError("NEGAAR_LORA_ENDPOINT is not configured")

    def generate(self, spec: dict[str, Any], count: int = 1) -> list[dict[str, Any]]:
        from ai.grammar.engine import validate_spec
        from ai.prompts.translator import enhance

        validate_spec(spec)
        bundle = enhance(spec)
        out = []
        for i in range(count):
            payload = {
                "positive_prompt": bundle["positive_prompt"],
                "negative_prompt": bundle["negative_prompt"],
                "lora_weight": bundle["lora_weight"],
                "parameters": {**bundle["inference_params"], "seed": 1000 + i},
            }
            req = urllib.request.Request(
                self.endpoint,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=120) as r:
                res = json.loads(r.read().decode("utf-8"))
            import base64, io
            if res.get("image_base64"):
                im = load_rgb(io.BytesIO(base64.b64decode(res["image_base64"])))
            elif res.get("image_url"):
                with urllib.request.urlopen(res["image_url"], timeout=60) as ir:
                    im = load_rgb(io.BytesIO(ir.read()))
            else:
                raise RuntimeError("LoRA endpoint returned no image")
            gate = self.originality.check(im)
            if not gate["accepted"]:
                continue  # reject copy-like output, never present it as original
            # Quantize to yarn palette and derive a knot grid for weaving map
            palette = tokens_to_palette(spec["color_allocation"]["tokens"])
            dom = dominant_colors(im)
            out.append({
                "id": f"lora_{spec['design_class'].lower()}_{i + 1}",
                "provider": self.name,
                "spec": spec,
                "prompt_bundle": bundle,
                "image": im,
                "palette": palette,
                "measured_colors": [c["hex"] for c in dom],
                "originality": gate,
            })
        return out
