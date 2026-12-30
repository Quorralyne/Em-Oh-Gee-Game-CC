// ───────────────────────── the unicorn's horn: glow, light and sparkles (looks only) ─────────────────────────
// Reads R.p.tow / kick / kickT / lock / spr and never writes to the simulation. Everything here is preallocated:
// hornUpdate() runs once a frame from updateCamera(), hornUniforms() feeds the horse program, hornHalo() appends
// its billboards (three halo quads and the sparkles, particle kind 4) to the particle batch that 70_render.js draws.
// The sparkles live in their own small fixed pool (HORN_NS) rather than the shared world-space ring: they are kept
// relative to the rider along the track, so they stream back past the camera at the same pace however the pace changes.
// The horn's vertices carry aH = (height along the horn 0..1, spiral phase, 0, 1): see emitHorn() in 62_horse.js.
const HORN = { root: [0, 2.2, 1.2], dir: [0, 1, 0], len: 0.46,     // model space (head bone), set by emitHorn()
  on: false, tip: [0, 0, 0], mid: [0, 0, 0], base: [0, 0, 0],      // world space this frame
  lv: 0.15, ch: 0, fl: 0, dim: 0, kick: false,                     // smoothed glow level, charge, kick flare, lock dim
  eT: 0, mT: 0, prev: new Int8Array(8), S: null, si: 0, pz: 0,
  L: new Float32Array(4), E: new Float32Array(4), Z: new Float32Array(4) };
const HORN_GOLD = [1.0, 0.78, 0.36], HORN_PEARL = [1.0, 0.97, 0.93], HORN_VIOLET = [0.74, 0.62, 1.0], HORN_SILVER = [0.86, 0.90, 1.0];
const HORN_COLS = [HORN_PEARL, HORN_GOLD, HORN_GOLD, HORN_SILVER, HORN_GOLD, HORN_VIOLET];
const HORN_NS = 56, HORN_SS = 12; // sparkle: x, y, z (z relative to the rider), vx, vy, vz, life, max, size, colour, alpha, lift
HORN.S = new Float32Array(HORN_NS * HORN_SS);
// the sparkles draw from their own little generator, never Math.random: the simulation's random stream (rival stumbles,
// the next race's seed) is then exactly the same whichever mount is ridden
let hornSeed = 0x2545F491;
function hornRnd() { hornSeed ^= hornSeed << 13; hornSeed ^= hornSeed >>> 17; hornSeed ^= hornSeed << 5; return (hornSeed >>> 0) / 4294967296; }
function hornSpark(kind) {
  // kind 0: kick trail (streams back past the rider) · 1: burst (passing a rival) · 2: slow mote (full charge)
  const H = HORN, S = H.S, o = H.si * HORN_SS, T = H.tip, a = hornRnd() * 6.2832; H.si = (H.si + 1) % HORN_NS;
  S[o + 9] = (hornRnd() * 6) | 0;
  if (kind === 2) { S[o] = T[0] + (hornRnd() - 0.5) * 0.05; S[o + 1] = T[1] + (hornRnd() - 0.5) * 0.04; S[o + 2] = T[2] - H.pz;
    S[o + 3] = Math.cos(a) * 0.16; S[o + 4] = 0.10 + hornRnd() * 0.22; S[o + 5] = 0.25 + hornRnd() * 0.45; S[o + 6] = S[o + 7] = 1.3 + hornRnd() * 0.8; S[o + 8] = 0.028 + hornRnd() * 0.02; S[o + 10] = 0.9; S[o + 11] = 0.12;
  } else { const b = kind === 1, s = b ? 0.7 + hornRnd() * 1.5 : 0.25 + hornRnd() * 0.8, sx = Math.cos(a) * s;
    const j = b ? 0.22 : 0.06; S[o] = T[0] + (hornRnd() - 0.5) * j; S[o + 1] = T[1] + (hornRnd() - 0.5) * j; S[o + 2] = T[2] - H.pz + hornRnd() * (b ? 0.3 : 0.1);
    S[o + 3] = sx + (sx < 0 ? -0.22 : 0.22); S[o + 4] = Math.sin(a) * s * 0.6 + 0.35; S[o + 5] = b ? 0.6 + hornRnd() * 2.6 : 1.1 + hornRnd() * 1.5;
    S[o + 6] = S[o + 7] = 0.8 + hornRnd() * 0.6; S[o + 8] = b ? 0.075 + hornRnd() * 0.06 : 0.055 + hornRnd() * 0.055; S[o + 10] = 1.0; S[o + 11] = -0.5; }
}
function hornUpdate(dt, p, buf) {
  const H = HORN; H.on = MT.name === 'unicorn' && !!buf.B;
  if (!H.on) { H.L[3] = 0; H.E[3] = 0; return; }
  const M = buf.B[B_HD], r = H.root, d = H.dir, l = H.len;
  xfP(M, r[0], r[1], r[2], H.base); xfP(M, r[0] + d[0] * l * 0.55, r[1] + d[1] * l * 0.55, r[2] + d[2] * l * 0.55, H.mid); xfP(M, r[0] + d[0] * l * 0.97, r[1] + d[1] * l * 0.97, r[2] + d[2] * l * 0.97, H.tip);
  const racing = state === 'playing' || state === 'finishing' || state === 'countdown' || state === 'paused';
  const tow = racing ? clamp(p.tow, 0, 1) : 0, kick = racing && p.spr && p.kick > 0.02 && p.kickT < KICK_FADE + 0.3, full = tow >= 0.999 && !p.spr;
  H.kick = kick;
  H.ch += ((kick ? Math.max(tow, 0.55) : tow) - H.ch) * Math.min(1, dt * 9);
  H.dim += ((racing && p.lock ? 1 : 0) - H.dim) * Math.min(1, dt * 4);
  H.fl = kick ? Math.exp(-p.kickT * 3.2) : H.fl * Math.exp(-dt * 6);
  let t = 0.16 + 0.03 * Math.sin(time * 1.7) + 0.62 * tow;                       // idle shimmer, brighter with the charge
  if (full) t += 0.10 + 0.10 * Math.sin(time * 4.2);                              // a gentle pulse when the charge is full
  if (kick) t = 1.0 + 0.45 * p.kick + 0.9 * H.fl;                                 // the kick: a flare, then a strong steady light
  t *= 1 - 0.72 * H.dim;                                                          // sprint locked: nearly out
  H.lv += (t - H.lv) * Math.min(1, dt * (t > H.lv ? 14 : 5));
  H.L[0] = H.mid[0]; H.L[1] = H.mid[1]; H.L[2] = H.mid[2]; H.L[3] = Math.min(0.85, Math.max(0, H.lv - 0.2) * 0.6);
  H.E[0] = H.ch; H.E[1] = H.lv; H.E[2] = time % 628.318; H.E[3] = 1;
  // sparkles: stepped here, in step with the picture (frozen while paused, cleared outside a race)
  H.pz = -p.x * SXM;
  if (state === 'paused') return;
  const S = H.S, live = state === 'playing' || state === 'finishing';
  for (let o = 0; o < HORN_NS * HORN_SS; o += HORN_SS) { if (S[o + 6] <= 0) continue; S[o + 6] = live ? S[o + 6] - dt : 0;
    S[o] += S[o + 3] * dt; S[o + 1] += S[o + 4] * dt; S[o + 2] += S[o + 5] * dt; S[o + 4] += S[o + 11] * dt; S[o + 5] += 1.2 * dt; }
  if (!live) { H.eT = H.mT = 0; for (let i = 0; i < R.riv.length; i++) { const rv = R.riv[i]; H.prev[rv.i] = rv.x > p.x ? 1 : 0; } return; }
  if (kick) { H.eT += dt * (30 + 20 * p.kick + 34 * H.fl); let g = 0; while (H.eT >= 1 && g++ < 3) { H.eT -= 1; hornSpark(0); } if (H.eT > 1) H.eT = 0; } else H.eT = 0;
  if (full && H.dim < 0.1) { H.mT += dt * 4; if (H.mT >= 1) { H.mT = 0; hornSpark(2); } }
  for (let j = 0; j < R.riv.length; j++) { const rv = R.riv[j], ah = rv.x > p.x ? 1 : 0; if (kick && H.prev[rv.i] === 1 && !ah) for (let i = 0; i < 10; i++) hornSpark(1); H.prev[rv.i] = ah; }
}
// horse program uniforms: the glow for the player's unicorn, nothing for everyone else
function hornUniforms(u, mine) { const on = mine && HORN.on; gl.uniform4fv(u.uHornL, on ? HORN.L : HORN.Z); gl.uniform4fv(u.uHornE, on ? HORN.E : HORN.Z); }
// soft additive halo billboards appended to the particle batch (o = float offset); returns the number added
function hornPut(D, o, P, s, c, a) { D[o] = P[0]; D[o + 1] = P[1]; D[o + 2] = P[2]; D[o + 3] = s; D[o + 4] = c[0]; D[o + 5] = c[1]; D[o + 6] = c[2]; D[o + 7] = a; D[o + 8] = 1; }
function hornHalo(D, o) {
  const H = HORN; if (!H.on) return 0;
  const lv = H.lv, pu = 0.9 + 0.1 * Math.sin(time * 7.3), k = fpView ? 1 : 2.2;
  hornPut(D, o, H.tip, (0.02 + 0.012 * lv + 0.02 * H.fl) * k, HORN_PEARL, Math.min(0.75, (0.22 + 0.28 * lv) * pu));
  hornPut(D, o + 9, H.mid, (0.075 + 0.05 * lv + 0.12 * H.fl) * k, HORN_VIOLET, Math.min(0.3, 0.03 + 0.10 * lv + 0.08 * H.fl));
  hornPut(D, o + 18, H.tip, (0.05 + 0.04 * lv + 0.10 * H.fl) * k, HORN_PEARL, Math.min(0.9, (0.3 + 0.35 * lv) * pu)); D[o + 26] = 4; // a four-point glint
  let n = 3; const S = H.S; o += 27;
  for (let q = 0, i = 0; q < HORN_NS * HORN_SS; q += HORN_SS, i++) { const l = S[q + 6]; if (l <= 0) continue; const f = l / S[q + 7], c = HORN_COLS[S[q + 9]];
    D[o] = S[q]; D[o + 1] = S[q + 1]; D[o + 2] = S[q + 2] + H.pz; D[o + 3] = S[q + 8] * (0.6 + 0.4 * f) * Math.min(1, 0.25 + (1 - f) * 5); D[o + 4] = c[0]; D[o + 5] = c[1]; D[o + 6] = c[2];
    D[o + 7] = S[q + 10] * Math.min(1, f * 2.2) * Math.min(1, (1 - f) * 12) * clamp((cam.z - D[o + 2] - 0.12) * 2.2, 0, 1) * (0.55 + 0.45 * Math.sin(l * 27 + i * 1.7)); D[o + 8] = 4; o += 9; n++; }
  return n;
}
