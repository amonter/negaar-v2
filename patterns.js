/* NEGAAR Carpet AI — Museum-grade Afghan motif library.
   Every primitive paints into an exact W×H knot grid (1 cell = 1 physical knot).
   Motifs are derived only from documented styles, palettes and terminology in
   data/unified_dataset.json and ai/knowledge/knowledge_base.json.
   All geometry is deterministic from the seeded RNG passed to each generator.
*/
'use strict';

/* Engine metadata + localized dynamic description tokens for every generated design. */
function tagMeta(m, meta) {
  m.meta = Object.assign({}, m.meta || {}, meta);
}

/* Soft tapered petal/leaf along a unit vector — more organic than a diamond. */
function leafPetal(ctx, cx, cy, dx, dy, len, wid, c, edgeC) {
  const steps = Math.max(2, Math.round(len));
  const px = -dy, py = dx;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const taper = Math.pow(Math.sin(Math.PI * Math.min(0.999, Math.max(0.001, t))), 0.72);
    const w = wid * taper;
    const bx = cx + dx * len * t, by = cy + dy * len * t;
    const n = Math.round(w);
    for (let s = -n; s <= n; s++) {
      const norm = w > 0.6 ? Math.abs(s) / w : 0;
      ctx.set(Math.round(bx + px * s), Math.round(by + py * s),
        (edgeC != null && norm > 0.72) ? edgeC : c);
    }
  }
}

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

/* Layered multi-ring rosette: beaded outer guard, alternating outer petals,
   inner corolla and a jewelled core. */
function rosette(ctx, cx, cy, r, petalC, coreC, ringC) {
  if (r < 2) { ctx.set(cx, cy, coreC); return; }
  const R = Math.max(2, Math.round(r));
  const X = Math.round(cx), Y = Math.round(cy);
  const n = R >= 7 ? 12 : 8;
  if (ringC != null) {
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const rr = R * (i % 2 ? 1.25 : 1.12);
      ctx.set(Math.round(X + Math.cos(a) * rr), Math.round(Y + Math.sin(a) * rr), i % 2 ? petalC : ringC);
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const px = Math.round(X + Math.cos(a) * R * 0.64);
    const py = Math.round(Y + Math.sin(a) * R * 0.64);
    const pr = Math.max(1, R * 0.24);
    stepDiamond(ctx, px, py, pr, pr, (i % 2 && ringC != null) ? ringC : petalC);
    if (R >= 6) {
      ctx.set(Math.round(X + Math.cos(a) * R * 0.95), Math.round(Y + Math.sin(a) * R * 0.95), petalC);
      if (R >= 9) {
        const a2 = a + Math.PI / n;
        ctx.set(Math.round(X + Math.cos(a2) * R * 0.83), Math.round(Y + Math.sin(a2) * R * 0.83), ringC != null ? ringC : petalC);
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    stepDiamond(ctx, Math.round(X + Math.cos(a) * R * 0.34), Math.round(Y + Math.sin(a) * R * 0.34),
      Math.max(1, R * 0.13), Math.max(1, R * 0.13), ringC != null ? coreC : petalC);
  }
  stepDiamond(ctx, X, Y, Math.max(1, R * 0.28), Math.max(1, R * 0.28), coreC);
  ctx.set(X, Y, ringC != null ? petalC : coreC);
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

/* Boteh / paisley primitive with hooked tip, beaded rim, inner vine border
   and floral or geometric interior. */
function botehPrimitive(ctx, cx, cy, r, dir, outlineC, fillC, accentC, variant) {
  const L = Math.max(4, Math.round(r));
  const X = Math.round(cx), Y = Math.round(cy);
  const rim = Math.max(1, Math.round(L * 0.07));
  const inset = Math.max(2, Math.round(L * 0.22));
  for (let y = -L; y <= L; y++) {
    const t = (y + L) / (2 * L);
    const width = Math.round(Math.sin(Math.pow(t, 0.8) * Math.PI) * L * 0.62);
    const bow = Math.round(Math.sin(t * Math.PI) * L * 0.28) * dir;
    for (let x = -width; x <= width; x++) {
      const ax = Math.abs(x);
      let c = fillC;
      if (ax >= width - rim) c = outlineC;
      else if (width > inset + 2 && ax >= width - inset) {
        c = ((x + y) % 4 === 0) ? accentC : outlineC;
      } else if (width > inset && ax === Math.max(1, width - inset - 1)) c = outlineC;
      ctx.set(X + bow + x, Y + y, c);
    }
  }
  // composed hooked curl tip
  const tx = Math.round(X - L * 0.35 * dir), ty = Y - L - 1;
  const curl = Math.max(3, Math.round(L * 0.26));
  for (let k = 0; k < curl; k++) {
    ctx.set(tx - dir * k, ty + Math.round(k * 0.55), outlineC);
    if (k < 2) ctx.set(tx - dir * k, ty + Math.round(k * 0.55) + 1, outlineC);
  }
  ctx.set(tx + dir, ty + 1, outlineC);
  const iy = Math.round(Y + L * 0.18);
  const ir = Math.max(2, Math.round(L * (variant === 'floral' ? 0.29 : 0.27)));
  if (variant === 'floral') {
    rosette(ctx, X, iy, ir, accentC, outlineC, fillC);
    for (const s of [-1, 1]) {
      leafPetal(ctx, X + s * ir * 0.7, iy + ir * 0.62, s * 0.38, 0.92, ir * 1.15, Math.max(1, ir * 0.25), accentC, outlineC);
    }
    afshanFiller(ctx, X - dir * Math.round(L * 0.38), iy - Math.round(L * 0.2), 1, accentC);
  } else {
    stepDiamond(ctx, X, iy, ir, ir * 1.12, accentC);
    outlineDiamond(ctx, X, iy, Math.max(2, ir * 1.30), Math.max(2, ir * 1.44), outlineC, 0.76);
    stepDiamond(ctx, X, iy, Math.max(1, ir * 0.44), Math.max(1, ir * 0.48), fillC);
  }
  // small trailing beads at the base
  ctx.set(X + dir * Math.round(L * 0.40), Y + L + 1, outlineC);
  if (L >= 7) ctx.set(X + dir * Math.round(L * 0.52), Y + L + 2, accentC);
}

/* Shah Abbasi inspired palmette: seven-petal fan, calyx, curling sepals,
   tendrils and outer buds. */
function palmette(ctx, cx, cy, r, c1, c2) {
  const R = Math.max(3, Math.round(r));
  const X = Math.round(cx), Y = Math.round(cy);
  const n = R >= 7 ? 7 : 5;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i - (n - 1) / 2) * (R >= 7 ? 0.35 : 0.46);
    const len = R * (0.96 - Math.abs(i - (n - 1) / 2) * 0.075);
    const dx = Math.cos(a), dy = Math.sin(a);
    leafPetal(ctx, X, Y + R * 0.12, dx, dy, len, Math.max(1.3, R * 0.16),
      i % 2 ? c1 : c2, i % 2 ? c2 : c1);
    if (R >= 8) {
      ctx.set(Math.round(X + dx * (len + 2)), Math.round(Y + R * 0.12 + dy * (len + 2)), c2);
    }
  }
  stepDiamond(ctx, X, Y + Math.round(R * 0.44), Math.max(1, R * 0.22), Math.max(1, R * 0.28), c1);
  stepDiamond(ctx, X, Y + Math.round(R * 0.72), Math.max(1, R * 0.15), Math.max(1, R * 0.21), c2);
  hornMotif(ctx, X - Math.round(R * 0.78), Y + Math.round(R * 0.42), R * 0.52, -1, 1, c1);
  hornMotif(ctx, X + Math.round(R * 0.78), Y + Math.round(R * 0.42), R * 0.52, 1, 1, c1);
  if (R >= 6) {
    for (const s of [-1, 1]) {
      ctx.set(X + s * Math.round(R * 1.20), Y + Math.round(R * 0.12), c2);
      ctx.set(X + s * Math.round(R * 1.34), Y + Math.round(R * 0.30), c1);
    }
  }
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

/* Tree of Life for Baluchi / prayer rugs — fluted trunk, paired branches,
   serrated leaves, blossoms and spreading roots. */
function treeOfLife(ctx, cx, y0, h, trunkC, leafC, bloomC) {
  const H = Math.max(10, Math.round(h));
  const X = Math.round(cx), Y0 = Math.round(y0);
  for (let y = 0; y < H; y++) {
    const t = y / H;
    const wob = Math.round(Math.sin(t * Math.PI * 2.1) * Math.min(2, H * 0.012));
    const half = t < 0.72 ? 1 : 0;
    for (let dx = -half; dx <= half; dx++) ctx.set(X + dx + wob, Y0 + y, trunkC);
    if (y % 3 === 0 && half) ctx.set(X + wob + 2, Y0 + y, leafC);
  }
  const branches = Math.max(4, Math.floor(H / 8));
  for (let i = 1; i <= branches; i++) {
    const frac = i / (branches + 1);
    const by = Y0 + Math.round(frac * H * 0.86);
    const span = Math.round(Math.sin(frac * Math.PI) * H * 0.30);
    for (const s of [-1, 1]) {
      const tx = X + s * span, ty = by - Math.round(span * 0.42);
      stemLine(ctx, X, by, tx, ty, trunkC, 1);
      // curved leaf pair at the tip
      leafPetal(ctx, tx, ty, s * 0.75, -0.66, Math.max(3, span * 0.30), Math.max(1.2, span * 0.12), leafC, trunkC);
      stepDiamond(ctx, tx, ty, Math.max(1.5, span * 0.13), Math.max(1.5, span * 0.10), leafC);
      // mid-branch soot and leaf
      const mx = Math.round((X + tx) / 2), my = Math.round((by + ty) / 2);
      stepDiamond(ctx, mx, my, Math.max(1, span * 0.10), Math.max(1, span * 0.09), bloomC);
      if (i % 2 === 0) {
        stemLine(ctx, mx, my, mx + s * Math.round(span * 0.22), my - Math.round(span * 0.28), leafC, 1);
        rosette(ctx, mx + s * Math.round(span * 0.22), my - Math.round(span * 0.28), Math.max(1.5, span * 0.10), bloomC, leafC, trunkC);
      }
      if (i % 3 === 0) afshanFiller(ctx, tx + s * 2, ty + Math.round(span * 0.16), 1, bloomC);
    }
  }
  // crowning rosette
  rosette(ctx, X, Y0 + 2, Math.max(2, Math.round(H * 0.085)), bloomC, leafC, trunkC);
  // spreading roots
  for (const s of [-1, 1]) {
    stemLine(ctx, X, Y0 + H - 1, X + s * Math.round(H * 0.11), Y0 + H + Math.round(H * 0.035), trunkC, 1);
    stepDiamond(ctx, X + s * Math.round(H * 0.11), Y0 + H + Math.round(H * 0.035), 1.5, 1, leafC);
  }
}

/* Stepped Mihrab (prayer arch) silhouette: a fine pointed ogee-curved arch
   with micro-stepped shoulders so it stays crisp at high preview resolution. */
function mihrabArch(ctx, cx, y0, width, height, c, fillC, stepC, innerLineC) {
  const half = Math.max(3, Math.round(width / 2));
  const apex = Math.max(2, Math.round(height * 0.46));
  const Hround = Math.round(height);
  const stair = Math.max(1, Math.round(Math.max(2, half) / 46));
  const inset = Math.max(2, Math.round(half * 0.13));
  for (let y = 0; y < Hround; y++) {
    let hw;
    if (y < apex) {
      const tt = y / apex;
      const curve = Math.pow(tt, 0.62);
      hw = Math.max(2, Math.round((half * (0.14 + 0.86 * curve)) / stair) * stair);
    } else hw = half;
    const py = Math.round(y0 + y);
    for (let dx = -hw; dx <= hw; dx++) {
      const ax = Math.abs(dx);
      let col = null;
      if (ax >= hw - 1 || y < 2) col = c;
      else if (fillC != null) col = fillC;
      if (innerLineC != null && hw > inset + 3 && ax === hw - inset) col = innerLineC;
      if (stepC != null && y > 4 && ax === hw - Math.max(2, Math.round(half * 0.10)) &&
          (y % Math.max(5, Math.round(Hround / 16)) === 0)) {
        col = stepC;
      }
      if (col != null) ctx.set(cx + dx, py, col);
    }
  }
  // stepped finial at the arch apex
  const fy = Math.round(y0) - 1;
  ctx.set(cx, fy, c);
  ctx.set(cx - 1, fy, c); ctx.set(cx + 1, fy, c);
  if (Hround > 30) { ctx.set(cx, fy - 1, c); ctx.set(cx - 2, fy, c); ctx.set(cx + 2, fy, c); }
}

/* Quarter-medallion Lachak corner spandrel: scalloped layered fan, beaded
   bands, interior arabesque and a diagonal palmette with axis leaves. */
function quarterMedallion(ctx, sx, sy, W, H, size, c1, c2, c3) {
  const S = Math.max(8, Math.round(size));
  const ox = sx < 0 ? 0 : W - 1, oy = sy < 0 ? 0 : H - 1;
  const edgeC = c1, fillC = c2, accentC = c3 != null ? c3 : c1;
  const lim = Math.ceil(S * 1.05);
  for (let j = 0; j <= lim; j++) {
    for (let i = 0; i <= lim; i++) {
      const d = Math.hypot(i, j);
      if (d > S * 1.02) continue;
      const ang = Math.atan2(j + 1, i + 1);
      const scallop = 0.94 + 0.052 * Math.sin(ang * 18 + 0.4);
      const R = S * scallop;
      if (d > R) continue;
      let c = fillC;
      const r1 = Math.max(1.6, S * 0.05), r2 = Math.max(3.0, S * 0.11), r3 = Math.max(4.4, S * 0.155), r4 = Math.max(6.0, S * 0.22);
      if (d > R - r1) c = edgeC;
      else if (d > R - r2) c = accentC;
      else if (d > R - r3) c = fillC;
      else if (d > R - r4) c = edgeC;
      else {
        const band = Math.sin(d / Math.max(1, S * 0.055) - ang * 5.5);
        const vine = Math.sin(ang * 14 + d * (15 / Math.max(6, S))) * Math.sin(d * (13 / Math.max(6, S)));
        if (band > 0.55) c = accentC;
        else if (vine > 0.58) c = edgeC;
        else if (vine < -0.64) c = c3 != null ? c3 : accentC;
      }
      ctx.set(sx < 0 ? i : W - 1 - i, sy < 0 ? j : H - 1 - j, c);
    }
  }
  // compact palmette crown nested inside the visible outer fan
  const mx = Math.round(S * 0.66), my = Math.round(S * 0.66);
  palmette(ctx, sx < 0 ? mx : W - 1 - mx, sy < 0 ? my : H - 1 - my, Math.max(2, S * 0.115), accentC, edgeC);
  const rx = Math.round(S * 0.34), ry = Math.round(S * 0.34);
  rosette(ctx, sx < 0 ? rx : W - 1 - rx, sy < 0 ? ry : H - 1 - ry, Math.max(2, S * 0.06), edgeC, accentC, fillC);
  // paired axis leaves adding fine arabesque detail along both edges
  const leafLen = S * 0.18, leafW = Math.max(1.4, S * 0.052);
  const bx = sx < 0 ? Math.round(S * 0.46) : W - 1 - Math.round(S * 0.46);
  const by = sy < 0 ? Math.round(S * 0.46) : H - 1 - Math.round(S * 0.46);
  leafPetal(ctx, bx, by, -sx, 0, leafLen, leafW, edgeC, accentC);
  leafPetal(ctx, bx, by, 0, -sy, leafLen, leafW, edgeC, accentC);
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

/* Scalloped medallion / spandrel body used by Herati Lachak-Toranj and Mazar silk.
   Smooth radial lobed silhouette with optional fine rim colour. */
function scallopedFill(ctx, cx, cy, rx, ry, c, lobes, rimC) {
  const n = Math.max(6, lobes || 16);
  const ix = Math.abs(rx), iy = Math.abs(ry);
  const X = Math.round(cx), Y = Math.round(cy);
  const lx = Math.ceil(ix * 1.08), ly = Math.ceil(iy * 1.08);
  for (let dy = -ly; dy <= ly; dy++) {
    for (let dx = -lx; dx <= lx; dx++) {
      const u = dx / (ix + 0.5), v = dy / (iy + 0.5);
      const r = Math.hypot(u, v);
      if (r > 1.14) continue;
      const a = Math.atan2(v, u);
      const edge = 1 + 0.05 * Math.cos(a * n) + 0.015 * Math.cos(a * n * 2 + 0.7);
      if (r <= edge) {
        if (rimC != null && r > edge - 0.085) ctx.set(X + dx, Y + dy, rimC);
        else ctx.set(X + dx, Y + dy, c);
      }
    }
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
      rosette(ctx, ox, oy, step * 0.21, 3, 2, 5);
      outlineDiamond(ctx, ox, oy, step * 0.29, step * 0.29, 5, 0.84);
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const lx = ox + sx * step * 0.34, ly = oy + sy * step * 0.34;
        scrollingVine(ctx, ox, oy, lx, ly, 4, 5, 1);
        mahiLeaf(ctx, lx, ly, step * leaf, sx, sy, 3, 2);
        if (variant === 'leafdense') {
          mahiLeaf(ctx, ox + sx * step * 0.46, oy + sy * step * 0.18, step * leaf * 0.55, sx, sy * 0.6, 4, 3);
        }
      }
      if (ox + step < W + step) scrollingVine(ctx, ox + step * 0.24, oy, ox + step * 0.76, oy, 4, 5, 1.5);
      if (oy + step < H + step) scrollingVine(ctx, ox, oy + step * 0.24, ox, oy + step * 0.76, 4, 5, 1.5);
      if (variant === 'leafdense' || variant === 'diagonal') {
        afshanFiller(ctx, Math.round(ox + step * 0.5), Math.round(oy + step * 0.5), 1, 2);
      }
    }
  }
  // Layered scalloped Toranj medallion with fine rims
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.225 + rng() * 0.035);
  scallopedFill(ctx, cx, cy, R * 1.24, R * 1.34, 5, 20, 2);       // deep indigo halo + ivory rim
  scallopedFill(ctx, cx, cy, R * 1.13, R * 1.23, 3, 18, 2);       // madder-red body + ivory rim
  scallopedFill(ctx, cx, cy, R * 0.97, R * 1.06, 2, 16, 4);       // ivory ring + turquoise rim
  scallopedFill(ctx, cx, cy, R * 0.83, R * 0.92, 6, 14, 4);       // deep-madder ring + turquoise
  scallopedFill(ctx, cx, cy, R * 0.65, R * 0.74, 0, 12, 2);       // indigo heart + ivory rim
  outlineDiamond(ctx, cx, cy, R * 0.52, R * 0.59, 4, 0.84);
  rosette(ctx, cx, cy, Math.max(2, R * 0.37), 2, 3, 4);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const px = cx + Math.cos(a) * R * 0.75, py = cy + Math.sin(a) * R * 0.84;
    rosette(ctx, px, py, Math.max(1.5, R * 0.085), i % 2 ? 4 : 2, 3, i % 2 ? 2 : 4);
  }
  // Sar-Toranj pendants (layered stepped finials)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const rr = Math.max(1, R * 0.17 - k * Math.max(0.8, R * 0.022));
      const py = cy + s * (R * 1.24 + k * Math.max(2, R * 0.072));
      stepDiamond(ctx, cx, py, rr * 1.15, rr * 1.15, k % 2 ? 2 : 3);
      if (k % 2 === 0) outlineDiamond(ctx, cx, py, rr * 1.38, rr * 1.38, 4, 0.78);
    }
  }
  // Four lachak corner spandrels with palmette hearts
  const L = Math.min(W, H) * 0.255;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 2, 3, 4);
    const px = sx < 0 ? L * 0.80 : W - L * 0.80;
    const py = sy < 0 ? L * 0.80 : H - L * 0.80;
    rosette(ctx, Math.round(px), Math.round(py), Math.max(2, L * 0.095), 2, 4, 5);
    mahiLeaf(ctx, sx < 0 ? L * 0.95 : W - L * 0.95,
             sy < 0 ? L * 0.34 : H - L * 0.34, Math.max(2, L * 0.11), -sx, sy, 4, 3);
  }
  tagMeta(m, {
    weave: 'pile',
    field: variant === 'classic' ? 'heratiLattice' : (variant === 'leafdense' ? 'heratiLatticeDense' : 'heratiDiagonal'),
    medallion: 'scallopedToranj', corners: 'fourLachak', accent: 'sarToranj', variant,
  });
}

/* 2. LACHAK-TORANJ — scalloped Toranj, Sar-Toranj pendants, Lachak corners, Afshan/Shah Abbasi fill */
function genLachak(m, rng) {
  const { W, H } = m;
  fillField(m, 2);
  const cx = W / 2, cy = H / 2;
  const variant = pick(rng, ['classic', 'grand', 'floral']);
  const fieldMode = pick(rng, ['afshan', 'trellis', 'boteh']);
  const R = Math.min(W, H) * (variant === 'grand' ? 0.255 : 0.225 + rng() * 0.022);
  // Layered scalloped Toranj with fine guard rims
  scallopedFill(ctx, cx, cy, R * 1.32, R * 1.38, 3, 22, 5);      // gold outer halo + walnut rim
  scallopedFill(ctx, cx, cy, R * 1.20, R * 1.27, 0, 20, 3);      // madder body + gold rim
  scallopedFill(ctx, cx, cy, R * 1.07, R * 1.14, 2, 18, 4);      // ivory ring + green rim
  scallopedFill(ctx, cx, cy, R * 0.93, R * 1.00, 1, 16, 3);      // indigo band + gold rim
  scallopedFill(ctx, cx, cy, R * 0.78, R * 0.86, 3, 14, 5);      // gold ring + brown rim
  scallopedFill(ctx, cx, cy, R * 0.62, R * 0.70, 0, 12, 2);      // madder heart + ivory rim
  scallopedFill(ctx, cx, cy, R * 0.44, R * 0.51, 2, 10, 4);      // ivory inner + green rim
  rosette(ctx, cx, cy, Math.max(3, R * 0.34), 0, 3, 4);
  // Floral crown around the medallion
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + Math.PI / 24;
    const px = cx + Math.cos(a) * R * 1.075, py = cy + Math.sin(a) * R * 1.145;
    if (i % 2 === 0) rosette(ctx, px, py, Math.max(1.5, R * 0.072), i % 4 === 0 ? 4 : 0, 3, 2);
    else stepDiamond(ctx, px, py, Math.max(1.2, R * 0.042), Math.max(1.2, R * 0.05), 1);
  }
  // Sar-Toranj pendants: carved stepped finials
  for (const s of [-1, 1]) {
    for (let k = 0; k < 7; k++) {
      const rr = Math.max(1, R * 0.18 - k * Math.max(0.8, R * 0.024));
      const py = cy + s * (R * 1.30 + k * Math.max(2, R * 0.068));
      stepDiamond(ctx, cx, py, rr * 1.15, rr * 1.15, k % 2 ? 2 : 3);
      if (k % 2 === 0) outlineDiamond(ctx, cx, py, rr * 1.40, rr * 1.40, 4, 0.78);
    }
  }
  // Four proper Lachak corner spandrels anchored inside the guard border
  const L = Math.min(W, H) * 0.275;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 0, 3, 4);
    const px = sx < 0 ? L * 0.84 : W - L * 0.84;
    const py = sy < 0 ? L * 0.84 : H - L * 0.84;
    rosette(ctx, Math.round(px), Math.round(py), Math.max(2, L * 0.085), 0, 4, 2);
    // arabesque leaves reaching from each lachak toward the field
    mahiLeaf(ctx, sx < 0 ? L * 0.98 : W - L * 0.98,
             sy < 0 ? L * 0.42 : H - L * 0.42, Math.max(2, L * 0.095), -sx, sy, 0, 2);
    mahiLeaf(ctx, sx < 0 ? L * 0.42 : W - L * 0.42,
             sy < 0 ? L * 0.98 : H - L * 0.98, Math.max(2, L * 0.095), sx, -sy, 0, 2);
    scrollingVine(ctx, sx < 0 ? L * 1.02 : W - L * 1.02, sy < 0 ? L * 0.78 : H - L * 0.78,
                  sx < 0 ? L * 1.52 : W - L * 1.52, sy < 0 ? L * 1.12 : H - L * 1.12, 4, 0, 2);
  }
  // Field filler lattice: scattered afshan, leafy vine trellis, or small boteh
  const step = Math.max(9, Math.round(Math.min(W, H) / f(4.15)));
  const allowed = (x, y) => {
    if (Math.hypot((x - cx) / (R * 1.58), (y - cy) / (R * 1.72)) < 1) return false;
    if (Math.min(x, W - x) < L * 0.95 && Math.min(y, H - y) < L * 0.95) return false;
    return true;
  };
  if (fieldMode === 'trellis') {
    const tstep = Math.round(step * 1.12);
    for (let r = 0, y = tstep * 0.7; y < H - tstep * 0.2; y += tstep, r++) {
      for (let x = tstep * 0.7 + (r % 2 ? tstep / 2 : 0); x < W - tstep * 0.2; x += tstep) {
        if (!allowed(x, y)) continue;
        const nx = x + tstep, ny = y + (r % 2 ? tstep / 2 : 0);
        if (nx < W - tstep * 0.2 && allowed(nx, ny)) {
          scrollingVine(ctx, x, y, nx, ny, 4, 0, Math.max(1.2, tstep * 0.09));
        }
        rosette(ctx, x, y, Math.max(1.5, tstep * 0.10), 4, 3, 2);
        mahiLeaf(ctx, x, y + tstep * 0.34, Math.max(1.8, tstep * 0.075), 1, 1, 0, 2);
        mahiLeaf(ctx, x, y - tstep * 0.34, Math.max(1.8, tstep * 0.075), -1, -1, 0, 2);
      }
    }
  } else if (fieldMode === 'boteh') {
    const bstep = Math.round(step * 1.35);
    for (let r = 0, y = bstep * 0.55; y < H - bstep * 0.2; y += bstep, r++) {
      for (let x = bstep * 0.55 + (r % 2 ? bstep / 2 : 0); x < W - bstep * 0.2; x += bstep) {
        if (!allowed(x, y)) continue;
        const dir = (r + Math.round(x / bstep)) % 2 ? 1 : -1;
        botehPrimitive(ctx, x, y, Math.max(3, bstep * 0.24), dir, 0, r % 3 === 0 ? 4 : 3, 4, 'floral');
        afshanFiller(ctx, Math.round(x + dir * bstep * 0.32), Math.round(y + bstep * 0.22), 1, 4);
      }
    }
  } else {
    for (let r = 0, y = step * 0.75; y < H - step * 0.25; y += step, r++) {
      for (let x = step * 0.75 + (r % 2 ? step / 2 : 0); x < W - step * 0.25; x += step) {
        if (!allowed(x, y)) continue;
        if (variant === 'floral' && r % 2 === 0) rosette(ctx, x, y, Math.max(1.5, step * 0.10), 4, 3, 2);
        else afshanFiller(ctx, x, y, Math.max(1, Math.round(step * 0.045)), r % 3 === 0 ? 0 : 4);
      }
    }
  }
  tagMeta(m, {
    weave: 'pile',
    field: fieldMode === 'trellis' ? 'trellisField' : (fieldMode === 'boteh' ? 'botehField' : (variant === 'floral' ? 'afshanFloralField' : 'afshanField')),
    medallion: 'layeredScallopedToranj', corners: 'fourLachak', accent: 'sarToranj',
    variant: variant + '-' + fieldMode,
  });
}

/* 3. TURKMEN / BOKHARA GUL — quartered serrated guls, trefoils, horns, Chemche */
function genGul(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['staggered', 'aligned', 'diagonal']);
  const interior = pick(rng, ['quartered', 'trefoil', 'horned']);
  tagMeta(m, {
    weave: 'pile', field: 'gulLattice',
    medallion: interior === 'quartered' ? 'quarteredGuls' : (interior === 'trefoil' ? 'trefoilGuls' : 'hornedGuls'),
    accent: 'chemcheGuls', variant: variant + '-' + interior,
  });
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
      // cardinal horn latches + beaded outer orbit
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        hornMotif(ctx, cx + sx * R, cy + sy * R, R * 0.18, sx || 0.7, sy || 0.7, 5);
      }
      for (let q = 0; q < 16; q++) {
        const a = (q / 16) * Math.PI * 2;
        ctx.set(Math.round(cx + Math.cos(a) * R * 1.16), Math.round(cy + Math.sin(a) * R * 1.16), q % 2 ? 7 : 3);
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
  tagMeta(m, {
    weave: 'pile',
    field: variant === 'double' ? 'doubleMihrabField' : (variant === 'lattice' ? 'mihrabLatticeField' : 'mihrabField'),
    medallion: 'treeOfLife', corners: 'hookedSpandrels', accent: 'mihrabArch', variant,
  });
  const cx = W / 2;
  const aw = W * (0.66 + rng() * 0.06), ah = H * 0.72;
  const y0 = H * 0.11;
  // Layered solid Mihrab arch: ivory outer frame → slate band → camel-rimmed aubergine sanctuary
  mihrabArch(ctx, cx, y0, aw, ah, 2, 2, null, 5);
  mihrabArch(ctx, cx, y0 + H * 0.018, aw * 0.93, ah * 0.96, 4, 4, null, 3);
  mihrabArch(ctx, cx, y0 + H * 0.045, aw * 0.85, ah * 0.91, 7, 1, null, 3);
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
  tagMeta(m, { weave: 'pile', field: 'filpaiLattice', medallion: 'steppedCrossGuls', accent: 'chemcheGuls', variant });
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
  const density = pick(rng, [3.6, 3.8, 4.1]);
  tagMeta(m, { weave: 'pile', field: 'botehRows', medallion: variant === 'floral' ? 'floralBoteh' : 'geometricBoteh', accent: 'afshanFillers', variant });
  const step = Math.max(14, Math.round(Math.min(W, H) / f(density)));
  for (let r = 0, oy = step / 2; oy < H + step; oy += step, r++) {
    const off = r % 2 ? step / 2 : 0;
    for (let ox = step / 2 + off; ox < W + step; ox += step) {
      const dir = (r + Math.round(ox / step)) % 2 ? 1 : -1;
      botehPrimitive(ctx, ox, oy, step * 0.34, dir, 3, 0, 4, variant);
      afshanFiller(ctx, Math.round(ox + dir * step * 0.42), Math.round(oy + step * 0.25), 1, 5);
    }
  }
}

/* 7. KILIM — authentic horizontal slit-tapestry bands: fine accent stripes,
   stepped diamonds, serrated lozenges and mafrash-style zigzag rows. */
function genKilim(m, rng) {
  const { W, H } = m;
  const variant = pick(rng, ['banded', 'diamondBands', 'mafrash']);
  const bands = variant === 'mafrash' ? 8 + Math.floor(rng() * 4) : 5 + Math.floor(rng() * 3);
  const order = [3, 1, 0, 4, 7, 2, 5, 6];
  const start = Math.floor(rng() * 8);
  const seq = [];
  let wsum = 0, lastC = -1;
  for (let i = 0; i < bands; i++) {
    const w = 0.65 + rng() * (variant === 'mafrash' ? 1.05 : 1.65);
    seq.push(w); wsum += w;
  }
  fillField(m, 0);
  let y = 0;
  for (let i = 0; i < bands; i++) {
    const bh = i === bands - 1 ? H - y : Math.max(6, Math.round(seq[i] / wsum * H));
    if (bh <= 0) break;
    let c = order[(start + i * 3) % 8];
    if (c === lastC) c = order[(start + i * 3 + 1) % 8];
    lastC = c;
    let accent = [1, 4, 3, 7, 0][i % 5];
    if (accent === c) accent = (c + 2) % 8;
    let dark = 6;
    if (c === 6) dark = 0;
    if (accent === dark) accent = (accent + 1) % 8;
    let light = 2;
    if (c === 2) light = 3;
    for (let yy = y; yy < Math.min(H, y + bh); yy++) {
      for (let x = 0; x < W; x++) ctx.set(x, yy, c);
    }
    const stripe = Math.max(1, Math.round(bh * 0.055));
    for (let s = 0; s < stripe; s++) {
      for (let x = 0; x < W; x++) {
        ctx.set(x, y + s, s === 0 ? dark : accent);
        if (y + bh - 1 - s < H) ctx.set(x, y + bh - 1 - s, s === 0 ? dark : light);
      }
    }
    const midY = y + bh / 2;
    const innerH = Math.max(2, bh - stripe * 2 - 2);
    if (variant === 'mafrash') {
      const tw = Math.max(4, Math.round(W / (16 + Math.floor(rng() * 5))));
      for (let x = 0; x < W; x++) {
        const phase = ((x + (i % 2 ? tw : 0)) % (tw * 2)) / tw;
        const tri = phase <= 1 ? phase : 2 - phase;
        const top = y + stripe + 1 + Math.round((1 - tri) * innerH * 0.64);
        const bot = Math.min(y + bh - stripe - 1, top + Math.max(1, Math.round(innerH * 0.28)));
        for (let yy = top; yy <= bot; yy++) ctx.set(x, yy, accent);
        if (x % (tw * 2) === Math.floor(tw / 2)) {
          stepDiamond(ctx, x, midY, Math.max(2, tw * 0.28), Math.max(1.5, innerH * 0.18), light);
          stepDiamond(ctx, x, midY, Math.max(1, tw * 0.12), Math.max(1, innerH * 0.08), dark);
        }
      }
    } else if (variant === 'banded') {
      const rad = Math.max(3, Math.min(innerH * 0.42, W * 0.075));
      const spacing = Math.max(rad * 2.8, W / Math.max(3, Math.round(W / (rad * 3.4))));
      const offset = (i % 2) * spacing * 0.5;
      for (let cx = -spacing + offset + spacing * 0.5; cx < W + spacing; cx += spacing) {
        stepDiamond(ctx, cx, midY, rad * 1.18, rad * 1.18, dark);
        stepDiamond(ctx, cx, midY, rad, rad * 1.02, light);
        stepDiamond(ctx, cx, midY, rad * 0.72, rad * 0.76, accent);
        stepDiamond(ctx, cx, midY, rad * 0.40, rad * 0.44, c);
        stepDiamond(ctx, cx, midY, rad * 0.16, rad * 0.18, dark);
        if (innerH > 22) serratedDiamond(ctx, cx, midY, rad * 1.46, accent, 3);
      }
    } else {
      const R = Math.max(4, Math.min(innerH * 0.48, W * 0.16));
      for (const cx of [W * 0.5, W * 0.17, W * 0.83]) {
        stepDiamond(ctx, cx, midY, R, R * 0.92, dark);
        stepDiamond(ctx, cx, midY, R * 0.86, R * 0.80, light);
        stepDiamond(ctx, cx, midY, R * 0.66, R * 0.62, accent);
        stepDiamond(ctx, cx, midY, R * 0.44, R * 0.42, c);
        stepDiamond(ctx, cx, midY, R * 0.22, R * 0.22, dark);
      }
      const tw = Math.max(4, Math.round(W / 24));
      for (let x = tw; x < W - tw; x += tw * 2) {
        const dir = ((x / tw) | 0) % 2 ? 1 : -1;
        for (let yy = 0; yy < tw; yy++) {
          const w = Math.max(1, Math.round(tw * 0.34 * (1 - yy / tw)));
          for (let dx = -w; dx <= w; dx++) ctx.set(x + dx, midY + dir * yy, yy === 0 ? dark : accent);
        }
      }
    }
    if (y + bh < H) for (let x = 0; x < W; x++) ctx.set(x, y + bh, dark);
    y += bh;
  }
  tagMeta(m, {
    weave: 'flat',
    field: variant === 'mafrash' ? 'mafrashBands' : (variant === 'diamondBands' ? 'kilimDiamondBands' : 'kilimBands'),
    medallion: 'flatweaveDiamonds', corners: 'slitTapestryJoins', variant,
  });
}

/* 8. GEOMETRIC LATTICE — serrated crosses, rosette nodes & hooked latch frames */
function genGeometric(m, rng) {
  const { W, H } = m;
  fillField(m, 6);
  const step = Math.max(12, Math.round(Math.min(W, H) / f(3.5)));
  const cross = pick(rng, ['plus', 'diagonal', 'rosette']);
  tagMeta(m, {
    weave: 'pile', field: 'geometricLattice',
    medallion: cross === 'plus' ? 'steppedCrossGuls' : (cross === 'rosette' ? 'rosetteNodes' : 'serratedCrosses'),
    corners: 'hookedNodes', variant: cross,
  });
  for (let oy = step / 2; oy < H + step; oy += step) {
    for (let ox = step / 2; ox < W + step; ox += step) {
      outlineDiamond(ctx, ox, oy, step * 0.28, step * 0.28, 5, 0.84);
      if (cross === 'plus') {
        steppedCross(ctx, ox, oy, step * 0.21, Math.max(1, step * 0.06), 3);
        stepDiamond(ctx, ox, oy, Math.max(1, step * 0.06), Math.max(1, step * 0.06), 2);
      } else if (cross === 'diagonal') {
        serratedDiamond(ctx, ox, oy, step * 0.22, 3, 4);
        stepDiamond(ctx, ox, oy, step * 0.09, step * 0.09, 2);
      } else {
        rosette(ctx, ox, oy, step * 0.19, 3, 2, 5);
      }
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const hx = ox + sx * step * 0.33, hy = oy + sy * step * 0.33;
        hookedDiamond(ctx, hx, hy, step * 0.105, 2, 5);
        stepDiamond(ctx, hx, hy, Math.max(1, step * 0.035), Math.max(1, step * 0.035), 3);
      }
    }
  }
}

/* 9. MODERN ABSTRACT — layered waves + anchored rosettes */
function genModern(m, rng) {
  const { W, H } = m;
  const variant = pick(rng, ['waves', 'dunes', 'currents']);
  tagMeta(m, { weave: 'pile', field: 'modernWaves', medallion: 'anchoredRosettes', corners: 'modernGuard', variant });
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
  const variant = pick(rng, ['mist', 'horizon', 'dawn']);
  tagMeta(m, { weave: 'pile', field: 'mistGradient', medallion: 'luminousMistBands', corners: 'gradientGuard', variant });
  const ang = rng() * Math.PI, dx = Math.cos(ang), dy = Math.sin(ang);
  let lo = Infinity, hi = -Infinity;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = x * dx + y * dy;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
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

/* 11. MODERN FLORAL — branching stems, layered palmettes, rosettes and leaves */
function genFloral(m, rng) {
  const { W, H } = m;
  fillField(m, 5);
  const variant = pick(rng, ['garden', 'bouquet', 'spray']);
  tagMeta(m, { weave: 'pile', field: 'floralArabesque', medallion: 'shahAbbasiPalmettes', corners: 'cornerBlossoms', variant });
  const n = 5 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const sx = Math.floor(W * (0.12 + rng() * 0.76));
    const sy = Math.floor(H * (0.78 + rng() * 0.14));
    const tipY = Math.round(H * (0.12 + rng() * 0.28));
    const bend = Math.round((rng() - 0.5) * W * 0.16);
    const steps = 3;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps;
      const x0 = sx + bend * t0 * t0, y0 = sy + (tipY - sy) * t0;
      const x1 = sx + bend * t1 * t1, y1 = sy + (tipY - sy) * t1;
      scrollingVine(ctx, x0, y0, x1, y1, 4, 2, Math.max(1.5, W * 0.012));
      if (k > 0) {
        for (const s of [-1, 1]) {
          const lx = x0 + s * W * 0.025, ly = y0 + (y1 - y0) * 0.4;
          mahiLeaf(ctx, lx, ly, Math.max(2, Math.min(W, H) * 0.028), s, -1, 4, 3);
        }
      }
    }
    const px = sx + bend, py = tipY;
    palmette(ctx, px, py, Math.max(4, Math.min(W, H) * 0.075), 3, 2);
    rosette(ctx, px, py + Math.round(H * 0.06), Math.max(2, Math.min(W, H) * 0.03), 2, 4, 3);
    for (let j = 0; j < 3; j++) {
      const a = -1.1 + j * 0.55;
      const bx = px + Math.cos(a) * W * 0.08, by = py + Math.sin(a) * H * 0.05 + H * 0.02;
      if (bx > 4 && bx < W - 4 && by > 4 && by < H - 4) afshanFiller(ctx, bx, by, 1, 2);
    }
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
  const variant = pick(rng, ['classic', 'cypress-rich', 'starred']);
  tagMeta(m, {
    weave: 'pile', field: 'gulColumns', medallion: 'elephantFootGuls',
    corners: 'cypressStars', accent: variant === 'starred' ? 'starMedallions' : 'sevenPointedStars', variant,
  });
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
      star8(ctx, cx, cy, R * (variant === 'starred' ? 0.43 : 0.34), 3, 2, true);
      if (variant === 'starred') rosette(ctx, cx, cy, Math.max(1.5, R * 0.12), 2, 4, 3);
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
        cypress(ctx, tx, ty, Math.min(gh * (variant === 'cypress-rich' ? 0.74 : 0.58), R * (variant === 'cypress-rich' ? 2.5 : 2.1)), 4, 3);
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
  const variant = pick(rng, ['tekke', 'ersari']);
  const layout = pick(rng, ['aligned', 'staggered', 'diagonal']);
  tagMeta(m, {
    weave: 'pile', field: layout === 'aligned' ? 'denseGulLattice' : 'staggeredGulLattice',
    medallion: 'tekkeOctagons', corners: 'cruciformStars', accent: 'sevenPointedStars', variant: layout + '-' + variant,
  });
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let cx = gw * (c + 0.5);
      if (layout === 'staggered' && r % 2) cx += gw / 2;
      if (layout === 'diagonal' && (r + c) % 2) cx += gw * 0.23;
      const cy = gh * (r + 0.5);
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

/* 14. CHOBI / ZIEGLER REVIVAL — open ivory field, large Shah Abbasi palmettes,
   flowing arabesque vines, rosette buds and softly drawn corner lachak scrolls. */
function genChobi(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['open-garden', 'grand-arabesque', 'airy']);
  const cx = W / 2, cy = H / 2;
  // subtle lighter centre field keeps the composition open and airy
  scallopedFill(ctx, cx, cy, W * 0.43, H * 0.45, 7, 36, 3);
  // softly drawn corner lachak scrolls in the corners
  const L = Math.min(W, H) * 0.235;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 1, 3, 4);
  }
  const pts = [
    [W * 0.5, H * 0.5, 1.05],
    [W * 0.26, H * 0.24, 0.76], [W * 0.74, H * 0.24, 0.76],
    [W * 0.26, H * 0.76, 0.74], [W * 0.74, H * 0.76, 0.74],
    [W * 0.5, H * 0.16, 0.52], [W * 0.5, H * 0.84, 0.52],
  ];
  if (variant !== 'airy') {
    pts.push([W * 0.16, H * 0.5, 0.56], [W * 0.84, H * 0.5, 0.56]);
  }
  if (variant === 'grand-arabesque') {
    // layered central cartouche anchors the grander version
    scallopedFill(ctx, cx, cy, W * 0.155, H * 0.175, 3, 18, 4);
    scallopedFill(ctx, cx, cy, W * 0.12, H * 0.14, 7, 14, 5);
  }
  const baseR = Math.min(W, H) * (variant === 'grand-arabesque' ? 0.11 : variant === 'airy' ? 0.098 : 0.104) * (0.95 + rng() * 0.1);
  const maxLink = Math.min(W, H) * (variant === 'airy' ? 0.36 : variant === 'grand-arabesque' ? 0.47 : 0.42);
  // flowing vine web between anchors
  for (let i = 0; i < pts.length; i++) {
    for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j][0] - pts[i][0], dy = pts[j][1] - pts[i][1];
      const dist = Math.hypot(dx, dy);
      if (dist > maxLink || rng() < 0.24) continue;
      const amp = Math.max(2, baseR * 0.22);
      scrollingVine(ctx, pts[i][0], pts[i][1], pts[j][0], pts[j][1], 4, 3, amp);
      const mx = (pts[i][0] + pts[j][0]) / 2, my = (pts[i][1] + pts[j][1]) / 2;
      mahiLeaf(ctx, mx, my, Math.max(2.4, baseR * 0.25), dx > 0 ? 1 : -1, dy > 0 ? 0.8 : -0.8, 5, 4);
      if (dist > baseR * 1.4) rosette(ctx, mx - dy / dist * baseR * 0.35, my + dx / dist * baseR * 0.35,
        Math.max(1.5, baseR * 0.12), 5, 3, 4);
    }
  }
  // palmette clusters at the anchor points
  for (const [px, py, k] of pts) {
    const r = baseR * k * (0.9 + rng() * 0.2);
    palmette(ctx, px, py, r, 5, 3);
    palmette(ctx, px, py - r * 0.06, r * 0.58, 4, 2);
    rosette(ctx, px, py, Math.max(2, r * 0.22), 5, 3, 4);
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      mahiLeaf(ctx, px + sx * r * 0.86, py + sy * r * 0.84, Math.max(2, r * 0.33), sx, sy, 5, 4);
      rosette(ctx, px + sx * r * 1.22, py + sy * r * 0.18, Math.max(1.2, r * 0.105), 3, 2, 4);
      if (k > 0.6) leafPetal(ctx, px + sx * r * 0.55, py + sy * r * 0.95, sx * 0.5, sy * 0.86,
        Math.max(3, r * 0.42), Math.max(1.2, r * 0.11), 4, 5);
    }
  }
  const buds = 14 + Math.floor(rng() * 8);
  for (let i = 0; i < buds; i++) {
    const bx = Math.round(W * (0.14 + rng() * 0.72)), by = Math.round(H * (0.12 + rng() * 0.76));
    if (Math.hypot(bx - cx, by - cy) < baseR * 0.8 || i % 3 === 0) {
      rosette(ctx, bx, by, Math.max(1.5, baseR * 0.08), 3, 2, 4);
    } else afshanFiller(ctx, bx, by, Math.max(1, Math.min(W, H) * 0.007 + 1), 5);
  }
  tagMeta(m, {
    weave: 'pile',
    field: variant === 'airy' ? 'airyArabesqueField' : (variant === 'grand-arabesque' ? 'grandArabesqueField' : 'gardenArabesqueField'),
    medallion: 'shahAbbasiPalmettes', corners: 'cornerLachakVines', accent: 'flowingVines', variant,
  });
}

/* 15. MAIMANA KILIM — reversible slit-tapestry: bold stepped diamonds, interlocking triangles, hooked lattice */
function genMaimana(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['classic', 'stepped', 'hooked']);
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
  rosette(ctx, cx, cy, Math.max(2, R * 0.13), 3, 0, 2);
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
    if (variant === 'hooked') {
      hookedDiamond(ctx, qx, qy, sr * 1.18, 2, 3);
    } else {
      if (variant === 'stepped') stepDiamond(ctx, qx, qy, sr * 1.34, sr * 1.34, 3);
      serratedDiamond(ctx, qx, qy, sr * 1.22, 2, 3);
    }
    stepDiamond(ctx, qx, qy, sr * 1.10, sr * 1.10, 1);
    stepDiamond(ctx, qx, qy, sr * 0.86, sr * 0.86, 3);
    stepDiamond(ctx, qx, qy, sr * 0.60, sr * 0.60, 0);
    stepDiamond(ctx, qx, qy, sr * 0.34, sr * 0.34, 2);
    if (variant === 'hooked') {
      hookedDiamond(ctx, qx, qy, sr * 1.36, 3, 2);
    }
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
  tagMeta(m, {
    weave: 'flat',
    field: variant === 'hooked' ? 'hookedDiamondField' : 'steppedDiamondField',
    medallion: 'steppedKilimMedallion',
    corners: 'interlockingTriangles', accent: variant === 'hooked' ? 'hookedLattice' : 'steppedKilimStepped', variant,
  });
}

/* 16. HAZARAGI & BAMIYAN HIGHLAND — mist bands, bold tribal bands, mountain-diamond medallions */
function genHazaragi(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['mist', 'highland', 'tribal']);
  tagMeta(m, { weave: 'pile', field: 'mistBands', medallion: 'mountainDiamondMedallions', corners: 'tribalBands', variant });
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
  const variant = pick(rng, ['classic', 'brocade', 'medallion']);
  tagMeta(m, { weave: 'flat', field: 'soumakBrocade', medallion: 'steppedBrocadeMedallion', corners: 'botehClusters', variant });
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
  const L = Math.min(W, H) * 0.225;
  tagMeta(m, { weave: 'pile', field: 'starDiamondLattice', medallion: 'eightPointStarMedallion', corners: 'fourLachakStars', accent: 'eightPointStarMedallion', variant: 'classic' });
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 2, 3, 4);
    const px = sx < 0 ? L * 0.80 : W - L * 0.80;
    const py = sy < 0 ? L * 0.80 : H - L * 0.80;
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
  const variant = pick(rng, ['star', 'octagon', 'kaleidoscope']);
  tagMeta(m, { weave: 'pile', field: 'octagonStarFrames', medallion: 'kaleidoscopicStar', corners: 'geometricPanels', variant });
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
  const variant = pick(rng, ['stepped', 'hooked', 'lattice']);
  tagMeta(m, { weave: 'pile', field: 'diamondLattice', medallion: 'boldSteppedMedallion', corners: 'hookedLatches', variant });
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
  const variant = pick(rng, ['sapphire', 'ivory-silk', 'royal']);
  tagMeta(m, {
    weave: 'pile', fibre: 'silk', field: 'curvilinearArabesque',
    medallion: 'layeredSilkToranj', corners: 'fourLachak', accent: 'silkSheen', variant,
  });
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
  const R = Math.min(W, H) * (0.225 + rng() * 0.03);
  // intricate scalloped silk Lachak-Toranj medallion with fine metallic rims
  scallopedFill(ctx, cx, cy, R * 1.25, R * 1.33, 6, 22, 3);
  scallopedFill(ctx, cx, cy, R * 1.14, R * 1.22, 3, 20, 2);
  scallopedFill(ctx, cx, cy, R * 1.03, R * 1.10, 1, 18, 4);
  scallopedFill(ctx, cx, cy, R * 0.91, R * 0.98, 0, 16, 3);
  outlineDiamond(ctx, cx, cy, R * 0.83, R * 0.91, 2, 0.90);
  scallopedFill(ctx, cx, cy, R * 0.70, R * 0.78, 4, 14, 2);
  outlineDiamond(ctx, cx, cy, R * 0.56, R * 0.63, 3, 0.86);
  scallopedFill(ctx, cx, cy, R * 0.44, R * 0.50, 2, 12, 3);
  outlineDiamond(ctx, cx, cy, R * 0.34, R * 0.39, 4, 0.78);
  rosette(ctx, cx, cy, Math.max(2, R * 0.28), 3, 1, 4);
  // inner floral ring
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * R * 0.80), py = Math.round(cy + Math.sin(a) * R * 0.88);
    if (i % 2 === 0) rosette(ctx, px, py, Math.max(1.5, R * 0.075), 2, 1, 3);
    else stepDiamond(ctx, px, py, Math.max(1.2, R * 0.045), Math.max(1.2, R * 0.05), 4);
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
  const L = Math.min(W, H) * 0.265;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    quarterMedallion(ctx, sx, sy, W, H, L, 3, 1, 4);
    const px = sx < 0 ? L * 0.86 : W - L * 0.86;
    const py = sy < 0 ? L * 0.86 : H - L * 0.86;
    rosette(ctx, Math.round(px), Math.round(py), Math.max(2, L * 0.12), 2, 3, 4);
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

/* ================= dynamic pattern summaries (EN + Dari) ================= */
const STYLE_TITLES = {
  herati: { en: 'Herati Lachak-Toranj', fa: 'هراتی لچک‌ترنج' },
  lachak: { en: 'Lachak-Toranj', fa: 'لچک‌ترنج' },
  gul: { en: 'Turkmen Gul', fa: 'گل ترکمنی' },
  baluchi: { en: 'Baluchi Prayer Rug', fa: 'قالین محرابی بلوچی' },
  filpai: { en: 'Filpai (Elephant Foot)', fa: 'فیل‌پای' },
  boteh: { en: 'Boteh Paisley', fa: 'بوته (پایزلی)' },
  kilim: { en: 'Kilim Flatweave', fa: 'گلیم تخت‌باف' },
  geometric: { en: 'Geometric Lattice', fa: 'شبکهٔ هندسی' },
  modern: { en: 'Modern Abstract', fa: 'مدرن آبستراک' },
  bam: { en: 'Bam Mist', fa: 'مهٔ بام' },
  floral: { en: 'Modern Floral', fa: 'گل‌دار مدرن' },
  khal_mohammadi: { en: 'Khal Mohammadi', fa: 'خال‌محمدی' },
  aqcha: { en: 'Aqcha & Daulatabad Turkmen', fa: 'ترکمن آقچه و دولت‌آباد' },
  chobi: { en: 'Chobi / Ziegler', fa: 'چوبی / زیگلر' },
  maimana: { en: 'Maimana Kilim', fa: 'گلیم میمنه' },
  hazaragi: { en: 'Hazaragi Highland', fa: 'کوهستانی هزارگی' },
  soumak: { en: 'Qarqin & Andkhoy Soumak', fa: 'سوماک قرقین و اندخوی' },
  badakhshan: { en: 'Badakhshan Highland', fa: 'کوهستانی بدخشان' },
  mamluk: { en: 'Mamluk Geometric Revival', fa: 'احیای هندسی مملوکی' },
  kandahari: { en: 'Kandahari Southern Tribal', fa: 'طایفه‌ای جنوبی قندهاری' },
  mazar_silk: { en: 'Mazar-i-Sharif Silk & Kurk', fa: 'ابریشم و کرک مزار شریف' },
};

/* Localized short pattern badges (Dari override for the studio badge row). */
const STYLE_BADGE_LABELS = {
  filpai: { en: 'Filpai', fa: 'فیل‌پای' },
  kilim: { en: 'Kilim', fa: 'گلیم' },
  lachak: { en: 'Lachak-Toranj', fa: 'لچک‌ترنج' },
};
function styleLabel(style, lang) {
  const s = String(style || '');
  const badge = STYLE_BADGE_LABELS[s];
  if (lang === 'fa') {
    if (badge) return badge.fa;
    const t = STYLE_TITLES[s];
    return (t && t.fa) || s;
  }
  if (badge) return badge.en;
  return s;
}

const STYLE_DEFAULT_META = {
  herati: { field: 'heratiLattice', medallion: 'scallopedToranj', corners: 'fourLachak', accent: 'sarToranj' },
  lachak: { field: 'afshanField', medallion: 'layeredScallopedToranj', corners: 'fourLachak', accent: 'sarToranj' },
  gul: { field: 'gulLattice', medallion: 'quarteredGuls', accent: 'chemcheGuls' },
  baluchi: { field: 'mihrabField', medallion: 'treeOfLife', corners: 'hookedSpandrels', accent: 'mihrabArch' },
  filpai: { field: 'filpaiLattice', medallion: 'steppedCrossGuls', accent: 'chemcheGuls' },
  boteh: { field: 'botehRows', medallion: 'floralBoteh', accent: 'afshanFillers' },
  kilim: { field: 'kilimBands', medallion: 'flatweaveDiamonds', corners: 'slitTapestryJoins' },
  geometric: { field: 'geometricLattice', medallion: 'steppedCrossGuls', corners: 'hookedNodes' },
  modern: { field: 'modernWaves', medallion: 'anchoredRosettes', corners: 'modernGuard' },
  bam: { field: 'mistGradient', medallion: 'luminousMistBands', corners: 'gradientGuard' },
  floral: { field: 'floralArabesque', medallion: 'shahAbbasiPalmettes', corners: 'cornerBlossoms' },
  khal_mohammadi: { field: 'gulColumns', medallion: 'elephantFootGuls', corners: 'cypressStars', accent: 'sevenPointedStars' },
  aqcha: { field: 'denseGulLattice', medallion: 'tekkeOctagons', corners: 'cruciformStars', accent: 'sevenPointedStars' },
  chobi: { field: 'openArabesqueField', medallion: 'shahAbbasiPalmettes', corners: 'cornerLachakVines', accent: 'flowingVines' },
  maimana: { field: 'steppedDiamondField', medallion: 'steppedKilimMedallion', corners: 'interlockingTriangles', accent: 'hookedLattice' },
  hazaragi: { field: 'mistBands', medallion: 'mountainDiamondMedallions', corners: 'tribalBands' },
  soumak: { field: 'soumakBrocade', medallion: 'steppedBrocadeMedallion', corners: 'botehClusters' },
  badakhshan: { field: 'starDiamondLattice', medallion: 'eightPointStarMedallion', corners: 'fourLachakStars', accent: 'sevenPointedStars' },
  mamluk: { field: 'octagonStarFrames', medallion: 'kaleidoscopicStar', corners: 'geometricPanels' },
  kandahari: { field: 'diamondLattice', medallion: 'boldSteppedMedallion', corners: 'hookedLatches' },
  mazar_silk: { field: 'curvilinearArabesque', medallion: 'layeredSilkToranj', corners: 'fourLachak', accent: 'silkSheen' },
};

const SUMMARY_PHRASES = {
  en: {
    heratiLattice: 'Herati fish-leaf vine lattice', heratiLatticeDense: 'dense Herati fish-leaf lattice',
    heratiDiagonal: 'diagonal Herati fish-leaf lattice', scallopedToranj: 'scalloped Toranj medallion',
    fourLachak: 'four lachak corner spandrels', sarToranj: 'sar-toranj pendants',
    layeredScallopedToranj: 'layered scalloped Toranj medallion',
    afshanField: 'ivory field with afshan floral fillers', afshanFloralField: 'ivory field with rosette and afshan fillers',
    trellisField: 'ivory field with a fine vine-and-rosette trellis', botehField: 'ivory field scattered with floral boteh paisleys',
    gulLattice: 'staggered gul lattice', quarteredGuls: 'quartered octagonal guls',
    trefoilGuls: 'trefoil-centred guls', hornedGuls: 'ram’s-horn guls', chemcheGuls: 'chemche secondary guls',
    mihrabField: 'walled mihrab field', doubleMihrabField: 'double-mihrab field',
    mihrabLatticeField: 'mihrab field with flanking lozenge lattice', treeOfLife: 'Tree of Life rising in the arch',
    hookedSpandrels: 'hooked lozenge spandrels', mihrabArch: 'layered mihrab arch',
    filpaiLattice: 'aligned filpai lattice', steppedCrossGuls: 'stepped elephant-foot crosses',
    botehRows: 'rhythmic rows of boteh paisleys', floralBoteh: 'floral boteh interiors',
    geometricBoteh: 'geometric boteh interiors', afshanFillers: 'afshan floral fillers',
    kilimBands: 'horizontal slit-tapestry bands', kilimDiamondBands: 'diamond-filled slit-tapestry bands',
    mafrashBands: 'mafrash-style zigzag bands', flatweaveDiamonds: 'stepped flatweave diamonds',
    slitTapestryJoins: 'slit-tapestry joins', geometricLattice: 'serrated cross lattice',
    rosetteNodes: 'rosette lattice nodes', serratedCrosses: 'serrated diamond crosses', hookedNodes: 'hooked diamond nodes',
    modernWaves: 'layered abstract waves', anchoredRosettes: 'anchored rosettes', modernGuard: 'clean modern guard border',
    mistGradient: 'soft mist gradient', luminousMistBands: 'luminous mist bands', gradientGuard: 'gradient guard border',
    floralArabesque: 'flowing floral arabesque', shahAbbasiPalmettes: 'Shah Abbasi palmettes',
    cornerBlossoms: 'corner blossom clusters', gulColumns: 'columns of octagonal guls',
    elephantFootGuls: 'elephant-foot guls', cypressStars: 'cypress trees and eight-pointed stars',
    starMedallions: 'starred medallions', sevenPointedStars: 'seven-pointed star accents',
    denseGulLattice: 'dense octagonal gul lattice', staggeredGulLattice: 'staggered octagonal gul lattice', tekkeOctagons: 'quartered Tekke octagons',
    cruciformStars: 'cruciform secondary stars', openArabesqueField: 'open ivory arabesque field',
    gardenArabesqueField: 'garden arabesque field with corner lachak scrolls',
    grandArabesqueField: 'grand arabesque field with dense palmette web and central cartouche',
    airyArabesqueField: 'airy ivory field with open arabesque vines',
    flowingVines: 'serpentine vines and mahi leaves', cornerLachakVines: 'soft corner lachak scrolls',
    steppedDiamondField: 'stepped diamond field', hookedDiamondField: 'bold hooked kilim medallion field',
    steppedKilimMedallion: 'bold stepped kilim medallion', steppedKilimStepped: 'interlocking stepped diamonds',
    interlockingTriangles: 'interlocking triangle borders', hookedLattice: 'hooked lattice dots',
    mistBands: 'mist-veiled tonal bands', mountainDiamondMedallions: 'mountain-diamond medallions',
    tribalBands: 'bold tribal zigzag bands', soumakBrocade: 'weft-wrapped soumak brocade',
    steppedBrocadeMedallion: 'stepped brocade medallion', botehClusters: 'clustered boteh paisleys',
    starDiamondLattice: 'eight-pointed star lattice', eightPointStarMedallion: 'eight-pointed star medallion',
    fourLachakStars: 'four star-filled lachak spandrels', octagonStarFrames: 'concentric octagon and eight-point star frames',
    kaleidoscopicStar: 'kaleidoscopic central star', geometricPanels: 'geometric corner panels',
    diamondLattice: 'repeating hooked diamond lattice', boldSteppedMedallion: 'bold stepped-diamond medallion',
    hookedLatches: 'hooked latch pendants', curvilinearArabesque: 'curvilinear floral arabesque trellis',
    layeredSilkToranj: 'layered silk Toranj medallion', silkSheen: 'fine silk highlights',
  },
  fa: {
    heratiLattice: 'شبکهٔ تاک و برگ ماهی هراتی', heratiLatticeDense: 'شبکهٔ متراکم تاک و برگ ماهی هراتی',
    heratiDiagonal: 'شبکهٔ مورب تاک و برگ ماهی هراتی', scallopedToranj: 'ترنج موج‌دار',
    fourLachak: 'چهار لچک گوشه', sarToranj: 'آویزهای سرترنج',
    layeredScallopedToranj: 'ترنج موج‌دار چندلایه',
    afshanField: 'زمینهٔ عاجی با گل‌های پراکندهٔ افشان', afshanFloralField: 'زمینهٔ عاجی با گل‌های افشان و رزت',
    trellisField: 'زمینهٔ عاجی با شبکهٔ ظریف تاک و رزت', botehField: 'زمینهٔ عاجی با بوته‌های گل‌دار پراکنده',
    gulLattice: 'شبکهٔ گل‌های متناوب', quarteredGuls: 'گل‌های هشت‌ضلعی چهارقسمتی',
    trefoilGuls: 'گل‌های سه‌پره', hornedGuls: 'گل‌های شاخ‌قوچ', chemcheGuls: 'گل‌های فرعی چمچه',
    mihrabField: 'زمینهٔ محرابی', doubleMihrabField: 'زمینهٔ دو محرابی',
    mihrabLatticeField: 'زمینهٔ محرابی با شبکهٔ لوزی', treeOfLife: 'درخت زندگی در محراب',
    hookedSpandrels: 'لچک‌های لوزی قلاب‌دار', mihrabArch: 'طاق محراب چندلایه',
    filpaiLattice: 'شبکهٔ منظم فیل‌پای', steppedCrossGuls: 'صلیب‌های پله‌دار پای‌فیل',
    botehRows: 'ردیف‌های موزون بوته', floralBoteh: 'بته‌های گل‌دار',
    geometricBoteh: 'بته‌های هندسی', afshanFillers: 'پرکننده‌های گل‌دار افشان',
    kilimBands: 'نوارهای افقی گلیم', kilimDiamondBands: 'نوارهای گلیم با لوزی‌های پله‌دار',
    mafrashBands: 'نوارهای زیگزاگ مفرشی', flatweaveDiamonds: 'لوزی‌های پله‌دار گلیم',
    slitTapestryJoins: 'اتصال‌های شکافی گلیم', geometricLattice: 'شبکهٔ صلیب‌های دندانه‌دار',
    rosetteNodes: 'گره‌های رزت', serratedCrosses: 'صلیب‌های لوزی دندانه‌دار', hookedNodes: 'گره‌های لوزی قلاب‌دار',
    modernWaves: 'موج‌های لایه‌ای مدرن', anchoredRosettes: 'رزت‌های لنگرشده', modernGuard: 'حاشیهٔ محافظ مدرن',
    mistGradient: 'طیف مه‌آلود', luminousMistBands: 'نوارهای مه‌آلود درخشان', gradientGuard: 'حاشیهٔ محافظ طیفی',
    floralArabesque: 'اسلیمی گل‌دار روان', shahAbbasiPalmettes: 'پالمت‌های شاه‌عباسی',
    cornerBlossoms: 'دسته‌گل‌های گوشه', gulColumns: 'ستون‌های گل‌های هشت‌ضلعی',
    elephantFootGuls: 'گل‌های پای‌فیل', cypressStars: 'درختان سرو و ستاره‌های هشت‌پر',
    starMedallions: 'ترنج‌های ستاره‌دار', sevenPointedStars: 'لهجه‌های ستارهٔ هفت‌پر',
    denseGulLattice: 'شبکهٔ متراکم گل‌های هشت‌ضلعی', staggeredGulLattice: 'شبکهٔ متناوب گل‌های هشت‌ضلعی', tekkeOctagons: 'هشت‌ضلعی‌های چهارقسمتی تکّه',
    cruciformStars: 'ستاره‌های صلیبی فرعی', openArabesqueField: 'زمینهٔ باز اسلیمی عاجی',
    gardenArabesqueField: 'زمینهٔ اسلیمی باغی با پیچک‌های لچک گوشه',
    grandArabesqueField: 'زمینهٔ اسلیمی باشکوه با شبکهٔ متراکم پالمت و قاب مرکزی',
    airyArabesqueField: 'زمینهٔ باز عاجی با تاک‌های اسلیمی',
    flowingVines: 'تاک‌های پیچان و برگ‌های ماهی', cornerLachakVines: 'پیچک‌های لچک گوشه',
    steppedDiamondField: 'زمینهٔ لوزی پله‌دار', hookedDiamondField: 'زمینهٔ لوزی‌های قلاب‌دار گلیم',
    steppedKilimMedallion: 'ترنج پله‌دار جسور گلیم', steppedKilimStepped: 'لوزی‌های پله‌دار درهم‌تنیده',
    interlockingTriangles: 'حاشیه‌های مثلث‌های درهم‌تنیده', hookedLattice: 'نقطه‌های شبکهٔ قلاب‌دار',
    mistBands: 'نوارهای رنگی مه‌آلود', mountainDiamondMedallions: 'ترنج‌های لوزی کوهستانی',
    tribalBands: 'نوارهای زیگزاگ طایفه‌ای', soumakBrocade: 'بافت برجستهٔ سوماک',
    steppedBrocadeMedallion: 'ترنج پله‌دار سوماک', botehClusters: 'دسته‌های بوته',
    starDiamondLattice: 'شبکهٔ ستاره‌های هشت‌پر', eightPointStarMedallion: 'ترنج ستارهٔ هشت‌پر',
    fourLachakStars: 'چهار لچک ستاره‌دار', octagonStarFrames: 'قاب‌های هم‌مرکز هشت‌ضلعی و ستارهٔ هشت‌پر',
    kaleidoscopicStar: 'ستارهٔ مرکزی رنگین', geometricPanels: 'پانل‌های هندسی گوشه',
    diamondLattice: 'شبکهٔ لوزی‌های قلاب‌دار', boldSteppedMedallion: 'ترنج پله‌دار جسور',
    hookedLatches: 'آویزهای لوزی قلاب‌دار', curvilinearArabesque: 'شبکهٔ اسلیمی گل‌دار منحنی',
    layeredSilkToranj: 'ترنج ابریشمی چندلایه', silkSheen: 'روشنی‌های نازک ابریشم',
  },
};

const BORDER_FAMILY_PHRASES = {
  en: {
    vine: 'three-tier vine border', qochaq: 'three-tier ram’s-horn border',
    kilim: 'three-tier flatwoven border', geometric: 'three-tier geometric border', modern: 'three-tier modern border',
  },
  fa: {
    vine: 'حاشیهٔ سه‌لایهٔ تاک', qochaq: 'حاشیهٔ سه‌لایهٔ شاخ‌قوچ',
    kilim: 'حاشیهٔ سه‌لایهٔ گلیم', geometric: 'حاشیهٔ سه‌لایهٔ هندسی', modern: 'حاشیهٔ سه‌لایهٔ مدرن',
  },
};

function buildPatternSummary(style, meta, bands) {
  const merged = Object.assign({}, STYLE_DEFAULT_META[style] || {}, meta || {});
  const compose = (lang) => {
    const D = SUMMARY_PHRASES[lang] || SUMMARY_PHRASES.en;
    const titleObj = STYLE_TITLES[style];
    const title = (titleObj && (titleObj[lang] || titleObj.en)) || style;
    const parts = [];
    const push = (tok) => { if (tok && D[tok] && parts[parts.length - 1] !== D[tok]) parts.push(D[tok]); };
    push(merged.field);
    push(merged.medallion);
    push(merged.corners);
    push(merged.accent);
    if (bands && bands.family) {
      const b = (BORDER_FAMILY_PHRASES[lang] || BORDER_FAMILY_PHRASES.en)[bands.family];
      if (b) parts.push(b);
    }
    return title + ': ' + parts.join(lang === 'fa' ? '؛ ' : '; ') + '.';
  };
  return { en: compose('en'), fa: compose('fa') };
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
