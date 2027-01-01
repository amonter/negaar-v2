# NEGAAR Carpet AI — V2 (Source of Truth)

Afghan Carpet Design Studio + modular AI platform.
- Live: https://negaar-v2.vercel.app/ · Studio: https://negaar-v2.vercel.app/studio.html
- Repo: https://github.com/amonter/negaar-v2

## Static application
Pure static site, no build step: `index.html` (landing with real generated gallery), `studio.html` (AI Design Studio + weaving map + production tools), `heritage.html` (bilingual Afghan Heritage Treasury interactive museum and archive), `app.js`, `engine.js`, `patterns.js`, `render.js`, `i18n.js`, `ai-studio-bridge.js`, `p1-workflow.js`. Bilingual English / Dari with RTL (216 keys per language).

### Afghan Heritage Treasury (`heritage.html`)
- Interactive museum-grade exhibition: custom SVG map of Afghanistan with **8 glowing weaving-centre pins** and regional spotlight (history, wool/fibre profile, botanical dye signature, jump-to-dossier); **4-era timeline ribbon**; **verbatim bilingual curatorial essay** (complete Dari original and faithful English translation); **5-item interactive motif decoder**; and **8 filterable museum dossiers** with a Curator's Deep-Dive modal (provenance, weave structure, knot type, materials, botanical dye swatches with hex, references and a link to explore that tradition in Design Studio).
- Data lives in `heritage-data.js`; presentation and interactions in `heritage.css` / `heritage.js`. English and Dari RTL, desktop and mobile, zero dependencies beyond Google Fonts.

### Graphics architecture
- `patterns.js`: reusable motif primitive library + **21 generators**: all **12 documented Afghan traditions** (Herati Lachak-Toranj, Khal Mohammadi, Aqcha & Daulatabad Turkmen, Chobi/Ziegler, Maimana Kilim, Baluchi Prayer & Mihrab, Hazaragi & Bamiyan, Qarqin & Andkhoy Soumak/Suzani, Badakhshan & Panjshir, Mamluk Geometric Revival, Kandahari & Southern Tribal, Mazar-i-Sharif Pure Silk & Fine Kurk) plus 9 classic studio motifs (Gul, Filpai, Boteh, Lachak, Geometric, Modern, Kilim, Bam, Floral).
- `render.js`: `drawBorders` (**3-tier border architecture**: outer guard stripe, wide main border with Herati vine / Qocham ram's-horn / geometric interlocking motifs, inner guard diamond chain, mitred corner blocks), `renderCard` (micro-weave preview renderer: **360×540 micro-knot grid** for 2:3 carpets, 280+ short-side minimum, per-pixel pile shading into ImageData, irregular per-dye **abrash**, braided cotton fringes, woven selvedges, kilim end-webs, soft shadow; ~640px + HiDPI), `renderWeavingMap` (crisp exact 1-cell-per-knot technical map with HiDPI, legend, guides), `exportCsv`. Previews use `getPreviewDesign()` / `makePreviewDesign()` micro-knot twins; logical design grids stay exact for the 1:1 map and PNG/CSV exports.
- Homepage Showcase images (`assets/gallery-1..6.jpg`) are rendered with the same micro-weave engine and exact gallery recipes.
- 100% client-side, deterministic from seed, no build step, no cloud dependency.

### 12 documented Afghan traditions (`data/heritage-dataset.json`)
`data/heritage-dataset.json` is the structured cultural/technical corpus of **12 documented regional weaving traditions**. Every record carries bilingual metadata (`name_en/fa`, `provinces_en/fa`, `weave_structure`, `typical_kpsi_range`, `primary_materials`, `botanical_dyes` with botanical source + exact hex, `motif_grammar`, `historical_notes_en/fa`, `prompt_keywords_en/fa`) and per-tradition `documented_references` (Parsons, *The Carpets of Afghanistan*; O'Bannon, *The Turkoman Carpet*; UNESCO ICH documentation; museum object records; Afghan artisan-guild/export-agency records; NEGAAR verified records). KPSI values are planning ranges or documented individual-object measurements — never verified specifications.

- The same dataset is embedded into `engine.js` (offline runtime mirror) by `python3 ai/data/embed_heritage.py`; `--check` verifies it is in sync.
- Design Studio selectors expose all 12 traditions and their botanical dye palettes in English and Dari; selecting a tradition syncs its palette until a palette is chosen manually.
- The bilingual prompt parser detects all 12 regions/names, motif keywords (`ترنج، ماهی، پای فیل، محراب، لوزی، بوته، ستاره هشت‌پر`) and natural-dye keywords (`روناس، نیل، پوست انار، زعفران، پوست گردو، ابریشم`).
- Reference corpus total: **108 reference records** = 12 documented traditions + 96 image reference records (56 v5 labeled tiles + 40 archive images, all flagged `synthetic_reference`). In addition, the verified reference layer now holds **77 records** = 30 carpet styles + 26 natural dyes & materials + 21 weaving benchmarks (32 Sprint v3 additions with `last_verified: "2026-12-31"`).

### Core studio capabilities
- **Heritage Treasury** (`heritage.html`): bilingual interactive exhibition with an SVG map of 8 Afghan weaving centres, 4-era timeline ribbon, verbatim Dari/English curatorial essay, 5-motif symbolism decoder and 8 filterable museum dossiers with curator modals (`heritage-data.js`, `heritage.css`, `heritage.js`).
- **Authentic geometry**: Herati (Mahi-to-hos), subdivided octagonal Guls, Baluchi Mihrab/hooked diamonds, Filpai elephant-foot, Lachak-Toranj, multi-band hashieh/zanjireh borders with corner solutions.
- **Woven textile renderer**: per-knot wool bevels & fiber grain, natural sheen, selvedges (`shirazeh`) and fringes; toggleable to flat weaving-grid mode.
- **Exact 1-cell-per-knot weaving map**: master matrix = dimensions × planned kpsi (no 180 cap), fast bounded preview, exact full-res PNG (with 10×10 guides, row/column numbers, color legend) and chunked exact CSV, 1:1 Loupe inspection.
- **Production workflow**: My Designs library (save/open/rename/duplicate/delete/export/import `.json`), Production Estimator (knots, weaver-days/weeks, yarn kg per color from workshop g/1k knots, material & labor cost in AFN/USD), Undo/Redo (`Ctrl+Z`/`Ctrl+Y`) and Border Controls.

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

## Verified, source-backed knowledge base (77 records)
NEGAAR's documented reference datasets contain **77 independently verified records** — **30 carpet styles**, **26 natural dyes & materials**, and **21 weaving benchmarks**. The 45 legacy records were verified `2026-12-28`; the 32 Sprint v3 records (`style_19`–`style_30`, `dye_16`–`dye_26`, `bench_13`–`bench_21`) were verified `2026-12-31`. Each carries a direct `source_url` to an authoritative museum archive or documented publication, with `record_type: "verified_reference"` and `is_synthetic: false`. Unverifiable metrics remain `null` — never fabricated.

| File | Records | Contents |
|---|---|---|
| `data/afghan_carpet_styles.json` | **30** | Regional styles & motifs, explicitly distinguishing `indigenous_afghan` from `commercial_adaptation` (18 legacy + 12 Sprint v3 styles `style_19`–`style_30`) |
| `data/natural_dyes_and_materials.json` | **26** | Traditional fibers, natural dyes & mordants, reference HEX codes and preparation notes (15 legacy + 11 Sprint v3 dyes/materials `dye_16`–`dye_26`) |
| `data/weaving_production_benchmarks.json` | **21** | Documented knot densities, empirical weaver productivity figures and Sprint v3 quality benchmarks (12 legacy + 9 Sprint v3 benchmarks `bench_13`–`bench_21`) |

Every record carries `record_type: "verified_reference"` and `is_synthetic: false`. Validation: `python3 ai/data/validate_verified.py` (schema + unique IDs + HTTP GET + content checks; British Museum URLs that return a Cloudflare browser challenge are reported as `403-protected`). See `llms.txt` for the machine-readable field guide.

## Image-backed corpus & synthetic provenance
`afghan_carpet_image_backed_dataset_v5.json` (56 labeled AI-generated 2×2 sheet tiles, 15 author-provided classes) is **immutable** — every original field is preserved verbatim under `v5` in `data/unified_dataset.json`. Only unlabeled archive images receive inferred metadata, with `region: null` unless documented (never guessed from pixels).

Current unified image corpus: **96 unique records** (56 v5 sheet tiles + 40 Drive-archive images), split 65 train / 18 val / 13 test. **100% of these image records are transparently flagged** `"record_type": "synthetic_reference"` and `"is_synthetic": true` (with `provenance_note`) because they are AI-generated or lack verified museum/archival sources — nothing is misrepresented as a documented historical artifact. Reports in `data/dataset_report.json`.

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
No invented historical claims or pixel-based region attribution. Regional, motif and dye metadata is attributed to documented weaving literature, museum/UNESCO records, artisan-guild documentation and NEGAAR verified reference records listed per tradition in `data/heritage-dataset.json`.
