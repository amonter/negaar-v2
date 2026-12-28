/* NEGAAR Carpet AI — knot grid, authentic border anatomy, photorealistic woven
   pile preview, and crisp technical weaving maps / exports.

   GRID INTEGRITY: state.grid is immutable during rendering. Every cell in a
   weaving map corresponds to exactly one logical knot. Preview effects
   (abrash, grain, fringes, shadows) are purely visual and never alter the
   knot matrix, palette indices, CSV export, or dimensions.
*/
'use strict';

/* ---------------- knot grid ---------------- */
function createMap(W, H) {
  const cells = new Uint8Array(W * H);
  return {
    W, H, cells,
    get(x, y) { return cells[y * W + x]; },
    set(x, y, c) {
      x = Math.floor(x); y = Math.floor(y);
      if (x >= 0 && x < W && y >= 0 && y < H) cells[y * W + x] = c & 7;
    }
  };
}

function cloneMap(m) {
  const n = createMap(m.W, m.H);
  n.cells.set(m.cells);
  n.palette = m.palette.slice();
  return n;
}

let CUR = null;
function fillField(m, c) {
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) m.set(x, y, c);
}
const ctx = { set: (x, y, c) => { if (CUR) CUR.set(x, y, c); } };
const f = (px) => Math.max(2, Math.round((CUR.kpsi / 60) * px * (CUR.detail || 1)));

/* ================= AUTHENTIC BORDER ARCHITECTURE =================
   Outside -> inside:
   [0..1]            Zanjira outer guard (reciprocal running-dog / S-scroll / checker / meander)
   [2..2+T-1]        Hashiya main border (continuous style-aware woven motifs)
   [2+T..2+T+M-1]    Inner guard (complementary reciprocal to outer Zanjira)
   [2+T+M]           Inner stripe (I = 1 knot)
   Motifs are indexed by continuous perimeter distance so they turn corners
   seamlessly; corner rosettes anchor the four turns.
   Returns { T, M, I, ... } compatible with borderDepthFromMetrics.
*/
/* Continuous clockwise distance around the rectangular ring in LOCAL coords
   (0..lw-1, 0..lh-1); identical motif rhythm on all four sides and corners. */
function perimeterCoord(lx, ly, lw, lh) {
  const dTop = ly, dBot = lh - 1 - ly, dLeft = lx, dRight = lw - 1 - lx;
  const m = Math.min(dTop, dBot, dLeft, dRight);
  if (m === dTop) return lx;
  if (m === dRight) return lw + ly;
  if (m === dBot) return lw + lh + (lw - 1 - lx);
  return 2 * lw + lh + (lh - 1 - ly);
}

function paintGuard(m, edgeStart, count, W, H, variant, c1, c2) {
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge < edgeStart || edge >= edgeStart + count) continue;
      const p = perimeterCoord(x, y, W, H);
      const bandPos = edge - edgeStart;
      let c;
      if (variant === 'checker') c = ((p + bandPos) % 4 < 2) ? c1 : c2;
      else if (variant === 'meander') c = ((p % 8) < (bandPos + 2)) ? c1 : c2;
      else if (variant === 'sscroll') c = ((p + Math.round(Math.sin(p * 0.6) * 1.5)) % 8 < 5) ? c1 : c2;
      else c = (p % 6 < 3) ? (bandPos === 0 ? c1 : c2) : (bandPos === 0 ? c2 : c1); // reciprocal running-dog
      m.set(x, y, c);
    }
  }
}

function drawBorders(m, rng, opts = {}) {
  const { W, H } = m;
  const ratio = Math.max(0.07, Math.min(0.22, opts.borderWidthRatio || 0.14));
  const half = Math.floor(Math.min(W, H) * ratio);
  const T = Math.max(5, Math.min(2 + Math.floor(half * 0.66), half - 3));
  const M = Math.max(3, Math.min(2 + Math.floor(half * 0.24), half - T));
  const I = 1;
  const style = opts.style || opts.borderStyle || 'traditional';
  const floral = ['herati', 'lachak', 'boteh', 'floral', 'chobi', 'mazar_silk'].includes(style);
  const zVariant = opts.zanjiraVariant || pick(rng, ['running_dog', 'sscroll', 'checker', 'meander']);
  const corner = opts.cornerSolution || (floral ? 'floral_turn' : 'geometric_turn');

  // 1. Zanjira outer guard (2 knots) + 6 / 7 edge fibres
  paintGuard(m, 0, 2, W, H, zVariant, 6, 7);

  // 2. Hashiya main border (T knots)
  const motifPeriod = floral ? 10 : 9;
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const lx = x - 2, ly = y - 2, lw = W - 4, lh = H - 4;
      const edge = Math.min(lx, ly, lw - 1 - lx, lh - 1 - ly);
      if (edge >= T) continue;
      const p = perimeterCoord(lx, ly, lw, lh);
      const mid = T / 2;
      const phase = p % motifPeriod;
      m.set(x, y, 0); // ground
      if (edge === 0 || edge === T - 1) {
        m.set(x, y, 4); // hairline guardrails
      } else if (floral) {
        // scrolling vine + alternating rosettes + serrated leaves
        const vineY = Math.round(mid + Math.sin((p / motifPeriod) * Math.PI * 2) * (T * 0.18));
        if (edge === vineY) m.set(x, y, 4);
        if (phase === 0 && Math.abs(edge - mid) <= 1) {
          rosette(ctx, x, y, Math.max(1, T * 0.22), 2, 3, 5);
        } else if (phase === Math.floor(motifPeriod / 2) && Math.abs(edge - mid) <= 1) {
          mahiLeaf(ctx, x, y, Math.max(2, T * 0.20), 1, edge < mid ? -1 : 1, 3, 2);
        }
      } else {
        // Kochak / ram's-horn / hooked octagons / geometric vines
        if (phase === 0 && Math.abs(edge - mid) <= T * 0.3) {
          octagon(ctx, x, y, Math.max(2, T * 0.28), 5, false);
          ctx.set(x, y, 2);
        } else if (phase === 4 && Math.abs(edge - mid) <= 1) {
          ctx.set(x, y, 3);
          hornMotif(ctx, x, y, Math.max(2, T * 0.20), 1, edge < mid ? -1 : 1, 2);
        } else if (edge === Math.round(mid) && phase % 2 === 0) {
          m.set(x, y, 4); // geometric running vine
        }
      }
    }
  }

  // 3. Inner guard (M knots): complementary reciprocal to outer Zanjira
  paintGuard(m, 2 + T, M, W, H,
    zVariant === 'checker' ? 'running_dog' : (zVariant === 'running_dog' ? 'checker' : 'meander'),
    5, 2);

  // 4. Inner stripe (I = 1 knot) + inner hairline
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const edge = Math.min(x - 2, y - 2, (W - 3) - x, (H - 3) - y);
      if (edge === T + M) m.set(x, y, 6);
      else if (edge === T + M + I) m.set(x, y, 4);
    }
  }

  // 5. Seamless corner solutions (both floral & geometric turns)
  const S = Math.min(T, 9);
  for (const [cx, cy] of [[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3]]) {
    if (corner === 'floral_turn') rosette(ctx, cx + (cx < W / 2 ? S / 2 : -S / 2), cy + (cy < H / 2 ? S / 2 : -S / 2), S * 0.45, 3, 2, 5);
    else steppedCross(ctx, cx + (cx < W / 2 ? S / 2 : -S / 2), cy + (cy < H / 2 ? S / 2 : -S / 2), Math.max(2, S * 0.45), Math.max(1, S * 0.18), 3);
  }
  return { T, M, I, zanjira: zVariant, corner, style };
}

/* ---------------- design synthesis ---------------- */
function generateDesign(opts) {
  const rng = makeRng(opts.seed);
  const plan = weavePlan(opts.sizeCm, opts.complexity, rng,
                         opts.densityKpsi != null ? opts.densityKpsi : null);
  const m = createMap(plan.W, plan.H);
  CUR = m;
  m.kpsi = plan.kpsi;
  m.detail = 0.6 + 0.8 * opts.complexity;

  const { palette, parsed } = buildPalette(opts.paletteKind, opts.desc, rng);
  m.palette = palette;
  let style = parsed.style || opts.style || null;
  if (!style) {
    const trad = ['gul', 'filpai', 'lachak', 'herati', 'baluchi'];
    const mod = ['modern', 'kilim', 'bam', 'floral'];
    style = rng() < 0.72 ? trad[Math.floor(rng() * trad.length)]
                         : mod[Math.floor(rng() * mod.length)];
  }
  m.style = style;

  const gen = GENERATORS[style] || genGul;
  gen(m, rng);
  const bands = drawBorders(m, rng, { ...(opts.border || {}), style });
  const state = {
    id: 'd' + opts.seed.toString(36),
    seed: opts.seed,
    style, W: m.W, H: m.H, kpsi: plan.kpsi,
    sizeCm: opts.sizeCm.slice(),
    palette: m.palette.slice(),
    paletteKind: opts.paletteKind,
    complexity: opts.complexity,
    desc: opts.desc || '',
    densityKpsi: opts.densityKpsi != null ? opts.densityKpsi : null,
    grid: Array.from(m.cells),
    border: {
      metrics: bands,
      borderStyle: (opts.border && opts.border.borderStyle) || bands.zanjira,
      borderWidthRatio: (opts.border && opts.border.borderWidthRatio) || 0.14,
      cornerSolution: bands.corner,
    },
  };
  CUR = null;
  return state;
}

function refineDesign(state, note, seedShift) {
  const seed = (state.seed + 7919 * (seedShift || 1)) >>> 0;
  const opts = {
    seed,
    sizeCm: state.sizeCm,
    complexity: clamp(state.complexity + (Math.random() - 0.5) * 0.25, 0.15, 0.95),
    paletteKind: 'traditional',
    desc: (state.desc + ' ' + (note || '')).trim(),
    style: state.style,
    densityKpsi: state.densityKpsi != null ? state.densityKpsi : null,
    border: state.border,
  };
  const next = generateDesign(opts);
  next.palette = state.palette.map((c, i) => c || next.palette[i]);
  return next;
}

/* ================= DETERMINISTIC SHADING & ABRASH ================= */
function fiberNoise(x, y, seed) {
  let h = (Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(seed || 1, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function hexTriplet(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgbStr(r, g, b, a) {
  return a == null ? `rgb(${r | 0},${g | 0},${b | 0})` : `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}
/* Shift luminance, saturation and a tiny hue drift (vegetable dye abrash). */
function dyeShift([r, g, b], lum, sat, hueDrift) {
  const avg = (r + g + b) / 3;
  r = avg + (r - avg) * sat + lum * 1.1 + hueDrift;
  g = avg + (g - avg) * sat + lum + hueDrift * 0.25;
  b = avg + (b - avg) * sat + lum * 0.85 - hueDrift;
  return [clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255)];
}

const ABRASH_CACHE = new Map();
/* Natural hand-dyed abrash: irregular dye-lot bands along the warp, with a
   slightly different tonal drift per yarn colour (madder, indigo and ivory
   never shift identically). Subtle, deterministic and purely visual. */
function abrashTable(H, seed) {
  const key = seed + ':' + H;
  let t = ABRASH_CACHE.get(key);
  if (t) return t;
  const shifts = new Float32Array(H * 8);
  const hues = new Float32Array(H * 8);
  const sats = new Float32Array(H * 8);
  const baseBand = Math.max(3, H / 46);
  let y = 0, band = 0;
  while (y < H) {
    const bh = Math.max(3, Math.round(baseBand * (0.62 + fiberNoise(band, 13, seed) * 0.85)));
    const lot = (fiberNoise(band, 17, seed) - 0.5) * 13 + (fiberNoise(band, 41, seed + 97) - 0.5) * 4.5;
    for (let c = 0; c < 8; c++) {
      const tone = 0.70 + fiberNoise(band, 101 + c, seed) * 0.60;
      const shift = lot * tone + (fiberNoise(band, 151 + c, seed) - 0.5) * 3.2;
      const hue = (fiberNoise(band, 201 + c, seed) - 0.5) * 2.8;
      const sat = 0.97 + (fiberNoise(band, 251 + c, seed) - 0.5) * 0.08;
      for (let r = 0; r < bh && y + r < H; r++) {
        const k = (y + r) * 8 + c;
        shifts[k] = shift; hues[k] = hue; sats[k] = sat;
      }
    }
    y += bh;
    band++;
  }
  t = { shifts, hues, sats };
  if (ABRASH_CACHE.size > 24) ABRASH_CACHE.clear();
  ABRASH_CACHE.set(key, t);
  return t;
}

/* ================= PHOTOREALISTIC WOVEN PILE PREVIEW =================
   Rendered at ~640px with devicePixelRatio support; purely visual.
   opts.textile: true -> full pile, abrash, kilim end-webs, fringes, shadow
   opts.textile: false -> flat preview (no fringes / end-webs)
*/
function renderCard(canvas, state, opts = {}) {
  const textile = opts.textile !== false;
  const W = state.W, H = state.H;
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const baseW = Math.round(opts.width || 640);
  const renderW = Math.round(baseW * dpr);
  const cell = renderW / W;
  const selv = textile ? Math.max(4, Math.round(cell * 1.8)) : 0;
  const endWeb = textile ? Math.max(12, Math.round(cell * 5.0)) : 0;
  const fr = textile ? Math.max(14, Math.round(cell * 4.5)) : 0;
  const pad = textile ? Math.max(8, Math.round(cell * 2.4)) : 0;
  const cw = renderW + selv * 2 + pad * 2;
  const ch = Math.round(H * cell) + (endWeb + fr) * 2 + pad * 2;
  canvas.width = cw;
  canvas.height = ch;
  const g = canvas.getContext('2d');
  const seed = state.seed || 1;
  const pal = state.palette.map(hexTriplet);
  const abrash = abrashTable(H, seed);
  const ox = pad + selv, oy = pad + endWeb + fr;

  // soft ambient surface
  g.fillStyle = '#ece2cf';
  g.fillRect(0, 0, cw, ch);

  // soft drop shadow beneath the whole carpet
  if (textile) {
    g.save();
    g.shadowColor = 'rgba(35,22,12,0.38)';
    g.shadowBlur = Math.max(10, Math.round(pad * 1.6));
    g.shadowOffsetY = Math.max(3, Math.round(pad * 0.5));
    g.fillStyle = '#d9cbb2';
    g.fillRect(pad, oy - endWeb, cw - pad * 2, H * cell + endWeb * 2);
    g.restore();
  }

  // ---- kilim end-webs (flat-woven bands above & below) ----
  if (textile && endWeb > 0) {
    const endC = pal[6], accent = pal[2], gold = pal[3];
    for (const top of [true, false]) {
      const y0 = top ? oy - endWeb : oy + H * cell;
      g.fillStyle = rgbStr(...endC);
      g.fillRect(pad, y0, cw - pad * 2, endWeb);
      // woven stripes + slit-tapestry diamonds
      const stripes = Math.max(3, Math.round(endWeb / Math.max(3, cell * 1.1)));
      for (let s = 0; s < stripes; s++) {
        const sy = y0 + (s / stripes) * endWeb;
        g.fillStyle = s % 2 ? rgbStr(...gold) : rgbStr(...accent);
        g.fillRect(pad, sy, cw - pad * 2, Math.max(1, endWeb / stripes * 0.35));
      }
      const dm = Math.max(3, endWeb * 0.32);
      for (let x = pad + dm; x < cw - pad - dm; x += dm * 2.4) {
        g.fillStyle = rgbStr(...accent);
        g.beginPath();
        g.moveTo(x, y0 + endWeb * 0.12); g.lineTo(x + dm, y0 + endWeb * 0.5);
        g.lineTo(x, y0 + endWeb * 0.88); g.lineTo(x - dm, y0 + endWeb * 0.5);
        g.closePath(); g.fill();
      }
    }
  }

  // ---- twisted cotton warp fringes ----
  if (textile && fr > 0) {
    const bundleStep = Math.max(2, Math.round(cell * 1.15));
    for (let x = pad + selv; x < cw - pad - selv; x += bundleStep) {
      const n = fiberNoise(x, 71, seed);
      const tilt = (n - 0.5) * Math.max(2, cell * 1.2);
      const len = fr * (0.78 + fiberNoise(x, 93, seed) * 0.20);
      g.strokeStyle = n > 0.5 ? '#f3ead8' : '#e2d5bb';
      g.lineWidth = Math.max(1, cell * 0.42);
      // twisted pair of strands
      g.beginPath();
      g.moveTo(x, oy - endWeb); g.quadraticCurveTo(x + tilt, oy - endWeb - len * 0.5, x + tilt * 1.4, oy - endWeb - len);
      g.moveTo(x, oy + H * cell + endWeb);
      g.quadraticCurveTo(x - tilt, oy + H * cell + endWeb + len * 0.5, x - tilt * 1.4, oy + H * cell + endWeb + len);
      g.stroke();
    }
  }

  // ---- selvedges (shirazeh) ----
  if (textile && selv > 0) {
    g.fillStyle = rgbStr(...pal[6]);
    g.fillRect(pad, oy, selv, H * cell);
    g.fillRect(cw - pad - selv, oy, selv, H * cell);
    g.strokeStyle = 'rgba(255,248,232,0.16)';
    g.lineWidth = Math.max(1, cell * 0.25);
    const cord = Math.max(2, cell * 1.4);
    for (let y = oy; y < oy + H * cell; y += cord) {
      g.beginPath();
      g.moveTo(pad, y); g.lineTo(pad + selv, y + cord * 0.35);
      g.moveTo(cw - pad - selv, y); g.lineTo(cw - pad, y + cord * 0.35);
      g.stroke();
    }
  }

  // ---- individual hand-knotted pile cells ----
  const grid = state.grid;
  const detailed = cell >= 1.6;
  const rowPal = new Array(8);
  const safePal = (i) => pal[i] || pal[pal.length - 1] || [128, 128, 128];
  for (let y = 0; y < H; y++) {
    const yy = oy + y * cell;
    for (let c = 0; c < 8; c++) {
      const k = y * 8 + c;
      rowPal[c] = dyeShift(safePal(c), abrash.shifts[k], abrash.sats[k], abrash.hues[k]);
    }
    for (let x = 0; x < W; x++) {
      const grain = (fiberNoise(x, y, seed) - 0.5) * 9;
      const base = rowPal[grid[y * W + x]] || rowPal[0];
      const xx = ox + x * cell;
      g.fillStyle = rgbStr(base[0] + grain, base[1] + grain, base[2] + grain);
      g.fillRect(xx, yy, cell + 0.4, cell + 0.4);
      if (detailed && textile) {
        // top highlight, lower shadow, warp/weft bevel, pile direction, thread grain
        g.fillStyle = 'rgba(255,248,230,0.13)';
        g.fillRect(xx, yy, cell, Math.max(0.7, cell * 0.22));
        g.fillStyle = 'rgba(18,10,6,0.17)';
        g.fillRect(xx, yy + cell * 0.76, cell, Math.max(0.7, cell * 0.24));
        const dir = fiberNoise(x, y, seed + 7) > 0.5;
        g.fillStyle = dir ? 'rgba(255,250,238,0.06)' : 'rgba(20,12,8,0.06)';
        g.fillRect(xx + (dir ? 0 : cell * 0.72), yy, Math.max(0.7, cell * 0.28), cell);
        // microscopic thread grain (1px fibre glint)
        if (cell >= 3 && fiberNoise(x, y, seed + 19) > 0.62) {
          g.fillStyle = 'rgba(255,252,240,0.14)';
          g.fillRect(xx + cell * 0.35, yy + cell * 0.38, 1, Math.max(1, cell * 0.28));
        }
        // subtle knot seam softening
        g.strokeStyle = 'rgba(24,14,8,0.06)';
        g.lineWidth = 0.5;
        g.strokeRect(xx + 0.25, yy + 0.25, cell - 0.5, cell - 0.5);
      }
    }
  }

  // ---- soft directional lighting (low alpha preserves dye accuracy) ----
  if (textile) {
    const light = g.createLinearGradient(ox, oy, ox + W * cell, oy + H * cell);
    light.addColorStop(0, 'rgba(255,246,224,0.09)');
    light.addColorStop(0.48, 'rgba(255,255,255,0.015)');
    light.addColorStop(1, 'rgba(28,16,10,0.10)');
    g.fillStyle = light;
    g.fillRect(ox, oy, W * cell, H * cell);
  }
}

/* ================= CRISP TECHNICAL WEAVING MAP =================
   Exact 1 cell = 1 logical knot. opts.dpr scales the backing store uniformly
   for HiDPI crispness without altering logical knot alignment.
   opts.legend draws a yarn legend footer for PNG exports.
*/
function renderWeavingMap(canvas, state, cell, opts = {}) {
  const W = state.W, H = state.H;
  const dpr = opts.dpr || 1;
  const marginL = 28, marginT = 28, marginR = 10, marginB = 10;
  const legendH = opts.legend ? 30 + Math.ceil(state.palette.length / 4) * 20 : 0;
  const cssW = marginL + W * cell + marginR;
  const cssH = marginT + H * cell + marginB + legendH;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, cssW, cssH);

  const pal = state.palette;
  if (pal.length === 8) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        g.fillStyle = pal[state.grid[y * W + x]];
        g.fillRect(marginL + x * cell, marginT + y * cell, cell, cell);
      }
    }
  }
  if (cell >= 3) {
    g.strokeStyle = 'rgba(0,0,0,0.16)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= W; x++) {
      g.moveTo(marginL + x * cell + 0.5, marginT);
      g.lineTo(marginL + x * cell + 0.5, marginT + H * cell);
    }
    for (let y = 0; y <= H; y++) {
      g.moveTo(marginL, marginT + y * cell + 0.5);
      g.lineTo(marginL + W * cell, marginT + y * cell + 0.5);
    }
    g.stroke();
  }
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 1;
  g.beginPath();
  for (let x = 10; x < W; x += 10) {
    g.moveTo(marginL + x * cell + 0.5, marginT);
    g.lineTo(marginL + x * cell + 0.5, marginT + H * cell);
  }
  for (let y = 10; y < H; y += 10) {
    g.moveTo(marginL, marginT + y * cell + 0.5);
    g.lineTo(marginL + W * cell, marginT + y * cell + 0.5);
  }
  g.stroke();

  if (cell >= 3) {
    g.fillStyle = '#1b1b1e';
    g.font = '10px Inter, sans-serif';
    g.textAlign = 'center';
    for (let x = 10; x < W; x += 10) g.fillText(String(x), marginL + x * cell, marginT - 5);
    g.textAlign = 'right';
    for (let y = 10; y < H; y += 10) g.fillText(String(y), marginL - 4, marginT + y * cell + 10);
  }
  if (opts.legend) {
    const y0 = marginT + H * cell + 18;
    g.textAlign = 'left';
    g.fillStyle = '#1b1b1e';
    g.font = 'bold 11px Inter, sans-serif';
    g.fillText((typeof document !== 'undefined' && document.documentElement.lang === 'fa')
      ? 'NEGAAR — راهنمای رنگ (کد نخ · هگز)' : 'NEGAAR — Color Legend (yarn code · hex)', marginL, y0);
    g.font = '10px Inter, sans-serif';
    for (let i = 0; i < pal.length; i++) {
      const col = i % 4, row = Math.floor(i / 4);
      const lx = marginL + col * 150, ly = y0 + 14 + row * 20;
      g.fillStyle = pal[i];
      g.fillRect(lx, ly, 14, 14);
      g.strokeStyle = 'rgba(0,0,0,0.3)';
      g.strokeRect(lx + 0.5, ly + 0.5, 14, 14);
      g.fillStyle = '#1b1b1e';
      g.fillText(`${i + 1} · ${pal[i].toUpperCase()}`, lx + 20, ly + 11);
    }
  }
}

/* ---------------- exports (unchanged semantics) ---------------- */
function exportCsv(state, lang) {
  const T = (lang === 'fa') ? { row: 'ردیف', note: 'NEGAAR Carpet AI — نقشهٔ بافت' }
                             : { row: 'row', note: 'NEGAAR Carpet AI — weaving map' };
  let out = '\uFEFF' + T.note + '\n';
  out += `${T.row},` + Array.from({ length: state.W }, (_, i) => i + 1).join(',') + '\n';
  for (let y = 0; y < state.H; y++) {
    out += (y + 1) + ',' + Array.from({ length: state.W }, (_, x) => state.grid[y * state.W + x] + 1).join(',') + '\n';
  }
  out += '\n';
  out += (lang === 'fa' ? 'رنگ,کد' : 'color,code') + '\n';
  state.palette.forEach((hex, i) => { out += `${i + 1},${hex}\n`; });
  return out;
}

function downloadBlob(name, blob, onDone, onError) {
  const fail = (e) => { if (onError) { try { onError(e); } catch (_) {} } };
  try {
    if (!blob) { fail(new Error('empty file data')); return; }
    const mime = (blob.type || 'application/octet-stream').split(';')[0].trim()
                 || 'application/octet-stream';
    const isImage = /^image\//.test(mime);
    const doAnchor = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 10000);
      if (onDone) onDone();
    };
    let shareable = false, file = null;
    try {
      file = new File([blob], name, { type: mime });
      shareable = !!(navigator.share && navigator.canShare &&
        navigator.canShare({ files: [file] }) &&
        matchMedia('(pointer: coarse)').matches);
    } catch (_) { shareable = false; }
    if (shareable && file) {
      navigator.share({ files: [file], title: name }).then(
        () => { if (onDone) onDone(); },
        (e) => {
          if (e && e.name === 'AbortError') return;
          if (!isImage) { try { doAnchor(); return; } catch (e2) { fail(e2); return; } }
          fail(e);
        });
      return;
    }
    doAnchor();
  } catch (e) { fail(e); }
}
