// ───────────────────────── steam train + signal gantries (authoritative replacement) ─────────────────────────
// Drop-in: this file re-declares buildTrain() (the later declaration wins), so MESH.train, MESH.gant0 and MESH.gant1
// are replaced without touching 60_mesh.js. Model space is unchanged: front buffers at z=0, train runs to +z,
// rail top at y=0, half-width 1.5 m, loco+tender occupy LOCO*SXM, each coach CAR*SXM, and the coach roof walkway
// (the surface the rider lands on) is still a 1.5 m wide deck whose top is at y = ROOF*SYM.
//   drawTrain(u, y, trZ, shadow)  replaces `drawMesh(MESH.train)` (body + spinning drivers + rods)
//   drawTrainFx(dt, trZ, vis)        steam, smoke, firebox glow and the headlamp beam (call before the particle pass)
const TRN = { R: 0.7, CR: 0.26, AX: [2.3, 3.8, 5.3], LC: 2.0, prog: null, sm: 0, st: 0, gl: 0, cy: 0, side: 1 };
const TRN_STEAM = [1, 1, 1], TRN_SMOKE = [0.5, 0.5, 0.54], TRN_FIRE = [1, 0.40, 0.10], TRN_WISP = [0.92, 0.94, 1], TRN_MOON = [0.40, 0.47, 0.62];
function buildTrain() {
  const Wd = 1.5, CL = CAR * SXM, LL = LOCO * SXM, top = ROOF * SYM;
  const GREEN = [0.022, 0.095, 0.05], BLACK = [0.022, 0.022, 0.026], BRASS = [0.5, 0.3, 0.07], STEEL = [0.3, 0.31, 0.34], RED = [0.5, 0.03, 0.02];
  const CRIM = [0.26, 0.022, 0.028], CREAM = [0.62, 0.53, 0.36], WOOD = [0.2, 0.085, 0.04], GOLD = [0.6, 0.4, 0.1];
  const C = (c, g) => MB.c(c[0], c[1], c[2], g);
  // side panel on x = const facing s, subdivided so vertex-colour gradients stay smooth
  const sideGrid = (s, x, y0, y1, z0, z1, nu, nv) => {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const za = lerp(z0, z1, i / nu), zb = lerp(z0, z1, (i + 1) / nu), ya = lerp(y0, y1, j / nv), yb = lerp(y0, y1, (j + 1) / nv);
      if (s > 0) MB.quad([x, ya, zb], [x, ya, za], [x, yb, za], [x, yb, zb]); else MB.quad([x, ya, za], [x, ya, zb], [x, yb, zb], [x, yb, za]);
    }
  };
  // panel on z = const (facing s along z)
  const endGrid = (s, z, x0, x1, y0, y1, nu, nv) => {
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const xa = lerp(x0, x1, i / nu), xb = lerp(x0, x1, (i + 1) / nu), ya = lerp(y0, y1, j / nv), yb = lerp(y0, y1, (j + 1) / nv);
      if (s > 0) MB.quad([xa, ya, z], [xb, ya, z], [xb, yb, z], [xa, yb, z]); else MB.quad([xb, ya, z], [xa, ya, z], [xa, yb, z], [xb, yb, z]);
    }
  };
  const zc = (y, z0, z1, r, seg, caps, x) => MB.cyl([x || 0, y, z0], [x || 0, y, z1], r, r, seg || 14, caps);
  const strut = (a, b, th) => MB.cyl(a, b, th, th, 4, false);
  const buffers = (z, dir) => { // dir -1: heads towards -z
    for (const x of [-0.95, 0.95]) { C(BLACK, 0.5); zc(1.25, z, z + dir * 0.24, 0.085, 8, false, x); C(STEEL, 0.75); zc(1.25, z + dir * 0.24, z + dir * 0.3, 0.2, 12, true, x); }
    C(BLACK, 0.6); MB.box(0, 1.2, z + dir * 0.14, 0.1, 0.16, 0.28); // draw hook / screw coupling
  };
  // small static wheel set (tender, bogies): tyre, dished centre, axle
  const axle = (z, r) => {
    for (const s of [-1, 1]) {
      C(STEEL, 0.8); MB.cyl([s * 0.68, r, z], [s * 0.82, r, z], r, r, 14, false);
      C([0.05, 0.05, 0.055], 0.5); MB.tube([[s * 0.82, r, z, r, r], [s * 0.83, r, z, r * 0.8, r * 0.8], [s * 0.79, r, z, r * 0.3, r * 0.3], [s * 0.88, r, z, r * 0.26, r * 0.26], [s * 0.88, r, z, 0.001, 0.001]], 14, 1, [0, 1, 0]);
    }
    C(BLACK, 0.4); MB.cyl([-0.68, r, z], [0.68, r, z], 0.07, 0.07, 6, false);
  };
  const bogie = (z) => {
    axle(z - 0.85, 0.46); axle(z + 0.85, 0.46);
    for (const s of [-1, 1]) { C(BLACK, 0.45); MB.box(s * 0.95, 0.5, z, 0.08, 0.2, 2.5); MB.box(s * 0.95, 0.72, z, 0.1, 0.1, 0.9); for (const dz of [-0.85, 0.85]) { C([0.07, 0.07, 0.08], 0.5); MB.box(s * 0.97, 0.46, z + dz, 0.12, 0.26, 0.3); } }
    C(BLACK, 0.4); MB.box(0, 0.66, z, 1.9, 0.14, 0.4);
  };

  mesh('train', r => {
    // ════════ locomotive (0-6-0 with a short tender, together LOCO long) ════════
    const BY = 2.72, BR = 0.95;
    // frames, buffer beam, running plate
    C(BLACK, 0.4); for (const s of [-1, 1]) MB.box(s * 0.56, 0.95, 3.4, 0.06, 1.2, 5.8);
    C(RED, 0.6); MB.box(0, 1.27, 0.38, 2.9, 0.46, 0.14); buffers(0.31, -1);
    C(BLACK, 0.55); MB.box(0, 1.6, 2.7, 2.92, 0.07, 4.5); C(RED, 0.6); for (const s of [-1, 1]) MB.box(s * 1.45, 1.52, 2.7, 0.03, 0.1, 4.5);
    for (const s of [-1, 1]) { C(BLACK, 0.5); MB.box(s * 0.75, 0.6, 0.47, 0.05, 0.92, 0.04); } // guard irons
    // cylinders, steam chests, slide bars
    for (const s of [-1, 1]) {
      C(BLACK, 0.7); zc(0.7, 0.6, 1.35, 0.3, 14, true, s * 1.1); C(STEEL, 0.85); zc(0.7, 0.57, 0.6, 0.31, 14, true, s * 1.1); zc(0.7, 1.35, 1.38, 0.31, 14, true, s * 1.1);
      C(BLACK, 0.6); MB.box(s * 1.05, 1.22, 0.98, 0.5, 0.56, 0.7);
      C(STEEL, 0.85); for (const dy of [-0.15, 0.15]) MB.box(s * 1.08, 0.7 + dy, 1.85, 0.07, 0.04, 0.95);
      C(BLACK, 0.5); MB.box(s * 1.0, 1.15, 2.3, 0.3, 0.9, 0.06); // motion bracket
    }
    // smokebox + saddle + door
    C([0.03, 0.03, 0.034], 0.6); zc(BY, 0.62, 1.78, BR + 0.06, 20, false); MB.box(0, 1.9, 1.2, 1.3, 0.7, 1.1);
    MB.tube([[0, BY, 0.62, BR + 0.06, BR + 0.06], [0, BY, 0.6, BR + 0.02, BR + 0.02], [0, BY, 0.52, BR * 0.82, BR * 0.82], [0, BY, 0.47, BR * 0.4, BR * 0.4], [0, BY, 0.46, 0.001, 0.001]], 20, 2, [0, 1, 0]);
    C(STEEL, 0.8); MB.box(0, BY + 0.3, 0.5, 1.5, 0.05, 0.04); MB.box(0, BY - 0.3, 0.5, 1.5, 0.05, 0.04); zc(BY, 0.38, 0.47, 0.06, 8, true); MB.box(0.1, BY - 0.08, 0.4, 0.3, 0.035, 0.03);
    C(STEEL, 0.8); MB.tube([[0, BY, 0.6, BR + 0.075, BR + 0.075], [0, BY, 0.66, BR + 0.075, BR + 0.075]], 20, 1, [0, 1, 0]);
    // boiler barrel, brass bands, firebox shoulders
    C(GREEN, 0.78); zc(BY, 1.78, 4.8, BR, 20, false);
    C(BRASS, 0.9); for (const z of [1.82, 2.55, 3.3, 4.05, 4.72]) MB.tube([[0, BY, z - 0.03, BR + 0.014, BR + 0.014], [0, BY, z + 0.03, BR + 0.014, BR + 0.014]], 20, 1, [0, 1, 0]);
    C(GREEN, 0.78); MB.box(0, 2.2, 4.42, 2.02, 1.2, 0.76); C(BLACK, 0.4); MB.box(0, 1.25, 4.45, 1.3, 0.7, 0.9);
    MB.em = 0.2; MB.c(1, 0.3, 0.06, 0.2); MB.box(0, 0.86, 4.45, 1.0, 0.05, 0.8); MB.em = 0; // ashpan glow under the firebox
    // funnel (copper-capped), headlamp, dome, safety valves, whistle, handrails
    C(BLACK, 0.45); MB.tube([[0, 3.66, 1.25, 0.42, 0.42], [0, 3.82, 1.25, 0.27, 0.27], [0, 4.5, 1.25, 0.25, 0.25], [0, 4.56, 1.25, 0.29, 0.29]], 14, 2, [0, 0, 1]);
    C([0.72, 0.33, 0.14], 0.9); MB.tube([[0, 4.56, 1.25, 0.29, 0.29], [0, 4.66, 1.25, 0.35, 0.35], [0, 4.72, 1.25, 0.33, 0.33], [0, 4.7, 1.25, 0.24, 0.24]], 14, 2, [0, 0, 1]);
    C([0.01, 0.01, 0.01], 0.1); MB.em = 0.05; MB.c(0.6, 0.2, 0.05, 0.1); MB.tube([[0, 4.62, 1.25, 0.24, 0.24], [0, 4.62, 1.25, 0.001, 0.001]], 10, 1, [0, 0, 1]); MB.em = 0;
    C(BLACK, 0.6); MB.box(0, 3.98, 0.82, 0.44, 0.46, 0.4); MB.box(0, 3.78, 0.84, 0.3, 0.1, 0.3); C(BRASS, 0.9); MB.tube([[0, 3.98, 0.63, 0.2, 0.2], [0, 3.98, 0.58, 0.215, 0.215]], 12, 1, [0, 1, 0]);
    MB.em = 0.5; MB.c(1, 0.88, 0.62, 0.3); MB.blob(0, 3.98, 0.61, 0.185, 0.185, 0.05, 1, 0, 10, 5); MB.em = 0;
    for (const x of [-1.05, 1.05]) { C(BLACK, 0.6); MB.box(x, 1.82, 0.42, 0.16, 0.22, 0.14); MB.em = 0.16; MB.c(1, 0.8, 0.5, 0.3); MB.blob(x, 1.83, 0.345, 0.06, 0.06, 0.02, 1, 0, 6, 3); MB.em = 0; }
    C(BRASS, 0.92); MB.tube([[0, BY + BR - 0.05, 3.05, 0.44, 0.44], [0, BY + BR + 0.08, 3.05, 0.36, 0.36], [0, BY + BR + 0.42, 3.05, 0.36, 0.36], [0, BY + BR + 0.58, 3.05, 0.27, 0.27], [0, BY + BR + 0.64, 3.05, 0.02, 0.02]], 14, 3, [0, 0, 1]);
    for (const x of [-0.12, 0.12]) MB.tube([[x, BY + BR - 0.02, 4.3, 0.09, 0.09], [x, BY + BR + 0.22, 4.3, 0.06, 0.06], [x, BY + BR + 0.3, 4.3, 0.08, 0.08]], 8, 1, [0, 0, 1]);
    MB.cyl([0.45, BY + BR - 0.1, 4.55], [0.45, BY + BR + 0.34, 4.55], 0.035, 0.05, 6, true);
    for (const s of [-1, 1]) { C(STEEL, 0.9); zc(BY + 0.42, 0.7, 4.75, 0.022, 6, false, s * (BR + 0.1)); for (const z of [0.9, 2.2, 3.5, 4.6]) MB.cyl([s * (BR - 0.1), BY + 0.42, z], [s * (BR + 0.1), BY + 0.42, z], 0.018, 0.018, 4, false); }
    for (const s of [-1, 1]) { C(BRASS, 0.85); zc(1.95, 1.9, 4.0, 0.035, 6, false, s * 0.8); } // feed pipes
    // ── cab: side sheets with a window opening, spectacle plate, arc roof, lit interior ──
    const CZ0 = 4.8, CZ1 = 6.35, CE = 3.75;
    for (const s of [-1, 1]) {
      C(GREEN, 0.78); MB.box(s * 1.42, 2.2, (CZ0 + CZ1) / 2, 0.05, 1.2, CZ1 - CZ0); MB.box(s * 1.42, 3.2, CZ0 + 0.14, 0.05, 0.8, 0.28); MB.box(s * 1.42, 3.2, CZ1 - 0.16, 0.05, 0.8, 0.32); MB.box(s * 1.42, 3.675, (CZ0 + CZ1) / 2, 0.05, 0.15, CZ1 - CZ0);
      C(GOLD, 0.8); MB.em = 0.012; MB.box(s * 1.458, 2.2, (CZ0 + CZ1) / 2, 0.012, 0.9, 0.02 + CZ1 - CZ0 - 0.3); MB.em = 0;
      C(GREEN, 0.78); MB.box(s * 1.47, 2.2, (CZ0 + CZ1) / 2, 0.012, 0.84, CZ1 - CZ0 - 0.36);
      C(BRASS, 0.9); MB.box(s * 1.45, 2.82, 5.56, 0.07, 0.04, 0.96); MB.box(s * 1.45, 3.6, 5.56, 0.07, 0.04, 0.96); zc(2.5, CZ1 - 0.0, CZ1 + 0.01, 0.001, 3, false, s * 1.3); MB.cyl([s * 1.4, 1.7, CZ1 + 0.02], [s * 1.4, 3.5, CZ1 + 0.02], 0.025, 0.025, 6, false);
      // interior lining: warm, brightest near the firehole, falling off towards roof and rear
      MB.em = 0.085; MB.gl = 0.2; MB.cfn = (X, Y, Z) => { const d2 = (Z - CZ0) * (Z - CZ0) * 0.55 + (Y - 2.1) * (Y - 2.1) * 0.9, k = 0.22 + 0.9 / (1 + d2 * 1.4); return [0.95 * k, 0.5 * k, 0.2 * k]; };
      sideGrid(-s, s * 1.39, 1.64, 2.8, CZ0, CZ1, 5, 4); sideGrid(-s, s * 1.39, 2.8, CE, CZ0, CZ0 + 0.28, 1, 3); sideGrid(-s, s * 1.39, 2.8, CE, CZ1 - 0.32, CZ1, 1, 3);
      MB.cfn = null; MB.em = 0;
    }
    // spectacle plate (front of cab) with two round windows, glowing softly from inside
    C(GREEN, 0.78); MB.box(0, 2.7, CZ0 - 0.02, 2.84, 2.2, 0.04);
    for (const s of [-1, 1]) { C(BRASS, 0.9); MB.tube([[s * 0.98, 3.42, CZ0 - 0.05, 0.2, 0.2], [s * 0.98, 3.42, CZ0 - 0.07, 0.17, 0.17]], 12, 1, [0, 1, 0]); MB.em = 0.05; MB.c(1, 0.42, 0.12, 0.5); MB.blob(s * 0.98, 3.42, CZ0 - 0.06, 0.165, 0.165, 0.01, 1, 0, 8, 3); MB.em = 0; }
    // backhead: dark plate, glowing firehole, gauges; cab floor lit by the fire
    MB.em = 0.085; MB.gl = 0.3; MB.cfn = (X, Y) => { const d2 = X * X * 0.8 + (Y - 2.05) * (Y - 2.05), k = 0.1 + 0.75 / (1 + d2 * 2.2); return [0.9 * k, 0.42 * k, 0.16 * k]; };
    endGrid(1, CZ0 + 0.01, -1.38, 1.38, 1.64, CE, 8, 6); MB.cfn = null;
    MB.em = 0.55; MB.c(1, 0.36, 0.07, 0.2); MB.blob(0, 2.05, CZ0 + 0.03, 0.26, 0.17, 0.03, 1, 0, 10, 4); MB.em = 0;
    C(BLACK, 0.5); MB.tube([[0, 2.05, CZ0 + 0.03, 0.34, 0.24], [0, 2.05, CZ0 + 0.07, 0.3, 0.2]], 12, 1, [0, 1, 0]);
    C(BRASS, 0.9); MB.em = 0.03; for (const g of [[-0.5, 3.0], [0.5, 3.0], [0, 3.25]]) zc(g[1], CZ0 + 0.02, CZ0 + 0.07, 0.09, 8, true, g[0]); MB.cyl([-0.9, 2.2, CZ0 + 0.1], [-0.9, 3.1, CZ0 + 0.3], 0.025, 0.025, 5, false); MB.cyl([0.75, 2.4, CZ0 + 0.06], [0.75, 2.9, CZ0 + 0.35], 0.03, 0.03, 5, false); MB.em = 0;
    MB.em = 0.07; MB.gl = 0.2; MB.cfn = (X, Y, Z) => { const d2 = X * X + (Z - CZ0) * (Z - CZ0), k = 0.15 + 0.85 / (1 + d2 * 1.1); return [0.8 * k, 0.36 * k, 0.13 * k]; };
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const xa = -1.4 + i * 0.7, za = CZ0 + j * (CZ1 + 0.2 - CZ0) / 3, zb = CZ0 + (j + 1) * (CZ1 + 0.2 - CZ0) / 3; MB.quad([xa, 1.645, zb], [xa + 0.7, 1.645, zb], [xa + 0.7, 1.645, za], [xa, 1.645, za]); }
    MB.cfn = null; MB.em = 0;
    C(BLACK, 0.5); MB.box(0, 1.6, (CZ0 + CZ1) / 2 + 0.1, 2.9, 0.07, CZ1 - CZ0 + 0.2);
    // roof: shallow arc, overhanging front and rear, with a ventilator
    C([0.03, 0.03, 0.035], 0.5); MB.surf(12, 1, (u, v) => { const th = Math.PI * (1 - u); return [Math.cos(th) * 1.5, CE + Math.sin(th) * 0.56, lerp(CZ0 - 0.2, CZ1 + 0.25, v), 0, CE - 2, 0]; });
    MB.box(0, CE + 0.6, 5.5, 0.7, 0.07, 0.6);
    // cab steps
    for (const s of [-1, 1]) { C(BLACK, 0.5); MB.box(s * 1.36, 1.1, CZ1 - 0.25, 0.3, 0.04, 0.4); MB.box(s * 1.36, 0.62, CZ1 - 0.25, 0.3, 0.04, 0.4); MB.box(s * 1.48, 1.1, CZ1 - 0.44, 0.03, 1.0, 0.03); }
    // ── tender ──
    const TZ0 = 6.6, TZ1 = LL - 0.12;
    C(BLACK, 0.45); MB.box(0, 1.08, (TZ0 + TZ1) / 2, 2.5, 0.42, TZ1 - TZ0); MB.box(0, 1.2, 6.47, 0.5, 0.1, 0.3);
    C(GREEN, 0.78); MB.box(0, 2.3, (TZ0 + TZ1) / 2, 2.84, 2.0, TZ1 - TZ0);
    for (const s of [-1, 1]) { // flared coping + lining
      MB.quad([s * 1.42, 3.3, TZ0], [s * 1.42, 3.3, TZ1], [s * 1.52, 3.52, TZ1], [s * 1.52, 3.52, TZ0]);
      C(GOLD, 0.8); MB.em = 0.012; MB.box(s * 1.435, 2.3, (TZ0 + TZ1) / 2, 0.012, 1.6, TZ1 - TZ0 - 0.3); MB.em = 0; C(GREEN, 0.78); MB.box(s * 1.45, 2.3, (TZ0 + TZ1) / 2, 0.012, 1.52, TZ1 - TZ0 - 0.38);
    }
    MB.quad([-1.42, 3.3, TZ1], [1.42, 3.3, TZ1], [1.52, 3.52, TZ1 + 0.02], [-1.52, 3.52, TZ1 + 0.02]);
    C([0.016, 0.016, 0.018], 0.62); MB.blob(0, 3.28, (TZ0 + TZ1) / 2 - 0.05, 1.36, 0.62, (TZ1 - TZ0) * 0.52, 3.1, 0.5, 14, 7, true);
    for (let k = 0; k < 9; k++) MB.blob((r() - 0.5) * 2.0, 3.45 + r() * 0.22, TZ0 + 0.2 + r() * (TZ1 - TZ0 - 0.4), 0.2 + r() * 0.14, 0.14 + r() * 0.08, 0.2 + r() * 0.12, r() * 50, 0.6, 6, 4, true);
    MB.em = 0.03; MB.c(0.5, 0.22, 0.08, 0.3); MB.box(0, 1.9, TZ0 - 0.01, 0.6, 0.5, 0.02); MB.em = 0; // coal door catching the firelight
    axle(TZ0 + 0.42, 0.48); axle(TZ1 - 0.42, 0.48);
    for (const s of [-1, 1]) { C(BLACK, 0.45); MB.box(s * 0.97, 0.75, (TZ0 + TZ1) / 2, 0.08, 0.32, TZ1 - TZ0); }
    buffers(TZ1, 1);
    // tender ladder (rear, track side)
    C(BLACK, 0.5); for (const x of [-0.55, -0.2]) MB.box(x, 2.4, TZ1 + 0.04, 0.03, 2.0, 0.03); for (let k = 0; k < 6; k++) MB.box(-0.375, 1.6 + k * 0.33, TZ1 + 0.04, 0.35, 0.025, 0.03);

    // ════════ coaches ════════
    for (let c = 0; c < NCAR; c++) {
      const za = LL + c * CL + 0.25, zb = LL + (c + 1) * CL - 0.25, zm = (za + zb) / 2, len = zb - za, yb = 1.0, ye = top - 0.42;
      // body shell: crimson, with a cream window band and gold lining
      C(CRIM, 0.72); MB.box(0, (yb + ye) / 2, zm, Wd * 2, ye - yb, len);
      C(CREAM, 0.6); MB.box(0, 3.1, zm, Wd * 2 + 0.02, 1.3, len - 0.02);
      C(GOLD, 0.8); MB.em = 0.012; MB.box(0, 2.44, zm, Wd * 2 + 0.05, 0.035, len - 0.02); MB.box(0, 3.76, zm, Wd * 2 + 0.05, 0.035, len - 0.02); MB.em = 0;
      C(CRIM, 0.72); for (const s of [-1, 1]) { MB.box(s * (Wd + 0.012), 1.72, zm, 0.024, 1.16, len - 0.3); } // raised lower panel
      C([0.16, 0.012, 0.016], 0.6); for (const s of [-1, 1]) for (let k = 0; k <= 4; k++) MB.box(s * (Wd + 0.036), 1.72, za + 1.15 + k * (len - 2.3) / 4, 0.01, 1.1, 0.03); // panel beading
      // windows: timber frames around softly lit glass (lamp at the top, seat backs and curtains in silhouette)
      const w0 = za + 1.3, pitch = (len - 2.6) / 5, ww = pitch - 0.24, wy0 = 2.62, wy1 = 3.58;
      for (const s of [-1, 1]) {
        C(WOOD, 0.55); MB.box(s * (Wd + 0.035), wy0 - 0.035, zm, 0.06, 0.07, len - 2.4); MB.box(s * (Wd + 0.035), wy1 + 0.035, zm, 0.06, 0.07, len - 2.4);
        for (let k = 0; k < 5; k++) {
          const z0 = w0 + k * pitch + 0.12, z1 = z0 + ww;
          C(WOOD, 0.55); MB.box(s * (Wd + 0.035), (wy0 + wy1) / 2, z0 - 0.03, 0.06, wy1 - wy0, 0.06); MB.box(s * (Wd + 0.035), (wy0 + wy1) / 2, z1 + 0.03, 0.06, wy1 - wy0, 0.06);
          MB.box(s * (Wd + 0.035), wy1 - 0.24, (z0 + z1) / 2, 0.03, 0.03, ww); // ventilator light bar
          const lit = r() < 0.86, b = lit ? 0.72 + r() * 0.28 : 0.1, blind = lit && r() < 0.18 ? 0.3 + r() * 0.4 : 0, lx = 0.35 + r() * 0.3;
          MB.em = 0.052; MB.gl = 0.5;
          MB.cfn = (X, Y, Z) => {
            const u = (Z - z0) / ww, v = (Y - wy0) / (wy1 - wy0), du = u - lx, dv = v - 0.92;
            let k2 = b * (0.1 + 0.9 / (1 + du * du * 7 + dv * dv * 4.5)); if (v < 0.12) k2 *= 0.35; // seat backs
            let cr = 1, cg = 0.5, cb = 0.16;
            if (u < 0.08 || u > 0.92) { cr = 0.5; cg = 0.13; cb = 0.07; k2 *= 0.75; } // curtains
            if (blind && v > 1 - blind - 0.01) { cr = 0.85; cg = 0.6; cb = 0.36; k2 = b * 0.42; } // drawn blind
            return [cr * k2, cg * k2, cb * k2];
          };
          sideGrid(s, s * (Wd + 0.03), wy0, wy1, z0, z1, 6, 5);
          MB.cfn = null; MB.em = 0;
        }
        // end doors: seams, small lit light, brass handle and grab rail
        for (const e of [0, 1]) {
          const dz = e ? zb - 0.72 : za + 0.72;
          C([0.1, 0.008, 0.01], 0.5); for (const q of [-0.36, 0.36]) MB.box(s * (Wd + 0.03), 2.5, dz + q, 0.012, 2.9, 0.025); MB.box(s * (Wd + 0.03), 3.96, dz, 0.012, 0.025, 0.72);
          C(WOOD, 0.55); MB.box(s * (Wd + 0.03), 3.1, dz, 0.03, 1.04, 0.52);
          MB.em = 0.05; MB.gl = 0.5; MB.cfn = (X, Y) => { const v = (Y - 2.64) / 0.92, k2 = 0.14 + 0.5 * v * v; return [k2, 0.5 * k2, 0.16 * k2]; };
          sideGrid(s, s * (Wd + 0.06), 2.64, 3.56, dz - 0.21, dz + 0.21, 1, 4); MB.cfn = null; MB.em = 0;
          C(BRASS, 0.9); MB.box(s * (Wd + 0.05), 2.3, dz + (e ? -0.27 : 0.27), 0.04, 0.05, 0.14); MB.cyl([s * (Wd + 0.07), 1.9, dz + (e ? 0.46 : -0.46)], [s * (Wd + 0.07), 3.2, dz + (e ? 0.46 : -0.46)], 0.02, 0.02, 5, false);
          C(BLACK, 0.5); MB.box(s * (Wd + 0.1), 0.82, dz, 0.3, 0.04, 0.8); MB.box(s * (Wd + 0.1), 0.45, dz, 0.3, 0.04, 0.8); // footboards
        }
      }
      // roof: curved shoulders, rain strips, torpedo vents, and the timber walkway (the landing surface)
      C([0.085, 0.092, 0.11], 0.42); MB.tube([[0, ye, za, 0.001, 0.001], [0, ye, za, Wd, 0.42], [0, ye, zb, Wd, 0.42], [0, ye, zb, 0.001, 0.001]], 16, 1, [0, 1, 0]);
      C([0.05, 0.055, 0.065], 0.4); for (let k = 0; k < 6; k++) { const z = za + 0.35 + k * (len - 0.7) / 5; MB.tube([[0, ye, z - 0.03, Wd + 0.012, 0.432], [0, ye, z + 0.03, Wd + 0.012, 0.432]], 12, 1, [0, 1, 0]); }
      C([0.045, 0.045, 0.05], 0.4); MB.box(0, top - 0.035, zm, 1.62, 0.04, len - 0.24); // walkway bearers
      for (let k = 0; k < 14; k++) { // planks: alternating weathered tones so the deck reads from above
        const pl = (len - 0.3) / 14, z = za + 0.15 + (k + 0.5) * pl, j = 0.82 + r() * 0.36; MB.c(0.3 * j, 0.265 * j, 0.215 * j, 0.22); MB.box(0, top - 0.008, z, 1.5, 0.026, pl - 0.035);
      }
      MB.em = 0.035; MB.c(0.86, 0.8, 0.6, 0.4); for (const s of [-1, 1]) MB.box(s * 0.72, top + 0.012, zm, 0.06, 0.016, len - 0.34); MB.em = 0; // pale edge strips
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { // torpedo ventilators on the shoulders
        const z = za + 1.1 + k * (len - 2.2) / 3, vy = top - 0.11; C([0.11, 0.115, 0.13], 0.6);
        MB.cyl([s * 1.06, vy - 0.06, z], [s * 1.06, vy + 0.07, z], 0.05, 0.04, 6, false);
        MB.tube([[s * 1.06, vy + 0.1, z - 0.22, 0.012, 0.012], [s * 1.06, vy + 0.1, z - 0.12, 0.075, 0.075], [s * 1.06, vy + 0.1, z + 0.12, 0.075, 0.075], [s * 1.06, vy + 0.1, z + 0.22, 0.012, 0.012]], 8, 1, [0, 1, 0]);
      }
      // roof-end grab hoops beside the walkway (both ends)
      C(STEEL, 0.8); for (const zz of [za + 0.1, zb - 0.1]) for (const s of [-1, 1]) { MB.cyl([s * 0.86, top - 0.06, zz], [s * 0.86, top + 0.16, zz], 0.018, 0.018, 4, false); MB.cyl([s * 0.86, top + 0.16, zz], [s * 1.2, top - 0.02, zz], 0.018, 0.018, 4, false); }
      // ends: dark, with gangway bellows towards the previous vehicle, buffers and coupling
      C([0.03, 0.03, 0.034], 0.35); endGrid(-1, za - 0.004, -Wd, Wd, yb, ye, 1, 1); endGrid(1, zb + 0.004, -Wd, Wd, yb, ye, 1, 1);
      C([0.035, 0.035, 0.04], 0.3); MB.box(0, 2.5, za - 0.25, 1.5, 2.5, 0.5); for (let k = 0; k < 4; k++) MB.box(0, 2.5, za - 0.44 + k * 0.125, 1.62, 2.62, 0.035);
      C(BLACK, 0.5); MB.box(0, 1.2, za - 0.25, 0.12, 0.12, 0.5);
      for (const x of [-0.95, 0.95]) { C(BLACK, 0.5); zc(1.25, za, za - 0.2, 0.08, 6, false, x); C(STEEL, 0.75); zc(1.25, za - 0.2, za - 0.25, 0.19, 10, true, x); C(BLACK, 0.5); zc(1.25, zb, zb + 0.2, 0.08, 6, false, x); C(STEEL, 0.75); zc(1.25, zb + 0.2, zb + 0.25, 0.19, 10, true, x); }
      // underframe: solebars, truss rods, battery boxes, bogies
      C(BLACK, 0.4); MB.box(0, 0.9, zm, 2.7, 0.22, len - 0.1);
      for (const s of [-1, 1]) { strut([s * 1.2, 0.8, zm - 2.0], [s * 1.2, 0.42, zm - 0.9], 0.03); strut([s * 1.2, 0.42, zm - 0.9], [s * 1.2, 0.42, zm + 0.9], 0.03); strut([s * 1.2, 0.42, zm + 0.9], [s * 1.2, 0.8, zm + 2.0], 0.03); C([0.05, 0.05, 0.055], 0.4); MB.box(s * 1.05, 0.55, zm + s * 0.3, 0.5, 0.42, 0.9); C(BLACK, 0.4); }
      bogie(za + 1.5); bogie(zb - 1.5);
      if (c === NCAR - 1) { // tail: lamp irons with red lamps, end door
        C(WOOD, 0.5); MB.box(0, 2.45, zb + 0.012, 0.7, 2.3, 0.02);
        for (const x of [-1.05, 1.05]) { C(BLACK, 0.6); MB.box(x, 1.72, zb + 0.07, 0.17, 0.24, 0.14); MB.em = 0.5; MB.c(1, 0.05, 0.03, 0.3); MB.blob(x, 1.73, zb + 0.145, 0.065, 0.065, 0.02, 1, 0, 8, 3); MB.em = 0; }
      }
    }
  });

  // ── animated running gear (drawn by drawTrain) ──
  mesh('twheel', () => { // driving wheel, axis along x, outer face +x
    const R = TRN.R, n = 20;
    C(STEEL, 0.85); MB.cyl([-0.07, 0, 0], [0.07, 0, 0], R, R, n, false); MB.cyl([-0.1, 0, 0], [-0.07, 0, 0], R + 0.05, R + 0.05, n, false);
    C([0.03, 0.11, 0.06], 0.6);
    for (const x of [-0.07, 0.07]) MB.surf(n, 1, (u, v) => { const a = u * 6.2831853, q = lerp(R - 0.12, R, v); return [x, Math.cos(a) * q, Math.sin(a) * q, x - Math.sign(x), 0, 0]; }, true);
    MB.cyl([-0.06, 0, 0], [0.06, 0, 0], R - 0.12, R - 0.12, n, false);
    for (let k = 0; k < 12; k++) { at(0, 0, 0, 0, 0, k * 6.2831853 / 12 + 0.26); MB.box(0, (R - 0.1) / 2 + 0.05, 0, 0.055, R - 0.2, 0.05); }
    mIdent(MB.m);
    MB.surf(6, 1, (u, v) => { const a = Math.PI + (u - 0.5) * 1.5, q = lerp(0.2, R - 0.11, v); return [0.045, Math.cos(a) * q, Math.sin(a) * q, -1, 0, 0]; }); // balance weight opposite the crank
    MB.cyl([-0.09, 0, 0], [0.1, 0, 0], 0.15, 0.13, 10, true);
    C(STEEL, 0.9); MB.cyl([0.05, TRN.CR, 0], [0.3, TRN.CR, 0], 0.055, 0.055, 8, true); MB.cyl([0.05, TRN.CR, 0], [0.12, TRN.CR, 0], 0.1, 0.1, 8, true);
  });
  mesh('trod', () => { // coupling rod, origin at the middle crank pin
    const h = TRN.AX[1] - TRN.AX[0]; C([0.4, 0.41, 0.45], 0.92); MB.box(0, 0, 0, 0.035, 0.1, h * 2);
    for (const z of [-h, 0, h]) MB.cyl([-0.03, 0, z], [0.03, 0, z], 0.105, 0.105, 10, true);
  });
  mesh('tcon', () => { // connecting rod: big end at the origin, little end LC towards -z
    C([0.4, 0.41, 0.45], 0.92); MB.box(0, 0, -TRN.LC / 2, 0.035, 0.085, TRN.LC); MB.cyl([-0.03, 0, 0], [0.03, 0, 0], 0.12, 0.12, 10, true); MB.cyl([-0.03, 0, -TRN.LC], [0.03, 0, -TRN.LC], 0.07, 0.07, 8, true);
  });
  mesh('tcross', () => { // crosshead + piston rod (slides along z)
    C([0.4, 0.41, 0.45], 0.92); MB.box(0, 0, 0, 0.1, 0.22, 0.24); MB.cyl([0, 0, 0], [0, 0, -0.85], 0.035, 0.035, 6, false);
  });
  mesh('tbeam', () => { // headlamp beam: additive cone, alpha slot carries the intensity
    const L = 17, n = 14, m = 8, f = MB.mark();
    MB.surf(n, m, (u, v) => { const a = u * 6.2831853, q = 0.16 + v * 2.7, w = v * L; return [Math.cos(a) * q, 3.98 + Math.sin(a) * q - w * 0.1, 0.56 - w, 0, 3.98 - w * 0.1, 0.56 - w]; }, true, false);
    const a = MB.a; for (let i = f; i < MB.n; i++) { const o = i * VS_, w = (0.56 - a[o + 2]) / L, k = (1 - w) * (1 - w) * Math.min(1, w * 14); a[o + 6] = 1; a[o + 7] = 0.86; a[o + 8] = 0.62; a[o + 9] = k; }
  });

  // ── signal gantries over the railway (the roof-ride hazard): underside of the bridge sits DUCKY above the roof ──
  for (const pass of [0, 1]) mesh('gant' + pass, r => {
    const by = top + DUCKY + (pass ? 2.2 : 0), bt = by + 0.62, PXg = 2.6, GREY = [0.1, 0.105, 0.12];
    // lattice posts on concrete footings, ladder on the far side
    for (const s of [-1, 1]) {
      C([0.3, 0.29, 0.27], 0.15); MB.box(s * PXg, 0.2, 0, 0.8, 0.4, 0.8);
      C(GREY, 0.5); for (const dx of [-0.17, 0.17]) for (const dz of [-0.17, 0.17]) MB.box(s * PXg + dx, bt / 2 + 0.2, dz, 0.07, bt - 0.4, 0.07);
      const nb = Math.round((bt - 0.5) / 0.75), h = (bt - 0.5) / nb;
      for (let k = 0; k < nb; k++) { const y0 = 0.45 + k * h, y1 = y0 + h, q = k & 1 ? 0.17 : -0.17;
        strut([s * PXg - q, y0, 0.19], [s * PXg + q, y1, 0.19], 0.022); strut([s * PXg - q, y0, -0.19], [s * PXg + q, y1, -0.19], 0.022);
        strut([s * PXg - 0.19 * s, y0, -q], [s * PXg - 0.19 * s, y1, q], 0.022); strut([s * PXg + 0.19 * s, y0, -q], [s * PXg + 0.19 * s, y1, q], 0.022); }
    }
    C(GREY, 0.5); for (const dz of [-0.14, 0.14]) MB.box(PXg + 0.3, (bt + 0.9) / 2, dz, 0.035, bt + 0.9, 0.035); for (let y = 0.6; y < bt + 0.8; y += 0.36) MB.box(PXg + 0.3, y, 0, 0.03, 0.03, 0.28);
    // bridge truss: chords, verticals, diagonals on both faces
    for (const dz of [-0.22, 0.22]) {
      C(GREY, 0.5); MB.box(0, by + 0.05, dz, PXg * 2 + 0.4, 0.1, 0.08); MB.box(0, bt - 0.05, dz, PXg * 2 + 0.4, 0.1, 0.08);
      for (let k = 0; k < 8; k++) { const x0 = -PXg + k * PXg / 4, x1 = x0 + PXg / 4; MB.box(x0, (by + bt) / 2, dz, 0.05, bt - by, 0.05); strut(k & 1 ? [x0, bt - 0.08, dz] : [x0, by + 0.08, dz], k & 1 ? [x1, by + 0.08, dz] : [x1, bt - 0.08, dz], 0.022); }
    }
    C(GREY, 0.4); MB.box(0, by + 0.012, 0, PXg * 2, 0.024, 0.5); // soffit plate: the solid surface you duck under
    // low-clearance board facing the rider (wasp stripes, faintly reflective)
    for (let k = 0; k < 16; k++) { MB.em = k & 1 ? 0.07 : 0; MB.col = k & 1 ? [0.95, 0.7, 0.06] : [0.02, 0.02, 0.02]; MB.gl = 0.4; MB.box(-2.325 + k * 0.31, by + 0.13, 0.275, 0.31, 0.24, 0.02); } MB.em = 0;
    // maintenance walkway with handrails on top
    C([0.16, 0.165, 0.18], 0.35); MB.box(0, bt + 0.02, 0, PXg * 2 + 0.6, 0.04, 0.62);
    C(GREY, 0.5); for (const dz of [-0.3, 0.3]) { MB.box(0, bt + 0.95, dz, PXg * 2 + 0.6, 0.035, 0.035); MB.box(0, bt + 0.5, dz, PXg * 2 + 0.6, 0.025, 0.025); for (let k = 0; k <= 6; k++) MB.box(-PXg - 0.3 + k * (PXg * 2 + 0.6) / 6, bt + 0.5, dz, 0.035, 0.95, 0.035); }
    // colour-light signal heads above the walkway, hooded, facing the rider (+z)
    for (const x of [-1.15, 1.15]) {
      C(GREY, 0.5); MB.box(x, bt + 0.75, 0.33, 0.08, 1.5, 0.08);
      C([0.012, 0.012, 0.014], 0.35); MB.box(x, bt + 1.75, 0.4, 0.5, 1.1, 0.1); MB.blob(x, bt + 2.3, 0.4, 0.25, 0.2, 0.05, 1, 0, 8, 3);
      C([0.9, 0.9, 0.86], 0.3); MB.box(x, bt + 1.75, 0.345, 0.56, 1.16, 0.012); // white backboard edge
      for (let k = 0; k < 3; k++) { const ly = bt + 1.4 + k * 0.34, on = pass ? k === 2 : k === 0;
        C([0.012, 0.012, 0.014], 0.35); MB.surf(8, 1, (u, v) => { const a = u * Math.PI; return [x + Math.cos(a) * 0.135, ly + Math.sin(a) * 0.135, 0.45 + v * 0.2, x, ly, 0.45 + v * 0.2]; }); // hood
        if (on) { MB.em = 0.8; if (pass) MB.c(0.08, 1, 0.3, 0.3); else MB.c(1, 0.07, 0.03, 0.3); } else { MB.em = 0; MB.c(0.03, 0.035, 0.04, 0.9); }
        MB.blob(x, ly, 0.455, 0.1, 0.1, 0.03, 1, 0, 8, 4); MB.em = 0; }
    }
    C([0.9, 0.9, 0.86], 0.3); MB.box(0, bt + 0.45, 0.33, 0.5, 0.36, 0.02); C([0.02, 0.02, 0.02], 0.3); MB.box(0, bt + 0.45, 0.342, 0.3, 0.06, 0.01); MB.box(0, bt + 0.45, 0.342, 0.06, 0.24, 0.01); // number plate
  });

  // additive program for the headlamp beam
  if (!TRN.prog) TRN.prog = mkProg('tbeam',
    `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP, uM; out vec3 vP, vN; out vec4 vC; out float vF;` + G_FOGV + `
void main(){ vec3 P=(uM*vec4(aP,1.)).xyz; vP=P; vN=mat3(uM)*aN; vC=aC; vF=fogOf(P).a; gl_Position=uVP*vec4(P,1.); }`,
    `in vec3 vP, vN; in vec4 vC; in float vF; uniform vec3 uCam; uniform float uK; out vec4 o;
void main(){ float e=abs(dot(normalize(vN),normalize(uCam-vP))); float a=vC.a*(.08+.92*e*e)*uK*(1.-vF); o=vec4(vC.rgb*a,0.); }`);
}

// body + running gear. u: the active static program's uniforms (lit or shadow); y: model lift incl. bob; shadow: skip the small parts
function drawTrain(u, y, trZ, shadow) {
  mIdent(mM); mTrans(mM, TRAINX, y, trZ); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(MESH.train);
  if (shadow || trZ > cam.z + 40 || trZ < cam.z - 150) return;
  const R = TRN.R, cr = TRN.CR, a0 = (trZ / R) % 6.2831853;
  for (let si = 0; si < 2; si++) {
    const s = si ? 1 : -1, a = a0 + (si ? 0 : 1.5707963), py = R + cr * Math.cos(a), pz = cr * Math.sin(a);
    for (let k = 0; k < 3; k++) { mIdent(mM); mTrans(mM, TRAINX + s * 0.75, y + R, trZ + TRN.AX[k]); mRotX(mM, a); if (si === 0) mRotY(mM, Math.PI); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(MESH.twheel); }
    mIdent(mM); mTrans(mM, TRAINX + s * 0.93, y + py, trZ + TRN.AX[1] + pz); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(MESH.trod);
    const dy = R - py, ph = Math.asin(dy / TRN.LC), cz = TRN.AX[1] + pz - Math.sqrt(TRN.LC * TRN.LC - dy * dy);
    mIdent(mM); mTrans(mM, TRAINX + s * 1.02, y + py, trZ + TRN.AX[1] + pz); mRotX(mM, ph); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(MESH.tcon);
    mIdent(mM); mTrans(mM, TRAINX + s * 1.08, y + R, trZ + cz); gl.uniformMatrix4fv(u.uM, false, mM); drawMesh(MESH.tcross);
  }
}
// steam, smoke, firebox glow, cylinder wisps (pooled particles, no allocation) and the additive headlamp beam.
// Call once per frame after the opaque/water passes and before the particle buffer is filled (blend on, depth writes off).
function drawTrainFx(dt, trZ, vis) {
  const tr = R.train; if (!tr.on) return;
  const dz = trZ - cam.z;
  if (state !== 'paused' && dz < 60 && dz > -260) {
    const vz = -tr.speed * SXM, fx = TRAINX, fy = 0.36 + 4.7, fz = trZ + 1.25;
    TRN.sm += dt * 9; TRN.st += dt * 20; TRN.gl += dt * 16; TRN.cy += dt * 10;
    while (TRN.sm >= 1) { TRN.sm -= 1; const w = Math.random(), dark = w < 0.4;
      part3(0, fx + (Math.random() - 0.5) * 0.25, fy + 0.2, fz + Math.random() * 0.6, 1.6 + Math.random() * 1.8, 5 + Math.random() * 3.5, vz * (0.3 + Math.random() * 0.12), 1.3 + Math.random() * 1.1, 0.55 + Math.random() * 0.25, dark ? TRN_SMOKE : TRN_STEAM, dark ? 0.42 : 0.36, -0.8, 1.7 + Math.random() * 0.7); }
    while (TRN.st >= 1) { TRN.st -= 1; // moonlit steam: soft additive plume that hangs in the air and drifts to the far side of the line
      part3(1, fx + (Math.random() - 0.5) * 0.3, fy + 0.3 + Math.random() * 0.3, fz + Math.random() * 0.8, 2.6 + Math.random() * 1.8, 2.6 + Math.random() * 1.6, vz * 0.1, 1.2 + Math.random() * 0.9, 0.5 + Math.random() * 0.25, TRN_MOON, 0.07, -0.4, 1.7); }
    while (TRN.gl >= 1) { TRN.gl -= 1; // firelight on the underside of the plume (additive, travels with the engine)
      part3(1, fx + (Math.random() - 0.5) * 0.2, fy + 0.15 + Math.random() * 0.5, fz + Math.random() * 0.3, 0.4, 3.2, vz, 0.2 + Math.random() * 0.12, 0.5 + Math.random() * 0.3, TRN_FIRE, 0.065 * (0.7 + 0.3 * Math.sin(time * 23)), 0, 0); }
    while (TRN.cy >= 1) { TRN.cy -= 1; TRN.side = -TRN.side; // cylinder drain wisps
      part3(0, fx + TRN.side * 1.45, 0.36 + 0.5, trZ + 0.7, TRN.side * (2.5 + Math.random() * 2), 0.5 + Math.random(), vz * 0.75, 0.5 + Math.random() * 0.4, 0.22, TRN_WISP, 0.2, -0.5, 1.5); }
  }
  if (!vis || LT.lamp < 0.02 || !TRN.prog) return;
  const u = useP(TRN.prog); setCommon(u); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
  gl.bindVertexArray(geoVAO); mIdent(mM); mTrans(mM, TRAINX, 0.36, trZ); gl.uniformMatrix4fv(u.uM, false, mM); gl.uniform1f(u.uK, 0.5 * LT.lamp);
  drawMesh(MESH.tbeam);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}
