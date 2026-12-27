/* NEGAAR Carpet AI — knot grid, multi-band borders, woven textile renderer, exports.
   All visual output is derived strictly from the design's 8-color natural dye
   palette and its exact knot matrix (1 cell = 1 physical knot).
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

/* ---------------- multi-band border hierarchy ----------------
   Bands from outside inward:
   - 2 guard knots (shirazeh edge)
   - hashieh main border T knots (repeating rosette / hooked-diamond motifs)
   - zanjireh chain guard M knots (interlocking zigzag / dots)
   - 1 inner stripe + corner solution
   Returns the painted metrics so role classification stays exact.
*/
function drawBorders(m, rng, opts = {}) {
  const { W, H } = m;
  const ratio = Math.max(0.06, Math.min(0.22, opts.borderWidthRatio || 0.14));
  const half = Math.floor(Math.min(W, H) * ratio);
  const T = Math.max(3, Math.min(2 + Math.floor(half * 0.60), half - 2));
  const M = Math.max(2, Math.min(2 + Math.floor(half * 0.25), half - T));
  const I = 1;
  const bandStyle = opts.borderStyle || pick(rng, ['hashieh_rosette', 'zanjireh_chain', 'hooked_diamonds', 'plain']);
  const corner = opts.cornerSolution || pick(rng, ['square_rosette', 'stepped_l', 'plain']);

  // outer double guard
  for (let x = 0; x < W; x++) {
    m.set(x, 0, 6); m.set(x, 1, 7);
    m.set(x, H - 1, 6); m.set(x, H - 2, 7);
  }
  for (let y = 0; y < H; y++) {
    m.set(0, y, 6); m.set(1, y, 7);
    m.set(W - 1, y, 6); m.set(W - 2, y, 7);
  }

  // main hashieh band (T knots wide) with repeating motifs
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const edge = Math.min(x - 2, y - 2, (W - 3) - x, (H - 3) - y);
      if (edge >= T) continue;
      m.set(x, y, 0); // main border ground
      const along = (y < 2 + T || y >= H - 2 - T) ? x : y;
      const mid = T / 2;
      if (bandStyle === 'hashieh_rosette') {
        if (edge >= Math.floor(mid) - 1 && edge <= Math.ceil(mid) + 1 && along % 7 === 0) {
          m.set(x, y, 2);
          if (edge === Math.floor(mid)) m.set(x, y, 3);
        }
      } else if (bandStyle === 'zanjireh_chain') {
        if (edge === Math.floor(mid) && (along % 6 < 3)) m.set(x, y, 2);
        else if (edge === Math.floor(mid) + 1 && (along % 6 >= 3)) m.set(x, y, 5);
      } else if (bandStyle === 'hooked_diamonds') {
        const d = Math.abs((along % 8) - 4);
        if (Math.abs(edge - mid) <= 1 && d <= 2) m.set(x, y, d === 0 ? 3 : 2);
      }
      // inner and outer hairlines of the main border
      if (edge === 0 || edge === T - 1) m.set(x, y, 4);
    }
  }

  // zanjireh (middle chain) band M knots
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const edge = Math.min(x - 2, y - 2, (W - 3) - x, (H - 3) - y);
      if (edge < T || edge >= T + M) continue;
      m.set(x, y, 5);
      const along = (y < 2 + T + M || y >= H - 2 - T - M) ? x : y;
      if ((along + edge) % 4 === 0) m.set(x, y, 2);
    }
  }

  // inner guard stripe
  for (let y = 2; y < H - 2; y++) {
    for (let x = 2; x < W - 2; x++) {
      const edge = Math.min(x - 2, y - 2, (W - 3) - x, (H - 3) - y);
      if (edge === T + M) m.set(x, y, 6);
      else if (edge === T + M + I) m.set(x, y, 4);
    }
  }

  // corner solution
  if (corner !== 'plain') {
    const s = Math.max(2, Math.min(T, 7));
    for (const [cx, cy] of [[2, 2], [W - 3, 2], [2, H - 3], [W - 3, H - 3]]) {
      if (corner === 'square_rosette') {
        for (let dy = -s; dy <= s; dy++) for (let dx = -s; dx <= s; dx++) {
          if (Math.abs(dx) + Math.abs(dy) <= s) m.set(cx + dx, cy + dy, 3);
        }
        m.set(cx, cy, 2);
      } else {
        for (let k = 0; k < s; k++) {
          m.set(cx + (cx < W / 2 ? k : -k), cy + (cy < H / 2 ? k : -k), 3);
          m.set(cx + (cx < W / 2 ? k : -k), cy, 2);
        }
      }
    }
  }
  return { T, M, I, bandStyle, corner };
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
  const bands = drawBorders(m, rng, opts.border || {});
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
      borderStyle: bands.bandStyle,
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

/* ---------------- deterministic fiber variation ---------------- */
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

/* ---------------- realistic woven textile preview ----------------
   opts.textile: true  -> knot bevels, warp/weft grain, natural sheen,
                          selvedges (shirazeh) + top/bottom fringes
   opts.textile: false -> flat weaving-grid mode (no fringes)
*/
function renderCard(canvas, state, opts = {}) {
  const textile = opts.textile !== false;
  const W = state.W, H = state.H;
  const cssW = 360;
  const cell = cssW / W;
  const selv = textile ? Math.max(3, Math.round(cell * 1.6)) : 0;
  const fr = textile ? Math.max(8, Math.round(cell * 3.2)) : 0;
  const w = cssW + selv * 2;
  const h = Math.max(1, Math.round(H * cell)) + fr * 2;
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  const pal = state.palette.map(hexTriplet);
  const seed = state.seed || 1;

  // backing / fringe ground
  g.fillStyle = textile ? '#e9dec9' : '#efe7d6';
  g.fillRect(0, 0, w, h);

  // woven fringes (top & bottom) — preview only
  if (textile && fr > 0) {
    g.strokeStyle = '#d9c9a8';
    g.lineWidth = Math.max(1, cell * 0.45);
    const stride = Math.max(2, Math.round(cell * 1.25));
    for (let x = selv; x < w - selv; x += stride) {
      const j = (fiberNoise(x, 7, seed) - 0.5) * 2;
      g.beginPath();
      g.moveTo(x, fr - 1); g.lineTo(x + j, 1);
      g.moveTo(x, h - fr + 1); g.lineTo(x - j, h - 1);
      g.stroke();
    }
    // knotted fringe header rows
    g.fillStyle = '#c9b692';
    g.fillRect(selv, fr - 2, w - selv * 2, 2);
    g.fillRect(selv, h - fr, w - selv * 2, 2);
  }

  const oy = fr;
  // selvedges (shirazeh): wrapped wool edge cords
  if (textile && selv > 0) {
    g.fillStyle = rgbStr(...pal[6]);
    g.fillRect(0, oy, selv, H * cell);
    g.fillRect(w - selv, oy, selv, H * cell);
    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = 1;
    for (let y = oy; y < oy + H * cell; y += Math.max(2, cell * 1.2)) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(selv, y);
      g.moveTo(w - selv, y); g.lineTo(w, y); g.stroke();
    }
  }

  // individual knots with subtle bevel / warp-weft grain
  const grid = state.grid;
  for (let y = 0; y < H; y++) {
    const yy = oy + y * cell;
    for (let x = 0; x < W; x++) {
      const [r, gg, b] = pal[grid[y * W + x]] || pal[0];
      const n = fiberNoise(x, y, seed);
      const v = textile ? (n - 0.5) * 16 : 0;
      g.fillStyle = rgbStr(clamp(r + v, 0, 255), clamp(gg + v, 0, 255), clamp(b + v, 0, 255));
      g.fillRect(selv + x * cell, yy, cell + 0.45, cell + 0.45);
      if (textile && cell >= 1.5) {
        // upper-left knot bevel highlight, lower-right shadow
        g.fillStyle = 'rgba(255,250,235,0.10)';
        g.fillRect(selv + x * cell, yy, cell * 0.55, Math.max(0.6, cell * 0.22));
        g.fillStyle = 'rgba(20,12,8,0.14)';
        g.fillRect(selv + x * cell, yy + cell * 0.78, cell, Math.max(0.6, cell * 0.22));
      }
    }
  }

  if (textile) {
    // natural fiber sheen + soft horizontal pile ribbing
    const sheen = g.createLinearGradient(0, oy, w, oy + H * cell);
    sheen.addColorStop(0, 'rgba(255,245,220,0.09)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.02)');
    sheen.addColorStop(1, 'rgba(30,18,10,0.10)');
    g.fillStyle = sheen;
    g.fillRect(selv, oy, w - selv * 2, H * cell);
  }
}

/* ---------------- production weaving map (exact 1 cell = 1 knot) ----------------
   opts.legend: true -> draws a color legend footer for PNG exports.
*/
function renderWeavingMap(canvas, state, cell, opts = {}) {
  const W = state.W, H = state.H;
  const marginL = 28, marginT = 28, marginR = 10, marginB = 10;
  const legendH = opts.legend ? 30 + Math.ceil(state.palette.length / 4) * 20 : 0;
  canvas.width = marginL + W * cell + marginR;
  canvas.height = marginT + H * cell + marginB + legendH;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, canvas.width, canvas.height);

  const pal = state.palette;
  if (pal.length === 8) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        g.fillStyle = pal[state.grid[y * W + x]];
        g.fillRect(marginL + x * cell, marginT + y * cell, cell, cell);
      }
    }
  }
  // crisp 1-knot grid lines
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
  // bold guides every 10 knots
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

  // row & column numbering every 10 knots
  if (cell >= 3) {
    g.fillStyle = '#1b1b1e';
    g.font = '10px Inter, sans-serif';
    g.textAlign = 'center';
    for (let x = 10; x < W; x += 10) g.fillText(String(x), marginL + x * cell, marginT - 5);
    g.textAlign = 'right';
    for (let y = 10; y < H; y += 10) g.fillText(String(y), marginL - 4, marginT + y * cell + 10);
  }
  // color legend footer (exports)
  if (opts.legend) {
    const y0 = marginT + H * cell + 18;
    g.textAlign = 'left';
    g.fillStyle = '#1b1b1e';
    g.font = 'bold 11px Inter, sans-serif';
    g.fillText('NEGAAR — Color Legend (yarn code · hex)', marginL, y0);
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

/* ---------------- exports ---------------- */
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
