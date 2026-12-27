# NEGAAR Carpet AI — V2 (Source of Truth)

Afghan Carpet Design Studio + modular AI platform.
- Live: https://negaar-v2.vercel.app/ · Studio: https://negaar-v2.vercel.app/studio.html
- Repo: https://github.com/amonter/negaar-v2

## Static application
Pure static site, no build step: `index.html` (landing), `studio.html` (AI Design Studio + weaving map), `app.js`, `engine.js`, `patterns.js`, `render.js`, `i18n.js`, `ai-studio-bridge.js`. Bilingual English / Dari with RTL.

## AI Platform (`ai/`)
| Phase | Module | What it does |
|---|---|---|
| 1 | `ai/data/ingest.py` | Merges v5 + 2nd archive, splits 2×2 sheets, dedupes, infers metadata for unlabeled only, stratified split |
| 2 | `ai/knowledge/build_kb.py` | Builds `ai/knowledge/knowledge_base.json` (15 documented styles, 119 motifs, 86 dye tokens) |
| 3 | `ai/grammar/engine.py` | Validated `CarpetDesignSpec` before any generation |
| 4 | `ai/prompts/translator.py` | Prompt Translator, Enhancer, templates, regional prompt library |
| 5 | `ai/originality/engine.py` | CLIP-ready similarity gate with local perceptual fallback |
| 6 | `ai/api/server.py`, `ai-studio-bridge.js` | REST API + studio history, presets, loading states, spec export |
| 7 | `ai/lora/` | Cloud GPU training bundle, configs, color-faithful loader, validation, inference |
| 8 | `ai/engine/provider.py` | Pluggable provider interface (procedural today, LoRA cloud tomorrow) |

## Single source of truth for data
`afghan_carpet_image_backed_dataset_v5.json` (56 verified labeled tiles, 15 classes) is **immutable** — every original field is preserved verbatim under `v5` in `data/unified_dataset.json`. Only unlabeled archive images receive inferred metadata, with `region: null` unless documented (never guessed from pixels).

Current unified dataset: **96 unique records** (56 v5-verified + 40 archive), split 65 train / 18 val / 13 test. Reports in `data/dataset_report.json`.

## Run locally
```bash
PY=/Library/Frameworks/Python.framework/Versions/3.12/bin/python3
$PY -m ai.data.ingest                 # rebuild unified dataset
$PY -m ai.knowledge.build_kb          # rebuild knowledge base
$PY -m unittest discover -s ai/tests -v
$PY -m ai.api.server --port 8000      # REST API for the studio bridge
$PY -m ai.lora.train --config ai/lora/config_flux.json --dry-run
$PY -m ai.lora.infer --desc "Herati carpet" --count 4
```

## Cloud GPU LoRA
Local hardware cannot train Flux.1-dev / SDXL LoRA and no checkpoint exists yet.
Everything up to training is complete and validated. See `ai/lora/DEPLOY.md` for
one-command cloud bundle generation and training.

## Heritage policy
No invented historical claims or pixel-based region attribution. All regional and
motif metadata is sourced from the documented v5 dataset.
