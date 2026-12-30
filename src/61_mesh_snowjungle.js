// ───────────────────────── second race, stages 1-2: SNOW PASS + JUNGLE RIVER (obstacles, scenery, weather) ─────────────────────────
// Uses from 50_gl.js: MB · from 60_mesh.js: MESH, mesh(), row(), jit(), aoFn, PX0, PX1, PXC, DUCKY · from 40_sim.js: part3().
// Everything here is new data; nothing is registered until the integrator calls buildSJ() and wires the tables (see the builder's notes).

// Obstacle types in the shape of OT (10_core.js). Each copies the collision box and behaviour of an existing first-race type ("as"),
// so the simulation needs no new rules. The mesh of each has the same name. "gap" (water crossing) is reused as is.
const SJ_OT = {
  // snow pass
  sdrift: { e: '🪨', size: 72, w: 52, h: 44, kind: 'low', as: 'rock' },                 // snow-capped boulders
  slog: { e: '🪵', size: 92, w: 62, h: 44, kind: 'low', as: 'log' },                     // fallen pine under a snow blanket
  sfence: { e: '🚧', size: 84, w: 34, h: 64, kind: 'low', as: 'cactus' },                // half-buried snow fence
  sball: { e: '', size: 68, w: 44, h: 50, kind: 'low', vx: -210, as: 'tumble' },         // snowballs rolling down the pass (moving hazard)
  sice: { e: '🧊', size: 122, w: 64, h: 108, kind: 'tall', as: 'bear' },                 // wall of ice shards
  sfirs: { e: '🌲', size: 126, w: 54, h: 106, kind: 'tall', as: 'deer' },                // hedge of young snow-laden firs
  sbough: { e: '🌲', size: 76, w: 50, h: 70, y0: 64, kind: 'high', as: 'owl' },          // leaning pine, snow-heavy bough across the trail
  // jungle river
  jlog: { e: '🪵', size: 92, w: 62, h: 44, kind: 'low', as: 'log' },                     // mossy fallen trunk
  jroots: { e: '🌿', size: 72, w: 52, h: 44, kind: 'low', as: 'rock' },                  // tangle of roots over mossy stones
  jbrom: { e: '🌿', size: 70, w: 42, h: 52, kind: 'low', as: 'shroom' },                 // thicket of spiky bromeliads
  jboulder: { e: '', size: 68, w: 44, h: 50, kind: 'low', vx: -210, as: 'tumble' },      // mossy boulders rolling down the trail (moving hazard)
  jtrunk: { e: '🪵', size: 122, w: 64, h: 108, kind: 'tall', as: 'bear' },               // giant fallen trunk
  jbamboo: { e: '🎋', size: 132, w: 40, h: 112, kind: 'tall', as: 'flamingo' },          // bamboo palisade
  jliana: { e: '🌿', size: 76, w: 50, h: 70, y0: 64, kind: 'high', as: 'owl' }           // low mossy branch hung with lianas
};
// Spawn tables in the shape of STAGE_OBS rows.
const SJ_STAGE_OBS = [
  [['sdrift', 3], ['slog', 2.4], ['sfence', 1.6], ['sball', 2.0], ['sice', 1.6], ['sfirs', 1.4], ['sbough', 2.2], ['gap', 2.0]],
  [['jlog', 3], ['jroots', 2], ['jbrom', 1.6], ['jboulder', 1.8], ['jtrunk', 1.8], ['jbamboo', 1.3], ['jliana', 2.6], ['gap', 2.6]]
];
// Per-prop draw settings in the shape of the PROPI entries built at the end of initProps (far: draw distance in m, shadow: planar shadow distance, 0 = none).
const SJ_PROP_CFG = {
  spine: { far: 330, shadow: 60 }, sfir: { far: 150, shadow: 40 }, srock: { far: 300, shadow: 40 }, smound: { far: 170, shadow: 0 }, scabin: { far: 400, shadow: 80 }, ssnag: { far: 260, shadow: 60 },
  jtree: { far: 210, shadow: 26 }, jmid: { far: 190, shadow: 55 }, jarch: { far: 230, shadow: 0 }, jfern: { far: 110, shadow: 34 }, jleaf: { far: 120, shadow: 40 }, jbush: { far: 150, shadow: 30 }, jrock: { far: 190, shadow: 30 }
};

// ── shared shapes ──
const SJ_SNOW = [0.80, 0.85, 0.95], SJ_SNOWSH = [0.56, 0.65, 0.86];
// snow colour with soft blue occlusion towards the ground
const sjSnowAO = (X, Y, Z, c) => { const k = smooth(Y / 0.55); return [lerp(SJ_SNOWSH[0], c[0], k), lerp(SJ_SNOWSH[1], c[1], k), lerp(SJ_SNOWSH[2], c[2], k)]; };
// rock that carries snow above a wobbly line
const sjCapFn = (yLine, rock) => (X, Y, Z, c) => {
  const t = smooth((Y - yLine - 0.07 * Math.sin(X * 5.1 + Z * 3.3)) / 0.10), a = 0.55 + 0.45 * smooth(Y / 0.7);
  return [lerp(rock[0] * a, SJ_SNOW[0], t), lerp(rock[1] * a, SJ_SNOW[1], t), lerp(rock[2] * a, SJ_SNOW[2], t)];
};
// stone that carries moss on top
const sjMossFn = (yLine, moss) => (X, Y, Z, c) => {
  const t = smooth((Y - yLine - 0.08 * Math.sin(X * 4.3 + Z * 2.9)) / 0.16), a = 0.5 + 0.5 * smooth(Y / 0.7);
  return [lerp(c[0] * a, moss[0], t), lerp(c[1] * a, moss[1], t), lerp(c[2] * a, moss[2], t)];
};
// a fir: stacked drooping skirts, green at the needle tips, snow on everything else (snow = 0 gives a plain green fir)
function sjFir(x0, z0, h, rad, tiers, nu, snow, sway, yb, nv) {
  for (let k = 0; k < tiers; k++) {
    const f = k / tiers, y = (yb || 0) + h * (0.10 + 0.80 * f), rr = rad * (1 - f * 0.84), th = h * (0.10 + 0.80 / tiers), sh = 0.70 + 0.30 * f, ph = k * 1.7 + x0 * 3.1;
    MB.gl = 0.04; MB.fl = sway ? (k + 1) / tiers : 0;
    MB.cfn = (X, Y, Z, c) => {
      const q = Math.hypot(X - x0, Z - z0) / rr, a = Math.atan2(Z - z0, X - x0), patch = 0.5 + 0.5 * Math.sin(a * 3 + ph * 2.3);
      const t = snow * smooth((0.95 - 0.34 * patch - q) / 0.24), g = 0.65 + 0.7 * f;
      return [lerp(0.020 * g, SJ_SNOW[0] * sh, t), lerp(0.058 * g, SJ_SNOW[1] * sh, t), lerp(0.030 * g, SJ_SNOW[2] * (0.45 + 0.55 * sh), t)];
    };
    MB.surf(nu, nv || 2, (u, v) => {
      const a = u * 6.2832, lobe = 1 + 0.26 * Math.sin(a * 5.5 + ph) + 0.10 * Math.sin(a * 11 + ph * 2), q = (1 - v) * rr * lobe;
      const yy = y + v * th - (1 - v) * (1 - v) * rr * (0.44 + 0.16 * Math.cos(a * 5.5 + ph));
      return [x0 + Math.cos(a) * q, yy, z0 + Math.sin(a) * q, x0, yy - 2.2, z0];
    }, true);
  }
  MB.cfn = null; MB.fl = 0;
}
// a long lump of snow lying on something (blanket along x at height y, half-width wz)
function sjBlanket(x0, x1, y, zc, wz, thick, seed, nu) {
  MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.05);
  MB.surf(nu || 14, 4, (u, v) => {
    const x = lerp(x0, x1, u), a = (v - 0.5) * 2.5, lump = 1 + 0.22 * Math.sin(u * 19 + seed) + 0.12 * Math.sin(u * 47 + seed * 2), end = Math.sin(Math.min(1, u * 8) * 1.5708) * Math.sin(Math.min(1, (1 - u) * 8) * 1.5708);
    return [x, y + Math.cos(a) * thick * lump * end, zc + Math.sin(a) * wz * (0.9 + 0.1 * lump), x, y - 0.5, zc];
  });
}
// trunk lying across the track with a few broken branch stubs
function sjLogAcross(y, rad, col, endc, x0, x1, zz, seg) {
  zz = zz || 0; MB.c(col[0], col[1], col[2], 0.1); MB.cyl([x0, y, zz], [x1, y, zz], rad, rad * 0.9, seg || 12, true);
  MB.c(endc[0], endc[1], endc[2], 0.1); for (let k = 0; k < 5; k++) { const xx = lerp(x0, x1, 0.12 + k * 0.19), a = k * 2.1 + 0.6; MB.cyl([xx, y, zz], [xx + 0.1, y + Math.cos(a) * rad * 1.8, zz + Math.sin(a) * rad * 1.8], rad * 0.2, rad * 0.1, 5, true); }
}
// arching leaf / frond (up-facing normal); w = full width, fold > 0 makes a V section
function sjFrond(x, y, z, a, len, w, up, droop, nu, nv, fold, tipw) {
  const ca = Math.cos(a), sa = Math.sin(a);
  MB.surf(nu, nv, (u, v) => {
    const ww = (u - 0.5) * w * (Math.sin(Math.min(1, v * 1.08 + 0.10) * 3.1416) * (1 - (tipw || 0)) + (tipw || 0) * (1 - v)), d = v * len;
    return [x + ca * d - sa * ww, y + v * up - v * v * droop + Math.abs(u - 0.5) * (fold || 0) * w, z + sa * d + ca * ww];
  }, false, false, (u, v) => 0.25 + v * 0.75);
}
// hanging vine through points (cheap straight pieces)
function sjVine(P, rad, seg) { for (let i = 0; i + 1 < P.length; i++) MB.cyl(P[i], P[i + 1], rad, rad, seg || 4); }
// catenary between two points with n pieces
function sjSwag(a, b, sag, n, rad, seg) { const P = []; for (let i = 0; i <= n; i++) { const t = i / n; P.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]); } sjVine(P, rad, seg); }

// ── obstacles (model space as in buildObstacles: the track runs along z, the obstacle spans x from PX0 to PX1 at z = 0) ──
function buildObstaclesSJ() {
  const W_ = PX1 - PX0;
  // ═══ snow pass ═══
  mesh('sdrift', r => { row(7, (x) => {
      const s = 0.8 + r() * 0.4, h = 1.1, cy = h * 0.36 * s, ry = h * 0.66 * s; MB.gl = 0.08; MB.col = jit([0.20, 0.20, 0.23], r, 0.35); MB.cfn = sjCapFn(cy + ry * (0.05 + r() * 0.25), MB.col);
      MB.blob(x + (r() - 0.5) * 0.5, cy, (r() - 0.5) * 0.5, W_ / 7 * 0.62, ry, 0.85 * (0.8 + r() * 0.4), r() * 99, 0.3, 10, 7, true); });
    MB.cfn = sjSnowAO; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.05); row(5, x => MB.blob(x + (r() - 0.5), 0.05, 0.75 + (r() - 0.5) * 0.3, 1.5, 0.34, 0.55, r() * 9, 0.3, 8, 4, true)); });
  mesh('slog', r => { MB.cfn = aoFn; sjLogAcross(0.55, 0.50, [0.11, 0.075, 0.055], [0.40, 0.29, 0.18], PX0 - 1.2, PX1 + 1.0);
    MB.c(0.46, 0.34, 0.21, 0.1); MB.cyl([PX1 + 1.0, 0.55, 0], [PX1 + 1.02, 0.55, 0], 0.44, 0.44, 12, true); MB.cfn = null;
    sjBlanket(PX0 - 1.0, PX1 + 0.8, 0.86, 0, 0.42, 0.22, 3, 18);
    MB.cfn = sjSnowAO; row(4, x => MB.blob(x + (r() - 0.5), 0.05, 0.62, 1.4, 0.3, 0.45, r() * 9, 0.3, 8, 4, true));
    MB.cfn = null; MB.c(0.03, 0.08, 0.04, 0.05); for (let k = 0; k < 4; k++) { const x = PX0 + 1 + k * 3.2 + r(); sjFrond(x, 0.9, 0, 1.2 + r() * 0.8, 0.9, 0.5, 0.5, 0.25, 2, 2, 0, 0.3); } });
  mesh('sfence', r => { MB.cfn = aoFn;
    for (let k = 0; k < 7; k++) { const x = PX0 - 0.3 + k * (W_ + 0.6) / 6, ln = (r() - 0.5) * 0.12; MB.c(0.17, 0.12, 0.09, 0.08); MB.cyl([x, 0, 0], [x + ln, 1.72, 0], 0.085, 0.07, 6, true); MB.cfn = null; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.05); MB.blob(x + ln, 1.76, 0, 0.13, 0.08, 0.13, k, 0.2, 6, 3); MB.cfn = aoFn; }
    for (let j = 0; j < 4; j++) for (let k = 0; k < 6; k++) { const xa = PX0 - 0.3 + k * (W_ + 0.6) / 6, xb = xa + (W_ + 0.6) / 6; MB.col = jit([0.30, 0.19, 0.12], r, 0.45); MB.gl = 0.06; const y = 0.42 + j * 0.37 + (r() - 0.5) * 0.03; MB.box((xa + xb) / 2, y, 0.09, xb - xa + 0.1, 0.2, 0.035); }
    MB.cfn = null; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.05); MB.box(PXC, 1.645, 0.09, W_ + 0.5, 0.05, 0.06);
    MB.cfn = sjSnowAO; row(6, x => MB.blob(x + (r() - 0.5) * 0.6, 0.02, -0.25 + (r() - 0.5) * 0.2, 1.35, 0.42 + r() * 0.3, 0.6, r() * 9, 0.3, 8, 4, true)); });
  mesh('sball', r => { row(5, (x) => { const cx = x + (r() - 0.5) * 0.8, k = r() * 9;
      MB.gl = 0.04; MB.cfn = (X, Y, Z, c) => { const s = 0.80 + 0.20 * Math.sin((X - cx) * 7 + k) * Math.sin(Y * 6 + Z * 5 + k), b = s < 0.74 ? 0.80 : 1; return [SJ_SNOW[0] * s * b, SJ_SNOW[1] * s * b, SJ_SNOW[2] * (0.6 + 0.4 * s)]; };
      MB.blob(cx, 0.62, 0, 0.62, 0.62, 0.62, k, 0.22, 12, 8); }); MB.cfn = null; });
  mesh('sice', r => {
    row(9, (x) => { const n = 2 + (r() * 2 | 0); for (let k = 0; k < n; k++) {
        const h = k === 0 ? 2.45 + r() * 0.3 : 1.2 + r() * 1.0, xx = x + (r() - 0.5) * 0.9, zz = (r() - 0.5) * 1.1, ln = (r() - 0.5) * 0.7, rad = k === 0 ? 0.5 + r() * 0.16 : 0.3 + r() * 0.15, t = r();
        MB.gl = 0.92; MB.em = 0.035; MB.cfn = (X, Y, Z, c) => { const q = smooth(Y / 2.6); return [lerp(0.16, 0.62, q) * (0.8 + 0.4 * t), lerp(0.36, 0.84, q), lerp(0.56, 0.98, q)]; };
        MB.cyl([xx, -0.1, zz], [xx + ln * 0.5, h * 0.62, zz + ln * 0.2], rad, rad * 0.72, 5); MB.cyl([xx + ln * 0.5, h * 0.62, zz + ln * 0.2], [xx + ln, h, zz + ln * 0.3], rad * 0.72, 0.03, 5); } });
    MB.em = 0; MB.cfn = sjSnowAO; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.05); row(7, x => MB.blob(x + (r() - 0.5), 0.05, (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.3), 1.2, 0.4 + r() * 0.25, 0.55, r() * 9, 0.3, 8, 4, true)); MB.cfn = null; });
  mesh('sfirs', r => { MB.c(0.11, 0.075, 0.055, 0.05); row(9, (x) => { const xx = x + (r() - 0.5) * 0.5, zz = (r() - 0.5) * 0.5, h = 2.45 + r() * 0.35; MB.cfn = null; MB.c(0.11, 0.075, 0.055, 0.05); MB.cyl([xx, 0, zz], [xx, 0.7, zz], 0.09, 0.07, 5); sjFir(xx, zz, h, 0.86 + r() * 0.2, 5, 10, 1, 0, 0, 3); });
    MB.cfn = sjSnowAO; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.05); row(5, x => MB.blob(x + (r() - 0.5), 0.03, 0.5, 1.5, 0.3, 0.6, r() * 9, 0.3, 8, 4, true)); MB.cfn = null; });
  mesh('sbough', r => { // leaning pine: its snow-heavy bough crosses the trail with the underside at DUCKY
    MB.c(0.12, 0.08, 0.06, 0.05); MB.tube([[PX0 - 1.9, 0, 0.2, 0.52, 0.52], [PX0 - 1.6, 1.6, 0.1, 0.44, 0.44], [PX0 - 0.9, 2.74, 0, 0.40, 0.40], [PXC, DUCKY + 0.44, 0, 0.34, 0.44], [PX1 + 0.5, 2.95, 0, 0.26, 0.3], [PX1 + 2.6, 3.7, 0, 0.1, 0.1]], 10, 4, [0, 0, 1], null, (u, v) => 1 + 0.06 * Math.sin(u * 44 + v * 9));
    sjBlanket(PX0 - 0.9, PX1 + 1.4, DUCKY + 0.80, 0, 0.36, 0.20, 5, 20);
    for (let k = 0; k < 9; k++) { const x = PX0 - 0.6 + k * (W_ + 2.2) / 8 + (r() - 0.5) * 0.5, zz = (r() - 0.5) * 1.0, yb = DUCKY + 0.72 + r() * 0.25; MB.cfn = null; MB.c(0.11, 0.075, 0.055, 0.05); MB.cyl([x, DUCKY + 0.6, 0], [x, yb + 0.9, zz], 0.07, 0.04, 5); sjFir(x, zz, 0.95 + r() * 0.45, 1.15 + r() * 0.4, 2, 13, 1, 0, yb, 3); }
    MB.cfn = sjSnowAO; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.05); MB.blob(PX0 - 1.9, 0.05, 0.3, 1.5, 0.5, 1.2, 3, 0.3, 8, 4, true); MB.cfn = null;
  });
  // ═══ jungle river ═══
  const MOSS = [0.062, 0.145, 0.03], BARK = [0.10, 0.075, 0.05];
  mesh('jlog', r => { MB.cfn = sjMossFn(0.72, MOSS); sjLogAcross(0.55, 0.52, BARK, [0.34, 0.25, 0.15], PX0 - 1.2, PX1 + 1.0);
    MB.cfn = null; MB.c(0.44, 0.33, 0.2, 0.1); MB.cyl([PX1 + 1.0, 0.55, 0], [PX1 + 1.02, 0.55, 0], 0.46, 0.46, 12, true);
    for (let k = 0; k < 7; k++) { MB.col = jit(MOSS, r, 0.5); MB.gl = 0.12; MB.blob(PX0 + r() * W_, 1.0, (r() - 0.5) * 0.3, 0.55 + r() * 0.3, 0.1, 0.3, r() * 9, 0.3, 7, 4); }
    for (let k = 0; k < 5; k++) { const x = PX0 - 0.4 + r() * (W_ + 0.8); MB.col = jit([0.07, 0.25, 0.04], r, 0.4); MB.gl = 0.3; for (let j = 0; j < 5; j++) sjFrond(x, 0.98, 0, j * 1.26 + r(), 0.75 + r() * 0.3, 0.3, 0.45, 0.42, 2, 3, 0, 0); }
    for (let k = 0; k < 6; k++) { MB.c(0.85, 0.42, 0.08, 0.3); MB.box(PX0 + 0.5 + k * 1.9 + r(), 0.55 + (r() - 0.5) * 0.4, 0.5, 0.26, 0.05, 0.2); } });
  mesh('jroots', r => {
    row(6, (x) => { const s = 0.8 + r() * 0.4, cy = 0.34 * s, ry = 0.62 * s; MB.gl = 0.15; MB.col = jit([0.17, 0.17, 0.15], r, 0.3); MB.cfn = sjMossFn(cy + ry * (r() * 0.3), MOSS);
      MB.blob(x + (r() - 0.5) * 0.6, cy, (r() - 0.5) * 0.5, W_ / 6 * 0.6, ry, 0.8 * (0.8 + r() * 0.4), r() * 99, 0.3, 9, 6, true); });
    MB.cfn = aoFn; for (let k = 0; k < 9; k++) { const xa = PX0 - 1.2 + k * 1.45 + (r() - 0.5), span = 2.2 + r() * 1.6, za = (r() - 0.5) * 1.2, zb = (r() - 0.5) * 1.2, h = 0.75 + r() * 0.33, rad = 0.09 + r() * 0.07; MB.col = jit([0.15, 0.105, 0.065], r, 0.3); MB.gl = 0.1;
      MB.tube([[xa, -0.1, za, rad * 1.3, rad * 1.3], [xa + span * 0.3, h, lerp(za, zb, 0.3), rad, rad], [xa + span * 0.7, h * 0.9, lerp(za, zb, 0.7), rad, rad], [xa + span, -0.1, zb, rad * 1.2, rad * 1.2]], 6, 3, [0, 0, 1]); }
    MB.cfn = null; });
  mesh('jbrom', r => { row(8, (x) => { const xx = x + (r() - 0.5) * 0.5, zz = (r() - 0.5) * 0.5, n = 11, hot = r() < 0.6;
      for (let k = 0; k < n; k++) { const a = k * 6.2832 / n + r() * 0.3, inner = k % 3 === 0, len = inner ? 0.95 : 1.25 + r() * 0.25; MB.gl = 0.14;
        if (inner && hot) MB.col = jit([0.42, 0.035, 0.05], r, 0.3); else MB.col = jit([0.035, 0.13, 0.03], r, 0.45);
        sjFrond(xx, 0.05, zz, a, len, 0.26, inner ? 1.35 : 1.15 + r() * 0.2, inner ? 0.25 : 0.55, 2, 3, 0.35, 0.05); } });
    MB.col = [0.16, 0.11, 0.07]; MB.gl = 0.05; MB.cfn = aoFn; row(8, x => MB.blob(x, 0.02, 0, 0.5, 0.2, 0.5, r() * 9, 0.3, 6, 3, true)); MB.cfn = null; });
  mesh('jboulder', r => { row(4, (x) => { const cx = x + (r() - 0.5) * 0.9, k = r() * 9;
      MB.gl = 0.12; MB.cfn = (X, Y, Z, c) => { const s = Math.sin((X - cx) * 5 + k) * Math.sin(Y * 4.3 + Z * 3.7 + k), t = smooth((s + 0.1) / 0.3), a = 0.8 + 0.2 * Math.sin(Y * 9 + Z * 8); return [lerp(0.20 * a, MOSS[0], t), lerp(0.20 * a, MOSS[1], t), lerp(0.18 * a, MOSS[2], t)]; };
      MB.blob(cx, 0.62, 0, 0.62, 0.62, 0.62, k, 0.3, 12, 8); }); MB.cfn = null; });
  mesh('jtrunk', r => { // one giant fallen trunk, 2.7 m high, root plate off the left edge
    const R_ = 1.34; MB.gl = 0.08; MB.col = BARK; MB.cfn = (X, Y, Z, c) => { const t = smooth((Y - 2.0 - 0.2 * Math.sin(X * 2.3)) / 0.45), a = 0.45 + 0.55 * smooth(Y / 1.2), f = 0.85 + 0.15 * Math.sin(Math.atan2(Y - R_, Z) * 16 + X * 0.8); return [lerp(c[0] * a * f, MOSS[0], t), lerp(c[1] * a * f, MOSS[1], t), lerp(c[2] * a * f, MOSS[2], t)]; };
    MB.tube([[PX0 - 2.6, R_, 0.1, R_ * 1.12, R_ * 1.12], [PX0 + 1, R_, 0, R_, R_], [PXC + 1, R_, -0.05, R_ * 0.97, R_ * 0.97], [PX1 + 2.4, R_, 0.1, R_ * 0.9, R_ * 0.9]], 14, 3, [0, 1, 0], null, (u, v) => 1 + 0.035 * Math.sin(u * 56.5 + v * 5) + 0.02 * Math.sin(v * 31));
    MB.cfn = null; MB.c(0.36, 0.26, 0.15, 0.08); MB.cyl([PX1 + 2.4, R_, 0.1], [PX1 + 2.45, R_, 0.1], R_ * 0.86, R_ * 0.86, 12, true);
    MB.cfn = aoFn; for (let k = 0; k < 9; k++) { const a = k * 0.7 + r() * 0.3, len = 1.6 + r() * 1.3; MB.col = jit([0.13, 0.095, 0.06], r, 0.3); MB.tube([[PX0 - 2.6, R_, 0.1, 0.3, 0.3], [PX0 - 3.0, R_ + Math.cos(a) * len * 0.6, 0.1 + Math.sin(a) * len * 0.6, 0.2, 0.2], [PX0 - 3.2 - r() * 0.5, R_ + Math.cos(a) * len, 0.1 + Math.sin(a) * len, 0.05, 0.05]], 5, 2, [1, 0, 0]); }
    MB.cfn = null; for (let k = 0; k < 6; k++) { const x = PX0 - 1 + r() * (W_ + 2); MB.col = jit([0.07, 0.25, 0.04], r, 0.4); MB.gl = 0.3; for (let j = 0; j < 4; j++) sjFrond(x, 2.6, (r() - 0.5) * 0.5, j * 1.57 + r(), 0.5, 0.22, 0.12, 0.3, 2, 2, 0, 0); }
    for (let k = 0; k < 5; k++) { MB.c(0.85, 0.42, 0.08, 0.3); MB.box(PX0 + 1 + k * 2.3 + r(), 1.0 + r() * 0.8, R_ * 0.93, 0.34, 0.06, 0.26); } });
  mesh('jbamboo', r => { row(34, (x) => { const xx = x + (r() - 0.5) * 0.12, zz = (r() - 0.5) * 0.6, h = 2.55 + r() * 0.3, ln = (r() - 0.5) * 0.25, rad = 0.07 + r() * 0.035; MB.col = jit(r() < 0.3 ? [0.42, 0.40, 0.12] : [0.20, 0.36, 0.08], r, 0.35); MB.gl = 0.55;
      MB.cfn = (X, Y, Z, c) => { const nd = Math.abs(((Y * 2.6) % 1) - 0.5) < 0.06 ? 0.55 : 1, a = 0.6 + 0.4 * smooth(Y / 0.8); return [c[0] * nd * a, c[1] * nd * a, c[2] * nd * a]; };
      MB.cyl([xx, 0, zz], [xx + ln * 0.5, h * 0.5, zz], rad, rad * 0.9, 5); MB.cyl([xx + ln * 0.5, h * 0.5, zz], [xx + ln, h, zz], rad * 0.9, rad * 0.6, 5, true); });
    MB.cfn = null; MB.c(0.40, 0.30, 0.16, 0.1); MB.box(PXC, 0.9, 0.3, W_ + 0.6, 0.1, 0.07); MB.box(PXC, 1.9, 0.3, W_ + 0.6, 0.1, 0.07);
    for (let k = 0; k < 16; k++) { const x = PX0 + r() * W_; MB.col = jit([0.11, 0.30, 0.05], r, 0.4); MB.gl = 0.3; sjFrond(x, 2.45 + r() * 0.25, (r() - 0.5) * 0.4, r() * 6.3, 0.55, 0.11, 0.1, 0.3, 2, 2, 0, 0); } });
  mesh('jliana', r => { // strangler tree leaning in from the left, mossy bough across the trail, underside at DUCKY
    MB.col = BARK; MB.gl = 0.06; MB.cfn = (X, Y, Z, c) => { const t = smooth((Y - 3.0 - 0.12 * Math.sin(X * 3.1)) / 0.2) * 0.9; return [lerp(c[0], MOSS[0], t), lerp(c[1], MOSS[1], t), lerp(c[2], MOSS[2], t)]; };
    MB.tube([[PX0 - 2.0, 0, 0.2, 0.62, 0.62], [PX0 - 1.7, 1.6, 0.1, 0.47, 0.47], [PX0 - 0.9, 2.76, 0, 0.42, 0.42], [PXC, DUCKY + 0.46, 0, 0.36, 0.46], [PX1 + 0.6, 2.95, 0, 0.3, 0.34], [PX1 + 2.2, 2.4, 0.2, 0.3, 0.3], [PX1 + 2.6, 0, 0.3, 0.42, 0.42]], 10, 4, [0, 0, 1], null, (u, v) => 1 + 0.07 * Math.sin(u * 37.7 + v * 9));
    MB.cfn = null;
    for (let k = 0; k < 13; k++) { const x = PX0 - 0.4 + k * (W_ + 0.8) / 12 + (r() - 0.5) * 0.3, zz = (r() - 0.5) * 0.5, len = 0.16 + r() * 0.22; MB.col = jit([0.13, 0.17, 0.05], r, 0.4); MB.gl = 0.15; MB.fl = 0.5; // short tassels over the trail (kept above the duck line)
      sjVine([[x, DUCKY + 0.3, zz], [x + (r() - 0.5) * 0.1, DUCKY + 0.02 - len * 0.0, zz]], 0.022, 4); }
    for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const x = s < 0 ? PX0 - 0.7 - k * 0.42 : PX1 + 0.6 + k * 0.42, zz = (r() - 0.5) * 0.7; MB.col = jit([0.12, 0.15, 0.05], r, 0.4); MB.fl = 0.6; // long lianas to the ground either side
      sjVine([[x, 2.9, 0], [x + (r() - 0.5) * 0.3, 1.7, zz * 0.6], [x + (r() - 0.5) * 0.4, 0.5, zz], [x + (r() - 0.5) * 0.5, 0, zz + 0.2]], 0.03, 4); }
    MB.fl = 0; sjSwag([PX0 - 0.6, 3.25, 0.3], [PX1 + 0.8, 3.3, -0.3], -0.9, 6, 0.035, 4);
    for (let k = 0; k < 10; k++) { const x = PX0 - 1 + r() * (W_ + 2.5); MB.col = jit([0.06, 0.23, 0.04], r, 0.5); MB.gl = 0.32; MB.fl = 0.4; for (let j = 0; j < 4; j++) sjFrond(x, DUCKY + 0.9, (r() - 0.5) * 0.4, j * 1.57 + r(), 0.9 + r() * 0.5, 0.42, 0.75, 0.55, 2, 3, 0.15, 0); }
    MB.fl = 0; for (let k = 0; k < 7; k++) { MB.em = 0.06; MB.c(0.95, 0.28, 0.55, 0.4); MB.blob(PX0 + r() * W_, DUCKY + 1.0 + r() * 0.15, 0.3 + r() * 0.2, 0.09, 0.07, 0.09, k, 0.3, 6, 4); } MB.em = 0; });
}

// ── scenery props (instanced; vertex colours are final unless noted "tinted": white base multiplied by the instance tint) ──
function buildPropsSJ() {
  MB.lod = 0.66;
  // ═══ snow pass ═══
  mesh('spine', r => { MB.c(0.12, 0.08, 0.06, 0.05); MB.cyl([0, 0, 0], [0, 4.0, 0], 0.24, 0.15, 5); sjFir(0, 0, 9.8, 2.5, 7, 11, 1, 1); });       // tall snow-laden pine
  mesh('sfir', r => { MB.c(0.12, 0.08, 0.06, 0.05); MB.cyl([0, 0, 0], [0, 0.9, 0], 0.1, 0.08, 5); sjFir(0, 0, 3.2, 1.15, 4, 8, 0.85, 1); });     // young fir
  mesh('srock', r => { MB.gl = 0.06; MB.col = [0.21, 0.21, 0.25]; MB.cfn = sjCapFn(0.42, MB.col); MB.blob(0, 0.3, 0, 1, 0.8, 0.9, 3, 0.34, 10, 6, true); MB.cfn = sjCapFn(0.30, MB.col); MB.blob(0.75, 0.2, 0.4, 0.55, 0.45, 0.5, 7, 0.3, 8, 5, true); MB.cfn = null; });
  mesh('smound', r => { MB.cfn = sjSnowAO; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.04); MB.blob(0, 0.02, 0, 1.6, 0.55, 1.2, 4, 0.3, 10, 5, true); MB.blob(1.1, 0, 0.5, 0.9, 0.36, 0.8, 9, 0.3, 8, 4, true); MB.cfn = null; });
  mesh('ssnag', r => { // dead silver snag, snow on the limbs
    MB.c(0.20, 0.18, 0.17, 0.1); MB.tube([[0, 0, 0, 0.3, 0.3], [0.05, 2.5, 0, 0.2, 0.2], [-0.1, 5.5, 0.05, 0.13, 0.13], [0, 7.6, 0, 0.03, 0.03]], 6, 2, [0, 0, 1]);
    for (let k = 0; k < 6; k++) { const a = k * 2.3, y = 2.2 + k * 0.8, len = 1.7 - k * 0.18, ex = Math.cos(a) * len, ez = Math.sin(a) * len; MB.c(0.20, 0.18, 0.17, 0.1); MB.cyl([0, y, 0], [ex, y + 0.5, ez], 0.07, 0.025, 4);
      MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.04); MB.cyl([ex * 0.1, y + 0.1, ez * 0.1], [ex * 0.9, y + 0.52, ez * 0.9], 0.075, 0.03, 4); } });
  mesh('scabin', r => { // log cabin: deep snow on the roof, one lit window, smoke-stained chimney (door faces +x)
    const w = 6.4, d = 5.2, h = 2.7; MB.cfn = (X, Y, Z, c) => { const k = (0.62 + 0.38 * smooth(Y / 2)) * (0.8 + 0.2 * Math.sin(Y * 15.7)); return [c[0] * k, c[1] * k, c[2] * k]; };
    MB.c(0.21, 0.125, 0.075, 0.08); MB.box(0, h / 2, 0, w, h, d); MB.cfn = null;
    MB.c(0.19, 0.11, 0.07, 0.08); MB.quad([-w / 2, h, d / 2], [w / 2, h, d / 2], [0, h + 1.9, d / 2], [0, h + 1.9, d / 2]); MB.quad([w / 2, h, -d / 2], [-w / 2, h, -d / 2], [0, h + 1.9, -d / 2], [0, h + 1.9, -d / 2]);
    for (const s of [-1, 1]) { MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.04); // snow slab on each roof pitch, rounded at the eaves
      MB.surf(2, 5, (u, v) => { const z = (u - 0.5) * (d + 1.0), q = v, x = s * (w / 2 + 0.55) * (1 - q), y = h - 0.25 + q * 2.2 + 0.42 * Math.sin(Math.min(1, q * 3.2 + 0.12) * 1.5708); return [x, y, z, x * 0.5, y - 3, z]; });
      MB.quad([s * (w / 2 + 0.55), h - 0.25, d / 2 + 0.5], [s * (w / 2 + 0.55), h + 0.0, d / 2 + 0.5], [0, h + 2.45, d / 2 + 0.5], [0, h + 1.95, d / 2 + 0.5]); MB.quad([s * (w / 2 + 0.55), h - 0.25, -d / 2 - 0.5], [0, h + 1.95, -d / 2 - 0.5], [0, h + 2.45, -d / 2 - 0.5], [s * (w / 2 + 0.55), h + 0.0, -d / 2 - 0.5]); }
    MB.c(0.17, 0.15, 0.15, 0.1); MB.box(-1.6, h + 1.9, -0.8, 0.8, 1.9, 0.8); MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.04); MB.box(-1.6, h + 2.9, -0.8, 0.95, 0.14, 0.95);
    MB.em = 0.55; MB.c(1, 0.66, 0.26, 0.5); MB.box(w / 2 + 0.01, 1.5, 1.15, 0.06, 0.95, 1.1); MB.box(0.6, 1.5, d / 2 + 0.01, 1.1, 0.95, 0.06); MB.em = 0;
    MB.c(0.10, 0.065, 0.045, 0.1); MB.box(w / 2 + 0.02, 1.0, -1.0, 0.07, 2.0, 1.05); MB.box(w / 2 + 0.05, 1.5, 1.15, 0.04, 0.95, 0.07); MB.box(w / 2 + 0.05, 1.5, 1.15, 0.04, 0.07, 1.1);
    MB.cfn = sjSnowAO; MB.c(SJ_SNOW[0], SJ_SNOW[1], SJ_SNOW[2], 0.04); MB.blob(0, 0, -d / 2 - 0.5, 3.6, 0.7, 1.0, 2, 0.3, 8, 4, true); MB.blob(-w / 2 - 0.5, 0, 0, 1.0, 0.8, 3.0, 5, 0.3, 8, 4, true); MB.cfn = null; });
  // ═══ jungle river ═══
  mesh('jtree', r => { // rainforest giant: prop-rooted trunk, high crown, hanging lianas
    MB.gl = 0.05; MB.col = [0.135, 0.108, 0.075]; MB.cfn = (X, Y, Z, c) => { const m = smooth((3.5 - Y) / 3.5) * 0.7 * (0.5 + 0.5 * Math.sin(X * 3 + Z * 4)), f = 0.8 + 0.2 * Math.sin(Y * 1.3 + X * 2); return [lerp(c[0] * f, 0.05, m), lerp(c[1] * f, 0.115, m), lerp(c[2] * f, 0.03, m)]; };
    MB.tube([[0, -0.3, 0, 1.25, 1.25], [0, 1.6, 0, 0.92, 0.92], [0.05, 4.5, 0, 0.72, 0.72], [0.25, 11, 0.1, 0.60, 0.60], [0.1, 17.5, 0, 0.48, 0.48], [0, 21, 0, 0.22, 0.22]], 9, 2, [0, 0, 1]);
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.3, q = 2.3 + (k % 2) * 0.6; MB.cyl([Math.cos(a) * q, -0.3, Math.sin(a) * q], [Math.cos(a) * 0.3, 3.3 + (k % 3) * 0.5, Math.sin(a) * 0.3], 0.36, 0.26, 4); }
    MB.cfn = null; MB.c(0.12, 0.10, 0.07, 0.05); for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.4; MB.cyl([0.1, 15.5 + k * 0.9, 0], [Math.cos(a) * 4.6, 19 + k * 0.5, Math.sin(a) * 4.6], 0.24, 0.1, 4); }
    const B = [[0, 22.8, 0, 6.4, 3.4], [4.6, 20.2, 1.8, 4.8, 2.7], [-4.2, 20.6, -2.6, 5.0, 2.8], [-0.5, 20.0, 4.6, 4.6, 2.6]];
    B.forEach((b, i) => { MB.fl = 0.45; MB.gl = 0.2; MB.col = [0.030 + 0.010 * (i % 3), 0.105 + 0.02 * (i % 2), 0.022]; MB.cfn = (X, Y, Z, c) => { const k = 0.30 + 0.85 * smooth((Y - b[1] + b[4] * 0.6) / (b[4] * 1.4)); return [c[0] * k, c[1] * k, c[2] * k]; }; MB.blob(b[0], b[1], b[2], b[3], b[4], b[3], i * 3 + 1, 0.45, 10, 6); });
    MB.cfn = null; MB.gl = 0.1;
    for (let k = 0; k < 6; k++) { const a = k * 1.08 + 0.2, q = 2.2 + (k % 3) * 1.3, x = Math.cos(a) * q, z = Math.sin(a) * q, bot = 5 + (k * 37 % 9); MB.col = [0.07, 0.09, 0.03]; MB.fl = 1;
      sjVine([[x, 19.5, z], [x * 1.04, (19.5 + bot) / 2, z * 1.04], [x * 1.1 + 0.2, bot, z * 1.1]], 0.05, 3); }
    MB.col = [0.085, 0.08, 0.04]; MB.fl = 0.8; sjSwag([0.3, 15, 0.2], [3.4, 0, 2.2], 2.2, 4, 0.07, 3); sjSwag([-0.2, 13, -0.2], [-2.8, 0, -2.6], 1.6, 4, 0.06, 3);
    MB.fl = 0; });
  mesh('jmid', r => { // understory tree fern / umbrella tree: slender leaning trunk, parasol of long fronds at 5-7 m (these cast the dappled shade); fronds tinted
    MB.c(0.10, 0.08, 0.055, 0.05); MB.tube([[0, 0, 0, 0.30, 0.30], [0.25, 2.2, 0, 0.21, 0.21], [0.7, 4.6, 0.1, 0.17, 0.17], [0.9, 6.2, 0, 0.13, 0.13]], 6, 2, [0, 0, 1], null, (u, v) => 1 + 0.10 * Math.sin(v * 60));
    for (let k = 0; k < 11; k++) { const a = k * 0.5712 + r() * 0.25, g = 0.65 + r() * 0.55; MB.c(g, g, g * 0.9, 0.3); sjFrond(0.9, 6.15, 0, a, 3.3 + r() * 0.9, 1.25, 1.5 + r() * 0.7, 2.7 + r() * 0.9, 2, 4, -0.10, 0); }
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + 0.4 + r() * 0.3, g = 0.9 + r() * 0.5; MB.c(g, g, g * 0.85, 0.3); sjFrond(0.9, 6.2, 0, a, 2.2 + r() * 0.6, 0.9, 2.3 + r() * 0.5, 1.5 + r() * 0.5, 2, 3, -0.10, 0); }
    MB.fl = 0; });
  mesh('jarch', r => { // two giants either side whose boughs and crowns meet high over the trail (well above any jump), lianas looping between them
    MB.gl = 0.05; MB.col = [0.13, 0.105, 0.075];
    for (const s of [-1, 1]) { const x = s < 0 ? PXC - 11 : PXC + 11;
      MB.tube([[x, -0.3, 0, 1.2, 1.2], [x, 1.6, 0, 0.85, 0.85], [x - s * 0.3, 6, 0, 0.68, 0.68], [x - s * 0.9, 11.5, 0.2, 0.58, 0.58], [x - s * 1.4, 16.5, 0, 0.42, 0.42], [x - s * 1.2, 20, -0.2, 0.2, 0.2]], 8, 2, [0, 0, 1]);
      for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.5, q = 2.2; MB.cyl([x + Math.cos(a) * q, -0.3, Math.sin(a) * q], [x + Math.cos(a) * 0.3, 3.2, Math.sin(a) * 0.3], 0.34, 0.24, 4); }
      MB.tube([[x - s * 0.8, 10.5, 0.1, 0.42, 0.42], [x - s * 3.6, 13.4, 0.4, 0.36, 0.36], [x - s * 7.5, 15.0, 0, 0.27, 0.27], [x - s * 11.5, 15.6, -0.5, 0.12, 0.12]], 6, 2, [0, 0, 1]); }
    const B = [[PXC, 17.6, 0, 6.8, 2.7], [PXC - 6.5, 17.0, 1.5, 5.6, 2.9], [PXC + 6.5, 17.2, -1.5, 5.8, 2.9], [PXC - 12, 19.4, -1.0, 5.6, 3.2], [PXC + 12.2, 19.2, 1.2, 5.6, 3.2], [PXC + 1.5, 20.0, 0.5, 5.0, 2.3]];
    MB.lod = 1; B.forEach((b, i) => { MB.fl = 0.35; MB.gl = 0.2; MB.col = [0.030 + 0.010 * (i % 3), 0.100 + 0.02 * (i % 2), 0.021]; MB.cfn = (X, Y, Z, c) => { const k = 0.26 + 0.9 * smooth((Y - b[1] + b[4] * 0.7) / (b[4] * 1.5)); return [c[0] * k, c[1] * k, c[2] * k]; }; MB.blob(b[0], b[1], b[2], b[3], b[4], b[3] * 0.85, i * 3 + 2, 0.38, 12, 7); }); MB.lod = 0.66;
    MB.cfn = null; MB.gl = 0.1; MB.col = [0.075, 0.09, 0.035];
    MB.fl = 0.5; sjSwag([PXC - 8, 13.9, 0.3], [PXC + 7.5, 14.2, -0.2], 2.4, 7, 0.05, 3); sjSwag([PXC - 5.5, 14.8, -0.5], [PXC + 9, 13.6, 0.4], 1.3, 6, 0.04, 3);
    for (let k = 0; k < 9; k++) { const x = PXC - 9 + k * 2.2 + (r() - 0.5), len = 1.0 + r() * 2.4; MB.fl = 1; sjVine([[x, 15.6, (r() - 0.5)], [x + (r() - 0.5) * 0.3, 15.6 - len * 0.5, (r() - 0.5) * 0.4], [x + (r() - 0.5) * 0.5, 15.6 - len, (r() - 0.5) * 0.6]], 0.035, 3); }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const x = PXC + s * (11 - 0.9 - k * 0.7); MB.fl = 0.8; sjVine([[x - s * 0.6, 11, 0.3], [x - s * 0.2, 6, 0.5 + k * 0.3], [x + s * 0.1, 2.5, 0.8 + k * 0.4], [x + s * 0.4, 0, 1.0 + k * 0.5]], 0.045, 3); }
    MB.fl = 0; });
  mesh('jfern', r => { // giant fern: arching fronds (tinted)
    MB.c(1, 1, 1, 0.3); for (let k = 0; k < 9; k++) { const a = k * 0.698 + r() * 0.3, g = 0.7 + r() * 0.5; MB.c(g, g, g * 0.9, 0.3); sjFrond(0, 0.1, 0, a, 2.0 + r() * 0.7, 0.74, 1.8 + r() * 0.5, 1.9 + r() * 0.5, 2, 4, -0.12, 0); } });
  mesh('jleaf', r => { // banana / heliconia: big paddle leaves on stalks (tinted)
    for (let k = 0; k < 7; k++) { const a = k * 0.898 + r() * 0.3, g = 0.7 + r() * 0.5, h = 1.4 + r() * 1.5, rr = 0.3 + r() * 0.3; MB.fl = 0.3; MB.c(0.55 * g, 0.6 * g, 0.3 * g, 0.2); MB.cyl([0, 0, 0], [Math.cos(a) * rr, h, Math.sin(a) * rr], 0.07, 0.04, 4);
      MB.c(g, g, g * 0.85, 0.45); sjFrond(Math.cos(a) * rr, h, Math.sin(a) * rr, a, 2.1 + r() * 0.8, 0.95, 1.1 + r() * 0.5, 1.5 + r() * 0.5, 2, 4, 0.10, 0.1); } MB.fl = 0; });
  mesh('jbush', r => { // undergrowth: a dome of broad glossy leaves (tinted)
    for (let k = 0; k < 16; k++) { const a = k * 2.4 + r(), g = 0.55 + r() * 0.7, up = 0.3 + r() * 1.3, len = 0.9 + r() * 0.7; MB.fl = 0.6; MB.c(g, g, g * 0.85, 0.35);
      sjFrond((r() - 0.5) * 0.5, 0.12 + r() * 0.5, (r() - 0.5) * 0.5, a, len, 0.62, up, 0.6 + r() * 0.5, 2, 3, 0.12, 0.05); } MB.fl = 0; });
  mesh('jrock', r => { MB.gl = 0.14; MB.col = [0.17, 0.17, 0.15]; MB.cfn = sjMossFn(0.42, [0.075, 0.18, 0.035]); MB.blob(0, 0.3, 0, 1, 0.8, 0.9, 3, 0.34, 10, 6, true); MB.cfn = sjMossFn(0.30, [0.075, 0.18, 0.035]); MB.blob(0.75, 0.2, 0.4, 0.55, 0.45, 0.5, 7, 0.3, 8, 5, true); MB.cfn = null; });
  MB.lod = 1;
}
function buildSJ() { buildObstaclesSJ(); buildPropsSJ(); }

// ── scenery placement, one function per stage ──
// add(name, x, z, rotY, scaleXZ, scaleY, tint[3], sway, y?) is the helper inside initProps; r is its seeded random; the stage spans z0 (near) → z1 (far), z decreasing.
// Counts are per 433 m of track (the stage length they were tuned on), so the density stays the same whatever the stage length is.
const SJ_PROPS = [
  function snowProps(add, r, z0, z1) {
    const len = z0 - z1, dens = len / 433, zr = () => z0 - r() * len, side = () => r() < 0.5 ? -1 : 1, lat = (a, b, pw) => a + (b - a) * Math.pow(r(), pw || 1.6), W1 = [1, 1, 1];
    for (let i = 0; i < 410 * dens; i++) { const d = lat(10.5, 125, 1.25), sc = (0.6 + r() * 0.75) * (0.8 + 0.5 * smooth((d - 10) / 40)); add('spine', PXC + side() * d, zr(), r() * 6.3, sc, sc * (0.95 + r() * 0.5), jit(W1, r, 0.22), 0.6); }
    for (let i = 0; i < 150 * dens; i++) { const sc = 0.6 + r() * 0.9; add('sfir', PXC + side() * lat(8.4, 60, 1.6), zr(), r() * 6.3, sc, sc * (0.9 + r() * 0.4), jit(W1, r, 0.2), 0.6); }
    for (let i = 0; i < 120 * dens; i++) { const sc = 0.4 + Math.pow(r(), 2) * 2.4; add('srock', PXC + side() * lat(8 + sc, 70), zr(), r() * 6.3, sc, sc * (0.7 + r() * 0.7), jit(W1, r, 0.25)); }
    for (let i = 0; i < 230 * dens; i++) { const sc = 0.6 + r() * 1.5; add('smound', PXC + side() * lat(7.6 + sc * 1.2, 46, 1.8), zr(), r() * 6.3, sc, sc * (0.6 + r() * 0.8), jit(W1, r, 0.06)); }
    for (let i = 0; i < 26 * dens; i++) { const sc = 0.8 + r() * 0.6; add('ssnag', PXC + side() * lat(9.5, 70, 1.3), zr(), r() * 6.3, sc, sc, jit(W1, r, 0.2)); }
    for (let z = z0 - 60 - r() * 60; z > z1 + 40; z -= 150 + r() * 130) { const s = side(), x = PXC + s * (19 + r() * 12); add('scabin', x, z, s < 0 ? (r() - 0.5) * 0.5 : Math.PI + (r() - 0.5) * 0.5, 1, 1, jit(W1, r, 0.12)); }
  },
  function jungleProps(add, r, z0, z1) {
    const len = z0 - z1, dens = len / 433, zr = () => z0 - r() * len, side = () => r() < 0.5 ? -1 : 1, lat = (a, b, pw) => a + (b - a) * Math.pow(r(), pw || 1.6), W1 = [1, 1, 1];
    const river = x => x < -15.5 && x > -46;                                   // keep big plants out of the water (tSea[0] = -17)
    for (let i = 0; i < 400 * dens; i++) { const x = PXC + side() * lat(10.5, 100, 1.35); if (river(x)) continue; const sc = 0.7 + r() * 0.6; add('jtree', x, zr(), r() * 6.3, sc, sc * (0.85 + r() * 0.45), jit(W1, r, 0.3), 0.5); }
    for (let z = z0 - 20 - r() * 20; z > z1 + 20; z -= 52 + r() * 46) add('jarch', 0, z, (r() - 0.5) * 0.24 + (r() < 0.5 ? Math.PI : 0), 1, 0.92 + r() * 0.3, jit(W1, r, 0.25), 0.5, -0.05);
    for (let i = 0; i < 230 * dens; i++) { const x = PXC + side() * lat(8.6, 70, 1.4); if (river(x)) continue; const sc = 0.7 + r() * 0.7; add('jmid', x, zr(), r() * 6.3, sc, sc * (0.85 + r() * 0.4), jit([0.045, 0.17, 0.03], r, 0.45), 0.8); }
    for (let i = 0; i < 1150 * dens; i++) { const x = PXC + side() * lat(7.3, 50, 1.8); if (river(x)) continue; const sc = 0.55 + r() * 0.9; add('jfern', x, zr(), r() * 6.3, sc, sc * (0.8 + r() * 0.5), jit(r() < 0.3 ? [0.022, 0.095, 0.03] : [0.032, 0.125, 0.02], r, 0.5), 1); }
    for (let i = 0; i < 330 * dens; i++) { const x = PXC + side() * lat(7.8, 50, 1.6); if (river(x)) continue; const sc = 0.6 + r() * 0.8; add('jleaf', x, zr(), r() * 6.3, sc, sc * (0.8 + r() * 0.5), jit([0.05, 0.18, 0.03], r, 0.4), 1); }
    for (let i = 0; i < 520 * dens; i++) { const x = PXC + side() * lat(8.2, 62, 1.5); if (river(x)) continue; const sc = 0.6 + r() * 1.3; add('jbush', x, zr(), r() * 6.3, sc, sc * (0.7 + r() * 0.7), jit([0.03, 0.12, 0.022], r, 0.6), 1); }
    for (let i = 0; i < 90 * dens; i++) { const sc = 0.4 + Math.pow(r(), 2) * 2.0, x = r() < 0.4 ? -13.5 - r() * 7 : PXC + side() * lat(7.8, 50); add('jrock', x, zr(), r() * 6.3, sc, sc * (0.7 + r() * 0.6), jit(W1, r, 0.25)); }
    if (MESH.tuft) for (let i = 0; i < 800 * dens; i++) { const x = PXC + side() * lat(6.5, 22, 2.2); if (x < -15.5) continue; const sc = 0.9 + r() * 1.4; add('tuft', x, zr(), r() * 6.3, sc, sc * 1.2, jit([0.028, 0.10, 0.02], r, 0.6), 1); } // grass blades (base-game mesh, if present)
  }
];

// ── weather: call once per rendered frame while a snow/jungle stage is on screen ──
// kind: SJ_BIO[..].amb ('snow' | 'jungle'); k: 0..1 strength (use the stage blend so it fades in/out at stage borders);
// cx,cy,cz: camera position in metres. Uses the shared particle pool (part3), about 150 live particles at most.
const sjAmb = { a: 0, b: 0, c: 0, d: 0 };
function sjAmbient(dt, kind, k, cx, cy, cz) {
  if (!(k > 0) || dt <= 0) return; dt = Math.min(dt, 0.05);
  if (kind === 'snow') {
    sjAmb.a += dt * 75 * k;
    while (sjAmb.a >= 1) { sjAmb.a -= 1; const near = Math.random() < 0.4, z = cz - (near ? 2.5 + Math.random() * 8 : 9 + Math.random() * 40), w = near ? 4.5 : 15;
      part3(2, cx + (Math.random() - 0.5) * w * 2 + 2, cy - 1.6 + Math.random() * (near ? 3.6 : 9), z, -1.3 - Math.random() * 1.2, -0.9 - Math.random() * 0.9, (Math.random() - 0.5) * 0.8, 1.7 + Math.random() * 1.2, near ? 0.022 + Math.random() * 0.02 : 0.05 + Math.random() * 0.05, SJ_SNOW, near ? 0.9 : 0.6, 0, 0); }
    sjAmb.b += dt * 1.6 * k;                                                     // spindrift blowing across the trail
    while (sjAmb.b >= 1) { sjAmb.b -= 1; part3(0, cx + 9 + Math.random() * 6, 0.3 + Math.random() * 0.5, cz - 30 - Math.random() * 60, -5 - Math.random() * 3, 0.3, 0, 4.5, 1.6 + Math.random(), SJ_SNOW, 0.07, -0.05, 1.3); }
  } else if (kind === 'jungle') {
    sjAmb.a += dt * 4.5 * k;                                                     // mist drifting over the trail
    while (sjAmb.a >= 1) { sjAmb.a -= 1; part3(0, cx + (Math.random() - 0.5) * 26, 0.5 + Math.random() * 1.6, cz - 45 - Math.random() * 60, (Math.random() - 0.5) * 0.6, 0.05, 0, 6, 3.0 + Math.random() * 2.5, SJ_MIST, 0.075, -0.02, 0.5); }
    sjAmb.b += dt * 12 * k;                                                      // pollen and insects catching the light
    while (sjAmb.b >= 1) { sjAmb.b -= 1; part3(1, cx + (Math.random() - 0.5) * 14, cy - 1.5 + Math.random() * 5, cz - 6 - Math.random() * 34, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7, 1.6 + Math.random() * 1.5, 0.012 + Math.random() * 0.016, SJ_POLLEN, 0.6, 0, 0); }
    sjAmb.d += dt * 0.9 * k;                                                     // shafts of sunlight slanting across the open trail: columns of soft additive discs along the sun direction
    while (sjAmb.d >= 1) { sjAmb.d -= 1; const S = SJ_BIO[1].sun, x = PXC + (Math.random() - 0.5) * 13, z = cz - 45 - Math.random() * 40, w = 1.0 + Math.random() * 0.9, n = 11, al = 0.08 + Math.random() * 0.05;
      for (let i = 0; i < n; i++) { const t = i * w * 0.62; part3(1, x + S[0] * t, S[1] * t + 0.2, z + S[2] * t, 0, 0, 0, 7, w, SJ_SHAFT, al, 0, 0); } }
    sjAmb.c += dt * 1.5 * k;                                                     // falling leaves
    while (sjAmb.c >= 1) { sjAmb.c -= 1; part3(3, cx + (Math.random() - 0.5) * 14, cy + 2 + Math.random() * 5, cz - 14 - Math.random() * 40, (Math.random() - 0.5) * 1.2, -0.6, (Math.random() - 0.5), 4, 0.07 + Math.random() * 0.04, Math.random() < 0.3 ? SJ_LEAF2 : SJ_LEAF, 1, 0.7, 0); }
  }
}
const SJ_SHAFT = [1.0, 1.0, 0.72], SJ_MIST = [0.75, 0.9, 0.75], SJ_POLLEN = [1.0, 0.95, 0.55], SJ_LEAF = [0.10, 0.30, 0.05], SJ_LEAF2 = [0.55, 0.40, 0.08];
