// ───────────────────────── horse, jockey, hands, reins ─────────────────────────
// Method: smooth-blended volumes. Every muscle group / bone is an ellipsoid or a tapered capsule in a signed distance
// field, merged with a polynomial smooth-min, meshed once at load with surface nets (one continuous skin, analytic
// smooth normals), skinned with up to four bones per vertex; the weights come from the volumes each vertex lies on.
// Local horse space: +z forward (nose), +y up, +x the horse's left. Metres. Withers 1.50 m (a 14.3 hh Arabian).
const NBONE = 32, RSEG = 18;
const B_TH = 0, B_PV = 1, B_N1 = 2, B_N2 = 3, B_HD = 4, B_EL = 5, B_ER = 6, B_FS = 7, B_FA = 8, B_FC = 9, B_FP = 10, B_HT = 15, B_HG = 16, B_HC = 17, B_HP = 18,
  B_T1 = 23, B_T2 = 24, B_JS = 25, B_JT = 26, B_JL = 27, B_JR = 28, B_HL = 29, B_HR = 30, B_ID = 31;
const mirB = b => b === 5 ? 6 : (b >= 7 && b <= 10) || (b >= 15 && b <= 18) ? b + 4 : b === 27 ? 28 : b;
// rest joints [y, z]
const HJ = { body: [1.2, 0.05], pelv: [1.36, -0.30], neck: [1.27, 0.50], neck2: [1.66, 0.79], poll: [2.045, 1.11],
  fsp: [1.36, 0.40], fe: [0.90, 0.33], fk: [0.50, 0.362], ff: [0.235, 0.355], hh: [1.17, -0.60], hs: [0.93, -0.38], hk: [0.60, -0.81], hf: [0.235, -0.805],
  t1: [1.42, -0.86], t2: [1.50, -0.99], jhip: [1.86, -0.08], jsh: [1.99, 0.36] };
const HAX = [0, -0.74, 0.673], HNN = [0, 0.673, 0.74], HTILT = 0.832; // head axis (poll → muzzle), face normal
let HPO = HJ.poll, HPS = 1; // head frame origin and scale (other mounts move and scale it while they are built)
const hp = (t, n, x) => [(x || 0) * HPS, HPO[0] + HAX[1] * t * HPS + HNN[1] * n * HPS, HPO[1] + HAX[2] * t * HPS + HNN[2] * n * HPS];

// ── SDF primitives ──
let PT_ = 0; // parameter along the last evaluated capsule (for joint weights)
function mkEll(c, r, w, k, tilt, sub) {
  const cs = Math.cos(tilt || 0), sn = Math.sin(tilt || 0), cx = c[0], cy = c[1], cz = c[2], ix = 1 / r[0], iy = 1 / r[1], iz = 1 / r[2], mr = Math.min(r[0], r[1], r[2]), R = Math.max(r[1], r[2]), m = 0.07 + k;
  return { k, w, sub: !!sub, bb: [cx - r[0] - m, cx + r[0] + m, cy - R - m, cy + R + m, cz - R - m, cz + R + m],
    d(x, y, z) { x -= cx; y -= cy; z -= cz; const y2 = y * cs + z * sn, z2 = z * cs - y * sn; const ax = x * ix, ay = y2 * iy, az = z2 * iz; const k0 = Math.sqrt(ax * ax + ay * ay + az * az), bx = ax * ix, by = ay * iy, bz = az * iz, k1 = Math.sqrt(bx * bx + by * by + bz * bz); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -mr; } };
}
function mkRC(a, b, r1, r2, w, k, sx, sub) {
  sx = sx || 1; const isx = 1 / sx, ax = a[0], ay = a[1], az = a[2], bx = (b[0] - ax) * isx, by = b[1] - ay, bz = b[2] - az, l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, R = Math.max(r1, r2), m = 0.07 + k, ms = Math.min(1, sx), sg = Math.sign(rr);
  return { k, w, sub: !!sub, bb: [Math.min(a[0], b[0]) - R * Math.max(1, sx) - m, Math.max(a[0], b[0]) + R * Math.max(1, sx) + m, Math.min(a[1], b[1]) - R - m, Math.max(a[1], b[1]) + R + m, Math.min(a[2], b[2]) - R - m, Math.max(a[2], b[2]) + R + m],
    d(x, y, z) {
      const px = (x - ax) * isx, py = y - ay, pz = z - az, yy = px * bx + py * by + pz * bz, zz = yy - l2; PT_ = yy < 0 ? 0 : yy > l2 ? 1 : yy * il2;
      const qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, kk = sg * rr * rr * x2;
      if (Math.sign(zz) * a2 * z2 > kk) return (Math.sqrt(x2 + z2) * il2 - r2) * ms;
      if (Math.sign(yy) * a2 * y2 < kk) return (Math.sqrt(x2 + y2) * il2 - r1) * ms;
      return ((Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1) * ms;
    } };
}
function sdfAt(S, x, y, z) {
  x = Math.abs(x); let f = 1; const P = S.prims;
  for (let i = 0; i < P.length; i++) { const p = P[i], b = p.bb; if (x < b[0] || x > b[1] || y < b[2] || y > b[3] || z < b[4] || z > b[5]) continue; const d = p.d(x, y, z), k = p.k;
    if (!p.sub) { const hh = Math.max(k - Math.abs(f - d), 0) / k; f = Math.min(f, d) - hh * hh * k * 0.25; } else { const hh = Math.max(k - Math.abs(f + d), 0) / k; f = Math.max(f, -d) + hh * hh * k * 0.25; } }
  return S.clip ? Math.max(f, -y) : f;
}
function sdfGrad(S, x, y, z, o) { const e = 2e-3; let gx = sdfAt(S, x + e, y, z) - sdfAt(S, x - e, y, z), gy = sdfAt(S, x, y + e, z) - sdfAt(S, x, y - e, z), gz = sdfAt(S, x, y, z + e) - sdfAt(S, x, y, z - e); const l = Math.hypot(gx, gy, gz) || 1; o[0] = gx / l; o[1] = gy / l; o[2] = gz / l; return o; }
// surface point on the segment from an outside point to an inside point
function sdfCast(S, a, b) { let t0 = 0, t1 = 1; for (let i = 0; i < 16; i++) { const t = (t0 + t1) / 2; if (sdfAt(S, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t) > 0) t0 = t; else t1 = t; } return [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, a[2] + (b[2] - a[2]) * t1]; }
function buildField(S, bx, y0, y1, z0, z1, h) {
  const cx = Math.ceil(bx / h), nx = cx * 2 + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, F = new Float32Array(nx * ny * nz).fill(1), P = S.prims;
  for (let pi = 0; pi < P.length; pi++) {
    const p = P[pi], b = p.bb, k = p.k, sub = p.sub;
    const i0 = Math.max(0, Math.floor(b[0] / h)), i1 = Math.min(cx, Math.ceil(b[1] / h)), j0 = Math.max(0, Math.floor((b[2] - y0) / h)), j1 = Math.min(ny - 1, Math.ceil((b[3] - y0) / h)), k0 = Math.max(0, Math.floor((b[4] - z0) / h)), k1 = Math.min(nz - 1, Math.ceil((b[5] - z0) / h));
    for (let kk = k0; kk <= k1; kk++) { const z = z0 + kk * h; for (let j = j0; j <= j1; j++) { const y = y0 + j * h, q0 = (kk * ny + j) * nx + cx; for (let i = i0; i <= i1; i++) {
      const d = p.d(i * h, y, z), f = F[q0 + i];
      if (!sub) { const hh = Math.max(k - Math.abs(f - d), 0) / k; F[q0 + i] = Math.min(f, d) - hh * hh * k * 0.25; } else { const hh = Math.max(k - Math.abs(f + d), 0) / k; F[q0 + i] = Math.max(f, -d) + hh * hh * k * 0.25; }
    } } }
  }
  for (let kk = 0; kk < nz; kk++) for (let j = 0; j < ny; j++) { const q0 = (kk * ny + j) * nx + cx, y = y0 + j * h; for (let i = 0; i <= cx; i++) { let f = F[q0 + i]; if (S.clip && -y > f) f = -y; F[q0 + i] = f; F[q0 - i] = f; } }
  return { F, nx, ny, nz, cx, y0, z0, h };
}
// surface nets → {pos, nrm, idx}
function surfNets(G, keep) {
  const { F, nx, ny, nz, cx, y0, z0, h } = G, dx = 1, dy = nx, dz = nx * ny, vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], nrm = [], idx = [];
  const CO = [0, dx, dy, dx + dy, dz, dx + dz, dy + dz, dx + dy + dz], EA = [0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3], EB = [1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7], f8 = new Float32Array(8), g = [0, 0, 0];
  const grad = (q, o) => { o[0] = F[q + dx] - F[q - dx]; o[1] = F[q + dy] - F[q - dy]; o[2] = F[q + dz] - F[q - dz]; };
  for (let k = 1; k < nz - 2; k++) for (let j = 1; j < ny - 2; j++) for (let i = 1; i < nx - 2; i++) {
    const q = (k * ny + j) * nx + i; let m = 0; for (let c = 0; c < 8; c++) { const f = F[q + CO[c]]; f8[c] = f; if (f < 0) m |= 1 << c; }
    if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let e = 0; e < 12; e++) { const a = EA[e], b = EB[e], fa = f8[a], fb = f8[b]; if ((fa < 0) === (fb < 0)) continue; const t = fa / (fa - fb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t; n++; }
    sx /= n; sy /= n; sz /= n; const X = (i - cx + sx) * h, Y = y0 + (j + sy) * h, Z = z0 + (k + sz) * h;
    if (keep && !keep(X, Y, Z)) continue;
    let gx = 0, gy = 0, gz = 0;
    for (let c = 0; c < 8; c++) { const wx = (c & 1) ? sx : 1 - sx, wy = (c & 2) ? sy : 1 - sy, wz = (c & 4) ? sz : 1 - sz, w = wx * wy * wz; grad(q + CO[c], g); gx += g[0] * w; gy += g[1] * w; gz += g[2] * w; }
    const l = Math.hypot(gx, gy, gz) || 1; vid[q] = pos.length / 3; pos.push(X, Y, Z); nrm.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; idx.push(a, b, c, a, c, d); };
  for (let k = 2; k < nz - 2; k++) for (let j = 2; j < ny - 2; j++) for (let i = 2; i < nx - 2; i++) {
    const q = (k * ny + j) * nx + i, s = F[q] < 0;
    if (s !== (F[q + dx] < 0)) quad(vid[q - dy - dz], vid[q - dz], vid[q], vid[q - dy]);
    if (s !== (F[q + dy] < 0)) quad(vid[q - dx - dz], vid[q - dz], vid[q], vid[q - dx]);
    if (s !== (F[q + dz] < 0)) quad(vid[q - dx - dy], vid[q - dy], vid[q], vid[q - dx]);
  }
  return { pos, nrm, idx };
}
// skin weights of a point: gaussian mix of the bones of the volumes it lies on
const accW = new Float32Array(NBONE), skB = [0, 0, 0, 0], skW = [0, 0, 0, 0];
function skinW(S, x, y, z, sigma) {
  const ax = Math.abs(x), P = S.prims, m = sigma * 3 - 0.07; accW.fill(0); let tot = 0, best = 1e9, bp = null, bt = 0;
  for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.sub || p.w == null) continue; const b = p.bb; if (ax < b[0] - m || ax > b[1] + m || y < b[2] - m || y > b[3] + m || z < b[4] - m || z > b[5] + m) continue;
    const d = p.d(ax, y, z), t = PT_; if (d < best) { best = d; bp = p; bt = t; } const dd = Math.max(d, 0) / sigma, gw = Math.exp(-dd * dd); if (gw < 1e-4) continue;
    const w = p.w; if (typeof w === 'number') { accW[w] += gw; tot += gw; } else { const a = typeof w === 'function' ? w(ax, y, z, t) : w; for (let j = 0; j < a.length; j += 2) { accW[a[j]] += gw * a[j + 1]; tot += gw * a[j + 1]; } } }
  if (tot < 1e-5 && bp) { const w = bp.w; if (typeof w === 'number') accW[w] = 1; else { const a = typeof w === 'function' ? w(ax, y, z, bt) : w; for (let j = 0; j < a.length; j += 2) accW[a[j]] += a[j + 1]; } }
  let s = 0;
  for (let n = 0; n < 4; n++) { let bi = 0, bw = 0; for (let i = 0; i < NBONE; i++) if (accW[i] > bw) { bw = accW[i]; bi = i; } accW[bi] = 0; skB[n] = x < 0 ? mirB(bi) : bi; skW[n] = bw; s += bw; }
  if (s < 1e-9) { skB[0] = 0; skW[0] = 1; s = 1; } for (let n = 0; n < 4; n++) skW[n] /= s;
}

// ── geometry store: pos3 nrm3 col4 ext2 bone4 weight4 hair4 (24 floats), indexed ──
const HVS = 24;
const HG = { v: new Float32Array(1 << 21), nv: 0, i: new Uint32Array(1 << 20), ni: 0,
  vert(px, py, pz, nx, ny, nz, c0, c1, c2, c3, e0, e1, b, w, h0, h1, h2, h3) {
    if ((this.nv + 1) * HVS > this.v.length) { const n = new Float32Array(this.v.length * 2); n.set(this.v); this.v = n; }
    const o = this.nv * HVS, a = this.v; a[o] = px; a[o + 1] = py; a[o + 2] = pz; a[o + 3] = nx; a[o + 4] = ny; a[o + 5] = nz; a[o + 6] = c0; a[o + 7] = c1; a[o + 8] = c2; a[o + 9] = c3; a[o + 10] = e0; a[o + 11] = e1;
    a[o + 12] = b[0]; a[o + 13] = b[1]; a[o + 14] = b[2]; a[o + 15] = b[3]; a[o + 16] = w[0]; a[o + 17] = w[1]; a[o + 18] = w[2]; a[o + 19] = w[3]; a[o + 20] = h0 || 0; a[o + 21] = h1 || 0; a[o + 22] = h2 || 0; a[o + 23] = h3 || 0;
    return this.nv++;
  },
  tri(a, b, c) { if (this.ni + 3 > this.i.length) { const n = new Uint32Array(this.i.length * 2); n.set(this.i); this.i = n; } this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; },
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
};
const B1 = b => [b, 0, 0, 0], W1 = [1, 0, 0, 0];
const v3n = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const v3x = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ── anatomy ──
const wJ = (prev, main, next, ta, tb) => (x, y, z, t) => { const a = ta > 0 ? 0.5 * (1 - smooth(t / ta)) : 0, b = tb > 0 ? 0.5 * (1 - smooth((1 - t) / tb)) : 0; return [prev, a, main, 1 - a - b, next, b]; };
const wSp = (x, y, z) => { const g = smooth((-0.12 - z) / 0.40); return [B_TH, 1 - g, B_PV, g]; };
const wSh = (x, y, z) => { const g = smooth((1.44 - y) / 0.42) * 0.85; return [B_TH, 1 - g, B_FS, g]; };
const wTh = (x, y, z) => { const g = smooth((1.36 - y) / 0.36) * 0.9; return [B_PV, 1 - g, B_HT, g]; };
const NKA = v3n([0, HJ.poll[0] - 1.25, HJ.poll[1] - 0.50]), NKL = Math.hypot(HJ.poll[0] - 1.25, HJ.poll[1] - 0.50);
const neckS = (y, z) => ((y - 1.25) * NKA[1] + (z - 0.50) * NKA[2]) / NKL;
const wNk = (x, y, z) => { const s = neckS(y, z), a = smooth((s + 0.10) / 0.34), b = smooth((s - 0.36) / 0.30), c = smooth((s - 0.86) / 0.16); return [B_TH, 1 - a, B_N1, a * (1 - b), B_N2, b * (1 - c), B_HD, c]; };
function horseSDF() {
  const P = [], E = (c, r, w, k, tilt, sub) => P.push(mkEll(c, r, w, k || 0.05, tilt, sub)), C = (a, b, ra, rb, w, k, sx, sub) => P.push(mkRC(a, b, ra, rb, w, k || 0.05, sx, sub));
  // trunk: ribcage, withers, back, loin, croup
  E([0, 1.15, 0.22], [0.235, 0.33, 0.36], wSp, 0.06); E([0, 1.165, -0.13], [0.272, 0.295, 0.40], wSp, 0.06);
  C([0, 1.425, 0.41], [0, 1.385, 0.08], 0.075, 0.07, wSp, 0.08, 0.72);
  C([0, 1.37, 0.08], [0, 1.395, -0.42], 0.08, 0.085, wSp, 0.07); C([0.085, 1.33, 0.22], [0.10, 1.365, -0.42], 0.085, 0.092, wSp, 0.06);
  C([0, 1.40, -0.40], [0, 1.405, -0.84], 0.078, 0.062, B_PV, 0.07);
  E([0.115, 1.295, -0.60], [0.178, 0.215, 0.29], wTh, 0.07);
  E([0, 1.00, 0.02], [0.215, 0.17, 0.36], wSp, 0.07); E([0, 1.03, -0.27], [0.225, 0.185, 0.30], wSp, 0.08);
  // chest
  E([0.085, 1.03, 0.585], [0.11, 0.15, 0.11], B_TH, 0.05); C([0, 0.875, 0.52], [0, 0.835, 0.12], 0.10, 0.11, B_TH, 0.07);
  // hindquarters, thigh, buttock
  E([0.15, 1.12, -0.64], [0.182, 0.31, 0.285], wTh, 0.07, 0.15); E([0.09, 1.15, -0.865], [0.10, 0.17, 0.085], wTh, 0.05); E([0.165, 1.0, -0.37], [0.095, 0.17, 0.15], wTh, 0.08);
  E([0.18, 1.02, -0.51], [0.112, 0.245, 0.205], wTh, 0.06, -0.5);
  C([0.105, 1.15, -0.87], [0.15, 0.84, -0.735], 0.085, 0.05, wJ(B_PV, B_HT, B_HG, 0.3, 0.2), 0.06);
  E([0.20, 0.93, -0.37], [0.068, 0.085, 0.075], [B_HT, 0.6, B_HG, 0.4], 0.05);
  C([0.185, 0.90, -0.47], [0.155, 0.615, -0.80], 0.118, 0.05, wJ(B_HT, B_HG, B_HC, 0.25, 0.12), 0.05, 0.72);
  E([0.18, 0.82, -0.60], [0.055, 0.13, 0.085], B_HG, 0.04, 0.86);
  E([0.155, 0.59, -0.81], [0.042, 0.068, 0.058], [B_HG, 0.5, B_HC, 0.5], 0.03); C([0.155, 0.60, -0.83], [0.155, 0.665, -0.872], 0.03, 0.026, [B_HG, 0.6, B_HC, 0.4], 0.03, 0.8);
  C([0.155, 0.665, -0.872], [0.17, 0.84, -0.69], 0.022, 0.036, B_HG, 0.045, 0.7);
  const wc = wJ(B_HG, B_HC, B_HP, 0.2, 0.12);
  C([0.155, 0.54, -0.812], [0.155, 0.27, -0.80], 0.036, 0.031, wc, 0.025); C([0.155, 0.55, -0.842], [0.155, 0.26, -0.83], 0.024, 0.024, wc, 0.03, 0.7);
  E([0.155, 0.235, -0.808], [0.04, 0.045, 0.052], [B_HC, 0.5, B_HP, 0.5], 0.02);
  C([0.155, 0.215, -0.80], [0.155, 0.115, -0.748], 0.033, 0.035, B_HP, 0.02);
  C([0.155, 0.09, -0.742], [0.155, 0.015, -0.722], 0.046, 0.060, B_HP, 0.012); E([0.155, 0.045, -0.775], [0.045, 0.045, 0.04], B_HP, 0.01);
  // shoulder, upper arm, foreleg
  E([0.185, 1.20, 0.44], [0.085, 0.26, 0.16], wSh, 0.06, -0.55); E([0.165, 1.07, 0.60], [0.085, 0.09, 0.08], wSh, 0.05);
  E([0.20, 1.02, 0.38], [0.075, 0.17, 0.14], wSh, 0.05, 0.6);
  E([0.185, 0.905, 0.31], [0.055, 0.06, 0.06], [B_FS, 0.5, B_FA, 0.5], 0.04);
  C([0.17, 0.90, 0.35], [0.165, 0.525, 0.362], 0.09, 0.046, wJ(B_FS, B_FA, B_FC, 0.2, 0.12), 0.045, 0.78);
  E([0.172, 0.80, 0.385], [0.058, 0.125, 0.07], B_FA, 0.04);
  E([0.165, 0.50, 0.367], [0.047, 0.062, 0.05], [B_FA, 0.5, B_FC, 0.5], 0.025);
  const wf = wJ(B_FA, B_FC, B_FP, 0.2, 0.12);
  C([0.165, 0.46, 0.362], [0.165, 0.265, 0.36], 0.032, 0.030, wf, 0.02); C([0.165, 0.46, 0.335], [0.165, 0.255, 0.332], 0.022, 0.023, wf, 0.03, 0.7);
  E([0.165, 0.235, 0.352], [0.039, 0.044, 0.05], [B_FC, 0.5, B_FP, 0.5], 0.02);
  C([0.165, 0.215, 0.36], [0.165, 0.115, 0.412], 0.032, 0.034, B_FP, 0.02);
  C([0.165, 0.09, 0.418], [0.165, 0.015, 0.44], 0.046, 0.060, B_FP, 0.012); E([0.165, 0.045, 0.385], [0.044, 0.045, 0.04], B_FP, 0.01);
  // neck: deep at the shoulder, narrowing to the throat-latch, arched crest
  C([0, 1.25, 0.50], [0, 1.56, 0.70], 0.228, 0.168, wNk, 0.08, 0.52); C([0, 1.56, 0.70], [0, 1.84, 0.92], 0.168, 0.118, wNk, 0.06, 0.58); C([0, 1.84, 0.92], [0, 2.0, 1.09], 0.118, 0.092, wNk, 0.05, 0.68);
  C([0, 1.43, 0.355], [0, 1.70, 0.58], 0.068, 0.064, wNk, 0.09, 0.95); C([0, 1.70, 0.58], [0, 1.935, 0.81], 0.064, 0.056, wNk, 0.08, 0.95); C([0, 1.935, 0.81], [0, 2.065, 1.01], 0.056, 0.046, wNk, 0.07, 0.9);
  E([0.075, 1.36, 0.52], [0.075, 0.2, 0.13], wNk, 0.07, -0.55);
  // head: broad forehead, big jowl, dished face, small muzzle, flared nostrils
  E(hp(0.085, 0.0), [0.098, 0.085, 0.12], B_HD, 0.04, HTILT); E(hp(0.15, 0.04), [0.085, 0.05, 0.085], B_HD, 0.04, HTILT);
  E(hp(0.17, 0.012, 0.082), [0.035, 0.04, 0.045], B_HD, 0.025, HTILT); E(hp(0.165, -0.095, 0.052), [0.052, 0.085, 0.105], B_HD, 0.035, HTILT);
  C(hp(0.16, 0.0), hp(0.40, -0.012), 0.07, 0.05, B_HD, 0.05); C(hp(0.22, -0.115), hp(0.42, -0.058), 0.05, 0.034, B_HD, 0.04, 0.9);
  E(hp(0.445, -0.012), [0.05, 0.052, 0.055], B_HD, 0.035, HTILT); E(hp(0.462, 0.02, 0.034), [0.026, 0.028, 0.032], B_HD, 0.02, HTILT); E(hp(0.455, -0.055), [0.036, 0.032, 0.04], B_HD, 0.025, HTILT);
  E(hp(0.484, 0.018, 0.047), [0.011, 0.013, 0.016], null, 0.008, HTILT, true);
  // ears: small, leaf-shaped, tips curving in
  { const b = hp(0.012, 0.045, 0.058), m = [b[0] + 0.02, b[1] + 0.066, b[2] + 0.016], t = [m[0] - 0.008, m[1] + 0.058, m[2] + 0.02], we = (x, y, z, t) => { const g = smooth(t / 0.5); return [B_HD, 1 - g, B_EL, g]; };
    C(b, m, 0.022, 0.027, we, 0.02); C(m, t, 0.027, 0.007, B_EL, 0.012);
    C([b[0] + 0.022, b[1] + 0.04, b[2] + 0.034], [t[0] + 0.004, t[1] - 0.012, t[2] + 0.016], 0.013, 0.004, null, 0.008, 1, true); }
  // dock of the tail, carried high
  C([0, 1.42, -0.86], [0, 1.50, -0.99], 0.05, 0.036, wJ(B_PV, B_T1, B_T2, 0.4, 0.3), 0.04); C([0, 1.50, -0.99], [0, 1.485, -1.12], 0.036, 0.022, wJ(B_T1, B_T2, B_T2, 0.3, 0), 0.03);
  return { prims: P, clip: true };
}
// coat paint masks from the rest position and the skin weights (skB/skW of the vertex)
function coatMasks(x, y, z, o) {
  let leg = 0, trunk = 0, n1 = 0, n2 = 0, hd = 0, ear = 0;
  for (let i = 0; i < 4; i++) { const b = skB[i], w = skW[i]; if (b === 4) hd += w; else if (b === 5 || b === 6) ear += w; else if (b === 2) n1 += w; else if (b === 3) n2 += w; else if (b === 0 || b === 1 || b === 7 || b === 11 || b === 15 || b === 19) trunk += w; else if (b < 23) leg += w; }
  const dy = y - HJ.poll[0], dz = z - HJ.poll[1], t = dy * HAX[1] + dz * HAX[2], nn = dy * HNN[1] + dz * HNN[2];
  const muz = hd * smooth((t - 0.37) / 0.09), eyeD = Math.hypot(Math.abs(x) - 0.0985, t - 0.172, nn - 0.015), eyeS = hd * (1 - smooth((eyeD - 0.03) / 0.03)), hoof = leg * smooth((0.10 - y) / 0.012);
  o[0] = Math.max(leg * smooth((0.76 - y) / 0.28), ear * 0.55); // dark points
  o[1] = trunk * (0.3 + 0.7 * smooth((y - 0.85) / 0.25)) * (1 - 0.5 * smooth((z - 0.35) / 0.3)) + 0.5 * n1 + 0.3 * n2; // dapples
  o[2] = (hd + ear * 0.5) * (1 - muz); // paler face
  o[3] = hd > 0.5 ? Math.exp(-(x * x) / (0.035 * 0.035)) * (nn > -0.01 ? clamp(1 - 0.6 * Math.abs(t - 0.13) / 0.33, 0, 1) * smooth((t - 0.04) / 0.05) : 0) : leg > 0.3 ? smooth((0.52 - y) / 0.42) : 0; // blaze / socks
  o[4] = Math.max(muz, eyeS, hoof); // dark skin
}
const cmTmp = [0, 0, 0, 0, 0, 0, 0, 0, 0];
// emit an SDF mesh as coat skin; returns [frontTris, restTris] index lists (front = what the rider can see)
function emitSkin(S, G, keep, sigma, sink, mf) {
  const M = surfNets(G, keep), n = M.pos.length / 3, base = HG.nv;
  for (let i = 0; i < n; i++) { const x = M.pos[i * 3], y = M.pos[i * 3 + 1], z = M.pos[i * 3 + 2]; skinW(S, x, y, z, sigma); if (mf) mf(x, y, z, M.nrm[i * 3], M.nrm[i * 3 + 1], M.nrm[i * 3 + 2], cmTmp); else { coatMasks(x, y, z, cmTmp); cmTmp[5] = cmTmp[6] = cmTmp[7] = cmTmp[8] = 0; }
    const dk = sink ? sink(x, y, z) : 0; HG.vert(x - M.nrm[i * 3] * dk, y - M.nrm[i * 3 + 1] * dk, z - M.nrm[i * 3 + 2] * dk, M.nrm[i * 3], M.nrm[i * 3 + 1], M.nrm[i * 3 + 2], cmTmp[0], cmTmp[1], cmTmp[2], cmTmp[3], 1, cmTmp[4], skB, skW, cmTmp[5], cmTmp[6], cmTmp[7], cmTmp[8]); }
  const fr = [], re = [];
  for (let i = 0; i < M.idx.length; i += 3) { const a = M.idx[i], b = M.idx[i + 1], c = M.idx[i + 2], zc = (M.pos[a * 3 + 2] + M.pos[b * 3 + 2] + M.pos[c * 3 + 2]) / 3; (zc > 0.3 ? fr : re).push(base + a, base + b, base + c); }
  return [fr, re];
}
// plain-material SDF mesh (jockey, glove, sleeve): colour and slot from the nearest volume
function emitSolid(S, G, sigma, xf) {
  const M = surfNets(G, null), n = M.pos.length / 3, base = HG.nv, P = S.prims;
  for (let i = 0; i < n; i++) { let x = M.pos[i * 3], y = M.pos[i * 3 + 1], z = M.pos[i * 3 + 2], nx = M.nrm[i * 3], ny = M.nrm[i * 3 + 1], nz = M.nrm[i * 3 + 2];
    skinW(S, x, y, z, sigma); let best = 1e9, m = null; const ax = S.asym ? x : Math.abs(x); for (const p of P) { if (p.sub || !p.m) continue; const d = p.d(ax, y, z); if (d < best) { best = d; m = p.m; } }
    if (xf) { x = -x; nx = -nx; for (let k = 0; k < 4; k++) if (skB[k] === B_HR) skB[k] = B_HL; }
    HG.vert(x, y, z, nx, ny, nz, m[1], m[2], m[3], m[4], m[0], 0, skB, skW); }
  for (let i = 0; i < M.idx.length; i += 3) HG.tri(base + M.idx[i], base + M.idx[i + 1], base + M.idx[i + 2]);
}
// parametric closed surface in plain material
function emitSurf(nu, nv, f, mat, bone) {
  const base = HG.nv, e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = f(u, v), a = f(u + e, v), b = f(u - e, v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e));
    let n = v3x([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]); const l = Math.hypot(n[0], n[1], n[2]); n = l < 1e-12 ? [0, 1, 0] : [n[0] / l, n[1] / l, n[2] / l];
    if (p.length >= 6 && n[0] * (p[0] - p[3]) + n[1] * (p[1] - p[4]) + n[2] * (p[2] - p[5]) < 0) n = [-n[0], -n[1], -n[2]];
    HG.vert(p[0], p[1], p[2], n[0], n[1], n[2], mat[1], mat[2], mat[3], mat[4], mat[0], 0, B1(bone), W1); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; HG.quad(a, a + 1, a + nu + 2, a + nu + 1); }
}
const emitBall = (c, r, nu, nv, mat, bone) => emitSurf(nu, nv, (u, v) => { const th = u * 6.2831853, ph = (v - 0.5) * 3.14159265, cp = Math.cos(ph); return [c[0] + Math.cos(th) * cp * r[0], c[1] + Math.sin(ph) * r[1], c[2] + Math.sin(th) * cp * r[2], c[0], c[1], c[2]]; }, mat, bone);
// leather strap lying on the skin: pts = surface points; weights from the skin unless a bone function is given
const gTmp = [0, 0, 0];
function emitStrap(S, pts, width, thick, mat, closed, wfn) {
  const n = pts.length, base = HG.nv;
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], T = v3n([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const g = p.n || sdfGrad(S, p[0], p[1], p[2], gTmp).slice(), Bn = v3n(v3x(g, T)), hw = width / 2;
    if (wfn) wfn(i / (n - 1)); else skinW(S, p[0], p[1], p[2], 0.03);
    const o = 0.0015;
    HG.vert(p[0] - Bn[0] * hw + g[0] * o, p[1] - Bn[1] * hw + g[1] * o, p[2] - Bn[2] * hw + g[2] * o, -Bn[0], -Bn[1], -Bn[2], mat[1], mat[2], mat[3], mat[4], mat[0], 0, skB, skW);
    HG.vert(p[0] - Bn[0] * hw * 0.8 + g[0] * thick, p[1] - Bn[1] * hw * 0.8 + g[1] * thick, p[2] - Bn[2] * hw * 0.8 + g[2] * thick, g[0] - Bn[0] * 0.5, g[1] - Bn[1] * 0.5, g[2] - Bn[2] * 0.5, mat[1], mat[2], mat[3], mat[4], mat[0], 0, skB, skW);
    HG.vert(p[0] + Bn[0] * hw * 0.8 + g[0] * thick, p[1] + Bn[1] * hw * 0.8 + g[1] * thick, p[2] + Bn[2] * hw * 0.8 + g[2] * thick, g[0] + Bn[0] * 0.5, g[1] + Bn[1] * 0.5, g[2] + Bn[2] * 0.5, mat[1], mat[2], mat[3], mat[4], mat[0], 0, skB, skW);
    HG.vert(p[0] + Bn[0] * hw + g[0] * o, p[1] + Bn[1] * hw + g[1] * o, p[2] + Bn[2] * hw + g[2] * o, Bn[0], Bn[1], Bn[2], mat[1], mat[2], mat[3], mat[4], mat[0], 0, skB, skW);
  }
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) { const a = base + i * 4, b = base + ((i + 1) % n) * 4; for (let k = 0; k < 3; k++) HG.quad(a + k, a + k + 1, b + k + 1, b + k); }
}
// ring of surface points around an axis point: plane spanned by (e1, e2), angles a0..a1
function ringPts(S, c, e1, e2, a0, a1, n) { const o = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, cs = Math.cos(a) * 0.45, sn = Math.sin(a) * 0.45; o.push(sdfCast(S, [c[0] + e1[0] * cs + e2[0] * sn, c[1] + e1[1] * cs + e2[1] * sn, c[2] + e1[2] * cs + e2[2] * sn], c)); } return o; }
const LEATHER = [0, 0.04, 0.023, 0.014, 0.3], STEEL = [0, 0.22, 0.22, 0.23, 0.8];
function emitTack(S, lod) {
  const X = [1, 0, 0], q = lod < 1 ? 0.6 : 1, seg = n => Math.max(4, Math.round(n * q));
  // bridle
  emitStrap(S, ringPts(S, hp(0.335, -0.03), HNN, X, 0, 6.2832, seg(22)).slice(0, -1), 0.018, 0.005, LEATHER, true);        // noseband
  emitStrap(S, ringPts(S, hp(-0.03, -0.035), HNN, X, -2.0, 2.0, seg(18)), 0.018, 0.005, LEATHER, false);                    // crown piece (behind the ears)
  emitStrap(S, ringPts(S, hp(0.062, -0.03), HNN, X, -1.35, 1.35, seg(14)), 0.015, 0.005, LEATHER, false);                   // browband
  emitStrap(S, ringPts(S, hp(0.035, -0.06), v3n([0, HNN[1] - 0.45 * HAX[1], HNN[2] - 0.45 * HAX[2]]), X, 1.9, 4.38, seg(16)), 0.012, 0.004, LEATHER, false); // throat-latch
  for (const s of [-1, 1]) {
    const pts = []; const K = [[0.0, -0.045], [0.07, -0.04], [0.15, -0.05], [0.25, -0.045], [0.335, -0.035], [0.40, -0.04]];
    for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < (i === K.length - 2 ? 4 : 3); j++) { const t = j / 3, a = hp(lerp(K[i][0], K[i + 1][0], t), lerp(K[i][1], K[i + 1][1], t)); pts.push(sdfCast(S, [s * 0.4, a[1], a[2]], a)); }
    emitStrap(S, pts, 0.014, 0.0045, LEATHER, false);                                                                        // cheek piece
    const br = hp(0.405, -0.042, s * 0.052); emitBall(br, [0.004, 0.024, 0.024], 8, 5, STEEL, B_HD);                         // bit ring
    const e = hp(0.172, 0.015, s * 0.1025); emitBall(e, [0.021 * HPS, 0.025 * HPS, 0.027 * HPS], lod < 1 ? 7 : 12, lod < 1 ? 5 : 8, [0, 0.012, 0.008, 0.006, 0.97], B_HD); // eye
  }
}
function emitSaddle(S, lod, dy) { dy = dy || 0;
  // saddle cloth (silk), girth, saddle
  const nu = lod < 1 ? 8 : 14, nv = lod < 1 ? 5 : 8, base = HG.nv, CL = [3, 0.62, 0.62, 0.62, 0.2];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = (i / nu - 0.5) * 2.5, z = lerp(-0.2, 0.3, j / nv), c = [0, 1.12, z], p = sdfCast(S, [Math.sin(a) * 0.5, 1.12 + Math.cos(a) * 0.5, z], c), g = sdfGrad(S, p[0], p[1], p[2], gTmp), ed = (i === 0 || i === nu || j === 0 || j === nv) ? 0.002 : 0.011;
    skinW(S, p[0], p[1], p[2], 0.03); HG.vert(p[0] + g[0] * ed, p[1] + g[1] * ed, p[2] + g[2] * ed, g[0], g[1], g[2], CL[1], CL[2], CL[3], CL[4], 3, 0, skB, skW); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i; HG.quad(a, a + 1, a + nu + 2, a + nu + 1); }
  const gp = ringPts(S, [0, 1.13, 0.2], [0, 1, 0], [1, 0, 0], 0, 6.2832, lod < 1 ? 16 : 28).slice(0, -1); for (const p of gp) { const g = sdfGrad(S, p[0], p[1], p[2], gTmp); p[0] += g[0] * 0.012; p[1] += g[1] * 0.012; p[2] += g[2] * 0.012; }
  emitStrap(S, gp, 0.055, 0.006, [0, 0.03, 0.025, 0.022, 0.25], true);
  emitSurf(lod < 1 ? 8 : 12, lod < 1 ? 5 : 7, (u, v) => { const th = u * 6.2831853, ph = (v - 0.5) * 3.14159265, cp = Math.cos(ph), z = Math.sin(th) * cp; return [Math.cos(th) * cp * 0.13, 1.468 + dy + Math.sin(ph) * 0.035 + z * z * 0.035, 0.07 + z * 0.2, 0, 1.45 + dy, 0.07]; }, [0, 0.05, 0.028, 0.016, 0.6], B_TH);
}
// hair lock: a tapering ribbon draped over the skin; aN = tangent, aC = (shade, across, along, tail), aH = (stream delta, along)
function emitLock(S, root, d0, len, nseg, width, grav, off, Wd, tail, r, wide, ref0, shade) {
  const pts = [root.slice()], seg = len / nseg, g = [0, 0, 0]; let d = v3n(d0), p = root.slice();
  for (let j = 0; j < nseg; j++) { d = v3n([d[0] + grav[0], d[1] + grav[1], d[2] + grav[2]]); p = [p[0] + d[0] * seg, p[1] + d[1] * seg, p[2] + d[2] * seg];
    if (S) for (let it = 0; it < 2; it++) { const f = sdfAt(S, p[0], p[1], p[2]); if (f < off) { sdfGrad(S, p[0], p[1], p[2], g); p[0] += g[0] * (off - f); p[1] += g[1] * (off - f); p[2] += g[2] * (off - f); } }
    pts.push(p); }
  const ph = r(), sh0 = r(), sh = shade == null ? sh0 : shade, base = HG.nv, nc = wide ? 3 : 2, sw = v3n(v3x(Wd, [0.5, 1, 0.1])), bb = skB.slice(), bw = skW.slice();
  let ref = ref0 || [0, 1, 0];
  for (let j = 0; j <= nseg; j++) { const k = j / nseg, a = pts[Math.max(0, j - 1)], b = pts[Math.min(nseg, j + 1)], T = v3n([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), q = pts[j];
    if (S && !ref0) { sdfGrad(S, q[0], q[1], q[2], g); ref = g.slice(); }
    let wd = v3x(T, ref); if (Math.hypot(wd[0], wd[1], wd[2]) < 0.2) wd = v3x(T, [0, 0, 1]); wd = v3n(wd);
    const hw = width * 0.5 * (0.05 + 0.95 * Math.pow(1 - k, 0.7)) * (0.55 + 0.45 * Math.min(1, k * 5));
    for (let c = 0; c < nc; c++) { const u = nc === 3 ? c - 1 : c * 2 - 1, lift = nc === 3 && c === 1 ? 0.004 : 0;
      const x = q[0] + wd[0] * hw * u + ref[0] * lift, y = q[1] + wd[1] * hw * u + ref[1] * lift, z = q[2] + wd[2] * hw * u + ref[2] * lift;
      const sx = root[0] + Wd[0] * len * k + sw[0] * hw * u, sy = root[1] + Wd[1] * len * k + sw[1] * hw * u, sz = root[2] + Wd[2] * len * k + sw[2] * hw * u;
      HG.vert(x, y, z, T[0], T[1], T[2], sh, u, k, tail, 2, ph, bb, bw, sx - x, sy - y, sz - z, k); } }
  for (let j = 0; j < nseg; j++) for (let c = 0; c < nc - 1; c++) { const a = base + j * nc + c; HG.quad(a, a + 1, a + nc + 1, a + nc); }
}
function emitMane(S, lod) {
  const r = mulberry(4711), side = -1, n = lod < 1 ? 36 : 120, wide = lod >= 1;
  for (let lay = 0; lay < (lod < 1 ? 2 : 3); lay++) for (let i = 0; i < n; i++) {
    const s = lerp(0.08, 0.955, (i + r() * 0.8) / n), cy = 1.25 + NKA[1] * NKL * s, cz = 0.50 + NKA[2] * NKL * s;
    const root = sdfCast(S, [0, cy + NKA[2] * 0.5, cz - NKA[1] * 0.5], [0, cy, cz]); root[0] = side * 0.006 * (lay + r());
    skinW(S, 0, root[1] - 0.01, root[2], 0.03);
    const len = (0.15 + 0.15 * r() * r() + 0.05 * r() - lay * 0.02) * (1 - 0.5 * smooth((s - 0.8) / 0.18)) * (0.6 + 0.4 * smooth(s / 0.2));
    emitLock(S, root, [side * (0.9 + 0.3 * r()), 0.5, (r() - 0.5) * 1.1 - 0.2], len, lod < 1 ? 4 : 7, (0.022 + 0.022 * r()) * (lod < 1 ? 2.2 : 1), [0, -0.6, 0], 0.006 + lay * 0.005 + r() * 0.003, v3n([side * (0.1 + 0.3 * r()), -0.25 + 0.3 * r(), -1]), 0, r, wide);
  }
  // forelock: between the ears, down the forehead
  for (let i = 0; i < (lod < 1 ? 5 : 16); i++) { const c = hp(0.035 + r() * 0.02, 0.0, (r() - 0.5) * 0.05), root = sdfCast(S, [c[0], c[1] + HNN[1] * 0.3, c[2] + HNN[2] * 0.3], c);
    skinW(S, root[0], root[1], root[2], 0.03);
    emitLock(S, root, [(r() - 0.6) * 0.4, HAX[1] + 0.3, HAX[2] + 0.15], 0.10 + 0.07 * r(), lod < 1 ? 3 : 5, 0.028 * (lod < 1 ? 1.5 : 1), [0, -0.55, -0.3], 0.006 + r() * 0.006, v3n([(r() - 0.5) * 0.4, 0.75, -0.65]), 0, r, wide); }
}
function emitTail(S, lod) {
  const r = mulberry(977), n = lod < 1 ? 30 : 84, wide = lod >= 1;
  for (let i = 0; i < n; i++) { const t = Math.pow(r(), 0.8), a = r() * 6.2832;
    const c = t < 0.5 ? [0, lerp(1.43, 1.50, t * 2), lerp(-0.88, -0.99, t * 2)] : [0, lerp(1.50, 1.485, t * 2 - 1), lerp(-0.99, -1.125, t * 2 - 1)];
    const rad = lerp(0.04, 0.012, t), root = [Math.cos(a) * rad, c[1] + Math.sin(a) * rad * 0.8, c[2]];
    skB[0] = t < 0.45 ? B_T1 : B_T2; skB[1] = skB[2] = skB[3] = 0; skW[0] = 1; skW[1] = skW[2] = skW[3] = 0;
    const len = lerp(0.50, 0.82, r()) * (0.75 + 0.25 * t);
    emitLock(null, root, [Math.cos(a) * 0.35, 0.25 + Math.sin(a) * 0.3, -1], len, lod < 1 ? 5 : 9, (0.035 + 0.03 * r()) * (lod < 1 ? 1.8 : 1), [0, -0.42, 0.02], 0, v3n([Math.cos(a) * 0.1 + (r() - 0.5) * 0.1, -0.2 + Math.sin(a) * 0.09 + (r() - 0.5) * 0.09, -1]), 1, r, wide); }
}
// skinned rein for rivals / the chase camera: bit ring → jockey's hand
function emitStaticReins() {
  for (const s of [-1, 1]) { const a = hp(0.405, -0.042, s * 0.056), b = [s * 0.125, 1.73, 0.70], pts = [], n = 8;
    for (let i = 0; i <= n; i++) { const t = i / n, p = [lerp(a[0], b[0], t) + s * 0.03 * Math.sin(t * 3.14), lerp(a[1], b[1], t) - 0.03 * Math.sin(t * 3.14), lerp(a[2], b[2], t)]; p.n = [s, 0.2, 0]; pts.push(p); }
    emitStrap(null, pts, 0.016, 0.004, LEATHER, false, t => { skB[0] = B_HD; skB[1] = s < 0 ? B_JR : B_JL; skB[2] = skB[3] = 0; skW[0] = 1 - t; skW[1] = t; skW[2] = skW[3] = 0; }); }
}
function jockeySDF() {
  const P = [], SK = [3, 1, 1, 1, 0.3], BR = [0, 0.50, 0.48, 0.44, 0.15], BT = [0, 0.02, 0.02, 0.022, 0.7], GV = [0, 0.10, 0.06, 0.035, 0.3], HM = [3, 1, 1, 1, 0.75], FC = [0, 0.45, 0.28, 0.2, 0.2], GG = [0, 0.02, 0.02, 0.025, 0.9];
  const E = (c, r, w, m, k, tilt) => { const p = mkEll(c, r, w, k || 0.03, tilt); p.m = m; P.push(p); }, C = (a, b, ra, rb, w, m, k, sx) => { const p = mkRC(a, b, ra, rb, w, k || 0.03, sx); p.m = m; P.push(p); };
  const wt = (x, y, z, t) => { const g = smooth(t / 0.35); return [B_JS, 1 - g, B_JT, g]; };
  E([0, 1.845, -0.10], [0.15, 0.115, 0.14], B_JS, BR, 0.04);
  C([0, 1.90, -0.01], [0, 2.0, 0.33], 0.118, 0.12, wt, SK, 0.04, 1.3);
  E([0.14, 1.995, 0.35], [0.075, 0.07, 0.075], B_JT, SK, 0.04);
  C([0, 2.03, 0.40], [0, 2.07, 0.46], 0.055, 0.055, B_JT, FC, 0.02);
  E([0, 2.135, 0.51], [0.108, 0.10, 0.118], B_JT, HM, 0.01, -0.2); E([0, 2.085, 0.565], [0.07, 0.07, 0.065], B_JT, FC, 0.015); E([0, 2.115, 0.60], [0.075, 0.028, 0.035], B_JT, GG, 0.01);
  C([0.11, 1.83, -0.10], [0.255, 1.71, 0.25], 0.088, 0.066, B_JS, BR, 0.04);
  C([0.255, 1.71, 0.25], [0.30, 1.38, 0.06], 0.062, 0.046, B_JS, BT, 0.02); C([0.30, 1.36, 0.05], [0.31, 1.325, 0.20], 0.042, 0.036, B_JS, BT, 0.015);
  C([0.155, 1.985, 0.36], [0.215, 1.81, 0.49], 0.058, 0.047, wJ(B_JT, B_JL, B_JL, 0.3, 0), SK, 0.03);
  C([0.215, 1.81, 0.49], [0.135, 1.74, 0.68], 0.046, 0.037, B_JL, SK, 0.025); E([0.125, 1.73, 0.715], [0.038, 0.042, 0.048], B_JL, GV, 0.012);
  return { prims: P, clip: false };
}
// the rider's right hand in its own frame: wrist at the origin, knuckles towards -z, thumb on top (+y), back of the hand +x
function handSDF() {
  const P = [], GL = [0, 0.04, 0.024, 0.016, 0.15], GD = [0, 0.028, 0.017, 0.012, 0.12]; // matte leather gloves
  const E = (c, r, m, k, tilt) => { const p = mkEll(c, r, B_HR, k || 0.008, tilt); p.m = m; P.push(p); }, C = (a, b, ra, rb, m, k, sx) => { const p = mkRC(a, b, ra, rb, B_HR, k || 0.008, sx); p.m = m; P.push(p); };
  E([0.005, 0.0, -0.052], [0.021, 0.044, 0.052], GL, 0.012); C([0, 0, 0.01], [0.002, 0, -0.03], 0.03, 0.033, GL, 0.012, 0.78);
  E([-0.011, 0.02, -0.046], [0.015, 0.024, 0.03], GL, 0.01);
  for (let i = 0; i < 4; i++) { const y = 0.033 - 0.0215 * i, s = [1, 1.06, 1, 0.84][i], r = [0.0118, 0.012, 0.0114, 0.0102][i], dz = [0, -0.003, 0, 0.006][i];
    const K = [0.014, y, -0.094 + dz], A = [0.0, y - 0.002, K[2] - 0.031 * s], B2 = [-0.023 * s, y - 0.003, A[2] + 0.012 * s], T = [-0.027 * s, y - 0.002, B2[2] + 0.027 * s];
    E([0.016, y, K[2] + 0.004], [0.012, 0.0125, 0.014], GL, 0.006);
    C(K, A, r, r * 0.95, GL, 0.006); C(A, B2, r * 0.95, r * 0.88, GL, 0.005); C(B2, T, r * 0.88, r * 0.8, GL, 0.005); }
  C([-0.006, 0.03, -0.028], [-0.012, 0.05, -0.066], 0.017, 0.0135, GL, 0.01); C([-0.012, 0.05, -0.066], [-0.016, 0.052, -0.093], 0.0135, 0.012, GL, 0.006); C([-0.016, 0.052, -0.093], [-0.019, 0.046, -0.114], 0.012, 0.0105, GL, 0.005);
  C([0, 0, 0.012], [0, 0, 0.034], 0.035, 0.037, GD, 0.004, 0.82);
  return { prims: P, clip: false, asym: true };
}
function sleeveSDF() {
  const P = [], SK = [3, 0.62, 0.62, 0.64, 0.25], C = (a, b, ra, rb, k, sx) => { const p = mkRC(a, b, ra, rb, B_HR, k, sx); p.m = SK; P.push(p); }, E = (c, r, k, tilt) => { const p = mkEll(c, r, B_HR, k, tilt); p.m = SK; P.push(p); };
  C([0, 0, 0.03], [0.004, -0.004, 0.46], 0.039, 0.062, 0.02, 0.92); C([0, 0, 0.026], [0, 0, 0.05], 0.043, 0.043, 0.006, 0.9);
  const r = mulberry(31); for (let i = 0; i < 4; i++) { const z = 0.09 + i * 0.085 + r() * 0.04, R = 0.034 + z * 0.05; E([(r() - 0.5) * 0.02, (r() - 0.5) * 0.02, z], [R, R, 0.02 + r() * 0.012], 0.04, (r() - 0.5) * 0.6); }
  return { prims: P, clip: false, asym: true };
}
// asymmetric field (hands): evaluate every lattice point
function buildFieldFull(S, x0, x1, y0, y1, z0, z1, h) {
  const nx = Math.ceil((x1 - x0) / h) + 1, ny = Math.ceil((y1 - y0) / h) + 1, nz = Math.ceil((z1 - z0) / h) + 1, F = new Float32Array(nx * ny * nz), sv = Math.abs; let q = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * h, y = y0 + j * h, z = z0 + k * h; let f = 1; for (const p of S.prims) { const d = p.d(x, y, z), kk = p.k, hh = Math.max(kk - sv(f - d), 0) / kk; f = Math.min(f, d) - hh * hh * kk * 0.25; } F[q++] = f; }
  return { F, nx, ny, nz, cx: -x0 / h, y0, z0, h };
}

const HM = {}; // index ranges
let hVBO = null, hIBO = null, hVAO = null, rVBO = null, rVAO = null, rData = null, texCoat = null;
const mark = () => HG.ni, range = a => ({ first: a, count: HG.ni - a });
function buildHorses() {
  const tB0 = performance.now();
  const S = horseSDF(), J = jockeySDF();
  // neck cut: the head and upper neck are meshed on a finer lattice; the two skins overlap by one coarse cell
  const cy = 1.25 + NKA[1] * NKL * 0.62, cz = 0.50 + NKA[2] * NKL * 0.62, side = (x, y, z) => (y - cy) * NKA[1] + (z - cz) * NKA[2];
  const jock = lod => emitSolid(J, buildField(J, 0.40, 1.24, 2.30, -0.30, 0.80, lod < 1 ? 0.034 : 0.022), 0.02);
  for (const lod of [1, 0.5]) {
    const hb = lod < 1 ? 0.038 : 0.02, hh = lod < 1 ? 0.022 : 0.01;
    const GB = buildField(S, 0.38, -0.05, 2.14, -1.20, 1.24, hb), GH = buildField(S, 0.16, 1.46, 2.32, 0.58, 1.56, hh);
    const [f1, r1] = emitSkin(S, GB, (x, y, z) => side(x, y, z) < hb * 2.6, 0.03, (x, y, z) => 0.006 * smooth(side(x, y, z) / hb)), [f2] = emitSkin(S, GH, (x, y, z) => side(x, y, z) >= -hh, 0.03);
    const m0 = mark(); for (const i of f1) HG.i[HG.ni++] = i; for (const i of f2) HG.i[HG.ni++] = i; const mt_ = mark();
    emitTack(S, lod); const m1 = mark(); emitMane(S, lod); const m2 = mark();
    for (const i of r1) HG.i[HG.ni++] = i;
    emitSaddle(S, lod); emitStaticReins(); const mj = mark(); jock(lod); const m3 = mark(); emitTail(S, lod);
    HM[lod === 1 ? 'hi' : 'lo'] = { skinF: { first: m0, count: mt_ - m0 }, fp: { first: m0, count: m1 - m0 }, mane: { first: m1, count: m2 - m1 }, rest: { first: m2, count: m3 - m2 }, tail: range(m3), all: range(m0), jock: { first: mj, count: m3 - mj } };
  }
  // hands + sleeves (right, then mirrored left)
  const H = handSDF(), GHd = buildFieldFull(H, -0.052, 0.05, -0.066, 0.08, -0.14, 0.046, 0.0044), SL = sleeveSDF(), GS = buildFieldFull(SL, -0.10, 0.10, -0.10, 0.10, 0.0, 0.50, 0.014);
  const m2 = mark(); for (const xf of [false, true]) { emitSolid(H, GHd, 0.01, xf); emitSolid(SL, GS, 0.01, xf); } HM.hands = range(m2);
  // GPU buffers
  const B = HVS * 4, attribs = () => { for (let i = 0; i < 7; i++) gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, B, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, B, 12); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 24); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, B, 40);
    gl.vertexAttribPointer(4, 4, gl.FLOAT, false, B, 48); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, B, 64); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, B, 80); };
  hVAO = gl.createVertexArray(); gl.bindVertexArray(hVAO);
  hVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, hVBO); gl.bufferData(gl.ARRAY_BUFFER, HG.v.subarray(0, HG.nv * HVS), gl.STATIC_DRAW); attribs();
  hIBO = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, hIBO); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, HG.i.subarray(0, HG.ni), gl.STATIC_DRAW);
  // dynamic reins: three straps (left rein, right rein, bridge between the hands), RSEG segments each, 4 vertices a ring
  rData = new Float32Array(3 * (RSEG + 1) * 4 * HVS); const ri = new Uint16Array(3 * RSEG * 18); let n = 0;
  for (let s = 0; s < 3; s++) for (let i = 0; i < RSEG; i++) { const a = (s * (RSEG + 1) + i) * 4, b = a + 4; for (let k = 0; k < 3; k++) { ri[n++] = a + k; ri[n++] = a + k + 1; ri[n++] = b + k + 1; ri[n++] = a + k; ri[n++] = b + k + 1; ri[n++] = b + k; } }
  for (let i = 0; i < rData.length; i += HVS) { rData[i + 6] = 0.045; rData[i + 7] = 0.025; rData[i + 8] = 0.014; rData[i + 9] = 0.12; rData[i + 12] = B_ID; rData[i + 16] = 1; }
  rVAO = gl.createVertexArray(); gl.bindVertexArray(rVAO);
  rVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, rVBO); gl.bufferData(gl.ARRAY_BUFFER, rData, gl.DYNAMIC_DRAW); attribs();
  const rIBO = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, rIBO); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ri, gl.STATIC_DRAW); HM.reinN = n;
  gl.bindVertexArray(null);
  HM.verts = HG.nv; window.__hmStats = { verts: HG.nv, idx: HG.ni, hiFp: HM.hi.fp.count / 3, hiMane: HM.hi.mane.count / 3, hiAll: HM.hi.all.count / 3, loAll: HM.lo.all.count / 3, loTail: HM.lo.tail.count / 3, loMane: HM.lo.mane.count / 3, hands: HM.hands.count / 3, ms: performance.now() - tB0 };
  HM.arab = HM.hi; initMount();
  // coat texture: r soft irregular dapples · g fine hair streaks · b slow mottling
  const N = 256, d = new Uint8Array(N * N * 4), r = mulberry(99), C = 9, pts = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) pts.push([(i + 0.15 + r() * 0.7) / C, (j + 0.15 + r() * 0.7) / C, (0.34 + 0.3 * r()) / C, 0.55 + 0.45 * r()]);
  const hair = fbmTile(N, 32, 3, 21, false, 0.7), mot = fbmTile(N, 3, 4, 22, false, 0.55), wob = fbmTile(N, 6, 3, 23, false, 0.5), wob2 = fbmTile(N, 6, 3, 24, false, 0.5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, u = x / N + (wob[i] - 0.5) * 0.06, v = y / N + (wob2[i] - 0.5) * 0.06; let m = 0;
    const ci = Math.floor(u * C), cj = Math.floor(v * C);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = pts[((cj + b + C) % C) * C + (ci + a + C) % C]; let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const q = Math.hypot(dx, dy) / p[2], s = (1 - smooth((q - 0.25) / 0.85)) * p[3]; if (s > m) m = s; }
    d[i * 4] = clamp(m * (0.55 + 0.9 * mot[i]), 0, 1) * 255; d[i * 4 + 1] = clamp(hair[i] * 1.5 - 0.25, 0, 1) * 255; d[i * 4 + 2] = clamp((mot[i] - 0.5) * 2.4 + 0.5, 0, 1) * 255; d[i * 4 + 3] = 255; }
  texCoat = mkTex(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, gl.LINEAR, gl.REPEAT, true);
}

// ── coats: base, points (lower legs), mane/tail, face, [dapple, point strength, blaze, pale face], socks LF RF LH RH (threshold, >1 = none) ──
const COATCFG = [
  { c: [0.165, 0.062, 0.026], p: [0.016, 0.014, 0.013], m: [0.014, 0.012, 0.011], f: [0.165, 0.062, 0.026], k: [0.10, 1, 0.55, 0], s: [2, 2, 0.55, 2] },          // bay, star + one sock
  { c: [0.30, 0.105, 0.036], p: [0.27, 0.10, 0.04], m: [0.22, 0.085, 0.03], f: [0.30, 0.105, 0.036], k: [0.08, 0.3, 0.9, 0], s: [0.5, 2, 0.42, 0.5] },           // chestnut, blaze + socks
  { c: [0.40, 0.25, 0.105], p: [0.018, 0.015, 0.013], m: [0.016, 0.013, 0.012], f: [0.40, 0.25, 0.105], k: [0.14, 1, 0, 0], s: [2, 2, 2, 2] },                   // buckskin
  { c: [0.022, 0.02, 0.021], p: [0.012, 0.011, 0.011], m: [0.010, 0.009, 0.009], f: [0.022, 0.02, 0.021], k: [0.0, 0.5, 0.4, 0], s: [2, 2, 2, 0.5] },            // black, star + sock
  { c: [0.56, 0.35, 0.13], p: [0.56, 0.38, 0.17], m: [0.80, 0.72, 0.52], f: [0.56, 0.35, 0.13], k: [0.16, 0.25, 0.75, 0], s: [2, 0.48, 2, 2] },                  // palomino
  { c: [0.105, 0.107, 0.116], p: [0.024, 0.024, 0.028], m: [0.016, 0.016, 0.019], f: [0.25, 0.25, 0.26], k: [1.0, 0.9, 0, 0.7], s: [2, 2, 2, 2] }                  // dapple grey (the player's mount)
];
function initHorseProg() {
  const ATTR = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aE; layout(location=4) in vec4 aB; layout(location=5) in vec4 aW; layout(location=6) in vec4 aH;
uniform mat4 uVP; uniform mat4 uBn[${NBONE}]; uniform vec4 uHair;
#define SKIN mat4 M=uBn[int(aB.x)]*aW.x+uBn[int(aB.y)]*aW.y+uBn[int(aB.z)]*aW.z+uBn[int(aB.w)]*aW.w; vec3 p=aP; if(aE.x>1.5&&aE.x<2.5){ float k=aH.w, s=mix(uHair.x,uHair.y,aC.a), ph=aE.y*6.2832; p+=aH.xyz*(s*(.35+.65*k)); p.y-=aC.a*s*k*k*.2; float w=k*k*(.25+s); p.y+=sin(uHair.z*6.3+ph+k*4.)*.022*w+sin(uHair.w+ph*.3-k*2.5)*.03*w*(1.-aC.a); p.x+=cos(uHair.z*4.9+ph*1.7+k*3.)*.02*w; } vec3 P=(M*vec4(p,1.)).xyz;
`;
  const VS = ATTR + `out vec3 vP, vN, vR; out vec4 vC, vH; out vec2 vE; out vec4 vFog;` + G_FOGV + `
void main(){ SKIN vP=P; vN=mat3(M)*aN; vR=aP; vC=aC; vH=aH; vE=aE; vFog=fogOf(P); gl_Position=uVP*vec4(P,1.); }`;
  const FS = G_TONE + G_LIGHT + `
in vec3 vP, vN, vR; in vec4 vC, vH; in vec2 vE; in vec4 vFog;
uniform sampler2D uCoatT; uniform vec3 uCam, uCoat, uPoint, uMane, uFace, uSilk; uniform vec4 uCK, uSock, uHornL, uHornE; uniform float uHairPass, uPat; out vec4 o;
vec3 hornLight(vec3 P, vec3 n, float wrap){ if(uHornL.w<=0.) return vec3(0.); vec3 L=uHornL.xyz-P; float d2=dot(L,L); return vec3(1.,.90,.80)*(uHornL.w*mix(max(dot(n,L*inversesqrt(d2)),0.),1.,wrap)/((1.+d2*7.)*uExp)); }
void main(){
  vec3 V=normalize(uCam-vP), c; float a=1.;
  if(vE.x>1.5&&vE.x<2.5){
    vec3 T=normalize(vN); float u=vC.g, k=vC.b;
    float st=.5+.5*sin(u*8.+vE.y*61.+k*1.7), st2=.5+.5*sin(u*23.+vE.y*17.);
    float sep=smoothstep(-.35,.45,sin(u*6.5+vE.y*40.)*.6+sin(u*15.+vE.y*90.+k*3.)*.4);
    a=(1.-smoothstep(.45,1.,abs(u)))*(1.-smoothstep(.72,1.,k))*mix(1.,sep,smoothstep(.12,.6,k)*(1.-.55*vC.a))*smoothstep(-.02,.1+.1*uHairPass,k);
    if(uHairPass<.5){ if(a<.35) discard; a=1.; } else a=min(a*1.6,1.);
    float tl=dot(T,uSun), th=dot(T,normalize(V+uSun));
    float dif=sqrt(max(1.-tl*tl,0.))*(.35+.65*smoothstep(-.3,.5,uSun.y+T.y*.2));
    vec3 alb=uMane*(.5+.6*vC.r)*(.75+.5*st2);
    if(uPat>1.5&&uPat<2.5) alb=mix(uMane,uCoat*.92,step(.5,vC.r))*(.8+.4*st2);
    vec3 amb=uAmbS*.65+uAmbG*.35;
    c=alb*(uSunC*dif*.55+amb+localLight(vP,vec3(0.,1.,0.))+hornLight(vP,T,.8))+uSunC*(alb*2.+.012)*pow(sqrt(max(1.-th*th,0.)),50.)*.5*st;
  } else {
    vec3 n=normalize(vN), alb; float gl, coat=0.;
    if(vE.x>.5&&vE.x<1.5){
      coat=1.;
      vec2 uv=vec2(vR.z+vR.x*.3,vR.y+abs(vR.x)*.55)*1.35;
      vec4 t=texture(uCoatT,uv), t2=texture(uCoatT,uv*5.3+vec2(vR.x*3.,0.));
      alb=uCoat*(.72+.56*t.b);
      alb=mix(alb,uCoat*1.7+.06*uCK.x,t.r*vC.g*min(uCK.x,1.)*.75);
      alb=mix(alb,uFace,vC.b*uCK.w*(.75+.5*t.b));
      alb=mix(alb,uPoint,clamp(vC.r*(1.+(t.b-.5)*.8),0.,1.)*uCK.y);
      if(uPat>.5){
        if(uPat<1.5){
          float dl=exp(-vR.x*vR.x/.0008)*vH.z*1.3;
          float cr=(1.-smoothstep(.012,.03,abs(vR.z-.375-(1.4-vR.y)*.16)))*smoothstep(.98,1.1,vR.y)*vH.w;
          alb=mix(alb,uPoint,clamp(max(dl,cr)*(.8+.5*t.b),0.,1.));
        } else if(uPat<2.5){ if(vH.w>.5){
          float ph=vH.x+(t.b-.5)*.2+(t2.b-.5)*.05;
          float sv=sin(6.2832*ph)+vH.y+(t.r-.25)*.25, aa=fwidth(ph)*4.5+.07;
          float bl=max(smoothstep(-aa,aa,sv),exp(-vR.x*vR.x/.0003)*vH.z);
          alb=mix(uCoat*(.84+.24*t.b),uPoint,bl); }
        } else alb=uCoat*(.9+.16*t.b);
      }
      float sk=vR.z>0.?(vR.x>0.?uSock.x:uSock.y):(vR.x>0.?uSock.z:uSock.w);
      float wht=vR.y<1.2?smoothstep(sk,sk+.07,vC.a+(t.b-.5)*.14):smoothstep(1.-uCK.z,1.22-uCK.z,vC.a+(t.b-.5)*.2)*step(.001,uCK.z);
      alb=mix(alb,vec3(.70,.68,.64),wht);
      alb=mix(alb,vec3(.02,.018,.018),vE.y*.93);
      alb*=.88+.24*t2.g;
      gl=.26+.3*vE.y;
      n=normalize(n+(t2.g-.5)*.22*vec3(0.,1.,0.));
    } else { alb=vC.rgb; gl=vC.a; if(vE.x>2.5) alb*=uSilk; }
    float nl=dot(n,uSun);
    vec3 amb=mix(uAmbG,uAmbS,n.y*.5+.5)*(.55+.45*smoothstep(-.9,.3,n.y+(vR.y-.9)*.5*coat));
    c=alb*(uSunC*max(mix(nl,(nl+.18)/1.18,coat),0.)+amb+localLight(vP,n)+hornLight(vP,n,.3));
    vec3 Hh=normalize(V+uSun); float nh=max(dot(n,Hh),0.);
    float fr=pow(1.-max(dot(n,V),0.),4.);
    c+=uSunC*(pow(nh,mix(10.,180.,gl))*gl*(.2+1.3*gl)+coat*pow(nh,7.)*.045)*step(0.,nl);
    c+=amb*fr*(.12+1.2*gl);
    if(uPat>2.5&&coat>.5) c+=uSunC*pow(nh,22.)*.16*step(0.,nl)+amb*fr*vec3(.36,.3,.46);
    if(uHornE.w>.5&&coat<.5&&vE.x<.5&&vH.w>.5){
      float hv=vH.x, tm=uHornE.z, lv=uHornE.y;
      float band=.5+.5*cos(vH.y), run=.5+.5*sin(hv*11.-tm*2.6), tw=pow(.5+.5*sin(vH.y*1.5+tm*1.9+hv*23.),6.);
      float fill=smoothstep(uHornE.x+.04,uHornE.x-.16,hv)*step(.02,uHornE.x), front=exp(-pow((hv-uHornE.x)*9.,2.))*step(.02,uHornE.x)*(1.-step(.995,uHornE.x));
      vec3 hc=mix(vec3(1.,.83,.56),vec3(.86,.82,1.),clamp(hv*1.1-.15+.2*sin(tm*.8+hv*4.),0.,1.));
      float g=band*band, em=g*(.22+.9*lv*(.55+.45*run))+tw*(.25+.6*lv)+fill*(.25+.5*g)*(.3+lv)+front*.8+fr*(.12+.3*lv);
      c=c*mix(vec3(1.),vec3(.95,.70,.34),g*(.55+.3*min(lv,1.)))+mix(hc,vec3(1.),clamp(em*.16,0.,.5))*min(em,1.3)*(.72/uExp);
    }
  }
  c=mix(c,vFog.rgb,vFog.a);
  o=vec4(tonemap(c),uHairPass<.5?bloomW(c):a);
}`;
  PR.horse = mkProg('horse', VS, FS);
  PR.shHorse = mkProg('sh.horse', ATTR + `uniform vec3 uCam, uSun; uniform float uShFar; out float vF;
void main(){ SKIN float h=max(P.y,0.); vec2 g=P.xz-uSun.xz*(h/max(uSun.y,.2)); vF=clamp(length(vec3(g.x,0.,g.y)-uCam)/uShFar,0.,1.); vF=max(vF*vF,smoothstep(3.,9.,h)); gl_Position=uVP*vec4(g.x,.03+h*.002,g.y,1.); }`, SH_FS);
}
function setCoat(u, ci, silk) {
  const C = ci === 5 ? MT.cfg : COATCFG[ci]; if (u.uPat) gl.uniform1f(u.uPat, C.pat || 0); gl.uniform3fv(u.uCoat, C.c); gl.uniform3fv(u.uPoint, C.p); gl.uniform3fv(u.uMane, C.m); gl.uniform3fv(u.uFace, C.f); gl.uniform4fv(u.uCK, C.k); gl.uniform4fv(u.uSock, C.s); gl.uniform3fv(u.uSilk, silk);
}
function drawH(r) { gl.drawElements(gl.TRIANGLES, r.count, gl.UNSIGNED_INT, r.first * 4); stats.draws++; stats.tris += r.count / 3; }

// ── gait: periodic keyframe curves sampled into tables ──
const GN = 64;
function mkGait(keys) {
  const nch = keys[0].length - 1, n = keys.length, T = new Float32Array((GN + 1) * nch), dt = i => { let d = keys[(i + 1) % n][0] - keys[i][0]; if (d <= 0) d += 1; return d; };
  for (let c = 1; c <= nch; c++) {
    const m = [];
    for (let i = 0; i < n; i++) { const pi = (i + n - 1) % n, ni = (i + 1) % n, ta = dt(pi), tb = dt(i); m.push(((keys[i][c] - keys[pi][c]) / ta * tb + (keys[ni][c] - keys[i][c]) / tb * ta) / (ta + tb)); }
    for (let s = 0; s <= GN; s++) { const u = (s % GN) / GN; let i = n - 1; for (let j = 0; j < n; j++) if (keys[j][0] <= u) i = j;
      const ni = (i + 1) % n, d = dt(i); let t = u - keys[i][0]; if (t < 0) t += 1; t /= d; const t2 = t * t, t3 = t2 * t;
      T[s * nch + c - 1] = (2 * t3 - 3 * t2 + 1) * keys[i][c] + (t3 - 2 * t2 + t) * d * m[i] + (3 * t2 - 2 * t3) * keys[ni][c] + (t3 - t2) * d * m[ni]; }
  }
  return { T, nch };
}
function gaitAt(G, u, o) { u -= Math.floor(u); const s = u * GN, i = Math.floor(s), f = s - i, n = G.nch, T = G.T; for (let c = 0; c < n; c++) o[c] = T[i * n + c] + (T[(i + 1) * n + c] - T[i * n + c]) * f; }
// angles: + = the distal end swings forward. u = 0 touchdown, stance until 0.25, then swing.
const GAIT_F = mkGait([ // shoulder, elbow, knee, fetlock
  [0.00, 0.14, 0.34, 0.0, 0.10], [0.12, 0.02, -0.02, 0.0, 0.50], [0.25, -0.12, -0.40, -0.02, -0.15], [0.36, -0.10, -0.30, -0.85, -0.9],
  [0.50, 0.0, 0.25, -1.75, -1.0], [0.66, 0.14, 0.72, -1.55, -0.7], [0.82, 0.20, 0.74, -0.55, -0.15], [0.94, 0.18, 0.50, -0.04, 0.12]]);
const GAIT_H = mkGait([ // hip, stifle, hock, fetlock
  [0.00, 0.46, 0.04, 0.0, 0.12], [0.12, 0.04, -0.06, 0.06, 0.50], [0.25, -0.44, 0.20, -0.26, -0.2], [0.38, -0.36, -0.35, 0.62, -0.9],
  [0.52, 0.0, -0.62, 1.10, -0.85], [0.68, 0.42, -0.60, 1.05, -0.55], [0.84, 0.62, -0.22, 0.38, -0.05], [0.94, 0.56, 0.0, 0.05, 0.12]]);
const TD = [0.38, 0.50, 0.0, 0.10], gA = [0, 0, 0, 0], AIR_F = [0.22, 0.78, -1.95, -1.0], LAND_F = [0.2, 0.58, -0.12, 0.1], TRAIL_H = [-0.46, 0.0, 0.4, -0.8], TUCK_H = [0.18, -0.72, 1.25, -0.7];
const HOOF = [0.165, 0.41, 0.155, -0.745];
const rotJ = (dst, par, x, j, a) => { mCopy(dst, par); return mPivX(dst, x, j[0], j[1], -a); };
const HP = { eye: [0, 0, 0], fwd: 0 }, hv = [0, 0, 0];
function xfP(m, x, y, z, o) { o[0] = m[0] * x + m[4] * y + m[8] * z + m[12]; o[1] = m[1] * x + m[5] * y + m[9] * z + m[13]; o[2] = m[2] * x + m[6] * y + m[10] * z + m[14]; return o; }
function boneViews(out) { if (!out.B) { out.B = []; for (let i = 0; i < NBONE; i++) out.B.push(out.subarray(i * 16, i * 16 + 16)); out.hair = new Float32Array(4); } return out.B; }
const EARB = hp(0.012, 0.045, 0.058);
function poseHorse(out, x, y, z, e, fp, t, seed) {
  const B = boneViews(out), TAU = 6.2831853, mt = e === R.p || e.pm ? MT : ARAB, J = mt.J, sc = mt.s; out.mt = mt;
  const phi = e.ph / TAU * mt.stride, sp = clamp(e.speed / 430, 0, 1.3), g = smooth(sp / 0.4), onT = !!e.onT, air = onT ? 0 : clamp(y / 0.45, 0, 1), ga = g * (1 - air), st = e.stumble > 0 ? Math.min(1, e.stumble * 3) : 0;
  const duck = e.duckK || 0, vy = e.vy || 0, upK = clamp(vy / 420, -1, 1), trail = smooth(upK * 1.5 - 0.45), land = smooth(-upK * 1.2 - 0.25), spr = e.spr ? 1 : 0, idle = 1 - g, fk = fp ? 0.5 : 1;
  const cw = (o) => Math.cos(TAU * (phi - o));
  // trunk
  const r = mIdent(B[B_TH]); mTrans(r, x, y, z); mRotY(r, Math.PI);
  mPivZ(r, 0, 0, 0, idle * 0.012 * Math.sin(t * 0.6 + seed));
  const pitch = (0.05 * mt.chop * cw(0.15) * ga + air * clamp(vy * 0.00055, -0.26, 0.3)) * fk - st * 0.14 + idle * 0.004 * Math.sin(t * 1.9 + seed);
  mPivX(r, 0, 1.15 * sc, 0.05 * sc, -pitch);
  let rf = r; if (mt.seat) { rf = out.rfm || (out.rfm = new Float32Array(16)); mCopy(rf, r); mTrans(rf, 0, mt.seat[0], mt.seat[1]); for (let i = 0; i < 12; i++) r[i] *= sc; } out.rf = rf; // the rider keeps their own size on a smaller mount
  const pv = rotJ(B[B_PV], r, 0, J.pelv, 0.10 * cw(0.93) * ga + air * (0.12 - 0.3 * trail));
  // neck, head, ears
  const nd = ga * (0.30 + 0.065 * cw(0.55)) * mt.nk + duck * (0.5 - 0.2 * ga) + st * 0.3 + air * 0.24 + idle * (0.03 * Math.sin(t * 0.7 + seed) + 0.02 * Math.sin(t * 0.31 + seed * 2));
  mCopy(B[B_N1], r); mPivX(B[B_N1], 0, J.neck[0], J.neck[1], nd * 0.62);
  mCopy(B[B_N2], B[B_N1]); mPivX(B[B_N2], 0, J.neck2[0], J.neck2[1], nd * 0.38);
  const hd = ga * (0.24 - 0.05 * cw(0.6)) - duck * 0.15 + air * 0.2 + idle * 0.05 * Math.sin(t * 0.9 + seed * 1.3);
  rotJ(B[B_HD], B[B_N2], 0, J.poll, hd);
  const EB = mt.earb, fl = Math.max(0, Math.sin(t * 0.9 + seed * 3.1) * Math.sin(t * 2.3 + seed) - 0.55) * 2, fr = Math.max(0, Math.sin(t * 1.1 + seed * 1.7 + 2) * Math.sin(t * 2.9 + seed * 2) - 0.55) * 2;
  const eb = 0.04 + spr * 0.5 + duck * 0.5 + 0.04 * cw(0.2) * ga + air * 0.2;
  mCopy(B[B_EL], B[B_HD]); mPivX(B[B_EL], EB[0], EB[1], EB[2], -(eb + fl * 0.5)); mPivZ(B[B_EL], EB[0], EB[1], EB[2], -fl * 0.35);
  mCopy(B[B_ER], B[B_HD]); mPivX(B[B_ER], -EB[0], EB[1], EB[2], -(eb + fr * 0.5)); mPivZ(B[B_ER], -EB[0], EB[1], EB[2], fr * 0.35);
  // legs
  const amp = ga * (0.72 + 0.28 * Math.min(sp, 1.15)) * mt.amp;
  let lo = 1e9, stw = 0;
  for (let i = 0; i < 4; i++) {
    const front = i < 2, s = i & 1 ? -1 : 1, u = phi - TD[i], uu = u - Math.floor(u);
    gaitAt(front ? GAIT_F : GAIT_H, u, gA);
    const A = front ? AIR_F : TUCK_H, A2 = front ? LAND_F : TRAIL_H, w2 = front ? land : trail;
    for (let c = 0; c < 4; c++) gA[c] = gA[c] * amp + air * lerp(A[c], A2[c], w2);
    if (!front && idle > 0 && (seed * 7 | 0) % 2 === (i & 1)) { const rs = idle * (0.5 + 0.5 * Math.sin(t * 0.21 + seed)) * 0.6; gA[1] -= 0.10 * rs; gA[2] += 0.2 * rs; gA[3] -= 0.25 * rs; } // resting a hind leg
    const b = (front ? B_FS : B_HT) + (i & 1) * 4, xx = s * (front ? 0.165 : 0.155);
    if (front) { rotJ(B[b], r, xx, J.fsp, gA[0]); rotJ(B[b + 1], B[b], xx, J.fe, gA[1]); rotJ(B[b + 2], B[b + 1], xx, J.fk, gA[2]); rotJ(B[b + 3], B[b + 2], xx, J.ff, gA[3]); }
    else { rotJ(B[b], pv, xx, J.hh, gA[0]); rotJ(B[b + 1], B[b], xx, J.hs, gA[1]); rotJ(B[b + 2], B[b + 1], xx, J.hk, gA[2]); rotJ(B[b + 3], B[b + 2], xx, J.hf, gA[3]); }
    const m = B[b + 3], hy = m[1] * xx + m[9] * (front ? HOOF[1] : HOOF[3]) + m[13]; if (hy < lo) lo = hy;
    stw = Math.max(stw, smooth(uu / 0.04) * (1 - smooth((uu - 0.2) / 0.06)));
  }
  // tail
  const tr = (lerp(-0.5, 0.40, g) + 0.05 * cw(0.3) * ga + idle * 0.06 * Math.sin(t * 1.3 + seed)) * mt.tailK + mt.tail0;
  mCopy(B[B_T1], pv); mPivX(B[B_T1], 0, J.t1[0], J.t1[1], tr); mCopy(B[B_T2], B[B_T1]); mPivX(B[B_T2], 0, J.t2[0], J.t2[1], tr * 0.5);
  // rider
  const js = mCopy(B[B_JS], rf); mTrans(js, 0, 0.012 * cw(0.4) * ga, 0);
  mCopy(B[B_JT], js); mPivX(B[B_JT], 0, J.jhip[0], J.jhip[1], duck * 0.3 + 0.035 * cw(0.5) * ga + st * 0.15 - air * 0.08);
  const ua = nd * 0.45 + 0.05 * cw(0.55) * ga;
  mCopy(B[B_JL], B[B_JT]); mPivX(B[B_JL], 0, J.jsh[0], J.jsh[1], ua); mCopy(B[B_JR], B[B_JL]);
  mIdent(B[B_ID]); B[B_HL].fill(0); B[B_HR].fill(0);
  // keep the feet on the ground
  const G0 = onT ? y : 0; let dy = 0;
  if (lo < G0) dy = G0 - lo; else if (air < 1) dy = -(lo - G0) * (onT ? 1 : 1 - air) * lerp(1, stw, g);
  if (dy) for (let i = 0; i < NBONE; i++) if (i !== B_ID) B[i][13] += dy; if (dy && mt.seat) rf[13] += dy;
  out.hair[0] = 0.05 + 0.2 * Math.min(sp, 1.2) * (1 - 0.3 * air) + 0.07 * cw(0.75) * ga; out.hair[1] = 0.04 + 0.50 * Math.min(sp, 1.1) + 0.06 * cw(0.5) * ga; out.hair[2] = t + seed; out.hair[3] = e.ph + seed;
  if (fp) poseHands(out, e, phi, ga, spr, duck, air);
}
// first-person rig: the rider's eye and hands in the horse's rest frame
const EYE = [2.30, 0.14, 2.0, 0.30], hW = [0, 0, 0], hW2 = [0, 0, 0], hE = [0, 0, 0];
function horseEye(out, duck, o) { const k = smooth(duck); return xfP(out.rf || out.B[B_TH], 0, lerp(EYE[0], EYE[2], k), lerp(EYE[1], EYE[3], k), o); }
function poseHands(out, e, phi, ga, spr, duck, air) {
  const B = out.B, r = out.rf, n1 = B[B_N1], TAU = 6.2831853, HN = out.mt.hand;
  const push = 0.07 * spr + 0.03 * Math.cos(TAU * (phi - 0.55)) * ga * (1 + spr) + (portrait ? 0 : 0.05);
  for (const s of [1, -1]) {
    const lx = s * (HN[0] + duck * 0.02), ly = HN[1] + push * 0.6 + (s < 0 ? 0.012 : 0) - duck * 0.17, lz = HN[2] + push - duck * 0.07;
    xfP(n1, lx, ly, lz, hW);
    xfP(r, s * 0.36, 1.80 - duck * 0.2, 0.36 + duck * 0.2, hE); hE[1] = Math.min(hE[1], hW[1] + 0.02);
    let zx = hE[0] - hW[0], zy = hE[1] - hW[1], zz = hE[2] - hW[2]; const zl = Math.hypot(zx, zy, zz); zx /= zl; zy /= zl; zz /= zl;
    let xx = zz, xy = 0, xz = -zx; const xl = Math.hypot(xx, xz); xx /= xl; xz /= xl; // up × z
    let yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    const ws = -s, rho = 0.42 * ws, c = Math.cos(rho), sn = Math.sin(rho);
    const ax = xx * c + yx * sn, ay = xy * c + yy * sn, az = xz * c + yz * sn, bx = yx * c - xx * sn, by = yy * c - xy * sn, bz = yz * c - xz * sn;
    const m = B[s > 0 ? B_HL : B_HR]; m[0] = ax; m[1] = ay; m[2] = az; m[3] = 0; m[4] = bx; m[5] = by; m[6] = bz; m[7] = 0; m[8] = zx; m[9] = zy; m[10] = zz; m[11] = 0; m[12] = hW[0]; m[13] = hW[1]; m[14] = hW[2]; m[15] = 1;
  }
}
// dynamic reins in world space: bit ring → under the fist, and a bridge between the hands lying over the crest
const rP = [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]], rC = new Float32Array((RSEG + 1) * 3);
function reinStrap(si, face, hw, th) {
  for (let i = 0; i <= RSEG; i++) { const t = i / RSEG, a = (1 - t) * (1 - t) * (1 - t), b = 3 * t * (1 - t) * (1 - t), c = 3 * t * t * (1 - t), d = t * t * t; for (let k = 0; k < 3; k++) rC[i * 3 + k] = a * rP[0][k] + b * rP[1][k] + c * rP[2][k] + d * rP[3][k]; }
  for (let i = 0; i <= RSEG; i++) {
    const i0 = Math.max(0, i - 1) * 3, i1 = Math.min(RSEG, i + 1) * 3; let tx = rC[i1] - rC[i0], ty = rC[i1 + 1] - rC[i0 + 1], tz = rC[i1 + 2] - rC[i0 + 2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    const fd = face[0] * tx + face[1] * ty + face[2] * tz; let gx = face[0] - tx * fd, gy = face[1] - ty * fd, gz = face[2] - tz * fd; const gl_ = Math.hypot(gx, gy, gz) || 1; gx /= gl_; gy /= gl_; gz /= gl_;
    const bx = gy * tz - gz * ty, by = gz * tx - gx * tz, bz = gx * ty - gy * tx, px = rC[i * 3], py = rC[i * 3 + 1], pz = rC[i * 3 + 2];
    let o = (si * (RSEG + 1) + i) * 4 * HVS;
    for (let v = 0; v < 4; v++, o += HVS) { const sb = v < 2 ? -1 : 1, e = v === 0 || v === 3, w = hw * (e ? 1 : 0.7) * sb, h = e ? 0 : th;
      rData[o] = px + bx * w + gx * h; rData[o + 1] = py + by * w + gy * h; rData[o + 2] = pz + bz * w + gz * h;
      rData[o + 3] = e ? bx * sb * 0.8 + gx * 0.6 : gx + bx * sb * 0.3; rData[o + 4] = e ? by * sb * 0.8 + gy * 0.6 : gy + by * sb * 0.3; rData[o + 5] = e ? bz * sb * 0.8 + gz * 0.6 : gz + bz * sb * 0.3; }
  }
}
const BITL = hp(0.405, -0.042, 0.056), rF = [0, 0, 0];
function updateReins(out, e) {
  const B = out.B, TAU = 6.2831853, BT = out.mt.bit, phi = e.ph / TAU * out.mt.stride, sp = clamp(e.speed / 430, 0, 1.3), ga = smooth(sp / 0.4), spr = e.spr ? 1 : 0;
  const sag = 0.012 + 0.014 * Math.sin(TAU * (phi - 0.3)) * ga - 0.012 * spr, sw = 0.012 * Math.sin(TAU * phi + 1) * ga;
  for (const s of [1, -1]) {
    const ws = -s, hm = B[s > 0 ? B_HL : B_HR];
    xfP(B[B_HD], s * BT[0], BT[1], BT[2], rP[0]); xfP(hm, ws * -0.012, 0.036, -0.118, rP[3]);
    const r0 = B[B_TH];
    for (let k = 0; k < 3; k++) { rP[1][k] = rP[0][k] - r0[8 + k] * 0.16; rP[2][k] = rP[3][k] + r0[8 + k] * 0.16; }
    rP[1][0] += ws * (0.075 + sw); rP[1][1] += 0.10 - sag; rP[2][0] += ws * (0.035 + sw * 2); rP[2][1] += 0.012 - sag * 1.5;
    rF[0] = ws * 0.55; rF[1] = 0.83; rF[2] = 0; reinStrap(s > 0 ? 0 : 1, rF, 0.0065, 0.0016);
  }
  xfP(B[B_HL], 0.008, 0.04, -0.05, rP[0]); xfP(B[B_HR], -0.008, 0.04, -0.05, rP[3]);
  // the spare loop of rein lies slack across the mane just behind the fists
  const bk = 0.115 + 0.012 * Math.sin(TAU * (phi - 0.1)) * ga, r0 = B[B_TH];
  for (let k = 0; k < 3; k++) { rP[1][k] = lerp(rP[0][k], rP[3][k], -0.12) + r0[8 + k] * -bk * 1.25 + r0[4 + k] * -0.03; rP[2][k] = lerp(rP[0][k], rP[3][k], 0.9) + r0[8 + k] * -bk * 0.72 + r0[4 + k] * -0.012; }
  rF[0] = 0; rF[1] = 1; rF[2] = 0.15; reinStrap(2, rF, 0.0058, 0.0013); // thin flat strap lying on the crest
  gl.bindVertexArray(rVAO); gl.bindBuffer(gl.ARRAY_BUFFER, rVBO); gl.bufferSubData(gl.ARRAY_BUFFER, 0, rData);
  gl.drawElements(gl.TRIANGLES, HM.reinN, gl.UNSIGNED_SHORT, 0); stats.draws++; stats.tris += HM.reinN / 3;
  gl.bindVertexArray(hVAO);
}

// ───────────────────────── the player's choice of mount: donkey, zebra, horse, unicorn ─────────────────────────
// Cosmetic only. The donkey and the zebra are built with the Arabian's method and skeleton from their own volumes
// (stockier barrel, thicker shorter neck, bigger head, their own ears, mane and tail) and drawn at their own scale with
// the rider kept full size; the unicorn is the Arabian's skin with a horn, a long mane and tail and a pearl coat.
const MOUNTS = ['donkey', 'zebra', 'horse', 'unicorn'], MOUNT_ICON = ['🫏', '🦓', '🐎', '🦄'];
const ARAB = { name: 'horse', s: 1, J: HJ, earb: EARB, bit: BITL, hand: [0.122, 1.915, 0.74], stride: 1, chop: 1, amp: 1, nk: 1, tailK: 1, tail0: 0, seat: null, cfg: COATCFG[5], rg: null };
function mkMount(o) {
  const a = o.ang * Math.PI / 180, poll = [1.25 + o.len * Math.sin(a), 0.50 + o.len * Math.cos(a)], A = [0, Math.sin(a), Math.cos(a)];
  o.poll = poll; o.NKA = A; o.NKL = o.len;
  o.J = Object.assign({}, HJ, { poll, neck2: [1.25 + A[1] * o.len * 0.5 + A[2] * 0.02, 0.50 + A[2] * o.len * 0.5 - A[1] * 0.02], t1: [1.40, -0.87], t2: [1.33, -0.99] });
  const h = (t, n, x) => [(x || 0) * o.hs, poll[0] + (HAX[1] * t + HNN[1] * n) * o.hs, poll[1] + (HAX[2] * t + HNN[2] * n) * o.hs];
  o.earb = h(0.012, 0.045, o.earX); o.bit = h(0.405, -0.042, 0.056); o.seat = [0, 0]; o.rg = null; return o;
}
const MSPEC = {
  horse: ARAB,
  unicorn: Object.assign({}, ARAB, { name: 'unicorn', cfg: { c: [0.60, 0.59, 0.585], p: [0.40, 0.39, 0.40], m: [0.58, 0.565, 0.53], f: [0.60, 0.59, 0.585], k: [0, 0.45, 0, 0], s: [2, 2, 2, 2], pat: 3 } }),
  donkey: mkMount({ name: 'donkey', s: 0.80, ang: 50, len: 0.88, nr: 1.16, nx: 1.18, nd: 0.45, hs: 1.26, bar: 1.16, bel: 0.06, wd: 0.05, leg: 1.08, hoof: 0.9, rump: 0.95, earX: 0.066,
    ear: { L: 0.38, r: [0.028, 0.047, 0.041, 0.013], splay: 0.34, back: -0.04 }, hand: [0.135, 1.86, 0.80], stride: 1.3, chop: 1.7, amp: 0.86, nk: 0.55, tailK: 0.9, tail0: 0.45,
    cfg: { c: [0.185, 0.148, 0.112], p: [0.026, 0.021, 0.018], m: [0.030, 0.025, 0.022], f: [0.50, 0.46, 0.40], k: [0, 1, 0, 1], s: [2, 2, 2, 2], pat: 1 } }),
  zebra: mkMount({ name: 'zebra', s: 0.90, ang: 52, len: 0.96, nr: 1.22, nx: 1.2, nd: 0.7, hs: 1.14, bar: 1.14, bel: 0.06, wd: 0.025, leg: 1.15, hoof: 1.0, rump: 1.03, earX: 0.062,
    ear: { L: 0.22, r: [0.028, 0.05, 0.05, 0.03], splay: 0.26, back: 0.0 }, hand: [0.13, 1.90, 0.78], stride: 1.12, chop: 1.2, amp: 0.95, nk: 1, tailK: 0.9, tail0: 0.45,
    cfg: { c: [0.62, 0.60, 0.55], p: [0.017, 0.015, 0.015], m: [0.02, 0.018, 0.018], f: [0.62, 0.60, 0.55], k: [0, 0, 0, 0], s: [2, 2, 2, 2], pat: 2 } })
};
let MT = ARAB, mountName = 'horse';
function mountSDF(sp) {
  const P = []; let rm = 1, xm = 1, cm = null;
  const mc = c => cm ? cm(c) : c;
  const E = (c, r, w, k, tilt, sub) => P.push(mkEll(mc(c), [r[0] * rm * xm, r[1] * rm, r[2] * rm], w, k || 0.05, tilt, sub));
  const C = (a, b, ra, rb, w, k, sx, sub) => P.push(mkRC(mc(a), mc(b), ra * rm, rb * rm, w, k || 0.05, (sx || 1) * xm, sub));
  const A = sp.NKA, L = sp.NKL, bl = sp.bel, wd = sp.wd;
  const nS = (y, z) => ((y - 1.25) * A[1] + (z - 0.50) * A[2]) / L;
  const wNk = (x, y, z) => { const s = nS(y, z), a = smooth((s + 0.10) / 0.34), b = smooth((s - 0.36) / 0.30), c = smooth((s - 0.86) / 0.16); return [B_TH, 1 - a, B_N1, a * (1 - b), B_N2, b * (1 - c), B_HD, c]; };
  // trunk: rounder, deeper barrel, low withers, level back
  xm = sp.bar;
  E([0, 1.15 - bl * 0.4, 0.22], [0.235, 0.33 + bl * 0.4, 0.36], wSp, 0.06); E([0, 1.165 - bl * 0.5, -0.13], [0.272, 0.295 + bl * 0.5, 0.40], wSp, 0.06);
  C([0, 1.425 - wd, 0.41], [0, 1.385 - wd * 0.4, 0.08], 0.075, 0.07, wSp, 0.08, 0.72);
  C([0, 1.37, 0.08], [0, 1.395, -0.42], 0.08, 0.085, wSp, 0.07); C([0.085, 1.33, 0.22], [0.10, 1.365, -0.42], 0.085, 0.092, wSp, 0.06);
  C([0, 1.40, -0.40], [0, 1.405 - wd * 0.3, -0.84], 0.078, 0.062, B_PV, 0.07);
  E([0.115, 1.295, -0.60], [0.178, 0.215, 0.29], wTh, 0.07);
  E([0, 1.00 - bl, 0.02], [0.215, 0.17, 0.36], wSp, 0.07); E([0, 1.03 - bl, -0.27], [0.225, 0.185, 0.30], wSp, 0.08);
  xm = 1;
  E([0.085, 1.03, 0.585], [0.11, 0.15, 0.11], B_TH, 0.05); C([0, 0.875 - bl * 0.6, 0.52], [0, 0.835 - bl * 0.8, 0.12], 0.10, 0.11, B_TH, 0.07);
  // hindquarters, thigh, buttock
  rm = sp.rump;
  E([0.15, 1.12, -0.64], [0.182, 0.31, 0.285], wTh, 0.07, 0.15); E([0.09, 1.15, -0.865], [0.10, 0.17, 0.085], wTh, 0.05); E([0.165, 1.0, -0.37], [0.095, 0.17, 0.15], wTh, 0.08);
  E([0.18, 1.02, -0.51], [0.112, 0.245, 0.205], wTh, 0.06, -0.5);
  C([0.105, 1.15, -0.87], [0.15, 0.84, -0.735], 0.085, 0.05, wJ(B_PV, B_HT, B_HG, 0.3, 0.2), 0.06);
  E([0.20, 0.93, -0.37], [0.068, 0.085, 0.075], [B_HT, 0.6, B_HG, 0.4], 0.05);
  C([0.185, 0.90, -0.47], [0.155, 0.615, -0.80], 0.118, 0.05, wJ(B_HT, B_HG, B_HC, 0.25, 0.12), 0.05, 0.72);
  E([0.18, 0.82, -0.60], [0.055, 0.13, 0.085], B_HG, 0.04, 0.86);
  rm = sp.leg;
  E([0.155, 0.59, -0.81], [0.042, 0.068, 0.058], [B_HG, 0.5, B_HC, 0.5], 0.03); C([0.155, 0.60, -0.83], [0.155, 0.665, -0.872], 0.03, 0.026, [B_HG, 0.6, B_HC, 0.4], 0.03, 0.8);
  C([0.155, 0.665, -0.872], [0.17, 0.84, -0.69], 0.022, 0.036, B_HG, 0.045, 0.7);
  const wc = wJ(B_HG, B_HC, B_HP, 0.2, 0.12);
  C([0.155, 0.54, -0.812], [0.155, 0.27, -0.80], 0.036, 0.031, wc, 0.025); C([0.155, 0.55, -0.842], [0.155, 0.26, -0.83], 0.024, 0.024, wc, 0.03, 0.7);
  E([0.155, 0.235, -0.808], [0.04, 0.045, 0.052], [B_HC, 0.5, B_HP, 0.5], 0.02);
  C([0.155, 0.215, -0.80], [0.155, 0.115, -0.748], 0.033, 0.035, B_HP, 0.02);
  rm = sp.hoof;
  C([0.155, 0.09, -0.742], [0.155, 0.015, -0.722], 0.046, 0.060, B_HP, 0.012); E([0.155, 0.045, -0.775], [0.045, 0.045, 0.04], B_HP, 0.01);
  // shoulder, upper arm, foreleg
  rm = 1;
  E([0.185, 1.20 - wd * 0.5, 0.44], [0.085, 0.26, 0.16], wSh, 0.06, -0.55); E([0.165, 1.07, 0.60], [0.085, 0.09, 0.08], wSh, 0.05);
  E([0.20, 1.02, 0.38], [0.075, 0.17, 0.14], wSh, 0.05, 0.6);
  E([0.185, 0.905, 0.31], [0.055, 0.06, 0.06], [B_FS, 0.5, B_FA, 0.5], 0.04);
  C([0.17, 0.90, 0.35], [0.165, 0.525, 0.362], 0.09, 0.046, wJ(B_FS, B_FA, B_FC, 0.2, 0.12), 0.045, 0.78);
  E([0.172, 0.80, 0.385], [0.058, 0.125, 0.07], B_FA, 0.04);
  rm = sp.leg;
  E([0.165, 0.50, 0.367], [0.047, 0.062, 0.05], [B_FA, 0.5, B_FC, 0.5], 0.025);
  const wf = wJ(B_FA, B_FC, B_FP, 0.2, 0.12);
  C([0.165, 0.46, 0.362], [0.165, 0.265, 0.36], 0.032, 0.030, wf, 0.02); C([0.165, 0.46, 0.335], [0.165, 0.255, 0.332], 0.022, 0.023, wf, 0.03, 0.7);
  E([0.165, 0.235, 0.352], [0.039, 0.044, 0.05], [B_FC, 0.5, B_FP, 0.5], 0.02);
  C([0.165, 0.215, 0.36], [0.165, 0.115, 0.412], 0.032, 0.034, B_FP, 0.02);
  rm = sp.hoof;
  C([0.165, 0.09, 0.418], [0.165, 0.015, 0.44], 0.046, 0.060, B_FP, 0.012); E([0.165, 0.045, 0.385], [0.044, 0.045, 0.04], B_FP, 0.01);
  // neck: the Arabian's volumes laid along this animal's shorter, thicker, straighter neck
  const lr = L / NKL;
  cm = c => { const s = (c[1] - 1.25) * NKA[1] + (c[2] - 0.50) * NKA[2], d = ((c[1] - 1.25) * NKA[2] - (c[2] - 0.50) * NKA[1]) * (s > 0 ? sp.nd : 1); return [c[0], 1.25 + A[1] * s * lr + A[2] * d, 0.50 + A[2] * s * lr - A[1] * d]; };
  rm = sp.nr; xm = sp.nx;
  C([0, 1.25, 0.50], [0, 1.56, 0.70], 0.228, 0.168, wNk, 0.08, 0.52); C([0, 1.56, 0.70], [0, 1.84, 0.92], 0.168, 0.124, wNk, 0.06, 0.58); C([0, 1.84, 0.92], [0, 2.0, 1.09], 0.124, 0.10, wNk, 0.05, 0.68);
  C([0, 1.43, 0.355], [0, 1.70, 0.58], 0.068, 0.064, wNk, 0.09, 0.95); C([0, 1.70, 0.58], [0, 1.935, 0.81], 0.064, 0.056, wNk, 0.08, 0.95); C([0, 1.935, 0.81], [0, 2.065, 1.01], 0.056, 0.046, wNk, 0.07, 0.9);
  E([0.075, 1.36, 0.52], [0.075, 0.2, 0.13], wNk, 0.07, -0.55);
  cm = null; xm = 1;
  // head (hp is in this animal's head frame while it is built): straight profile, deep jaw, big soft muzzle
  rm = sp.hs;
  E(hp(0.085, 0.0), [0.098, 0.085, 0.12], B_HD, 0.04, HTILT); E(hp(0.15, 0.04), [0.085, 0.05, 0.085], B_HD, 0.04, HTILT);
  E(hp(0.17, 0.012, 0.082), [0.035, 0.04, 0.045], B_HD, 0.025, HTILT); E(hp(0.165, -0.095, 0.052), [0.052, 0.085, 0.105], B_HD, 0.035, HTILT);
  C(hp(0.16, 0.004), hp(0.40, 0.0), 0.07, 0.056, B_HD, 0.05); C(hp(0.22, -0.115), hp(0.42, -0.058), 0.052, 0.04, B_HD, 0.04, 0.9);
  E(hp(0.44, -0.014), [0.057, 0.058, 0.06], B_HD, 0.035, HTILT); E(hp(0.462, 0.02, 0.036), [0.026, 0.028, 0.032], B_HD, 0.02, HTILT); E(hp(0.455, -0.058), [0.04, 0.036, 0.044], B_HD, 0.025, HTILT);
  E(hp(0.486, 0.02, 0.049), [0.011, 0.013, 0.016], null, 0.008, HTILT, true);
  // ears
  { const e = sp.ear, b = hp(0.012, 0.045, sp.earX), ax = v3n([e.splay, 1, e.back]), f = v3n([0.62, 0.05, 0.78]), at = (k, o) => [b[0] + ax[0] * e.L * k + f[0] * (o || 0), b[1] + ax[1] * e.L * k + f[1] * (o || 0), b[2] + ax[2] * e.L * k + f[2] * (o || 0)];
    const we = (x, y, z, t) => { const g = smooth(t / 0.6); return [B_HD, 1 - g, B_EL, g]; };
    rm = 1; sp.earAx = ax; sp.earB = b;
    C(b, at(0.30), e.r[0], e.r[1], we, 0.02); C(at(0.30), at(0.66), e.r[1], e.r[2], B_EL, 0.012); C(at(0.66), at(1 - e.r[3] / e.L), e.r[2], e.r[3], B_EL, 0.012);
    C(at(0.20, e.r[1] * 0.62), at(0.52, e.r[1] * 0.60), e.r[1] * 0.42, e.r[1] * 0.66, null, 0.008, 1, true); C(at(0.52, e.r[1] * 0.60), at(0.93, e.r[3] * 0.8), e.r[1] * 0.66, e.r[3] * 0.4, null, 0.008, 1, true); }
  // tail: a long thin dock that hangs; the tuft is hair
  C([0, 1.40, -0.87], [0, 1.33, -0.99], 0.046, 0.032, wJ(B_PV, B_T1, B_T2, 0.4, 0.3), 0.04); C([0, 1.33, -0.99], [0, 1.02, -1.075], 0.032, 0.019, wJ(B_T1, B_T2, B_T2, 0.2, 0), 0.03);
  return { prims: P, clip: true };
}
// region weights of the vertex whose skin weights were just computed
const RW = { hd: 0, ear: 0, nk: 0, tr: 0, fl: 0, hl: 0, tl: 0, fs: 0 };
function regW() {
  let hd = 0, ear = 0, nk = 0, tr = 0, fl = 0, hl = 0, tl = 0, fs = 0;
  for (let i = 0; i < 4; i++) { const b = skB[i], w = skW[i]; if (b === 4) hd += w; else if (b === 5 || b === 6) ear += w; else if (b === 2 || b === 3) nk += w; else if (b === 23 || b === 24) tl += w; else if (b === 0 || b === 1 || b === 15 || b === 19) tr += w; else if (b === 7 || b === 11) { tr += w; fs += w; } else if (b < 15) fl += w; else if (b < 23) hl += w; }
  RW.hd = hd; RW.ear = ear; RW.nk = nk; RW.tr = tr; RW.fl = fl; RW.hl = hl; RW.tl = tl; RW.fs = fs;
}
const headT = (sp, y, z, o) => { const dy = y - sp.poll[0], dz = z - sp.poll[1]; o[0] = (dy * HAX[1] + dz * HAX[2]) / sp.hs; o[1] = (dy * HNN[1] + dz * HNN[2]) / sp.hs; return o; }, hT = [0, 0];
const earK = (sp, x, y, z) => ((Math.abs(x) - sp.earB[0]) * sp.earAx[0] + (y - sp.earB[1]) * sp.earAx[1] + (z - sp.earB[2]) * sp.earAx[2]) / sp.ear.L;
// donkey: mealy muzzle, pale eye rings, belly and inner legs, dark ear tips; the dorsal stripe and shoulder cross are drawn by the shader
function donkeyMasks(sp) {
  return (x, y, z, nx, ny, nz, o) => {
    regW(); headT(sp, y, z, hT); const ax = Math.abs(x), t = hT[0], nn = hT[1], hx = ax / sp.hs, nxo = x < 0 ? -nx : nx, leg = RW.fl + RW.hl, hd = RW.hd;
    const muz = hd * smooth((t - 0.285) / 0.09), tip = hd * smooth((t - 0.452) / 0.03) * smooth((nn + 0.075) / 0.03);
    const eyeD = Math.hypot(hx - 0.0985, t - 0.172, nn - 0.015), eyeS = hd * (1 - smooth((eyeD - 0.03) / 0.03)), ring = hd * (1 - smooth((eyeD - 0.042) / 0.03));
    const hoof = leg * smooth((0.10 - y) / 0.012);
    const belly = RW.tr * smooth((1.0 - y) / 0.2) * smooth((0.25 - ny) / 0.6), inner = (leg + RW.tr * 0.6) * smooth((-nxo - 0.25) / 0.4) * smooth((y - 0.45) / 0.3) * smooth((1.05 - y) / 0.15);
    const ek = earK(sp, x, y, z), earIn = RW.ear * smooth((nz * 0.78 + nxo * 0.62 - 0.1) / 0.5) * smooth((0.9 - ek) / 0.15), jaw = hd * smooth((-nn - 0.10) / 0.06) * 0.5;
    const pale = Math.max(muz, ring * 0.8, belly * 0.9, inner * 0.75, earIn * 0.85, jaw);
    o[0] = Math.max(RW.ear * smooth((ek - 0.74) / 0.2), RW.ear * (1 - earIn) * 0.08, leg * 0.25 * smooth((0.5 - y) / 0.3), RW.tl * 0.5);
    o[1] = 0; o[2] = pale * (1 - tip * 0.7); o[3] = 0; o[4] = Math.max(tip * 0.75, eyeS, hoof);
    o[5] = 0; o[6] = 0; o[7] = (RW.tr + RW.tl) * smooth((ny - 0.45) / 0.35) * smooth((0.50 - z) / 0.1); o[8] = RW.tr;
  };
}
// zebra: the stripe phase field. Black where sin(2π·phase) + bias > 0.
const ZB = { LB: 0.11, LL: 0.058, LN: 0.10, LH: 0.036, FK: 3.9, Cy: 0.70, Cz: -0.24 };
function zebraPhase(sp, x, y, z) {
  const Z = ZB, A = sp.NKA; let p;
  if (z >= Z.Cz) p = (z - Z.Cz) / Z.LB; else if (y >= Z.Cy) p = -(Math.PI / 2 - Math.atan2(y - Z.Cy, Z.Cz - z)) * Z.FK; else p = -Math.PI / 2 * Z.FK - (Z.Cy - y) / Z.LL;
  const fw = clamp(RW.fl + RW.fs * smooth((1.02 - y) / 0.2), 0, 1); if (fw > 0) p = lerp(p, (0.36 - Z.Cz) / Z.LB + (y - 0.95) / Z.LL, smooth(fw));
  const nw = clamp(RW.nk + RW.hd + RW.ear, 0, 1), s = ((y - 1.25) * A[1] + (z - 0.50) * A[2]), pn = (0.50 - Z.Cz) / Z.LB + s / Z.LN;
  const bw = Math.max(smooth(nw), RW.tr * smooth((z - 0.44) / 0.14)); // the breast carries on the neck's rings
  if (bw > 0) p = lerp(p, pn, bw);
  const hw = clamp(RW.hd + RW.ear, 0, 1);
  if (hw > 0) { headT(sp, y, z, hT); const t = hT[0], hx = Math.abs(x); const ph = (0.50 - Z.Cz) / Z.LB + sp.NKL * 0.93 / Z.LN + (Math.min(t, 0.16) + 0.3 * Math.max(t - 0.16, 0) + 0.06) * sp.hs / Z.LH + smooth((t - 0.13) / 0.12) * hx / 0.02;
    p = lerp(p, ph, smooth(hw)); }
  if (RW.ear > 0) p = lerp(p, earK(sp, x, y, z) * sp.ear.L / 0.05, smooth(RW.ear));
  if (RW.tl > 0) p = lerp(p, y / 0.05, smooth(RW.tl));
  return p;
}
function zebraMasks(sp) {
  return (x, y, z, nx, ny, nz, o) => {
    regW(); headT(sp, y, z, hT); const ax = Math.abs(x), t = hT[0], nn = hT[1], hx = ax / sp.hs, nxo = x < 0 ? -nx : nx, leg = RW.fl + RW.hl, hd = RW.hd;
    const muz = hd * smooth((t - 0.355) / 0.06), eyeD = Math.hypot(hx - 0.0985, t - 0.172, nn - 0.015), eyeS = hd * (1 - smooth((eyeD - 0.03) / 0.03)), hoof = leg * smooth((0.10 - y) / 0.012);
    const ek = earK(sp, x, y, z), inner = (leg + RW.tr * 0.5) * smooth((-nxo - 0.45) / 0.3) * smooth((y - 0.5) / 0.25) * smooth((1.0 - y) / 0.15);
    o[0] = 0; o[1] = 0; o[2] = 0; o[3] = 0; o[4] = Math.max(muz, eyeS, hoof);
    o[5] = zebraPhase(sp, x, y, z);
    o[6] = 0.14 - leg * 0.3 - hd * 0.1 + 2.2 * Math.max(hd * smooth((t - 0.33) / 0.07), leg * smooth((0.15 - y) / 0.04), RW.ear * smooth((ek - 0.8) / 0.12), RW.tl * smooth((1.12 - y) / 0.06)) - 1.6 * inner;
    o[7] = (RW.tr + RW.tl) * smooth((ny - 0.5) / 0.3) * smooth((0.42 - z) / 0.1); o[8] = 1; // (marks a striped skin: another mesh drawn with this coat stays plain)
  };
}
// short upright mane along the crest (donkey, zebra)
function emitManeUp(S, sp, o) {
  const r = mulberry(o.seed), A = sp.NKA, L = sp.NKL, nr = [0, A[2], -A[1]];
  for (let i = 0; i < o.n; i++) {
    const s = lerp(o.s0, o.s1, (i + r()) / o.n), cy = 1.25 + A[1] * L * s, cz = 0.50 + A[2] * L * s;
    const root = sdfCast(S, [0, cy + nr[1] * 0.5, cz + nr[2] * 0.5], [0, cy, cz]); skinW(S, 0, root[1] - 0.012, root[2], 0.03);
    root[0] = (r() - 0.5) * o.wx; root[1] -= nr[1] * 0.012; root[2] -= nr[2] * 0.012;
    const prof = Math.sin(Math.PI * clamp((s - o.s0) / (o.s1 - o.s0), 0.04, 0.96)), len = o.len * (0.5 + 0.5 * Math.sqrt(prof)) * (0.82 + 0.36 * r());
    const lean = o.lean + (r() - 0.5) * 0.3, d = [(r() - 0.5) * o.spread + root[0] * 6, nr[1] + A[1] * lean, nr[2] + A[2] * lean];
    const ref = r() < 0.42 ? [0, A[1], A[2]] : [1, 0, (r() - 0.5) * 0.7];
    emitLock(null, root, d, len, 3, o.w * (0.7 + 0.6 * r()), [0, -o.droop, 0], 0, v3n([d[0] * 0.5, d[1] - 0.3, d[2] - 0.55]), 0, r, true, ref, o.shade ? o.shade(root, r) : null);
  }
}
// tuft at the end of the dock
function emitTuft(sp, o) {
  const r = mulberry(o.seed);
  for (let i = 0; i < o.n; i++) { const t = lerp(o.t0, 1, Math.pow(r(), 0.7)), a = r() * 6.2832, c = [0, lerp(1.33, 1.02, t), lerp(-0.99, -1.075, t)], rad = lerp(0.03, 0.017, t);
    const root = [Math.cos(a) * rad * 0.8, c[1], c[2] + Math.sin(a) * rad * 0.8];
    skB[0] = B_T2; skB[1] = skB[2] = skB[3] = 0; skW[0] = 1; skW[1] = skW[2] = skW[3] = 0;
    emitLock(null, root, [Math.cos(a) * 0.3, -1, Math.sin(a) * 0.3 - 0.12], lerp(o.l0, o.l1, r()) * (0.6 + 0.4 * t), 6, 0.03 + 0.025 * r(), [0, -0.12, 0], 0, v3n([Math.cos(a) * 0.12, -0.8, -0.6 + Math.sin(a) * 0.1]), 1, r, true, null, o.shade != null ? o.shade + (r() - 0.5) * 0.2 : null); }
}
// unicorn: long flowing mane (mostly on the off side, some strands over the near side), parted forelock, long tail, horn
function emitManeLong(S) {
  const r = mulberry(8123), n = 150;
  for (let lay = 0; lay < 3; lay++) for (let i = 0; i < n; i++) {
    const s = lerp(0.06, 0.955, (i + r() * 0.8) / n), cy = 1.25 + NKA[1] * NKL * s, cz = 0.50 + NKA[2] * NKL * s, side = r() < 0.13 ? 1 : -1;
    const root = sdfCast(S, [0, cy + NKA[2] * 0.5, cz - NKA[1] * 0.5], [0, cy, cz]); root[0] = side * 0.006 * (lay + r());
    skinW(S, 0, root[1] - 0.01, root[2], 0.03);
    const len = (0.30 + 0.30 * r() * r() + 0.12 * r() - lay * 0.03) * (side > 0 ? 0.5 : 1) * lerp(0.5, 1, smooth((s - 0.28) / 0.3)) * (1 - 0.45 * smooth((s - 0.8) / 0.18)) * (0.55 + 0.45 * smooth(s / 0.2));
    emitLock(S, root, [side * (0.9 + 0.3 * r()), 0.5, (r() - 0.5) * 1.1 - 0.2], len, 10, 0.026 + 0.026 * r(), [0, -0.42, -0.03], 0.006 + lay * 0.005 + r() * 0.003, v3n([side * (0.1 + 0.3 * r()), -0.2 + 0.3 * r(), -1]), 0, r, true);
  }
  for (let i = 0; i < 22; i++) { const sd = i & 1 ? 1 : -1, c = hp(0.04 + r() * 0.03, 0.0, sd * (0.012 + r() * 0.03)), root = sdfCast(S, [c[0], c[1] + HNN[1] * 0.3, c[2] + HNN[2] * 0.3], c);
    skinW(S, root[0], root[1], root[2], 0.03);
    emitLock(S, root, [sd * (0.5 + 0.4 * r()), HAX[1] + 0.3, HAX[2] + 0.1], 0.16 + 0.12 * r(), 7, 0.028, [sd * 0.05, -0.5, -0.2], 0.006 + r() * 0.006, v3n([sd * (0.2 + 0.3 * r()), 0.6, -0.7]), 0, r, true); }
}
function emitTailLong() {
  const r = mulberry(1977), n = 120;
  for (let i = 0; i < n; i++) { const t = Math.pow(r(), 0.8), a = r() * 6.2832;
    const c = t < 0.5 ? [0, lerp(1.43, 1.50, t * 2), lerp(-0.88, -0.99, t * 2)] : [0, lerp(1.50, 1.485, t * 2 - 1), lerp(-0.99, -1.125, t * 2 - 1)];
    const rad = lerp(0.04, 0.012, t), root = [Math.cos(a) * rad, c[1] + Math.sin(a) * rad * 0.8, c[2]];
    skB[0] = t < 0.45 ? B_T1 : B_T2; skB[1] = skB[2] = skB[3] = 0; skW[0] = 1; skW[1] = skW[2] = skW[3] = 0;
    emitLock(null, root, [Math.cos(a) * 0.35, 0.25 + Math.sin(a) * 0.3, -1], lerp(0.72, 1.12, r()) * (0.75 + 0.25 * t), 12, 0.04 + 0.035 * r(), [0, -0.30, 0.012], 0, v3n([Math.cos(a) * 0.1 + (r() - 0.5) * 0.1, -0.2 + Math.sin(a) * 0.09 + (r() - 0.5) * 0.09, -1]), 1, r, true); }
}
function emitHorn(S) {
  const c = hp(0.088, 0.0), root = sdfCast(S, [0, c[1] + HNN[1] * 0.3, c[2] + HNN[2] * 0.3], c), d = v3n([0, HNN[1] - HAX[1] * 0.42, HNN[2] - HAX[2] * 0.42]), e2 = v3x(d, [1, 0, 0]), Lh = 0.46, hb0 = HG.nv;
  emitSurf(20, 72, (u, v) => { const th = u * 6.2831853, R = (0.027 * Math.pow(1 - v, 0.8) + 0.0014) * (1 - 0.26 * Math.pow(0.5 + 0.5 * Math.cos(2 * th - 6.2831853 * 6 * v), 2)), h = v * Lh - 0.014, cs = Math.cos(th) * R, sn = Math.sin(th) * R;
    const ax = root[0] + d[0] * h, ay = root[1] + d[1] * h, az = root[2] + d[2] * h; return [ax + cs, ay + e2[1] * sn, az + e2[2] * sn, ax, ay, az]; }, [0, 0.66, 0.56, 0.40, 0.7], B_HD);
  // tag the horn for its glow (66_unicorn.js): aH = (height 0..1, spiral phase, 0, 1)
  for (let j = 0, o = hb0 * HVS + 20; j <= 72; j++) for (let i = 0; i <= 20; i++, o += HVS) { const v = j / 72; HG.v[o] = v; HG.v[o + 1] = 2 * (i / 20) * 6.2831853 - 6.2831853 * 6 * v; HG.v[o + 2] = 0; HG.v[o + 3] = 1; }
  HORN.root[0] = root[0]; HORN.root[1] = root[1] - d[1] * 0.014; HORN.root[2] = root[2] - d[2] * 0.014; HORN.dir[0] = d[0]; HORN.dir[1] = d[1]; HORN.dir[2] = d[2]; HORN.len = Lh;
}
function buildMount(name) {
  const sp = MSPEC[name]; if (sp.rg || !HG.v) return sp;
  const t0 = performance.now(), AR = HM.arab;
  const room = n => { if (HG.ni + n > HG.i.length) { const a = new Uint32Array(Math.max(HG.i.length * 2, HG.ni + n)); a.set(HG.i); HG.i = a; } };
  const copyR = r => { room(r.count); HG.i.copyWithin(HG.ni, r.first, r.first + r.count); HG.ni += r.count; }, put = l => { room(l.length); HG.i.set(l, HG.ni); HG.ni += l.length; };
  const tri0 = HG.tri; HG.tri = function (a, b, c) { room(3); this.i[this.ni++] = a; this.i[this.ni++] = b; this.i[this.ni++] = c; };
  let m0, m1, m2, m3;
  try {
    if (name === 'unicorn') {
      const S = horseSDF(); m0 = mark(); copyR(AR.fp); emitHorn(S); m1 = mark(); emitManeLong(S); m2 = mark(); copyR(AR.rest); m3 = mark(); emitTailLong();
    } else {
      HPO = sp.poll; HPS = sp.hs;
      const S = mountSDF(sp), mf = (name === 'zebra' ? zebraMasks : donkeyMasks)(sp), A = sp.NKA, L = sp.NKL, hb = 0.02, hh = 0.01;
      const cy = 1.25 + A[1] * L * 0.62, cz = 0.50 + A[2] * L * 0.62, side = (x, y, z) => (y - cy) * A[1] + (z - cz) * A[2];
      const earTop = sp.earB[1] + sp.ear.L + 0.06, earX = sp.earB[0] + sp.earAx[0] * sp.ear.L + 0.08;
      const GB = buildField(S, 0.40, -0.05, 2.14, -1.20, 1.30, hb), GH = buildField(S, Math.max(0.17, earX), Math.min(cy - 0.30, sp.poll[0] - 0.52 * sp.hs), earTop, cz - 0.32, sp.poll[1] + 0.47 * sp.hs, hh);
      const [f1, r1] = emitSkin(S, GB, (x, y, z) => side(x, y, z) < hb * 2.6, 0.03, (x, y, z) => 0.006 * smooth(side(x, y, z) / hb), mf), [f2] = emitSkin(S, GH, (x, y, z) => side(x, y, z) >= -hh, 0.03, null, mf);
      m0 = mark(); put(f1); put(f2); emitTack(S, 1); m1 = mark();
      if (name === 'zebra') { const shade = (root) => { RW.hd = RW.ear = RW.tr = RW.fl = RW.hl = RW.tl = RW.fs = 0; RW.nk = 1; return Math.sin(6.2831853 * zebraPhase(sp, 0, root[1], root[2])) + 0.1 > 0 ? 0 : 1; };
        emitManeUp(S, sp, { seed: 311, n: 640, s0: 0.10, s1: 1.0, len: 0.13, w: 0.042, wx: 0.04, spread: 0.34, lean: 0.12, droop: 0.02, shade });
      } else emitManeUp(S, sp, { seed: 517, n: 560, s0: 0.10, s1: 0.95, len: 0.14, w: 0.044, wx: 0.036, spread: 0.4, lean: -0.1, droop: 0.07 });
      m2 = mark(); put(r1);
      const top = (s, z) => sdfCast(s, [0, 2.3, z], [0, 1.1, z])[1]; HPO = HJ.poll; HPS = 1; const SA = horseSDF(), dy = top(S, 0.07) - top(SA, 0.07); const hy0 = top(S, sp.hand[2]) + 1.915 - top(SA, 0.74); HPO = sp.poll; HPS = sp.hs;
      emitSaddle(S, 1, dy); emitStaticReins(); copyR(AR.jock); m3 = mark();
      emitTuft(sp, name === 'zebra' ? { seed: 91, n: 70, t0: 0.5, l0: 0.24, l1: 0.42, shade: 0.1 } : { seed: 92, n: 60, t0: 0.55, l0: 0.2, l1: 0.36 });
      sp.seat = [sp.s * (1.468 + dy) - 1.468, sp.s * 0.07 - 0.07];
      sp.hand[1] = Math.max(hy0, (1.915 + sp.seat[0] - 0.12) / sp.s); // just clear of the crest, never far below where a rider carries them
    }
  } finally { HPO = HJ.poll; HPS = 1; HG.tri = tri0; }
  sp.rg = { fp: { first: m0, count: m1 - m0 }, mane: { first: m1, count: m2 - m1 }, rest: { first: m2, count: m3 - m2 }, tail: range(m3), all: range(m0) };
  gl.bindVertexArray(hVAO); gl.bindBuffer(gl.ARRAY_BUFFER, hVBO); gl.bufferData(gl.ARRAY_BUFFER, HG.v.subarray(0, HG.nv * HVS), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, hIBO); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, HG.i.subarray(0, HG.ni), gl.STATIC_DRAW); gl.bindVertexArray(null);
  sp.ms = performance.now() - t0; if (window.__hmStats) window.__hmStats['ms_' + name] = sp.ms; return sp;
}
function setMount(name, keep) {
  if (!MSPEC[name]) return false;
  mountName = name;
  if (!keep) try { localStorage.setItem('emohgee.derby.mount', name); } catch (e) {}
  if (!HM.arab) return true; // (not built yet: initMount picks it up)
  let sp = MSPEC[name];
  if (!sp.rg && name !== 'horse') { try { sp = buildMount(name); } catch (e) { console.error(String(e && e.stack || e)); sp = ARAB; mountName = 'horse'; } }
  MT = sp; HM.hi = sp.rg || HM.arab; return true;
}
function initMount() { ARAB.rg = HM.arab; setMount(mountName, true); }
try { const m = localStorage.getItem('emohgee.derby.mount'); if (m && MSPEC[m]) mountName = m; } catch (e) {}
