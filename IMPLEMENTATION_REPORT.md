# NEGAAR Carpet AI — Implementation Report (MVP)
Date: 2026-12-27 · Source of truth: `github.com/amonter/negaar-v2` · Live: `https://negaar-v2.vercel.app`

## P0 Upgrade — Core Weaver & Visual Upgrades (completed & verified)
1. **Upgraded procedural engine & textile renderer** (`patterns.js`, `engine.js`, `render.js`):
   - Authentic multi-layered geometry: detailed Herati (Mahi-to-hos) rosette/fish/leaf clusters, Turkmen/Bokhara subdivided octagonal guls, Baluchi hooked diamonds + Mihrab prayer arch (new `baluchi` style), Filpai stepped elephant-foot medallions, multi-band guard borders (hashieh + zanjireh + corner solutions).
   - Woven textile rendering: per-knot wool bevels and deterministic fiber grain, natural pile sheen, selvedges (`shirazeh`) and top/bottom cotton/wool fringes in preview mode; toggleable to flat weaving-grid mode.
   - Palette strictly derived from the natural vegetable dye catalog.
2. **Exact 1-cell-per-knot full-resolution weaving map** (`studio.html`, `engine.js`, `render.js`, `app.js`):
   - Removed 180×180 downsampling cap; master knot matrix is now exact (dimensions × planned kpsi, up to 1200/axis). Verified at 300×400 cm / 80 kpsi → **1056×1200 knots**.
   - Fast bounded canvas preview for smooth interaction; full-resolution PNG export with crisp 10×10 guides, row/column numbers, and color legend; chunked exact CSV export (256 rows/yield).
   - Added **1:1 Loupe / Zoom Inspection** mode to inspect exact individual knots on hover/tap.
   - Verified: exact PNG `5318×6108` with legend, exact CSV `1200` data rows, 0 console errors, EN + Dari RTL labels.

## 1. Data foundation (Phase 1)
- Recovered the second image archive (50 files) from the author's public Google Drive link embedded in `Downloads/neegar_carpet/نگااار - Google Drive`.
- `ai/data/ingest.py`: uses v5 JSON as immutable single source of truth; extracts 10 PDF-labeled 2×2 sheets + collision-optimized assignment of 4 `BATCH_NEW` sheets; splits all 14 into **56 verified tiles**; ingests 44 unlabeled archive images with pixel-based metadata inference; removes 4 exact/perceptual duplicates; stratified 75/15/10 split for newly ingested records while preserving v5 splits.
- Result: **96 unique records** (56 verified + 40 archive), **65 train / 18 val / 13 test**, consistency `ok=True`, `0` invented region labels. Output: `data/unified_dataset.json`, `data/dataset_report.json`, `data/images/`.

## 2. Knowledge base (Phase 2)
`ai/knowledge/knowledge_base.json` + `build_kb.py`: 15 documented styles, 119 motif tokens, 86 dye tokens, measured geometry/complexity/border contrast per style, composition rules, and a strict heritage policy (no invented history, no pixel-based region claims).

## 3. Design grammar (Phase 3)
`ai/grammar/engine.py`: builds and validates `CarpetDesignSpec` (layout, border hierarchy, medallion structure, motif placement, symmetry, color allocation, weaving constraints) before generation; rejects conflicting documented regions and invalid dimensions/densities.

## 4. Prompt intelligence (Phase 4)
`ai/prompts/translator.py`: Prompt Translator + Enhancer, 3 templates (production / concept blend / recolor), 15-entry regional prompt library, positive/negative prompts, LoRA weight, inference parameters. Example: `"Design a modern Herat carpet"` → Herat-associated, documented motif/palette/weave prompt.

## 5. Originality (Phase 5)
`ai/originality/engine.py`: CLIP ViT-B/32 adapter (activates when `torch`+`open_clip` available) with deterministic local pHash/dHash/color-histogram fallback; similarity gate at 0.86 rejects copy-like outputs.

## 6. Studio integration (Phase 6)
`ai-studio-bridge.js` + `ai/api/server.py`: no UI redesign. Adds Studio Memory (history, reusable presets, favorites), loading/feedback, design-spec JSON export, background offline engine status, and optional REST API (`?api=http://127.0.0.1:8000`). REST endpoints: `/health`, `/dataset`, `/knowledge`, `/grammar`, `/prompt`, `/originality`, `/generate`.

## 7. LoRA preparation (Phase 7)
`ai/lora/`: color-faithful PyTorch dataset loader (geometry-only augmentations; ColorJitter/HueShift/SaturationShift forbidden), Flux.1-dev & SDXL configs (rank 32/64, bf16/fp16, gradient checkpointing, EMA, early stopping, best checkpoint), `train.py` (`--dry-run`, `--prepare` generates captions + kohya_ss dataset config + `TRAIN_COMMAND.sh`), `validate.py`, `infer.py`, and `DEPLOY.md`.

## 8. Future-ready architecture (Phase 8)
`ai/engine/provider.py` defines `BaseProvider` with `ProceduralProvider` (offline exact knot-grid engine) and `LoRAProvider` (cloud endpoint adapter with grammar pre-check and originality gate). Modules are decoupled for future image editing, recoloring, inpainting, vector export, RAG, and agent tools.

## Tests
- `python3 -m unittest discover -s ai/tests -v` → **10/10 passed**
- `ai.lora.train --dry-run` → dataset/config/color policy valid; cloud GPU requirements reported
- `ai.lora.validate` → all checks `true`
- REST API `/health`, `/dataset`, `/knowledge`, `/prompt`, `/originality` → 200
- Headless Chromium on live `studio.html` → 0 console errors, 0 failed requests, history/presets, PNG + JSON spec downloads, Dari RTL all passed
- Repo ↔ Vercel byte parity verified

## Remaining limitations
- No Flux/SDXL LoRA checkpoint exists; local M2 8GB cannot train. Cloud GPU (24–48GB VRAM) required via `ai/lora/DEPLOY.md`.
- 96 images is an MVP corpus; expect visual grammar rather than broad generalization until the labeled set grows.
- Unlabeled archive images have no verified region or weave type (intentionally `null`).
- Vercel hosts the static site only; run `ai/api/server.py` locally or on a VM for REST API access.
