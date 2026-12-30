// ───────────────────────── procedural meshes ─────────────────────────
const MESH = {};
const PX0 = -6.6, PX1 = 5.1, PXC = -0.75, ROOFM = ROOF * SYM, DUCKY = 2.25; // path edges, roof height, underside of overhead obstacles
const SL = L * SXM; // stage length in metres
const aoFn = (X, Y, Z, c) => { const k = 0.55 + 0.45 * smooth(Y / 0.7); return [c[0] * k, c[1] * k, c[2] * k]; };
function at(x, y, z, ry, rz, rx) { mIdent(MB.m); mTrans(MB.m, x, y, z); if (ry) mRotY(MB.m, ry); if (rz) mRotZ(MB.m, rz); if (rx) mRotX(MB.m, rx); }
function mesh(name, fn) { MB.reset(); const m = MB.mark(); fn(mulberry(name.length * 7919 + name.charCodeAt(0) * 31 + name.charCodeAt(name.length - 1))); MB.reset(); MESH[name] = MB.range(m); }
function row(n, fn, x0, x1) { x0 = x0 === undefined ? PX0 : x0; x1 = x1 === undefined ? PX1 : x1; for (let i = 0; i < n; i++) fn(x0 + (x1 - x0) * (i + 0.5) / n, i); }
const jit = (c, r, k) => { const j = 1 + (r() - 0.5) * (k || 0.3); return [c[0] * j, c[1] * j, c[2] * j]; };

// ── obstacles ──
function buildObstacles() {
  const rockRow = (h, d, col, n, r, rough) => row(n, (x, i) => { MB.col = jit(col, r, 0.35); MB.gl = 0.08; const s = 0.8 + r() * 0.4; MB.blob(x + (r() - 0.5) * 0.5, h * 0.36 * s, (r() - 0.5) * d * 0.3, (PX1 - PX0) / n * 0.62, h * 0.66 * s, d * 0.5 * (0.8 + r() * 0.4), r() * 99, rough || 0.3, 9, 6, true); });
  const logAcross = (y, rad, col, endc, x0, x1, zz) => { MB.c(col[0], col[1], col[2], 0.1); MB.cyl([x0, y, zz || 0], [x1, y, zz || 0], rad, rad * 0.92, 12, true); MB.c(endc[0], endc[1], endc[2], 0.1); for (let k = 0; k < 5; k++) { const xx = lerp(x0, x1, 0.12 + k * 0.19), a = k * 2.1; MB.cyl([xx, y, zz || 0], [xx + 0.1, y + Math.cos(a) * rad * 1.9, (zz || 0) + Math.sin(a) * rad * 1.9], rad * 0.22, rad * 0.12, 5, true); } };
  const beamOn = (y0, y1, d, col, gloss) => { MB.c(col[0], col[1], col[2], gloss || 0.1); MB.box(PXC, (y0 + y1) / 2, 0, PX1 - PX0 + 2.4, y1 - y0, d); };
  const post = (x, h, w, col, gloss) => { MB.c(col[0], col[1], col[2], gloss || 0.1); MB.box(x, h / 2, 0, w, h, w); };
  MB.cfn = aoFn;
  // desert
  mesh('cactus', r => { MB.cfn = aoFn; row(9, (x) => {
    for (let k = 0; k < 3; k++) { const h = 0.75 + r() * 0.85, rad = 0.19 + r() * 0.05, xx = x + (r() - 0.5) * 0.95, zz = (r() - 0.5) * 0.5, ln = (r() - 0.5) * 0.25; MB.col = jit([0.10, 0.24, 0.08], r, 0.35); MB.gl = 0.35;
      MB.tube([[xx, 0, zz, rad, rad], [xx + ln * 0.4, h * 0.5, zz, rad, rad], [xx + ln, h - 0.1, zz, rad * 0.92, rad * 0.92], [xx + ln, h, zz, 0.02, 0.02]], 10, 3, [0, 0, -1], null, u => 1 + 0.13 * Math.sin(u * 50.3)); }
    if (r() < 0.6) { MB.c(0.85, 0.25, 0.35, 0.3); MB.blob(x + (r() - 0.5) * 0.6, 1.5, 0, 0.07, 0.06, 0.07, 1, 0, 5, 3); }
    MB.col = jit([0.5, 0.27, 0.14], r); MB.gl = 0.05; MB.blob(x + 0.6, 0.12, 0.45, 0.35, 0.25, 0.3, r() * 9, 0.3, 6, 4, true);
  }); });
  mesh('bigcactus', r => { MB.cfn = aoFn; row(6, (x, i) => {
    const h = 2.7 + r() * 0.5, rad = 0.26; MB.col = jit([0.11, 0.25, 0.09], r); MB.gl = 0.2;
    MB.tube([[x, 0, 0, rad, rad], [x, h * 0.5, 0, rad, rad], [x, h - 0.15, 0, rad * 0.95, rad * 0.95], [x, h, 0, 0.03, 0.03]], 10, 3, [0, 0, -1], null, u => 1 + 0.08 * Math.sin(u * 62.8));
    for (const s of [-1, 1]) { const y0 = 1.0 + r() * 0.7, a = 0.55 + r() * 0.2, top = y0 + 0.7 + r() * 0.7; MB.tube([[x, y0, 0, 0.14, 0.14], [x + s * a, y0 + 0.05, 0, 0.15, 0.15], [x + s * (a + 0.06), y0 + 0.4, 0, 0.14, 0.14], [x + s * (a + 0.06), top, 0, 0.13, 0.13], [x + s * (a + 0.06), top + 0.1, 0, 0.02, 0.02]], 8, 3, [0, 0, -1]); }
    MB.col = jit([0.42, 0.25, 0.13], r); MB.blob(x + 0.9, 0.3, (r() - 0.5) * 0.4, 0.55, 0.5, 0.45, r() * 9, 0.3, 8, 5, true);
  }); });
  mesh('camel', r => { MB.cfn = aoFn; row(5, (x) => { MB.col = jit([0.48, 0.24, 0.12], r); MB.gl = 0.05; MB.blob(x, 0.8, (r() - 0.5) * 0.5, 1.5, 1.45, 1.1, r() * 9, 0.32, 11, 7, true); MB.col = jit([0.55, 0.30, 0.15], r); MB.blob(x + (r() - 0.5), 1.75, (r() - 0.5) * 0.4, 1.05, 0.8, 0.85, r() * 9, 0.3, 10, 6); }); });
  mesh('rock0', r => { MB.cfn = aoFn; rockRow(1.1, 1.7, [0.5, 0.27, 0.14], 7, r); });
  mesh('snake', r => { MB.cfn = aoFn; logAcross(0.5, 0.42, [0.62, 0.55, 0.46], [0.5, 0.42, 0.33], PX0 - 0.8, PX1 + 0.6); MB.col = [0.5, 0.27, 0.14]; MB.blob(PX0 - 0.5, 0.2, 0, 0.9, 0.6, 0.7, 3, 0.3, 8, 5, true); MB.blob(PX1 + 0.4, 0.2, 0, 0.8, 0.55, 0.7, 4, 0.3, 8, 5, true); });
  mesh('tumble', r => { row(5, (x, i) => { MB.col = jit([0.52, 0.40, 0.22], r); MB.gl = 0; MB.blob(x + (r() - 0.5), 0.62, 0, 0.62, 0.62, 0.62, r() * 9, 0.55, 12, 8); MB.col = [0.3, 0.22, 0.12]; MB.blob(x, 0.62, 0, 0.5, 0.5, 0.5, r() * 9, 0.7, 9, 6); }); });
  const arch = (name, colP, colB, kind) => mesh(name, r => {
    MB.cfn = null;
    if (kind === 0) { // sandstone arch
      for (const s of [-1, 1]) { const x = s < 0 ? PX0 - 1.0 : PX1 + 1.0; for (let k = 0; k < 3; k++) { MB.col = jit(colP, r, 0.25); MB.gl = 0.05; MB.blob(x + (r() - 0.5) * 0.3, 0.7 + k * 1.05, 0, 1.15 - k * 0.12, 0.85, 1.0, r() * 9, 0.28, 10, 6, k === 0); } }
      MB.col = colB; MB.tube([[PX0 - 1.6, 2.9, 0, 0.9, 0.5], [PX0 + 1, 3.05, 0, 0.9, 0.78], [PXC, 3.12, 0, 0.85, 0.86], [PX1 - 1, 3.05, 0, 0.9, 0.78], [PX1 + 1.6, 2.9, 0, 0.9, 0.5]], 10, 4, [0, 1, 0], null, (u, v) => 1 + 0.07 * Math.sin(v * 37 + u * 9) + 0.05 * Math.sin(u * 25 + v * 11));
    } else if (kind === 1) { // leaning tree with a low bough
      MB.c(0.16, 0.11, 0.07, 0.05); MB.tube([[PX0 - 1.7, 0, 0.2, 0.55, 0.55], [PX0 - 1.5, 1.6, 0.1, 0.45, 0.45], [PX0 - 0.9, 2.75, 0, 0.42, 0.42], [PXC, 2.75, 0, 0.36, 0.5], [PX1 + 0.5, 3.0, 0, 0.26, 0.3], [PX1 + 2.4, 3.6, 0, 0.1, 0.1]], 10, 4, [0, 0, 1], null, (u, v) => 1 + 0.06 * Math.sin(u * 44 + v * 9));
      for (let k = 0; k < 9; k++) { MB.col = jit([0.07, 0.2, 0.05], r, 0.5); MB.gl = 0.15; MB.blob(PX0 + r() * (PX1 - PX0 + 2), 3.9 + r() * 0.9, (r() - 0.5) * 1.6, 1.5 + r() * 0.6, 0.85, 1.3, r() * 9, 0.4, 9, 5); }
      MB.c(0.16, 0.11, 0.07, 0.05); for (let k = 0; k < 5; k++) { const x = PX0 + 1 + k * 2.4; MB.cyl([x, 3.0, 0], [x + 0.3, 3.9, (r() - 0.5)], 0.09, 0.05, 5); }
    } else if (kind === 2) { // timber pier
      for (const s of [-1, 1]) for (const zz of [-0.7, 0.7]) { const x = s < 0 ? PX0 - 0.7 : PX1 + 0.7; MB.c(0.30, 0.22, 0.15, 0.1); MB.cyl([x, 0, zz], [x, 4.0, zz], 0.17, 0.15, 8, true); }
      MB.c(0.36, 0.27, 0.18, 0.1); MB.box(PXC, DUCKY + 0.2, -0.7, PX1 - PX0 + 2.2, 0.4, 0.25); MB.box(PXC, DUCKY + 0.2, 0.7, PX1 - PX0 + 2.2, 0.4, 0.25);
      for (let k = 0; k < 24; k++) { MB.col = jit([0.47, 0.37, 0.25], r, 0.3); MB.box(PX0 - 1 + k * 0.58, DUCKY + 0.47, 0, 0.5, 0.12, 1.9); }
      MB.c(0.36, 0.27, 0.18, 0.1); MB.box(PXC, DUCKY + 1.5, -0.9, PX1 - PX0 + 2.2, 0.1, 0.1); MB.box(PXC, DUCKY + 1.5, 0.9, PX1 - PX0 + 2.2, 0.1, 0.1);
      MB.c(0.55, 0.5, 0.4, 0.2); for (let k = 0; k < 5; k++) MB.cyl([PX0 + 1 + k * 2.4, DUCKY - 0.01, 0.9], [PX0 + 1 + k * 2.4, DUCKY - 0.5 - r() * 0.3, 0.9], 0.03, 0.02, 4); // hanging rope ends
    } else { // riveted iron footbridge / signal gantry
      const dp = kind === 4 ? 4.1 : 1.3, IR = [0.055, 0.07, 0.065];
      for (const s of [-1, 1]) for (const zz of [-dp / 2 + 0.2, dp / 2 - 0.2]) { const x = s < 0 ? PX0 - 0.9 : PX1 + 0.7; MB.c(IR[0], IR[1], IR[2], 0.45); MB.box(x, 2.1, zz, 0.26, 4.2, 0.26); MB.box(x, 0.2, zz, 0.5, 0.4, 0.5); MB.box(x - s * 0.5, DUCKY - 0.25, zz, 1.0, 0.1, 0.12); for (let k = 0; k < 6; k++) MB.box(x, 0.6 + k * 0.55, zz, 0.3, 0.04, 0.3); }
      MB.c(IR[0], IR[1], IR[2], 0.45); MB.box(PXC, DUCKY + 0.3, 0, PX1 - PX0 + 2.2, 0.6, dp);
      for (const zz of [-dp / 2 - 0.01, dp / 2 + 0.01]) { MB.c(IR[0] * 1.5, IR[1] * 1.5, IR[2] * 1.5, 0.5); MB.box(PXC, DUCKY + 0.57, zz, PX1 - PX0 + 2.3, 0.07, 0.06); MB.box(PXC, DUCKY + 0.03, zz, PX1 - PX0 + 2.3, 0.07, 0.06); for (let k = 0; k < 26; k++) MB.box(PX0 - 0.9 + k * 0.56, DUCKY + 0.3, zz, 0.035, 0.5, 0.02);
        for (let k = 0; k < 20; k++) { MB.em = k & 1 ? 0.035 : 0.0; MB.col = k & 1 ? [0.62, 0.50, 0.12] : [0.03, 0.03, 0.03]; MB.box(PX0 - 0.6 + k * 0.63, DUCKY + 0.03, zz * 1.012, 0.63, 0.09, 0.02); } MB.em = 0; }
      if (kind === 4) { MB.c(IR[0], IR[1], IR[2], 0.4); for (const zz of [-dp / 2, dp / 2]) { MB.box(PXC, DUCKY + 1.6, zz, PX1 - PX0 + 2.2, 0.07, 0.07); MB.box(PXC, DUCKY + 1.1, zz, PX1 - PX0 + 2.2, 0.04, 0.04); for (let k = 0; k < 24; k++) { MB.box(PX0 - 0.8 + k * 0.56, DUCKY + 1.1, zz, 0.035, 1.0, 0.035); } } }
      for (let k = 0; k < 2; k++) { const x = PX0 + 3 + k * 5.6; MB.c(0.04, 0.04, 0.045, 0.4); MB.box(x, DUCKY + 1.05, dp / 2 + 0.12, 0.42, 0.95, 0.2); MB.box(x, DUCKY + 1.5, dp / 2 + 0.3, 0.46, 0.05, 0.3); MB.em = 0.7; MB.c(1, 0.10, 0.05, 0.2); MB.blob(x, DUCKY + 1.28, dp / 2 + 0.23, 0.1, 0.1, 0.04, 1, 0, 8, 4); MB.em = 0.02; MB.c(0.3, 0.2, 0.05, 0.6); MB.blob(x, DUCKY + 0.9, dp / 2 + 0.23, 0.09, 0.09, 0.04, 1, 0, 8, 4); MB.em = 0; }
    }
  });
  arch('vulture', [0.52, 0.26, 0.13], [0.56, 0.29, 0.15], 0);
  // park
  mesh('log', r => { MB.cfn = aoFn; logAcross(0.55, 0.52, [0.17, 0.11, 0.07], [0.5, 0.36, 0.22], PX0 - 1.2, PX1 + 1.0); MB.c(0.55, 0.42, 0.26, 0.1); MB.cyl([PX1 + 1.0, 0.55, 0], [PX1 + 1.02, 0.55, 0], 0.46, 0.46, 12, true); MB.col = [0.10, 0.22, 0.06]; for (let k = 0; k < 6; k++) MB.blob(PX0 + r() * 11, 0.98, (r() - 0.5) * 0.3, 0.5, 0.1, 0.3, r() * 9, 0.3, 7, 4); });
  mesh('shroom', r => { MB.cfn = aoFn; for (let lay = 0; lay < 3; lay++) row(11 - lay, (x) => { MB.col = jit([0.36, 0.35, 0.33], r, 0.4); MB.gl = 0.08; MB.blob(x + (r() - 0.5) * 0.3 + lay * 0.25, 0.24 + lay * 0.42, (r() - 0.5) * 0.25, 0.62, 0.3, 0.5, r() * 9, 0.22, 8, 5); }); MB.col = [0.12, 0.25, 0.06]; row(5, x => MB.blob(x, 1.3, 0, 0.9, 0.08, 0.4, r() * 9, 0.4, 7, 4)); });
  mesh('rock1', r => { MB.cfn = aoFn; rockRow(1.1, 1.7, [0.34, 0.34, 0.33], 7, r); MB.col = [0.12, 0.26, 0.06]; row(4, x => MB.blob(x, 0.95, 0, 0.8, 0.1, 0.6, r() * 9, 0.4, 7, 4)); });
  mesh('bear', r => { MB.cfn = aoFn; const rad = 0.46; for (let lay = 0; lay < 3; lay++) for (let k = 0; k < 3 - lay; k++) { const zz = (k - (2 - lay) / 2) * rad * 2.05, y = rad + lay * rad * 1.75; logAcross(y, rad, jit([0.19, 0.12, 0.07], r), [0.55, 0.40, 0.24], PX0 - 0.8 - r() * 0.5, PX1 + 0.6 + r() * 0.5, zz); MB.c(0.58, 0.44, 0.27, 0.1); } });
  mesh('deer', r => { MB.cfn = aoFn; // tall brush steeplechase fence
    MB.c(0.85, 0.85, 0.82, 0.3); MB.box(PXC, 0.55, -0.55, PX1 - PX0 + 0.6, 0.14, 0.1); for (const x of [PX0 - 0.2, PXC, PX1 + 0.2]) MB.box(x, 0.5, -0.55, 0.14, 1.0, 0.14);
    row(12, (x) => { MB.col = jit([0.06, 0.17, 0.045], r, 0.5); MB.gl = 0.12; MB.blob(x, 1.1, (r() - 0.5) * 0.15, 0.72, 1.45 + r() * 0.2, 0.5, r() * 9, 0.3, 9, 6, true); MB.col = jit([0.09, 0.24, 0.06], r, 0.5); MB.blob(x + 0.3, 2.2 + r() * 0.25, (r() - 0.5) * 0.2, 0.6, 0.45, 0.42, r() * 9, 0.45, 8, 5); }); });
  arch('owl', null, null, 1);
  // beach
  mesh('crab', r => { MB.cfn = aoFn; for (let k = 0; k < 40; k++) { const x = PX0 - 0.3 + k * 0.31; MB.col = jit([0.52, 0.43, 0.3], r, 0.35); MB.gl = 0.05; MB.box(x, 0.45 + (r() - 0.5) * 0.06, (r() - 0.5) * 0.04, 0.2, 0.9, 0.03); } MB.c(0.3, 0.24, 0.17, 0.3); MB.cyl([PX0 - 0.4, 0.3, 0.03], [PX1 + 0.4, 0.3, 0.03], 0.015, 0.015, 4); MB.cyl([PX0 - 0.4, 0.68, 0.03], [PX1 + 0.4, 0.68, 0.03], 0.015, 0.015, 4); for (let k = 0; k < 5; k++) MB.cyl([PX0 + k * 2.9, 0, 0.06], [PX0 + k * 2.9, 1.05, 0.06], 0.05, 0.045, 6, true); });
  mesh('castle', r => { MB.cfn = aoFn; row(24, (x) => { MB.col = jit([0.26, 0.2, 0.15], r, 0.4); MB.gl = 0.12; const h = 1.75 + r() * 0.2; MB.cyl([x, 0, (r() - 0.5) * 0.12], [x + (r() - 0.5) * 0.05, h, (r() - 0.5) * 0.1], 0.2, 0.18, 7, true); }); MB.c(0.2, 0.3, 0.12, 0.2); row(8, x => MB.blob(x, 0.25, 0.25, 0.5, 0.2, 0.15, r() * 9, 0.4, 6, 4)); });
  mesh('umbrella', r => { MB.cfn = aoFn; row(5, (x) => { MB.col = jit([0.13, 0.12, 0.12], r, 0.3); MB.gl = 0.45; MB.blob(x, 1.0, (r() - 0.5) * 0.3, 1.5, 1.9, 1.0, r() * 9, 0.34, 11, 7, true); MB.col = jit([0.18, 0.17, 0.16], r, 0.3); MB.blob(x + (r() - 0.5), 2.2, 0, 0.9, 0.85, 0.7, r() * 9, 0.3, 9, 6); }); MB.c(0.15, 0.28, 0.1, 0.3); row(6, x => MB.blob(x, 0.2, 0.7, 0.7, 0.18, 0.3, r() * 9, 0.4, 6, 4)); });
  mesh('flamingo', r => { MB.cfn = aoFn; row(26, (x) => { MB.col = jit([0.3, 0.23, 0.17], r, 0.4); MB.gl = 0.12; const h = 2.6 + r() * 0.3; MB.cyl([x, 0, 0], [x, h, 0], 0.18, 0.16, 7, true); }); MB.c(0.38, 0.3, 0.2, 0.1); MB.box(PXC, 1.2, 0.2, PX1 - PX0 + 0.6, 0.28, 0.08); MB.box(PXC, 2.2, 0.2, PX1 - PX0 + 0.6, 0.28, 0.08); });
  mesh('ball', r => { const cols = [[0.9, 0.12, 0.1], [0.95, 0.95, 0.92], [0.1, 0.35, 0.85], [0.95, 0.8, 0.1], [0.95, 0.95, 0.92], [0.1, 0.6, 0.3]]; for (const x of [-3.5, 0, 3.5]) { MB.gl = 0.75; MB.cfn = (X, Y, Z, c) => cols[((Math.atan2(Z, X - x) / 6.2832 + 1) * 6 | 0) % 6]; MB.blob(x, 0.55, 0, 0.55, 0.55, 0.55, 1, 0, 18, 10); } MB.cfn = null; });
  mesh('wave', r => { MB.cfn = aoFn; logAcross(0.42, 0.36, [0.66, 0.62, 0.56], [0.55, 0.5, 0.43], PX0 - 0.6, PX1 - 2.5, -0.2); logAcross(0.9, 0.3, [0.6, 0.56, 0.5], [0.5, 0.45, 0.4], PX0 + 2.5, PX1 + 0.9, 0.15); MB.c(0.62, 0.58, 0.52, 0.1); MB.cyl([PX0 + 1, 0, 0.3], [PX0 + 4.5, 1.2, -0.3], 0.16, 0.1, 7, true); MB.cyl([PX1 - 1, 0, -0.3], [PX1 - 4, 1.15, 0.3], 0.15, 0.09, 7, true); });
  arch('gull', null, null, 2);
  // railway
  const crate = (x, y, z, w, h, d, col, r) => { MB.col = jit(col, r, 0.25); MB.gl = 0.1; MB.box(x, y + h / 2, z, w, h, d); MB.col = [MB.col[0] * 0.62, MB.col[1] * 0.62, MB.col[2] * 0.62]; const t = 0.07;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) MB.box(x + sx * (w / 2 - t / 2), y + h / 2, z + sz * (d / 2 + 0.012), t, h, 0.03); for (const sy of [0, 1]) for (const sz of [-1, 1]) MB.box(x, y + t / 2 + sy * (h - t), z + sz * (d / 2 + 0.012), w, t, 0.03);
    for (const sz of [-1, 1]) for (let k = 1; k < 4; k++) MB.box(x, y + h * k / 4, z + sz * (d / 2 + 0.004), w - t * 2, 0.012, 0.01); };
  mesh('barrier', r => { MB.cfn = aoFn; // timber buffer stop: creosoted sleepers on trestles, two oil lanterns
    for (const y of [0.52, 0.98]) { MB.col = jit([0.13, 0.095, 0.07], r, 0.3); MB.gl = 0.12; MB.box(PXC, y, 0, PX1 - PX0 + 0.8, 0.3, 0.32); }
    for (const x of [PX0 + 0.2, PX0 + 4, PXC + 2.2, PX1 - 0.2]) { MB.c(0.11, 0.085, 0.065, 0.1); MB.box(x, 0.6, 0.25, 0.26, 1.2, 0.26); MB.cyl([x, 0, 0.9], [x, 0.9, 0.3], 0.07, 0.07, 5); MB.c(0.42, 0.40, 0.36, 0.2); MB.box(x, 0.98, -0.165, 0.5, 0.3, 0.012); }
    MB.cfn = null; for (const x of [PX0 + 2.1, PX1 - 2.1]) { MB.c(0.05, 0.05, 0.055, 0.6); MB.box(x, 1.2, 0, 0.16, 0.06, 0.16); MB.box(x, 1.47, 0, 0.14, 0.05, 0.14); MB.em = 0.5; MB.c(1, 0.42, 0.12, 0.3); MB.box(x, 1.33, 0, 0.1, 0.2, 0.1); MB.em = 0; } });
  mesh('luggage', r => { MB.cfn = aoFn; const cs = [[0.30, 0.19, 0.10], [0.20, 0.12, 0.07], [0.09, 0.13, 0.10], [0.10, 0.11, 0.16], [0.34, 0.27, 0.17]];
    row(9, (x) => { const w = 0.95 + r() * 0.35, h = 0.6 + r() * 0.2, d = 0.7 + r() * 0.3, zz = (r() - 0.5) * 0.15; MB.col = jit(cs[(r() * 5) | 0], r, 0.2); MB.gl = 0.25; MB.box(x, h / 2, zz, w, h, d);
      MB.c(0.07, 0.05, 0.035, 0.3); for (const dx of [-0.28, 0.28]) MB.box(x + dx * w, h / 2, zz, 0.06, h + 0.015, d + 0.015); MB.c(0.45, 0.35, 0.14, 0.8); for (const sx of [-1, 1]) MB.box(x + sx * (w / 2 - 0.05), h - 0.05, zz + d / 2 + 0.008, 0.08, 0.08, 0.012);
      if (r() < 0.8) { const w2 = w * (0.6 + r() * 0.25), h2 = 0.35 + r() * 0.3, x2 = x + (r() - 0.5) * 0.15; MB.col = jit(cs[(r() * 5) | 0], r, 0.2); MB.gl = 0.25; MB.box(x2, h + h2 / 2, zz, w2, h2, d * 0.8); MB.c(0.07, 0.05, 0.035, 0.3); MB.box(x2, h + h2 / 2, zz, 0.05, h2 + 0.012, d * 0.8 + 0.012); MB.c(0.08, 0.06, 0.04, 0.4); MB.tube([[x2 - 0.12, h + h2, zz, 0.018, 0.018], [x2, h + h2 + 0.07, zz, 0.018, 0.018], [x2 + 0.12, h + h2, zz, 0.018, 0.018]], 4, 2, [0, 0, 1]); } }); });
  mesh('barrel', r => { MB.cfn = aoFn; row(11, (x, i) => { const rz = (r() - 0.5) * 0.25, h = 1.15, churn = i % 4 === 3;
      if (churn) { MB.c(0.30, 0.31, 0.33, 0.75); MB.tube([[x, 0, rz, 0.3, 0.3], [x, 0.85, rz, 0.3, 0.3], [x, 1.05, rz, 0.19, 0.19], [x, 1.25, rz, 0.19, 0.19], [x, 1.3, rz, 0.24, 0.24], [x, 1.36, rz, 0.02, 0.02]], 10, 2, [0, 0, 1]); }
      else { MB.col = jit([0.24, 0.15, 0.08], r, 0.25); MB.gl = 0.15; MB.tube([[x, 0, rz, 0.02, 0.02], [x, 0.0, rz, 0.36, 0.36], [x, h * 0.5, rz, 0.45, 0.45], [x, h, rz, 0.36, 0.36], [x, h + 0.001, rz, 0.02, 0.02]], 12, 3, [0, 0, 1], null, u => 1 + 0.012 * Math.sin(u * 88));
        MB.c(0.06, 0.06, 0.065, 0.7); for (const q of [0.12, 0.34, 0.66, 0.88]) { const rr = 0.365 + 0.09 * Math.sin(q * 3.1416) + 0.012; MB.cyl([x, h * q - 0.025, rz], [x, h * q + 0.025, rz], rr, rr, 12); }
        if (r() < 0.35) { MB.col = jit([0.22, 0.14, 0.08], r, 0.25); MB.gl = 0.15; MB.tube([[x, h, rz, 0.3, 0.3], [x, h + 0.2, rz, 0.34, 0.34], [x, h + 0.45, rz, 0.3, 0.3], [x, h + 0.46, rz, 0.02, 0.02]], 10, 2, [0, 0, 1]); } } }); });
  mesh('signal', r => { MB.cfn = aoFn; const cs = [[0.27, 0.19, 0.11], [0.22, 0.16, 0.10], [0.30, 0.23, 0.14], [0.19, 0.17, 0.13]]; // freight: crates stacked three high
    for (let lay = 0; lay < 3; lay++) { let x = PX0 - 0.4 + r() * 0.3; while (x < PX1 + 0.2) { const w = 1.2 + r() * 0.9, hh = 1.0; if (!(lay === 2 && r() < 0.12)) crate(x + w / 2, lay * 1.03, (r() - 0.5) * 0.12, w - 0.05, hh, 0.95 + r() * 0.15, cs[(r() * 4) | 0], r); x += w; } } });
  arch('gate', null, null, 4);
  arch('bat', null, null, 3);
  // finish arch
  mesh('finish', r => { for (const s of [-1, 1]) { const x = s < 0 ? PX0 - 1.2 : PX1 + 1.2; MB.c(0.8, 0.8, 0.82, 0.5); for (const dx of [-0.25, 0.25]) for (const dz of [-0.25, 0.25]) MB.box(x + dx, 3.2, dz, 0.08, 6.4, 0.08); for (let k = 0; k < 8; k++) MB.box(x, 0.4 + k * 0.8, 0, 0.56, 0.05, 0.56); }
    for (let i = 0; i < 28; i++) for (let j = 0; j < 3; j++) { const b = (i + j) & 1; MB.em = b ? 0 : 0.25; MB.c(b ? 0.02 : 0.95, b ? 0.02 : 0.95, b ? 0.02 : 0.95, 0.2); MB.box(PX0 - 1.2 + (i + 0.5) * (PX1 - PX0 + 2.4) / 28, 5.1 + j * 0.45, 0, (PX1 - PX0 + 2.4) / 28, 0.45, 0.08); } MB.em = 0; });
  // pickups
  mesh('carrot', r => { MB.em = 0.0; MB.c(0.85, 0.30, 0.04, 0.45); MB.tube([[0, 0.3, 0, 0.02, 0.02], [0, 0.27, 0, 0.11, 0.11], [0, 0.1, 0, 0.09, 0.09], [0, -0.15, 0, 0.05, 0.05], [0, -0.34, 0, 0.008, 0.008]], 9, 3, [0, 0, 1], null, (u, v) => 1 + 0.04 * Math.sin(v * 50));
    MB.em = 0.0; MB.c(0.12, 0.42, 0.08, 0.3); for (let k = 0; k < 5; k++) { const a = k * 1.256; MB.tube([[0, 0.28, 0, 0.03, 0.03], [Math.cos(a) * 0.07, 0.42, Math.sin(a) * 0.07, 0.035, 0.02], [Math.cos(a) * 0.16, 0.54, Math.sin(a) * 0.16, 0.005, 0.005]], 5, 2, [0, 0, 1]); } MB.em = 0; });
  mesh('star', r => { MB.em = 0.9; MB.c(1, 0.78, 0.15, 0.8); const P = []; for (let k = 0; k < 10; k++) { const a = k * 0.6283 + 1.5708, q = k & 1 ? 0.2 : 0.48; P.push([Math.cos(a) * q, Math.sin(a) * q]); }
    for (let k = 0; k < 10; k++) { const a = P[k], b = P[(k + 1) % 10]; MB.quad([0, 0, 0.14], [a[0], a[1], 0], [b[0], b[1], 0], [0, 0, 0.14]); MB.quad([0, 0, -0.14], [b[0], b[1], 0], [a[0], a[1], 0], [0, 0, -0.14]); } MB.em = 0; });
  // cue chevrons that hover over the next obstacle (up = jump, double = double jump, down = duck)
  const chev = (name, n, dir, col) => mesh(name, r => { MB.em = 0.17; MB.c(col[0], col[1], col[2], 0.3); for (let k = 0; k < n; k++) { const y = k * 0.42 * dir; for (const s of [-1, 1]) MB.quad([0, y + 0.30 * dir, 0], [s * 0.46, y - 0.04 * dir, 0], [s * 0.46, y - 0.24 * dir, 0], [0, y + 0.10 * dir, 0]); } MB.em = 0; });
  chev('cueU', 1, 1, [0.25, 1, 0.45]); chev('cueUU', 2, 1, [1, 0.5, 0.12]); chev('cueD', 1, -1, [0.25, 0.65, 1]);
  // signal gantry over the railway (the roof-ride hazard): beam underside sits DUCKY above the roof
  for (const pass of [0, 1]) mesh('gant' + pass, r => {
    const IR = [0.055, 0.07, 0.065];
    for (const s of [-1, 1]) { MB.c(IR[0], IR[1], IR[2], 0.45); MB.box(s * 2.5, (ROOFM + 4) / 2, 0, 0.24, ROOFM + 4, 0.24); for (let k = 0; k < 9; k++) MB.box(s * 2.5, 0.5 + k, 0, 0.34, 0.05, 0.34); MB.box(s * 2.5, 0.25, 0, 0.6, 0.5, 0.6); }
    const by = ROOFM + DUCKY + (pass ? 2.2 : 0.3);
    MB.box(0, by, 0, 5.3, 0.6, 0.4); MB.box(0, ROOFM + 4, 0, 5.3, 0.12, 0.26); for (let k = 0; k < 9; k++) MB.box(-2.2 + k * 0.55, by, 0.205, 0.04, 0.5, 0.02);
    for (let k = 0; k < 10; k++) { MB.em = k & 1 ? 0.04 : 0; MB.col = k & 1 ? [0.62, 0.50, 0.12] : [0.03, 0.03, 0.03]; MB.box(-2.25 + k * 0.5, by - 0.25, 0.21, 0.5, 0.1, 0.02); } MB.em = 0;
    for (const x of [-1.2, 1.2]) { MB.c(0.04, 0.04, 0.05, 0.4); MB.box(x, by + 0.75, 0.2, 0.44, 0.9, 0.2); MB.box(x, by + 1.22, 0.36, 0.48, 0.05, 0.3); MB.em = 0.8; if (pass) MB.c(0.1, 1, 0.3, 0.2); else MB.c(1, 0.1, 0.05, 0.2); MB.blob(x, by + 0.95, 0.31, 0.11, 0.11, 0.04, 1, 0, 8, 4); MB.em = 0; }
  });
}

// ── train (model: front at z=0, running to +z; rails at y=0): a tank engine and five panelled coaches ──
function buildTrain() {
  mesh('train', r => {
    const Wd = 1.5, CL = CAR * SXM, LL = LOCO * SXM, top = ROOFM;
    const BLK = [0.028, 0.032, 0.034], BRASS = [0.50, 0.36, 0.11], RED = [0.30, 0.035, 0.03];
    const wheel = (x, z, rad, col) => { const s = Math.sign(x); MB.c(col[0], col[1], col[2], 0.6); MB.cyl([x, rad, z], [x + s * 0.13, rad, z], rad, rad, 16, true); MB.c(0.10, 0.10, 0.11, 0.9); MB.cyl([x - s * 0.03, rad, z], [x + s * 0.15, rad, z], rad * 1.04, rad * 1.04, 16); // steel tyre
      MB.c(0.02, 0.02, 0.022, 0.5); MB.cyl([x + s * 0.13, rad, z], [x + s * 0.2, rad, z], rad * 0.2, rad * 0.16, 8, true); for (let k = 0; k < 4; k++) { const a = k * 0.785; MB.box(x + s * 0.145, rad, z, 0.03, rad * 1.7 * Math.abs(Math.cos(a)) + 0.06, rad * 1.7 * Math.abs(Math.sin(a)) + 0.06); } };
    const bogie = (z) => { MB.c(BLK[0], BLK[1], BLK[2], 0.5); MB.box(0, 0.55, z, 2.3, 0.3, 2.5); for (const dz of [-0.85, 0.85]) for (const s of [-1, 1]) wheel(s * 0.72, z + dz, 0.46, [0.05, 0.05, 0.055]); MB.c(BLK[0], BLK[1], BLK[2], 0.5); for (const s of [-1, 1]) MB.box(s * 0.98, 0.5, z, 0.06, 0.16, 2.3); };
    // ── locomotive ──
    const by = 2.45, br = 1.02, bz0 = 0.55, bz1 = 5.3;
    MB.c(0.03, 0.055, 0.045, 0.75); MB.cyl([0, by, bz0 + 0.9], [0, by, bz1], br, br, 20);                         // boiler (deep green)
    MB.c(BLK[0], BLK[1], BLK[2], 0.55); MB.cyl([0, by, bz0], [0, by, bz0 + 0.95], br + 0.04, br + 0.04, 20, true);  // smokebox
    MB.c(0.05, 0.05, 0.055, 0.7); MB.cyl([0, by, bz0 - 0.08], [0, by, bz0 + 0.02], br * 0.78, br * 0.82, 18, true); MB.c(BRASS[0], BRASS[1], BRASS[2], 0.85); MB.cyl([0, by, bz0 - 0.13], [0, by, bz0 - 0.06], 0.09, 0.09, 8, true); MB.box(0, by, bz0 - 0.1, 0.5, 0.05, 0.03);
    MB.c(BRASS[0], BRASS[1], BRASS[2], 0.85); for (const z of [1.55, 2.8, 4.05, 5.2]) MB.cyl([0, by, z], [0, by, z + 0.07], br + 0.015, br + 0.015, 20); // boiler bands
    MB.c(BLK[0], BLK[1], BLK[2], 0.6); MB.tube([[0, by + br - 0.1, 2.0, 0.34, 0.34], [0, by + br + 0.5, 2.0, 0.27, 0.27], [0, by + br + 1.0, 2.0, 0.3, 0.3], [0, by + br + 1.12, 2.0, 0.4, 0.4]], 12, 2, [0, 0, 1]); // funnel
    MB.c(BRASS[0], BRASS[1], BRASS[2], 0.85); MB.blob(0, by + br + 0.12, 3.35, 0.42, 0.5, 0.42, 1, 0, 12, 7); MB.cyl([0, by + br, 4.5], [0, by + br + 0.42, 4.5], 0.1, 0.07, 8, true);          // dome, safety valve
    MB.c(BLK[0], BLK[1], BLK[2], 0.5); MB.box(0, 1.3, 3.6, 3.0, 0.1, 6.9); MB.box(0, 1.0, 3.4, 1.9, 0.55, 6.2);                                             // running plate, frames
    MB.c(0.03, 0.055, 0.045, 0.7); for (const s of [-1, 1]) MB.box(s * 1.2, 1.95, 3.2, 0.55, 1.2, 3.6);                                                       // side tanks
    MB.c(BRASS[0], BRASS[1], BRASS[2], 0.8); for (const s of [-1, 1]) MB.box(s * 1.485, 2.52, 3.2, 0.02, 0.05, 3.6);
    MB.c(RED[0], RED[1], RED[2], 0.5); MB.box(0, 1.0, 0.12, 3.0, 0.5, 0.2); MB.c(0.25, 0.25, 0.27, 0.85); for (const s of [-1, 1]) { MB.cyl([s * 0.95, 1.0, 0.12], [s * 0.95, 1.0, -0.28], 0.07, 0.07, 6); MB.cyl([s * 0.95, 1.0, -0.28], [s * 0.95, 1.0, -0.36], 0.2, 0.2, 10, true); } // buffer beam
    MB.c(BLK[0], BLK[1], BLK[2], 0.6); for (const s of [-1, 1]) MB.cyl([s * 1.22, 0.92, 0.75], [s * 1.22, 0.92, 1.75], 0.33, 0.33, 10, true);              // cylinders
    for (const s of [-1, 1]) { wheel(s * 0.72, 1.15, 0.44, [0.05, 0.05, 0.055]); for (const z of [2.6, 4.1, 5.6]) wheel(s * 0.72, z, 0.76, RED);
      MB.c(0.42, 0.43, 0.46, 0.9); MB.box(s * 0.93, 0.5, 4.1, 0.05, 0.11, 3.2); MB.box(s * 0.97, 0.72, 2.3, 0.045, 0.09, 2.0); }                               // coupling + connecting rods
    // cab + bunker
    MB.c(0.03, 0.055, 0.045, 0.7); MB.box(0, 2.0, 6.45, 2.96, 1.5, 2.1); for (const s of [-1, 1]) { MB.box(s * 1.44, 3.3, 5.55, 0.08, 1.1, 0.3); MB.box(s * 1.44, 3.3, 7.35, 0.08, 1.1, 0.3); MB.box(s * 1.44, 3.75, 6.45, 0.08, 0.2, 2.1); }
    MB.box(0, 3.3, 5.42, 2.96, 1.1, 0.06); MB.c(BLK[0], BLK[1], BLK[2], 0.5); MB.tube([[0, 3.85, 5.3, 1.6, 0.34], [0, 3.85, 7.6, 1.6, 0.34]], 12, 1, [0, 1, 0]);
    MB.em = 0.22; MB.c(1, 0.5, 0.18, 0.3); MB.box(0, 2.6, 6.2, 2.7, 0.9, 0.05); MB.em = 0;                                                                  // firebox glow inside the cab
    MB.c(BLK[0], BLK[1], BLK[2], 0.5); MB.box(0, 2.1, 7.85, 2.9, 1.9, 0.75); MB.c(0.045, 0.045, 0.05, 0.3); for (let k = 0; k < 7; k++) MB.blob((r() - 0.5) * 2.2, 3.1, 7.85 + (r() - 0.5) * 0.4, 0.4, 0.22, 0.3, r() * 9, 0.5, 6, 4); // coal
    MB.em = 1; MB.c(1, 0.9, 0.7, 0.3); MB.blob(0, by + br + 0.2, bz0 + 0.05, 0.17, 0.17, 0.08, 1, 0, 10, 5); MB.em = 0.6; for (const x of [-1.05, 1.05]) MB.blob(x, 1.45, 0.03, 0.1, 0.1, 0.05, 1, 0, 8, 4); MB.em = 0;
    MB.c(BLK[0], BLK[1], BLK[2], 0.6); MB.box(0, by + br + 0.2, bz0 + 0.14, 0.4, 0.4, 0.16);
    // ── coaches ──
    for (let c = 0; c < NCAR; c++) {
      const za = LL + c * CL + 0.25, zb = LL + (c + 1) * CL - 0.25, zc = (za + zb) / 2, len = zb - za;
      const lower = c % 2 ? [0.17, 0.045, 0.035] : [0.045, 0.105, 0.075], upper = [0.46, 0.40, 0.28], y0 = 1.0, yw = 2.45, yt = top - 0.34;
      MB.c(lower[0], lower[1], lower[2], 0.6); MB.box(0, (y0 + yw) / 2, zc, Wd * 2, yw - y0, len);                      // lower panel
      MB.c(upper[0], upper[1], upper[2], 0.45); MB.box(0, (yw + yt) / 2, zc, Wd * 2 - 0.04, yt - yw, len);             // cream window band (recessed)
      MB.c(lower[0], lower[1], lower[2], 0.6); MB.box(0, yt - 0.09, zc, Wd * 2, 0.18, len); MB.c(BRASS[0] * 0.6, BRASS[1] * 0.6, BRASS[2] * 0.6, 0.6); MB.box(0, yw, zc, Wd * 2 + 0.03, 0.06, len); MB.box(0, y0 + 0.5, zc, Wd * 2 + 0.02, 0.03, len);
      const nw = 7, pitch = (len - 1.5) / nw;
      for (let k = 0; k <= nw; k++) { MB.c(lower[0], lower[1], lower[2], 0.6); const zz = za + 0.75 + k * pitch; for (const s of [-1, 1]) MB.box(s * Wd, (yw + yt) / 2, zz, 0.03, yt - yw, 0.2); }   // pillars
      for (let k = 0; k < nw; k++) for (const s of [-1, 1]) { const zz = za + 0.75 + (k + 0.5) * pitch, on = r() < 0.8, e = 0.19 + r() * 0.13;
        MB.em = on ? e : 0.004; if (on) MB.c(1, 0.70 + r() * 0.1, 0.36 + r() * 0.12, 0.7); else MB.c(0.03, 0.035, 0.05, 0.95); MB.box(s * (Wd - 0.03), yw + 0.62, zz, 0.02, 0.95, pitch - 0.26);
        MB.em = 0; MB.c(lower[0] * 1.6, lower[1] * 1.6, lower[2] * 1.6, 0.5); MB.box(s * (Wd - 0.015), yw + 0.62, zz, 0.025, 0.04, pitch - 0.24); if (on && r() < 0.5) { MB.em = e * 0.25; MB.c(0.5, 0.12, 0.08, 0.3); MB.box(s * (Wd - 0.022), yw + 0.62, zz - pitch * 0.28, 0.02, 0.95, 0.2); MB.em = 0; } }
      MB.c(lower[0] * 0.7, lower[1] * 0.7, lower[2] * 0.7, 0.6); for (const zz of [za + 0.38, zb - 0.38]) for (const s of [-1, 1]) { MB.box(s * (Wd + 0.012), 2.3, zz, 0.03, 2.5, 0.62); MB.c(BRASS[0], BRASS[1], BRASS[2], 0.85); MB.box(s * (Wd + 0.035), 2.2, zz + 0.2, 0.03, 0.22, 0.04); MB.c(lower[0] * 0.7, lower[1] * 0.7, lower[2] * 0.7, 0.6); }   // end doors
      // roof: curved shoulders, planked walkway (the landing surface), vents, rain strips
      MB.c(0.075, 0.08, 0.09, 0.35); MB.tube([[0, top - 0.42, za, Wd + 0.06, 0.42], [0, top - 0.42, zb, Wd + 0.06, 0.42]], 16, 1, [0, 1, 0]);
      MB.box(0, top - 0.42, za + 0.01, Wd * 2, 0.5, 0.02); MB.box(0, top - 0.42, zb - 0.01, Wd * 2, 0.5, 0.02);
      for (let k = 0; k < 16; k++) { MB.col = jit([0.17, 0.15, 0.13], r, 0.3); MB.gl = 0.15; MB.box(0, top - 0.015, za + 0.2 + (k + 0.5) * (len - 0.4) / 16, 1.5, 0.05, (len - 0.4) / 16 - 0.025); }
      MB.c(0.11, 0.11, 0.12, 0.5); for (const s of [-1, 1]) { MB.box(s * 0.78, top - 0.0, zc, 0.05, 0.07, len - 0.3); MB.box(s * 1.38, top - 0.36, zc, 0.04, 0.05, len); for (let k = 0; k < 4; k++) { const zz = za + 0.9 + k * (len - 1.8) / 3; MB.cyl([s * 1.08, top - 0.2, zz], [s * 1.08, top + 0.02, zz], 0.1, 0.1, 7, true); MB.cyl([s * 1.08, top + 0.02, zz], [s * 1.08, top + 0.05, zz], 0.16, 0.16, 7, true); } }
      MB.c(BLK[0], BLK[1], BLK[2], 0.4); MB.box(0, 0.82, zc, 2.5, 0.36, len - 0.5); MB.box(0, 2.4, za - 0.25, 2.0, 2.7, 0.5);                                      // underframe + gangway
      for (const s of [-1, 1]) { MB.box(s * 1.1, 0.52, zc, 0.05, 0.05, len * 0.5); MB.box(s * 1.1, 0.62, zc - len * 0.25, 0.05, 0.25, 0.05); MB.box(s * 1.1, 0.62, zc + len * 0.25, 0.05, 0.25, 0.05); MB.box(s * 1.2, 0.9, zc, 0.7, 0.4, 1.2); }
      bogie(za + 1.5); bogie(zb - 1.5);
      if (c === NCAR - 1) { MB.em = 0.8; MB.c(1, 0.06, 0.03, 0.3); for (const x of [-1.05, 1.05]) MB.blob(x, 1.6, zb + 0.02, 0.1, 0.1, 0.05, 1, 0, 8, 4); MB.em = 0; }
    }
  });
}

// ── scenery props (instanced) ──
function buildProps() {
  MB.lod = 0.66;
  mesh('rail', r => { MB.c(0.86, 0.86, 0.84, 0.35); MB.cyl([0, 0, 0], [0, 1.12, 0], 0.045, 0.04, 6); MB.box(0, 1.1, -2, 0.07, 0.09, 4.0); });
  mesh('drock', r => { MB.cfn = (X, Y, Z, c) => { const k = (0.55 + 0.45 * smooth(Y / 0.7)) * (0.86 + 0.14 * Math.sin(Y * 13 + Math.sin(X * 2.1 + Z * 1.3) * 1.5)); return [c[0] * k, c[1] * k, c[2] * k]; }; MB.c(1, 1, 1, 0.05); MB.blob(0, 0.3, 0, 1, 0.8, 0.9, 3, 0.34, 10, 6, true); MB.blob(0.7, 0.2, 0.4, 0.55, 0.45, 0.5, 7, 0.3, 8, 5, true); });
  mesh('spire', r => { MB.c(1, 1, 1, 0.05); MB.cfn = (X, Y, Z, c) => { const b = 0.75 + 0.25 * Math.sin(Y * 1.9 + Math.sin(X * 0.7) * 0.8); return [c[0] * b, c[1] * b * b, c[2] * b * b]; };
    MB.tube([[0, -1, 0, 3.4, 3.0], [0, 2, 0, 2.6, 2.3], [0.2, 6, 0.1, 2.2, 1.9], [0.1, 10, -0.1, 2.0, 1.8], [0, 12.5, 0, 1.7, 1.5], [0, 13, 0, 0.2, 0.2]], 12, 4, [0, 0, 1], null, (u, v) => 1 + 0.10 * Math.sin(u * 31 + v * 9) + 0.07 * Math.sin(v * 53 + u * 12)); });
  mesh('saguaro', r => { MB.cfn = aoFn; MB.c(0.12, 0.26, 0.09, 0.2); MB.tube([[0, 0, 0, 0.24, 0.24], [0, 2.2, 0, 0.24, 0.24], [0, 4.2, 0, 0.22, 0.22], [0, 4.4, 0, 0.03, 0.03]], 9, 2, [0, 0, -1], null, u => 1 + 0.08 * Math.sin(u * 56.5));
    MB.tube([[0, 1.6, 0, 0.13, 0.13], [0.6, 1.65, 0, 0.14, 0.14], [0.68, 2.1, 0, 0.13, 0.13], [0.68, 3.0, 0, 0.12, 0.12], [0.68, 3.1, 0, 0.02, 0.02]], 7, 2, [0, 0, -1]);
    MB.tube([[0, 2.2, 0, 0.13, 0.13], [-0.55, 2.25, 0, 0.13, 0.13], [-0.62, 2.6, 0, 0.12, 0.12], [-0.62, 3.5, 0, 0.11, 0.11], [-0.62, 3.6, 0, 0.02, 0.02]], 7, 2, [0, 0, -1]); });
  // ── vegetation: trunks are solid, everything leafy is alpha cards from the foliage atlas ──
  // tiles: 0 conifer bough · 1 broadleaf cluster · 2 palm frond · 3 grass / twig tuft
  const card = (o, U, V, tile, ao0, ao1, sw0, sw1, swV) => { const f = (a, b) => { MB.gl = lerp(ao0, ao1, a); MB.fl = lerp(sw0 || 0, sw1 || 0, swV ? b : a); MB.uvv(o[0] + U[0] * a + V[0] * b, o[1] + U[1] * a + V[1] * b, o[2] + U[2] * a + V[2] * b, a, b, tile); }; f(0, 0); f(1, 0); f(1, 1); f(0, 0); f(1, 1); f(0, 1); };
  const tuftCards = (r, n, w, h, tile, x0, z0, spread) => { for (let k = 0; k < n; k++) { const a = k * Math.PI / n + r() * 0.5, ca = Math.cos(a), sa = Math.sin(a), ww = w * (0.8 + r() * 0.4), hh = h * (0.75 + r() * 0.5), x = x0 + (r() - 0.5) * spread, z = z0 + (r() - 0.5) * spread, g = 0.75 + r() * 0.4;
    MB.col = [g, g, g]; card([x - ca * ww / 2, hh, z - sa * ww / 2], [ca * ww, 0, sa * ww], [0, -hh, 0], tile, 1, 1, 1, 0, true); } };
  mesh('tuft', r => { MB.em = -0.5; tuftCards(r, 3, 0.75, 0.55, 3, 0, 0, 0.1); });
  mesh('sageF', r => { MB.em = 0.1; tuftCards(r, 4, 1.25, 0.8, 3, 0, 0, 0.25); tuftCards(r, 3, 0.8, 0.55, 3, 0.5, 0.3, 0.2);
    for (let k = 0; k < 5; k++) { const a = r() * 6.3, s = 0.7 + r() * 0.3, g = 0.8 + r() * 0.3; MB.col = [g, g, g]; card([Math.cos(a) * 0.3 - s / 2, 0.35 + r() * 0.3 + s / 2, Math.sin(a) * 0.3], [s * Math.cos(a), 0, s * Math.sin(a)], [0, -s, 0], 1, 0.7, 1, 0.6, 0.6); } });
  mesh('bushF', r => { MB.em = 0.3; for (let k = 0; k < 13; k++) { const a = r() * 6.3, e = r() * 1.1, rr = 0.25 + r() * 0.6, s = 1.0 + r() * 0.5, cx = Math.cos(a) * rr * Math.cos(e), cz = Math.sin(a) * rr * Math.cos(e), cy = 0.45 + Math.sin(e) * 0.55, b = a + 1.57 + (r() - 0.5), g = 0.7 + r() * 0.45, tl = (r() - 0.5) * 0.9;
      MB.col = [g, g, g]; card([cx - Math.cos(b) * s / 2, cy + s / 2, cz - Math.sin(b) * s / 2 - tl * s / 2], [Math.cos(b) * s, 0, Math.sin(b) * s], [0, -s * 0.9, tl * s], 1, 0.75, 1, 0.5, 0.5); } });
  mesh('pineT', r => { MB.c(0.15, 0.10, 0.07, 0.04); MB.cyl([0, 0, 0], [0, 9.3, 0], 0.24, 0.03, 6); for (let k = 0; k < 4; k++) { const a = k * 1.9, y = 0.7 + k * 0.35; MB.cyl([0, y, 0], [Math.cos(a) * 0.7, y + 0.1, Math.sin(a) * 0.7], 0.035, 0.015, 4); } });
  mesh('pineF', r => { MB.em = 0;
    for (let t = 0; t < 10; t++) { const y = 1.5 + t * 0.78, q = t / 9, rad = 2.5 * Math.pow(1 - q, 0.8) + 0.45, n = t < 7 ? 6 : 5, g0 = 0.55 + 0.45 * q;
      for (let k = 0; k < n; k++) { const a = k * 6.2832 / n + t * 0.9 + (r() - 0.5) * 0.4, ca = Math.cos(a), sa = Math.sin(a), len = rad * (0.85 + r() * 0.3), g = g0 * (0.8 + r() * 0.35); MB.col = [0.036 * g, 0.088 * g, 0.045 * g];
        if (k & 1) { const w = len * 0.85; card([sa * w / 2 * 0.2, y + 0.2, -ca * w / 2 * 0.2], [ca * len, -len * 0.42, sa * len], [-sa * w * 0.4, -w * 0.35, ca * w * 0.4], 0, 0.5, 1, 0.1, 0.9); } // sweeping, drooping bough
        else { const hgt = len * 0.75; card([0, y + hgt * 0.42, 0], [ca * len, -len * 0.38, sa * len], [0, -hgt, 0], 0, 0.5, 1, 0.1, 0.8); } } }      // hanging bough, seen side-on
    for (let k = 0; k < 3; k++) { const a = k * 1.05, ca = Math.cos(a), sa = Math.sin(a); MB.col = [0.04, 0.095, 0.05]; card([-ca * 0.5, 8.3, -sa * 0.5], [0, 1.5, 0], [ca * 1.0, 0, sa * 1.0], 0, 0.9, 1, 0.5, 1); } });
  mesh('tree', r => { MB.cfn = (X, Y, Z, c) => { const k = 0.7 + 0.3 * smooth(Y / 2.5); return [c[0] * k, c[1] * k, c[2] * k]; }; MB.c(0.17, 0.125, 0.09, 0.05); MB.tube([[0, 0, 0, 0.36, 0.36], [0.05, 1.3, 0, 0.23, 0.23], [-0.05, 3.0, 0, 0.18, 0.18], [0, 4.6, 0, 0.06, 0.06]], 7, 2, [0, 0, 1]);
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.4, y = 2.2 + k * 0.5; MB.cyl([0, y, 0], [Math.cos(a) * 1.5, y + 1.3, Math.sin(a) * 1.5], 0.09, 0.03, 5); } MB.cfn = null; });
  mesh('treeF', r => { MB.em = 3.6; const B = [[0, 4.7, 0, 2.3, 1.6], [1.4, 3.9, 0.5, 1.5, 1.1], [-1.3, 4.0, -0.4, 1.6, 1.1], [0.2, 5.7, -0.2, 1.5, 1.0], [-0.3, 3.7, 1.1, 1.3, 0.9]];
    for (let k = 0; k < 40; k++) { const b = B[k % 5], a = r() * 6.3, e = (r() - 0.25) * 1.5, q = 0.55 + r() * 0.5, s = 1.7 + r() * 0.9, cx = b[0] + Math.cos(a) * Math.cos(e) * b[3] * q, cy = b[1] + Math.sin(e) * b[4] * q, cz = b[2] + Math.sin(a) * Math.cos(e) * b[3] * q, bb = a + 1.57 + (r() - 0.5) * 1.2, tl = (r() - 0.5) * 1.0;
      const g = (0.55 + 0.5 * smooth((cy - 2.8) / 3)) * (0.8 + r() * 0.35); MB.col = [g, g, g]; card([cx - Math.cos(bb) * s / 2, cy + s * 0.45, cz - Math.sin(bb) * s / 2 - tl * s / 2], [Math.cos(bb) * s, 0, Math.sin(bb) * s], [0, -s * 0.9, tl * s], 1, 0.8, 1, 0.5, 0.5); } });
  mesh('palm', r => {
    MB.c(0.30, 0.24, 0.17, 0.08); const tr = [[0, 0, 0, 0.26, 0.26], [0.25, 2, 0, 0.19, 0.19], [0.7, 4.2, 0, 0.16, 0.16], [1.35, 6.3, 0, 0.14, 0.14], [1.9, 7.6, 0, 0.13, 0.13]];
    MB.tube(tr, 8, 4, [0, 0, 1], (u, v) => v * 0.35, (u, v) => 1 + 0.08 * Math.sin(v * 110));
    MB.fl = 0.35; MB.c(0.2, 0.13, 0.07, 0.3); for (let k = 0; k < 4; k++) MB.blob(1.9 + Math.cos(k * 1.6) * 0.18, 7.45, Math.sin(k * 1.6) * 0.18, 0.13, 0.15, 0.13, k, 0, 6, 4); MB.fl = 0; });
  mesh('palmF', r => { MB.em = 6.2; const cx = 1.9, cy = 7.6;
    for (let k = 0; k < 15; k++) { const a = k * 2.399 + r() * 0.3, inner = k >= 11, len = (inner ? 2.2 : 3.4) + r() * 0.9, droop = inner ? 0.25 + r() * 0.3 : 0.8 + r() * 0.9, ca = Math.cos(a), sa = Math.sin(a), g = 0.75 + r() * 0.4, up = inner ? 1.3 : 0.45 + r() * 0.6, wd = 1.5;
      MB.col = [0.085 * g, 0.21 * g, 0.045 * g]; const NSG = 6, P = [];
      for (let j = 0; j <= NSG; j++) { const v = j / NSG, d = v * len, y = cy + v * up * 1.6 - v * v * droop * 2.2; P.push([cx + ca * d, y, sa * d]); }
      for (let j = 0; j < NSG; j++) { const A = P[j], Bq = P[j + 1], u0 = j / NSG, u1 = (j + 1) / NSG, w = wd / 2; MB.gl = 0.7 + 0.3 * u0;
        const vv = (p, u, s) => { MB.fl = 0.35 + u * 0.65; MB.uvv(p[0] - sa * w * s, p[1] - 0.12 * (0.3 + u), p[2] + ca * w * s, u, s * 0.5 + 0.5, 2); }, mid = (p, u) => { MB.fl = 0.35 + u * 0.65; MB.uvv(p[0], p[1], p[2], u, 0.5, 2); };
        for (const s of [-1, 1]) { vv(A, u0, s); mid(A, u0); mid(Bq, u1); vv(A, u0, s); mid(Bq, u1); vv(Bq, u1, s); } } } });
  const HV = [[9, 8, 5.6, [0.30, 0.15, 0.11], [0.085, 0.08, 0.085], 2.6], [8, 9, 5.2, [0.36, 0.33, 0.28], [0.13, 0.07, 0.055], 3.1], [10.5, 8, 6.4, [0.24, 0.24, 0.25], [0.07, 0.075, 0.085], 2.2]];
  HV.forEach((hv, hi) => mesh('house' + hi, r => {
    const w = hv[0], d = hv[1], h = hv[2], wc = hv[3], rc = hv[4], rh = hv[5], trim = [0.42, 0.40, 0.36];
    MB.cfn = (X, Y, Z, c) => { const k = 0.72 + 0.28 * smooth(Y / 3); return [c[0] * k, c[1] * k, c[2] * k]; };
    MB.c(wc[0], wc[1], wc[2], 0.05); MB.box(0, h / 2, 0, w, h, d); MB.c(wc[0] * 0.55, wc[1] * 0.55, wc[2] * 0.55, 0.05); MB.box(0, 0.3, 0, w + 0.16, 0.6, d + 0.16); MB.cfn = null;
    MB.c(trim[0] * 0.8, trim[1] * 0.8, trim[2] * 0.8, 0.1); MB.box(0, h * 0.5 + 0.2, 0, w + 0.06, 0.12, d + 0.06);                                   // string course
    // slate roof with eaves, fascia, ridge and courses
    MB.cfn = (X, Y, Z, c) => { const k = 0.8 + 0.2 * Math.sin(Y * 14) + 0.12 * Math.sin(Z * 3.1 + Y * 5); return [c[0] * k, c[1] * k, c[2] * k]; }; MB.c(rc[0], rc[1], rc[2], 0.3);
    const ov = 0.55, e = 0.14;
    for (const s of [-1, 1]) { const A = [s * (w / 2 + ov), h - ov * rh / (w / 2), d / 2 + ov * 0.7], Bq = [0, h + rh, d / 2 + ov * 0.7], C = [0, h + rh, -d / 2 - ov * 0.7], D = [s * (w / 2 + ov), h - ov * rh / (w / 2), -d / 2 - ov * 0.7];
      if (s < 0) MB.quad(A, Bq, C, D); else MB.quad(Bq, A, D, C); MB.quad([A[0], A[1] - e, A[2]], [A[0], A[1], A[2]], [D[0], D[1], D[2]], [D[0], D[1] - e, D[2]]); }
    MB.cfn = null; MB.c(rc[0] * 0.7, rc[1] * 0.7, rc[2] * 0.7, 0.3); MB.box(0, h + rh + 0.04, 0, 0.3, 0.14, d + ov * 1.4 + 0.1);
    MB.c(trim[0], trim[1], trim[2], 0.1); for (const sz of [-1, 1]) for (const s of [-1, 1]) { const z = sz * (d / 2 + ov * 0.7); MB.quad([s * (w / 2 + ov), h - ov * rh / (w / 2) - 0.02, z], [0, h + rh - 0.02, z], [0, h + rh - 0.24, z], [s * (w / 2 + ov), h - ov * rh / (w / 2) - 0.24, z]); } // bargeboards
    MB.cfn = (X, Y, Z, c) => { const k = 0.8 + 0.2 * smooth((Y - h) / rh); return [c[0] * k, c[1] * k, c[2] * k]; }; MB.c(wc[0], wc[1], wc[2], 0.05);
    MB.quad([-w / 2, h, d / 2], [w / 2, h, d / 2], [0, h + rh - 0.1, d / 2], [0, h + rh - 0.1, d / 2]); MB.quad([w / 2, h, -d / 2], [-w / 2, h, -d / 2], [0, h + rh - 0.1, -d / 2], [0, h + rh - 0.1, -d / 2]); MB.cfn = null;
    MB.c(wc[0] * 0.8, wc[1] * 0.75, wc[2] * 0.75, 0.1); MB.box(w * 0.24, h + rh * 0.9, 1, 0.8, rh * 0.9, 0.8); MB.c(0.25, 0.12, 0.08, 0.2); for (const dx of [-0.18, 0.18]) MB.cyl([w * 0.24 + dx, h + rh * 1.35, 1], [w * 0.24 + dx, h + rh * 1.35 + 0.4, 1], 0.12, 0.1, 6);
    // windows: frame, sill, lit or dark pane, glazing bars
    const win = (x, y, z, ax, on) => { const e2 = 0.09 + r() * 0.13, pw = 1.0, ph = 1.45, B2 = (dx, dy, dz, sx, sy, sz) => ax ? MB.box(x + dz, y + dy, z + dx, sz, sy, sx) : MB.box(x + dx, y + dy, z + dz, sx, sy, sz), o = ax ? Math.sign(x) : Math.sign(z);
      MB.c(trim[0], trim[1], trim[2], 0.2); B2(0, 0, 0.02 * o, pw + 0.24, ph + 0.24, 0.06); B2(0, -ph / 2 - 0.16, 0.08 * o, pw + 0.4, 0.09, 0.2); B2(0, ph / 2 + 0.2, 0.05 * o, pw + 0.36, 0.14, 0.1);
      MB.em = on ? e2 : 0.003; if (on) MB.c(1, 0.66 + r() * 0.14, 0.30 + r() * 0.2, 0.5); else MB.c(0.035, 0.045, 0.07, 0.95); B2(0, 0, 0.055 * o, pw, ph, 0.02); MB.em = 0;
      MB.c(trim[0] * 0.9, trim[1] * 0.9, trim[2] * 0.9, 0.2); B2(0, 0, 0.07 * o, 0.045, ph, 0.02); B2(0, 0.1, 0.07 * o, pw, 0.045, 0.02);
      if (on && r() < 0.6) { MB.em = e2 * 0.3; MB.c(0.55, 0.2, 0.12, 0.2); B2(-pw * 0.36, 0, 0.062 * o, pw * 0.26, ph, 0.02); B2(pw * 0.36, 0, 0.062 * o, pw * 0.26, ph, 0.02); MB.em = 0; } };
    const nz = Math.round(d / 2.7), nx = Math.round(w / 2.9), fl = h > 6 ? 3 : 2, fh = (h - 0.9) / fl;
    for (let j = 0; j < fl; j++) { const y = 0.9 + fh * (j + 0.55);
      for (let k = 0; k < nz; k++) { const z = (k - (nz - 1) / 2) * 2.6; if (j === 0 && k === (nz >> 1)) { // front door with a porch light
          for (const sx of [1]) { MB.c(0.07, 0.09, 0.08, 0.4); MB.box(sx * (w / 2 + 0.03), 1.25, z, 0.06, 2.1, 1.05); MB.c(trim[0], trim[1], trim[2], 0.2); MB.box(sx * (w / 2 + 0.02), 2.4, z, 0.08, 0.16, 1.3); MB.box(sx * (w / 2 + 0.3), 0.1, z, 0.7, 0.2, 1.5); MB.em = 0.6; MB.c(1, 0.7, 0.35, 0.2); MB.box(sx * (w / 2 + 0.1), 2.75, z, 0.12, 0.16, 0.12); MB.em = 0; } win(-w / 2 - 0.01, y, z, 1, r() < 0.5); continue; }
        win(w / 2 + 0.01, y, z, 1, r() < 0.55); win(-w / 2 - 0.01, y, z, 1, r() < 0.5); }
      for (let k = 0; k < nx; k++) { const x = (k - (nx - 1) / 2) * 2.8; win(x, y, d / 2 + 0.01, 0, r() < 0.5); win(x, y, -d / 2 - 0.01, 0, r() < 0.5); } }
  }));
  mesh('lamp', r => { MB.c(0.07, 0.08, 0.09, 0.6); MB.cyl([0, 0, 0], [0, 6.0, 0], 0.09, 0.06, 7); MB.cyl([0, 6.0, 0], [1.1, 6.35, 0], 0.05, 0.04, 6); MB.box(1.25, 6.33, 0, 0.6, 0.12, 0.26);
    MB.em = 1; MB.c(1, 0.72, 0.36, 0.2); MB.box(1.25, 6.25, 0, 0.44, 0.05, 0.18); MB.em = 0; });
  mesh('pole', r => { MB.c(0.13, 0.09, 0.06, 0.1); MB.cyl([0, 0, 0], [0, 8.5, 0], 0.13, 0.09, 7); MB.box(0, 7.8, 0, 2.2, 0.12, 0.12); MB.box(0, 7.1, 0, 1.6, 0.1, 0.1);
    MB.c(0.02, 0.02, 0.02, 0.3); for (const x of [-1, -0.4, 0.4, 1]) for (let k = 0; k < 6; k++) { const z0 = -k * 6, z1 = -(k + 1) * 6, s = (q) => 7.9 - 0.9 * (1 - Math.pow((q + 18) / 18, 2)); MB.cyl([x, s(z0), z0], [x, s(z1), z1], 0.012, 0.012, 3); } });
  mesh('railseg', r => { for (const s of [-1, 1]) { MB.c(0.42, 0.43, 0.47, 0.95); MB.box(s * 0.75, 0.33, -6, 0.075, 0.05, 12); MB.c(0.16, 0.12, 0.10, 0.4); MB.box(s * 0.75, 0.24, -6, 0.05, 0.14, 12); MB.box(s * 0.75, 0.17, -6, 0.15, 0.03, 12); }
    for (let k = 0; k < 18; k++) { MB.col = jit([0.11, 0.085, 0.07], r, 0.4); MB.gl = 0.1; MB.box(0, 0.11, -0.33 - k * 0.6667, 2.6, 0.13, 0.26); } });
  MB.lod = 1;
}


let texFol = null;
function makeFolTex() {
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N * 2; const g = c.getContext('2d'), r = mulberry(77);
  const col = (v, w) => 'rgb(' + (v * (215 + 30 * (w || 0)) | 0) + ',' + (v * 255 | 0) + ',' + (v * (185 - 40 * (w || 0)) | 0) + ')';
  g.lineCap = 'round';
  // 0: conifer bough (root left, tip right)
  const needles = (x0, y0, x1, y1, nl) => { const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L; g.strokeStyle = col(0.42); g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    for (let d = 0; d < L; d += 4.5) for (const s of [-1, 1]) { const a = 0.55 + r() * 0.3, l = nl * (0.7 + r() * 0.5) * (1 - 0.4 * d / L), cx = x0 + ux * d, cy = y0 + uy * d, ca = Math.cos(a), sa = Math.sin(a) * s; g.strokeStyle = col(0.5 + r() * 0.5, r() - 0.5); g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + (ux * ca - uy * sa) * l, cy + (uy * ca + ux * sa) * l); g.stroke(); } };
  for (let i = 0; i < 15; i++) { const x = 24 + i * 30, len = 165 * (1 - i / 17) + 26; for (const s of [-1, 1]) { const a = 0.62 + r() * 0.2; needles(x, 256, Math.min(498, x + Math.cos(a) * len), 256 + s * Math.sin(a) * len * 1.05, 17); } }
  needles(10, 256, 496, 256, 20);
  // 1: broadleaf cluster
  { const lv = []; for (let i = 0; i < 210; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * 222; lv.push([768 + Math.cos(a) * q, 256 + Math.sin(a) * q * 0.94, 0.42 + r() * 0.58, r() * 6.3, 20 + r() * 13, r()]); } lv.sort((p, q) => p[2] - q[2]);
    g.strokeStyle = col(0.3); g.lineWidth = 3; for (let i = 0; i < 9; i++) { const a = i * 0.7; g.beginPath(); g.moveTo(768, 256); g.lineTo(768 + Math.cos(a) * 190, 256 + Math.sin(a) * 190); g.stroke(); }
    for (const l of lv) { g.fillStyle = col(l[2], l[5] - 0.5); g.beginPath(); g.ellipse(l[0], l[1], l[4], l[4] * 0.46, l[3], 0, 6.3); g.fill(); g.strokeStyle = col(l[2] * 0.72); g.lineWidth = 1.2; g.beginPath(); g.moveTo(l[0] - Math.cos(l[3]) * l[4], l[1] - Math.sin(l[3]) * l[4]); g.lineTo(l[0] + Math.cos(l[3]) * l[4], l[1] + Math.sin(l[3]) * l[4]); g.stroke(); } }
  // 2: palm frond (rachis left to right, leaflets swept towards the tip)
  for (let i = 0; i < 60; i++) { const t = i / 59, x = 14 + t * 470, len = 232 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.6) * (1 - t * 0.2) + 8; for (const s of [-1, 1]) { g.fillStyle = col(0.55 + r() * 0.45, r() - 0.5); const ex = Math.min(505, x + len * (0.35 + 0.25 * t) + r() * 8), ey = 768 + s * len * (0.92 + r() * 0.1); g.beginPath(); g.moveTo(x - 5, 768); g.lineTo(x + 6, 768); g.lineTo(ex, ey); g.fill(); } }
  g.strokeStyle = col(0.62, 0.6); g.lineWidth = 6; g.beginPath(); g.moveTo(6, 768); g.lineTo(500, 768); g.stroke();
  // 3: grass / twig tuft (base at the bottom)
  for (let i = 0; i < 64; i++) { const bx = 768 + (r() - 0.5) * 170, tx = bx + (r() - 0.5) * 300, h = 230 + r() * 250, ty = 1012 - h, mx = bx + (tx - bx) * 0.18, my = 1012 - h * 0.62, w = 4.5 + r() * 3; g.fillStyle = col(0.5 + r() * 0.5, r() - 0.3);
    g.beginPath(); g.moveTo(bx - w, 1014); g.quadraticCurveTo(mx - w * 0.6, my, tx, ty); g.quadraticCurveTo(mx + w * 0.6, my, bx + w, 1014); g.fill(); }
  texFol = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texFol); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}
