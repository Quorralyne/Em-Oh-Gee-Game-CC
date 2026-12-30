// ───────────────────────── second race, stage 4: CITY AT NIGHT — meshes, scenery, tram, effects ─────────────────────────
// Everything here is additive and prefixed city / CITY. Uses the helpers of 60_mesh.js (mesh, row, jit, at, PX0, PX1, PXC, ROOFM, DUCKY).
// HUD / simulation tables (emoji live only here, for the HUD):
const CITY_BI = { icon: '🌃', skyT: [10, 12, 44], skyB: [150, 70, 110], far: [30, 32, 78], far2: [58, 44, 100], haze: [104, 70, 130],
  track: [92, 96, 112], ground: [64, 66, 84], dark: [40, 42, 58], dust: '#484e60', cloud: 0.3,
  mid: ['🏢', '🏙️', '🏬', '🌉', '🏨', '🎡'], near: ['🚏', '🌳', '🚥', '🏪', '🚋'], fg: ['🚧', '🪴', '🧱', '🚦', '🔩', '🪴'] };
// obstacle types: same collision boxes as the roles they stand in for (see 40_sim.js OT)
const CITY_OT = {
  city_cones: { e: '🚧', size: 72, w: 44, h: 38, kind: 'low' },                       // cones and tape        (≈ snake / crab)
  city_jersey: { e: '🚧', size: 86, w: 60, h: 54, kind: 'low' },                      // water-filled barriers (≈ barrier)
  city_planter: { e: '🪴', size: 70, w: 42, h: 54, kind: 'low' },                     // street planters       (≈ luggage)
  city_billboard: { e: '🪧', size: 142, w: 34, h: 124, kind: 'tall' },                // back-lit hoarding     (≈ signal)
  city_truck: { e: '🚚', size: 128, w: 70, h: 100, kind: 'tall' },                    // truck across the road (≈ camel)
  city_sign: { e: '🚥', size: 76, w: 50, h: 70, y0: 64, kind: 'high' },               // LED sign gantry       (≈ bat)
  city_festoon: { e: '🏮', size: 76, w: 50, h: 70, y0: 64, kind: 'high' },            // festoon lights        (≈ owl / gull)
  city_skywalk: { e: '', size: 0, w: 124, h: 28, y0: 64, kind: 'high' },              // glass footbridge      (≈ gate)
  city_spool: { e: '', size: 68, w: 44, h: 50, kind: 'low', vx: -210, roll: 1 },      // rolling cable drums   (≈ tumble; drawn spinning about y=0.62)
  city_drone: { e: '🛸', size: 54, w: 40, h: 44, kind: 'ball' }                       // bobbing courier drones(≈ ball)
};
const CITY_STAGE_OBS = [['city_cones', 2.4], ['city_jersey', 2.4], ['city_planter', 1.6], ['city_billboard', 1.7], ['city_truck', 1.3], ['city_sign', 2.0], ['city_festoon', 1.6], ['city_skywalk', 2.4], ['city_spool', 2.0], ['city_drone', 1.8], ['gap', 1.3]];
// which meshes play the train's part, the kerb drawn at both ends of a ford, and per-prop draw distance / shadow reach
const CITY_SET = { train: 'citytram', gant: 'citygant', gapEdge: 'city_kerb', noRails: 1 };
const CITY_PROPCFG = { citytower0: { far: 400, shadow: 0 }, citytower1: { far: 400, shadow: 0 }, citytower2: { far: 400, shadow: 0 }, cityshop0: { far: 400, shadow: 0 }, cityshop1: { far: 400, shadow: 0 },
  citylamp: { far: 400, shadow: 70 }, cityway: { far: 330, shadow: 0 }, cityquay: { far: 220, shadow: 0 }, citybollard: { far: 200, shadow: 30 }, citymark: { far: 190, shadow: 0 },
  citytree: { far: 330, shadow: 55 }, cityboat: { far: 400, shadow: 0 }, citybench: { far: 150, shadow: 40 } };
const CITY_NEON = [[0.10, 0.90, 1.0], [1.0, 0.16, 0.55], [1.0, 0.62, 0.12], [0.35, 0.45, 1.0], [0.30, 1.0, 0.45]];

// lit glass reads as a room, not a sticker: brightest under the ceiling lights, falling away towards the floor
const cityGlow = (ya, yb, lo) => { MB.cfn = (X, Y, Z, c) => { const k = lo + (1 - lo) * smooth((Y - ya) / (yb - ya)); return [c[0] * k, c[1] * k, c[2] * k]; }; };

// ── obstacles ──
function buildCityObstacles() {
  const CW = PX1 - PX0;
  const chevron = (x, y, z, s, col, em) => { MB.em = em; MB.c(col[0], col[1], col[2], 0.3); at(x - 0.17 * s, y, z, 0, -0.785); MB.box(0, 0, 0, 0.5 * s, 0.1 * s, 0.02); at(x + 0.17 * s, y, z, 0, 0.785); MB.box(0, 0, 0, 0.5 * s, 0.1 * s, 0.02); mIdent(MB.m); MB.em = 0; };
  // low: traffic cones strung with tape
  mesh('city_cones', r => {
    row(10, (x, i) => { const zz = (r() - 0.5) * 0.3;
      MB.c(0.035, 0.035, 0.04, 0.3); MB.box(x, 0.03, zz, 0.48, 0.06, 0.48);
      MB.c(0.95, 0.20, 0.03, 0.5); MB.em = 0.035; MB.cyl([x, 0.06, zz], [x, 0.88, zz], 0.19, 0.045, 9, true);
      MB.c(0.95, 0.95, 0.95, 0.7); MB.em = 0.13; MB.cyl([x, 0.40, zz], [x, 0.58, zz], 0.136, 0.106, 9); MB.cyl([x, 0.68, zz], [x, 0.76, zz], 0.086, 0.072, 8); MB.em = 0; });
    for (let k = 0; k < 26; k++) { MB.em = 0.07; MB.col = k & 1 ? [0.85, 0.05, 0.04] : [0.95, 0.95, 0.95]; MB.gl = 0.4; MB.box(PX0 + (k + 0.5) * CW / 26, 0.82, 0.16, CW / 26, 0.09, 0.012); } MB.em = 0;
    for (const x of [PX0 - 0.25, PXC, PX1 + 0.25]) { MB.c(0.05, 0.05, 0.055, 0.4); MB.cyl([x, 0, 0.16], [x, 0.9, 0.16], 0.03, 0.03, 5); MB.em = 1; MB.c(1, 0.5, 0.04, 0.3); MB.blob(x, 0.97, 0.16, 0.07, 0.07, 0.07, 1, 0, 7, 4); MB.em = 0; }
  });
  // low: red / white water-filled barriers with beacons
  mesh('city_jersey', r => {
    row(6, (x, i) => { const red = i & 1, x0 = x - 0.95, x1 = x + 0.95; MB.col = red ? [0.70, 0.05, 0.035] : [0.88, 0.88, 0.86]; MB.gl = 0.6;
      MB.box(x, 0.22, 0, 1.9, 0.44, 0.64);
      MB.quad([x0, 0.44, 0.32], [x1, 0.44, 0.32], [x1, 1.22, 0.13], [x0, 1.22, 0.13]); MB.quad([x1, 0.44, -0.32], [x0, 0.44, -0.32], [x0, 1.22, -0.13], [x1, 1.22, -0.13]);
      MB.quad([x0, 1.22, 0.13], [x1, 1.22, 0.13], [x1, 1.22, -0.13], [x0, 1.22, -0.13]);
      MB.quad([x1, 0.44, 0.32], [x1, 0.44, -0.32], [x1, 1.22, -0.13], [x1, 1.22, 0.13]); MB.quad([x0, 0.44, -0.32], [x0, 0.44, 0.32], [x0, 1.22, 0.13], [x0, 1.22, -0.13]);
      MB.em = 0.10; MB.col = red ? [0.95, 0.95, 0.95] : [0.85, 0.06, 0.04]; at(x, 0.83, 0.238, 0, 0, -0.24); MB.box(0, 0, 0, 1.5, 0.13, 0.012); mIdent(MB.m); MB.em = 0;
      if (!(i & 1)) { MB.c(0.05, 0.05, 0.05, 0.4); MB.box(x, 1.27, 0, 0.14, 0.1, 0.14); MB.em = 1; MB.c(1, 0.5, 0.04, 0.3); MB.blob(x, 1.36, 0, 0.085, 0.07, 0.085, 1, 0, 7, 4); MB.em = 0; } });
  });
  // low: granite planters with clipped shrubs and a plinth light
  mesh('city_planter', r => {
    row(5, (x, i) => { MB.col = jit([0.30, 0.29, 0.28], r, 0.2); MB.gl = 0.3; MB.box(x, 0.36, 0, 2.12, 0.72, 1.0); MB.c(0.035, 0.03, 0.025, 0.05); MB.box(x, 0.725, 0, 1.92, 0.03, 0.8);
      MB.em = 0.55; MB.c(0.72, 0.88, 1, 0.3); MB.box(x, 0.05, 0.505, 2.0, 0.035, 0.012); MB.em = 0;
      for (let k = 0; k < 3; k++) { MB.col = jit([0.05, 0.15, 0.045], r, 0.5); MB.gl = 0.22; MB.blob(x - 0.62 + k * 0.62 + (r() - 0.5) * 0.15, 1.0, (r() - 0.5) * 0.15, 0.42, 0.34 + r() * 0.06, 0.4, r() * 9, 0.35, 8, 5); } });
  });
  // tall: back-lit advertising hoarding (abstract posters, no lettering)
  mesh('city_billboard', r => {
    MB.c(0.045, 0.047, 0.055, 0.6); MB.box(PXC, 1.6, -0.05, CW + 0.5, 3.0, 0.3); MB.box(PXC, 0.12, 0, CW + 0.8, 0.24, 0.7);
    for (const x of [PX0 - 0.1, PX1 + 0.1]) MB.box(x, 1.55, -0.05, 0.3, 3.1, 0.4);
    const pal = [[[0.9, 0.12, 0.35], [0.20, 0.10, 0.75]], [[0.05, 0.75, 0.85], [0.03, 0.15, 0.5]], [[1.0, 0.55, 0.08], [0.75, 0.08, 0.2]], [[0.25, 0.9, 0.5], [0.02, 0.3, 0.45]], [[0.85, 0.85, 0.95], [0.25, 0.3, 0.9]], [[1.0, 0.25, 0.1], [0.95, 0.7, 0.1]]];
    row(6, (x, i) => { const P = pal[i], w = CW / 6 - 0.18;
      MB.em = 0.085; MB.gl = 0.5; MB.col = [1, 1, 1]; MB.cfn = (X, Y, Z, c) => { const t = clamp((Y - 0.45) / 2.5 + (X - x) * 0.18, 0, 1); return [lerp(P[1][0], P[0][0], t), lerp(P[1][1], P[0][1], t), lerp(P[1][2], P[0][2], t)]; };
      for (let j = 0; j < 4; j++) MB.box(x, 0.45 + (j + 0.5) * 0.625, 0.105, w, 0.625, 0.02);
      MB.cfn = null; const Q = pal[(i + 3) % 6][0]; MB.em = 0.13; MB.c(Q[0], Q[1], Q[2], 0.5); MB.blob(x + (r() - 0.5) * 0.6, 1.3 + r() * 0.9, 0.12, 0.34 + r() * 0.2, 0.34 + r() * 0.2, 0.012, 1, 0, 14, 5);
      MB.em = 0; });
    MB.em = 0.8; MB.c(0.85, 0.92, 1, 0.3); MB.box(PXC, 3.12, 0.12, CW + 0.3, 0.035, 0.05); MB.em = 0;
  });
  // tall: a box truck stopped across the boulevard
  mesh('city_truck', r => {
    const bx0 = PX0 - 0.3, bx1 = 2.75, bl = bx1 - bx0, bc = (bx0 + bx1) / 2, D = 2.1;
    MB.c(0.80, 0.82, 0.84, 0.55); MB.box(bc, 1.72, 0, bl, 1.86, D);
    MB.c(0.03, 0.55, 0.62, 0.6); MB.em = 0.03; MB.box(bc, 1.25, 0, bl + 0.02, 0.34, D + 0.02); for (let k = 0; k < 3; k++) { at(bx0 + 1.4 + k * 0.75, 2.0, D / 2 + 0.012, 0, 0.5); MB.box(0, 0, 0, 0.3, 1.3, 0.012); } mIdent(MB.m); MB.em = 0;
    MB.c(0.06, 0.065, 0.075, 0.5); MB.box(bc, 0.66, 0, bl - 0.3, 0.26, D - 0.5); MB.box(bc, 0.44, D / 2 - 0.05, 4.2, 0.08, 0.06);
    // cab
    const cx0 = 2.95, cx1 = 5.15, ch = 2.42;
    MB.c(0.05, 0.12, 0.34, 0.75); MB.box((cx0 + cx1) / 2 - 0.2, 0.55 + (ch - 0.55) / 2, 0, cx1 - cx0 - 0.4, ch - 0.55, D);
    MB.box(cx1 - 0.3, 1.0, 0, 0.6, 0.9, D);
    MB.quad([cx1 - 0.4, ch, D / 2], [cx1 - 0.4, ch, -D / 2], [cx1, 1.45, -D / 2], [cx1, 1.45, D / 2]);                       // raked front
    MB.quad([cx1 - 0.4, 1.45, D / 2], [cx1, 1.45, D / 2], [cx1 - 0.4, ch, D / 2], [cx1 - 0.4, ch, D / 2]); MB.quad([cx1, 1.45, -D / 2], [cx1 - 0.4, 1.45, -D / 2], [cx1 - 0.4, ch, -D / 2], [cx1 - 0.4, ch, -D / 2]);
    MB.c(0.02, 0.03, 0.045, 0.95); MB.em = 0.02; MB.quad([cx1 - 0.37, ch - 0.1, D / 2 - 0.1], [cx1 - 0.37, ch - 0.1, -D / 2 + 0.1], [cx1 + 0.012, 1.52, -D / 2 + 0.1], [cx1 + 0.012, 1.52, D / 2 - 0.1]);
    MB.box(cx0 + 0.75, 1.9, D / 2 + 0.005, 0.95, 0.7, 0.02); MB.em = 0;
    MB.em = 1; MB.c(1, 0.96, 0.85, 0.3); for (const z of [-0.72, 0.72]) MB.box(cx1 + 0.305, 0.95, z, 0.03, 0.16, 0.34); MB.em = 0;
    MB.em = 0.9; MB.c(1, 0.5, 0.05, 0.3); for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) MB.box(cx1 + 0.3, 0.72, z, 0.03, 0.1, 0.14);
    for (let k = 0; k < 6; k++) MB.box(bx0 + 0.4 + k * (bl - 0.8) / 5, 2.68, D / 2 + 0.012, 0.16, 0.06, 0.02);                // marker lamps along the roof line
    MB.c(1, 0.05, 0.03, 0.3); MB.box(bx0 - 0.012, 0.95, D / 2 - 0.2, 0.02, 0.22, 0.14); MB.box(bx0 - 0.012, 0.95, -D / 2 + 0.2, 0.02, 0.22, 0.14); MB.em = 0;
    MB.em = 0.10; for (let k = 0; k < 16; k++) { MB.col = k & 1 ? [0.9, 0.9, 0.9] : [0.85, 0.06, 0.04]; MB.gl = 0.6; MB.box(bx0 + 0.3 + (k + 0.5) * (bl - 0.6) / 16, 0.86, D / 2 + 0.012, (bl - 0.6) / 16, 0.1, 0.012); } MB.em = 0;
    for (const x of [bx0 + 1.3, bx0 + 2.5, cx0 + 1.05]) for (const s of [-1, 1]) { MB.c(0.025, 0.025, 0.03, 0.35); MB.cyl([x, 0.5, s * (D / 2 - 0.32)], [x, 0.5, s * (D / 2 - 0.02)], 0.5, 0.5, 12, true); MB.c(0.4, 0.41, 0.43, 0.8); MB.cyl([x, 0.5, s * (D / 2 - 0.02)], [x, 0.5, s * (D / 2)], 0.24, 0.2, 8, true); }
  });
  // overhead: LED sign gantry
  mesh('city_sign', r => {
    for (const s of [-1, 1]) { const x = s < 0 ? PX0 - 0.9 : PX1 + 0.7; MB.c(0.10, 0.11, 0.13, 0.6); MB.cyl([x, 0, 0], [x, 4.3, 0], 0.17, 0.14, 8); MB.box(x, 0.15, 0, 0.6, 0.3, 0.6); MB.box(x, DUCKY + 1.1, 0, 0.3, 0.2, 0.9); }
    MB.c(0.07, 0.075, 0.09, 0.5); MB.box(PXC, DUCKY + 0.55, 0, CW + 2.0, 1.1, 0.5); MB.box(PXC, DUCKY + 1.5, 0, CW + 2.0, 0.1, 0.14);
    for (let k = 0; k < 7; k++) MB.cyl([PX0 - 0.4 + k * 2.0, DUCKY + 1.1, 0], [PX0 + 0.6 + k * 2.0, DUCKY + 1.5, 0], 0.035, 0.035, 4);
    MB.c(0.008, 0.008, 0.01, 0.85); MB.box(PXC, DUCKY + 0.56, 0.255, CW + 1.5, 0.92, 0.02);
    for (let k = 0; k < 9; k++) chevron(PX0 + 0.55 + k * 1.33, DUCKY + 0.66, 0.275, 1.15, k % 3 === 1 ? [1, 0.12, 0.05] : [1, 0.58, 0.04], 0.8);
    MB.em = 0.7; MB.c(0.8, 0.9, 1, 0.3); MB.box(PXC, DUCKY - 0.005, 0, CW + 1.2, 0.03, 0.1); MB.em = 0;
  });
  // overhead: festoon lights and lanterns slung between two poles
  mesh('city_festoon', r => {
    for (const s of [-1, 1]) { const x = s < 0 ? PX0 - 1.0 : PX1 + 0.8; MB.c(0.10, 0.09, 0.08, 0.5); MB.cyl([x, 0, 0], [x, 4.4, 0], 0.11, 0.08, 7); MB.box(x, 0.2, 0, 0.5, 0.4, 0.5); MB.box(x, 4.2, 0, 0.12, 0.12, 1.3); }
    const xa = PX0 - 1.0, xb = PX1 + 0.8, yq = (q) => DUCKY + 0.34 + 1.75 * Math.pow(Math.abs(q), 3.2), NSG = 20;
    for (const zz of [-0.5, 0, 0.5]) for (let k = 0; k < NSG; k++) {
      const q0 = k / NSG * 2 - 1, q1 = (k + 1) / NSG * 2 - 1, x0 = lerp(xa, xb, k / NSG), x1 = lerp(xa, xb, (k + 1) / NSG);
      MB.c(0.02, 0.02, 0.02, 0.3); MB.cyl([x0, yq(q0), zz], [x1, yq(q1), zz], 0.014, 0.014, 3);
      const xm = (x0 + x1) / 2, ym = yq((q0 + q1) / 2);
      if (zz === 0 && k % 3 === 1) { const c = k % 2 ? [1, 0.16, 0.06] : [1, 0.5, 0.08]; MB.em = 0.15; MB.c(c[0], c[1], c[2], 0.3); cityGlow(ym - 0.75, ym - 0.1, 0.35); MB.blob(xm, ym - 0.3, zz, 0.2, 0.24, 0.2, 1, 0, 9, 5); MB.cfn = null; MB.em = 0; MB.c(0.3, 0.2, 0.05, 0.3); MB.box(xm, ym - 0.05, zz, 0.1, 0.05, 0.1); MB.box(xm, ym - 0.56, zz, 0.1, 0.04, 0.1); }
      else { MB.em = 1; MB.c(1, 0.78, 0.42, 0.3); MB.blob(xm + (zz ? 0.25 : 0), ym - 0.09, zz, 0.055, 0.07, 0.055, 1, 0, 5, 3); MB.em = 0; }
    }
  });
  // overhead, deep: a glass footbridge with the lights on
  mesh('city_skywalk', r => {
    const dp = 4.1, w = CW + 3.4, y0 = DUCKY, y1 = DUCKY + 0.36, y2 = y1 + 2.5;
    MB.c(0.13, 0.13, 0.14, 0.3); MB.box(PXC, (y0 + y1) / 2, 0, w, y1 - y0, dp); MB.box(PXC, y2 + 0.12, 0, w + 0.2, 0.24, dp + 0.3);
    for (const s of [-1, 1]) { const x = s < 0 ? PX0 - 1.9 : PX1 + 1.7; MB.c(0.10, 0.105, 0.12, 0.4); MB.box(x, (y2 + 0.2) / 2, 0, 1.5, y2 + 0.2, dp - 0.4); MB.em = 0.5; MB.c(1, 0.85, 0.6, 0.4); MB.box(x, 2.6, dp / 2 - 0.19, 0.3, 4.2, 0.02); MB.em = 0; }
    for (const zz of [dp / 2 - 0.02, -dp / 2 + 0.02]) {
      for (let k = 0; k < 9; k++) { const x = PX0 - 0.9 + (k + 0.5) * (CW + 1.6) / 9; MB.em = 0.05 + r() * 0.03; MB.c(1, 0.76, 0.44, 0.9); cityGlow(y1 - 0.2, y2, 0.08); MB.box(x, (y1 + y2) / 2, zz, (CW + 1.6) / 9 - 0.1, y2 - y1 - 0.1, 0.02); MB.cfn = null; }
      MB.em = 0; MB.c(0.05, 0.055, 0.065, 0.6); for (let k = 0; k <= 9; k++) MB.box(PX0 - 0.9 + k * (CW + 1.6) / 9, (y1 + y2) / 2, zz, 0.1, y2 - y1, 0.06);
      MB.box(PXC, y1 + 1.0, zz + Math.sign(zz) * 0.02, CW + 1.6, 0.05, 0.05);
      MB.em = 0.75; MB.c(0.6, 0.9, 1, 0.3); MB.box(PXC, y0 + 0.02, zz, CW + 1.2, 0.045, 0.06); MB.em = 0;
    }
    for (let k = 0; k < 11; k++) { MB.em = k & 1 ? 0.22 : 0; MB.col = k & 1 ? [1, 0.72, 0.05] : [0.02, 0.02, 0.02]; MB.box(PX0 - 0.3 + (k + 0.5) * (CW + 0.6) / 11, y0 + 0.2, dp / 2 + 0.01, (CW + 0.6) / 11, 0.2, 0.02); } MB.em = 0;
  });
  // moving: cable drums that have broken loose (the renderer spins this mesh about y = 0.62)
  mesh('city_spool', r => {
    row(4, (x, i) => { const R0 = 0.62, cy = 0.62, hw = 0.82;
      for (const s of [-1, 1]) { MB.col = jit([0.40, 0.29, 0.16], r, 0.25); MB.gl = 0.15; MB.cyl([x + s * hw, cy, 0], [x + s * (hw - 0.09), cy, 0], R0, R0, 16, true);
        MB.c(0.9, 0.9, 0.86, 0.3); MB.box(x + s * (hw + 0.005), cy, 0, 0.012, R0 * 1.7, 0.13); MB.c(0.08, 0.08, 0.09, 0.6); MB.cyl([x + s * hw, cy, 0], [x + s * (hw + 0.03), cy, 0], 0.13, 0.11, 8, true);
        for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; MB.box(x + s * (hw + 0.005), cy + Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.014, 0.09, 0.09); } }
      MB.col = jit([0.92, 0.36, 0.04], r, 0.2); MB.gl = 0.5; MB.tube([[x - hw + 0.09, cy, 0, 0.47, 0.47], [x + hw - 0.09, cy, 0, 0.47, 0.47]], 14, 6, [0, 1, 0], null, (u, v) => 1 + 0.035 * Math.sin(v * 82));
    });
  });
  // moving: three courier drones bobbing up and down (the simulation moves them like the bouncing ball)
  mesh('city_drone', r => {
    for (const x of [-3.5, 0, 3.5]) {
      MB.c(0.16, 0.17, 0.20, 0.8); MB.blob(x, 0.74, 0, 0.40, 0.14, 0.40, 1, 0, 12, 6); MB.em = 0.8; MB.c(0.15, 0.85, 1, 0.3); MB.cyl([x, 0.725, 0], [x, 0.755, 0], 0.415, 0.415, 14); MB.em = 0;
      MB.c(0.55, 0.40, 0.22, 0.12); MB.em = 0.01; MB.box(x, 0.30, 0, 0.5, 0.40, 0.5); MB.em = 0; MB.c(0.75, 0.7, 0.55, 0.3); MB.box(x, 0.30, 0, 0.51, 0.41, 0.07); MB.box(x, 0.30, 0, 0.07, 0.41, 0.51);
      MB.c(0.04, 0.04, 0.045, 0.5); for (const s of [-1, 1]) for (const q of [-1, 1]) MB.cyl([x + s * 0.2, 0.64, q * 0.2], [x + s * 0.2, 0.5, q * 0.2], 0.012, 0.012, 3);
      for (let k = 0; k < 4; k++) { const a = 0.785 + k * 1.5708, px = x + Math.cos(a) * 0.62, pz = Math.sin(a) * 0.62;
        MB.c(0.07, 0.075, 0.09, 0.7); MB.cyl([x + Math.cos(a) * 0.2, 0.76, Math.sin(a) * 0.2], [px, 0.82, pz], 0.04, 0.03, 5); MB.cyl([px, 0.78, pz], [px, 0.9, pz], 0.05, 0.04, 6, true);
        MB.c(0.45, 0.50, 0.58, 0.3); MB.em = 0.05; MB.cyl([px, 0.905, pz], [px, 0.915, pz], 0.32, 0.32, 12, true);
        MB.em = 1; if (pz > 0) MB.c(k === 0 ? 0.1 : 1, k === 0 ? 1 : 0.06, k === 0 ? 0.25 : 0.04, 0.3); else MB.c(1, 1, 1, 0.3); MB.blob(px, 0.76, pz, 0.06, 0.05, 0.06, 1, 0, 6, 3); MB.em = 0; }
      MB.em = 1; MB.c(0.85, 0.93, 1, 0.3); MB.blob(x, 0.70, 0.33, 0.07, 0.05, 0.04, 1, 0, 7, 4); MB.em = 0;
    }
  });
  // ford edging: a granite kerb with amber studs, drawn at both ends of a 'gap' (the canal cut across the boulevard)
  mesh('city_kerb', r => {
    row(8, (x, i) => { MB.col = jit([0.26, 0.255, 0.25], r, 0.2); MB.gl = 0.35; MB.box(x, 0.06, 0, CW / 8 + 0.36, 0.14, 0.4); });
    for (let k = 0; k < 12; k++) { MB.em = 1; MB.c(1, 0.55, 0.05, 0.3); MB.box(PX0 + (k + 0.5) * CW / 12, 0.14, 0.0, 0.12, 0.03, 0.12); } MB.em = 0;
  });
  // signal portals over the tramway (roof-ride hazard): 0 = closed (duck), 1 = raised
  for (const pass of [0, 1]) mesh('citygant' + pass, r => {
    for (const s of [-1, 1]) { MB.c(0.12, 0.13, 0.15, 0.6); MB.cyl([s * 2.6, 0, 0], [s * 2.6, ROOFM + 4.4, 0], 0.17, 0.12, 8); MB.box(s * 2.6, 0.2, 0, 0.55, 0.4, 0.55); }
    const by = ROOFM + DUCKY + (pass ? 2.2 : 0.3);
    MB.box(0, by, 0, 5.4, 0.6, 0.46); MB.box(0, ROOFM + 4.3, 0, 5.4, 0.12, 0.26);
    for (const s of [-1, 1]) MB.cyl([s * 2.6, by + 0.3, 0], [s * 1.2, ROOFM + 4.3, 0], 0.035, 0.035, 4);
    for (let k = 0; k < 10; k++) { MB.em = k & 1 ? 0.25 : 0; MB.col = k & 1 ? [1, 0.75, 0.05] : [0.02, 0.02, 0.02]; MB.box(-2.25 + k * 0.5, by - 0.16, 0.24, 0.5, 0.24, 0.02); } MB.em = 0;
    MB.em = 0.9; if (pass) MB.c(0.15, 1, 0.4, 0.3); else MB.c(1, 0.10, 0.05, 0.3); MB.box(0, by - 0.315, 0, 4.4, 0.04, 0.2); MB.em = 0;
    MB.c(0.03, 0.03, 0.04, 0.5); MB.box(0, by + 0.82, 0.16, 3.3, 0.9, 0.12); MB.em = 0.42; MB.c(0.06, 0.30, 1, 0.5); MB.box(0, by + 0.82, 0.225, 3.1, 0.74, 0.02); MB.em = 0;
    for (const x of [-1, 0, 1]) chevron(x, by + 0.86, 0.245, 0.9, [1, 1, 1], 0.7);
  });
}

// ── tram (model: nose at z=0, running to +z; rail level y=0, deck of the elevated way is below; roof walkway at ROOFM) ──
function buildCityTram() {
  mesh('citytram', r => {
    const Wd = 1.36, CL = CAR * SXM, LL = LOCO * SXM, top = ROOFM, yf = 0.70, sk = 1.22, wb = 1.95, wt = 3.42, sh = top - 0.42, NSEC = NCAR + 1;
    const body = [0.045, 0.085, 0.14], teal = [0.10, 0.85, 0.95];
    for (let c = 0; c < NSEC; c++) {
      const lead = c === 0, tail = c === NSEC - 1;
      const za = (lead ? 1.75 : LL + (c - 1) * CL + 0.22), zb = (lead ? LL : LL + c * CL) - (tail ? 0.6 : 0.22), zc = (za + zb) / 2, len = zb - za;
      MB.c(0.05, 0.055, 0.065, 0.6); MB.box(0, (yf + sk) / 2, zc, Wd * 2 - 0.08, sk - yf, len);
      MB.c(body[0], body[1], body[2], 0.88); MB.em = 0.02; MB.box(0, (sk + wb) / 2, zc, Wd * 2, wb - sk, len); MB.box(0, (wt + sh) / 2, zc, Wd * 2, sh - wt, len); MB.em = 0;
      MB.c(teal[0], teal[1], teal[2], 0.7); MB.em = 0.5; MB.box(0, sk + 0.08, zc, Wd * 2 + 0.02, 0.05, len); MB.em = 0; MB.c(0.75, 0.78, 0.82, 0.8); MB.em = 0.02; MB.box(0, wb - 0.1, zc, Wd * 2 + 0.016, 0.07, len); MB.em = 0;
      MB.c(0.015, 0.022, 0.035, 0.95); MB.box(0, (wb + wt) / 2, zc, Wd * 2 - 0.03, wt - wb, len);
      // lit saloon windows and a door per side
      const nw = 4, pitch = len / nw;
      for (let k = 0; k < nw; k++) for (const s of [-1, 1]) { const zz = za + (k + 0.5) * pitch, door = k === 1;
        MB.em = 0.05 + r() * 0.015; MB.c(1, 0.74, 0.42, 0.9); cityGlow(wb - 0.25, wt, 0.06);
        if (door) { MB.box(s * (Wd + 0.004), (sk + 0.3 + wt) / 2, zz, 0.02, wt - sk - 0.3, 1.25); MB.em = 0; MB.cfn = null; MB.c(0.04, 0.045, 0.055, 0.6); MB.box(s * (Wd + 0.012), (sk + 0.3 + wt) / 2, zz, 0.02, wt - sk - 0.3, 0.07); MB.em = 0.9; MB.c(0.2, 1, 0.4, 0.3); MB.box(s * (Wd + 0.014), wt + 0.1, zz, 0.02, 0.05, 0.3); }
        else MB.box(s * (Wd + 0.004), (wb + wt) / 2, zz, 0.02, wt - wb - 0.16, pitch - 0.22);
        MB.em = 0; MB.cfn = null; }
      // roof: rounded shoulders + flat walkway (the landing surface)
      MB.c(0.15, 0.16, 0.18, 0.6); MB.tube([[0, sh, za, Wd, 0.42], [0, sh, zb, Wd, 0.42]], 14, 1, [0, 1, 0]);
      MB.c(0.085, 0.09, 0.10, 0.35); MB.box(0, top - 0.02, zc, 1.5, 0.05, len - 0.3);
      MB.c(0.9, 0.72, 0.1, 0.4); MB.em = 0.12; MB.box(-0.72, top + 0.012, zc, 0.07, 0.02, len - 0.4); MB.box(0.72, top + 0.012, zc, 0.07, 0.02, len - 0.4); MB.em = 0;
      MB.c(0.13, 0.13, 0.14, 0.4); for (let k = 0; k < 6; k++) MB.box(0, top - 0.06, za + 0.6 + k * (len - 1.2) / 5, 2.5, 0.06, 0.07);
      if (lead) { MB.c(0.12, 0.125, 0.14, 0.5); for (let k = 0; k < 2; k++) MB.box(0, top + 0.16, za + 1.6 + k * 2.6, 1.7, 0.36, 1.9); }
      // running gear + bellows to the next section
      MB.c(0.03, 0.03, 0.035, 0.4); MB.box(0, yf - 0.22, zc, 2.1, 0.5, Math.min(2.6, len - 1)); MB.c(0.045, 0.045, 0.05, 0.2); if (!tail) MB.box(0, (yf + sh) / 2 + 0.1, zb + 0.22, Wd * 2 - 0.3, sh - yf, 0.5);
      if (tail) { MB.c(body[0], body[1], body[2], 0.8); MB.box(0, (sk + sh) / 2, zb + 0.28, Wd * 2 - 0.12, sh - sk, 0.56); MB.c(0.015, 0.022, 0.035, 0.95); MB.box(0, (wb + wt) / 2, zb + 0.57, Wd * 2 - 0.5, wt - wb, 0.02);
        MB.em = 1; MB.c(1, 0.05, 0.03, 0.3); for (const x of [-0.95, 0.95]) MB.box(x, 1.55, zb + 0.57, 0.5, 0.07, 0.02); MB.box(0, wt + 0.2, zb + 0.57, 1.2, 0.05, 0.02); MB.em = 0; }
    }
    // nose: raked glass over a short apron
    const z0 = 0.05, z1 = 1.75, ym = 1.72, yt = top - 0.3, zg = z0 + 0.28, W2 = Wd - 0.04;
    MB.c(0.05, 0.055, 0.065, 0.6); MB.box(0, (yf + sk) / 2, (z0 + z1) / 2 + 0.1, Wd * 2 - 0.08, sk - yf, z1 - z0 - 0.2);
    MB.c(body[0], body[1], body[2], 0.8);
    MB.quad([-W2, sk, z0], [W2, sk, z0], [W2, ym, zg], [-W2, ym, zg]);
    MB.quad([-W2, sk, z1], [-W2, sk, z0], [-W2, ym, zg], [-W2, yt, z1]); MB.quad([W2, sk, z0], [W2, sk, z1], [W2, yt, z1], [W2, ym, zg]);
    MB.quad([-W2, sk, z0], [W2, sk, z0], [W2, sk, z1], [-W2, sk, z1]);
    MB.c(0.015, 0.025, 0.04, 0.97); MB.em = 0.02; MB.quad([-W2 + 0.02, ym, zg - 0.012], [W2 - 0.02, ym, zg - 0.012], [W2 - 0.02, yt, z1 - 0.012], [-W2 + 0.02, yt, z1 - 0.012]); MB.em = 0;
    MB.c(body[0], body[1], body[2], 0.8); MB.box(0, (yt + sh + 0.4) / 2, z1 + 0.02, Wd * 2, sh + 0.4 - yt, 0.1);
    const gz = y => zg + (y - ym) / (yt - ym) * (z1 - zg) - 0.03;
    MB.em = 0.75; MB.c(1, 0.6, 0.06, 0.3); MB.box(0, yt - 0.28, gz(yt - 0.28), 1.5, 0.2, 0.02);                              // destination display (a bar of amber LEDs)
    MB.em = 1; MB.c(0.86, 0.94, 1, 0.3); MB.box(0, ym - 0.06, zg - 0.02, Wd * 2 - 0.5, 0.035, 0.02);                          // light bar under the glass
    for (const x of [-0.92, 0.92]) { MB.c(1, 0.97, 0.88, 0.3); MB.box(x, sk + 0.2, z0 + 0.1, 0.34, 0.11, 0.03); }
    MB.em = 0.5; MB.c(teal[0], teal[1], teal[2], 0.7); MB.box(0, sk + 0.08, z0 + 0.9, Wd * 2 - 0.05, 0.05, 1.7); MB.em = 0;
  });
}

// ── scenery props (instanced) ──
function buildCityProps() {
  MB.lod = 0.66;
  // lit window runs on one face of a block. ax 'x': the face at x=f (looking down -x) spanning z c0..c1; ax 'z': the face at z=f (looking up +z) spanning x c0..c1
  const winFace = (r, ax, f, c0, c1, y0, y1, fh, cw, lf, pal) => {
    for (let y = y0; y + fh <= y1 + 0.01; y += fh) { const floorOn = r() < 0.10; let k = c0;
      while (k < c1 - 0.3) { const run = Math.min(c1 - k, cw * (1 + ((r() * 3) | 0)));
        if (floorOn || r() < lf) { const p = pal[(r() * pal.length) | 0]; MB.em = 0.045 + r() * 0.10; MB.c(p[0], p[1], p[2], 0.7); const a0 = k + 0.2, a1 = k + run - 0.2, ya = y + fh * 0.26, yb = y + fh * 0.88; cityGlow(ya - fh * 0.2, yb, 0.1);
          if (ax === 'x') MB.quad([f, ya, a0], [f, ya, a1], [f, yb, a1], [f, yb, a0]); else MB.quad([a0, ya, f], [a1, ya, f], [a1, yb, f], [a0, yb, f]); }
        k += run; } }
    MB.em = 0; MB.cfn = null;
  };
  const WARM = [[1, 0.70, 0.36], [1, 0.82, 0.55], [1, 0.62, 0.28]], COOL = [[0.70, 0.86, 1], [1, 0.92, 0.78], [0.62, 0.82, 1]], MIX = WARM.concat(COOL);
  const glass = (cx, cz, w, d, y0, y1, col) => { MB.c(col[0], col[1], col[2], 0.92); MB.box(cx, (y0 + y1) / 2, cz, w, y1 - y0, d); };
  const faces = (r, cx, cz, w, d, y0, y1, fh, cw, lf, pal) => { winFace(r, 'x', cx - w / 2 - 0.12, cz - d / 2 + 0.6, cz + d / 2 - 0.6, y0, y1, fh, cw, lf, pal); winFace(r, 'z', cz + d / 2 + 0.12, cx - w / 2 + 0.6, cx + w / 2 - 0.6, y0, y1, fh, cw, lf, pal); };
  const beacon = (x, y, z) => { MB.c(0.05, 0.05, 0.06, 0.5); MB.cyl([x, y, z], [x, y + 9, z], 0.22, 0.1, 5); MB.em = 1; MB.c(1, 0.06, 0.03, 0.3); MB.blob(x, y + 9.2, z, 0.5, 0.5, 0.5, 1, 0, 6, 4); MB.em = 0; };
  // slab office tower with a lit crown
  mesh('citytower0', r => { const w = 22, d = 24, h = 84; glass(0, 0, w, d, 0, h, [0.022, 0.030, 0.048]); faces(r, 0, 0, w, d, 6, h - 4, 3.9, 2.7, 0.34, COOL);
    MB.c(0.06, 0.06, 0.07, 0.4); MB.box(0, h + 1.2, 0, w - 3, 2.4, d - 3); MB.em = 0.35; MB.c(0.7, 0.9, 1, 0.3); MB.box(-w / 2 - 0.1, h - 0.9, 0, 0.1, 0.7, d + 0.2); MB.box(0, h - 0.9, d / 2 + 0.1, w + 0.2, 0.7, 0.1); MB.em = 0; beacon(3, h + 2.4, -2); });
  // stepped tower with a spire
  mesh('citytower1', r => { glass(0, 0, 28, 28, 0, 62, [0.030, 0.030, 0.040]); faces(r, 0, 0, 28, 28, 6, 60, 3.9, 2.4, 0.40, WARM);
    glass(0, 0, 19, 19, 62, 104, [0.026, 0.028, 0.040]); faces(r, 0, 0, 19, 19, 63, 102, 3.9, 2.4, 0.36, WARM);
    glass(0, 0, 11, 11, 104, 128, [0.024, 0.026, 0.040]); faces(r, 0, 0, 11, 11, 105, 126, 3.9, 2.4, 0.3, WARM);
    MB.em = 0.35; MB.c(1, 0.75, 0.4, 0.3); for (const [q, y] of [[14, 62], [9.5, 104], [5.5, 128]]) { MB.box(-q - 0.1, y - 0.5, 0, 0.1, 0.6, q * 2 + 0.2); MB.box(0, y - 0.5, q + 0.1, q * 2 + 0.2, 0.6, 0.1); } MB.em = 0;
    MB.c(0.05, 0.05, 0.06, 0.5); MB.cyl([0, 128, 0], [0, 150, 0], 0.9, 0.15, 6); MB.em = 1; MB.c(1, 0.06, 0.03, 0.3); MB.blob(0, 150.4, 0, 0.6, 0.6, 0.6, 1, 0, 6, 4); MB.em = 0; });
  // slim apartment tower: sparse warm windows, balcony lines
  mesh('citytower2', r => { const w = 15, d = 18, h = 58; MB.c(0.075, 0.07, 0.07, 0.2); MB.box(0, h / 2, 0, w, h, d); faces(r, 0, 0, w, d, 4, h - 2, 3.2, 1.8, 0.30, MIX);
    MB.c(0.12, 0.115, 0.11, 0.3); for (let y = 4; y < h - 2; y += 3.2) { MB.box(-w / 2 - 0.35, y + 0.35, 0, 0.7, 0.14, d - 1); }
    MB.c(0.05, 0.05, 0.055, 0.3); MB.box(1, h + 1, 0, 6, 2, 6); });
  // street-front blocks: lit shop windows, awnings, neon
  for (const v of [0, 1]) mesh('cityshop' + v, r => { const w = 13, d = 16.5, h = v ? 13.5 : 10.2, x0 = -w / 2, nb = 3, bay = (d - 1.2) / nb;
    MB.cfn = (X, Y, Z, c) => { const k = 0.75 + 0.25 * smooth(Y / 4); return [c[0] * k, c[1] * k, c[2] * k]; };
    MB.c(v ? 0.15 : 0.13, v ? 0.12 : 0.13, v ? 0.11 : 0.15, 0.15); MB.box(0, h / 2, 0, w, h, d); MB.cfn = null; MB.c(0.06, 0.06, 0.065, 0.3); MB.box(0, h + 0.25, 0, w + 0.5, 0.5, d + 0.5);
    for (let k = 0; k < nb; k++) { const zc = -d / 2 + 0.6 + (k + 0.5) * bay, n = CITY_NEON[(k + v * 2 + ((r() * 2) | 0)) % 5], warm = r() < 0.6;
      MB.em = 0.085 + r() * 0.05; if (warm) MB.c(1, 0.76, 0.44, 0.9); else MB.c(0.74, 0.88, 1, 0.9); cityGlow(-0.6, 3.3, 0.08); MB.box(x0 - 0.02, 1.85, zc, 0.04, 2.9, bay - 0.7); MB.em = 0; MB.cfn = null;
      MB.c(0.04, 0.04, 0.05, 0.6); MB.box(x0 - 0.05, 1.85, zc, 0.06, 2.9, 0.09); MB.box(x0 - 0.05, 2.6, zc, 0.06, 0.07, bay - 0.7); MB.box(x0 - 0.05, 0.35, zc, 0.06, 0.5, bay - 0.7);
      MB.c(n[0] * 0.16 + 0.02, n[1] * 0.16 + 0.02, n[2] * 0.16 + 0.02, 0.3); at(x0 - 0.7, 3.5, zc, 0, -0.32); MB.box(0, 0, 0, 1.6, 0.06, bay - 0.5); mIdent(MB.m);       // awning
      MB.em = 0.42; MB.c(n[0], n[1], n[2], 0.3); MB.box(x0 - 0.1, 4.25, zc, 0.07, 0.24, bay * (0.4 + r() * 0.3)); if (r() < 0.5) MB.box(x0 - 0.1, 4.62, zc - bay * 0.1, 0.07, 0.1, bay * 0.3); MB.em = 0; }
    winFace(r, 'x', x0 - 0.06, -d / 2 + 0.6, d / 2 - 0.6, 5.2, h - 0.6, 3.1, 1.7, 0.42, MIX); winFace(r, 'z', d / 2 + 0.06, x0 + 0.8, w / 2 - 0.8, 1.2, h - 0.6, 3.1, 1.9, 0.3, MIX);
    const n = CITY_NEON[v ? 1 : 0]; MB.c(0.03, 0.03, 0.04, 0.5); MB.box(x0 - 0.75, 7.4, d / 2 - 0.5, 1.1, 4.4, 0.24); MB.em = 0.38; MB.c(n[0], n[1], n[2], 0.3); MB.box(x0 - 0.75, 7.4, d / 2 - 0.37, 0.8, 4.0, 0.03); MB.box(x0 - 1.31, 7.4, d / 2 - 0.5, 0.03, 4.0, 0.16); MB.em = 0; });
  // street lamp: head at +1.3 m, 6.3 m up (matches the uLamp row); a small cool lantern on the promenade side; a banner
  mesh('citylamp', r => { MB.c(0.09, 0.10, 0.12, 0.7); MB.cyl([0, 0, 0], [0, 0.9, 0], 0.16, 0.12, 8); MB.cyl([0, 0.9, 0], [0, 5.6, 0], 0.09, 0.07, 7);
    MB.tube([[0, 5.6, 0, 0.07, 0.07], [0.05, 6.2, 0, 0.06, 0.06], [0.5, 6.52, 0, 0.05, 0.05], [1.2, 6.44, 0, 0.045, 0.045]], 6, 3, [0, 0, 1]);
    MB.box(1.3, 6.38, 0, 0.78, 0.07, 0.3); MB.em = 1; MB.c(1, 0.74, 0.40, 0.2); MB.box(1.3, 6.33, 0, 0.62, 0.03, 0.22); MB.em = 0;
    MB.c(0.09, 0.10, 0.12, 0.7); MB.cyl([0, 4.3, 0], [-0.7, 4.5, 0], 0.04, 0.035, 5); MB.box(-0.8, 4.46, 0, 0.42, 0.06, 0.2); MB.em = 0.9; MB.c(0.8, 0.9, 1, 0.2); MB.box(-0.8, 4.42, 0, 0.34, 0.025, 0.15); MB.em = 0;
    MB.c(0.09, 0.10, 0.12, 0.7); MB.box(0.42, 4.72, 0, 0.8, 0.04, 0.04); MB.em = 0.03; MB.c(0.60, 0.05, 0.24, 0.25); MB.fl = 0.25; MB.box(0.46, 3.92, 0, 0.62, 1.55, 0.02); MB.fl = 0; MB.em = 0; });
  // the elevated tramway, 12 m per piece (z 0 … -12): slab on a pier, parapets with a continuous light line, rails
  mesh('cityway', r => { MB.c(0.21, 0.21, 0.22, 0.3); MB.box(0, 0.74, -6, 3.5, 0.46, 12); MB.c(0.15, 0.15, 0.16, 0.2); MB.box(0, 0.42, -6, 1.3, 0.2, 12); MB.box(0, 0.26, -6, 1.5, 0.52, 1.7);
    for (const s of [-1, 1]) { MB.c(0.23, 0.23, 0.24, 0.35); MB.box(s * 1.68, 1.1, -6, 0.14, 0.28, 12); MB.em = 0.6; MB.c(0.22, 0.85, 1, 0.3); MB.box(s * 1.765, 0.86, -6, 0.02, 0.07, 12); MB.em = 0;
      MB.c(0.42, 0.43, 0.47, 0.95); MB.box(s * 0.75, 1.0, -6, 0.07, 0.07, 12); } });
  // quay edge, 4 m per piece: granite coping, steel balustrade with a light under the handrail
  mesh('cityquay', r => { MB.c(0.25, 0.245, 0.24, 0.35); MB.box(0, 0.08, -2, 0.75, 0.3, 4); MB.c(0.10, 0.11, 0.13, 0.75);
    for (const z of [-0.05, -2]) MB.cyl([-0.12, 0.2, z], [-0.12, 1.14, z], 0.035, 0.03, 5); MB.box(-0.12, 1.15, -2, 0.08, 0.05, 4); MB.box(-0.12, 0.66, -2, 0.03, 0.03, 4); MB.box(-0.12, 0.38, -2, 0.03, 0.03, 4);
    MB.em = 0.5; MB.c(1, 0.8, 0.5, 0.3); MB.box(-0.12, 1.115, -2, 0.035, 0.015, 3.9); MB.em = 0; });
  // course-edge bollard with a light ring
  mesh('citybollard', r => { MB.c(0.08, 0.085, 0.10, 0.7); MB.cyl([0, 0, 0], [0, 0.78, 0], 0.085, 0.085, 8); MB.cyl([0, 0.86, 0], [0, 0.9, 0], 0.09, 0.07, 8, true); MB.em = 1; MB.c(0.75, 0.9, 1, 0.3); MB.cyl([0, 0.78, 0], [0, 0.86, 0], 0.08, 0.08, 8); MB.em = 0; });
  // road paint, 12 m per piece (z 0 … -12): edge lines and two broken lane lines
  mesh('citymark', r => { const y = 0.014, ln = (x, w, za, zb) => MB.quad([x - w / 2, y, za], [x + w / 2, y, za], [x + w / 2, y, zb], [x - w / 2, y, zb]);
    MB.c(0.46, 0.46, 0.44, 0.55); ln(PX0 + 0.14, 0.15, 0, -12); ln(PX1 - 0.14, 0.15, 0, -12); for (const x of [-2.63, 1.13]) { ln(x, 0.13, -1, -4.2); ln(x, 0.13, -7, -10.2); } });
  // street tree wound with fairy lights, an uplight at the foot
  mesh('citytree', r => { MB.c(0.08, 0.06, 0.045, 0.1); MB.tube([[0, 0, 0, 0.24, 0.24], [0.05, 1.6, 0, 0.17, 0.17], [-0.04, 3.2, 0, 0.14, 0.14], [0, 4.3, 0, 0.05, 0.05]], 7, 2, [0, 0, 1]);
    MB.c(0.14, 0.14, 0.15, 0.4); MB.box(0, 0.03, 0, 1.5, 0.06, 1.5); MB.em = 1; MB.c(18, 7, 10, 0.3); MB.box(0.45, 0.08, 0.3, 0.14, 0.05, 0.14); MB.em = 0;
    const B = [[0, 4.7, 0, 2.2, 1.6], [1.2, 4.0, 0.5, 1.4, 1.1], [-1.1, 4.1, -0.4, 1.5, 1.1], [0.2, 5.6, -0.2, 1.4, 1.0]];
    B.forEach((b, i) => { MB.c(1, 1, 1, 0.14); MB.fl = 0.5; MB.cfn = (X, Y, Z, c) => { const k = 0.9 - 0.45 * smooth((Y - 3) / 3); return [c[0] * k, c[1] * k, c[2] * k]; }; MB.blob(b[0], b[1], b[2], b[3], b[4], b[3], i * 3 + 1, 0.35, 10, 6); }); MB.cfn = null;
    MB.em = 1; for (let k = 0; k < 46; k++) { const b = B[k % 4], th = r() * 6.283, ph = (r() - 0.35) * 1.6, x = b[0] + Math.cos(th) * Math.cos(ph) * b[3] * 1.02, y = b[1] + Math.sin(ph) * b[4] * 1.02, z = b[2] + Math.sin(th) * Math.cos(ph) * b[3] * 1.02, s = 0.05;
      MB.c(26, 8.2, 10, 0.3); MB.fl = 0.5; MB.quad([x - s, y - s, z], [x + s, y - s, z], [x + s, y + s, z], [x - s, y + s, z]); MB.quad([x, y - s, z - s], [x, y - s, z + s], [x, y + s, z + s], [x, y + s, z - s]); }
    MB.em = 0; MB.fl = 0; });
  // moored launch with cabin lights (sits on the water)
  mesh('cityboat', r => { MB.c(0.5, 0.5, 0.52, 0.6); MB.tube([[0, 0.25, -5.5, 0.05, 0.3], [0, 0.2, -3.5, 1.4, 0.75], [0, 0.2, 0, 1.75, 0.8], [0, 0.2, 4.2, 1.6, 0.75], [0, 0.25, 4.6, 0.6, 0.5]], 10, 3, [0, 1, 0]);
    MB.c(0.62, 0.62, 0.64, 0.5); MB.box(0, 1.35, 0.6, 2.3, 1.1, 4.6); MB.c(0.04, 0.04, 0.05, 0.5); MB.box(0, 1.95, 0.6, 2.5, 0.1, 4.9);
    MB.em = 0.12; MB.c(1, 0.82, 0.5, 0.9); for (const s of [-1, 1]) MB.box(s * 1.16, 1.4, 0.6, 0.02, 0.5, 4.0); MB.box(0, 1.4, -1.71, 1.9, 0.5, 0.02); MB.em = 0;
    MB.c(0.3, 0.3, 0.32, 0.5); MB.cyl([0, 2, 1.5], [0, 4.6, 1.5], 0.04, 0.03, 4); MB.em = 1; MB.c(1, 1, 1, 0.3); MB.blob(0, 4.7, 1.5, 0.1, 0.1, 0.1, 1, 0, 5, 3); MB.c(0.1, 1, 0.3, 0.3); MB.blob(1.2, 2.1, -1.5, 0.07, 0.07, 0.07, 1, 0, 5, 3); MB.c(1, 0.06, 0.04, 0.3); MB.blob(-1.2, 2.1, -1.5, 0.07, 0.07, 0.07, 1, 0, 5, 3); MB.em = 0; });
  mesh('citybench', r => { MB.c(0.10, 0.105, 0.12, 0.6); for (const z of [-0.8, 0.8]) { MB.box(0, 0.22, z, 0.5, 0.44, 0.07); MB.box(-0.24, 0.66, z, 0.06, 0.5, 0.07); } MB.c(0.30, 0.20, 0.11, 0.3); for (let k = 0; k < 4; k++) MB.box(-0.16 + k * 0.13, 0.46, 0, 0.11, 0.04, 1.9); for (let k = 0; k < 3; k++) MB.box(-0.25, 0.62 + k * 0.13, 0, 0.035, 0.1, 1.9); });
  MB.lod = 1;
}
function buildCity() { buildCityObstacles(); buildCityTram(); buildCityProps(); }

// ── scenery placement: same contract as the per-stage blocks of initProps() in 70_render.js ──
// add(name, x, z, rot, scaleXZ, scaleY, tint, sway, y) · r = seeded rng · z0 > z1 = the stage's z range
function cityProps(add, r, z0, z1) {
  const W1 = [1, 1, 1], len = z0 - z1, QX = -10.9;
  for (let z = z0; z > z1; z -= 12) { add('cityway', TRAINX, z, 0, 1, 1, W1, 0, 0.0); add('citymark', 0, z, 0, 1, 1, W1, 0, 0.0); }
  for (let z = z0; z > z1; z -= 4) add('cityquay', QX, z, 0, 1, 1, W1, 0, 0.0);
  for (let k = Math.ceil(z1 / 24); k * 24 + 12 < z0; k++) { const z = k * 24 + 12; add('citylamp', -8.3, z, 0, 1, 1, W1, 1, -0.02); if ((k & 1) === 0) add('citybench', QX + 1.1, z - 12, 0, 1, 1, W1, 0, -0.01); }
  for (let z = z0 - 2; z > z1; z -= 8) { add('citybollard', PX0 - 0.5, z, 0, 1, 1, W1, 0, -0.01); add('citybollard', PX1 + 0.5, z - 4, 0, 1, 1, W1, 0, -0.01); }
  for (let z = z0 - 9; z > z1; z -= 16) { const sc = 0.85 + r() * 0.35; add('citytree', 13.4 + (r() - 0.5) * 0.6, z + (r() - 0.5) * 2, r() * 6.3, sc, sc, jit([0.028, 0.068, 0.034], r, 0.4), 1, -0.02); }
  // street-front blocks (facades at x≈19.5), with the odd side street
  for (let z = z0 + 6; z > z1 - 20;) { if (r() < 0.14) { z -= 9; continue; } const v = r() < 0.5 ? 0 : 1; add('cityshop' + v, 26, z - 8.25, 0, 1, 0.9 + r() * 0.45, jit([1, 1, 1], r, 0.25), 0, -0.05); z -= 16.7; }
  // towers behind, two ranks
  for (let z = z0; z > z1 - 60; z -= 24 + r() * 16) { const t = (r() * 3) | 0, s = 0.7 + r() * 0.45; add('citytower' + t, 48 + r() * 12, z, 0, s, s * (0.7 + r() * 0.6), jit([1, 1, 1], r, 0.2), 0, -0.1); }
  for (let z = z0; z > z1 - 60; z -= 34 + r() * 26) { const t = (r() * 2) | 0, s = 1.0 + r() * 0.5; add('citytower' + t, 88 + r() * 40, z, 0, s, s * (0.9 + r() * 0.7), jit([1, 1, 1], r, 0.2), 0, -0.1); }
  // launches moored off the quay
  for (let z = z0 - 30; z > z1; z -= 55 + r() * 70) { const s = 0.8 + r() * 0.5; add('cityboat', -17 - r() * 16, z, (r() - 0.5) * 0.5, s, s, jit([1, 1, 1], r, 0.3), 0, CITY_BIO.waterY - 0.18); }
}

// ── fireworks over the bay towards the finish (additive particles; call once per frame while in the city stage) ──
// f = fraction of the way through the stage (0…1); camZ = camera z in metres
const cityFw = { t: 0, q: [] };
function cityFx(dt, f, camZ) {
  const F = cityFw;
  // shells launched earlier burst here
  for (let i = F.q.length - 1; i >= 0; i--) { const s = F.q[i]; s.t -= dt; if (s.t > 0) continue; F.q.splice(i, 1);
    const n = s.n, c = s.c, c2 = s.c2; for (let k = 0; k < n; k++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.2832, q = Math.sqrt(1 - u * u), v = s.v * (s.ring ? 1 : 0.55 + Math.random() * 0.5);
      part3(1, s.x, s.y, s.z, Math.cos(a) * q * v, u * v + 3, Math.sin(a) * q * v * 0.5, 1.5 + Math.random() * 0.8, s.sz * (0.8 + Math.random() * 0.4), k % 4 === 0 ? c2 : c, 1, 6.5, 0); } }
  if (f < 0.56 || f > 0.985) return;
  F.t -= dt; if (F.t > 0) return; F.t = 0.45 + Math.random() * 0.75;
  const z = camZ - 300 - Math.random() * 160, x = -10 - Math.random() * 62, y = 50 + Math.random() * 46, c = CITY_NEON[(Math.random() * 5) | 0];
  part3(1, x, y - 34, z, (Math.random() - 0.5) * 2, 34, 0, 1.0, 1.1, [1, 0.8, 0.5], 0.9, 0, 0);                     // the rising shell
  F.q.push({ t: 0.98, x, y, z, v: 20 + Math.random() * 11, n: 46, ring: Math.random() < 0.3, sz: 2.7 + Math.random() * 1.0, c, c2: Math.random() < 0.5 ? [1, 0.95, 0.8] : CITY_NEON[(Math.random() * 5) | 0] });
}
