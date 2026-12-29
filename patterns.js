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

/* Stepped Mihrab (prayer arch) silhouette: a fine pointed ogee-curved arch
   with micro-stepped shoulders so it stays crisp at high preview resolution. */
function mihrabArch(ctx, cx, y0, width, height, c, fillC, stepC) {
  const half = Math.max(3, Math.round(width / 2));
  const apex = Math.max(2, Math.round(height * 0.46));
  const H = Math.round(height);
  const stair = Math.max(1, Math.round(Math.max(2, half) / 46));
  for (let y = 0; y < H; y++) {
    let hw;
    if (y < apex) {
      const t = y / apex;
      const curve = Math.pow(t, 0.62);
      hw = Math.max(2, Math.round((half * (0.14 + 0.86 * curve)) / stair) * stair);
    } else hw = half;
    const py = Math.round(y0 + y);
    for (let dx = -hw; dx <= hw; dx++) {
      const edge = Math.abs(dx) >= hw - 1 || y < 2;
      if (edge) ctx.set(cx + dx, py, c);
      else if (fillC != null) ctx.set(cx + dx, py, fillC);
      if (stepC != null && y > 4 && Math.abs(dx) === hw - Math.max(2, Math.round(half * 0.10)) &&
          (y % Math.max(5, Math.round(H / 16)) === 0)) {
        ctx.set(cx + dx, py, stepC);
      }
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

/* ================= heritage motif primitives (12 traditions) ================= */

/* Eight-pointed star (Rub el Hizb): union of two squares of equal radius. */
function star8(ctx, cx, cy, r, outerC, innerC, hollow) {
  const R = Math.max(2, Math.round(r));
  const s = R * 0.7071;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      const ax = Math.abs(dx), ay = Math.abs(dy);
      const inStar = (ax <= s && ay <= s) || (ax + ay <= R);
      if (!inStar) continue;
      let c = outerC;
      if (hollow != null) {
        const si = s * 0.58;
        if ((ax <= si && ay <= si) || (ax + ay <= R * 0.58)) c = (innerC != null ? innerC : outerC);
      }
      ctx.set(cx + dx, cy + dy, c);
    }
  }
}

/* Scalloped medallion / spandrel body used by Herati Lachak-Toranj and Mazar silk. */
function scallopedFill(ctx, cx, cy, rx, ry, c, lobes) {
  const n = lobes || 16;
  const ix = Math.abs(rx), iy = Math.abs(ry);
  stepDiamond(ctx, cx, cy, ix * 0.82, iy * 0.90, c);
  const lr = Math.max(1, Math.min(ix, iy) * (n >= 16 ? 0.17 : 0.20));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * ix * 0.86);
    const py = Math.round(cy + Math.sin(a) * iy * 0.90);
    stepDiamond(ctx, px, py, lr, lr * 1.06, c);
  }
}

/* Stylized cypress tree — Khal Mohammadi field columns. */
function cypress(ctx, cx, baseY, h, c1, c2) {
  const H = Math.max(4, Math.round(h));
  const X = Math.round(cx), BY = Math.round(baseY);
  for (let i = 0; i < H; i++) {
    const t = i / H;
    const y = BY - i;
    const half = Math.max(1, Math.round(Math.sin(Math.pow(t, 0.75) * Math.PI) * H * 0.17 + 0.5));
    for (let dx = -half; dx <= half; dx++) ctx.set(X + dx, y, Math.abs(dx) === half ? c2 : c1);
  }
  ctx.set(X, BY - H - 2, c2);
  ctx.set(X, BY - H - 1, c2);
}

/* Flatweave triangular zigzag band. */
function zigzagBand(ctx, y0, h, W, c, toothW) {
  if (!(h > 0)) return;
  const tw = Math.max(2, Math.round(toothW));
  for (let x = 0; x < W; x++) {
    const phase = (x % (tw * 2)) / tw;
    const tri = phase <= 1 ? phase : 2 - phase;
    const rows = Math.round(tri * h);
    for (let dy = 0; dy < rows; dy++) ctx.set(x, y0 + dy, c);
  }
}

/* Solid triangle primitive (Maimana interlocking triangles). dir > 0 opens downward. */
function filledTriangle(ctx, cx, cy, half, dir, c) {
  const h = Math.max(1, Math.round(half));
  const X = Math.round(cx), Y = Math.round(cy);
  for (let dy = 0; dy <= h; dy++) {
    const w = dir > 0 ? dy : (h - dy);
    for (let dx = -w; dx <= w; dx++) ctx.set(X + dx, Y + dy, c);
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

/* 1. HERATI (Mahi-dar-Ham) — Herat Lachak-Toranj: scalloped Toranj medallion,
   Lachak corners and Sar-Toranj pendants over a Herati fish-leaf vine lattice. */
function genHerati(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['classic', 'leafdense', 'diagonal']);
  const pitch = pick(rng, [1, 1.12, 0.92]);
  const step = Math.max(12, Math.round(Math.min(W, H) / f(4.8) * pitch));
  const leaf = variant === 'leafdense' ? 0.17 : 0.15;
  // Herati (Mahi-dar-Ham) lattice across the field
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
  // Scalloped Toranj medallion + Sar-Toranj pendants + Lachak spandrels
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.24 + rng() * 0.035);
  scallopedFill(ctx, cx, cy, R * 1.14, R * 1.24, 0, 18);       // halo clears lattice beneath
  scallopedFill(ctx, cx, cy, R, R * 1.10, 3, 18);              // madder body
  outlineDiamond(ctx, cx, cy, R * 0.84, R * 0.96, 2, 0.86);     // ivory ring
  scallopedFill(ctx, cx, cy, R * 0.56, R * 0.66, 6, 14);       // deep-madder inner
  outlineDiamond(ctx, cx, cy, R * 0.40, R * 0.46, 4, 0.72);     // turquoise inner ring
  rosette(ctx, cx, cy, Math.max(2, R * 0.30), 2, 3, 4);
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const rr = Math.max(1, R * 0.16 - k * Math.max(0.8, R * 0.026));
      stepDiamond(ctx, cx, cy + s * (R * 1.18 + k * Math.max(2, R * 0.075)), rr * 1.15, rr * 1.15, k % 2 ? 2 : 3);
    }
  }
  const L = Math.min(W, H) * 0.21;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 3, 2);
    const px = sx < 0 ? L * 0.56 : W - L * 0.56;
    const py = sy < 0 ? L * 0.56 : H - L * 0.56;
    rosette(ctx, Math.round(px), Math.round(py), Math.max(2, L * 0.12), 4, 2, 3);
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

/* 4. BALUCHI / PRAYER RUG — architectural Mihrab arch at the apex, Tree of Life,
   geometric lozenges and protective symbols (always mihrab-framed). */
function genBaluchi(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['classic', 'double', 'lattice']);
  const cx = W / 2;
  const aw = W * (0.66 + rng() * 0.06), ah = H * 0.72;
  const y0 = H * 0.11;
  // Layered solid Mihrab arch: ivory outer frame → slate band → camel-rimmed aubergine sanctuary
  mihrabArch(ctx, cx, y0, aw, ah, 2, 2, null);
  mihrabArch(ctx, cx, y0 + H * 0.018, aw * 0.93, ah * 0.96, 4, 4, null);
  mihrabArch(ctx, cx, y0 + H * 0.045, aw * 0.85, ah * 0.91, 7, 1, null);
  const iy0 = y0 + H * 0.045, ih = ah * 0.91;
  const baseY = Math.round(iy0 + ih * 0.70);
  // Prayer-rug base bar
  const halfBar = Math.round(aw * 0.34);
  for (let x = Math.round(cx - halfBar); x <= Math.round(cx + halfBar); x++) {
    ctx.set(x, baseY, 2);
    ctx.set(x, baseY + 1, 3);
    if (x % 12 === 0) ctx.set(x, baseY - 1, 7);
  }
  // Hanging apex star (protective symbol)
  star8(ctx, cx, Math.round(y0 + H * 0.095), Math.max(2, Math.min(W, H) * 0.035), 7, 3, true);
  // Tree of Life rising within the arch
  const treeTop = Math.round(iy0 + ih * 0.14);
  const treeH = Math.max(10, Math.round(ih * 0.46));
  treeOfLife(ctx, cx, treeTop, treeH, 3, 2, 7);
  // Geometric lozenges flanking the tree
  for (const s of [-1, 1]) {
    const lx = Math.round(cx + s * aw * 0.24), ly = Math.round(iy0 + ih * 0.52);
    hookedDiamond(ctx, lx, ly, Math.min(W, H) * 0.07, 3, 2);
    stepDiamond(ctx, lx, ly, Math.min(W, H) * 0.026, Math.min(W, H) * 0.026, 5);
    hornMotif(ctx, lx + s * 2, ly - Math.round(ih * 0.08), Math.max(2, Math.min(W, H) * 0.022), s, -1, 2);
  }
  // Geometric vases at the arch base
  for (const s of [-1, 1]) {
    const vx = Math.round(cx + s * aw * 0.26), vy = Math.round(iy0 + ih * 0.86);
    stepDiamond(ctx, vx, vy, Math.max(2, W * 0.028), Math.max(3, H * 0.024), 3);
    stepDiamond(ctx, vx, vy - Math.round(H * 0.03), 1, 2, 2);
    hornMotif(ctx, vx + s * 2, vy - Math.round(H * 0.038), 3, s, -1, 7);
  }
  if (variant === 'double') {
    // flanking smaller prayer arches in the field margins
    for (const s of [-1, 1]) {
      mihrabArch(ctx, Math.round(cx + s * aw * 0.56), Math.round(y0 + ah * 0.56), aw * 0.20, ah * 0.26, 2, 0, null);
      stepDiamond(ctx, Math.round(cx + s * aw * 0.56), Math.round(y0 + ah * 0.70), 2, 2, 3);
    }
  } else if (variant === 'lattice') {
    // woven geometric lozenge grid in the outer field
    const st = Math.max(10, Math.round(Math.min(W, H) / 6.5));
    for (let yy = Math.round(y0 + ah * 0.10); yy < Math.round(y0 + ah * 0.94); yy += st) {
      for (let xx = Math.round(W * 0.08); xx < Math.round(W * 0.93); xx += st) {
        if (Math.abs(xx - cx) < aw * 0.43 && yy > y0 + ah * 0.10) continue;
        hookedDiamond(ctx, xx, yy, st * 0.22, 3, 2);
      }
    }
  }
  // Geometric spandrels + protective symbols at the four corners
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = Math.round(cx + sx * aw * 0.50);
    const py = sy < 0 ? Math.round(y0 + ah * 0.09) : Math.round(y0 + ah * 0.92);
    hookedDiamond(ctx, px, py, Math.min(W, H) * 0.052, 3, 2);
    hornMotif(ctx, px - sx * Math.round(W * 0.04), py, Math.max(2, Math.min(W, H) * 0.03), sx, sy, 4);
  }
  // protective side latch motifs outside the arch
  for (let y = Math.round(y0 + ah * 0.28); y < Math.round(y0 + ah * 0.86); y += Math.max(6, Math.round(H * 0.048))) {
    for (const s of [-1, 1]) {
      const hx = Math.round(cx + s * aw * 0.62), hy = y;
      ctx.set(hx, hy, 4); ctx.set(hx + s, hy, 4); ctx.set(hx + s, hy + 1, 4);
      stepDiamond(ctx, Math.round(cx + s * aw * 0.56), y + 2, 1.4, 1.4, 3);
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

/* ================= 10 ADDITIONAL DOCUMENTED TRADITION GENERATORS ================= */

/* 12. KHAL MOHAMMADI — columns of elephant-foot octagonal guls, stylized cypress, eight-pointed stars */
function genKhalMohammadi(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const cols = Math.max(2, Math.round(W / f(38)));
  const rows = Math.max(2, Math.round(H / f(42)));
  const gw = W / cols, gh = H / rows;
  const R = Math.max(4, Math.min(gw, gh) * (0.30 + rng() * 0.04));
  // vertical structural stripes between gul columns
  for (let c = 0; c <= cols; c++) {
    const x = Math.round(c * gw);
    for (let y = 0; y < H; y++) { ctx.set(x, y, 6); if (x + 1 < W) ctx.set(x + 1, y, 5); }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = gw * (c + 0.5), cy = gh * (r + 0.5);
      if (cx - R * 1.2 < 0 || cx + R * 1.2 > W) {
        octagon(ctx, cx, cy, R, 1, false);
        octagon(ctx, cx, cy, R * 0.80, 2, true, 0.72);
      }
      // elephant-foot octagonal gul (Fil-Pai) with stepped skirt
      octagon(ctx, cx, cy, R * 1.05, 6, false);
      octagon(ctx, cx, cy, R, 2, false);
      octagon(ctx, cx, cy, R * 0.86, 1, false);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        rosette(ctx, cx + sx * R * 0.30, cy + sy * R * 0.30, Math.max(1.5, R * 0.12), 4, 2, 3);
        stepDiamond(ctx, cx + sx * R * 0.56, cy + sy * R * 0.56, Math.max(1, R * 0.085), Math.max(1, R * 0.085), 3);
      }
      star8(ctx, cx, cy, R * 0.34, 3, 2, true);
      stepDiamond(ctx, cx, cy, Math.max(1, R * 0.10), Math.max(1, R * 0.10), 4);
      // elephant-foot stepped latches on the four cardinal sides
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const hx = Math.round(cx + sx * R * 1.14), hy = Math.round(cy + sy * R * 1.14);
        const k = Math.max(1, Math.round(R * 0.16));
        ctx.set(hx, hy, 2); ctx.set(hx + sy * k, hy + sx * k, 2);
        ctx.set(hx + sx * Math.round(R * 0.14), hy + sy * Math.round(R * 0.14), 5);
      }
      if (c < cols - 1) {
        const tx = Math.round((c + 1) * gw), ty = Math.round(cy + gh * 0.16);
        cypress(ctx, tx, ty, Math.min(gh * 0.58, R * 2.1), 4, 3);
      }
      if (r < rows - 1) {
        star8(ctx, Math.round((c + 0.5) * gw), Math.round((r + 1) * gh), Math.max(2, R * 0.19), 3, 4, true);
      }
    }
  }
}

/* 13. AQCHA & DAULATABAD TURKMEN — dense Tekke/Ersari octagon guls + cruciform stars */
function genAqcha(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const cols = Math.max(2, Math.round(W / f(30)));
  const rows = Math.max(2, Math.round(H / f(34)));
  const gw = W / cols, gh = H / rows;
  const R = Math.max(4, Math.min(gw, gh) * (0.30 + rng() * 0.035));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = gw * (c + 0.5), cy = gh * (r + 0.5);
      octagon(ctx, cx, cy, R * 1.06, 5, false);
      octagon(ctx, cx, cy, R, 2, false);
      octagon(ctx, cx, cy, R * 0.82, 1, false);
      octagon(ctx, cx, cy, R * 0.60, 3, false);
      octagon(ctx, cx, cy, R * 0.42, 2, true, 0.64);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        stepDiamond(ctx, cx + sx * R * 0.34, cy + sy * R * 0.34, Math.max(1, R * 0.10), Math.max(1, R * 0.10), 3);
        hornMotif(ctx, cx + sx * R * 0.52, cy + sy * R * 0.52, R * 0.14, sx, sy, 2);
      }
      stepDiamond(ctx, cx, cy, Math.max(1, R * 0.10), Math.max(1, R * 0.10), 7);
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = Math.max(1, Math.round(R * 0.18));
        const hx = Math.round(cx + sx * R * 1.12), hy = Math.round(cy + sy * R * 1.12);
        ctx.set(hx, hy, 2); ctx.set(hx + sy * k, hy + sx * k, 2);
      }
    }
  }
  // secondary cruciform stars at grid intersections
  for (let r = 1; r < rows; r++) {
    for (let c = 1; c < cols; c++) {
      const x = c * gw, y = r * gh, s = Math.max(2, R * 0.26);
      steppedCross(ctx, x, y, s, Math.max(1, s * 0.38), 2);
      stepDiamond(ctx, x, y, Math.max(1, s * 0.34), Math.max(1, s * 0.34), 3);
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        hornMotif(ctx, x + sx * s * 0.9, y + sy * s * 0.9, s * 0.5, sx, sy, 4);
      }
    }
  }
}

/* 14. CHOBI / ZIEGLER REVIVAL — open field, large Shah Abbasi palmettes, flowing arabesque vines */
function genChobi(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  // subtle lighter centre field keeps the composition open and airy
  stepDiamond(ctx, W / 2, H / 2, W * 0.44, H * 0.46, 7);
  const pts = [
    [W * 0.5, H * 0.5, 1.0],
    [W * 0.26, H * 0.25, 0.72], [W * 0.74, H * 0.25, 0.72],
    [W * 0.26, H * 0.75, 0.72], [W * 0.74, H * 0.75, 0.72],
    [W * 0.5, H * 0.17, 0.50], [W * 0.5, H * 0.83, 0.50],
  ];
  const baseR = Math.min(W, H) * (0.105 + rng() * 0.025);
  for (const [px, py, k] of pts) {
    const r = baseR * k * (0.9 + rng() * 0.2);
    for (const [qx, qy] of pts) {
      const dist = Math.hypot(px - qx, py - qy);
      if (!dist || dist > Math.min(W, H) * 0.42 || rng() < 0.35) continue;
      scrollingVine(ctx, px, py, qx, qy, 4, 3, Math.max(2, r * 0.22));
      const mx = (px + qx) / 2, my = (py + qy) / 2;
      mahiLeaf(ctx, mx, my, Math.max(2, r * 0.22), (qx - px) > 0 ? 1 : -1, 1, 5, 4);
    }
    palmette(ctx, px, py, r, 5, 3);
    palmette(ctx, px, py, r * 0.55, 4, 2);
    rosette(ctx, px, py, Math.max(2, r * 0.22), 5, 3, 4);
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      mahiLeaf(ctx, px + sx * r * 0.85, py + sy * r * 0.85, Math.max(2, r * 0.32), sx, sy, 5, 4);
      rosette(ctx, px + sx * r * 1.2, py, Math.max(1, r * 0.10), 3, 2);
    }
  }
  const buds = 10 + Math.floor(rng() * 6);
  for (let i = 0; i < buds; i++) {
    const bx = Math.round(W * (0.15 + rng() * 0.7)), by = Math.round(H * (0.12 + rng() * 0.76));
    afshanFiller(ctx, bx, by, Math.max(1, Math.min(W, H) * 0.006 + 1), 5);
  }
}

/* 15. MAIMANA KILIM — reversible slit-tapestry: bold stepped diamonds, interlocking triangles, hooked lattice */
function genMaimana(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  // flatwoven accent bands near field edges
  const bandH = Math.max(4, Math.round(H * 0.035));
  for (const y0 of [Math.round(H * 0.06), Math.round(H * 0.94 - bandH)]) {
    for (let y = y0; y < y0 + bandH; y++) for (let x = 0; x < W; x++) ctx.set(x, y, 1);
    zigzagBand(ctx, y0 + 2, Math.max(1, bandH - 3), W, 3, Math.max(4, Math.round(W / 28)));
  }
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.29 + rng() * 0.035);
  // central bold stepped-diamond medallion
  stepDiamond(ctx, cx, cy, R * 1.16, R * 1.16, 6);
  stepDiamond(ctx, cx, cy, R * 1.06, R * 1.06, 1);
  stepDiamond(ctx, cx, cy, R * 0.92, R * 0.92, 2);
  stepDiamond(ctx, cx, cy, R * 0.76, R * 0.76, 0);
  stepDiamond(ctx, cx, cy, R * 0.58, R * 0.58, 3);
  stepDiamond(ctx, cx, cy, R * 0.42, R * 0.42, 1);
  stepDiamond(ctx, cx, cy, R * 0.26, R * 0.26, 2);
  stepDiamond(ctx, cx, cy, R * 0.12, R * 0.12, 0);
  for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const hx = Math.round(cx + sx * R * 1.22), hy = Math.round(cy + sy * R * 1.22);
    const k = Math.max(1, Math.round(R * 0.12));
    ctx.set(hx, hy, 3); ctx.set(hx + sy * k, hy + sx * k, 3);
    ctx.set(hx + sx * Math.round(R * 0.10), hy + sy * Math.round(R * 0.10), 2);
  }
  // smaller stepped diamonds in the four quadrants
  const sr = R * 0.40;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const qx = cx + sx * (W * 0.31), qy = cy + sy * (H * 0.30);
    serratedDiamond(ctx, qx, qy, sr * 1.22, 2, 3);
    stepDiamond(ctx, qx, qy, sr * 1.10, sr * 1.10, 1);
    stepDiamond(ctx, qx, qy, sr * 0.86, sr * 0.86, 3);
    stepDiamond(ctx, qx, qy, sr * 0.60, sr * 0.60, 0);
    stepDiamond(ctx, qx, qy, sr * 0.34, sr * 0.34, 2);
  }
  // interlocking triangles along upper and lower field
  const tri = Math.max(3, Math.round(Math.min(W, H) * 0.04));
  for (let i = 0; i < 6; i++) {
    const tx = Math.round(W * (0.16 + i * 0.136));
    for (const ty of [Math.round(H * 0.20), Math.round(H * 0.82)]) {
      if (Math.hypot(tx - cx, ty - cy) < R * 1.14) continue;
      filledTriangle(ctx, tx, ty, tri, i % 2 ? 1 : -1, i % 2 ? 3 : 2);
      filledTriangle(ctx, tx, ty + (i % 2 ? tri : -tri), tri * 0.7, i % 2 ? -1 : 1, 1);
    }
  }
  // hooked lattice dots in the open corners
  const hs = Math.max(6, Math.round(Math.min(W, H) * 0.05));
  for (let yy = Math.round(H * 0.16); yy < H * 0.86; yy += hs * 2) {
    for (let xx = Math.round(W * 0.10); xx < W * 0.92; xx += hs * 2) {
      if (Math.hypot(xx - cx, yy - cy) < R * 1.24) continue;
      if (Math.min(Math.abs(xx - cx) / (W * 0.31), Math.abs(yy - cy) / (H * 0.30)) < 1.2) continue;
      stepDiamond(ctx, xx, yy, 1.5, 1.5, 2);
    }
  }
}

/* 16. HAZARAGI & BAMIYAN HIGHLAND — mist bands, bold tribal bands, mountain-diamond medallions */
function genHazaragi(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  // mist-veiled horizontal tonal bands
  for (let i = 0; i < 7; i++) {
    const y0 = Math.floor(H * (0.10 + i * 0.115));
    const bh = Math.max(2, Math.round(H * (0.025 + rng() * 0.03)));
    for (let y = y0; y < Math.min(H, y0 + bh); y++) {
      for (let x = 0; x < W; x++) if ((x + y * 2) % 17 !== 0) ctx.set(x, y, i % 2 ? 4 : 7);
    }
  }
  // bold tribal bands near top and bottom
  for (const by of [Math.round(H * 0.075), Math.round(H * 0.885)]) {
    const bh = Math.max(5, Math.round(H * 0.045));
    for (let y = by; y < by + bh; y++) for (let x = 0; x < W; x++) ctx.set(x, y, 1);
    zigzagBand(ctx, by + 2, Math.max(1, bh - 3), W, 2, Math.max(5, Math.round(W / 26)));
    for (let x = 0; x < W; x++) { ctx.set(x, by, 2); ctx.set(x, by + bh - 1, 2); }
    for (let x = Math.round(W / 16); x < W; x += Math.max(12, Math.round(W / 12))) {
      stepDiamond(ctx, x, by + Math.floor(bh / 2), Math.max(1, bh * 0.28), Math.max(1, bh * 0.28), 3);
    }
  }
  // mountain-diamond medallion helper
  const medallion = (cx, cy, R) => {
    stepDiamond(ctx, cx, cy, R * 1.12, R * 1.12, 1);
    stepDiamond(ctx, cx, cy, R, R, 7);
    stepDiamond(ctx, cx, cy, R * 0.82, R * 0.82, 3);
    stepDiamond(ctx, cx, cy, R * 0.64, R * 0.64, 0);
    stepDiamond(ctx, cx, cy, R * 0.46, R * 0.46, 2);
    stepDiamond(ctx, cx, cy, R * 0.28, R * 0.28, 1);
    stepDiamond(ctx, cx, cy, R * 0.12, R * 0.12, 7);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const px = cx + s * R * (0.52 - k * 0.16), py = cy - R * (0.55 + k * 0.16);
        stepDiamond(ctx, px, py, Math.max(2, R * 0.12), Math.max(2, R * 0.18), k % 2 ? 2 : 3);
      }
    }
  };
  const R = Math.min(W, H) * 0.25;
  medallion(W / 2, H * 0.50, R);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const mx = W / 2 + sx * W * 0.28, my = H * 0.50 + sy * H * 0.25;
    if (mx > R * 0.45 && mx < W - R * 0.45) medallion(mx, my, R * 0.40);
  }
  // small protective stepped diamonds in the gaps
  const st = Math.max(10, Math.round(Math.min(W, H) / 9));
  for (let yy = Math.round(H * 0.22); yy < H * 0.82; yy += st * 1.4) {
    for (let xx = st; xx < W - st / 2; xx += st * 1.6) {
      if (Math.hypot(xx - W / 2, yy - H * 0.5) < R * 1.15) continue;
      hookedDiamond(ctx, xx, yy, st * 0.20, 3, 2);
    }
  }
}

/* 17. QARQIN & ANDKHOY SOUMAK / SUZANI — weft-wrapped texture, stepped medallions, boteh clusters */
function genSoumak(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  // weft-wrapped soumak stitch texture (subtle horizontal brocade)
  const stitch = Math.max(2, Math.round(H / 110));
  for (let y = 0; y < H; y += stitch * 2) {
    for (let x = 0; x < W; x++) {
      if ((x + y) % 5 === 0) continue;
      if ((x + y * 3) % 3 === 0) ctx.set(x, y, 6);
    }
  }
  for (let i = 0; i < 5; i++) {
    const y0 = Math.floor(H * (0.14 + i * 0.17));
    for (let y = y0; y < y0 + Math.max(1, Math.round(H * 0.008)); y++) for (let x = 0; x < W; x++) ctx.set(x, y, 6);
  }
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.22 + rng() * 0.035);
  // central stepped medallion
  stepDiamond(ctx, cx, cy, R * 1.14, R * 1.14, 2);
  stepDiamond(ctx, cx, cy, R, R, 6);
  stepDiamond(ctx, cx, cy, R * 0.86, R * 0.86, 1);
  stepDiamond(ctx, cx, cy, R * 0.68, R * 0.68, 3);
  stepDiamond(ctx, cx, cy, R * 0.50, R * 0.50, 2);
  stepDiamond(ctx, cx, cy, R * 0.32, R * 0.32, 4);
  stepDiamond(ctx, cx, cy, R * 0.16, R * 0.16, 1);
  for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    hornMotif(ctx, cx + sx * R * 0.86, cy + sy * R * 0.86, R * 0.14, sx || 0.7, sy || 0.7, 2);
  }
  // boteh (paisley) clusters in the four field quadrants
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const bx = cx + sx * W * 0.275, by = cy + sy * H * 0.275;
    botehPrimitive(ctx, bx, by, Math.min(W, H) * 0.095, sx, 2, 3, 1, 'floral');
    const bx2 = bx - sx * W * 0.085, by2 = by + sy * H * 0.085;
    if (bx2 > 6 && bx2 < W - 6 && by2 > 6 && by2 < H - 6) {
      botehPrimitive(ctx, bx2, by2, Math.min(W, H) * 0.07, -sx, 2, 4, 3, 'geometric');
    }
  }
  // side stepped medallions
  for (const sx of [-1, 1]) {
    const mx = cx + sx * W * 0.33, my = cy;
    stepDiamond(ctx, mx, my, R * 0.34, R * 0.34, 4);
    stepDiamond(ctx, mx, my, R * 0.24, R * 0.24, 2);
    stepDiamond(ctx, mx, my, R * 0.13, R * 0.13, 3);
  }
  // protective geometric hooks around interior edge
  const edge = Math.max(8, Math.round(Math.min(W, H) * 0.085));
  for (let x = edge; x < W - edge; x += Math.max(10, Math.round(W / 9))) {
    hornMotif(ctx, x, edge, Math.min(W, H) * 0.03, 1, 1, 2);
    hornMotif(ctx, x, H - edge, Math.min(W, H) * 0.03, 1, -1, 2);
    stepDiamond(ctx, x, edge + 4, 1.5, 1.5, 4);
    stepDiamond(ctx, x, H - edge - 4, 1.5, 1.5, 4);
  }
}

/* 18. BADAKHSHAN & PANJSHIR HIGHLAND — geometric stars, stepped medallions, thick mountain wool */
function genBadakhshan(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.26 + rng() * 0.035);
  const st = Math.max(14, Math.round(Math.min(W, H) / f(5.2)));
  for (let r = 0, oy = st / 2; oy < H + st; oy += st, r++) {
    const off = (r % 2) ? st / 2 : 0;
    for (let ox = st / 2 + off; ox < W + st; ox += st) {
      if (Math.hypot(ox - cx, (oy - cy) * 0.9) < R * 1.02) continue;
      outlineDiamond(ctx, ox, oy, st * 0.34, st * 0.34, 5, 0.8);
      star8(ctx, ox, oy, st * 0.22, 2, 5, true);
      stepDiamond(ctx, ox, oy, 1.2, 1.2, 3);
    }
  }
  star8(ctx, cx, cy, R * 1.02, 3, 1, true);
  stepDiamond(ctx, cx, cy, R * 0.76, R * 0.76, 2);
  outlineDiamond(ctx, cx, cy, R * 0.68, R * 0.68, 1, 0.8);
  stepDiamond(ctx, cx, cy, R * 0.52, R * 0.52, 4);
  outlineDiamond(ctx, cx, cy, R * 0.42, R * 0.42, 2, 0.76);
  star8(ctx, cx, cy, R * 0.30, 2, 3, true);
  stepDiamond(ctx, cx, cy, R * 0.10, R * 0.10, 3);
  const L = Math.min(W, H) * 0.19;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 2, 3);
    const px = sx < 0 ? L * 0.52 : W - L * 0.52;
    const py = sy < 0 ? L * 0.52 : H - L * 0.52;
    star8(ctx, Math.round(px), Math.round(py), Math.max(2, L * 0.15), 3, 5, true);
  }
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const px = cx + dx * R * 1.28, py = cy + dy * R * 1.28;
    outlineDiamond(ctx, px, py, R * 0.16, R * 0.16, 3, 0.75);
    stepDiamond(ctx, px, py, R * 0.11, R * 0.11, 2);
  }
}

/* 19. MAMLUK GEOMETRIC REVIVAL — kaleidoscopic eight-pointed star & octagon frames, micro-botanicals */
function genMamluk(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.30 + rng() * 0.03);
  // concentric octagon frame system
  octagon(ctx, cx, cy, R * 1.28, 1, false);
  octagon(ctx, cx, cy, R * 1.18, 2, false);
  octagon(ctx, cx, cy, R * 1.08, 0, false);
  octagon(ctx, cx, cy, R * 0.98, 6, false);
  octagon(ctx, cx, cy, R * 0.88, 2, true, 0.93);
  octagon(ctx, cx, cy, R * 0.74, 3, false);
  octagon(ctx, cx, cy, R * 0.62, 2, false);
  octagon(ctx, cx, cy, R * 0.52, 0, false);
  // kaleidoscopic central eight-pointed star
  star8(ctx, cx, cy, R * 0.56, 2, 3, true);
  star8(ctx, cx, cy, R * 0.40, 4, 0, true);
  star8(ctx, cx, cy, R * 0.26, 2, 1, true);
  stepDiamond(ctx, cx, cy, Math.max(1, R * 0.08), Math.max(1, R * 0.08), 2);
  // small diagonal rosettes on the octagon shoulders
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const kx = cx + sx * R * 0.97, ky = cy + sy * R * 0.97;
    stepDiamond(ctx, kx, ky, R * 0.16, R * 0.16, 4);
    stepDiamond(ctx, kx, ky, R * 0.10, R * 0.10, 1);
    rosette(ctx, kx, ky, Math.max(1.5, R * 0.05), 2, 3);
  }
  // corner geometric panels + botanical micro-motifs
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = cx + sx * (W * 0.34), py = cy + sy * (H * 0.34);
    outlineDiamond(ctx, px, py, R * 0.42, R * 0.42, 2, 0.86);
    outlineDiamond(ctx, px, py, R * 0.30, R * 0.30, 3, 0.78);
    stepDiamond(ctx, px, py, R * 0.14, R * 0.14, 4);
    rosette(ctx, px, py, Math.max(1.5, R * 0.08), 2, 4, 3);
    for (let k = 1; k <= 2; k++) {
      const mx = cx + sx * (R * 1.34 + k * R * 0.16), my = cy + sy * (R * 1.30 + k * R * 0.16);
      if (mx < 4 || mx > W - 4 || my < 4 || my > H - 4) continue;
      palmette(ctx, mx, my, Math.max(2, R * 0.075), 2, 3);
    }
  }
  // micro botanical medallions in edge-mid panels
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const px = cx + dx * R * 1.55, py = cy + dy * R * 1.55;
    if (px > 8 && px < W - 8 && py > 8 && py < H - 8) {
      outlineDiamond(ctx, px, py, R * 0.22, R * 0.22, 2, 0.82);
      rosette(ctx, px, py, Math.max(1.5, R * 0.08), 3, 4, 2);
      for (const s of [-1, 1]) {
        const bx = px + (dx ? 0 : s * R * 0.30), by = py + (dy ? 0 : s * R * 0.30);
        afshanFiller(ctx, bx, by, Math.max(1, R * 0.045), 4);
      }
    }
  }
}

/* 20. KANDAHARI & SOUTHERN TRIBAL — bold geometric medallions, repeating diamond lattice, hooked latches */
function genKandahari(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.29 + rng() * 0.03);
  // repeating diamond lattice across the field
  const st = Math.max(14, Math.round(Math.min(W, H) / f(4.4)));
  for (let r = 0, oy = st / 2; oy < H + st; oy += st, r++) {
    const off = (r % 2) ? st / 2 : 0;
    for (let ox = st / 2 + off; ox < W + st; ox += st) {
      if (Math.hypot(ox - cx, (oy - cy) * 0.95) < R * 1.06) continue;
      stepDiamond(ctx, ox, oy, st * 0.32, st * 0.32, 1);
      outlineDiamond(ctx, ox, oy, st * 0.28, st * 0.28, 2, 0.62);
      stepDiamond(ctx, ox, oy, st * 0.14, st * 0.14, 3);
      hookedDiamond(ctx, ox, oy, st * 0.40, 2, 4);
    }
  }
  // bold central stepped-diamond medallion
  stepDiamond(ctx, cx, cy, R * 1.14, R * 1.14, 6);
  stepDiamond(ctx, cx, cy, R * 1.04, R * 1.04, 1);
  stepDiamond(ctx, cx, cy, R * 0.90, R * 0.90, 2);
  stepDiamond(ctx, cx, cy, R * 0.76, R * 0.76, 0);
  outlineDiamond(ctx, cx, cy, R * 0.68, R * 0.68, 1, 0.82);
  stepDiamond(ctx, cx, cy, R * 0.52, R * 0.52, 3);
  stepDiamond(ctx, cx, cy, R * 0.38, R * 0.38, 1);
  stepDiamond(ctx, cx, cy, R * 0.24, R * 0.24, 2);
  stepDiamond(ctx, cx, cy, R * 0.10, R * 0.10, 0);
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    hornMotif(ctx, cx + sx * R * 0.48, cy + sy * R * 0.48, R * 0.12, sx, sy, 3);
  }
  // cardinal hooked pendants
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const px = cx + dx * R * 1.20, py = cy + dy * R * 1.20;
    hookedDiamond(ctx, px, py, R * 0.13, 2, 3);
    stepDiamond(ctx, px, py, R * 0.05, R * 0.05, 4);
  }
  // corner hooked diamonds + stepped corner blocks
  const tri = Math.max(5, Math.round(Math.min(W, H) * 0.06));
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = cx + sx * W * 0.33, py = cy + sy * H * 0.31;
    serratedDiamond(ctx, px, py, R * 0.26, 1, 3);
    hookedDiamond(ctx, px, py, R * 0.20, 3, 2);
    stepDiamond(ctx, px, py, R * 0.09, R * 0.09, 2);
    const qx = sx < 0 ? tri + 4 : W - tri - 4, qy = sy < 0 ? tri + 4 : H - tri - 4;
    stepDiamond(ctx, qx, qy, tri, tri, 1);
    stepDiamond(ctx, qx, qy, tri * 0.7, tri * 0.7, 3);
    stepDiamond(ctx, qx, qy, tri * 0.4, tri * 0.4, 2);
  }
}

/* 21. MAZAR-I-SHARIF PURE SILK & FINE KURK — curvilinear floral arabesques, intricate Lachak-Toranj */
function genMazarSilk(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const cx = W / 2, cy = H / 2;
  // fine curvilinear arabesque trellis across the field
  const st = Math.max(22, Math.round(Math.min(W, H) / f(3.0)));
  for (let r = 0, oy = st / 2; oy < H + st; oy += st, r++) {
    const off = (r % 2) ? st / 2 : 0;
    for (let ox = st / 2 + off; ox < W + st; ox += st) {
      if (Math.hypot((ox - cx) / (W * 0.34), (oy - cy) / (H * 0.34)) < 0.95) continue;
      scrollingVine(ctx, ox, oy, ox + st * 0.5, oy + st * 0.22, 4, 7, Math.max(1, st * 0.06));
      scrollingVine(ctx, ox, oy, ox - st * 0.28, oy + st * 0.44, 3, 2, Math.max(1, st * 0.05));
      rosette(ctx, ox, oy, Math.max(2, st * 0.15), 2, 3, 4);
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        mahiLeaf(ctx, ox + sx * st * 0.26, oy + sy * st * 0.26, Math.max(2, st * 0.10), sx, sy, 4, 7);
        afshanFiller(ctx, ox + sx * st * 0.36, oy + sy * st * 0.10, 1, 3);
      }
    }
  }
  const R = Math.min(W, H) * (0.25 + rng() * 0.03);
  // intricate scalloped Lachak-Toranj medallion
  scallopedFill(ctx, cx, cy, R * 1.15, R * 1.24, 0, 20);
  scallopedFill(ctx, cx, cy, R * 1.03, R * 1.12, 3, 20);
  scallopedFill(ctx, cx, cy, R * 0.92, R * 1.00, 6, 20);
  outlineDiamond(ctx, cx, cy, R * 0.83, R * 0.91, 2, 0.90);
  scallopedFill(ctx, cx, cy, R * 0.70, R * 0.78, 1, 16);
  outlineDiamond(ctx, cx, cy, R * 0.56, R * 0.63, 3, 0.86);
  scallopedFill(ctx, cx, cy, R * 0.44, R * 0.50, 2, 14);
  outlineDiamond(ctx, cx, cy, R * 0.34, R * 0.39, 4, 0.78);
  rosette(ctx, cx, cy, Math.max(2, R * 0.28), 3, 1, 4);
  // inner floral ring
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * R * 0.76), py = Math.round(cy + Math.sin(a) * R * 0.86);
    rosette(ctx, px, py, Math.max(1.5, R * 0.075), 2, 3, 4);
  }
  // Sar-Toranj pendants
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const rr = Math.max(1, R * 0.16 - k * R * 0.022);
      const py = cy + s * (R * 1.10 + k * Math.max(2, R * 0.06));
      stepDiamond(ctx, cx, py, rr * 1.15, rr * 1.15, k % 2 ? 3 : 2);
      if (k % 2 === 0) afshanFiller(ctx, Math.round(cx), Math.round(py), 1, 4);
    }
  }
  // four Lachak spandrels
  const L = Math.min(W, H) * 0.22;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 3, 2);
    const px = sx < 0 ? L * 0.52 : W - L * 0.52;
    const py = sy < 0 ? L * 0.52 : H - L * 0.52;
    rosette(ctx, Math.round(px), Math.round(py), Math.max(2, L * 0.13), 1, 2, 3);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI + (sx < 0 ? 0 : Math.PI / 3);
      mahiLeaf(ctx, px + Math.cos(a) * L * 0.28, py + Math.sin(a) * L * 0.28, Math.max(2, L * 0.08),
               Math.cos(a) > 0 ? 1 : -1, Math.sin(a) > 0 ? 1 : -1, 4, 3);
    }
  }
  // fine kite pendants between medallion and corners
  for (const [dx, dy] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) {
    const px = cx + dx * R * 1.85, py = cy + dy * R * 1.85;
    if (px > 8 && px < W - 8 && py > 8 && py < H - 8) {
      outlineDiamond(ctx, px, py, R * 0.18, R * 0.18, 3, 0.8);
      rosette(ctx, px, py, Math.max(1.5, R * 0.06), 2, 1, 4);
    }
  }
}

const GENERATORS = {
  /* 12 documented Afghan traditions */
  herati: genHerati, khal_mohammadi: genKhalMohammadi, aqcha: genAqcha,
  chobi: genChobi, maimana: genMaimana, baluchi: genBaluchi,
  hazaragi: genHazaragi, soumak: genSoumak, badakhshan: genBadakhshan,
  mamluk: genMamluk, kandahari: genKandahari, mazar_silk: genMazarSilk,
  /* legacy studio motifs (kept for existing recipes & saved designs) */
  gul: genGul, filpai: genFilpai, boteh: genBoteh, lachak: genLachak,
  geometric: genGeometric, modern: genModern, kilim: genKilim, bam: genBam, floral: genFloral,
};
