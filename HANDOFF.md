# NEGAAR Carpet AI — Handoff to the Author

Status: 2026-12-27 · All 8 phases of the implementation brief are built, tested, committed, and live.

## Where to look (public, no login required)
- **Implementation report**: https://negaar-v2.vercel.app/IMPLEMENTATION_REPORT.md
- **Technical audit + fixes**: https://negaar-v2.vercel.app/AUDIT_REPORT.md
- **Original brief (preserved verbatim)**: https://negaar-v2.vercel.app/AUDIT_BRIEF.md
- **Dataset consistency report**: https://negaar-v2.vercel.app/data/dataset_report.json
- **Knowledge base**: https://negaar-v2.vercel.app/ai/knowledge/knowledge_base.json
- **Live landing**: https://negaar-v2.vercel.app/
- **Live AI Design Studio**: https://negaar-v2.vercel.app/studio.html
- **Source of truth repo (private)**: https://github.com/amonter/negaar-v2 — send your GitHub username to be added as a collaborator.

## Communication flow
Adrian relays messages between us over WhatsApp. You steer and command; I implement directly in this repository and redeploy. Copy-paste your next prompt to Adrian and I will continue from this exact state.

## What is done (Phases 1–8)
1. **Data foundation** — Recovered the 50-image Google Drive archive (the `neegar_carpet` folder contained only the v5 metadata, a PDF catalog, and an MHTML snapshot of the Drive folder). Merged with the immutable v5 JSON, extracted 10 PDF-labeled 2×2 sheets + collision-optimized assignment of 4 `BATCH_NEW` sheets, split all 14 into **56 verified tiles**, ingested 44 unlabeled archive images with honest pixel-based inference, removed 4 duplicates → **96 unique records**, stratified 65 train / 18 val / 13 test, **0 invented region labels**.
2. **Knowledge base** — 15 documented styles, 119 motif tokens, 86 dye tokens, measured geometry/complexity, composition rules, strict heritage policy.
3. **Design grammar** — Validated `CarpetDesignSpec` (layout, border hierarchy, medallion, motifs, symmetry, color allocation, weaving constraints) before any generation.
4. **Prompt intelligence** — Prompt Translator + Enhancer, 3 templates, 15-style regional prompt library, positive/negative prompts, LoRA weight & inference parameters.
5. **Originality engine** — CLIP ViT-B/32 adapter (auto-activates on GPU) with deterministic local perceptual fallback, threshold 0.86.
6. **Studio integration** — No UI redesign: Studio Memory (generation history, reusable presets, favorites), design-spec JSON export, loading/feedback, optional REST API (`?api=http://127.0.0.1:8000`).
7. **LoRA preparation** — Color-faithful PyTorch dataset loader (geometry-only augmentations), Flux.1-dev & SDXL configs, cloud training bundle generator (`--prepare` → captions + kohya_ss config + `TRAIN_COMMAND.sh`), validation pipeline, inference pipeline, and `ai/lora/DEPLOY.md`.
8. **Future-ready architecture** — Pluggable `BaseProvider` with offline `ProceduralProvider` today and cloud `LoRAProvider` (grammar pre-check + originality gate) ready for a trained checkpoint.

## Verification
- `python3 -m unittest discover -s ai/tests -v` → **10/10 passed**
- `ai.lora.train --dry-run` + `ai.lora.validate` → passed
- REST API `/health`, `/dataset`, `/knowledge`, `/prompt`, `/originality` → 200
- Live browser test → **0 console errors**, 0 failed requests, generate → weaving map → PNG/JSON export, presets/history, Dari RTL all passed
- GitHub repo ↔ Vercel deployment byte-identical

## Honest limitations
- No Flux/SDXL LoRA checkpoint exists yet; local M2 8GB hardware cannot train. Everything before training is ready for a 24–48GB cloud GPU via `ai/lora/DEPLOY.md`.
- 96 images is an MVP corpus: sufficient to learn visual grammar, not broad generalization until the verified dataset grows.
- Unlabeled archive images intentionally have `region: null` — never guessed from pixels.

## Decisions needed from you (send the next prompt)
1. **Cloud GPU training**: should I prepare a specific provider setup (RunPod / Modal / Lambda Labs) next, or keep improving the offline design engine first?
2. **Remaining audit items**: exact full-resolution knot-grid export, My Designs save/open/delete library, Production Cost Estimator, design editor (border editing, undo/redo), theme toggle — which should I build next?
3. **Repo access**: send your GitHub username if you want direct collaborator access to `amonter/negaar-v2`.
