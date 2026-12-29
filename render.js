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

/* Style → border family: Herati vine, Qochaq ram's-horn, flatweave kilim, geometric interlock */
function borderFamily(style) {
  if (['herati', 'lachak', 'boteh', 'floral', 'chobi', 'mazar_silk'].includes(style)) return 'vine';
  if (['khal_mohammadi', 'aqcha', 'filpai', 'gul'].includes(style)) return 'qochaq';
  if (['maimana', 'kilim'].includes(style)) return 'kilim';
  if (['modern', 'bam'].includes(style)) return 'modern';
  return 'geometric';
}

function guardStripeColor(variant, p, bandPos, c1, c2) {
  if (variant === 'checker') return ((p + bandPos) % 4 < 2) ? c1 : c2;
  if (variant === 'meander') return ((p % 8) < (bandPos + 2)) ? c1 : c2;
  if (variant === 'sscroll') return ((p + Math.round(Math.sin(p * 0.6) * 1.5)) % 8 < 5) ? c1 : c2;
  return (p % 6 < 3) ? (bandPos === 0 ? c1 : c2) : (bandPos === 0 ? c2 : c1); // reciprocal running-dog
}

function mainBorderBase(family, p, dp, T) {
  const mid = T / 2;
  if (dp === 0 || dp === T - 1) return 4;                       // guardrails
  const f1 = Math.round((T - 1) * 0.24), f2 = Math.round((T - 1) * 0.76);
  if (dp === f1 || dp === f2) return 2;                         // fine ivory framing lines
  if (family === 'kilim') {
    const ph = p % 12;
    const tri = Math.abs(ph / 6 - 1);
    const z = mid + (tri - 0.5) * T * 0.34;
    if (Math.abs(dp - z) <= 1) return 3;
    if (ph === 0 && Math.abs(dp - mid) <= T * 0.28) return 5;
    if (dp === Math.round(mid) && ph >= 2 && ph <= 4) return 2;
    return 0;
  }
  if (family === 'vine') {
    const wave = mid + Math.sin((p / 9) * Math.PI * 2) * (T * 0.22);
    if (Math.abs(dp - wave) < 1.1) return 4;
    if (p % 9 === 0 && dp === Math.round(wave + T * 0.16)) return 5;
    if (p % 9 === 4 && dp === Math.round(wave - T * 0.16)) return 2;
    return 0;
  }
  if (family === 'qochaq') {
    const ph = p % 11;
    if (ph === 0) return 5;
    if (ph >= 1 && ph <= 3 && Math.abs(dp - mid) <= T * 0.30) return 3;
    if (ph >= 4 && ph <= 7 && Math.abs(dp - mid) <= T * 0.20) return 2;
    if (ph >= 8 && dp === Math.round(mid)) return 4;
    return 0;
  }
  if (family === 'modern') {
    const wave = mid + Math.sin((p / 7) * Math.PI * 2) * (T * 0.20);
    if (Math.abs(dp - wave) < 1) return 3;
    return dp % 2 ? 0 : 6;
  }
  const ph = p % 8;
  if (dp === Math.round(mid) && ph >= 1 && ph <= 4) return 2;
  if ((dp === Math.round(T * 0.32) || dp === Math.round(T * 0.68)) && (ph === 5 || ph === 6 || ph === 7)) return 3;
  if (ph === 0) return 5;
  if (ph === 4 && Math.abs(dp - mid) <= 2) return 7;
  return 0;
}

function paintMainBorderMotifs(family, style, W, H, O, T, Cb) {
  const period = family === 'vine' || family === 'kilim' ? 12 : family === 'qochaq' ? 11 : 10;
  const dMid = Math.floor(T / 2);
  const cTop = O + dMid, cBot = H - 1 - O - dMid;
  const cLeft = O + dMid, cRight = W - 1 - O - dMid;
  const margin = O + Cb + Math.ceil(period * 0.48);
  const drawOne = (x, y, horizontal, idx) => {
    const odd = idx % 2 === 1;
    if (family === 'vine') {
      if (style === 'chobi') {
        if (odd) palmette(ctx, x, y, Math.max(2, T * 0.30), 5, 3);
        else rosette(ctx, x, y, Math.max(1.5, T * 0.20), 4, 2, 5);
        if (idx % 4 === 0) {
          const lx = horizontal ? x - T * 0.95 : x + T * 0.35;
          const ly = horizontal ? y + T * 0.35 : y - T * 0.95;
          mahiLeaf(ctx, lx, ly, Math.max(2, T * 0.16), horizontal ? -1 : 1, horizontal ? 1 : -1, 4, 5);
        }
      } else {
        rosette(ctx, x, y, Math.max(1.5, T * 0.22), 3, 2, 5);
        if (odd) {
          const off = Math.max(2, Math.round(T * 0.52));
          if (horizontal) {
            mahiLeaf(ctx, x - off, y, Math.max(2, T * 0.16), -1, 0, 3, 2);
            mahiLeaf(ctx, x + off, y, Math.max(2, T * 0.16), 1, 0, 3, 2);
          } else {
            mahiLeaf(ctx, x, y - off, Math.max(2, T * 0.16), 0, -1, 3, 2);
            mahiLeaf(ctx, x, y + off, Math.max(2, T * 0.16), 0, 1, 3, 2);
          }
        } else if (style === 'mazar_silk' || style === 'boteh') {
          stepDiamond(ctx, x, y, Math.max(1, T * 0.12), Math.max(1, T * 0.12), 4);
        }
      }
      if (style === 'mazar_silk' && idx % 3 === 0) rosette(ctx, x, y, Math.max(1, T * 0.11), 7, 3, 4);
      return;
    }
    if (family === 'qochaq') {
      if (!odd) {
        const r = Math.max(2, T * 0.33);
        octagon(ctx, x, y, r, 2, false);
        octagon(ctx, x, y, r * 0.78, 1, false);
        if (style === 'khal_mohammadi') star8(ctx, x, y, r * 0.52, 3, 2, true);
        else if (style === 'aqcha') serratedDiamond(ctx, x, y, r * 0.56, 3, 3);
        else { stepDiamond(ctx, x, y, r * 0.44, r * 0.44, 3); stepDiamond(ctx, x, y, r * 0.22, r * 0.22, 2); }
      } else {
        // paired ram's-horn (Qochaq) curls along the band
        const hr = Math.max(2, T * 0.21);
        if (horizontal) {
          hornMotif(ctx, x - hr, y + 1, hr, 1, -1, 3);
          hornMotif(ctx, x + hr, y + 1, hr, -1, -1, 3);
          hornMotif(ctx, x - hr, y - 1, hr * 0.62, 1, 1, 2);
          hornMotif(ctx, x + hr, y - 1, hr * 0.62, -1, 1, 2);
        } else {
          hornMotif(ctx, x - 1, y - hr, hr, 1, -1, 3);
          hornMotif(ctx, x + 1, y + hr, hr, 1, -1, 3);
          hornMotif(ctx, x + 1, y - hr, hr * 0.62, -1, 1, 2);
          hornMotif(ctx, x - 1, y + hr, hr * 0.62, -1, 1, 2);
        }
        stepDiamond(ctx, x, y, Math.max(1, hr * 0.42), Math.max(1, hr * 0.42), 4);
      }
      return;
    }
    if (family === 'kilim') {
      if (!odd) {
        stepDiamond(ctx, x, y, Math.max(2, T * 0.34), Math.max(2, T * 0.34), 3);
        stepDiamond(ctx, x, y, Math.max(1, T * 0.20), Math.max(1, T * 0.20), 2);
        stepDiamond(ctx, x, y, Math.max(1, T * 0.08), Math.max(1, T * 0.08), 1);
      } else {
        serratedDiamond(ctx, x, y, Math.max(2, T * 0.32), 2, 3);
        stepDiamond(ctx, x, y, Math.max(1, T * 0.12), Math.max(1, T * 0.12), 3);
      }
      return;
    }
    if (style === 'mamluk') {
      if (!odd) {
        octagon(ctx, x, y, Math.max(2, T * 0.34), 2, false);
        octagon(ctx, x, y, Math.max(1, T * 0.24), 3, true, 0.70);
        stepDiamond(ctx, x, y, Math.max(1, T * 0.10), Math.max(1, T * 0.10), 4);
      } else star8(ctx, x, y, Math.max(2, T * 0.36), 2, 4, true);
    } else if (style === 'badakhshan' || style === 'modern' || style === 'bam') {
      if (!odd) star8(ctx, x, y, Math.max(2, T * 0.34), 2, 5, true);
      else {
        stepDiamond(ctx, x, y, Math.max(2, T * 0.30), Math.max(2, T * 0.30), 3);
        stepDiamond(ctx, x, y, Math.max(1, T * 0.12), Math.max(1, T * 0.12), 2);
      }
    } else if (style === 'baluchi') {
      if (!odd) hookedDiamond(ctx, x, y, Math.max(2, T * 0.30), 2, 3);
      else {
        hornMotif(ctx, x, y, Math.max(2, T * 0.26), 1, 1, 3);
        stepDiamond(ctx, x, y, Math.max(1, T * 0.10), Math.max(1, T * 0.10), 4);
      }
    } else if (style === 'kandahari' || style === 'hazaragi') {
      serratedDiamond(ctx, x, y, Math.max(2, T * 0.34), 2, 3);
      stepDiamond(ctx, x, y, Math.max(1, T * 0.20), Math.max(1, T * 0.20), 3);
      stepDiamond(ctx, x, y, Math.max(1, T * 0.08), Math.max(1, T * 0.08), 4);
    } else if (style === 'soumak') {
      steppedCross(ctx, x, y, Math.max(2, T * 0.30), Math.max(1, T * 0.11), 2);
      stepDiamond(ctx, x, y, Math.max(1, T * 0.14), Math.max(1, T * 0.14), 4);
    } else {
      if (!odd) {
        octagon(ctx, x, y, Math.max(2, T * 0.30), 2, false);
        stepDiamond(ctx, x, y, Math.max(1, T * 0.12), Math.max(1, T * 0.12), 5);
      } else star8(ctx, x, y, Math.max(2, T * 0.32), 2, 3, true);
    }
  };
  let idx = 0;
  for (let x = margin; x <= W - 1 - margin; x += period) {
    drawOne(x, cTop, true, idx);
    drawOne(x, cBot, true, idx + 1);
    idx += 2;
  }
  idx = 0;
  for (let y = margin; y <= H - 1 - margin; y += period) {
    drawOne(cLeft, y, false, idx);
    drawOne(cRight, y, false, idx + 1);
    idx += 2;
  }
}

function drawBorders(m, rng, opts = {}) {
  const { W, H } = m;
  const ratio = Math.max(0.07, Math.min(0.22, opts.borderWidthRatio || 0.14));
  const half = Math.max(6, Math.floor(Math.min(W, H) * ratio));
  /* 3-tier architecture (outside → inside):
     [0 .. outer-1]            Outer Guard Stripe (حاشیه بیرونی)
     [outer .. outer+T-1]      Wide Main Border (حاشیه اصلی)
     [outer+T .. outer+T+M-1]  Inner Guard Stripe (زنجیره داخلی)
     [outer+T+M]               Inner hairline stripe */
  const outer = half >= 12 ? 3 : 2;
  const I = 1;
  let T = Math.max(4, Math.min(Math.max(4, half - outer - 2), Math.round((half - outer - 1) * 0.64)));
  let M = Math.max(3, Math.min(Math.max(3, half - outer - T - I), Math.round((half - outer - 1) * 0.26)));
  while (outer + T + M + I > half && T > 4) T--;
  while (outer + T + M + I > half && M > 2) M--;
  const total = outer + T + M + I;

  const style = opts.style || opts.borderStyle || 'traditional';
  const family = borderFamily(style);
  const zVariant = opts.zanjiraVariant || pick(rng, ['running_dog', 'sscroll', 'checker', 'meander']);
  const guardVariant = zVariant === 'checker' ? 'running_dog'
    : (zVariant === 'running_dog' ? 'checker' : (zVariant === 'meander' ? 'sscroll' : 'meander'));
  const cornerOpt = opts.cornerSolution || '';
  const cornerStyle = (cornerOpt === 'plain' || cornerOpt === 'stepped_l' || cornerOpt === 'square_rosette')
    ? cornerOpt : (family === 'vine' ? 'square_rosette' : 'stepped_l');
  const corner = cornerOpt || (family === 'vine' ? 'floral_turn' : 'geometric_turn');

  // 1. Background bands for all three tiers + inner hairline
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge >= total) continue;
      const p = perimeterCoord(x, y, W, H);
      if (edge < outer) {
        m.set(x, y, guardStripeColor(zVariant, p, Math.min(edge, outer - 1 - edge), 6, 7));
      } else if (edge < outer + T) {
        m.set(x, y, mainBorderBase(family, p, edge - outer, T));
      } else if (edge < outer + T + M) {
        /* Inner Guard Stripe (زنجیره داخلی): braided diamond chain with dark guard edges */
        const dp = edge - outer - T;
        let c;
        if (M >= 4) {
          if (dp === 0 || dp === M - 1) c = 6;
          else {
            const ydist = Math.abs(dp - (M - 1) / 2) / ((M + 1) / 2);
            const xdist = Math.abs((((p % 8) + 0.5) / 8) * 2 - 1);
            const d = ydist * 0.9 + xdist * 0.78;
            c = d <= 0.38 ? 4 : (d <= 0.84 ? 2 : 5);
          }
        } else {
          c = guardStripeColor(guardVariant, p, Math.min(dp, M - 1 - dp), 5, 2);
        }
        m.set(x, y, c);
      } else {
        m.set(x, y, 6); // inner hairline stripe
      }
    }
  }

  // 2. Mitred corner blocks anchored on the four main-border corners
  const Cb = Math.max(3, Math.min(T, Math.min(W, H) - 2 * outer - 1, Math.round(T * 0.56)));
  const drawCorner = (cx, cy) => {
    const hb = Math.floor(Cb / 2);
    const bx = Math.round(cx), by = Math.round(cy);
    for (let dy = -hb; dy <= hb; dy++) {
      for (let dx = -hb; dx <= hb; dx++) {
        const isFrame = Math.max(Math.abs(dx), Math.abs(dy)) === hb;
        ctx.set(bx + dx, by + dy, isFrame ? 4 : 0);
      }
    }
    const r = Math.max(2, Math.floor(Cb * 0.32));
    const motif = cornerStyle === 'plain' ? 'diamond'
      : cornerStyle === 'stepped_l' ? (family === 'vine' ? 'rosette' : 'octagon')
      : (family === 'vine' ? 'rosette' : family === 'qochaq' ? 'star8' : 'octagonStar');
    if (motif === 'diamond') {
      stepDiamond(ctx, bx, by, r, r, 3);
      stepDiamond(ctx, bx, by, Math.max(1, r * 0.5), Math.max(1, r * 0.5), 2);
    } else if (motif === 'rosette') {
      rosette(ctx, bx, by, r, 3, 2, 4);
    } else if (motif === 'star8') {
      octagon(ctx, bx, by, r + 1, 2, false);
      star8(ctx, bx, by, r * 0.72, 3, 1, true);
    } else if (motif === 'octagon') {
      octagon(ctx, bx, by, r + 1, 2, false);
      octagon(ctx, bx, by, Math.max(1, r - 1), 1, false);
      stepDiamond(ctx, bx, by, Math.max(1, r * 0.4), Math.max(1, r * 0.4), 3);
    } else {
      octagon(ctx, bx, by, r + 1, 2, false);
      octagon(ctx, bx, by, Math.max(1, r - 1), 1, false);
      star8(ctx, bx, by, r * 0.62, 4, 3, true);
    }
  };
  const cOff = (Cb - 1) / 2;
  drawCorner(outer + cOff, outer + cOff);
  drawCorner(W - 1 - outer - cOff, outer + cOff);
  drawCorner(outer + cOff, H - 1 - outer - cOff);
  drawCorner(W - 1 - outer - cOff, H - 1 - outer - cOff);

  // 3. Detailed main-border motif chain (Herati vine / Qochaq horns / geometric interlock)
  paintMainBorderMotifs(family, style, W, H, outer, T, Cb);

  return { T, M, I, outer, zanjira: zVariant, corner, style, family };
}

/* ---------------- design synthesis ---------------- */
function generateDesign(opts) {
  const rng = makeRng(opts.seed);
  const basePlan = weavePlan(opts.sizeCm, opts.complexity, rng,
                             opts.densityKpsi != null ? opts.densityKpsi : null);
  let plan = basePlan;
  /* Micro-weave preview mode: force a fine preview grid while keeping the same
     composition proportions. Motif primitives scale linearly with kpsi, so
     scaling kpsi by the linear grid ratio renders the identical design at a
     higher micro-knot resolution. Logical map/export grids never use this. */
  if (opts.forceGrid && opts.forceGrid.W > 0 && opts.forceGrid.H > 0) {
    const W = clamp(Math.round(opts.forceGrid.W), 16, 1200);
    const H = clamp(Math.round(opts.forceGrid.H), 16, 1200);
    const lin = ((W / Math.max(1, basePlan.W)) + (H / Math.max(1, basePlan.H))) / 2;
    plan = { W, H, kpsi: Math.max(1, basePlan.kpsi * lin) };
  }
  const m = createMap(plan.W, plan.H);
  CUR = m;
  m.kpsi = plan.kpsi;
  m.detail = 0.6 + 0.8 * opts.complexity;

  const { palette, parsed } = buildPalette(opts.paletteKind, opts.desc, rng);
  m.palette = palette;
  /* Explicit style choice/recipe wins; description-derived style is applied to the
     Studio state by the prompt parser (and used when style is left on Auto). */
  let style = opts.style || parsed.style || null;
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

/* ================= HIGH-DEFINITION MICRO-WEAVE PREVIEW =================
   Preview rendering uses a fine 280×420 … 360×540+ micro-knot grid so curves,
   palmettes and medallions read as crisp hand-knotted detail, while the logical
   knot matrix (design.grid / design.W / design.H) remains the exact user-defined
   knot count for the 1:1 Weaving Map, PNG and CSV exports. */
const PREVIEW_MIN_SHORT = 280;
const PREVIEW_TARGET_W = 360;
const PREVIEW_TARGET_H = 540;
const PREVIEW_LONG_CAP = 1200;

function previewGridDims(sizeCm) {
  const w = Math.max(1, +((sizeCm && sizeCm[0]) || 80));
  const h = Math.max(1, +((sizeCm && sizeCm[1]) || 120));
  const aspect = w / h;
  let W, H;
  if (aspect <= 1) {
    H = PREVIEW_TARGET_H;
    W = Math.round(H * aspect);
    if (W < PREVIEW_MIN_SHORT) {
      W = PREVIEW_MIN_SHORT;
      H = Math.min(PREVIEW_LONG_CAP, Math.round(W / aspect));
    }
  } else {
    H = PREVIEW_TARGET_H;
    W = Math.round(H * aspect);
    if (W > 540) {
      W = 540;
      H = Math.round(W / aspect);
    }
    if (H < PREVIEW_MIN_SHORT) {
      H = PREVIEW_MIN_SHORT;
      W = Math.min(PREVIEW_LONG_CAP, Math.round(H * aspect));
    }
  }
  return [Math.max(PREVIEW_MIN_SHORT, W), Math.max(PREVIEW_MIN_SHORT, H)];
}

/* Build a high-density micro-knot twin of a logical design: identical seed,
   style, palette roles, border and compositions — just resolved on a finer grid. */
function makePreviewDesign(d) {
  if (!d) return null;
  const dims = previewGridDims(d.sizeCm || [80, 120]);
  const p = generateDesign({
    seed: d.seed || 1,
    sizeCm: (d.sizeCm || [80, 120]).slice(),
    complexity: d.complexity != null ? d.complexity : 0.55,
    paletteKind: d.paletteKind || 'traditional',
    desc: d.desc || '',
    style: d.style || null,
    densityKpsi: d.densityKpsi != null ? d.densityKpsi : null,
    border: d.border ? Object.assign({}, d.border) : null,
    forceGrid: { W: dims[0], H: dims[1] },
  });
  if (d.palette && d.palette.length === 8) p.palette = d.palette.slice();
  p.grid = Uint8Array.from(p.grid);
  p.previewDims = dims;
  return p;
}

/* Cached (non-enumerable) per-design preview; falls back to the design itself. */
function getPreviewDesign(d) {
  if (!d) return null;
  if (d.__preview && d.__preview.grid) return d.__preview;
  try {
    const p = makePreviewDesign(d);
    if (!p) return d;
    try {
      Object.defineProperty(d, '__preview', {
        value: p, writable: true, configurable: true, enumerable: false,
      });
    } catch (_) { /* frozen design: still return the preview */ }
    return p;
  } catch (_) {
    return d;
  }
}

/* ================= PHOTOREALISTIC WOVEN PILE PREVIEW =================
   Rendered at ~640px with devicePixelRatio support; purely visual.
   opts.textile: true -> full pile, micro-weave shading, abrash, kilim end-webs,
   braided fringes, woven selvedges, soft shadow
   opts.textile: false -> flat preview (no fringes / end-webs / bevel shading)
*/
function renderCard(canvas, state, opts = {}) {
  const textile = opts.textile !== false;
  const W = Math.max(1, state.W | 0), H = Math.max(1, state.H | 0);
  const grid = state.grid || [];
  const dpr = Math.min(2, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const baseW = Math.round(opts.width || 640);
  const renderW = Math.max(8, Math.round(baseW * dpr));
  const cell = renderW / W;
  const pileH = Math.max(1, Math.round(H * cell));
  const selv = textile ? Math.max(5, Math.round(cell * 2.0)) : 0;
  const endWeb = textile ? Math.max(12, Math.round(cell * 5.4)) : 0;
  const fr = textile ? Math.max(26, Math.round(cell * 8.0)) : 0;
  const pad = textile ? Math.max(9, Math.round(cell * 2.6)) : 0;
  const cw = renderW + selv * 2 + pad * 2;
  const ch = pileH + (endWeb + fr) * 2 + pad * 2;
  canvas.width = cw;
  canvas.height = ch;
  const g = canvas.getContext('2d');
  const seed = state.seed || 1;
  const pal = (state.palette || []).map(hexTriplet);
  const safePal = (i) => pal[i] || pal[pal.length - 1] || [128, 128, 128];
  const ox = pad + selv, oy = pad + endWeb + fr;
  const abrash = abrashTable(H, seed);

  // warm woven-linen backdrop
  const bgGrad = g.createLinearGradient(0, 0, cw, ch);
  bgGrad.addColorStop(0, '#e9e0ce');
  bgGrad.addColorStop(0.55, '#dfd2bc');
  bgGrad.addColorStop(1, '#d1c1a7');
  g.fillStyle = bgGrad;
  g.fillRect(0, 0, cw, ch);
  g.globalAlpha = 0.045;
  g.strokeStyle = '#6b5134';
  g.lineWidth = 1;
  for (let y = 3; y < ch; y += 5) {
    g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(cw, y + 0.5); g.stroke();
  }
  g.globalAlpha = 1;

  // soft drop shadow beneath the whole carpet
  if (textile) {
    g.save();
    g.shadowColor = 'rgba(35,22,12,0.42)';
    g.shadowBlur = Math.max(12, Math.round(pad * 1.8));
    g.shadowOffsetY = Math.max(3, Math.round(pad * 0.55));
    g.fillStyle = '#d9cbb2';
    g.fillRect(pad, oy - endWeb - 1, cw - pad * 2, pileH + endWeb * 2 + 2);
    g.restore();
  }

  // ---- braided cotton warp fringes (ریشه فرش) ----
  if (textile) {
    const bundle = Math.max(2.2, cell * 1.18);
    const nB = Math.max(2, Math.round(renderW / bundle));
    const step = renderW / nB;
    const drawFringeSide = (isTop) => {
      const baseY = isTop ? oy - endWeb : oy + pileH + endWeb;
      const dir = isTop ? -1 : 1;
      // soft contact shadow under the fringe roots
      const rootShadow = g.createLinearGradient(0, baseY, 0, baseY + dir * Math.min(fr, 16));
      rootShadow.addColorStop(0, 'rgba(52,34,18,0.34)');
      rootShadow.addColorStop(1, 'rgba(52,34,18,0)');
      g.fillStyle = rootShadow;
      g.fillRect(ox, isTop ? baseY - fr * 0.55 : baseY, renderW, fr * 0.55);
      for (let i = 0; i < nB; i++) {
        const x = ox + (i + 0.5) * step;
        const n1 = fiberNoise(i, 71, seed), n2 = fiberNoise(i, 93, seed), n3 = fiberNoise(i, 127, seed);
        const tilt = (n1 - 0.5) * Math.max(2.5, cell * 1.6);
        const len = fr * (0.76 + n2 * 0.24);
        const half = step * 0.42;
        // two-ply twisted cotton yarn bundles
        for (let ply = 0; ply < 2; ply++) {
          const px = x + (ply ? half * 0.55 : -half * 0.25);
          const ty = baseY + dir * len * (ply ? 0.92 : 1);
          const cxp = px + tilt * 0.35 + (ply ? 1 : -1);
          const cyp = baseY + dir * len * 0.35;
          const cx2 = px + tilt * 0.8 + (ply ? -1 : 1);
          const cy2 = baseY + dir * len * 0.68;
          const ex = px + tilt + (ply ? half * 0.22 : 0);
          // shadow strand gives volume against the linen backdrop
          g.strokeStyle = 'rgba(70,48,24,0.30)';
          g.lineWidth = Math.max(1.1, cell * (ply ? 0.34 : 0.42));
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(px + 1.1, baseY + dir * 2 + 1.1);
          g.bezierCurveTo(cxp + 1.1, cyp + 1.1, cx2 + 1.1, cy2 + 1.1, ex + 1.1, ty + 1.1);
          g.stroke();
          // main cotton strand
          g.strokeStyle = ply ? (n3 > 0.45 ? '#eadbc0' : '#d8c4a2') : (n2 > 0.5 ? '#f8f1e3' : '#e8d9bd');
          g.lineWidth = Math.max(0.9, cell * (ply ? 0.28 : 0.36));
          g.beginPath();
          g.moveTo(px, baseY + dir * 2);
          g.bezierCurveTo(cxp, cyp, cx2, cy2, ex, ty);
          g.stroke();
          // fine light glint along the yarn
          g.strokeStyle = 'rgba(255,252,244,0.55)';
          g.lineWidth = Math.max(0.6, cell * 0.14);
          g.beginPath();
          g.moveTo(px - 0.6, baseY + dir * 3);
          g.bezierCurveTo(cxp - 0.6, cyp, cx2 - 0.6, cy2, ex - 0.6, ty - dir * 2);
          g.stroke();
          // plied twist ridges
          const ridges = Math.max(4, Math.round(len / Math.max(2.6, cell * 1.9)));
          g.strokeStyle = ply ? 'rgba(108,84,52,0.28)' : 'rgba(255,250,238,0.48)';
          g.lineWidth = Math.max(0.7, cell * 0.16);
          for (let r = 1; r < ridges; r++) {
            const tt = r / ridges;
            const rx = px + tilt * tt * tt;
            const ry = baseY + dir * len * tt;
            g.beginPath(); g.moveTo(rx - 1.5, ry - 1.1); g.lineTo(rx + 1.7, ry + 1.1); g.stroke();
          }
        }
      }
      // braided header knots linking end-web to fringe
      const ky = baseY;
      for (let i = 0; i < nB; i++) {
        const x = ox + (i + 0.5) * step;
        const tiltK = (i % 2 ? 0.42 : -0.42);
        g.fillStyle = i % 3 === 0 ? '#f2e7d2' : (i % 3 === 1 ? '#dcc8a7' : '#e9d8ba');
        g.strokeStyle = 'rgba(64,42,22,0.55)';
        g.lineWidth = Math.max(0.7, cell * 0.16);
        g.beginPath();
        g.ellipse(x, ky + dir * Math.max(1.2, cell * 0.72), step * 0.42, Math.max(1.3, cell * 0.82), tiltK, 0, Math.PI * 2);
        g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,250,238,0.55)';
        g.lineWidth = 0.65;
        g.beginPath();
        g.moveTo(x - step * 0.22, ky + dir * cell * 0.35);
        g.lineTo(x + step * 0.20, ky + dir * cell * 0.95);
        g.stroke();
      }
      // loose cotton wisps between bundles
      g.strokeStyle = 'rgba(244,236,220,0.55)';
      g.lineWidth = 0.7;
      for (let i = 0; i < nB; i += 2) {
        const x = ox + (i + 0.3) * step;
        const len = fr * (0.46 + fiberNoise(i, 211, seed) * 0.36);
        g.beginPath();
        g.moveTo(x, baseY + dir * 4);
        g.quadraticCurveTo(x + 2.4, baseY + dir * len * 0.5, x - 1.8, baseY + dir * len);
        g.stroke();
      }
    };
    drawFringeSide(true);
    drawFringeSide(false);
  }

  // ---- kilim end-webs (flat-woven bands above & below the pile) ----
  if (textile && endWeb > 0) {
    const endC = safePal(6), accent = safePal(2), gold = safePal(3);
    for (const top of [true, false]) {
      const y0 = top ? oy - endWeb : oy + pileH;
      g.fillStyle = rgbStr(...endC);
      g.fillRect(ox, y0, renderW, endWeb);
      const ribs = Math.max(4, Math.round(endWeb / Math.max(1.6, cell * 0.9)));
      for (let s = 0; s < ribs; s++) {
        const sy = y0 + (s / ribs) * endWeb;
        g.fillStyle = s % 2 ? 'rgba(0,0,0,0.14)' : 'rgba(255,245,224,0.10)';
        g.fillRect(ox, sy, renderW, Math.max(0.7, endWeb / ribs * 0.34));
      }
      g.fillStyle = rgbStr(...gold);
      g.fillRect(ox, y0 + endWeb * 0.42, renderW, Math.max(1, endWeb * 0.10));
      g.fillStyle = rgbStr(...accent);
      g.fillRect(ox, y0 + endWeb * 0.56, renderW, Math.max(1, endWeb * 0.08));
      const dm = Math.max(3, endWeb * 0.26);
      for (let x = ox + dm * 1.2; x < ox + renderW - dm * 0.5; x += dm * 2.4) {
        g.fillStyle = rgbStr(...accent);
        g.beginPath();
        g.moveTo(x, y0 + endWeb * 0.18); g.lineTo(x + dm, y0 + endWeb * 0.5);
        g.lineTo(x, y0 + endWeb * 0.82); g.lineTo(x - dm, y0 + endWeb * 0.5);
        g.closePath(); g.fill();
        g.fillStyle = rgbStr(...gold);
        g.beginPath();
        g.moveTo(x, y0 + endWeb * 0.36); g.lineTo(x + dm * 0.45, y0 + endWeb * 0.5);
        g.lineTo(x, y0 + endWeb * 0.64); g.lineTo(x - dm * 0.45, y0 + endWeb * 0.5);
        g.closePath(); g.fill();
      }
      g.fillStyle = 'rgba(255,248,230,0.22)';
      for (let x = ox; x < ox + renderW; x += Math.max(2.5, cell * 1.3)) {
        g.fillRect(x, y0 + (top ? endWeb - 1.5 : 0.5), Math.max(1, cell * 0.5), 1);
      }
    }
  }

  // ---- woven side selvedges (شیرازه) ----
  if (textile && selv > 0) {
    for (const side of [0, 1]) {
      const sx = side ? ox + renderW : ox - selv;
      const base = safePal(6);
      const grad = g.createLinearGradient(side ? ox + renderW : ox - selv, 0,
                                          side ? ox + renderW + selv : ox, 0);
      grad.addColorStop(0, rgbStr(...base.map((v) => v * 0.78)));
      grad.addColorStop(0.5, rgbStr(...base));
      grad.addColorStop(1, rgbStr(...base.map((v) => Math.min(255, v * 1.12 + 8))));
      g.fillStyle = grad;
      g.fillRect(sx, oy, selv, pileH);
      const cord = Math.max(1.8, cell * 1.45);
      const accent = safePal(4);
      for (let y = oy; y < oy + pileH; y += cord) {
        const n = fiberNoise(Math.round(y / cord), 53, seed);
        g.strokeStyle = n > 0.48 ? 'rgba(250,242,224,0.55)' : 'rgba(16,12,8,0.28)';
        g.lineWidth = Math.max(0.9, cord * 0.42);
        g.beginPath();
        if (side === 0) { g.moveTo(sx + 0.4, y); g.lineTo(sx + selv - 0.3, y + cord * 0.55); }
        else { g.moveTo(sx + selv - 0.4, y); g.lineTo(sx + 0.3, y + cord * 0.55); }
        g.stroke();
        if ((Math.round(y / cord) % 4) === 0) {
          g.fillStyle = rgbStr(...accent);
          g.fillRect(sx + selv * 0.35, y + cord * 0.2, selv * 0.3, cord * 0.3);
        }
      }
      g.fillStyle = 'rgba(255,248,232,0.10)';
      g.fillRect(side ? sx + selv - 1 : sx, oy, 1, pileH);
    }
  }

  // ---- micro-weave pile: per-pixel shading into ImageData (fast at 360×540+) ----
  const img = g.createImageData(renderW, pileH);
  const data = img.data;
  const invCell = 1 / cell;
  const kxArr = new Int32Array(renderW);
  const ixArr = new Float32Array(renderW);
  for (let px = 0; px < renderW; px++) {
    const xi = px * invCell;
    let xk = Math.floor(xi);
    if (xk >= W) xk = W - 1;
    kxArr[px] = xk;
    ixArr[px] = xi - xk;
  }
  const pnoise = new Float32Array(64 * 64);
  for (let i = 0; i < 64; i++) {
    for (let j = 0; j < 64; j++) pnoise[i * 64 + j] = (fiberNoise(i, j, seed + 31) - 0.5) * 6.5;
  }
  const rowR = new Float32Array(8), rowG = new Float32Array(8), rowB = new Float32Array(8);
  const rowNoise = new Float32Array(W);
  const micro = textile && cell >= 1.15;
  const beamW = micro ? 0.24 : 0;
  let prevY = -1, out = 0;
  for (let py = 0; py < pileH; py++) {
    const yi = py * invCell;
    let yk = Math.floor(yi);
    if (yk >= H) yk = H - 1;
    const iy = yi - yk;
    if (yk !== prevY) {
      prevY = yk;
      for (let c = 0; c < 8; c++) {
        const k = yk * 8 + c;
        const shifted = dyeShift(safePal(c), abrash.shifts[k], abrash.sats[k], abrash.hues[k]);
        rowR[c] = shifted[0]; rowG[c] = shifted[1]; rowB[c] = shifted[2];
      }
      for (let x = 0; x < W; x++) rowNoise[x] = (fiberNoise(x, yk + 4096, seed) - 0.5) * 9;
    }
    const rowBase = yk * W;
    const topGlow = micro && iy < beamW ? (beamW - iy) / beamW : 0;
    const botShade = micro && iy > 1 - beamW ? (iy - (1 - beamW)) / beamW : 0;
    const ySeam = micro && (iy < 0.07 || iy > 0.93) ? 1 : 0;
    const pRow = (py & 63) * 64;
    for (let px = 0; px < renderW; px++) {
      const xk = kxArr[px];
      const col = grid[rowBase + xk] || 0;
      let r = rowR[col], gg = rowG[col], bb = rowB[col];
      let lum = rowNoise[xk];
      if (micro) {
        const ix = ixArr[px];
        if (topGlow) lum += topGlow * 25;
        if (botShade) lum -= botShade * 27;
        if (ySeam || ix < 0.07 || ix > 0.93) lum -= 5.5;
        lum += pnoise[pRow + (px & 63)];
      } else {
        lum += pnoise[pRow + (px & 63)] * 0.7;
      }
      r += lum; gg += lum; bb += lum;
      data[out++] = r < 0 ? 0 : (r > 255 ? 255 : r);
      data[out++] = gg < 0 ? 0 : (gg > 255 ? 255 : gg);
      data[out++] = bb < 0 ? 0 : (bb > 255 ? 255 : bb);
      data[out++] = 255;
    }
  }
  g.putImageData(img, ox, oy);

  // ---- soft directional lighting & museum vignette over the pile ----
  if (textile) {
    const light = g.createLinearGradient(ox, oy, ox + renderW, oy + pileH);
    light.addColorStop(0, 'rgba(255,246,224,0.10)');
    light.addColorStop(0.45, 'rgba(255,255,255,0.02)');
    light.addColorStop(1, 'rgba(24,14,8,0.12)');
    g.fillStyle = light;
    g.fillRect(ox, oy, renderW, pileH);
    g.fillStyle = 'rgba(30,18,10,0.10)';
    const seamPx = Math.max(1, cell * 0.45);
    g.fillRect(ox, oy, renderW, seamPx);
    g.fillRect(ox, oy + pileH - seamPx, renderW, seamPx);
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
