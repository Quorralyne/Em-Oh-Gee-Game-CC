// ───────────────────────── venue: starting gate, grandstands + crowd, finish arch, furlong posts ─────────────────────────
// Self-contained. Entry points (see wiring notes at the bottom of this file):
//   buildVenue()            – meshes, call between buildProps() and uploadGeo()
//   venueInit()             – programs + instance buffers, call after initProps()
//   venueDraw(pass, dt)     – pass 0 lit (before the instanced scenery), pass 1 planar shadows (before PR.shInst)
//   venuePlace(styles)      – (re)place everything; styles = look per stage, default [0,1,2,3]; 4 = neutral (race 2)
// Looks: 0 weathered desert timber · 1 alpine wood · 2 white beach pavilion · 3 wrought iron + lamps · 4 neutral racecourse
const VEN = { ok: false, styles: [0, 1, 2, 3, 1, 0, 3, 4], sides: [0, 0, 0, 0, 0, [1], [1], []], // look per absolute stage; sides the stands go on where the look's own would put them in water / lava / on the tram way
  inst: [], crowd: null, digs: [], goT: 9, startFx: 0, finT: 0, prevX: 0, cheer: 0.4, flT: 0,
  sx: [LANE[0], LANE[1], LANE[2], LANE[3], LANE[4], 0], sz: [0, 0, 0, 0, 0, 0], sn: [3, 5, 2, 6, 1, 4], startZ: 0, finZ: -TOTAL * SXM, kS: 0, kF: 3,
  ptsS: new Float32Array(0), ptsF: new Float32Array(0), prStat: null, prCrowd: null };
for (let i = 0; i < 5; i++) VEN.sz[i] = -(50 + i * 52) * SXM - 1.75; VEN.sz[5] = -1.75;
const VST = [ // wood/metal, dark, roof, pad/accent, deck, plinth, flag A, flag B, gloss, sides the stands go on
  { a: [0.36, 0.27, 0.18], d: [0.22, 0.15, 0.10], roof: [0.40, 0.23, 0.15], pad: [0.55, 0.17, 0.08], deck: [0.42, 0.33, 0.23], pl: [0.33, 0.24, 0.16], fa: [0.75, 0.10, 0.06], fb: [0.95, 0.70, 0.12], gl: 0.06, sides: [-1, 1] },
  { a: [0.44, 0.27, 0.13], d: [0.19, 0.11, 0.06], roof: [0.09, 0.19, 0.11], pad: [0.55, 0.06, 0.05], deck: [0.47, 0.31, 0.17], pl: [0.33, 0.32, 0.30], fa: [0.70, 0.05, 0.05], fb: [0.92, 0.92, 0.90], gl: 0.12, sides: [1] },
  { a: [0.86, 0.86, 0.82], d: [0.70, 0.72, 0.70], roof: [0.08, 0.50, 0.55], pad: [0.06, 0.48, 0.55], deck: [0.62, 0.55, 0.42], pl: [0.80, 0.80, 0.76], fa: [0.06, 0.55, 0.62], fb: [0.98, 0.80, 0.15], gl: 0.35, sides: [1] },
  { a: [0.045, 0.06, 0.06], d: [0.03, 0.035, 0.04], roof: [0.07, 0.08, 0.09], pad: [0.30, 0.04, 0.07], deck: [0.20, 0.15, 0.11], pl: [0.26, 0.11, 0.08], fa: [0.40, 0.04, 0.08], fb: [0.90, 0.84, 0.66], gl: 0.6, sides: [-1] },
  { a: [0.84, 0.84, 0.82], d: [0.05, 0.19, 0.10], roof: [0.22, 0.24, 0.27], pad: [0.05, 0.22, 0.11], deck: [0.40, 0.36, 0.30], pl: [0.50, 0.50, 0.48], fa: [0.05, 0.25, 0.60], fb: [0.95, 0.78, 0.15], gl: 0.3, sides: [-1] }
];
const VBRASS = [0.62, 0.43, 0.12], VLAMP = [1, 0.72, 0.36], VWHITE = [1, 1, 1];

// ── meshes ──
function buildVenue() {
  const lod0 = MB.lod; MB.lod = 1;
  const C = (c, g) => MB.c(c[0], c[1], c[2], g === undefined ? 0.1 : g);
  // cloth in the XY plane: fl = wave weight (see the venue vertex shader), per-cell colour
  const cloth = (x0, y0, z, w, h, nu, nv, colFn, wFn, em) => {
    const P = (i, j) => { const u = i / nu, v = j / nv; MB.fl = wFn(u, v); MB.v(x0 + u * w, y0 + v * h, z, 0, 0, 1); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const c = colFn(i, j); MB.col = c; MB.gl = 0.15; MB.em = em ? em(i, j) : 0; P(i, j); P(i + 1, j); P(i + 1, j + 1); P(i, j); P(i + 1, j + 1); P(i, j + 1); }
    MB.fl = 0; MB.em = 0;
  };
  const flag = (x, y, z, w, h, A, B) => cloth(x, y, z, w, h, 6, 3, (i, j) => j === 1 ? B : A, (u, v) => u);
  const lampGlobe = (x, y, z, r) => { MB.em = 1; C(VLAMP, 0.2); MB.blob(x, y, z, r, r * 1.15, r, 1, 0, 7, 4); MB.em = 0; };
  // seven-segment numerals 1..6 (stall numbers, furlong posts): 0.5 tall, centred, facing +z
  const SEG = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc' };
  for (let n = 1; n <= 6; n++) mesh('vdig' + n, r => { MB.em = 0.3; MB.c(0.95, 0.95, 0.9, 0.3); const s = SEG[n], t = 0.075, w = 0.26, h = 0.5;
    const seg = { a: [0, h / 2, w, t], d: [0, -h / 2, w, t], g: [0, 0, w, t], b: [w / 2, h / 4, t, h / 2], c: [w / 2, -h / 4, t, h / 2], f: [-w / 2, h / 4, t, h / 2], e: [-w / 2, -h / 4, t, h / 2] };
    for (const ch of s) { const q = seg[ch]; MB.box(q[0], q[1], 0, q[2] + (q[2] > q[3] ? t : 0), q[3] + (q[3] > q[2] ? t : 0), 0.03); } MB.em = 0; });
  // spectators: ~1.7 m, facing +z, feet at y 0. ext.x = 2 marks colours the per-instance tint must leave alone (skin, hair, trousers)
  const SKIN = [[0.62, 0.40, 0.28], [0.50, 0.30, 0.19], [0.30, 0.17, 0.10], [0.70, 0.48, 0.36]], HAIR = [[0.05, 0.035, 0.03], [0.20, 0.11, 0.05], [0.55, 0.40, 0.16], [0.10, 0.08, 0.07]], TRS = [[0.06, 0.07, 0.11], [0.16, 0.13, 0.10], [0.10, 0.10, 0.10], [0.20, 0.20, 0.24]];
  for (let k = 0; k < 4; k++) mesh('vfig' + k, r => {
    MB.em = 2; C(TRS[k], 0.05); MB.box(0, 0.42, 0, 0.34, 0.84, 0.2);
    C(SKIN[k], 0.15); MB.blob(0, 1.57, 0, 0.105, 0.125, 0.11, 1, 0, 5, 3);
    if (k === 2) { MB.c(0.75, 0.66, 0.45, 0.1); MB.box(0, 1.68, 0, 0.36, 0.025, 0.36); MB.box(0, 1.72, 0, 0.2, 0.09, 0.2); } // straw hat
    else { C(HAIR[k], 0.2); MB.box(0, 1.665, -0.02, 0.2, 0.08, 0.2); if (k === 1) MB.box(0, 1.52, -0.09, 0.2, 0.26, 0.05); }
    MB.em = 0; MB.c(1, 1, 1, 0.08); MB.box(0, 1.12, 0, 0.44, 0.58, 0.24);
    const arm = (s, up) => { MB.em = 0; MB.c(1, 1, 1, 0.08);
      if (up) { at(s * 0.25, 1.36, 0, 0, -s * 0.42); MB.fl = 0.4; MB.box(0, 0.28, 0, 0.1, 0.56, 0.1); MB.em = 2; C(SKIN[k], 0.15); MB.fl = 1; MB.box(0, 0.63, 0, 0.09, 0.14, 0.09); }
      else { at(s * 0.27, 1.38, 0.02, 0, s * 0.1); MB.fl = 0.15; MB.box(0, -0.3, 0, 0.1, 0.6, 0.11); MB.em = 2; C(SKIN[k], 0.15); MB.box(0, -0.66, 0, 0.08, 0.12, 0.08); }
      mIdent(MB.m); MB.fl = 0; MB.em = 0; };
    arm(-1, k === 0 || k === 3); arm(1, k === 0 || k === 1);
  });
  mesh('vline', r => { const nx = 26, w = (PX1 - PX0) / nx; for (let i = 0; i < nx; i++) for (let j = 0; j < 3; j++) { const b = (i + j) & 1; MB.c(b ? 0.03 : 0.9, b ? 0.03 : 0.9, b ? 0.03 : 0.88, 0.1); const x0 = PX0 + i * w, z0 = -0.6 + j * 0.4; MB.quad([x0, 0.02, z0 + 0.4], [x0 + w, 0.02, z0 + 0.4], [x0 + w, 0.02, z0], [x0, 0.02, z0]); } });
  VST.forEach((S, k) => {
    const iron = k === 3, white = k === 2 || k === 4, G = S.gl;
    const post = (x, z, y0, y1, w) => { if (k === 0 || iron) MB.cyl([x, y0, z], [x, y1, z], w * 0.56, w * 0.5, 6); else MB.box(x, (y0 + y1) / 2, z, w, y1 - y0, w); };
    // ── one starting stall: door plane at z 0, the horse stands behind it (+z); 1.5 m wide ──
    mesh('vstall' + k, r => {
      C(S.a, G); for (const s of [-1, 1]) { post(s * 0.75, 0.04, 0, 3.05, 0.09); post(s * 0.75, 2.9, 0, 3.05, 0.09); MB.box(s * 0.75, 3.0, 1.47, 0.07, 0.07, 2.95); MB.box(s * 0.75, 0.42, 1.47, 0.05, 0.06, 2.86); MB.box(s * 0.75, 1.62, 1.47, 0.05, 0.06, 2.86); }
      MB.box(0, 3.0, 0.04, 1.5, 0.08, 0.08); MB.box(0, 3.0, 2.9, 1.5, 0.07, 0.07);
      C(S.pad, 0.25); for (const s of [-1, 1]) MB.box(s * 0.72, 1.02, 1.45, 0.07, 0.95, 2.6); // padded partitions
      C(S.d, 0.3); MB.box(0, 3.36, 0.04, 0.6, 0.64, 0.06); // number board
      if (iron) { C(VBRASS, 0.8); for (const s of [-1, 1]) for (const z of [0.04, 2.9]) MB.blob(s * 0.75, 3.1, z, 0.07, 0.07, 0.07, 1, 0, 6, 4); lampGlobe(0, 3.8, 0.04, 0.1); }
      if (k === 1) { C(S.d, 0.1); MB.quad([-0.4, 3.68, 0.1], [0.4, 3.68, 0.1], [0, 3.9, 0.1], [0, 3.9, 0.1]); }
      if (k === 0) { C(S.d, 0.05); MB.cyl([-0.75, 2.2, 0.04], [-0.3, 3.0, 0.04], 0.03, 0.03, 4); MB.cyl([0.75, 2.2, 0.04], [0.3, 3.0, 0.04], 0.03, 0.03, 4); }
    });
    // ── one door leaf: hinge on the y axis, leaf along +x, an open tubular frame (the rider sees the track through it) ──
    mesh('vdoor' + k, r => { C(white ? S.d : S.a, G + 0.1);
      MB.box(0.36, 1.5, 0, 0.72, 0.045, 0.045); MB.box(0.36, 0.5, 0, 0.72, 0.045, 0.045); MB.box(0.03, 1.0, 0, 0.045, 1.0, 0.045); MB.box(0.7, 1.0, 0, 0.045, 1.0, 0.045);
      MB.cyl([0.05, 0.52, 0], [0.68, 1.0, 0], 0.016, 0.016, 4); MB.cyl([0.05, 1.48, 0], [0.68, 1.0, 0], 0.016, 0.016, 4);
      C(S.pad, 0.3); MB.box(0.62, 1.0, -0.05, 0.16, 0.34, 0.09); });
    // ── furlong / distance post: board faces +z (towards the oncoming field); numeral is drawn separately at y 2.62 ──
    mesh('vpost' + k, r => {
      if (k === 0) { C(S.a, G); MB.cyl([0, -0.3, 0], [0.04, 3.05, 0], 0.08, 0.065, 6); C(S.d, G); MB.box(0, 2.62, 0.05, 0.78, 0.82, 0.06); C(S.pad, 0.1); MB.box(0, 2.16, 0.06, 0.78, 0.07, 0.06); MB.box(0, 3.06, 0.06, 0.78, 0.07, 0.06); }
      else if (k === 1) { C(S.a, G); MB.box(0, 1.4, 0, 0.14, 3.4, 0.14); C(S.d, G); MB.box(0, 2.62, 0.06, 0.8, 0.84, 0.07); C(S.roof, 0.1); MB.quad([-0.6, 3.05, 0.2], [0, 3.42, 0.2], [0, 3.42, -0.14], [-0.6, 3.05, -0.14]); MB.quad([0, 3.42, 0.2], [0.6, 3.05, 0.2], [0.6, 3.05, -0.14], [0, 3.42, -0.14]); }
      else if (iron) { C(S.a, G); MB.cyl([0, -0.3, 0], [0, 3.2, 0], 0.055, 0.045, 6); C(VBRASS, 0.8); MB.cyl([0, 0.9, 0], [0, 0.98, 0], 0.075, 0.075, 6); MB.cyl([0, 2.08, 0], [0, 2.14, 0], 0.07, 0.07, 6); C(S.d, 0.6); MB.box(0, 2.62, 0.05, 0.74, 0.86, 0.05); C(VBRASS, 0.8); MB.box(0, 3.07, 0.05, 0.8, 0.04, 0.07); MB.box(0, 2.17, 0.05, 0.8, 0.04, 0.07); lampGlobe(0, 3.36, 0, 0.11); }
      else { C(S.a, G); MB.cyl([0, -0.3, 0], [0, 2.2, 0], 0.06, 0.055, 6); for (let j = 0; j < 3; j++) { C(S.fa, 0.3); MB.cyl([0, 0.3 + j * 0.6, 0], [0, 0.6 + j * 0.6, 0], 0.066, 0.064, 6); } C(k === 2 ? S.pad : [0.6, 0.06, 0.05], 0.4); MB.cyl([0, 2.62, 0], [0, 2.62, 0.07], 0.5, 0.5, 14, true); C(S.a, G); MB.cyl([0, 2.62, -0.02], [0, 2.62, 0.02], 0.54, 0.54, 14); }
    });
    // ── grandstand section: front edge at x 0 facing +x, 8 m along z, four standing tiers under a roof; skirt reaches below ground ──
    mesh('vstand' + k, r => {
      C(S.pl, iron ? 0.15 : G); MB.box(-3.0, -1.6, 0, 6.0, 4.0, 8.0);
      if (iron) { C([0.19, 0.08, 0.06], 0.1); for (let j = 0; j < 3; j++) MB.box(0.012, 0.06 - j * 0.14 + 0.2, 0, 0.02, 0.02, 8.0); }
      else if (!white) { C(S.d, G); for (let j = 0; j < 5; j++) MB.box(0.012, 0.34 - j * 0.22, 0, 0.02, 0.025, 8.0); }
      for (let t = 0; t < 4; t++) { MB.col = jit(S.deck, r, 0.12); MB.gl = 0.08; const top = 0.4 + t * 0.55; MB.box(-0.6 - t * 1.2, top / 2 + 0.2, 0, 1.2, top - 0.4 + 0.02, 8.0); if (t) { C(S.d, G); MB.box(-t * 1.2 + 0.01, top - 0.27, 0, 0.03, 0.55, 8.0); } }
      C(k === 2 ? S.a : S.d, G); MB.box(-5.1, 3.0, 0, 0.14, 5.3, 8.0); // back wall
      for (const z of [-3.9, 3.9]) { C(S.a, G); post(-0.1, z, 0.4, 5.25, 0.14); post(-4.95, z, 0.4, 5.6, 0.12); if (iron) { C(VBRASS, 0.8); MB.cyl([-0.1, 4.3, z], [-0.1, 4.38, z], 0.1, 0.1, 6); C(S.a, G); MB.cyl([-0.1, 4.4, z], [-0.1, 5.2, z + (z < 0 ? 0.8 : -0.8)], 0.025, 0.025, 4); } else if (k < 2) { C(S.a, G); MB.cyl([-0.1, 4.3, z], [-0.1, 5.15, z + (z < 0 ? 0.9 : -0.9)], 0.05, 0.05, 4); } }
      // roof (rises to the front), fascia
      at(-2.3, 5.45, 0, 0, -0.07); C(S.roof, k === 3 ? 0.5 : 0.2); MB.box(0, 0, 0, 6.6, 0.1, 8.3);
      if (k === 2 || k === 4) { for (let j = 0; j < 8; j++) if (j & 1) { MB.c(0.9, 0.9, 0.86, 0.2); MB.box(0, 0.012, -3.63 + j * 1.0375, 6.62, 0.1, 1.0375); } } // awning stripes
      if (k === 0) { for (let j = 0; j < 14; j++) { MB.col = jit(S.roof, r, 0.35); MB.gl = 0.3; MB.box(0, 0.03, -3.86 + j * 0.594, 6.62, 0.07, 0.3); } }
      if (iron) { C(S.a, G); for (let j = 0; j < 9; j++) MB.box(0, 0.07, -4 + j, 6.64, 0.07, 0.06); }
      mIdent(MB.m);
      C(k === 2 ? S.pad : S.a, G); MB.box(0.98, 5.57, 0, 0.06, 0.26, 8.3);
      // bunting along the front edge of the roof (sways a little: instanced sway)
      for (let j = 0; j < 16; j++) { MB.col = j & 1 ? S.fb : S.fa; MB.gl = 0.15; const z0 = -4 + j * 0.5; MB.fl = 0; MB.v(1.02, 5.44, z0, 1, 0, 0); MB.v(1.02, 5.44, z0 + 0.5, 1, 0, 0); MB.fl = 0.5; MB.v(1.02, 5.02, z0 + 0.25, 1, 0, 0); } MB.fl = 0;
      // front fence
      C(S.a, G); MB.box(-0.04, 1.42, 0, 0.07, 0.06, 8.0); MB.box(-0.04, 0.52, 0, 0.05, 0.05, 8.0);
      const nb = iron ? 40 : white ? 26 : 10; for (let j = 0; j <= nb; j++) { const z = -3.98 + j * 7.96 / nb; if (iron) MB.box(-0.04, 0.95, z, 0.018, 0.9, 0.018); else if (white) MB.box(-0.04, 0.95, z, 0.03, 0.9, 0.09); else MB.box(-0.04, 0.95, z, 0.07, 0.9, 0.07); }
      if (k < 2) { C(S.a, G); MB.cyl([-0.04, 0.55, -3.9], [-0.04, 1.4, 3.9], 0.03, 0.03, 4); }
      if (k === 1) { for (let j = 0; j < 4; j++) { const z = -3 + j * 2; C(S.d, 0.1); MB.box(0.1, 1.3, z, 0.22, 0.18, 1.3); for (let q = 0; q < 5; q++) { MB.col = q & 1 ? [0.75, 0.05, 0.08] : [0.9, 0.3, 0.45]; MB.gl = 0.2; MB.blob(0.1, 1.45, z - 0.5 + q * 0.25, 0.13, 0.1, 0.14, q + j, 0.4, 5, 3); } } }
      if (iron) for (const z of [-2.6, 0, 2.6]) { C(S.a, G); MB.cyl([0.8, 5.5, z], [0.8, 5.0, z], 0.015, 0.015, 4); lampGlobe(0.8, 4.88, z, 0.13); }
      if (k === 2) { C(S.pad, 0.3); MB.box(0.012, 0.9 - 0.62, 0, 0.02, 0.1, 8.0); }
    });
    // ── finish: twin towers, checkered banner (waves), flags, winning post. Origin on the line, towers outside the rails ──
    mesh('varch' + k, r => {
      const xL = PX0 - 1.05, xR = PX1 + 1.0, H = 6.9;
      for (const x of [xL, xR]) {
        if (k === 0) { C(S.a, G); for (const dz of [-0.3, 0.3]) MB.cyl([x, -0.3, dz], [x, H, dz * 0.4], 0.13, 0.1, 7); C(S.d, G); for (let j = 0; j < 4; j++) MB.cyl([x, 0.8 + j * 1.4, (j & 1 ? 1 : -1) * 0.26], [x, 2.0 + j * 1.4, (j & 1 ? -1 : 1) * 0.2], 0.04, 0.04, 4); }
        else if (k === 1) { C(S.a, G); MB.box(x, H / 2, 0, 0.34, H, 0.34); C(S.d, G); MB.box(x, 0.5, 0, 0.46, 1.0, 0.46); C(S.roof, 0.15); MB.quad([x - 0.5, H, 0.45], [x, H + 0.5, 0.45], [x, H + 0.5, -0.45], [x - 0.5, H, -0.45]); MB.quad([x, H + 0.5, 0.45], [x + 0.5, H, 0.45], [x + 0.5, H, -0.45], [x, H + 0.5, -0.45]); }
        else if (iron) { C(S.a, G); MB.cyl([x, -0.2, 0], [x, 1.1, 0], 0.2, 0.16, 8); MB.cyl([x, 1.1, 0], [x, H, 0], 0.1, 0.08, 8); C(VBRASS, 0.8); for (const y of [1.1, 3.4, 4.8, H]) MB.cyl([x, y, 0], [x, y + 0.09, 0], 0.14, 0.14, 8);
          for (const dz of [-0.55, 0.55]) { C(S.a, G); MB.cyl([x, 4.2, 0], [x, 4.5, dz], 0.022, 0.022, 4); lampGlobe(x, 4.36, dz, 0.15); } }
        else { C(S.a, G); for (const dx of [-0.2, 0.2]) for (const dz of [-0.2, 0.2]) MB.box(x + dx, H / 2, dz, 0.07, H, 0.07); for (let j = 0; j < 9; j++) MB.box(x, 0.4 + j * 0.8, 0, 0.47, 0.05, 0.47); if (k === 2) { C(S.pad, 0.3); MB.box(x, H + 0.06, 0, 0.6, 0.12, 0.6); } }
        C(S.a, G); MB.cyl([x, H, 0], [x, H + 1.75, 0], 0.035, 0.025, 5); C(VBRASS, 0.8); MB.blob(x, H + 1.78, 0, 0.06, 0.06, 0.06, 1, 0, 5, 3);
        flag(x + 0.03, H + 0.85, 0, 1.35, 0.84, S.fa, S.fb);
      }
      const W = xR - xL;
      if (k === 0) { C(S.a, G); MB.cyl([xL - 0.5, 6.62, 0], [xR + 0.5, 6.62, 0], 0.12, 0.11, 7, true); MB.cyl([xL, 4.86, 0], [xR, 4.86, 0], 0.06, 0.06, 5); }
      else if (iron) { C(S.a, G); MB.box(PXC - 0.02, 6.6, 0, W, 0.09, 0.09); MB.box(PXC - 0.02, 4.86, 0, W, 0.07, 0.07);
        for (let j = 0; j < 12; j++) { const u0 = j / 12, u1 = (j + 1) / 12, yy = u => 6.65 + Math.sin(u * Math.PI) * 0.75; MB.cyl([xL + u0 * W, yy(u0), 0], [xL + u1 * W, yy(u1), 0], 0.035, 0.035, 5); if (j) MB.cyl([xL + u0 * W, 6.62, 0], [xL + u0 * W, yy(u0), 0], 0.015, 0.015, 4); }
        C(VBRASS, 0.8); MB.blob(PXC, 7.5, 0, 0.12, 0.12, 0.12, 1, 0, 6, 4); for (const u of [0.25, 0.5, 0.75]) lampGlobe(xL + u * W, 4.66, 0, 0.13); }
      else { C(k === 1 ? S.d : S.a, G); MB.box(PXC - 0.02, 6.6, 0, W + (k === 1 ? 1.2 : 0), k === 1 ? 0.24 : 0.1, k === 1 ? 0.24 : 0.1); MB.box(PXC - 0.02, 4.86, 0, W, 0.08, 0.08); }
      // checkered banner between the beams: pinned at both ends, the belly ripples
      const nc = 30; cloth(xL + 0.12, 4.95, 0.0, W - 0.24, 1.56, nc, 4, (i, j) => (i + j) & 1 ? [0.02, 0.02, 0.02] : [0.95, 0.95, 0.93], (u, v) => 0.3 * Math.sin(u * Math.PI) * (1 - 0.6 * Math.abs(v - 0.5) * 2), (i, j) => (i + j) & 1 ? 0 : (iron ? 0.11 : 0.05));
      // pennant string under the lower beam
      for (let j = 0; j < 22; j++) { MB.col = j % 3 === 0 ? S.fa : j % 3 === 1 ? S.fb : [0.92, 0.92, 0.9]; MB.gl = 0.15; const x0 = xL + 0.3 + j * (W - 0.6) / 22, w = (W - 0.6) / 22; MB.fl = 0.05; MB.v(x0, 4.82, 0, 0, 0, 1); MB.v(x0 + w, 4.82, 0, 0, 0, 1); MB.fl = 0.5; MB.v(x0 + w / 2, 4.36, 0, 0, 0, 1); } MB.fl = 0;
      // winning post: striped pole + red disc with a white centre, inside the left rail line
      const wx = PX0 - 0.28; for (let j = 0; j < 6; j++) { MB.c(j & 1 ? 0.9 : 0.65, j & 1 ? 0.9 : 0.04, j & 1 ? 0.88 : 0.04, 0.4); MB.cyl([wx, j * 0.5 - (j ? 0 : 0.2), 0.75], [wx, j * 0.5 + 0.5, 0.75], 0.05, 0.05, 6); }
      MB.c(0.65, 0.04, 0.04, 0.4); MB.cyl([wx, 3.4, 0.72], [wx, 3.4, 0.78], 0.42, 0.42, 14, true); MB.c(0.92, 0.92, 0.9, 0.4); MB.cyl([wx, 3.4, 0.69], [wx, 3.4, 0.81], 0.2, 0.2, 10, true);
    });
  });
  MB.lod = lod0;
}

// ── programs: the lit shader with (a) cloth that waves, (b) an instanced crowd that bobs and cheers ──
function venuePrograms() {
  const vStat = `uniform mat4 uM; uniform vec3 uTint; uniform float uTime;
#define WORLD float w=aE.y; float ph=uTime*6.5-aP.x*2.6+aP.y*1.1; vec3 q=aP; q.z+=w*(sin(ph)*.17+sin(ph*.53+1.7)*.09); q.x-=w*.05*(1.-cos(ph)); vec3 P=(uM*vec4(q,1.)).xyz; vec3 N=mat3(uM)*normalize(aN+vec3(w*cos(ph)*.5,0.,0.)); vec3 T=aP; vec3 col=aC.rgb*uTint; float em=aE.x;`;
  const vCrowd = `layout(location=4) in vec3 iP; layout(location=5) in vec4 iR; layout(location=6) in vec3 iT; uniform float uTime, uCheer;
#define WORLD float cs=cos(iR.x), sn=sin(iR.x); float hh=fract(iP.x*7.31+iP.z*3.17+iP.y*1.31); float ph=hh*6.283; vec3 q=aP*vec3(iR.y,iR.z,iR.y); float ex=uCheer*(.35+.65*iR.w); q.y+=max(0.,sin(uTime*(5.+hh*3.5)+ph))*ex*.13*step(.2,aP.y)+aE.y*(.03+.11*ex)*sin(uTime*(7.+hh*4.)+ph*2.); q.x+=aE.y*.05*sin(uTime*3.1+ph)+q.y*.022*sin(uTime*1.4+ph); vec3 P=vec3(q.x*cs+q.z*sn,q.y,-q.x*sn+q.z*cs)+iP; vec3 N=vec3(aN.x*cs+aN.z*sn,aN.y,-aN.x*sn+aN.z*cs); vec3 T=q; float em=aE.x; vec3 col=aC.rgb*iT; if(em>1.5){ col=aC.rgb; em=0.; }`;
  const tail = `
void main(){ WORLD vP=P; vN=N; vT=T; vC=vec4(col,aC.a); vE=em; vFog=fogOf(P); gl_Position=uVP*vec4(P,1.); }`;
  VEN.prStat = mkProg('lit.venue', VS_ATTR + G_FOGV + vStat + tail, LIT_FS);
  VEN.prCrowd = mkProg('lit.crowd', VS_ATTR + G_FOGV + vCrowd + tail, LIT_FS);
}
function venInst(name, arr, far, shadow) { // same instance layout as initProps: x y z · rot sxz sy sway · tint
  arr.sort((a, b) => b[2] - a[2]);
  const data = new Float32Array(arr.length * 10), zs = new Float32Array(arr.length);
  arr.forEach((a, i) => { data.set(a, i * 10); zs[i] = a[2]; });
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, geoVBO); bindGeoAttribs(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  for (let k = 4; k <= 6; k++) { gl.enableVertexAttribArray(k); gl.vertexAttribDivisor(k, 1); }
  gl.bindVertexArray(null);
  return { name, m: MESH[name], buf, vao, zs, n: arr.length, far, shadow, lo: 0, hi: 0 };
}
// hide scenery instances (rocks, cacti, trees, tufts…) standing where a grandstand goes: zero their scale in the GPU buffer
function venueClear(x0, x1, z0, z1) {
  for (const name in PROPI) {
    if (name === 'rail' || name === 'railseg' || name === 'lamp' || name === 'pole' || name.slice(0, 5) === 'house') continue;
    const P = PROPI[name], zs = P.zs; let lo = 0; while (lo < P.n && zs[lo] > z0) lo++; let hi = lo; while (hi < P.n && zs[hi] >= z1) hi++;
    if (hi <= lo) continue;
    gl.bindBuffer(gl.ARRAY_BUFFER, P.buf); let d; // CPU copy when initProps keeps one (P.data), else read the range back once
    if (P.data) d = P.data.subarray(lo * 10, hi * 10); else { d = new Float32Array((hi - lo) * 10); gl.getBufferSubData(gl.ARRAY_BUFFER, lo * 40, d); }
    let ch = false; for (let i = 0; i < hi - lo; i++) { const x = d[i * 10]; if (x > x0 && x < x1 && d[i * 10 + 4] !== 0) { d[i * 10 + 4] = 0; d[i * 10 + 5] = 0; ch = true; } }
    if (ch) gl.bufferSubData(gl.ARRAY_BUFFER, lo * 40, d);
  }
}
function venuePlace(S) { // S = absolute stage 0-7: gate at the level's start line, arch at its finish line
  const lv = S & 3, k0 = VEN.styles[S], sides = VEN.sides[S] || VST[k0].sides;
  for (const P of VEN.inst) { gl.deleteBuffer(P.buf); gl.deleteVertexArray(P.vao); } if (VEN.crowd) { gl.deleteBuffer(VEN.crowd.buf); gl.deleteVertexArray(VEN.crowd.vao); }
  VEN.inst = []; VEN.digs = []; VEN.crowd = null;
  const st = s => clamp(VEN.styles[s] === undefined ? 4 : VEN.styles[s], 0, 4);
  const r = mulberry(9091), L_ = {}, crowd = [[], [], [], []], pts = [[], []];
  const add = (name, a) => (L_[name] || (L_[name] = [])).push(a);
  const CL = [[0.75, 0.10, 0.08], [0.10, 0.25, 0.65], [0.92, 0.90, 0.85], [0.95, 0.70, 0.10], [0.10, 0.45, 0.22], [0.55, 0.15, 0.55], [0.85, 0.35, 0.10], [0.25, 0.55, 0.75], [0.80, 0.80, 0.78], [0.35, 0.30, 0.26], [0.9, 0.45, 0.55], [0.12, 0.12, 0.14]];
  const person = (x, y, z, face, site, ex) => { const c = jit(CL[(r() * CL.length) | 0], r, 0.3), s = 0.92 + r() * 0.16; crowd[(r() * 4) | 0].push([x, y, z, face + (r() - 0.5) * 0.7, s, s * (0.94 + r() * 0.12), ex, c[0], c[1], c[2]]); if (r() < 0.4) pts[site].push(x, y + 1.45, z); };
  const site = (zc, k, si, zA, zB) => { // stands from zA down to zB (multiples of 8 m), on the sides this look allows
    for (const sd of sides) {
      const fx = sd < 0 ? PX0 - 3.3 : PX1 + 3.3, edge = sd < 0 ? PX0 : PX1;
      venueClear(Math.min(fx, fx + sd * 7.2) - 0.8, Math.max(fx, fx + sd * 7.2) + 0.8, zA + 1.5, zB - 1.5);
      venueClear(Math.min(edge + sd * 0.9, fx), Math.max(edge + sd * 0.9, fx), zA + 6, zB - 6);
      for (let z = zA - 4; z > zB; z -= 8) {
        let yb = -9; for (const dx of [0, 3, 6]) for (const dz of [-4, 0, 4]) yb = Math.max(yb, terrH(fx + sd * dx, z + dz)); yb = Math.max(yb, -0.2) - 0.25;
        add('vstand' + k, [fx, yb, z, sd < 0 ? 0 : Math.PI, 1, 1, 1, 1, 1, 1]);
        for (let t = 0; t < 4; t++) for (let q = z + 3.7; q > z - 3.7; q -= 0.56 + r() * 0.3) { if (r() < 0.1) continue; person(fx + sd * (0.72 + t * 1.2 + r() * 0.25), yb + 0.4 + t * 0.55, q, sd < 0 ? Math.PI / 2 : -Math.PI / 2, si, r()); }
      }
      // rail-birds: a loose line of people on the ground between the running rail and the stand
      for (let q = zA + 7; q > zB - 7; q -= 0.5 + r() * 0.7) { const x = edge + sd * (1.2 + Math.pow(r(), 1.5) * 1.9); person(x, terrH(x, q) - 0.03, q, sd < 0 ? Math.PI / 2 : -Math.PI / 2, si, r()); }
    }
  };
  VEN.kS = VEN.kF = k0; VEN.startZ = -lv * SL; VEN.finZ = -(lv + 1) * SL; VEN.goT = 9; VEN.finT = 0;
  for (let i = 0; i < 5; i++) { VEN.sx[i] = LANE[i]; VEN.sz[i] = VEN.startZ - (50 + i * 52) * SXM - 1.75; } VEN.sx[5] = 0; VEN.sz[5] = VEN.startZ - 1.75;
  site(VEN.startZ, VEN.kS, 0, VEN.startZ + 8, VEN.startZ - 32); site(VEN.finZ, VEN.kF, 1, VEN.finZ + 32, VEN.finZ - 16);
  // distance posts: 400/300/200/100 m to the end of each stage (the last stage: to the line)
  for (let s = lv; s <= lv; s++) { const k = k0, sd = sides.length ? sides[0] : -1, x = sd < 0 ? PX0 - 1.55 : PX1 + 1.55, K = 1.6;
    for (let n = 1; n <= 4; n++) { const z = -(s + 1) * SL + n * 100, y = Math.min(terrH(x, z), 0.3) - 0.02; venueClear(x - 3.2, x + 3.2, z + 3.5, z - 3.5); add('vpost' + k, [x, y, z, 0, K, K, 0, 1, 1, 1]); VEN.digs.push([n, x, y + 2.62 * K, z + 0.095 * K, K]); } }
  for (const name in L_) VEN.inst.push(venInst(name, L_[name], name.indexOf('vstand') === 0 ? FAR : 260, name.indexOf('vstand') === 0 ? 90 : 40));
  VEN.crowd = []; for (let v = 0; v < 4; v++) if (crowd[v].length) VEN.crowd.push(venInst('vfig' + v, crowd[v], 210, 34));
  VEN.ptsS = new Float32Array(pts[0]); VEN.ptsF = new Float32Array(pts[1]);
}
function venueInit() {
  if (!glOK || !MESH.varch0) return;
  venuePrograms(); VEN.ok = true; VEN.place = venuePlace; window.__venue = VEN; // (debug hook, like window.__hd)
}

// ── per-frame: gate state, crowd excitement, camera flashes, confetti (no allocations) ──
function venueTick(dt) {
  const p = R.p, vs = state === 'paused' ? pausedFrom : state;
  if (state === 'paused') return;
  if (vs === 'countdown' && !R.demo) { // the field stands in the stalls: each stall sits where its horse is
    VEN.goT = -1; VEN.sx[5] = 0; VEN.sz[5] = -p.x * SXM - 1.75; VEN.startZ = -p.x * SXM;
    for (const q of R.riv) { VEN.sx[q.i] = LANE[q.i]; VEN.sz[q.i] = -q.x * SXM - 1.75; }
  } else if (VEN.goT < 0) { VEN.goT = 0; VEN.startFx = 1.0; } else VEN.goT += dt;
  const dF = (R.x1 - p.x) * SXM, live = !R.demo && (vs === 'playing' || vs === 'finishing' || vs === 'finished');
  if (live && VEN.prevX < R.x1 && p.x >= R.x1) { // across the line: confetti off the arch, a storm of flashes
    VEN.finT = 2.8;
    for (let i = 0; i < 120; i++) part3(3, PX0 + Math.random() * (PX1 - PX0), 3.2 + Math.random() * 3.2, VEN.finZ - 1 - Math.random() * 42, (Math.random() - 0.5) * 1.6, 0.6 + Math.random() * 1.6, -2 - Math.random() * 5, 3 + Math.random() * 2.5, 0.08 + Math.random() * 0.07, CONF[i % 5], 0.95, 2.4, 0);
  }
  VEN.prevX = p.x;
  const want = vs === 'countdown' ? 0.6 : (live && (VEN.goT < 3.5 || dF < 130)) ? 1 : 0.4; VEN.cheer += (want - VEN.cheer) * Math.min(1, dt * 3);
  let rate = 0, P = VEN.ptsF;
  if (VEN.finT > 0) { VEN.finT -= dt; rate = 60; } else if (live && dF > 0 && dF < 90) rate = 14;
  if (VEN.startFx > 0) { VEN.startFx -= dt; rate = 34; P = VEN.ptsS; }
  if (rate && P.length) { VEN.flT += dt * rate; let g = 0; while (VEN.flT >= 1 && g++ < 6) { VEN.flT -= 1; const i = ((Math.random() * P.length / 3) | 0) * 3; part3(1, P[i], P[i + 1], P[i + 2], 0, 0, 0, 0.07 + Math.random() * 0.05, 0.3 + Math.random() * 0.45, VWHITE, 1, 0, 0); } if (VEN.flT > 1) VEN.flT = 0; }
}
function venueDraw(pass, dt) {
  if (!VEN.ok || !VEN.crowd) return;
  if (window.__hd && window.__hd.clean) return;
  let u; const zNear = cam.z + 9, zFar = cam.z - FAR;
  for (const P of VEN.inst) propRange(P, zNear + 6, Math.max(zFar, cam.z - P.far)); for (const P of VEN.crowd) propRange(P, zNear + 2, Math.max(zFar, cam.z - P.far));
  if (pass === 0) {
    venueTick(dt || 0);
    u = useP(PR.inst); setCommon(u); for (const P of VEN.inst) drawProp(P, P.lo, P.hi);
    u = useP(VEN.prCrowd); setCommon(u); gl.uniform1f(u.uCheer, VEN.cheer); for (const P of VEN.crowd) drawProp(P, P.lo, P.hi);
  } else {
    u = useP(PR.shInst); setCommon(u);
    for (const P of VEN.inst) { let hi = P.lo; const zs = P.zs, lim = cam.z - P.shadow; while (hi < P.hi && zs[hi] > lim) hi++; drawProp(P, P.lo, hi); }
    for (const P of VEN.crowd) { let hi = P.lo; const zs = P.zs, lim = cam.z - P.shadow; while (hi < P.hi && zs[hi] > lim) hi++; drawProp(P, P.lo, hi); }
  }
  u = useP(pass ? PR.shStat : VEN.prStat); setCommon(u); gl.bindVertexArray(geoVAO); if (!pass) gl.uniform3f(u.uTint, 1, 1, 1);
  const put = (m, x, y, z, ry, sc) => { mIdent(mM); mTrans(mM, x, y, z); if (ry) mRotY(mM, ry); if (sc) mScale(mM, sc, sc, sc); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(m); };
  // starting gate (doors spring open on GO)
  if (!R.debug && VEN.startZ - 14 > zFar && VEN.startZ - 14 < zNear + 12) {
    const k = VEN.kS, t = VEN.dbgT != null ? VEN.dbgT : VEN.goT, a = t < 0 ? 0 : 1.9 * (1 - Math.exp(-t * 7) * Math.cos(t * 13));
    for (let i = 0; i < 6; i++) {
      const x = VEN.sx[i], z = VEN.sz[i];
      put(MESH['vstall' + k], x, 0, z, 0, 0);
      if (!pass) { put(MESH['vdig' + VEN.sn[i]], x, 3.36, z + 0.085, 0, 0.8); put(MESH['vdoor' + k], x - 0.75, 0, z, a, 0); put(MESH['vdoor' + k], x + 0.75, 0, z, Math.PI - a, 0); }
    }
  }
  // finish
  if (VEN.finZ > zFar && VEN.finZ < zNear + 5) {
    put(MESH['varch' + VEN.kF], 0, 0, VEN.finZ, 0, 0);
    if (!pass) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4); put(MESH.vline, 0, 0, VEN.finZ, 0, 0); gl.disable(gl.POLYGON_OFFSET_FILL); }
  }
  if (!pass) { const D = VEN.digs; for (let i = 0; i < D.length; i++) { const d = D[i]; if (d[3] < cam.z + 2 && d[3] > cam.z - 240) put(MESH['vdig' + d[0]], d[1], d[2], d[3], 0, d[4]); } }
}
/* WIRING (six one-line edits + build.sh):
   build.sh    : add src/65_venue.js after src/62_horse.js in the cat list
   70_render.js initGL()     : "buildProps(); uploadGeo();"  →  "buildProps(); buildVenue(); uploadGeo();"   and   "initProps();"  →  "initProps(); venueInit();"
   70_render.js initProps()  : in "PROPI[name] = { name, fol, m: MESH[name], buf, …"  add the field  data,   (CPU copy of the instances; without it venueClear reads the
                               buffer back from the GPU, which works but logs a Chromium "GPU stall due to ReadPixels" performance warning)
   70_render.js render3D()   : just before "// ── instanced scenery ──"   add   venueDraw(0, dt);
                               delete the old arch line:  const fz = -TOTAL * SXM; if (fz > zFar && fz < zNear + 5) drawList.push([MESH.finish, 0, 0, fz, 0, 1]);
   70_render.js shadowPass() : just before "for (const pass of [PR.shInst, PR.shFol])"   add   venueDraw(1, 0);
*/
