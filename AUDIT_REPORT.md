# NEGAAR Carpet AI V2 — Technical Audit Report
Date: 2026-12-25 · Source of truth: `github.com/amonter/negaar-v2` · Live: `https://negaar-v2.vercel.app`

## 1. Consolidation (completed before audit)
- Live deployment copied into `amonter/negaar-v2`; `AUDIT_BRIEF.md` added.
- Repo and live verified byte-identical for all 8 HTML/JS/CSS files and assets.
- Fixed a critical asset defect: prior live assets were double-base64 data URIs (`data:image/jpeg;base64,ZGF0YTp...`), so every image was broken. All 18 JPGs in the repo are valid binary JPEGs.

## 2. Architecture
Pure static site, no build step, no backend/DB, no external API calls:
- `index.html` — landing page (identification-focused; inline CSS/JS-free, no scripts).
- `studio.html` — design studio + weaving map (inline CSS, loads 5 scripts).
- `i18n.js` — 113 English + 113 Dari keys (parity verified); drives `dir="rtl"`.
- `engine.js` — seeded RNG, palettes, English/Dari keyword parser, palette dedupe, `weavePlan`, role classification, error-safe generation, saved-design parser.
- `patterns.js` — 11 procedural motif generators (gul, filpai, boteh, lachak, herati, geometric, modern, kilim, bam, floral).
- `render.js` — knot grid (`Uint8Array`), border drawing, `generateDesign`, `refineDesign`, canvas renderers, PNG/CSV exports.
- `app.js` — UI controller/state, tabs, form wiring, cards, map view, colorways, localStorage.
- `assets/` — 18 JPEGs; `vercel.json` — `{"outputDirectory":"."}`.

## 3. Runtime test results (headless Chromium against live URL)
- Console errors: **0**. Failed requests / HTTP 4xx-5xx: **0**.
- All 6 images on landing + studio loaded (`naturalWidth > 0`).
- Generate (English, 4 cards, Herati, 120×180): 4 cards, 4 non-blank canvases.
- Refine, Redraw, Make Weaving Map, Apply map size: passed.
- Colorway save + compare modal: passed.
- PNG download `negaar-map-40x60.png` (1234×1834 valid PNG) and CSV `negaar-chart-40x60.csv` (row/col numbered grid + color legend): passed.
- Language switch to Dari: `dir="rtl"`, `lang="fa"`, translated UI: passed.
- Reload → Restore last design (from Weaving Map tab): passed.
- Mobile 390px: no horizontal overflow.

## 4. Confirmed defects
| # | Severity | Defect | Evidence |
|---|---|---|---|
| D1 | Critical | Product direction inverted: landing hero/workflow/dropzone market **carpet identification**, while the working product is **design generation + weaving maps** | `index.html:76-113` |
| D2 | Critical | Landing dropzone "Drag & drop your carpet photo / click to browse" is a static `<div>` with no handler | `index.html:99-103`; no script in `index.html` |
| D3 | High | Studio sidebar `<a id="navStudio">` and `<a id="navMap">` have no `href` and no click handlers — dead navigation | `studio.html:234-235`; no refs in `*.js` |
| D4 | High | "AI" generation is a deterministic procedural engine with **no AI service**, yet UI claims "AI Studio — live" and "the AI reads them" | `render.js:98`, `app.js:216/248`; no fetch/API in repo |
| D5 | High | Weaving map is capped at 180×180 knots; full master grid is downsampled by center-sampling and CSV/PNG export the **downsampled view**, not the exact 1-cell-per-knot master grid | `app.js:403-406,445-455,774-799`; `render.js:194-245` |
| D6 | High | No design library: no explicit Save, Open, Delete, My Designs, or Continue Previous Designs; only one `negaar-last-design` record and per-design colorways in localStorage | `app.js:320-380` |
| D7 | High | No Production Cost Estimator module at all | repo-wide |
| D8 | Medium | No Design Editor / border editing / undo-redo / high-res preview / variation-preserving workflow; `refineDesign` replaces a design in place | `app.js:290-312`; `render.js:156-173` |
| D9 | Medium | No theme switching control | `studio.html`, `app.js` |
| D10 | Medium | Restore button (`#btnRestore`) is appended inside `#mapEmpty` while the app starts on the Design tab — invisible until user opens the Weaving Map tab | `app.js:369-380,815`; browser test confirmed `visible_on_load: false` |
| D11 | Medium | Heritage attributions assert undocumented claims ("Herat's most loved pattern", "from Herat's weaving tradition"); Dari `d_herati` contains corrupted mixed text `ماهی در نuresدار` | `i18n.js:106,109,225` |
| D12 | Low | Canvas ruler font `Manrope` is not loaded (studio loads Vazirmatn/Playfair/Inter) | `render.js:239` |
| D13 | Low | Dead code: no-op `m.set(t, x < H ? t : t, 6)` in `drawBorders`; stale comment "session-only" while `persistCw()` writes localStorage | `render.js:47`, `app.js:20` |
| D14 | Low | `renderWeavingMap` legend omits knot counts (only %), and CSV omits dimensions/density/border metadata | `app.js:748-757`; `render.js:248-262` |

## 5. Missing functionality vs brief
- Dashboard with Create New / Continue / Variations / Weaving Map / Cost Estimator / My Designs.
- AI-backed generation (or clearly labeled procedural fallback).
- Design editor (color, pattern, border, undo/redo, variations preserving original).
- Exact knot-grid map + export validation against original design.
- Production cost estimator (knots, yarn, labor, material costs; no invented parameters).
- Multi-design persistent storage with save/open/delete.
- Image upload control in studio; theme switching; honest identification secondary feature.

## 6. Architectural & reliability assessment
- **Strengths**: zero dependencies, fast static load, seeded deterministic design engine, error-safe batch generation (`safeGenerateDesign`/`generateDesignList`), strict saved-design validation (`parseSavedDesign`), i18n key parity, mobile responsive, working PNG/CSV export, no API keys exposed.
- **Weaknesses**: no server-side persistence (single-browser localStorage only), inline CSS duplication (`styles.css` shipped but unused by studio), no automated test suite, no validation of exported map against source design, no separation between pattern metadata and generated visuals (style descriptions live in `i18n.js` alongside generated grids).
- **Security**: no secrets or XSS vectors found (user description never injected into `innerHTML`); `prompt()` used for colorway rename.

## 7. Prioritized recommendations
1. Re-orient landing to design-generation journey; remove or honestly gate the identification dropzone.
2. Fix dead studio nav (`navStudio`, `navMap`) and move restore CTA into the primary Design view.
3. Rebrand "AI" claims honestly as procedural/offline design engine unless an AI API is connected.
4. Replace single-record localStorage with a validated multi-design library (save/open/delete/duplicate/continue).
5. Make the weaving map export the exact master knot grid (or generate downsampled plans only by explicit choice) and add export validation + knot counts to legend.
6. Add Production Cost Estimator with user-supplied material/labor inputs only, clearly labeled as estimates.
7. Add design editor controls (border style, undo/redo, variations that preserve the original).
8. Clean heritage descriptions to documented, non-attributional language and fix Dari typo.

## 8. Quick fixes implemented & verified (2026-12-25)
| Ref | Fix |
|---|---|
| D1 | Re-oriented `index.html` to the design-generation journey (hero, workflow, CTA, "Sample Pattern Traditions", quick-start idea form); identification noted as a planned secondary feature |
| D2 | Removed fake identification dropzone; replaced with a working quick-start form that forwards `?desc=` to the studio |
| D3 | Wired `#navStudio` / `#navMap` to tabs; active state syncs; studio dead links now 0 |
| D4 | Honest labeling: topbar badge "● Offline design engine", i18n `describeHint`, `resultsEmpty`, `aiNote`, `autoStyle`, landing copy — no false AI-service claims |
| D10 | Moved `#btnRestore` (Continue last design) into the Design view so it is visible on load |
| D11 | Neutralized undocumented regional attributions in EN + Dari `d_*` descriptions; fixed corrupted Dari `d_herati` string |
| D12/D13 | Ruler font `Manrope` → `Inter`; removed no-op in `drawBorders`; fixed stale colorways comment |
| — | Landing pattern cards now pass `?style=` and prefill the studio form |

**Post-fix browser test**: 0 console errors, 0 failed requests, 0 dead links on both pages, all images load, nav + query prefill + generate/refine/redraw + weaving map + PNG/CSV + Dari RTL + restore-on-load + mobile layout all passed.

## 9. Still open (deferred larger work)
D5 (exact full knot-grid export + validation), D6 (My Designs library: save/open/delete/continue), D7 (Production Cost Estimator), D8 (design editor: border editing, undo/redo, variation preserving original), D9 (theme switching), plus studio image upload. Awaiting direction on this scope.
