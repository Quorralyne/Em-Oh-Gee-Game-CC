// ───────────────────────── stage "volcano" (race 2, stage 3): obstacles, scenery, placement ─────────────────────────
// Same builder (MB), same helpers (mesh, row, at, jit) and the same collision footprints as the obstacles in 60_mesh.js.
// Mesh names == obstacle names, so MESH[o.name] works without a lookup table.

// simulation tables for this stage (same shapes as OT / STAGE_OBS in 10_core.js). 'gap' is the shared gap type: here a lava fissure.
const OT_VOLCANO = {
  lavarock: { e: '🪨', size: 72, w: 52, h: 44, kind: 'low' },                 // = rock
  crust: { e: '🌋', size: 62, w: 44, h: 38, kind: 'low' },                    // = snake / log
  fumarole: { e: '♨️', size: 80, w: 42, h: 62, kind: 'low' },                 // = barrel
  lavabomb: { e: '☄️', size: 68, w: 44, h: 50, kind: 'low', vx: -210 },       // = tumble (rolls towards the rider)
  basalt: { e: '🗿', size: 148, w: 44, h: 126, kind: 'tall' },                // = bigcactus
  lavawall: { e: '🌋', size: 122, w: 64, h: 108, kind: 'tall' },              // = bear
  spatter: { e: '🔥', size: 54, w: 40, h: 44, kind: 'ball' },                 // = ball (bounces)
  lavaarch: { e: '🌉', size: 86, w: 54, h: 70, y0: 64, kind: 'high' },        // = vulture / owl / gull / bat
  lavatube: { e: '', size: 0, w: 124, h: 28, y0: 64, kind: 'high' }           // = gate (long duck)
};
const STAGE_OBS_VOLCANO = [['lavarock', 3], ['crust', 2], ['fumarole', 1.6], ['lavabomb', 2.1], ['basalt', 1.9], ['lavawall', 1.2], ['spatter', 1.5], ['lavaarch', 2.2], ['lavatube', 1.6], ['gap', 2.6]];

const V_BAS = [0.078, 0.072, 0.080], V_BAS2 = [0.125, 0.108, 0.100], V_ASH = [0.20, 0.175, 0.165], V_LAVA = [1, 0.085, 0.010], V_HOT = [1, 0.15, 0.020], V_EMB = [0.85, 0.13, 0.015];
// bases sit in their own shadow, tops carry a dusting of pale ash
const vAo = (X, Y, Z, c) => { const k = 0.55 + 0.45 * smooth(Y / 0.8); return [c[0] * k, c[1] * k, c[2] * k]; };
// flat-faceted hexagonal basalt column
function vHex(x, z, rad, y0, y1, rot, topc) {
  const P = []; for (let k = 0; k < 6; k++) { const a = rot + k * 1.0472; P.push([x + Math.cos(a) * rad, z + Math.sin(a) * rad]); }
  for (let k = 0; k < 6; k++) { const a = P[k], b = P[(k + 1) % 6]; MB.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]]); }
  const c0 = MB.col; if (topc) MB.col = topc;
  for (let k = 0; k < 6; k++) { const a = P[k], b = P[(k + 1) % 6]; MB.quad([x, y1 + rad * 0.06, z], [b[0], y1, b[1]], [a[0], y1, a[1]], [a[0], y1, a[1]]); }
  MB.col = c0;
}
const V_EM = 0.32; // emissive scale: LIT_FS adds colour * em * 5.5, and the filmic curve lifts mid tones hard: green must stay under ~8 % of red for lava to read orange, not yellow
const vGlow = (c, e) => { MB.em = (e === undefined ? 1 : e) * V_EM; MB.c(c[0], c[1], c[2], 0.2); MB.cfn = null; };
const vDark = (fn) => { MB.em = 0; MB.cfn = fn === undefined ? vAo : fn; };

// ── obstacles ──
function buildObstaclesVolcano() {
  const span = PX1 - PX0;
  // low: a rubble bar of clinker boulders with melt glowing in the gaps
  mesh('lavarock', r => {
    const n = 7, h = 1.1, d = 1.7, w = span / n;
    row(n, (x, i) => { vDark(); MB.col = jit(i & 1 ? V_BAS2 : V_BAS, r, 0.3); MB.gl = 0.3; const s = 0.82 + r() * 0.36; MB.blob(x + (r() - 0.5) * 0.4, h * 0.36 * s, (r() - 0.5) * d * 0.25, w * 0.60, h * 0.66 * s, d * 0.5 * (0.8 + r() * 0.4), r() * 99, 0.36, 9, 6, true); });
    for (let i = 0; i <= n; i++) { const x = PX0 + i * w; vGlow(i & 1 ? V_LAVA : V_HOT, 0.85); MB.blob(x, 0.5, 0.05, 0.3, 0.42, 0.55, i + 1, 0.15, 7, 5); vGlow(V_LAVA, 0.7); MB.blob(x + (r() - 0.5) * 0.5, 0.03, 0.8, 0.55 + r() * 0.3, 0.035, 0.34, i + 3, 0.3, 8, 3); }
    vDark(); MB.c(V_BAS[0], V_BAS[1], V_BAS[2], 0.3); row(5, x => MB.blob(x + (r() - 0.5), 0.12, 0.95 + r() * 0.2, 0.3, 0.2, 0.25, r() * 9, 0.4, 6, 4, true));
  });
  // low: a ropy pahoehoe pressure ridge, split along its crest
  mesh('crust', r => {
    const rope = (z, y, rad, ph, col, gloss) => { MB.c(col[0], col[1], col[2], gloss); const R = []; for (let k = 0; k <= 8; k++) { const x = lerp(PX0 - 1.0, PX1 + 0.9, k / 8), e = k === 0 || k === 8 ? 0.45 : 1; R.push([x, y * e + 0.07 * Math.sin(k * 1.7 + ph), z + 0.12 * Math.sin(k * 1.1 + ph * 2), rad * e, rad * e * 0.92]); } MB.tube(R, 10, 3, [0, 1, 0], null, (u, v) => 1 + 0.07 * Math.sin(v * 150 + u * 6.28 * 2) + 0.05 * Math.sin(v * 31 + ph)); };
    vDark(); rope(-0.36, 0.50, 0.45, 0.3, V_BAS, 0.55); rope(0.36, 0.27, 0.29, 1.9, V_BAS2, 0.5); rope(0.70, 0.13, 0.16, 4.1, V_BAS, 0.5);
    vGlow(V_LAVA, 0.9); { const R = []; for (let k = 0; k <= 10; k++) R.push([lerp(PX0 - 0.6, PX1 + 0.5, k / 10), 0.60 + 0.05 * Math.sin(k * 2.3), 0.08 + 0.05 * Math.sin(k * 1.3), 0.09, 0.07 + 0.11 * Math.abs(Math.sin(k * 1.9))]); MB.tube(R, 6, 3, [0, 1, 0]); }
    vGlow(V_LAVA, 0.8); row(6, x => MB.blob(x + (r() - 0.5), 0.03, 1.0, 0.4 + r() * 0.3, 0.03, 0.2, r() * 9, 0.3, 7, 3));
  });
  // low (taller): a line of spatter cones, throats glowing
  mesh('fumarole', r => {
    row(7, (x, i) => { const h = 1.36 + r() * 0.2, b = 0.86, zz = (r() - 0.5) * 0.3, xx = x + (r() - 0.5) * 0.3, ph = r() * 9;
      vDark(); MB.col = jit(i & 1 ? V_BAS : V_BAS2, r, 0.3); MB.gl = 0.25;
      MB.tube([[xx, -0.05, zz, b, b * 0.8], [xx, h * 0.3, zz, b * 0.74, b * 0.62], [xx, h * 0.7, zz, b * 0.46, b * 0.4], [xx, h, zz, b * 0.3, b * 0.27]], 9, 3, [0, 0, 1], null, (u, v) => 1 + 0.13 * Math.sin(u * 6.28 * 3 + ph + v * 5) + 0.07 * Math.sin(v * 23 + ph));
      vGlow(V_HOT, 1); MB.blob(xx, h - 0.02, zz, b * 0.25, 0.09, b * 0.22, 1, 0, 8, 3);
      vGlow(V_LAVA, 0.85); MB.tube([[xx + 0.05, h - 0.02, zz + b * 0.26, 0.07, 0.05], [xx + 0.12, h * 0.6, zz + b * 0.44, 0.075, 0.05], [xx + 0.02, h * 0.25, zz + b * 0.63, 0.085, 0.05], [xx + 0.1, 0.02, zz + b * 0.84, 0.16, 0.04]], 5, 2, [0, 0, 1]);
    });
  });
  // moving: lava bombs rolling down the course (crust over a molten core)
  mesh('lavabomb', r => { row(5, (x) => { const xx = x + (r() - 0.5) * 0.9; vGlow(V_LAVA, 0.95); MB.blob(xx, 0.62, 0, 0.55, 0.55, 0.55, 1, 0, 12, 8); vDark(null); MB.col = jit(V_BAS, r, 0.3); MB.gl = 0.35; MB.blob(xx, 0.62, 0, 0.60, 0.60, 0.60, r() * 99, 0.36, 14, 9); }); });
  // bouncing: gobs of spatter, still mostly molten
  mesh('spatter', r => { for (const x of [-3.5, 0, 3.5]) { vGlow(V_HOT, 0.8); MB.blob(x, 0.55, 0, 0.5, 0.5, 0.5, 1, 0, 14, 9); vDark(null); MB.col = jit([0.10, 0.06, 0.05], r, 0.2); MB.gl = 0.4; MB.blob(x, 0.55, 0, 0.50, 0.52, 0.50, r() * 99, 0.5, 14, 9); vGlow(V_LAVA, 0.9); MB.blob(x + 0.1, 1.12, 0.05, 0.13, 0.2, 0.13, 3, 0.2, 6, 4); } });
  // tall: a palisade of basalt columns
  mesh('basalt', r => {
    const rad = 0.37, n = Math.round(span / (rad * 1.78));
    for (let lay = 0; lay < 2; lay++) for (let i = 0; i <= n; i++) { const x = PX0 + (i + (lay ? 0.5 : 0)) * span / n, z = lay ? 0.36 : -0.3, h = lay ? 1.7 + r() * 1.2 : 2.85 + r() * 0.32;
      vDark((X, Y, Z, c) => { const k = 0.5 + 0.5 * smooth(Y / 1.6); return [c[0] * k, c[1] * k, c[2] * k]; }); MB.col = jit(lay ? V_ASH : V_BAS2, r, 0.45); MB.gl = 0.3; vHex(x, z, rad, 0, h, r() * 1.05, jit(V_ASH, r, 0.3)); }
    vGlow(V_LAVA, 0.8); row(6, x => MB.blob(x + (r() - 0.5), 0.03, 0.95, 0.6 + r() * 0.4, 0.03, 0.26, r() * 9, 0.3, 8, 3));
    row(7, (x, i) => { const xx = x + (r() - 0.5) * 0.8, h = 0.9 + r() * 1.3; vGlow(i & 1 ? V_HOT : V_LAVA, 0.85); MB.tube([[xx, 0.0, 0.74, 0.10, 0.05], [xx + 0.04, h * 0.5, 0.72, 0.055, 0.04], [xx - 0.02, h, 0.70, 0.012, 0.012]], 5, 2, [0, 0, 1]); }); // melt oozing down the joints
    vDark(); MB.col = V_BAS; MB.gl = 0.2; for (let k = 0; k < 4; k++) { at(PX0 + 1.2 + k * 3.1 + r(), 0.3, 1.25, r() * 3, 1.5708); vHex(0, 0, 0.3, -0.7, 0.7, 0, V_BAS2); } mIdent(MB.m);
  });
  // tall: a wall of stacked clinker with fire in its joints
  mesh('lavawall', r => {
    row(5, (x) => { vDark(); MB.col = jit(V_BAS, r, 0.3); MB.gl = 0.28; MB.blob(x, 0.8, (r() - 0.5) * 0.5, 1.45, 1.45, 1.1, r() * 9, 0.34, 11, 7, true); MB.col = jit(V_BAS2, r, 0.3); MB.blob(x + (r() - 0.5), 1.78, (r() - 0.5) * 0.4, 1.05, 0.8, 0.85, r() * 9, 0.32, 10, 6); });
    for (let i = 0; i <= 5; i++) { const x = PX0 + i * span / 5; vGlow(i & 1 ? V_HOT : V_LAVA, 0.9); MB.blob(x + (r() - 0.5) * 0.2, 0.95, 0.15, 0.24, 1.0, 0.95, i + 2, 0.2, 7, 6); vGlow(V_LAVA, 0.7); MB.blob(x, 0.03, 1.2, 0.7, 0.035, 0.3, i + 5, 0.3, 8, 3); }
  });
  // overhead: a natural arch, the remnant of a lava tube, with a live crack across its brow
  mesh('lavaarch', r => {
    for (const s of [-1, 1]) { const x = s < 0 ? PX0 - 1.0 : PX1 + 1.0; for (let k = 0; k < 3; k++) { vDark(k === 0 ? vAo : null); MB.col = jit(k & 1 ? V_BAS2 : V_BAS, r, 0.25); MB.gl = 0.25; MB.blob(x + (r() - 0.5) * 0.3, 0.7 + k * 1.05, 0, 1.15 - k * 0.12, 0.85, 1.0, r() * 9, 0.3, 10, 6, k === 0); }
      vGlow(V_LAVA, 0.8); MB.blob(x - s * 0.9, 0.03, 0.7, 0.6, 0.035, 0.4, 2, 0.3, 8, 3); }
    vDark(null); MB.c(V_BAS[0], V_BAS[1], V_BAS[2], 0.3);
    MB.tube([[PX0 - 1.6, 2.9, 0, 0.9, 0.5], [PX0 + 1, 3.05, 0, 0.9, 0.78], [PXC, 3.12, 0, 0.85, 0.86], [PX1 - 1, 3.05, 0, 0.9, 0.78], [PX1 + 1.6, 2.9, 0, 0.9, 0.5]], 10, 4, [0, 1, 0], null, (u, v) => 1 + 0.07 * Math.sin(v * 37 + u * 9) + 0.05 * Math.sin(u * 25 + v * 11));
    vGlow(V_HOT, 0.9); { const R = []; for (let k = 0; k <= 12; k++) R.push([lerp(PX0 - 1.0, PX1 + 1.0, k / 12), 3.08 + 0.16 * Math.sin(k * 2.9) + 0.05 * Math.sin(k * 0.9), 0.80 + 0.03 * Math.sin(k * 1.9), 0.055, 0.045 + 0.03 * (k & 1)]); MB.tube(R, 5, 2, [0, 1, 0]); }
    vGlow(V_LAVA, 0.8); for (let k = 0; k < 5; k++) { const x = PX0 + 0.8 + k * 2.5 + r() * 0.8; MB.tube([[x, 3.05, 0.84, 0.05, 0.04], [x + 0.04, 2.75, 0.8, 0.04, 0.035], [x, 2.5 - r() * 0.12, 0.68, 0.015, 0.015]], 5, 2, [0, 0, 1]); }
  });
  // overhead, long: the roof of a lava tube still standing over the course on basalt piers; veins of melt in the ceiling
  mesh('lavatube', r => {
    const dp = 4.1, w = span + 2.4;
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const x = (s < 0 ? PX0 - 0.95 : PX1 + 0.75) + (k & 1 ? s * 0.42 : 0), z = -dp / 2 + 0.35 + k * (dp - 0.7) / 6; vDark((X, Y, Z, c) => { const q = 0.5 + 0.5 * smooth(Y / 1.6); return [c[0] * q, c[1] * q, c[2] * q]; }); MB.col = jit(V_BAS, r, 0.3); MB.gl = 0.22; vHex(x, z, 0.36, 0, DUCKY + 0.1 + (k & 1 ? 0.5 : 0), r(), V_BAS2); }
    vDark(null); MB.c(V_BAS[0] * 0.8, V_BAS[1] * 0.8, V_BAS[2] * 0.8, 0.3); MB.box(PXC, DUCKY + 0.3, 0, w, 0.6, dp);
    for (let k = 0; k < 12; k++) { MB.col = jit(k & 1 ? V_BAS : V_BAS2, r, 0.3); MB.gl = 0.25; MB.blob(PX0 - 1 + (k + 0.5) * w / 12, DUCKY + 0.62, (r() - 0.5) * (dp - 1.4), w / 12 * 0.95, 0.42 + r() * 0.3, 1.0 + r() * 0.9, r() * 99, 0.36, 8, 5); }
    for (const zz of [dp / 2, -dp / 2]) for (let k = 0; k < 16; k++) { MB.col = jit(V_BAS2, r, 0.3); MB.blob(PX0 - 1 + (k + 0.5) * w / 16, DUCKY + 0.34, zz, w / 16 * 0.75, 0.36, 0.3, r() * 99, 0.4, 7, 4); }
    // ceiling veins (seen from underneath while ducking) and a glowing lip on the leading edge
    vGlow(V_LAVA, 0.9); for (let k = 0; k < 6; k++) { const x0 = PX0 + r() * span, R = []; for (let j = 0; j <= 5; j++) R.push([x0 + Math.sin(j * 1.7 + k) * 0.8, DUCKY - 0.005, -dp / 2 + 0.2 + j * (dp - 0.4) / 5, 0.07 + 0.04 * (j & 1), 0.012]); MB.tube(R, 4, 2, [1, 0, 0]); }
    vGlow(V_HOT, 0.9); { const R = []; for (let k = 0; k <= 12; k++) R.push([lerp(PX0 - 0.9, PX1 + 0.7, k / 12), DUCKY + 0.07 + 0.05 * Math.sin(k * 2.3), dp / 2 + 0.025, 0.04 + 0.035 * (k & 1), 0.05]); MB.tube(R, 5, 2, [0, 1, 0]); }
    vGlow(V_LAVA, 0.75); for (const s of [-1, 1]) MB.blob((s < 0 ? PX0 - 0.1 : PX1 - 0.1), 0.03, dp / 2 + 0.5, 0.6, 0.035, 0.4, 2, 0.3, 8, 3);
  });
  MB.reset();
}

// ── scenery props (instanced; same vertex format and sway slot as 60_mesh.js buildProps) ──
// far = draw distance, shadow = planar-shadow distance (0 none) — the per-name constants initProps() hard-codes for the old props
const PROP_META_VOLCANO = { vcols: { far: 400, shadow: 80 }, vspire: { far: 400, shadow: 80 }, vrock: { far: 320, shadow: 40 }, vhornito: { far: 320, shadow: 40 }, vdead: { far: 260, shadow: 60 }, vpool: { far: 200, shadow: 0 }, vbrazier: { far: 400, shadow: 40 } };
function buildPropsVolcano() {
  MB.lod = 0.66;
  // organ-pipe basalt: a stepped stand of columns, tallest at the back
  mesh('vcols', r => {
    const rad = 0.55, dx = rad * 1.74, dz = rad * 1.5;
    for (let j = 0; j < 4; j++) for (let i = -3; i <= 3; i++) { if (Math.abs(i) + (j === 3 ? 1 : 0) > 3 && r() < 0.7) continue;
      const x = i * dx + (j & 1 ? dx / 2 : 0), z = (j - 1.5) * dz, c = 1 - Math.abs(x) / 5.2, h = Math.max(0.8, (2.2 + j * 2.3) * (0.45 + 0.75 * c) + (r() - 0.5) * 1.8);
      MB.cfn = (X, Y, Z, q) => { const k = 0.45 + 0.55 * smooth(Y / 3.5); return [q[0] * k, q[1] * k, q[2] * k]; };
      MB.col = jit(V_BAS, r, 0.4); MB.gl = 0.2; vHex(x, z, rad, -1.5, h, r() * 0.3, jit(V_ASH, r, 0.3)); }
    MB.cfn = vAo; MB.col = V_BAS2; MB.gl = 0.2; for (let k = 0; k < 5; k++) MB.blob((r() - 0.5) * 6, 0.2, 2 + r() * 1.4, 0.7, 0.5, 0.6, r() * 9, 0.35, 7, 4, true); // talus
  });
  // a jagged pinnacle of welded spatter
  mesh('vspire', r => { MB.c(V_BAS[0], V_BAS[1], V_BAS[2], 0.18); MB.cfn = (X, Y, Z, c) => { const b = 0.6 + 0.4 * Math.sin(Y * 2.3 + Math.sin(X * 0.9) * 1.1); return [c[0] * (0.7 + 0.5 * b), c[1] * (0.7 + 0.45 * b), c[2] * (0.7 + 0.45 * b)]; };
    MB.tube([[0, -1, 0, 2.9, 2.5], [0.2, 2, 0, 2.0, 1.7], [-0.2, 5, 0.2, 1.5, 1.2], [0.3, 8, -0.1, 1.0, 0.85], [0.1, 10.5, 0, 0.5, 0.4], [0, 11.6, 0, 0.08, 0.08]], 11, 4, [0, 0, 1], null, (u, v) => 1 + 0.16 * Math.sin(u * 6.28 * 5 + v * 13) + 0.10 * Math.sin(v * 47 + u * 9)); });
  // clinker boulders
  mesh('vrock', r => { MB.cfn = vAo; MB.c(V_BAS[0], V_BAS[1], V_BAS[2], 0.3); MB.blob(0, 0.3, 0, 1, 0.8, 0.9, 3, 0.42, 10, 6, true); MB.c(V_BAS2[0], V_BAS2[1], V_BAS2[2], 0.3); MB.blob(0.75, 0.2, 0.4, 0.55, 0.45, 0.5, 7, 0.4, 8, 5, true); MB.blob(-0.6, 0.15, 0.55, 0.4, 0.3, 0.4, 5, 0.4, 7, 4, true); });
  // a hornito: a small spatter chimney with a live throat (steam source: see VOLC_VENTS)
  mesh('vhornito', r => { MB.cfn = vAo; MB.c(V_BAS2[0], V_BAS2[1], V_BAS2[2], 0.25);
    MB.tube([[0, -0.4, 0, 1.5, 1.35], [0, 0.8, 0, 1.0, 0.9], [0.05, 1.8, 0, 0.62, 0.56], [0, 2.5, 0, 0.42, 0.38]], 10, 3, [0, 0, 1], null, (u, v) => 1 + 0.14 * Math.sin(u * 6.28 * 3 + v * 6) + 0.08 * Math.sin(v * 29));
    MB.cfn = null; MB.em = 1 * V_EM; MB.c(V_HOT[0], V_HOT[1], V_HOT[2], 0.2); MB.blob(0, 2.5, 0, 0.36, 0.1, 0.32, 1, 0, 8, 3);
    MB.em = 0.8 * V_EM; MB.c(V_LAVA[0], V_LAVA[1], V_LAVA[2], 0.2); MB.tube([[0.1, 2.48, 0.36, 0.09, 0.06], [0.25, 1.7, 0.6, 0.1, 0.06], [0.1, 0.8, 0.95, 0.12, 0.06], [0.3, 0.05, 1.5, 0.3, 0.05]], 5, 2, [0, 0, 1]); MB.em = 0; });
  // a charred snag
  mesh('vdead', r => { MB.c(0.035, 0.030, 0.030, 0.25); MB.tube([[0, 0, 0, 0.26, 0.26], [0.08, 1.6, 0, 0.19, 0.19], [-0.1, 3.3, 0.05, 0.13, 0.13], [0.05, 4.9, 0, 0.03, 0.03]], 6, 2, [0, 0, 1]);
    for (const b of [[1.4, 0.9, 0.5, 1.5], [2.2, -1.0, 0.3, 1.3], [2.9, 0.5, -0.7, 1.1], [3.5, -0.4, 0.5, 0.8]]) MB.tube([[0, b[0], 0, 0.085, 0.085], [b[1] * 0.6, b[0] + b[3] * 0.4, b[2] * 0.6, 0.06, 0.06], [b[1], b[0] + b[3], b[2], 0.012, 0.012]], 5, 2, [0, 0, 1]); });
  // a skylight: a puddle of open melt in a ring of clinker
  mesh('vpool', r => { MB.em = 0.7 * V_EM; MB.c(V_LAVA[0], V_LAVA[1], V_LAVA[2], 0.2); MB.blob(0, 0.05, 0, 1.25, 0.06, 0.9, 4, 0.3, 10, 3); MB.em = 1 * V_EM; MB.c(V_HOT[0], V_HOT[1], V_HOT[2], 0.2); MB.blob(0.15, 0.08, -0.05, 0.6, 0.05, 0.4, 2, 0.3, 8, 3); MB.em = 0;
    MB.cfn = vAo; for (let k = 0; k < 8; k++) { const a = k * 0.785 + r() * 0.4; MB.col = jit(V_BAS, r, 0.4); MB.gl = 0.3; MB.blob(Math.cos(a) * 1.3, 0.1, Math.sin(a) * 0.95, 0.32 + r() * 0.25, 0.22 + r() * 0.15, 0.3 + r() * 0.2, r() * 99, 0.4, 6, 4, true); } });
  // a fire brazier on an iron post (BIO_VOLCANO.lamp puts a warm point light at each one)
  mesh('vbrazier', r => { MB.c(0.05, 0.045, 0.045, 0.5); MB.cyl([0, 0, 0], [0, 1.95, 0], 0.07, 0.055, 6); for (let k = 0; k < 3; k++) { const a = k * 2.094; MB.cyl([0, 0.02, 0], [Math.cos(a) * 0.32, 0.0, Math.sin(a) * 0.32], 0.04, 0.03, 4); }
    MB.surf(8, 2, (u, v) => { const a = u * 6.2832, q = 0.12 + v * 0.26; return [Math.cos(a) * q, 1.9 + v * 0.42, Math.sin(a) * q, 0, 2.6, 0]; }, true);
    MB.em = 0.9 * V_EM; MB.c(V_LAVA[0], V_LAVA[1], V_LAVA[2], 0.2); MB.fl = 0.6; MB.blob(0, 2.52, 0, 0.26, 0.36, 0.26, 2, 0.35, 8, 5);
    MB.em = 1 * V_EM; MB.c(V_HOT[0], V_HOT[1], V_HOT[2], 0.2); MB.fl = 1; MB.tube([[0, 2.4, 0, 0.17, 0.17], [0.03, 2.75, 0, 0.13, 0.13], [-0.03, 3.05, 0.02, 0.06, 0.06], [0.02, 3.3, 0, 0.01, 0.01]], 6, 2, [0, 0, 1]); MB.em = 0; MB.fl = 0; });
  MB.lod = 1; MB.reset();
}
// placement for one stage span z0 (start, larger z) → z1 (end). add = the closure in initProps(); hf(x,z) = terrain height
function propsVolcano(add, r, z0, z1, hf) {
  const len = z0 - z1, dens = len / SL, zr = () => z0 - r() * len, side = () => r() < 0.5 ? -1 : 1, lat = (a, b, pw) => a + (b - a) * Math.pow(r(), pw || 1.6);
  const river = (x, m) => x < -13.5 + (m || 0) && x > -43 - (m || 0); // keep the lava channel clear
  for (let k = Math.ceil(z1 / 24); k * 24 + 12 < z0; k++) { add('vbrazier', BIO_VOLCANO.lamp[2], k * 24 + 12, r() * 6.3, 1, 1, [1, 1, 1], 1, -0.02); if (k & 1) add('vbrazier', PX1 + 1.5, k * 24 + 12, r() * 6.3, 1, 1, [1, 1, 1], 1, -0.02); }
  for (let i = 0; i < 80 * dens; i++) { const x = PXC + side() * lat(15, 120, 1.3); if (river(x, 4)) continue; const sc = 0.7 + r() * 1.0; add('vcols', x, zr(), (x > 0 ? -1.5708 : 1.5708) + (r() - 0.5) * 0.9, sc, sc * (0.6 + r() * 0.7), jit([1, 1, 1], r, 0.3)); }
  for (let i = 0; i < 30 * dens; i++) { const x = PXC + side() * lat(26, 125, 1.2); if (river(x, 3)) continue; const sc = 0.6 + r() * 1.5; add('vspire', x, zr(), r() * 6.3, sc, sc * (0.8 + r() * 0.9), jit([1, 1, 1], r, 0.3)); }
  for (let i = 0; i < 300 * dens; i++) { const sc = 0.35 + Math.pow(r(), 2.2) * 2.4, x = PXC + side() * lat(7.6 + sc, 75, 1.9); if (river(x, 1)) continue; add('vrock', x, zr(), r() * 6.3, sc, sc * (0.7 + r() * 0.7), jit([1, 1, 1], r, 0.4)); }
  for (let i = 0; i < 38 * dens; i++) { const x = PXC + side() * lat(9.5, 46, 1.4); if (river(x, 2)) continue; const sc = 0.7 + r() * 0.9, z = zr(), y = hf(x, z); add('vhornito', x, z, r() * 6.3, sc, sc, jit([1, 1, 1], r, 0.3), 0, y - 0.04); VOLC_VENTS.push([x, y + 2.5 * sc, z]); }
  for (let i = 0; i < 46 * dens; i++) { const x = PXC + side() * lat(9, 60, 1.4); if (river(x, 1)) continue; const sc = 0.7 + r() * 0.8; add('vdead', x, zr(), r() * 6.3, sc, sc, [1, 1, 1]); }
  for (let i = 0; i < 44 * dens; i++) { const sd = side(), x = PXC + sd * (8.2 + r() * 4.0), sc = 0.6 + r() * 0.9; add('vpool', x, zr(), r() * 6.3, sc, 1, jit([1, 1, 1], r, 0.3)); }
  VOLC_VENTS.sort((a, b) => b[2] - a[2]);
}

// ───────────────────────── wiring (for the integrator) ─────────────────────────
// initGL()      : call buildObstaclesVolcano(); buildPropsVolcano(); after buildProps() and before uploadGeo().
// tables        : Object.assign(OT, OT_VOLCANO); the stage's STAGE_OBS row is STAGE_OBS_VOLCANO.
// render3D()    : obstacles are special-cased by NAME today; make it by behaviour so themed twins work:
//                 if (o.kind === 'ball') y = o.y0 * SYM;  if (o.vx) rx = -o.x * SXM / 0.62;  shadow flag: o.vx ? 2 : 1.
//                 (40_sim.js has one more name test: `name === 'tumble' && n < 2` → `OT[name].vx && n < 2`.)
// initProps()   : in the per-stage branch: propsVolcano(add, r, z0, z1, terrH);  rail fence tint = BIO_VOLCANO.railTint;
//                 after PROPI[name] = {...}: if (PROP_META_VOLCANO[name]) Object.assign(PROPI[name], PROP_META_VOLCANO[name]);
//                 None of the prop names end in 'F', so none is treated as foliage.
