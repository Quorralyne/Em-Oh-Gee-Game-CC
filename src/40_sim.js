// ───────────────────────── race state ─────────────────────────
// FUN: tow-and-kick tuning (ported 1:1 from the 2D game; all simulation constants for the rule live here)
const TOW_CHARGE = 1.5,  // s tucked in a wake (sprint released) to fill the kick charge
  TOW_FADE = 3,          // s for the charge to leak away out of a wake
  TOW_SLOW = 0.25,       // the charge fills at full rate behind a rival running at base x TOW_CAP or faster, proportionally slower behind slower ones, never below this fraction
  TOW_CAP = 1.42,        // tucked in, you are pulled along at the rival's pace up to base x this
  TOW_REGEN = 11,        // stamina/s refilled in a wake
  SPR_MUL = 1.32,        // uncharged sprint (was 1.42)
  KICK_MUL = 0.34,       // extra sprint speed at full charge (x1.66 fading to x1.32)
  KICK_FADE = 2.6,       // s a full charge lasts while sprinting
  KICK_SHOW = 0.6,       // charge needed for a sprint to count (and show) as a kick
  SPR_DRAIN = 24,        // stamina/s while sprinting (unchanged)
  KICK_DRAIN = 0,        // extra stamina/s per unit of charge while kicking (tuning lever, off)
  BURN_T = 1.6,          // s burnt out (was 1.1)
  BURN_MUL = 0.75,       // speed while burnt out (was 0.88)
  LOCK_AT = 50,          // sprint stays locked after a burn-out until stamina is back to this
  CARROT = 8,            // stamina per carrot (was 14)
  RUNIN = 1200,          // last px of the race: no rival catch-up, no new rival kicks
  RK_MIN = 3,            // rivals with index >= this (the two fastest) tow and kick
  RK_CHARGE = 1.5, RK_WIND = 0.5, RK_TIME = 2.0, RK_MUL = 1.20, RK_CD = 6;
let spdL = 0;
let state = 'menu', time = 0, R = null, shake = 0, camX = 0, touchMode = false, finishDelay = 0, resultsT = 0, flash = 0;
try { touchMode = window.matchMedia && window.matchMedia('(pointer:coarse)').matches; } catch (e) {}
const inp = { jump: false, jp: false, duck: false, sprint: false, sp: false };

// ───────────────────────── fx: 3D particles, HUD toasts, screen confetti ─────────────────────────
// PT: world-space particles in metres (k 0 dust/smoke: soft lit puff · 1 spark: additive · 2 droplet · 3 confetti)
const NP = 384, PT = [];
for (let i = 0; i < NP; i++) PT.push({ a: 0, k: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, r: 1, g: 1, b: 1, al: 1, grav: 0, grow: 0 });
let pIdx = 0, fxLane = 0, plLat = 0, camReset = true;
const SP = [], TOAST = [];
const COLC = {};
function colOf(c) {
  let v = COLC[c]; if (v) return v;
  let m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) { const n = parseInt(m[1], 16); v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; }
  else { m = /(\d+)\D+(\d+)\D+(\d+)/.exec(c); v = m ? [m[1] / 255, m[2] / 255, m[3] / 255] : [1, 1, 1]; }
  v = v.map(x => x * x); // → linear-ish
  return COLC[c] = v;
}
function part3(k, x, y, z, vx, vy, vz, life, size, col, al, grav, grow) {
  const p = PT[pIdx]; pIdx = (pIdx + 1) % NP;
  p.a = 1; p.k = k; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.life = p.max = life; p.size = size; p.r = col[0]; p.g = col[1]; p.b = col[2]; p.al = al; p.grav = grav || 0; p.grow = grow || 0;
}
const GOLD = [1, 0.72, 0.2], WATER = [0.8, 0.9, 1], CONF = [[1, 0.25, 0.2], [0.2, 0.6, 1], [1, 0.8, 0.15], [0.3, 0.9, 0.4], [0.9, 0.3, 0.9]];
// legacy entry point used by the simulation code (sim units, side-on axes): mapped into the 3D world
function part(k, x, y, vx, vy, life, size, col, g, vr) {
  if (k === 2) { SP.push({ x, y, vx, vy, life, max: life, size, ch: col, g: g || 0, rot: 0, vr: vr || 0 }); if (SP.length > 60) SP.shift(); return; }
  const lx = (fxLane || plLat) + (Math.random() - 0.5) * 1.2, X = lx, Y = y * SYM, Z = -x * SXM;
  if (k === 0) part3(0, X, Y + 0.1, Z, (Math.random() - 0.5) * 1.2, Math.abs(vy) * SYM * 0.6 + 0.3, -vx * SXM * 0.25, life * 2.4, size * 0.035 + 0.25, colOf(col), 0.2, -0.4, 1.6);
  else if (k === 1) {
    if (col === '💧' || col === '💦') part3(2, X, Y, Z, (Math.random() - 0.5) * 3, vy * SYM, -vx * SXM, life * 1.3, 0.07, WATER, 0.8, 9.8, 0);
    else if (col === '🎉' || col === '🎊') part3(3, (Math.random() - 0.5) * 12, 3 + Math.random() * 4, Z - 4 - Math.random() * 10, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3, life * 1.6, 0.09, CONF[(Math.random() * 5) | 0], 1, 2.5, 0);
    else part3(1, X + (Math.random() - 0.5) * 0.8, Y + 0.6, Z - 1.5, (Math.random() - 0.5) * 3, vy * SYM * 0.5 + 1, -vx * SXM * 0.3 - R.p.speed * SXM * 0.9, life, 0.06, GOLD, 1, 4, 0);
  }
}
function dust(x, y, n, col, pow) {
  for (let i = 0; i < n; i++) part(0, x + (Math.random() - 0.5) * 30, y + Math.random() * 8, -60 - Math.random() * 140 * pow, 30 + Math.random() * 90 * pow, 0.35 + Math.random() * 0.35, 7 + Math.random() * 10, col, 120);
}
function burst(ch, x, y, n, pow, size) {
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = pow * (0.4 + Math.random() * 0.8); part(1, x, y, Math.cos(a) * v, Math.sin(a) * v + pow * 0.4, 0.5 + Math.random() * 0.5, size, ch, 900); }
}
function fxStep(dt) {
  for (let i = 0; i < NP; i++) {
    const p = PT[i]; if (!p.a) continue;
    p.life -= dt; if (p.life <= 0) { p.a = 0; continue; }
    p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt;
    if (p.k === 0) { const d = Math.exp(-dt * 2.2); p.vx *= d; p.vz *= d; p.vy *= d; }
    if (p.y < 0.02 && p.k !== 0) { p.y = 0.02; p.vy = 0; p.vx *= 0.5; p.vz *= 0.5; }
  }
  for (let i = SP.length - 1; i >= 0; i--) { const q = SP[i]; q.life -= dt; if (q.life <= 0) { SP.splice(i, 1); continue; } q.vy -= q.g * dt; q.x += q.vx * dt; q.y -= q.vy * dt; q.rot += q.vr * dt; }
  for (let i = TOAST.length - 1; i >= 0; i--) { TOAST[i].t += dt; if (TOAST[i].t > 1.1) TOAST.splice(i, 1); }
}

function mkHorse(x) { return { x, y: 0, vy: 0, speed: 0, ph: Math.random() * 6, sqx: 1, sqy: 1, duck: false, duckT: 0, stumble: 0, oi: 0, onT: false }; }

function genRace(seed) {
  const rng = mulberry(seed);
  const obs = [], picks = [], gants = [], gaps = [];
  const seen = {};
  for (let s = 0; s < NS; s++) {
    let x = s * L + 1100;                 // FLOW: every stage is its own race (standing start, own finish line)
    const end = (s + 1) * L - 1300;
    const tab = STAGE_OBS[s];
    let n = 0, lastKind = '';
    let starDone = false;
    while (x < end) {
      const prog = (x - s * L) / L, diff = s + prog;
      let name;
      for (let tries = 0; tries < 8; tries++) {
        let tot = 0; for (const t of tab) tot += t[1];
        let r = rng() * tot; name = tab[0][0];
        for (const t of tab) { r -= t[1]; if (r <= 0) { name = t[0]; break; } }
        const k = OT[name].kind;
        if (s === 0 && n < 3 && k !== 'low') continue;
        if (s === 0 && n < 5 && k === 'high') continue;
        if (name === 'tumble' && n < 2) continue;
        if (k === lastKind && k !== 'low' && rng() < 0.7) continue;
        break;
      }
      const T = OT[name];
      const o = { name, x, bx: x, w: T.w, h: T.h, y0: T.y0 || 0, kind: T.kind, e: T.e, size: T.size, vx: T.vx || 0, wob: T.wob || 0, ph: rng() * 6.28, hit: false, done: false, dead: false, hint: '' };
      if (T.kind === 'gap') { o.w = 190 + rng() * 60; gaps.push(o); }
      if (!seen[T.kind] && T.kind !== 'ball') { seen[T.kind] = 1; o.hint = T.kind === 'high' ? 'D' : T.kind === 'tall' ? 'UU' : 'U'; }
      obs.push(o); n++; lastKind = T.kind;
      // carrot above jumpable things
      if ((T.kind === 'low' || T.kind === 'gap') && rng() < 0.32) picks.push({ x: x + (T.kind === 'gap' ? o.w / 2 : 0), y: (T.kind === 'gap' ? 70 : T.h + 62), t: 0, got: false, ph: rng() * 6 });
      let after = x + (T.kind === 'gap' ? o.w : 0);
      // double obstacle combos later on
      if (T.kind === 'low' && !T.vx && !T.wob && diff > 1.2 && rng() < 0.2 + diff * 0.05) {
        const o2 = Object.assign({}, o, { x: x + 120, bx: x + 120, ph: rng() * 6, hint: '' }); obs.push(o2); after = x + 120;
      }
      const sp = lerp(880, 660, diff / 4) * (0.82 + rng() * 0.42);
      const nx = after + sp;
      // between-obstacle pickups
      const mid = (after + nx) / 2;
      if (!starDone && prog > 0.45 && sp > 620) { picks.push({ x: mid, y: 236, t: 1, got: false, ph: 0 }); starDone = true; }
      else if (rng() < 0.42 && sp > 560) {
        if (rng() < 0.5) picks.push({ x: mid, y: 46, t: 0, got: false, ph: rng() * 6 });
        else for (let i = -1; i <= 1; i++) picks.push({ x: mid + i * 62, y: 108 - Math.abs(i) * 34, t: 0, got: false, ph: rng() * 6 });
      }
      x = nx;
    }
  }
  // rail stage: roof-height carrots + signal gantries
  const s3 = 3 * L;
  for (let x = s3 + 2600; x < TOTAL - 900; x += 1350) gants.push({ x: x + rng() * 200, hit: false });
  for (let x = s3 + 2300; x < TOTAL - 700; x += 780) {
    let ok = true; for (const g of gants) if (Math.abs(g.x - x) < 170) ok = false;
    if (ok) picks.push({ x, y: ROOF + 50, t: 0, got: false, ph: rng() * 6 });
  }
  obs.sort((a, b) => a.bx - b.bx); picks.sort((a, b) => a.x - b.x);
  return { obs, picks, gants, gaps };
}

// FLOW: a race is ONE level. The world is still a strip of four stages (world x = level * L .. (level + 1) * L, which is what the
// renderer draws); R.race = cup 0/1, R.level = 0-3 (position in the strip), R.stage = absolute stage 0-7 (race * 4 + level),
// R.x0 / R.x1 = start line / finish line in world x. The menu backdrop (demo) runs the whole strip: x0 = 0, x1 = TOTAL.
const lvAt = x => R.demo ? stageAt(x) : R.level;
const DUST2 = ['#f2f5ff', '#8a6a48', '#8f8580', '#b9b3c6'], dustC = st => R.race === 1 ? DUST2[st] : BI[st].dust; // FLOW: hoof dust of cup 2 (snow, jungle earth, ash, city grit)
function newRace(demo, c, lv) {
  c = demo ? cup.race : clamp(c | 0, 0, 1); lv = demo ? 0 : clamp(lv | 0, 0, 3);
  const X0 = demo ? 0 : lv * L, X1 = demo ? TOTAL : (lv + 1) * L;
  const seed = (Math.random() * 1e9) | 0;
  const g = genRace(seed);
  const p = mkHorse(X0);
  Object.assign(p, { stam: 100, burn: 0, regen: 0, spr: false, inv: 0, star: 0, combo: 0, maxCombo: 0, carrots: 0, hits: 0, onG: true, jumps: 0, coy: 0, buf: 0, cut: false, rode: false, wade: false, rides: 0, dustT: 0, clopT: 0, warnT: 0, draft: 0, draftT: 0, drafts: 0, launch: 0, passes: 0,
    tow: 0, towS: false, lock: false, kicks: 0, burns: 0, // FUN: tow = kick charge 0..1, lock = sprint locked after a burn-out, kicks/burns = results counters
    towed: false, towV: 0, kick: 0, kickT: 9 }); // FUN (3D feedback only, never read by the rules): towed = being pulled along right now, towV = pace of the rival towing (sim units/s), kick = current kick strength 0..1 (charge while sprinting), kickT = s since the last kick started
  const riv = [];
  for (let i = 0; i < 5; i++) { const r = mkHorse(X0 + 50 + i * 52); r.i = i; r.skill = SKILL[i]; r.ph2 = Math.random() * 6; r.next = 5 + Math.random() * 9; r.fin = 0;
    r.tow = 0; r.wind = 0; r.kick = 0; r.kcd = 0; r.kicks = 0; // FUN: rival kick state (charge 0..1, wind-up s left, kick s left, cooldown s, count) - read by the HUD and free for the renderer
    r.hoofT = 0; // (feedback only: timer of the hoofbeats-behind sound)
    riv.push(r); }
  R = { seed, obs: g.obs, picks: g.picks, gants: g.gants, gaps: g.gaps, p, riv, t: 0, cd: 2.4, cdN: 4, demo: !!demo, stage: c * 4 + lv, race: c, level: lv, x0: X0, x1: X1, banner: null, finT: 0, place: 1, pl: 6, plT: 0, plPulse: 0, launched: false, early: false, pre: false, debug: false,
    train: { on: false, x: 0, speed: 800, warn: 0, chug: 0, n: 0 }, trig: [], results: null, newBest: false };
  if (lv === 3) for (let x = 3 * L + 1200; x < X1 - 3400; x += 3600) R.trig.push(x); // (rail / city level: a train every 3600, as dense as before)
  if (demo) { const x0 = 1500; p.x = x0; p.speed = 470; for (const r of riv) { r.x = x0 - 260 + r.i * 110; r.speed = 470; } }
  for (let i = 0; i < NP; i++) PT[i].a = 0;
  SP.length = 0; TOAST.length = 0; camReset = true;
}
function start() { startLevel(cup.race, 0, true); } // a fresh cup, from its first level
// FLOW: start level lv (0-3) of cup c (0-1) from the countdown. fresh = forget this cup session's level results first.
function startLevel(c, lv, fresh) {
  initAudio();
  c = clamp(c | 0, 0, 1); lv = clamp(lv | 0, 0, 3);
  cupSet(c, true);
  if (fresh || cupS.cup !== c) cupReset(c);
  for (let j = lv; j < 4; j++) cupS.res[j] = null; // FLOW: levels run in order: what was run from here on in an earlier pass no longer counts
  cupS.view = 'level'; cupS.fin = null;
  newRace(false, c, lv); state = 'countdown'; shake = 0; inp.jp = false; inp.sp = false; mus.biome = lv; mus.on = true; sfx.ui();
}
function toMenu() { if (cupS.fin) cupS.res = [null, null, null, null]; state = 'menu'; mus.on = false; newRace(true); } // FLOW: a cup that has had its table is over
function debugSkipTo(i) {
  i = clamp(i | 0, 0, 7); startLevel(i >> 2, i & 3); // FLOW: absolute stage i as its own race, already running
  state = 'playing'; R.cd = 0; R.debug = true; R.launched = true;
  const x = R.x0 + 150; const p = R.p;
  p.x = x; p.y = 0; p.vy = 0; p.onG = true; p.onT = false; p.speed = 440; R.train.on = false;
  R.train.n = 0;
  for (const r of R.riv) { r.x = x - 120 + r.i * 60; r.speed = 450; r.oi = 0; r.y = 0; }
  R.pl = place(); R.plT = 0;
}
function inGap(x) { const g = R.gaps; for (let i = 0; i < g.length; i++) { if (x > g[i].x + 14 && x < g[i].x + g[i].w - 14) return true; } return false; }
function pop(ch, size) { TOAST.push({ ch, size: size || 40, t: 0, dx: (TOAST.length % 3 - 1) * 46 }); if (TOAST.length > 6) TOAST.shift(); }

function stumble(p, heavy) {
  p.speed *= heavy ? 0.45 : 0.55; p.stumble = 0.5; p.inv = 1.2; p.combo = 0; p.hits++; p.stam = Math.max(0, p.stam - 8);
  p.tow = 0; // FUN: a hit drops your kick charge
  shake = 16; flash = 0.25; sfx.hit(); burst('⭐', p.x + 10, p.y + 60, 6, 320, 26);
  try { if (navigator.vibrate) navigator.vibrate(40); } catch (e) {}
}

function autoJump(e, dt, obs) {
  while (e.oi < obs.length && obs[e.oi].bx < e.x - 30) e.oi++;
  const o = obs[e.oi];
  if (o && e.y === 0 && o.x - e.x < e.speed * 0.26 + (o.kind === 'gap' ? 10 : 30)) {
    if (o.kind === 'high') e.duckT = 0.42;
    else if (o.kind === 'ball') { if (o.y0 < 110) { e.vy = 860; e.sqx = 0.8; e.sqy = 1.25; } }
    else { e.vy = o.kind === 'tall' ? 900 : o.kind === 'gap' ? 820 : 700; e.sqx = 0.8; e.sqy = 1.25; }
    e.oi++;
  }
  e.duckT -= dt; e.duck = e.duckT > 0;
  if (e.y > 0 || e.vy > 0) {
    e.vy -= GRAV * dt; e.y += e.vy * dt;
    if (e.y <= 0) { e.y = 0; e.vy = 0; e.sqx = 1.2; e.sqy = 0.8; }
  }
}
function animHorse(e, dt) {
  e.ph += e.speed * dt * 0.024;
  const k = Math.min(1, dt * 11); e.sqx += (1 - e.sqx) * k; e.sqy += (1 - e.sqy) * k;
}

function updRivals(dt) {
  const p = R.p;
  for (const r of R.riv) {
    const st = lvAt(r.x);
    let v = RS[st] * r.skill * (1 + 0.05 * Math.sin(R.t * 0.37 + r.ph2));
    const d = r.x - p.x;
    // keep the pack in sight: rivals far ahead ease up (less so for the fast ones, and not at all on the run-in), stragglers push
    if (d > 250) v *= 1 - Math.min(RB_SLOW[r.i], (d - 250) / 900) * clamp((R.x1 - 1200 - r.x) / 2200, 0, 1);
    // FUN: the top two rivals chase harder and from closer, but not at all on the run-in
    else if (r.i >= RK_MIN) { if (d < -250) v *= 1 + Math.min(0.10, (-d - 250) / 1500) * clamp((R.x1 - RUNIN - r.x) / 2200, 0, 1); }
    else if (d < -420) v *= 1 + Math.min(RB_FAST, (-d - 420) / 2400);
    if (R.demo) v = 470 + r.i * 4 - (r.x - p.x + 100 - r.i * 70) * 0.3;
    // FUN: rival tow-and-kick. Sitting 34-250 px behind the player charges r.tow (RK_CHARGE s); when full the rival
    // telegraphs for RK_WIND s (r.wind) and then kicks at xRK_MUL for RK_TIME s, followed by RK_CD s of cooldown.
    // Fairness: no charging while the player is stumbling / invulnerable after a hit; no new kick on the run-in.
    else if (r.i >= RK_MIN) {
      r.kcd = Math.max(0, r.kcd - dt);
      if (r.kick > 0) { r.kick -= dt; v *= RK_MUL; }
      else if (r.wind > 0) { r.wind -= dt; if (r.wind <= 0) { r.wind = 0; if (r.x <= R.x1 - RUNIN) { r.kick = RK_TIME; r.kcd = RK_CD; r.kicks++; sfx.rkick(); } } }
      else if (d < -34 && d > -250 && r.kcd <= 0 && r.stumble <= 0 && r.x <= R.x1 - RUNIN && state === 'playing') {
        if (p.stumble <= 0 && p.inv <= 0) r.tow += dt / RK_CHARGE;
        if (r.tow >= 1) { r.tow = 0; r.wind = RK_WIND; sfx.wind(); }
      } else r.tow = Math.max(0, r.tow - dt / 3);
      // (first-person feedback, no effect on the rules) the rival is behind the camera: its hoofbeats get louder and quicker as it charges
      if (r.x < p.x && state === 'playing') {
        const lv = r.kick > 0 ? 1 : r.wind > 0 ? 0.9 : r.tow;
        if (lv > 0.05) { r.hoofT -= dt; if (r.hoofT <= 0) { r.hoofT = lerp(0.2, 0.105, lv); sfx.hoof(lv * clamp(1.25 - (p.x - r.x) / 500, 0.4, 1)); } } else r.hoofT = 0;
      }
    }
    if (r.stumble > 0) { r.stumble -= dt; v *= 0.5; }
    else if (!R.demo) { r.next -= dt; if (r.next <= 0) { r.stumble = 0.8; r.next = 7 + Math.random() * 10; r.speed *= 0.6; fxLane = LANE[r.i]; dust(r.x, 0, 6, dustC(st), 1); fxLane = 0; } }
    if (r.x > R.x1 + 300) v = 0;
    r.speed += clamp(v - r.speed, -600 * dt, 520 * dt);
    r.x += r.speed * dt;
    autoJump(r, dt, R.obs); animHorse(r, dt);
    if (!r.fin && r.x >= R.x1 && !R.demo) r.fin = R.t;
  }
}

function updObstacles(dt) {
  const px = R.p.x, obs = R.obs;
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (o.bx > px + 1500) break;
    if (o.bx < px - 900 || o.dead) continue;
    if (o.vx) o.x += o.vx * dt;
    if (o.wob) o.x = o.bx + Math.sin(time * 2.2 + o.ph) * o.wob;
    if (o.kind === 'ball') o.y0 = Math.abs(Math.sin(time * 2.1 + o.ph)) * 215;
  }
}

function updTrain(dt) {
  const tr = R.train, p = R.p;
  { const dd = tr.on ? Math.max(0, p.x - tr.x, tr.x - TLEN - p.x) : 1e9; trainRumble(tr.on && state !== 'paused' ? clamp(1 - dd / 2600, 0, 1) * (p.onT ? 1 : 0.8) : 0); }
  if (!tr.on) {
    if (tr.n < R.trig.length && p.x > R.trig[tr.n] && p.x < R.x1 - 3000 && state === 'playing') {
      tr.on = true; tr.n++; tr.x = Math.max(camX, p.x - VW) - 700; tr.speed = Math.max(800, p.speed + 420); tr.warn = 2.2; sfx.horn();
    }
    return;
  }
  // charges in from behind, rolls past slowly enough to board, then pulls away so the next one can come
  let want = 1020;
  if (!p.onT) want = Math.max(800, p.speed + (tr.x < p.x ? 420 : tr.x - TLEN < p.x ? 250 : 620));
  tr.speed += clamp(want - tr.speed, -900 * dt, 900 * dt);
  tr.x += tr.speed * dt;
  tr.warn -= dt;
  const sx = tr.x - camX;
  if (sx > -TLEN && sx - TLEN < VW) {
    tr.chug -= dt;
    if (tr.chug <= 0) { tr.chug = 0.13; sfx.chug(); if (shake < 2.5) shake = 2.5; fxLane = TRAINX; part(0, tr.x - 60, 200, -40, 80, 1.4, 30, '#b9bcc8', -60); fxLane = 0; }
  }
  if (tr.x - TLEN > camX + VW + 400 && !p.onT) tr.on = false;
}

function updPlayer(dt) {
  const p = R.p, tr = R.train, fin = state !== 'playing';
  const st = lvAt(p.x);
  p.inv = Math.max(0, p.inv - dt); p.stumble = Math.max(0, p.stumble - dt); p.star = Math.max(0, p.star - dt); p.burn = Math.max(0, p.burn - dt);
  let grounded = p.onG || p.onT;
  // perfect start: tap sprint right on the green light
  if (inp.sp) {
    inp.sp = false;
    if (!fin && !R.launched && R.t < 0.35) { R.launched = true; p.launch = 0.8; p.speed = Math.max(p.speed, 260); pop('🚀', 58); sfx.launch(); shake = 7; burst('✨', p.x - 20, 40, 8, 320, 24); }
  }
  p.launch = Math.max(0, p.launch - dt);
  // FUN: sprint lock after a burn-out, and a sprint that starts on a charged tow is a KICK
  if (p.lock && p.stam >= LOCK_AT) p.lock = false;
  const want = inp.sprint && !p.lock && p.burn <= 0 && p.stumble <= 0 && !fin && !(p.onT && inp.duck);
  const wasSpr = p.spr;
  p.spr = want && p.stam > 0;
  p.kickT += dt;
  if (p.spr && !wasSpr && p.tow >= KICK_SHOW) { p.kicks++; p.kickT = 0; pop('💨', 52); sfx.kick(); if (shake < 5) shake = 5; }
  if (p.spr) {
    p.stam -= (SPR_DRAIN + KICK_DRAIN * p.tow) * dt; p.regen = 0.35;
    if (p.stam < 28) { p.warnT -= dt; if (p.warnT <= 0) { p.warnT = 0.2; sfx.warn(); } }
    // FUN: burn-out is longer, slower, drops the charge and locks sprint (see LOCK_AT)
    if (p.stam <= 0) { p.stam = 0; p.burn = BURN_T; p.spr = false; p.lock = true; p.tow = 0; p.burns++; sfx.burn(); pop('🥵', 46); }
  } else { p.regen -= dt; if (p.regen <= 0) p.stam = Math.min(100, p.stam + 13 * dt); } // FUN: no faster refill while burnt out (was 20/s)
  // FUN: TOW (replaces the passive slipstream). In a rival's wake (34-250 px behind, on the ground) stamina refills,
  // and with sprint released the kick charge p.tow fills; tv = pace of the fastest rival in the window.
  let dr = false, tv = 0;
  if (p.onG && !fin && !R.demo) { const rv = R.riv; for (let i = 0; i < 5; i++) { const d = rv[i].x - p.x; if (d > 34 && d < 250) { dr = true; if (rv[i].speed > tv) tv = rv[i].speed; } } }
  p.draft += ((dr ? 1 : 0) - p.draft) * Math.min(1, dt * 7);
  if (!p.spr) p.tow = dr ? Math.min(1, p.tow + dt / TOW_CHARGE * clamp((tv / (430 + 22 * st) - 1) / (TOW_CAP - 1), TOW_SLOW, 1)) : Math.max(0, p.tow - dt / TOW_FADE); // FUN: a faster rival's wake charges the kick faster (behind a slow one, kicking at once is the better move)
  if (p.tow >= 1 && !p.towS) { p.towS = true; sfx.clear(12); } else if (p.tow < 0.5) p.towS = false; // (one "charged" chime per charge)
  if (dr) {
    p.stam = Math.min(100, p.stam + TOW_REGEN * dt); p.drafts += dt;
    
  }
  const base = 430 + 22 * st;
  let tgt = base * (1 + Math.min(p.combo, 10) * 0.012);
  // FUN: KICK = sprint speed scales with the charge, which fades while you sprint; tucked in (not sprinting) you are towed at the rival's pace
  if (p.spr) { tgt *= SPR_MUL + KICK_MUL * p.tow; p.tow = Math.max(0, p.tow - dt / KICK_FADE); }
  else if (dr && p.burn <= 0) tgt = Math.max(tgt, Math.min(tv, base * TOW_CAP));
  if (p.burn > 0) tgt *= BURN_MUL; // FUN: was 0.88
  p.towed = dr && !p.spr && p.burn <= 0; p.towV = dr ? tv : 0; p.kick = p.spr ? p.tow : 0; // (for the HUD / renderer only)
  if (p.launch > 0) tgt = Math.max(tgt, base * 1.35);
  if (p.star > 0) tgt = base * 1.62;
  if (p.stumble > 0) tgt = base * 0.55;
  p.wade = p.onG && inGap(p.x);
  if (p.wade) tgt *= 0.5;
  // the roof is a timed burst: you drift back along the cars (faster while crouching), sprinting slows the drift
  if (p.onT) tgt = tr.speed - 180 + (p.spr ? 60 : 0) - (inp.duck ? 240 : 0);
  if (fin) tgt = 0;
  const acc = p.speed < tgt ? (p.onT ? 2600 : 900) : (fin ? 330 : p.wade ? 1700 : grounded ? 700 : 150);
  p.speed += clamp(tgt - p.speed, -acc * dt, acc * dt);
  p.x += p.speed * dt;

  // jumping
  p.buf = Math.max(0, p.buf - dt); p.coy = Math.max(0, p.coy - dt);
  if (inp.jp) { p.buf = 0.14; inp.jp = false; }
  if (fin) p.buf = 0;
  p.duck = inp.duck && grounded && !fin;
  if (p.buf > 0) {
    if (grounded || p.coy > 0) {
      p.vy = p.wade ? J1 * 0.82 : J1; p.onG = p.onT = false; p.coy = 0; p.jumps = 1; p.buf = 0; p.cut = false; p.sqx = 0.74; p.sqy = 1.3; grounded = false;
      sfx.jump(); dust(p.x - 20, p.y, 5, dustC(st), 1);
    } else if (p.jumps < 2) {
      p.vy = J2; p.jumps = 2; p.buf = 0; p.cut = false; p.sqx = 0.78; p.sqy = 1.26; sfx.jump2();
      // beside the train a double jump always reaches the roof, however short the taps
      if (tr.on && p.y < ROOF && p.x > tr.x - TLEN + 60 && p.x < tr.x - LOCO + 60) { p.vy = Math.max(J2, Math.sqrt(2 * GRAV * (ROOF + 18 - p.y))); p.cut = true; }
      for (let i = 0; i < 5; i++) part(1, p.x - 20 + i * 10, p.y, (Math.random() - 0.5) * 120, -60 - Math.random() * 80, 0.5, 20, '✨', 200);
    }
  }
  if (!grounded) {
    let g = GRAV; if (inp.duck) g *= 2.3;
    if (!inp.jump && p.vy > 240 && !p.cut) { p.vy *= 0.5; p.cut = true; }
    const py = p.y;
    p.vy -= g * dt; p.y += p.vy * dt;
    if (tr.on && p.vy <= 0 && py >= ROOF && p.y <= ROOF && p.x > tr.x - TLEN + 8 && p.x < tr.x - LOCO + 4) {
      p.y = ROOF; p.vy = 0; p.onT = true; p.rode = true; p.jumps = 0; p.sqx = 1.28; p.sqy = 0.74;
      if (!p.landedT) {
        sfx.board(); p.rides++; shake = 6;
        // boarding grace: a signal gantry too close to react to after touchdown swings clear (green light)
        for (const g of R.gants) if (!g.hit && g.x > p.x - 30 && g.x < p.x + 0.55 * Math.max(700, tr.speed - 180)) { g.hit = true; g.pass = true; }
      }
      p.landedT = true;
      dust(p.x, ROOF, 6, '#dddddd', 1);
    } else if (p.y <= 0) {
      p.y = 0; p.vy = 0; p.onG = true; p.jumps = 0; p.rode = false; p.landedT = false; p.sqx = 1.3; p.sqy = 0.72; sfx.land();
      if (inGap(p.x)) { sfx.splash(); burst('💦', p.x, 10, 8, 300, 26); p.combo = 0; p.speed *= 0.6; }
      else dust(p.x, 0, 9, dustC(st), 1.4);
    }
  } else if (p.onT) {
    if (!tr.on || p.x < tr.x - TLEN + 4 || p.x > tr.x - LOCO + 12) { p.onT = false; p.coy = 0.1; p.jumps = 1; }
  } else if (p.onG) {
    const w = inGap(p.x);
    if (w && !p.wasWade) { sfx.splash(); burst('💦', p.x + 10, 10, 7, 280, 24); p.combo = 0; }
    p.wasWade = w;
  }
  if (!p.onG) p.wasWade = false;

  // gallop fx
  animHorse(p, dt);
  if (p.onG || p.onT) {
    p.dustT -= dt * (p.speed / 440);
    if (p.dustT <= 0) {
      p.dustT = p.spr || p.star > 0 ? 0.035 : 0.075;
      if (p.wade) part(1, p.x - 10, 14, -80 - Math.random() * 80, 160 + Math.random() * 120, 0.45, 18, '💧', 900);
      else part(0, p.x - 34, p.y + 2, -40 - Math.random() * 90, 20 + Math.random() * 70, 0.3 + Math.random() * 0.3, 6 + Math.random() * (p.spr ? 12 : 8), p.onT ? '#e8e8ee' : dustC(st), 100);
    }
    p.clopT -= dt * (p.speed / 440);
    if (p.clopT <= 0) { p.clopT = 0.115; sfx.clop(0.05); }
  }
  if (p.star > 0 && Math.random() < dt * 40) part(1, p.x - 30 + Math.random() * 30, p.y + Math.random() * 90, -160, 0, 0.5, 22, Math.random() < 0.5 ? '✨' : '⭐', 0, 5);
  if (fin) return;

  // collisions
  const hh = p.duck ? 46 : 84, y0 = p.y, y1 = p.y + hh, obs = R.obs;
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (o.bx > p.x + 500) break;
    if (o.bx < p.x - 700 || o.dead || o.kind === 'gap') continue;
    const dx = o.x - p.x;
    if (!o.done && dx + o.w / 2 < -24) {
      o.done = true;
      if (!o.hit && !p.onT && !p.rode) {
        p.combo++; if (p.combo > p.maxCombo) p.maxCombo = p.combo; p.stam = Math.min(100, p.stam + 3); sfx.clear(p.combo);
        part(1, p.x - 10, p.y + 100, -30, 90, 0.5, 20, '✨', 0);
        if (p.combo % 5 === 0) pop('🔥', 48);
      }
    }
    if (o.hit || o.done) continue;
    if (Math.abs(dx) < o.w / 2 + 22 && y1 > o.y0 + 2 && y0 < o.y0 + o.h) {
      if (p.star > 0) {
        o.dead = true; o.done = true; shake = 9; sfx.hit(); p.combo++; if (p.combo > p.maxCombo) p.maxCombo = p.combo;
        dust(o.x, o.y0 + o.h / 2, 10, '#c9b79a', 2.2);
        burst('✨', o.x, o.y0 + o.h / 2, 6, 300, 24);
      } else if (p.inv <= 0) {
        o.hit = true; stumble(p, false);
      }
    }
  }
  if (p.rode) {
    for (const g of R.gants) {
      if (!g.hit && Math.abs(g.x - p.x) < 24 && y1 > ROOF + 60 && y0 < ROOF + 130) {
        g.hit = true;
        if (p.star > 0) continue;
        stumble(p, true);
        if (p.onT) { p.onT = false; p.vy = 260; p.jumps = 2; p.speed = 300; }
      }
    }
  }
  const pk = R.picks;
  for (let i = 0; i < pk.length; i++) {
    const k = pk[i];
    if (k.x > p.x + 80) break;
    if (k.got || k.x < p.x - 80) continue;
    if (Math.abs(k.x - p.x) < 48 && k.y + 24 > y0 - 6 && k.y - 24 < y1 + 10) {
      k.got = true;
      if (k.t === 0) { p.carrots++; p.stam = Math.min(100, p.stam + CARROT); sfx.carrot(); // FUN: carrots give less and no longer shorten a burn-out
        burst('✨', k.x, k.y, 4, 200, 18);  }
      else { p.star = 4.2; p.stam = 100; p.burn = 0; sfx.star(); burst('⭐', k.x, k.y, 10, 420, 28); shake = 8; flash = 0.2; }
    }
  }

  // finish (FLOW: this level's own line; there is no stage change inside a race any more)
  if (p.x >= R.x1) {
    R.finT = R.t; let place = 1; for (const r of R.riv) if (r.fin) place++;
    R.place = place; state = 'finishing'; finishDelay = 2.3; sfx.finish(); mus.on = false; shake = 10; flash = 0.35;
    for (const r of R.riv) if (!r.fin) r.fin = -(R.t + (R.x1 - r.x) / Math.max(r.speed, 320) + 0.05);
    const res = [{ me: true, t: R.finT, ic: '🏇' }];
    for (const r of R.riv) res.push({ me: false, t: Math.abs(r.fin), ri: r.i });
    res.sort((a, b) => a.t - b.t); R.results = res;
    R.newBest = cupFinish(); // FLOW: points, medal and best time of this level (85_cup.js)
    for (let i = 0; i < 40; i++) part(1, R.x1 + Math.random() * 500 - 100, 260 + Math.random() * 200, (Math.random() - 0.3) * 400, 100 + Math.random() * 300, 1.6 + Math.random(), 28, ['🎉', '🎊', '✨', '⭐'][i & 3], 500, 6);
  }
}

function step(dt) {
  if (flash > 0) flash -= dt;
  if (shake > 0) shake = Math.max(0, shake - dt * 34);
  if (state === 'paused') return;
  time += dt;
  if (state === 'menu') {
    const p = R.p; p.speed = 470; p.x += p.speed * dt;
    autoJump(p, dt, R.obs); animHorse(p, dt); updRivals(dt); updObstacles(dt);
    p.dustT -= dt; if (p.dustT <= 0 && p.y === 0) { p.dustT = 0.08; part(0, p.x - 34, 2, -40 - Math.random() * 90, 20 + Math.random() * 70, 0.45, 8 + Math.random() * 6, dustC(stageAt(p.x)), 100); }
    mus.biome = stageAt(p.x);
    if (p.x > L - 1200) newRace(true); // ART: the menu backdrop stays inside the chosen cup's first level
  } else if (state === 'countdown') {
    R.cd -= dt; const n = Math.ceil(R.cd / 0.8); // three lights, 0.8 s apart
    if (n !== R.cdN && n >= 1 && n <= 3) { R.cdN = n; sfx.beep(false); }
    // jumping the lights forfeits the rocket start (a hair early still counts)
    if (inp.sp && !R.launched) { if (R.cd < 0.08) R.pre = true; else if (R.cd < 1.0) { R.launched = R.early = true; pop('🚫', 46); sfx.lose(); } }
    inp.jp = false; inp.sp = false;
    if (R.cd <= 0) { state = 'playing'; sfx.beep(true); R.banner = { t: -0.9, s: R.level }; inp.sp = R.pre && !R.launched; }
  } else if (state === 'playing' || state === 'finishing' || state === 'finished') {
    R.t += dt;
    updPlayer(dt); updRivals(dt); updObstacles(dt); updTrain(dt);
    if (state === 'playing') {
      const pl = place();
      if (pl !== R.pl) {
        R.plT += dt;
        if (R.plT > 0.28) {
          const q = R.p;
          if (pl < R.pl) { pop(MED[pl - 1], 50); sfx.pass(); q.passes++; }
          else { sfx.lose(); }
          R.pl = pl; R.plT = 0; R.plPulse = 1;
        }
      } else R.plT = 0;
    }
    if (R.plPulse > 0) R.plPulse = Math.max(0, R.plPulse - dt * 2.2);
    if (state === 'finishing') { finishDelay -= dt; if (finishDelay <= 0) { state = 'finished'; resultsT = 0; } }
    if (state === 'finished') { resultsT += dt; if (Math.random() < dt * 5 && R.place <= 3) part(2, Math.random() * W, -20, (Math.random() - 0.5) * 80, -120 - Math.random() * 120, 3.5, 26 * U, ['🎉', '🎊', '⭐', '🥕'][(Math.random() * 4) | 0], -160, 3); }
  }
  if (R.banner) { R.banner.t += dt; if (R.banner.t > 2.2) R.banner = null; }
  camX = R.p.x - 300; // (legacy: the train logic measures against this)
  { const p = R.p, b0 = 430 + 22 * lvAt(p.x); spdL += dt * (0.6 + 0.7 * clamp((p.speed - b0 * 0.8) / (b0 * 0.62), 0, 1)); }
  fxStep(dt);
}
