/* NEGAAR Carpet AI — authentic multi-layered Afghan motif geometry.
   Each generator paints an exact W×H knot grid (1 cell = 1 physical knot).
   Geometry derives from documented Afghan carpet traditions; no historical
   claims or region attributions are invented here.
*/
'use strict';

/* ---------- shared geometry helpers ---------- */
function stepDiamond(ctx, x, y, rx, ry, c) {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      if (Math.abs(dx) / (rx + 0.5) + Math.abs(dy) / (ry + 0.5) <= 1) {
        ctx.set(x + dx, y + dy, c);
      }
    }
  }
}

function outlineDiamond(ctx, cx, cy, rx, ry, c) {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = Math.abs(dx) / (rx + 0.5) + Math.abs(dy) / (ry + 0.5);
      if (d <= 1 && d > 0.62) ctx.set(cx + dx, cy + dy, c);
    }
  }
}

/* Octagon with flat cardinal sides — the skeleton of Turkmen/Bokhara guls. */
function octagon(ctx, cx, cy, r, c, hollow, innerRatio) {
  const k = Math.round(r * 0.42);
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const ax = Math.abs(dx), ay = Math.abs(dy);
      const inside = ax <= r && ay <= r && (ax + ay) <= r + k;
      if (!inside) continue;
      if (hollow) {
        const ri = Math.max(1, Math.round(r * (innerRatio || 0.7)));
        const ki = Math.round(ri * 0.42);
        const inInner = ax <= ri && ay <= ri && (ax + ay) <= ri + ki;
        if (inInner) continue;
      }
      ctx.set(cx + dx, cy + dy, c);
    }
  }
}

/* Stepped (staircase) polygon outline for elephant-foot / filpai forms. */
function steppedCross(ctx, cx, cy, r, arm, c) {
  for (let dy = -r; dy <= r; dy++) {
    for (let dx = -r; dx <= r; dx++) {
      const ax = Math.abs(dx), ay = Math.abs(dy);
      const core = ax <= arm && ay <= r;
      const bar = ay <= arm && ax <= r;
      const corner = ax <= r - arm && ay <= r - arm && ax + ay <= r;
      if (core || bar || corner) ctx.set(cx + dx, cy + dy, c);
    }
  }
}

/* Eight-petal rosette (Herati central flower / border rosette). */
function rosette(ctx, cx, cy, r, petalC, coreC) {
  if (r < 2) { ctx.set(cx, cy, coreC); return; }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = Math.round(cx + Math.cos(a) * r * 0.62);
    const py = Math.round(cy + Math.sin(a) * r * 0.62);
    stepDiamond(ctx, px, py, Math.max(1, r * 0.24), Math.max(1, r * 0.24), petalC);
  }
  stepDiamond(ctx, cx, cy, Math.max(1, r * 0.28), Math.max(1, r * 0.28), coreC);
}

/* Hooked diamond with reciprocal latch — Baluchi & tribal vocabulary. */
function hookedDiamond(ctx, cx, cy, r, c, hookC) {
  outlineDiamond(ctx, cx, cy, r, r, c);
  const k = Math.max(1, Math.round(r * 0.35));
  for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const hx = Math.round(cx + sx * (r + 1)), hy = Math.round(cy + sy * (r + 1));
    ctx.set(hx, hy, hookC || c);
    ctx.set(hx + sy * k, hy + sx * k, hookC || c);
    ctx.set(hx + sy * k, hy + sx * (k - 1), hookC || c);
  }
  stepDiamond(ctx, cx, cy, Math.max(1, r * 0.18), Math.max(1, r * 0.18), hookC || c);
}

/* Mihrab (prayer arch) silhouette with stepped shoulders. */
function mihrabArch(ctx, cx, y0, width, height, c, fillC) {
  const half = Math.max(3, Math.round(width / 2));
  const apex = Math.round(height * 0.42);
  for (let y = 0; y < height; y++) {
    let hw;
    if (y < apex) {
      // pointed arch: stepped shoulders rising to the apex
      hw = Math.max(1, Math.round(half * (1 - Math.pow(1 - y / apex, 1.6))));
    } else {
      hw = half;
    }
    const py = Math.round(y0 + y);
    for (let dx = -hw; dx <= hw; dx++) {
      const edge = Math.abs(dx) >= hw - 1 || y < 2;
      ctx.set(cx + dx, py, edge ? c : (fillC == null ? -1 : fillC));
    }
  }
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

function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

/* ---------- 1. TURKMEN / AFGHAN BOKHARA GUL (octagonal subdivided) ---------- */
function genGul(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['staggered', 'aligned', 'diagonal']);
  const interior = pick(rng, ['quartered', 'cross', 'rosette']);
  const withMinor = rng() < 0.85;
  const cols = Math.max(1, Math.round(W / f(38)));
  const rows = Math.max(1, Math.round(H / f(44)));
  const gw = W / cols, gh = H / rows;
  const R = Math.max(4, Math.min(gw, gh) * (0.34 + rng() * 0.08));

  for (let r = -1; r <= rows; r++) {
    for (let c = -1; c <= cols; c++) {
      let cx = gw * (c + 0.5);
      if (variant !== 'aligned') cx += (r % 2 ? gw / 2 : 0);
      if (variant === 'diagonal') cx += (c % 2 ? gw / 4 : 0);
      const cy = gh * (r + 0.5);
      // outer octagon + inner octagon (multi-band gul body)
      octagon(ctx, cx, cy, R, 2, false);
      octagon(ctx, cx, cy, R * 0.86, 1, true, 0.80);
      octagon(ctx, cx, cy, R * 0.66, 4, true, 0.72);
      // internal geometric subdivision
      if (interior === 'quartered') {
        for (let a = -R * 0.6; a <= R * 0.6; a++) {
          ctx.set(Math.round(cx + a), Math.round(cy), 3);
          ctx.set(Math.round(cx), Math.round(cy + a), 3);
        }
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          stepDiamond(ctx, cx + sx * R * 0.34, cy + sy * R * 0.34,
                      Math.max(1, R * 0.13), Math.max(1, R * 0.13), 2);
        }
      } else if (interior === 'cross') {
        steppedCross(ctx, cx, cy, R * 0.62, Math.max(1, R * 0.20), 3);
        stepDiamond(ctx, cx, cy, Math.max(1, R * 0.14), Math.max(1, R * 0.14), 2);
      } else {
        rosette(ctx, cx, cy, R * 0.62, 3, 2);
      }
      // four cardinal latch hooks
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        ctx.set(Math.round(cx + sx * (R + 2)), Math.round(cy + sy * (R + 2)), 5);
      }
    }
  }
  if (withMinor) {
    // secondary minor guls nestled between the major octagons
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const mx = gw * (c + 1), my = gh * (r + 1);
        octagon(ctx, mx, my, Math.max(2, R * 0.28), 5, false);
        stepDiamond(ctx, mx, my, 1, 1, 2);
      }
    }
  }
}

/* ---------- 2. FILPAI (elephant-foot stepped medallions) ---------- */
function genFilpai(m, rng) {
  const { W, H } = m;
  fillField(m, 1);
  const variant = pick(rng, ['aligned', 'staggered']);
  const cols = Math.max(1, Math.round(W / f(40)));
  const rows = Math.max(1, Math.round(H / f(40)));
  const gw = W / cols, gh = H / rows;
  const R = Math.max(4, Math.min(gw, gh) * (0.32 + rng() * 0.08));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = gw * (c + 0.5) + (variant === 'staggered' && r % 2 ? gw / 2 : 0);
      const cy = gh * (r + 0.5);
      steppedCross(ctx, cx, cy, R, Math.max(1, R * 0.36), 3);
      steppedCross(ctx, cx, cy, R * 0.62, Math.max(1, R * 0.24), 2);
      stepDiamond(ctx, cx, cy, Math.max(1, R * 0.16), Math.max(1, R * 0.16), 0);
      // elephant-foot notches at the four cardinal points
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let k = 1; k <= 2; k++) {
          ctx.set(Math.round(cx + sx * (R + k)), Math.round(cy + sy * (R + k)), 3);
          ctx.set(Math.round(cx + sx * (R + k) + sy), Math.round(cy + sy * (R + k) + sx), 4);
        }
      }
      if (r < rows - 1) {
        for (let yy = Math.round(cy + R + 2); yy < Math.round(cy + gh - R - 2); yy++) {
          ctx.set(Math.round(cx), yy, 3);
        }
      }
    }
  }
}

/* ---------- 3. BOTEH (paisley) ---------- */
function genBoteh(m, rng) {
  const { W, H } = m;
  fillField(m, 2);
  const n = Math.max(2, Math.round((W * H) / f(900)));
  for (let i = 0; i < n; i++) {
    const bx = Math.floor(rng() * W), by = Math.floor(rng() * H);
    const dir = rng() < 0.5 ? 1 : -1;
    for (let r = 0; r < f(9); r++) {
      const wRow = Math.round(f(7) * Math.sin(Math.PI * (r / f(9)) * 0.9 + 0.1));
      for (let dx = -wRow; dx <= wRow; dx++) {
        ctx.set(bx + dx * dir, by + r * (dir > 0 ? 1 : -1), 3);
      }
    }
    stemLine(ctx, bx, by - f(3) * dir, bx + f(4) * dir, by - f(8) * dir, 4, 1);
    if (rng() < 0.4) stepDiamond(ctx, bx - f(6) * dir, by + f(6) * dir, 1, 1, 5);
  }
}

/* ---------- 4. LACHAK-TORANJ (central medallion + corner spandrels) ---------- */
function genLachak(m, rng) {
  const { W, H } = m;
  fillField(m, 2);
  const cx = W / 2, cy = H / 2;
  const R = Math.min(W, H) * (0.22 + rng() * 0.08);
  stepDiamond(ctx, cx, cy, R, R * 1.25, 3);
  outlineDiamond(ctx, cx, cy, R * 0.88, R * 1.1, 4);
  outlineDiamond(ctx, cx, cy, R * 0.58, R * 0.72, 2);
  rosette(ctx, cx, cy, R * 0.45, 3, 5);
  for (const s of [-1, 1]) {
    for (let k = 0; k < f(6); k++) {
      const rr = Math.max(1, (f(5) - k) * 0.5);
      stepDiamond(ctx, cx, cy + s * (R * 1.25 + k * f(3.2)), rr, rr, 4);
    }
  }
  const L = Math.min(W, H) * 0.16;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    for (let i = 0; i <= L; i++) {
      for (let j = 0; j <= L - i; j++) {
        const px = Math.round(sx < 0 ? i : W - 1 - i);
        const py = Math.round(sy < 0 ? j : H - 1 - j);
        if (i + j > L - 2) ctx.set(px, py, 3);
      }
    }
    const bx = Math.round(sx < 0 ? L * 0.3 : W - 1 - L * 0.3);
    const by = Math.round(sy < 0 ? L * 0.3 : H - 1 - L * 0.3);
    rosette(ctx, bx, by, Math.max(2, f(3)), 4, 2);
  }
}

/* ---------- 5. HERATI (Mahi-to-hos: fish/leaf/diamond rosette clusters) ---------- */
function genHerati(m, rng) {
  const { W, H } = m;
  fillField(m, 0);
  const variant = pick(rng, ['classic', 'leafdense', 'diagonal']);
  const pitch = pick(rng, [1, 1.15, 0.92]);
  const step = Math.max(10, Math.round(Math.min(W, H) / f(4.8) * pitch));
  const leaf = variant === 'leafdense' ? 0.17 : 0.15;

  for (let r = 0, oy = step / 2; oy < H + step; oy += step, r++) {
    const shift = variant === 'diagonal' && r % 2 ? step / 2 : 0;
    for (let ox = step / 2 + shift; ox < W + step; ox += step) {
      // central 8-petal rosette + inner diamond
      rosette(ctx, ox, oy, step * 0.20, 3, 2);
      outlineDiamond(ctx, ox, oy, step * 0.26, step * 0.26, 5);
      // four mahi (fish) leaves along the diagonals, with hooked tips
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const lx = ox + sx * step * 0.34, ly = oy + sy * step * 0.34;
        stemLine(ctx, ox, oy, lx, ly, 4, 1);
        // curved fish body: two offset lozenges forming a tapered leaf
        outlineDiamond(ctx, lx, ly, step * leaf, step * leaf * 0.75, 3);
        stepDiamond(ctx, lx + sx * step * 0.05, ly + sy * step * 0.05,
                    Math.max(1, step * 0.05), Math.max(1, step * 0.05), 2);
        // hooked tip (hos)
        const tx = Math.round(lx + sx * step * (leaf + 0.06));
        const ty = Math.round(ly + sy * step * (leaf + 0.06));
        ctx.set(tx, ty, 5);
        ctx.set(tx + sy * 2, ty + sx * 2, 5);
        ctx.set(tx + sy * 3, ty + sx * 2, 5);
      }
      // connecting vine lattice with small buds
      if (ox + step < W + step) {
        for (let a = 1; a < step; a++) ctx.set(Math.round(ox + a), Math.round(oy), 4);
        stepDiamond(ctx, ox + step * 0.5, oy, 1, 1, 5);
      }
      if (oy + step < H + step) {
        for (let a = 1; a < step; a++) ctx.set(Math.round(ox), Math.round(oy + a), 4);
        stepDiamond(ctx, ox, oy + step * 0.5, 1, 1, 5);
      }
    }
  }
}

/* ---------- 6. BALUCHI HOOKED DIAMONDS + MIHRAB ARCH ---------- */
function genBaluchi(m, rng) {
  const { W, H } = m;
  fillField(m, 6);
  const arch = rng() < 0.45;
  if (arch) {
    // single Mihrab prayer arch with hooked-diamond spandrels
    const aw = W * 0.62, ah = H * 0.72;
    mihrabArch(ctx, W / 2, H * 0.14, aw, ah, 2, 0);
    mihrabArch(ctx, W / 2, H * 0.18, aw * 0.82, ah * 0.9, 4, 1);
    const cx = W / 2, cy = H * 0.52;
    hookedDiamond(ctx, cx, cy, Math.min(W, H) * 0.14, 3, 2);
    rosette(ctx, cx, cy, Math.min(W, H) * 0.06, 5, 2);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      hookedDiamond(ctx, cx + sx * W * 0.26, cy + sy * H * 0.26, Math.min(W, H) * 0.06, 3, 5);
    }
    return;
  }
  // repeating hooked-diamond lattice
  const step = Math.max(10, Math.round(Math.min(W, H) / f(3.6)));
  for (let r = 0, oy = step / 2; oy < H + step; oy += step, r++) {
    const off = r % 2 ? step / 2 : 0;
    for (let ox = step / 2 + off; ox < W + step; ox += step) {
      hookedDiamond(ctx, ox, oy, step * 0.30, 3, 2);
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        stepDiamond(ctx, ox + sx * step * 0.44, oy + sy * step * 0.44, 1, 1, 5);
      }
    }
  }
}

/* ---------- 7. GEOMETRIC LATTICE ---------- */
function genGeometric(m, rng) {
  const { W, H } = m;
  fillField(m, 6);
  const step = Math.max(10, Math.round(Math.min(W, H) / f(3.5)));
  const cross = pick(rng, ['plus', 'diagonal']);
  const node = pick(rng, ['hooks', 'solid', 'dots']);
  for (let oy = step / 2; oy < H + step; oy += step) {
    for (let ox = step / 2; ox < W + step; ox += step) {
      if (cross === 'plus') {
        for (let a = -step * 0.18; a <= step * 0.18; a++) {
          ctx.set(Math.round(ox + a), Math.round(oy), 3);
          ctx.set(Math.round(ox), Math.round(oy + a), 3);
        }
      } else {
        for (let a = -step * 0.2; a <= step * 0.2; a++) {
          ctx.set(Math.round(ox + a), Math.round(oy + a), 3);
          ctx.set(Math.round(ox + a), Math.round(oy - a), 3);
        }
      }
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        const px = ox + sx * step * 0.3, py = oy + sy * step * 0.3;
        if (node === 'hooks') hookedDiamond(ctx, px, py, step * 0.10, 2, 5);
        else if (node === 'solid') stepDiamond(ctx, px, py, step * 0.1, step * 0.1, 2);
        else { ctx.set(px, py, 2); ctx.set(px + sx, py, 5); }
      }
    }
  }
}

/* ---------- 8. MODERN ABSTRACT ---------- */
function genModern(m, rng) {
  const { W, H } = m;
  const A1 = 0.4 + rng() * 0.5, A2 = 0.3 + rng() * 0.4, A3 = 0.2 + rng() * 0.3;
  const k1 = 2 / Math.max(W, H), k2 = 5 / Math.max(W, H), k3 = 9 / Math.max(W, H);
  const ph1 = rng() * 6.28, ph2 = rng() * 6.28, ph3 = rng() * 6.28;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const v = (A1 * Math.sin(x * k1 * 6.28 + y * k1 * 3 + ph1) +
                 A2 * Math.sin(x * k2 * 6.28 - y * k2 * 2.4 + ph2) +
                 A3 * Math.sin(x * k3 * 4 + y * k3 * 5.2 + ph3)) / (A1 + A2 + A3);
      ctx.set(x, y, Math.min(7, Math.max(0, Math.floor((v + 1) / 2 * 8))));
    }
  }
  const n = 2 + Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    const cx = Math.floor(W * (0.2 + rng() * 0.6));
    const cy = Math.floor(H * (0.15 + rng() * 0.7));
    const r = Math.max(3, Math.min(W, H) * (0.06 + rng() * 0.09));
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (dx * dx + dy * dy <= r * r) ctx.set(cx + dx, cy + dy, 1);
    }
    for (let a = 0; a < 6.28; a += 0.12) {
      ctx.set(Math.round(cx + Math.cos(a) * (r + 2)), Math.round(cy + Math.sin(a) * (r + 2)), 6);
    }
  }
}

/* ---------- 9. KILIM STRIPES ---------- */
function genKilim(m, rng) {
  const { W, H } = m;
  let y = 0;
  while (y < H) {
    const band = Math.max(3, Math.round(H * (0.05 + rng() * 0.1)));
    const c = Math.floor(rng() * 8);
    for (let yy = y; yy < Math.min(H, y + band); yy++) {
      for (let x = 0; x < W; x++) ctx.set(x, yy, c);
    }
    if (y + band < H && rng() < 0.8) {
      const ac = (c + 3) % 8;
      for (let x = 0; x < W; x++) ctx.set(x, y + band, ac);
      y += 1;
    }
    y += band;
  }
  const n = Math.floor(rng() * 3);
  for (let i = 0; i < n; i++) {
    stepDiamond(ctx, Math.floor(rng() * W), Math.floor(rng() * H), 5, 5, 1);
  }
}

/* ---------- 10. BAM (gradient mist) ---------- */
function genBam(m, rng) {
  const { W, H } = m;
  const ang = rng() * Math.PI;
  const dx = Math.cos(ang), dy = Math.sin(ang);
  const proj = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) proj.push(x * dx + y * dy);
  const lo = Math.min(...proj), hi = Math.max(...proj);
  const stops = [];
  const nStops = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < nStops; i++) stops.push(Math.floor(rng() * 8));
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const t = ((x * dx + y * dy) - lo) / (hi - lo);
      ctx.set(x, y, stops[Math.min(nStops - 1, Math.floor(t * nStops))]);
    }
  }
  const bw = Math.max(2, Math.round(Math.min(W, H) * 0.08));
  const bStart = lo + (hi - lo) * (0.3 + rng() * 0.4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = x * dx + y * dy;
    if (p >= bStart && p < bStart + bw) ctx.set(x, y, 2);
  }
}

/* ---------- 11. MODERN FLORAL ---------- */
function genFloral(m, rng) {
  const { W, H } = m;
  fillField(m, 5);
  const n = 3 + Math.floor(rng() * 4);
  for (let i = 0; i < n; i++) {
    const sx = Math.floor(W * (0.12 + rng() * 0.76));
    const sy = Math.floor(H * (0.2 + rng() * 0.7));
    const tipY = sy - Math.round(H * (0.12 + rng() * 0.15));
    const bend = Math.round((rng() - 0.5) * W * 0.08);
    stemLine(ctx, sx, sy, sx + bend, tipY, 4, 1);
    const pr = Math.max(2, Math.min(W, H) * (0.05 + rng() * 0.05));
    for (let a = 0; a < 6; a++) {
      stepDiamond(ctx, Math.round(sx + bend + Math.cos((a / 6) * 6.28) * pr),
                  Math.round(tipY + Math.sin((a / 6) * 6.28) * pr), 1, 1, 3);
    }
    stepDiamond(ctx, sx + bend, tipY, Math.max(1, pr * 0.4), Math.max(1, pr * 0.4), 2);
  }
}

const GENERATORS = {
  gul: genGul, filpai: genFilpai, boteh: genBoteh, lachak: genLachak,
  herati: genHerati, baluchi: genBaluchi, geometric: genGeometric,
  modern: genModern, kilim: genKilim, bam: genBam, floral: genFloral,
};
