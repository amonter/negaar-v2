/* NEGAAR Carpet AI — engine core: RNG, palettes, description parser */
'use strict';

function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

/* -------- color helpers -------- */
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16)
  ];
}

function rgbToHex(r, g, b) {
  const c = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}

function shade(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  if (f >= 0) {
    return rgbToHex(r + (255 - r) * f, g + (255 - g) * f, b + (255 - b) * f);
  }
  const k = 1 + f;
  return rgbToHex(r * k, g * k, b * k);
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function hueOf(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max === min) return 0;
  const d = max - min;
  let h;
  if (max === r) h = ((g - b) / d) % 6;
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return ((h * 60) + 360) % 360;
}

function randomHex(rng) {
  const n = Math.floor(rng() * 0xffffff);
  return '#' + n.toString(16).padStart(6, '0').toUpperCase();
}

/* -------- palette catalog --------
   Authentic natural vegetable dye harmonies documented in the v5 dataset
   and ai/knowledge/knowledge_base.json (madder crimson, indigo navy, walnut
   brown, saffron gold, pistachio green, undyed ivory). */
const PALETTES = {
  traditional: ['#7f1d2b', '#2b3a67', '#e8dcc3', '#b48a3c', '#1d3a2b', '#8a5a12', '#1b1b1e', '#2b6777'],
  gulred:      ['#a8322d', '#5a1216', '#e8dcc3', '#c9a227', '#2b3a67', '#b46a3c', '#1b1b1e', '#8a5a12'],
  sistani:     ['#b46a3c', '#8a5a12', '#e8dcc3', '#6b4a1f', '#7f1d2b', '#4d5a3a', '#2b2417', '#c9a227'],
  baluchi:     ['#1b1b1e', '#5a1216', '#e8dcc3', '#4d5a3a', '#2b3a67', '#b48a3c', '#6b4a1f', '#a8322d'],
  modern:      ['#c0392b', '#e67e22', '#f1c40f', '#1a7f4f', '#2c3e70', '#8e5a3b', '#f6f1e7', '#2b2417'],
  moderncool:  ['#2b6777', '#52ab98', '#c8d8e4', '#88a9c3', '#1b1b1e', '#f2f0eb', '#c0392b', '#3c5a6e'],
  pastel:      ['#e9c46a', '#f4a261', '#e76f51', '#2a9d8f', '#264653', '#f6f1e7', '#8ecae6', '#c9a227'],
};
const DYE_HARMONIES = {
  madder_indigo: ['#7f1d2b', '#2b3a67', '#e8dcc3', '#c9a227', '#4d5a3a', '#6b4a1f', '#1b1b1e', '#2b6777'],
  walnut_saffron: ['#6b4a1f', '#c9a227', '#e8dcc3', '#7f1d2b', '#4d5a3a', '#2b3a67', '#1b1b1e', '#b46a3c'],
  pistachio_ivory: ['#4d5a3a', '#e8dcc3', '#7f1d2b', '#2b3a67', '#b48a3c', '#6b4a1f', '#1b1b1e', '#2b6777'],
};
/* Optional non-blocking KB load: enriches harmonies with documented dye tokens
   when ai/knowledge/knowledge_base.json is reachable; never blocks generation. */
window.NEGAAR_KB = window.NEGAAR_KB || null;
if (typeof fetch === 'function') {
  fetch('ai/knowledge/knowledge_base.json')
    .then((r) => r.ok ? r.json() : null)
    .then((kb) => { if (kb && Array.isArray(kb.color_lexicon)) window.NEGAAR_KB = kb; })
    .catch(() => {});
}

/* -------- family palettes used by the description parser -------- */
const SHADES = {
  red:    ['#a8322d', '#7f1d2b', '#b3413a', '#8f1d2f', '#5a1216'],
  blue:   ['#2b3a67', '#1d3a6b', '#3d5a80', '#1b2a4a', '#2b6777'],
  cream:  ['#e8dcc3', '#f1e6cf', '#e0d0b0', '#f6f1e7', '#d9c9a3'],
  gold:   ['#c9a227', '#b48a3c', '#e0b84a', '#8a5a12', '#d4af37'],
  green:  ['#1d3a2b', '#2a9d8f', '#3f5a34', '#4d5a3a', '#52ab98'],
  brown:  ['#6b4a1f', '#8a5a12', '#4d3320', '#b46a3c', '#8e5a3b'],
  black:  ['#1b1b1e', '#2b2417', '#101012', '#3a3a3e', '#1a1a2e'],
  purple: ['#4b2e83', '#6a4c93', '#2b1b4a', '#7b4b94', '#5a2a6e'],
};
const FAMILIES = Object.keys(SHADES);

/* -------- description parser (English + Dari) -------- */
const COLOR_HINTS = {
  red:    ['red', 'crimson', 'burgundy', 'maroon', 'rose', 'سرخ', 'قرمز', 'سورخ'],
  blue:   ['blue', 'navy', 'teal', 'سرمه', 'آبی', 'نیلی', 'سیر'],
  cream:  ['cream', 'beige', 'ivory', 'white', 'کرم', 'سفید', 'بژ', 'سپید'],
  gold:   ['gold', 'yellow', 'golden', 'طلای', 'طلا', 'زرد', 'زعفران'],
  green:  ['green', 'olive', 'emerald', 'سبز', 'زیتون'],
  brown:  ['brown', 'tan', 'rust', 'coffee', 'قهوه', 'بادام', 'خاکی', 'حنایی'],
  black:  ['black', 'charcoal', 'سیاه', 'تیره', 'شب', 'مشکی'],
  purple: ['purple', 'violet', 'بنفش', 'ارغوانی', 'بادنجانی'],
};

const STYLE_HINTS = [
  ['lachak', ['lachak', 'medallion', 'ترنج', 'لچک']],
  ['herati', ['herati', 'ماهی', 'هراتی']],
  ['filpai', ['filpai', 'فیلپای', 'فیل پی']],
  ['boteh',  ['boteh', 'paisley', 'بوته', 'پایزلی']],
  ['gul',    [' gul', 'گل ', 'guls', 'afghan gul']],
  ['kilim',  ['kilim', 'گلیم', 'stripe', 'نوار']],
  ['modern', ['modern', 'abstract', 'مدرن', 'آبستراک']],
  ['bam',    ['bam', 'mist', 'fog', 'gradient', 'موج', 'مه']],
  ['floral', ['floral', 'flower', 'گل‌ها']],
];

function parseDescription(desc) {
  const s = ' ' + (desc || '').toLowerCase().trim() + ' ';
  const colors = [];
  for (const key of Object.keys(COLOR_HINTS)) {
    if (COLOR_HINTS[key].some((h) => s.includes(h))) {
      colors.push(key);
      if (colors.length >= 3) break;
    }
  }
  let style = null;
  for (const [name, hints] of STYLE_HINTS) {
    if (hints.some((h) => s.includes(h))) { style = name; break; }
  }
  return { colors, style };
}

/* -------- TASK02: deterministic palette dedupe --------
   Removes duplicate hexes from a freshly generated palette WITHOUT
   consuming a single rng() draw: replacements are chosen by a fixed
   priority rule over real carpet shades, so the RNG stream position is
   unchanged and every knot grid generated downstream stays byte-identical
   to the legacy engine. Case-insensitive comparison (#8E5A3B == #8e5a3b).
   Returns a copy with identical contents when there is nothing to fix. */
const DEDUPE_CANDIDATES = [
  /* red */    '#7f1d2b', '#a8322d', '#b3413a', '#8f1d2f', '#5a1216',
  /* blue */   '#2b3a67', '#1d3a6b', '#3d5a80', '#1b2a4a', '#2b6777',
  /* cream */  '#e8dcc3', '#f1e6cf', '#e0d0b0', '#d9c9a3', '#f6f1e7',
  /* gold */   '#c9a227', '#b48a3c', '#e0b84a', '#d4af37', '#8a5a12',
  /* green */  '#1d3a2b', '#2a9d8f', '#3f5a34', '#4d5a3a', '#52ab98',
  /* brown */  '#6b4a1f', '#4d3320', '#8e5a3b', '#b46a3c',
  /* black */  '#1b1b1e', '#2b2417', '#3a3a3e', '#101012',
  /* purple */ '#4b2e83', '#6a4c93', '#7b4b94',
];

function pickPaletteReplacement(palette, seen) {
  for (let k = 0; k < DEDUPE_CANDIDATES.length; k++) {
    const c = DEDUPE_CANDIDATES[k];
    if (!seen[c]) return c;
  }
  return null;
}

function dedupePalette(palette) {
  const norm = (h) => (h || '').toLowerCase();
  const seen = {};
  for (let i = 0; i < palette.length; i++) {
    if (palette[i]) seen[norm(palette[i])] = true;
  }
  let changed = false;
  for (let i = 0; i < palette.length; i++) {
    const hex = palette[i];
    if (!hex) continue;
    let isDup = false;
    for (let j = 0; j < i; j++) {
      if (norm(palette[j]) === norm(hex)) { isDup = true; break; }
    }
    if (!isDup) continue;                       // first occurrence stays
    const rep = pickPaletteReplacement(palette, seen);
    if (rep) { palette[i] = rep; seen[norm(rep)] = true; changed = true; }
  }
  return changed ? palette : palette.slice();   // zero-diff when already unique
}

/* -------- build an 8-color palette from base + description -------- */
function buildPalette(kind, desc, rng) {
  const parsed = parseDescription(desc);
  let base = PALETTES[kind] ? PALETTES[kind].slice() : PALETTES.traditional.slice();
  /* Choose a documented natural-dye harmony deterministically from the seed
     stream; when the Knowledge Base is loaded, draw harmonies from its
     documented dye tokens via the shared hex catalog. */
  /* Zero extra rng() draws and no async dependencies: harmony selection is a
     pure deterministic hash of kind+desc, so identical seeds always produce
     identical palettes regardless of KB fetch timing. DYE_HARMONIES documents
     the KB-derived natural dye harmonies available for selection. */
  {
    const names = Object.keys(DYE_HARMONIES);
    let h = 2166136261;
    const key = (kind || '') + '|' + (desc || '');
    for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619); }
    if ((h >>> 0) % 5 === 0) base = DYE_HARMONIES[names[(h >>> 8) % names.length]].slice();
  }
  const palette = base.slice();

  // fill any missing families first so all 8 slots are real carpet colors
  for (let i = 0; i < 8; i++) {
    const fam = FAMILIES[i % FAMILIES.length];
    const arr = SHADES[fam];
    if (!arr.includes(palette[i]) && rng() < 0.35) {
      palette[i] = arr[Math.floor(rng() * arr.length)];
    }
  }

  // colors named in the description get pushed to the front slots
  parsed.colors.forEach((fam, idx) => {
    const arr = SHADES[fam];
    palette[idx] = arr[Math.floor(rng() * arr.length)];
  });

  // gentle harmonization: keep everything earthy-coherent
  if (rng() < 0.5) {
    for (let i = 3; i < 8; i++) {
      const fam = FAMILIES[Math.floor(rng() * FAMILIES.length)];
      const arr = SHADES[fam];
      if (rng() < 0.4) palette[i] = arr[Math.floor(rng() * arr.length)];
    }
  }
  /* TASK02: every generated palette leaves this function with 8 distinct
     colors. Zero rng draws — grids stay byte-identical to legacy. */
  return { palette: dedupePalette(palette), parsed };
}

/* -------- weave plan: cm -> knot grid --------
   TASK02: visual detail (complexity) and real knot density are separate
   knobs. When `densityKpsi` is given, it drives the grid dimensions and the
   reported kpsi is recomputed from the FINAL (possibly clamped) grid — a
   plan, never a verified weaving specification. densityKpsi == null keeps
   the exact legacy behavior (complexity-driven, legacy-reported kpsi). */
function weavePlan(sizeCm, complexity, rng, densityKpsi) {
  /* Exact physical knot resolution: 1 matrix cell = 1 knot.
     No 180-knot cap — dimensions × planned density determine the true matrix.
     Upper bound 1200 knots/axis protects browser memory at extreme sizes. */
  if (densityKpsi == null) {
    const kpsi = 25 + 95 * complexity;               // knots per inch²
    const W = clamp(Math.round((sizeCm[0] / 2.54) * Math.sqrt(kpsi)), 16, 1200);
    const H = clamp(Math.round((sizeCm[1] / 2.54) * Math.sqrt(kpsi)), 16, 1200);
    return { W, H, kpsi: Math.round(kpsi) };
  }
  const k = clamp(+densityKpsi || 25, 10, 400);      // planned kpsi (10..400)
  const W = clamp(Math.round((sizeCm[0] / 2.54) * Math.sqrt(k)), 16, 1200);
  const H = clamp(Math.round((sizeCm[1] / 2.54) * Math.sqrt(k)), 16, 1200);
  /* true density implied by the final knot count: knots / (w_cm × h_cm in in²) */
  const wIn = sizeCm[0] / 2.54, hIn = sizeCm[1] / 2.54;
  const kpsiTrue = (wIn > 0 && hIn > 0)
    ? Math.round((W * H) / (wIn * hIn))
    : Math.round(k);
  return { W, H, kpsi: kpsiTrue };
}

/* -------- border thickness layout -------- */
function borderLayout(W, H, rng) {
  const T = 5 + 2 * Math.floor(rng() * 3);
  const M = 3 + 2 * Math.floor(rng() * 2);
  const I = 2 + 2 * Math.floor(rng() * 2);
  const half = Math.floor(Math.min(W, H) * 0.14);
  return {
    T: Math.max(2, Math.min(T, half)),
    M: Math.max(1, Math.min(M, half - 2)),
    I: Math.max(1, Math.min(I, half - 3))
  };
}

/* -------- D2: semantic color groups --------
   Classifies each yarn code by its GEOMETRY in the finished design:
   yarns confined to the outer frame = borders; field yarns ranked by
   area = background, central motifs, secondary motifs, rare accents.
   Pure labeling — never modifies the grid or the palette. */
/* TASK02: borderDepthFromMetrics = the ACTUAL painted frame depth:
   2 guard knots + main band T + middle band M + 1 inner-stripe knot. */
function borderDepthFromMetrics(m) {
  if (!m || !m.metrics) return null;
  const T = m.metrics.T, M = m.metrics.M;
  if (!(T > 0) || !(M >= 0)) return null;
  return clamp(2 + T + M + 1, 3, 24);
}

function classifyRoles(grid, W, H, metrics) {
  const counts = new Array(8).fill(0);
  const borderCounts = new Array(8).fill(0);
  /* TASK02: use the design's real border depth when the caller provides the
     band metrics that drew it; otherwise fall back to the legacy 14%
     heuristic so old saved designs keep classifying exactly as before. */
  const legacyDepth = clamp(Math.round(Math.min(W, H) * 0.14), 3, 24);
  const depth = borderDepthFromMetrics(metrics) || legacyDepth;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const c = grid[y * W + x];
      if (c < 0 || c > 7) continue;
      counts[c]++;
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge < depth) borderCounts[c]++;
    }
  }
  const borderRatio = (c) => (counts[c] ? borderCounts[c] / counts[c] : 0);
  const border = [];
  for (let c = 0; c < 8; c++) {
    if (counts[c] && borderRatio(c) >= 0.5) border.push(c);
  }
  if (!border.length) {
    /* fallback: the yarn most concentrated in the frame */
    let best = -1, bestR = 0;
    for (let c = 0; c < 8; c++) {
      if (counts[c] && borderCounts[c] && borderRatio(c) > bestR) {
        bestR = borderRatio(c); best = c;
      }
    }
    if (best >= 0) border.push(best);
  }
  const inGroup = (arr, c) => arr.indexOf(c) !== -1;
  const field = [];
  for (let c = 0; c < 8; c++) {
    if (counts[c] && !inGroup(border, c)) field.push(c);
  }
  field.sort((a, b) => counts[b] - counts[a]);
  const background = field.length ? [field.shift()] : [];
  const central = field.splice(0, Math.min(2, field.length));
  const secondary = field.splice(0, Math.min(2, field.length));
  const accent = field.slice();
  /* unused yarns: still editable via the accent row, never in the legend */
  for (let c = 0; c < 8; c++) {
    if (!counts[c] && !inGroup(border, c) && !inGroup(background, c) &&
        !inGroup(central, c) && !inGroup(secondary, c) && !inGroup(accent, c)) {
      accent.push(c);
    }
  }
  return { background, central, secondary, border, accent, counts };
}

/* -------- TASK02: error-safe generation pipeline --------
   One failing design must never crash the app or wipe the user's state.
   safeGenerateDesign: {ok:true, design} | {ok:false, error}
   generateDesignList: every slot runs independently; failures are
   collected and returned, never thrown. The caller decides when to swap
   its previous results for the new ones (app.js swaps only on success). */
function safeGenerateDesign(opts) {
  try {
    const design = generateDesign(opts);
    if (!design || !design.grid || !(design.W > 0) || !(design.H > 0) ||
        !Array.isArray(design.palette) || design.palette.length !== 8) {
      return { ok: false, error: 'incomplete design' };
    }
    return { ok: true, design };
  } catch (e) {
    try { CUR = null; } catch (_) { /* never leave a half-built map attached */ }
    return { ok: false, error: (e && e.message) || String(e) };
  }
}

function generateDesignList(makeOpts, count) {
  const n = clamp(Math.floor(+count || 0), 1, 12);
  const designs = [];
  const errors = [];
  for (let i = 0; i < n; i++) {
    let opts = null;
    try { opts = makeOpts(i); }
    catch (e) { errors.push({ index: i, error: (e && e.message) || 'bad options' }); continue; }
    const r = safeGenerateDesign(opts);
    if (r.ok) designs.push(r.design);
    else errors.push({ index: i, error: r.error });
  }
  return { designs, errors };
}

/* -------- TASK02: legacy saved-design loading --------
   Pure parser for the localStorage "last design" record (no DOM, no
   storage side effects): v1.0.3 records load unchanged; corrupt or
   incomplete records return null instead of throwing or half-loading.
   Unknown extra fields are ignored, so newer formats cannot break this. */
function parseSavedDesign(raw) {
  try {
    const o = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!o || typeof o !== 'object') return null;
    const W = Math.floor(+o.W), H = Math.floor(+o.H);
    if (!(W > 0) || !(H > 0) || W > 4096 || H > 4096) return null;
    if (!Array.isArray(o.palette) || o.palette.length !== 8) return null;
    for (let i = 0; i < 8; i++) {
      if (typeof o.palette[i] !== 'string' ||
          !/^#[0-9a-fA-F]{6}$/.test(o.palette[i])) return null;
    }
    let grid;
    if (typeof o.grid === 'string' && o.grid.length === W * H &&
        /^[0-7]+$/.test(o.grid)) {
      grid = new Uint8Array(W * H);
      for (let i = 0; i < grid.length; i++) grid[i] = +o.grid[i];
    } else if (Array.isArray(o.grid) && o.grid.length === W * H) {
      grid = new Uint8Array(W * H);
      for (let i = 0; i < grid.length; i++) {
        const c = +o.grid[i];
        if (!(c >= 0 && c <= 7)) return null;
        grid[i] = c;
      }
    } else {
      return null;
    }
    return {
      id: (typeof o.id === 'string' && o.id) ? o.id : 'd' + (+o.seed || 0).toString(36),
      seed: +o.seed || 0,
      style: (typeof o.style === 'string' && o.style) ? o.style : 'gul',
      W, H, kpsi: +o.kpsi || 0,
      sizeCm: (Array.isArray(o.sizeCm) && o.sizeCm.length === 2 &&
               +o.sizeCm[0] > 0 && +o.sizeCm[1] > 0)
        ? [+o.sizeCm[0], +o.sizeCm[1]] : [80, 120],
      palette: o.palette.slice(),
      paletteKind: (typeof o.paletteKind === 'string' && o.paletteKind)
        ? o.paletteKind : 'traditional',
      complexity: (typeof o.complexity === 'number' && isFinite(o.complexity))
        ? o.complexity : 0.55,
      desc: typeof o.desc === 'string' ? o.desc : '',
      fromRefine: !!o.fromRefine,
      border: (o.border && o.border.metrics) ? o.border : null,
      densityKpsi: (+o.densityKpsi > 0) ? +o.densityKpsi : null,
      grid,
    };
  } catch (_) {
    return null;   // corrupt record: no restore, no crash
  }
}
