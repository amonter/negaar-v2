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

## P1 Upgrade — Production Workflow Features (completed & verified)
1. **My Designs local library** (`p1-workflow.js`, `studio.html`): persistent `localStorage` manager — Save current design, Open, Rename, Duplicate, Delete, Export/Import `.json` project files. Projects store deterministic recipes (seed + parameters + palette) so full exact knot matrices are reproduced losslessly without quota bloat.
2. **Production Cost & Material Estimator** (`p1-workflow.js`, `studio.html`): synced to the active carpet's exact knot grid; outputs total knot count, exact W×H grid, estimated weaving time in weaver-days/weeks from an editable daily knot rate, yarn weight in kg **only after the workshop supplies grams per 1,000 knots**, per-color yarn weight measured from the actual knot matrix, material & labor costs in AFN/USD from editable unit rates, with an explicit "estimates only" label.
3. **Undo / Redo & Border Controls** (`app.js`, `p1-workflow.js`, `render.js`, `studio.html`, `i18n.js`): 25-step state history with `Ctrl+Z` / `Ctrl+Y` (and `Cmd+Z` / `Cmd+Shift+Z`) for motif, palette, border, color and dimension edits; dedicated Border Style (hashieh rosette / zanjireh chain / hooked diamonds / plain), Corner Solution, and Border Width Ratio (6–22%) controls passed into `generateDesign` → `drawBorders`.
4. **Bilingual EN + Dari RTL**: 177 translation keys per language (parity verified); all new panels, buttons, estimator labels, dialogs and tooltips translated.
5. **Verified**: save/rename/duplicate/delete/export/import, undo/redo, estimator math (114,955 knots → 28.74 kg yarn from 250g/1k knots, per-color kg, AFN costs), mobile 390px no overflow, 0 console errors.

## P2 Upgrade — Landing Showcase & Honest Heritage Messaging (completed & verified)
1. **Real generated gallery** (`index.html`, `assets/gallery-1.jpg` … `gallery-6.jpg`): replaced placeholder sample cards with 6 high-detail designs rendered directly by the upgraded NEGAAR engine (Herati, octagonal Guls, Baluchi Mihrab, Filpai, Lachak-Toranj, Geometric Lattice) using `renderCard` with woven texture, selvedges and fringes.
2. **Exact recipe loading**: each card carries an encoded `?recipe=` (seed, style, paletteKind, desc, size, complexity, density, border spec); `app.js` rebuilds the exact deterministic design and opens its weaving map in the Studio.
3. **Honest corpus messaging**: both landing and studio now state the exact corpus (96 documented & archived records = 56 verified v5 labeled tiles + 40 archived images) and explicitly note that regional identity comes only from documented v5 metadata — no automated pixel-based regional authentication.
4. **Bilingual landing**: EN / دری toggle with `dir="rtl"` for all landing labels, gallery titles, buttons, workflow and corpus note.
5. **Verified**: 6/6 gallery images load, Dari RTL toggle works, recipe click reproduces Herati design + opens map, exact master grid preserved, mobile 390px no overflow, 0 console errors.

## Graphics Engineering Upgrade — Photorealistic Procedural Rendering (completed & verified)
1. **Photorealistic woven pile** (`render.js`): `renderCard` now renders internally at ~640px with `devicePixelRatio` (up to 2×) support; deterministic per-knot micro-shading (top highlight, lower shadow, warp/weft bevel, pile-direction variation, thread grain, seam softening), seed-derived horizontal weft-band **abrash** (luminance/saturation/hue drift), woven kilim end-webs, twisted cream cotton warp fringes, `shirazeh` selvedges, soft drop shadow and low-alpha directional lighting. Cached deterministic abrash tables keyed by `(seed, H)`. Preview effects never mutate the knot matrix or exports.
2. **Authentic border anatomy** (`render.js` + `patterns.js`): continuous perimeter-indexed Zanjira outer guard (running-dog / S-scroll / checkerboard / meander), style-aware Hashiya main border (scrolling vines, alternating rosettes, serrated leaves for Herati/Lachak; Kochak motifs, ram's-horn repeats, hooked octagons for Gul/Filpai/Baluchi), complementary inner guard and seamless corner turns; returns exact `{T, M, I}` metrics.
3. **Museum-grade motif library** (`patterns.js`, `engine.js`): reusable primitives (multi-ring rosettes, curved serrated mahi leaves, scrolling vines, horn motifs, trefoils, Chemche secondary guls, boteh, Shah Abbasi palmettes, Afshan fillers, Tree of Life, stepped Mihrab, slit-tapestry diamonds) powering all 11 generators; authentic natural-dye harmonies in `engine.js` derived from the documented KB/dataset with zero extra RNG draws (seed-deterministic, backwards-compatible).
4. **Full-resolution map with zoom/pan** (`studio.html`, `app.js`, `render.js`): true 1 cell = 1 logical knot with HiDPI backing store, Fit / 100% / 200% buttons, wheel/pinch zoom, scroll and pointer drag panning; full-resolution PNG export at 1×, 2×, 4× (preserving every knot, 10-knot guides and color legend) and unchanged exact CSV export.
5. **Validation**: all 11 generators produce valid 0–7 indices, exact W×H length, correct border metrics and identical grids for identical seeds; CSV verified row-by-row against the knot matrix; preview pixel-identical across runs with unchanged grid/palette; PNG 1×/2×/4× exported; zoom/pan verified; legacy `.json` project import compatible; EN/Dari RTL 182/182 keys; 0 console errors, 0 failed requests.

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
