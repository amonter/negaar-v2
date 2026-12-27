/* NEGAAR Carpet AI — Museum-grade Afghan motif library.
   Every primitive paints into an exact W×H knot grid (1 cell = 1 physical knot).
   Motifs are derived only from documented styles, palettes and terminology in
   data/unified_dataset.json and ai/knowledge/knowledge_base.json.
   All geometry is deterministic from the seeded RNG passed to each generator.
*/
'use strict';

/* ================= reusable motif primitives ================= */

function stepDiamond(ctx, x, y, rx, ry, c) {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      if (Math.abs(dx) / (rx + 0.5) + Math.abs(dy) / (ry + 0.5) <= 1) ctx.set(x + dx, y + dy, c);
    }
  }
}

function outlineDiamond(ctx, cx, cy, rx, ry, c, thickness) {
  const t = thickness == null ? 0.62 : thickness;
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = Math.abs(dx) / (rx + 0.5) + Math.abs(dy) / (ry + 0.5);
      if (d <= 1 && d > t) ctx.set(cx + dx, cy + dy, c);
    }
  }
}

function octagon(ctx, cx, cy, r, c, hollow, innerRatio) {
  const k = Math.round(r * 0.42);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if (!(ax <= r && ay <= r && (ax + ay) <= r + k)) continue;
      if (hollow) {
        const ri = Math.max(1, Math.round(r * (innerRatio || 0.7)));
        const ki = Math.round(ri * 0.42);
        if (ax <= ri && ay <= ri && (ax + ay) <= ri + ki) continue;
      }
      ctx.set(cx + dx, cy + dy, c);
    }
  }
}

/* Serrated (stepped-tooth) diamond outline — Turkmen/Baluchi edge ornament. */
function serratedDiamond(ctx, cx, cy, r, c, teeth) {
  const n = Math.max(2, teeth || Math.max(3, Math.round(r / 3)));
  for (let i = 0; i < 4; i++) {
    const a0 = i * Math.PI / 2, a1 = (i + 1) * Math.PI / 2;
    for (let s = 0; s < n; s++) {
      const t0 = s / n, t1 = (s + 1) / n;
      const x0 = Math.round(cx + (Math.cos(a0) * (1 - t0) + Math.cos(a1) * t0) * r);
      const y0 = Math.round(cy + (Math.sin(a0) * (1 - t0) + Math.sin(a1) * t0) * r);
      const x1 = Math.round(cx + (Math.cos(a0) * (1 - t1) + Math.cos(a1) * t1) * r);
      const y1 = Math.round(cy + (Math.sin(a0) * (1 - t1) + Math.sin(a1) * t1) * r);
      const tooth = (s % 2 === 0 ? 1 : -1) * Math.max(1, Math.round(r * 0.07));
      const mx = Math.round((x0 + x1) / 2 + tooth * Math.sign((x0 + x1) / 2 - cx || 1));
      const my = Math.round((y0 + y1) / 2 + tooth * Math.sign((y0 + y1) / 2 - cy || 1));
      stemLine(ctx, x0, y0, mx, my, c, 1);
      stemLine(ctx, mx, my, x1, y1, c, 1);
    }
  }
}

function steppedCross(ctx, cx, cy, r, arm, c) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const ax = Math.abs(dx), ay = Math.abs(dy);
      if ((ax <= arm && ay <= r) || (ay <= arm && ax <= r) ||
          (ax <= r - arm && ay <= r - arm && ax + ay <= r)) ctx.set(cx + dx, cy + dy, c);
    }
  }
}

/* Multi-ring rosette with 8 petals, inner diamond and core. */
function rosette(ctx, cx, cy, r, petalC, coreC, ringC) {
  if (r < 2) { ctx.set(cx, cy, coreC); return; }
  if (ringC != null) outlineDiamond(ctx, cx, cy, r * 1.15, r * 1.15, ringC, 0.78);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * r * 0.62);
    const py = Math.round(cy + Math.sin(a) * r * 0.62);
    stepDiamond(ctx, px, py, Math.max(1, r * 0.24), Math.max(1, r * 0.24), petalC);
  }
  stepDiamond(ctx, cx, cy, Math.max(1, r * 0.30), Math.max(1, r * 0.30), coreC);
  ctx.set(cx, cy, ringC != null ? coreC : petalC);
}

/* Curved serrated mahi (fish) leaf — Herati vocabulary. */
function mahiLeaf(ctx, cx, cy, r, sx, sy, outlineC, fillC) {
  const L = Math.max(3, Math.round(r));
  for (let i = -L; i <= L; i++) {
    const t = (i + L) / (2 * L);
    // tapered curved spine along the diagonal
    const bend = Math.sin(t * Math.PI) * L * 0.28;
    const px = Math.round(cx + sx * i - sy * bend);
    const py = Math.round(cy + sy * i + sx * bend);
    const half = Math.max(0, Math.round(Math.sin(t * Math.PI) * L * 0.42));
    for (let w = -half; w <= half; w++) {
      const tooth = Math.abs(w) === half && (i % 3 === 0) ? 1 : 0;
      ctx.set(px - sy * (w + tooth), py + sx * (w + tooth), Math.abs(w) >= half - 1 ? outlineC : fillC);
    }
  }
  // hooked tail tip
  ctx.set(Math.round(cx + sx * (L + 1)), Math.round(cy + sy * (L + 1)), outlineC);
  ctx.set(Math.round(cx + sx * (L + 2) - sy), Math.round(cy + sy * (L + 2) + sx), outlineC);
}

/* Scrolling vine between two lattice nodes with alternating floral buds. */
function scrollingVine(ctx, x0, y0, x1, y1, c, budC, amp) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len, ny = dx / len;
  const a = amp == null ? Math.min(3, len * 0.08) : amp;
  const steps = Math.max(4, Math.round(len));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = Math.sin(t * Math.PI * 2) * a;
    ctx.set(Math.round(x0 + dx * t + nx * s), Math.round(y0 + dy * t + ny * s), c);
  }
  for (const t of [0.28, 0.72]) {
    const s = Math.sin(t * Math.PI * 2) * a;
    const bx = Math.round(x0 + dx * t + nx * (s + Math.sign(s || 1) * 2));
    const by = Math.round(y0 + dy * t + ny * (s + Math.sign(s || 1) * 2));
    stepDiamond(ctx, bx, by, 1, 1, budC);
  }
}

/* Ram's-horn curl (Kochak / tribal border & interior ornament). */
function hornMotif(ctx, cx, cy, r, sx, sy, c) {
  const R = Math.max(2, Math.round(r));
  for (let i = 0; i <= R * 3; i++) {
    const t = i / (R * 3);
    const ang = t * Math.PI * 1.6;
    const rad = R * (1 - t * 0.72);
    ctx.set(Math.round(cx + sx * Math.cos(ang) * rad),
            Math.round(cy + sy * Math.sin(ang) * rad), c);
  }
}

/* Trefoil interior (three-lobed gul core). */
function trefoil(ctx, cx, cy, r, c) {
  const R = Math.max(2, Math.round(r * 0.45));
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
    stepDiamond(ctx, Math.round(cx + Math.cos(a) * R), Math.round(cy + Math.sin(a) * R),
                Math.max(1, R * 0.55), Math.max(1, R * 0.55), c);
  }
  ctx.set(cx, cy, c);
}

/* Chemche — small secondary Turkmen gul nestled between major guls. */
function chemcheGul(ctx, cx, cy, r, c1, c2) {
  const R = Math.max(2, Math.round(r));
  octagon(ctx, cx, cy, R, c1, false);
  serratedDiamond(ctx, cx, cy, Math.max(1, R * 0.6), c2, 2);
  ctx.set(cx, cy, c2);
}

function hookedDiamond(ctx, cx, cy, r, c, hookC) {
  outlineDiamond(ctx, cx, cy, r, r, c, 0.62);
  const k = Math.max(1, Math.round(r * 0.35));
  for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const hx = Math.round(cx + sx * (r + 1)), hy = Math.round(cy + sy * (r + 1));
    ctx.set(hx, hy, hookC || c);
    ctx.set(hx + sy * k, hy + sx * k, hookC || c);
    ctx.set(hx + sy * k, hy + sx * (k - 1), hookC || c);
  }
  stepDiamond(ctx, cx, cy, Math.max(1, r * 0.18), Math.max(1, r * 0.18), hookC || c);
}

/* Boteh / paisley primitive with hooked tip and floral or geometric interior. */
function botehPrimitive(ctx, cx, cy, r, dir, outlineC, fillC, accentC, variant) {
  const L = Math.max(4, Math.round(r));
  for (let y = -L; y <= L; y++) {
    const t = (y + L) / (2 * L);
    const width = Math.round(Math.sin(Math.pow(t, 0.8) * Math.PI) * L * 0.62);
    const bow = Math.round(Math.sin(t * Math.PI) * L * 0.28) * dir;
    for (let x = -width; x <= width; x++) {
      const edge = Math.abs(x) >= width - 1;
      ctx.set(Math.round(cx + bow + x), cy + y, edge ? outlineC : fillC);
    }
  }
  // hooked curl tip
  const tx = Math.round(cx - L * 0.35 * dir), ty = cy - L - 1;
  ctx.set(tx, ty, outlineC);
  ctx.set(tx - dir, ty + 1, outlineC);
  ctx.set(tx - dir * 2, ty + 2, outlineC);
  if (variant === 'floral') {
    rosette(ctx, Math.round(cx), Math.round(cy + L * 0.15), Math.max(2, L * 0.28), accentC, outlineC);
  } else {
    stepDiamond(ctx, cx, Math.round(cy + L * 0.15), Math.max(1, L * 0.26), Math.max(1, L * 0.26), accentC);
    outlineDiamond(ctx, cx, Math.round(cy + L * 0.15), Math.max(2, L * 0.42), Math.max(2, L * 0.42), outlineC, 0.7);
  }
}

/* Shah Abbasi inspired palmette / arabesque filler. */
function palmette(ctx, cx, cy, r, c1, c2) {
  const R = Math.max(3, Math.round(r));
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.52;
    const px = Math.round(cx + Math.cos(a) * R * 0.72);
    const py = Math.round(cy + Math.sin(a) * R * 0.72);
    stepDiamond(ctx, px, py, Math.max(1, R * 0.26), Math.max(1, R * 0.34), i % 2 ? c1 : c2);
  }
  stepDiamond(ctx, cx, cy + Math.round(R * 0.4), Math.max(1, R * 0.22), Math.max(1, R * 0.22), c2);
  hornMotif(ctx, cx - Math.round(R * 0.8), cy + Math.round(R * 0.4), R * 0.5, -1, 1, c1);
  hornMotif(ctx, cx + Math.round(R * 0.8), cy + Math.round(R * 0.4), R * 0.5, 1, 1, c1);
}

/* Afshan — tiny floral field filler. */
function afshanFiller(ctx, cx, cy, r, c) {
  const R = Math.max(1, Math.round(r));
  stepDiamond(ctx, cx, cy, R, R, c);
  if (R >= 2) {
    ctx.set(cx - R * 2, cy, c); ctx.set(cx + R * 2, cy, c);
    ctx.set(cx, cy - R * 2, c); ctx.set(cx, cy + R * 2, c);
  }
}

/* Tree of Life for Baluchi / prayer rugs. */
function treeOfLife(ctx, cx, y0, h, trunkC, leafC, bloomC) {
  const H = Math.round(h);
  for (let y = 0; y < H; y++) {
    ctx.set(cx, y0 + y, trunkC);
    if (y % 2 === 0) ctx.set(cx + 1, y0 + y, trunkC);
  }
  const branches = Math.max(3, Math.floor(H / 10));
  for (let i = 1; i <= branches; i++) {
    const by = y0 + Math.round((i / (branches + 1)) * H);
    const span = Math.round(Math.sin((i / (branches + 1)) * Math.PI) * H * 0.28);
    for (let s of [-1, 1]) {
      stemLine(ctx, cx, by, cx + s * span, by - Math.round(span * 0.4), trunkC, 1);
      stepDiamond(ctx, cx + s * span, by - Math.round(span * 0.4), 2, 1, leafC);
      if (i % 2 === 0) afshanFiller(ctx, cx + s * Math.round(span * 0.6), by - 2, 1, bloomC);
    }
  }
  rosette(ctx, cx, y0 + 2, Math.max(2, Math.round(H * 0.08)), bloomC, leafC);
}

/* Stepped Mihrab (prayer arch) silhouette with latch-hook outline. */
function mihrabArch(ctx, cx, y0, width, height, c, fillC, stepC) {
  const half = Math.max(3, Math.round(width / 2));
  const apex = Math.round(height * 0.42);
  const H = Math.round(height);
  for (let y = 0; y < H; y++) {
    let hw;
    if (y < apex) {
      const k = Math.floor(y / Math.max(2, Math.round(apex / 5))); // stepped shoulders
      hw = Math.max(2, Math.round(half * (0.25 + 0.15 * k)));
    } else hw = half;
    const py = Math.round(y0 + y);
    for (let dx = -hw; dx <= hw; dx++) {
      const edge = Math.abs(dx) >= hw - 1 || y < 2;
      ctx.set(cx + dx, py, edge ? c : (fillC == null ? -1 : fillC));
      if (stepC != null && y > 3 && (y % 6 === 0) && Math.abs(dx) === hw - 2) ctx.set(cx + dx, py, stepC);
    }
  }
}

/* Quarter-medallion Lachak corner. */
function quarterMedallion(ctx, sx, sy, W, H, size, c1, c2) {
  const S = Math.round(size);
  const ox = sx < 0 ? 0 : W - 1, oy = sy < 0 ? 0 : H - 1;
  for (let i = 0; i <= S; i++) {
    for (let j = 0; j <= S; j++) {
      const d = Math.hypot(i, j);
      if (d <= S && d >= S - Math.max(2, S * 0.16)) ctx.set(ox + sx * i, oy + sy * j, c1);
      else if (d < S * 0.55 && Math.abs(i - j) <= 2) ctx.set(ox + sx * i, oy + sy * j, c2);
    }
  }
  palmette(ctx, ox + sx * Math.round(S * 0.45), oy + sy * Math.round(S * 0.45), S * 0.22, c1, c2);
}

function stemLine(ctx, x0, y0, x1, y1, c, w) {
  const dx = x1 - x0, dy = y1 - y0;
  const n = Math.max(Math.abs(dx), Math.abs(dy)) * 2 + 1;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = Math.round(x0 + dx * t), py = Math.round(y0 + dy * t);
    for (let o = 0; o < w; o++) {
      ctx.set(px, py + o, c);
      if (w > 1) ctx.set(px, py - o, c);
    }
  }
}

/* Border repeat units — cached-friendly, band-relative painting. */
function borderRosetteUnit(ctx, edge, along, mid, c1, c2) {
  if (Math.abs(edge - mid) <= 1 && along % 8 === 0) {
    rosette(ctx, along, 0, 1, c1, c2);
  }
}
function borderHornUnit(ctx, edge, along, mid, c) {
  if (along % 9 === 0) {
    hornMotif(ctx, along, mid, 2, 1, 1, c);
    hornMotif(ctx, along, mid, 2, -1, 1, c);
  }
}
function borderReciprocal(ctx, edge, along, T, M, c1, c2) {
  if (edge < 2 || edge >= T + M) return;
  const phase = along % 6;
  if (edge < T) {
    if (phase < 3 && edge === Math.floor(T / 2)) ctx.set(along, edge, c1);
    else if (phase >= 3 && edge === Math.floor(T / 2) + 1) ctx.set(along, edge, c1);
  } else {
    if (phase < 3 && edge === T + Math.floor(M / 2)) ctx.set(along, edge, c2);
    else if (phase >= 3 && edge === T + Math.floor(M / 2) + 1) ctx.set(along, edge, c2);
  }
}

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

/* ================= 11 AUTHENTIC GENERATORS ================= */

/* 1. HERATI (Mahi-to-hos) — rosettes, curved serrated leaves, scrolling vines */
function genHerati(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['classic', 'leafdense', 'diagonal']);
  const pitch = pick(rng, [1, 1.12, 0.92]);
  const step = Math.max(12, Math.round(Math.min(W, H) / f(4.8) * pitch));
  const leaf = variant === 'leafdense' ? 0.17 : 0.15;
  for (let r = 0, oy = step / 2; oy < H + step; oy += step, r++) {
    const shift = variant === 'diagonal' && r % 2 ? step / 2 : 0;
    for (let ox = step / 2 + shift; ox < W + step; ox += step) {
      rosette(ctx, ox, oy, step * 0.20, 3, 2, 5);
      outlineDiamond(ctx, ox, oy, step * 0.27, step * 0.27, 5, 0.82);
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const lx = ox + sx * step * 0.34, ly = oy + sy * step * 0.34;
        scrollingVine(ctx, ox, oy, lx, ly, 4, 5, 1);
        mahiLeaf(ctx, lx, ly, step * leaf, sx, sy, 3, 2);
      }
      if (ox + step < W + step) scrollingVine(ctx, ox + step * 0.24, oy, ox + step * 0.76, oy, 4, 5, 1.5);
      if (oy + step < H + step) scrollingVine(ctx, ox, oy + step * 0.24, ox, oy + step * 0.76, 4, 5, 1.5);
      if (variant === 'leafdense') afshanFiller(ctx, Math.round(ox + step * 0.5), Math.round(oy + step * 0.5), 1, 2);
    }
  }
}

/* 2. LACHAK-TORANJ — scalloped Toranj, Sar-Toranj pendants, Lachak corners, Afshan/Shah Abbasi fill */
function genLachak(m, rng) {
  const { W, H } = m;
  fillField(m, 2);
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.22 + rng() * 0.07);
  // scalloped central Toranj: layered lobed silhouette
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * R * 0.82);
    const py = Math.round(cy + Math.sin(a) * R * 1.02);
    stepDiamond(ctx, px, py, Math.max(2, R * 0.13), Math.max(2, R * 0.13), 3);
  }
  stepDiamond(ctx, cx, cy, R, R * 1.22, 3);
  outlineDiamond(ctx, cx, cy, R * 0.88, R * 1.08, 4, 0.76);
  outlineDiamond(ctx, cx, cy, R * 0.60, R * 0.74, 2, 0.68);
  rosette(ctx, cx, cy, R * 0.42, 3, 5, 4);
  // Sar-Toranj pendants
  for (const s of [-1, 1]) {
    for (let k = 0; k < f(7); k++) {
      const rr = Math.max(1, (f(5) - k * 0.7) * 0.5);
      stepDiamond(ctx, cx, cy + s * (R * 1.22 + k * f(3.0)), rr, rr, k % 2 ? 4 : 3);
    }
  }
  // quarter-medallion Lachak corners + Shah Abbasi arabesques + Afshan fillers
  const L = Math.min(W, H) * 0.20;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 3, 4);
    palmette(ctx, Math.round((sx < 0 ? L : W - L) * 0.9 + (sx < 0 ? L * 0.6 : -L * 0.6)),
             Math.round((sy < 0 ? L : H - L) * 0.9 + (sy < 0 ? L * 0.55 : -L * 0.55)), L * 0.24, 4, 2);
  }
  const step = Math.max(10, Math.round(Math.min(W, H) / f(4)));
  for (let y = step; y < H - step; y += step) {
    for (let x = step; x < W - step; x += step) {
      if (Math.hypot(x - cx, y - cy) > R * 1.35 && Math.min(x, W - x, y, H - y) > L + 3) {
        afshanFiller(ctx, x, y, 1, 5);
      }
    }
  }
}

/* 3. TURKMEN / BOKHARA GUL — quartered serrated guls, trefoils, horns, Chemche */
function genGul(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['staggered', 'aligned', 'diagonal']);
  const interior = pick(rng, ['quartered', 'trefoil', 'horned']);
  const cols = Math.max(1, Math.round(W / f(42)));
  const rows = Math.max(1, Math.round(H / f(48)));
  const gw = W / cols, gh = H / rows;
  const R = Math.max(5, Math.min(gw, gh) * (0.34 + rng() * 0.07));
  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      let cx = gw * (c + 0.5);
      if (variant !== 'aligned') cx += (r % 2 ? gw / 2 : 0);
      if (variant === 'diagonal') cx += (c % 2 ? gw / 4 : 0);
      const cy = gh * (r + 0.5);
      octagon(ctx, cx, cy, R, 2, false);
      serratedDiamond(ctx, cx, cy, R * 0.92, 4, Math.max(3, Math.round(R / 3)));
      octagon(ctx, cx, cy, R * 0.74, 1, true, 0.78);
      // quartered subdivisions
      for (let a = -R * 0.65; a <= R * 0.65; a++) {
        ctx.set(Math.round(cx + a), Math.round(cy), 3);
        ctx.set(Math.round(cx), Math.round(cy + a), 3);
      }
      if (interior === 'quartered') {
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          stepDiamond(ctx, cx + sx * R * 0.34, cy + sy * R * 0.34, Math.max(1, R * 0.14), Math.max(1, R * 0.14), 2);
        }
      } else if (interior === 'trefoil') {
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          trefoil(ctx, cx + sx * R * 0.34, cy + sy * R * 0.34, R * 0.24, 2);
        }
      } else {
        for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
          hornMotif(ctx, cx + sx * R * 0.28, cy + sy * R * 0.28, R * 0.18, sx, sy, 2);
        }
      }
      stepDiamond(ctx, cx, cy, Math.max(1, R * 0.12), Math.max(1, R * 0.12), 5);
      // cardinal horn latches
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        hornMotif(ctx, cx + sx * R, cy + sy * R, R * 0.18, sx || 0.7, sy || 0.7, 5);
      }
    }
  }
  // Chemche secondary guls
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      chemcheGul(ctx, gw * (c + 1), gh * (r + 1), Math.max(2, R * 0.26), 5, 2);
    }
  }
}

/* 4. BALUCHI / PRAYER RUG — stepped Mihrab, spandrels, Tree of Life, vases, latch hooks */
function genBaluchi(m, rng) {
  const { W, H } = m;
  fillField(m, 6);
  if (rng() < 0.45) {
    const aw = W * 0.64, ah = H * 0.74;
    mihrabArch(ctx, W / 2, H * 0.13, aw, ah, 2, 0, 5);
    mihrabArch(ctx, W / 2, H * 0.17, aw * 0.84, ah * 0.92, 4, 1, 3);
    const cx = W / 2, cy = H * 0.52;
    treeOfLife(ctx, cx, Math.round(H * 0.28), H * 0.42, 4, 3, 2);
    hookedDiamond(ctx, cx, cy, Math.min(W, H) * 0.12, 3, 2);
    // geometric vases at arch base
    for (const s of [-1, 1]) {
      const vx = Math.round(cx + s * W * 0.20), vy = Math.round(H * 0.76);
      stepDiamond(ctx, vx, vy, Math.max(2, W * 0.04), Math.max(3, H * 0.035), 3);
      stepDiamond(ctx, vx, vy - Math.round(H * 0.045), 1, 2, 5);
      hornMotif(ctx, vx + s * 2, vy - Math.round(H * 0.05), 3, s, -1, 2);
    }
    // geometric spandrels
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      hookedDiamond(ctx, cx + sx * W * 0.26, cy + sy * H * 0.26, Math.min(W, H) * 0.06, 3, 5);
      hornMotif(ctx, cx + sx * W * 0.34, cy + sy * H * 0.34, 4, sx, sy, 2);
    }
    return;
  }
  // repeating hooked-diamond & latch-hook lattice
  const step = Math.max(12, Math.round(Math.min(W, H) / f(3.6)));
  for (let r = 0, oy = step / 2; oy < H + step; oy += step, r++) {
    const off = r % 2 ? step / 2 : 0;
    for (let ox = step / 2 + off; ox < W + step; ox += step) {
      hookedDiamond(ctx, ox, oy, step * 0.30, 3, 2);
      serratedDiamond(ctx, ox, oy, step * 0.38, 5, 3);
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        hornMotif(ctx, ox + sx * step * 0.44, oy + sy * step * 0.44, step * 0.08, sx, sy, 2);
      }
    }
  }
}

/* 5. FILPAI — elephant-foot stepped medallions + horn latches + Chemche */
function genFilpai(m, rng) {
  const { W, H } = m;
  fillField(m, 1);
  const variant = pick(rng, ['aligned', 'staggered']);
  const cols = Math.max(1, Math.round(W / f(42)));
  const rows = Math.max(1, Math.round(H / f(42)));
  const gw = W / cols, gh = H / rows;
  const R = Math.max(4, Math.min(gw, gh) * (0.32 + rng() * 0.07));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = gw * (c + 0.5) + (variant === 'staggered' && r % 2 ? gw / 2 : 0);
      const cy = gh * (r + 0.5);
      steppedCross(ctx, cx, cy, R, Math.max(1, R * 0.38), 3);
      steppedCross(ctx, cx, cy, R * 0.64, Math.max(1, R * 0.24), 2);
      trefoil(ctx, cx, cy, R * 0.30, 0);
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        hornMotif(ctx, cx + sx * (R + 1), cy + sy * (R + 1), R * 0.22, sx || 0.7, sy || 0.7, 4);
      }
      if (r < rows - 1) {
        for (let yy = Math.round(cy + R + 2); yy < Math.round(cy + gh - R - 2); yy++) ctx.set(Math.round(cx), yy, 3);
      }
    }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    chemcheGul(ctx, gw * (c + 1), gh * (r + 1), Math.max(2, R * 0.20), 5, 2);
  }
}

/* 6. BOTEH — curved paisleys, hooked tips, floral/geometric interiors, rhythmic rows */
function genBoteh(m, rng) {
  const { W, H } = m;
  fillField(m, 2);
  const variant = pick(rng, ['floral', 'geometric']);
  const step = Math.max(14, Math.round(Math.min(W, H) / f(3.8)));
  for (let r = 0, oy = step / 2; oy < H + step; oy += step, r++) {
    const off = r % 2 ? step / 2 : 0;
    for (let ox = step / 2 + off; ox < W + step; ox += step) {
      const dir = (r + Math.round(ox / step)) % 2 ? 1 : -1;
      botehPrimitive(ctx, ox, oy, step * 0.34, dir, 3, 0, 4, variant);
      afshanFiller(ctx, Math.round(ox + dir * step * 0.42), Math.round(oy + step * 0.25), 1, 5);
    }
  }
}

/* 7. KILIM / HAZARAGI — slit tapestry diamonds, stepped medallions, serrated diamonds, mafrash stripes */
function genKilim(m, rng) {
  const { W, H } = m;
  fillField(m, 6);
  const mafrash = rng() < 0.5;
  let y = 0;
  while (y < H) {
    const band = Math.max(4, Math.round(H * (mafrash ? 0.035 + rng() * 0.04 : 0.06 + rng() * 0.09)));
    const c = Math.floor(rng() * 8);
    for (let yy = y; yy < Math.min(H, y + band); yy++) {
      for (let x = 0; x < W; x++) ctx.set(x, yy, c);
    }
    if (y + band < H) {
      const ac = (c + 3) % 8;
      for (let x = 0; x < W; x++) ctx.set(x, y + band, ac);
      // slit-tapestry diamonds along the stripe
      if (mafrash) {
        for (let x = band; x < W; x += band * 2) {
          stepDiamond(ctx, x, y + Math.round(band / 2), Math.max(1, band * 0.35), Math.max(1, band * 0.35), 2);
        }
      }
      y += 1;
    }
    y += band;
  }
  const n = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const cx = Math.floor(W * (0.15 + rng() * 0.7)), cy = Math.floor(H * (0.12 + rng() * 0.76));
    const r = Math.max(4, Math.min(W, H) * (0.07 + rng() * 0.06));
    stepDiamond(ctx, cx, cy, r, r, 1);
    serratedDiamond(ctx, cx, cy, r * 1.15, 3, 4);
    stepDiamond(ctx, cx, cy, r * 0.42, r * 0.42, 2);
  }
}

/* 8. GEOMETRIC LATTICE — serrated crosses & hooked nodes */
function genGeometric(m, rng) {
  const { W, H } = m;
  fillField(m, 6);
  const step = Math.max(12, Math.round(Math.min(W, H) / f(3.5)));
  const cross = pick(rng, ['plus', 'diagonal']);
  for (let oy = step / 2; oy < H + step; oy += step) {
    for (let ox = step / 2; ox < W + step; ox += step) {
      if (cross === 'plus') steppedCross(ctx, ox, oy, step * 0.20, Math.max(1, step * 0.06), 3);
      else serratedDiamond(ctx, ox, oy, step * 0.22, 3, 3);
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        hookedDiamond(ctx, ox + sx * step * 0.32, oy + sy * step * 0.32, step * 0.10, 2, 5);
      }
    }
  }
}

/* 9. MODERN ABSTRACT — layered waves + anchored rosettes */
function genModern(m, rng) {
  const { W, H } = m;
  const A1 = 0.4 + rng() * 0.5, A2 = 0.3 + rng() * 0.4, A3 = 0.2 + rng() * 0.3;
  const k1 = 2 / Math.max(W, H), k2 = 5 / Math.max(W, H), k3 = 9 / Math.max(W, H);
  const ph1 = rng() * 6.28, ph2 = rng() * 6.28, ph3 = rng() * 6.28;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = (A1 * Math.sin(x * k1 * 6.28 + y * k1 * 3 + ph1) +
               A2 * Math.sin(x * k2 * 6.28 - y * k2 * 2.4 + ph2) +
               A3 * Math.sin(x * k3 * 4 + y * k3 * 5.2 + ph3)) / (A1 + A2 + A3);
    ctx.set(x, y, Math.min(7, Math.max(0, Math.floor((v + 1) / 2 * 8))));
  }
  const n = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const cx = Math.floor(W * (0.2 + rng() * 0.6));
    const cy = Math.floor(H * (0.15 + rng() * 0.7));
    const r = Math.max(3, Math.min(W, H) * (0.06 + rng() * 0.09));
    rosette(ctx, cx, cy, r * 0.7, 1, 2, 6);
  }
}

/* 10. BAM (gradient mist) */
function genBam(m, rng) {
  const { W, H } = m;
  const ang = rng() * Math.PI, dx = Math.cos(ang), dy = Math.sin(ang);
  const proj = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) proj.push(x * dx + y * dy);
  const lo = Math.min(...proj), hi = Math.max(...proj);
  const stops = [];
  const nStops = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < nStops; i++) stops.push(Math.floor(rng() * 8));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = ((x * dx + y * dy) - lo) / (hi - lo);
    ctx.set(x, y, stops[Math.min(nStops - 1, Math.floor(t * nStops))]);
  }
  const bw = Math.max(2, Math.round(Math.min(W, H) * 0.08));
  const bStart = lo + (hi - lo) * (0.3 + rng() * 0.4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = x * dx + y * dy;
    if (p >= bStart && p < bStart + bw) ctx.set(x, y, 2);
  }
}

/* 11. MODERN FLORAL — stems, palmettes, arabesque fillers */
function genFloral(m, rng) {
  const { W, H } = m;
  fillField(m, 5);
  const n = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const sx = Math.floor(W * (0.12 + rng() * 0.76));
    const sy = Math.floor(H * (0.2 + rng() * 0.7));
    const tipY = sy - Math.round(H * (0.12 + rng() * 0.15));
    const bend = Math.round((rng() - 0.5) * W * 0.08);
    scrollingVine(ctx, sx, sy, sx + bend, tipY, 4, 2, 2);
    palmette(ctx, sx + bend, tipY, Math.max(3, Math.min(W, H) * 0.06), 3, 2);
    for (const s of [-1, 1]) mahiLeaf(ctx, sx + s * 2, Math.round(sy - H * 0.06), 2, s, -1, 4, 3);
  }
}

const GENERATORS = {
  gul: genGul, filpai: genFilpai, boteh: genBoteh, lachak: genLachak,
  herati: genHerati, baluchi: genBaluchi, geometric: genGeometric,
  modern: genModern, kilim: genKilim, bam: genBam, floral: genFloral,
};
