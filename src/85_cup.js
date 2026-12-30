// ───────────────────────── race select + trophies ─────────────────────────
// Two races, each four stages. The chosen race lives under emohgee.derby.race; what was won (and the best time per
// race) under emohgee.derby.trophies as { v: 1, r: [{ won, wins, best, place }, ...] }. The older emohgee.derby.best
// ({ time, place }) stays the record of race 1: it is read once to seed race 1 here and rewritten whenever race 1 improves.
//   menu draw      cupMenuLayout(); cupDrawChooser(...cup.L.race)       (any rectangle works; cupMenuLayout fits it around the mount row)
//   menu input     if (cupTap(x, y)) return;      if (cupKey(e.code)) return;
//   race start     cupStart()                      (after newRace: remembers which race this run is)
//   finish line    R.newBest = cupFinish()         (replaces the old best/newBest bookkeeping)
//   results card   cupDrawResults(x, y, pw, ph, PU)
//   tests          cupApi(window.__game)           (race, setRace(i), trophies)
const CUP_N = 2, CUP_ICONS = [['🏜️', '🏞️', '🏖️', '🛤️'], ['🏔️', '🌴', '🌋', '🌃']];
const cup = {
  race: 0,
  tro: [{ won: false, wins: 0, best: 0, place: 0 }, { won: false, wins: 0, best: 0, place: 0 }],
  bs: ['', ''],                                   // best times, formatted once
  onChange: null,                                 // (race) => …   the menu picked another race (e.g. swap the backdrop)
  onTrophy: null,                                 // (race, firstTime) => …   the trophy has just landed on the results card
  L: { race: [0, 0, 0, 0], mount: [0, 0, 0, 0] }, // menu rectangles from cupMenuLayout()
  hit: [[0, 0, 0, 0], [0, 0, 0, 0]], lv: [0, 1].map(() => [0, 1, 2, 3].map(() => [0, 0, 0])), box: [0, 0, 0, 0], row: false, selT: -9
};
function cupSave() {
  try {
    localStorage.setItem('emohgee.derby.race', '' + cup.race);
    localStorage.setItem('emohgee.derby.trophies', JSON.stringify({ v: 2, r: cup.tro.map(t => ({ won: t.won, wins: t.wins, best: t.best || null, place: t.place || null })) }));
  } catch (e) {}
}
function cupFmt() { for (let i = 0; i < CUP_N; i++) cup.bs[i] = cup.tro[i].best ? fmt(cup.tro[i].best) : ''; }
// FLOW: levels are separate races and a cup is four of them. Per-level records (best time, best place = medal) live under
// emohgee.derby.levels as { v: 1, c: [[{ best, place } x4] x2] }; cup.tro[i] now holds the cup's trophy and its best TOTAL time
// (trophies storage v: 2 - records of the old single 4-stage race are not comparable and are dropped).
const CUP_PTS = [10, 7, 5, 3, 2, 1];
const cupLv = [0, 1].map(() => [0, 1, 2, 3].map(() => ({ best: 0, place: 0 })));
// the cup being played: results of its levels so far (null = not run), which results picture is up, the final table
const cupS = { cup: -1, res: [null, null, null, null], view: 'level', fin: null };
let cupV2 = false;
function cupReset(c) { cupS.cup = c; cupS.res = [null, null, null, null]; cupS.view = 'level'; cupS.fin = null; }
function cupSaveLv() { try { localStorage.setItem('emohgee.derby.levels', JSON.stringify({ v: 1, c: cupLv.map(a => a.map(r => ({ best: r.best || null, place: r.place || null }))) })); } catch (e) {} }
const cupReached = (c, k) => k === 0 || cupLv[c][k - 1].place > 0; // a level opens once the one before it has been finished
(function cupLoadLv() {
  try {
    const o = JSON.parse(localStorage.getItem('emohgee.derby.levels') || 'null');
    if (o && Array.isArray(o.c)) for (let c = 0; c < 2; c++) for (let k = 0; k < 4; k++) {
      const s = o.c[c] && o.c[c][k], r = cupLv[c][k]; if (!s || typeof s !== 'object') continue;
      r.best = typeof s.best === 'number' && s.best > 0 && isFinite(s.best) ? s.best : 0;
      r.place = s.place >= 1 && s.place <= 6 ? Math.floor(s.place) : 0;
    }
  } catch (e) {}
})();
(function cupLoad() {
  try { const r = parseInt(localStorage.getItem('emohgee.derby.race'), 10); if (r >= 0 && r < CUP_N) cup.race = r; } catch (e) {}
  try {
    const o = JSON.parse(localStorage.getItem('emohgee.derby.trophies') || 'null');
    if (o && o.v === 2 && Array.isArray(o.r)) for (let i = 0; i < CUP_N; i++) { cupV2 = true;
      const s = o.r[i], t = cup.tro[i]; if (!s || typeof s !== 'object') continue;
      t.won = s.won === true; t.wins = s.wins > 0 ? Math.floor(s.wins) : t.won ? 1 : 0;
      t.best = typeof s.best === 'number' && s.best > 0 && isFinite(s.best) ? s.best : 0;
      t.place = s.place >= 1 && s.place <= 6 ? Math.floor(s.place) : 0;
    }
  } catch (e) {}
  // race 1 and the older single record are the same thing: whichever is better wins, in both directions
  // emohgee.derby.best = best total time of cup 1 (an older single-race record there is ignored until a cup is completed)
  const t0 = cup.tro[0];
  best = cupV2 && t0.best ? { time: t0.best, place: t0.place || 6 } : null;
  cupFmt();
})();
function cupSet(i, quiet) {
  i = clamp(Math.floor(+i) || 0, 0, CUP_N - 1);
  if (i === cup.race) return false;
  cup.race = i; cup.selT = time; cupSave();
  if (!quiet) sfx.ui();
  if (state === 'menu' && R) newRace(true); // (the menu backdrop belongs to the chosen cup: R.race)
  if (cup.onChange) cup.onChange(i);
  return true;
}
const cupBest = () => cup.tro[cup.race].best; // best time of the chosen race in seconds (0: none yet)
// at a level's finish line (R.place, R.finT, R.results set): points for everyone, the level's medal and best time; returns "new best"
function cupFinish() {
  const c = R.race, lv = R.level, rec = cupLv[c][lv], pl = R.place, ft = R.finT, pts = [0, 0, 0, 0, 0, 0], tm = [0, 0, 0, 0, 0, 0];
  R.results.forEach((e, i) => { e.pts = CUP_PTS[i]; const k = e.me ? 0 : 1 + e.ri; pts[k] = CUP_PTS[i]; tm[k] = e.t; }); // (index 0 = player, 1 + i = rival i)
  const nb = !R.debug && (!rec.best || ft < rec.best);
  if (!R.debug) { if (nb) rec.best = ft; if (!rec.place || pl < rec.place) rec.place = pl; cupSaveLv(); }
  if (cupS.cup !== c) cupReset(c);
  cupS.res[lv] = { cup: c, level: lv, stage: c * 4 + lv, place: pl, time: ft, medal: pl <= 3 ? MED[pl - 1] : '', points: pts[0], pts, times: tm, newBest: nb, best: rec.best || ft, debug: !!R.debug };
  cupS.view = 'level'; cupS.fin = null; R.cup = null; R.bestS = rec.best ? fmt(rec.best) : '';
  return nb;
}
// after the fourth level: the cup table. Most points wins; equal points go to the better total time (and then to the player).
// The trophy needs all four levels run in this cup session.
function cupFinal() {
  const c = cupS.cup, tot = [0, 0, 0, 0, 0, 0], tt = [0, 0, 0, 0, 0, 0]; let full = true, dbg = false;
  for (let lv = 0; lv < 4; lv++) { const r = cupS.res[lv]; if (!r) { full = false; continue; } dbg = dbg || r.debug; for (let k = 0; k < 6; k++) { tot[k] += r.pts[k]; tt[k] += r.times[k]; } }
  const order = [0, 1, 2, 3, 4, 5].sort((a, b) => tot[b] - tot[a] || tt[a] - tt[b] || a - b);
  const place = order.indexOf(0) + 1, won = full && place === 1, t = cup.tro[c], first = won && !t.won; let nb = false;
  if (full && !dbg) {
    nb = !t.best || tt[0] < t.best; if (nb) t.best = tt[0];
    if (!t.place || place < t.place) t.place = place;
    if (won) { t.won = true; t.wins++; }
    cupV2 = true; cupSave(); cupFmt();
    if (c === 0) { best = { time: t.best, place: t.place }; saveBest(); }
  }
  const top = order[0] === 0 ? order[1] : order[0], gap = tot[top] - tot[0];
  cupS.fin = { cup: c, full, place, won, trophy: won, points: tot[0], time: tt[0], newBest: nb, table: order.map(k => ({ me: k === 0, ri: k - 1, points: tot[k], time: tt[k] })) };
  R.cup = { race: c, won, first, gap, gs: gap > 0 ? '+' + gap : place > 1 ? '+' + Math.max(0, tt[0] - tt[top]).toFixed(2) + 's' : '', ws: t.wins > 1 ? '×' + t.wins : '', newBest: nb, landed: false };
  cupS.view = 'cup'; resultsT = 0; sfx.ui();
}
// results picture actions. next: the next level / the cup table after level 4 / back to the menu from the cup table
const cupFull = () => cupS.cup === R.race && cupS.res.every(r => r);
function cupNext() {
  if (state !== 'finished') return false;
  if (cupS.view === 'cup') toMenu(); else if (R.level < 3) startLevel(R.race, R.level + 1); else if (cupFull()) cupFinal(); else toMenu(); // (a cup joined part-way has no table: its last level leads home)
  return true;
}
function cupRetry() { if (state !== 'finished') return false; if (cupS.view === 'cup') startLevel(R.race, 0, true); else startLevel(R.race, R.level); return true; }
function cupApi(g) {
  const def = (k, get) => Object.defineProperty(g, k, { get, configurable: true, enumerable: true });
  def('race', () => cup.race); def('cup', () => state === 'menu' ? cup.race : R.race); def('level', () => R.demo ? 0 : R.level);
  def('levelResults', () => cupS.res.map(r => r ? Object.assign({}, r) : null));
  def('cupResults', () => cupS.fin); def('view', () => state === 'finished' ? cupS.view : '');
  def('levels', () => cupLv.map(a => a.map(r => ({ best: r.best || null, place: r.place || null, medal: r.place >= 1 && r.place <= 3 ? MED[r.place - 1] : '' }))));
  def('trophies', () => ({ won: cup.tro.map(t => t.won), wins: cup.tro.map(t => t.wins), best: cup.tro.map(t => t.best || null), place: cup.tro.map(t => t.place || null) }));
  g.setRace = g.setCup = i => { cupSet(i, true); return cup.race; };
  g.startLevel = (c, lv) => { startLevel(c, lv); return R.stage; };
  g.next = () => cupNext(); g.retry = () => cupRetry(); g.menu = () => { if (state !== 'menu') toMenu(); };
  return g;
}
// the fanfare is a hook: audio code that defines sfx.trophy before this file loads replaces it
if (!sfx.trophy) sfx.trophy = function () {
  if (!AC) return; const t = AC.currentTime;
  noise(0.12, 0.3, 180, 0.8, t, 'lowpass');
  [784, 988, 1175, 1568].forEach((f, i) => tone(f, i === 3 ? 0.9 : 0.14, 'square', 0.1, 0, t + 0.05 + i * 0.09));
  [1568, 2093, 2637, 3136].forEach((f, i) => tone(f, 0.5, 'sine', 0.05, 0, t + 0.42 + i * 0.06));
  [392, 494, 587].forEach(f => tone(f, 1.0, 'triangle', 0.09, 0, t + 0.32));
};

// ── art: trophy silhouette outline, glow + rays, glint ──
const cupArt = { ol: {}, ray: null, gl: null, glG: null };
function cupTro() { return spr('🏆', BIG); }
function cupOutline(col) {
  let o = cupArt.ol[col]; if (o) return o;
  const s = cupTro(), pad = 14, w = s.w + pad * 2, h = s.h + pad * 2, th = 9;
  const sil = document.createElement('canvas'); sil.width = w; sil.height = h; const sg = sil.getContext('2d');
  sg.drawImage(s.c, pad, pad); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = col; sg.fillRect(0, 0, w, h);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  for (let k = 0; k < 20; k++) g.drawImage(sil, Math.cos(k * 0.31416) * th, Math.sin(k * 0.31416) * th);
  g.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 3; k++) g.drawImage(sil, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.16; g.drawImage(sil, 0, 0);
  return cupArt.ol[col] = { c, w, h, cx: s.cx + pad, cy: s.cy + pad, m: s.m };
}
function cupDrawOutline(col, x, y, size) { const o = cupOutline(col), k = size / o.m; ctx.drawImage(o.c, x - o.cx * k, y - o.cy * k, o.w * k, o.h * k); }
function cupRay() {
  if (cupArt.ray) return cupArt.ray;
  const N = 320, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
  g.translate(N / 2, N / 2); g.fillStyle = '#ffe9a0';
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, d = i & 1 ? 0.085 : 0.13; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - d) * N, Math.sin(a - d) * N); g.lineTo(Math.cos(a + d) * N, Math.sin(a + d) * N); g.closePath(); g.fill(); }
  g.globalCompositeOperation = 'destination-in';
  let rg = g.createRadialGradient(0, 0, 0, 0, 0, N / 2); rg.addColorStop(0, 'rgba(0,0,0,0.75)'); rg.addColorStop(0.45, 'rgba(0,0,0,0.45)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(-N / 2, -N / 2, N, N);
  g.globalCompositeOperation = 'source-over';
  rg = g.createRadialGradient(0, 0, 0, 0, 0, N / 2); rg.addColorStop(0, 'rgba(255,236,170,0.75)'); rg.addColorStop(0.4, 'rgba(255,205,90,0.3)'); rg.addColorStop(1, 'rgba(255,190,60,0)');
  g.fillStyle = rg; g.fillRect(-N / 2, -N / 2, N, N);
  return cupArt.ray = c;
}
// a band of light sliding across the trophy (f 0..1), kept inside its silhouette
function cupGlint(x, yBot, size, f) {
  const s = cupTro(); let c = cupArt.gl, g = cupArt.glG;
  if (!c) { c = cupArt.gl = document.createElement('canvas'); c.width = s.w; c.height = s.h; g = cupArt.glG = c.getContext('2d'); }
  g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, s.w, s.h);
  const bx = (f * 1.8 - 0.4) * s.w, bw = s.w * 0.2;
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.moveTo(bx, 0); g.lineTo(bx + bw, 0); g.lineTo(bx + bw - s.h * 0.45, s.h); g.lineTo(bx - s.h * 0.45, s.h); g.closePath(); g.fill();
  g.globalCompositeOperation = 'destination-in'; g.drawImage(s.c, 0, 0);
  const k = size / s.m, op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(c, x - s.cx * k, yBot - s.bot * k, s.w * k, s.h * k); ctx.globalCompositeOperation = op;
}

// ── menu ──
// Where the race chooser goes on the menu, from the same numbers drawMenu and drawMountRow use for the title, the play
// button, the mount row and the chips. Portrait: between the play button and the mount row. Landscape: right of the play
// button (the mount row sits bottom-left). cup.L.mount is the rectangle the mount row is expected in (for reference).
function cupMenuLayout() {
  const Lr = cup.L.race, Lm = cup.L.mount, g = 10 * U;
  const es = Math.min(86 * U, W / 8.6, H * 0.17), titleBot = H * (portrait ? 0.14 : 0.18) + es * 0.85;
  const py = H * (portrait ? 0.36 : 0.53), pr0 = Math.min(52 * U, H * 0.09);
  if (portrait) {
    const c = Math.min(1.15 * U, (W - 30) / 324), chipTop = H - 20 - SAB - 42 * c * 2.82, ts = Math.min(80, (W - SAL - SAR - 28 - 24) / 4);
    Lm[2] = ts * 4 + 24; Lm[3] = ts; Lm[0] = W / 2 - Lm[2] / 2; Lm[1] = chipTop - 12 - ts;
    const top = py + pr0 + (touchMode ? 58 : 62) * U, bot = Lm[1] - 7 - g, av = Math.max(40, bot - top);
    const w = Math.min(W - SAL - SAR - 24 * U, 440 * U), rh = Math.min(av, 200 * U);
    Lr[0] = W / 2 - w / 2; Lr[1] = top + (av - rh) / 2; Lr[2] = w; Lr[3] = rh;
  } else {
    const cs = Math.min(1.5, W / 860), chipTop = H - 55 * cs - SAB, ts = clamp(Math.min(66, H * 0.165, (W / 2 - 96 - SAL - 16 - 24) / 4), 44, 66);
    Lm[2] = ts * 4 + 24; Lm[3] = ts; Lm[0] = SAL + 16; Lm[1] = chipTop - 12 - ts;
    const top = titleBot + g, bot = chipTop - 12, av = Math.max(40, bot - top);
    const off = pr0 * 1.3 + 22 * U, w = Math.min(W / 2 - off - SAR - 14 * U, 400 * U), rh = Math.min(av, 200 * U);
    Lr[0] = W / 2 + off; Lr[1] = clamp(py - rh / 2, top, Math.max(top, bot - rh)); Lr[2] = w; Lr[3] = rh;
  }
  return cup.L;
}
// the two races as two large tap targets inside the given rectangle (stacked, or side by side when it is very wide)
function cupDrawChooser(x, y, w, h) {
  const row = w > h * 4.2 || h < 122 * U, g = Math.min(10 * U, (row ? w : h) * 0.06), cw = row ? (w - g) / 2 : w, chh = row ? h : (h - g) / 2;
  cup.row = row; cup.box[0] = x; cup.box[1] = y; cup.box[2] = w; cup.box[3] = h;
  for (let i = 0; i < CUP_N; i++) cupCard(i, x + (row ? i * (cw + g) : 0), y + (row ? 0 : i * (chh + g)), cw, chh);
}
function cupCard(i, x, y, w, h) {
  const sel = i === cup.race, t = cup.tro[i], hb = cup.hit[i], rad = Math.min(h * 0.32, 22 * U), ic = CUP_ICONS[i];
  hb[0] = x; hb[1] = y; hb[2] = w; hb[3] = h;
  const pt = time - cup.selT, pop = sel && pt >= 0 && pt < 0.3 ? Math.sin(pt / 0.3 * Math.PI) * 0.035 : 0;
  if (pop) { x -= w * pop / 2; y -= h * pop / 2; w *= 1 + pop; h *= 1 + pop; }
  const cy = y + h / 2, bw = sel ? 4 * U : 1.5 * U;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); rr(x + 2 * U, y + 5 * U, w, h, rad); ctx.fill();
  ctx.fillStyle = sel ? '#fff7dc' : 'rgba(14,16,30,0.62)'; ctx.beginPath(); rr(x, y, w, h, rad); ctx.fill();
  ctx.strokeStyle = sel ? '#ffb703' : 'rgba(255,255,255,0.3)'; ctx.lineWidth = bw; ctx.beginPath(); rr(x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(1, rad - bw / 2)); ctx.stroke();
  // keyboard hint
  let lx = x + h * 0.16;
  if (!touchMode) {
    const ks = Math.min(22 * U, h * 0.4), kx = lx, ky = cy - ks / 2;
    ctx.fillStyle = sel ? '#b8a780' : 'rgba(255,255,255,0.28)'; ctx.beginPath(); rr(kx, ky + 2 * U, ks, ks, 5 * U); ctx.fill();
    ctx.fillStyle = sel ? '#fff' : 'rgba(255,255,255,0.85)'; ctx.beginPath(); rr(kx, ky, ks, ks, 5 * U); ctx.fill();
    txt(cup.row ? (i ? 'E' : 'Q') : (i ? '↓' : '↑'), kx + ks / 2, ky + ks / 2 + U * 0.5, ks * 0.62, '#3a3550', 'center');
    lx += ks + h * 0.08;
  }
  // the four stages, then the trophy slot: beside them on a wide card, under them on a narrow one
  const nar = w < h * 2.7, tw = nar ? 0 : Math.min(h * 1.15, w * 0.27), ax = lx, aw = x + w - tw - ax - (nar ? h * 0.12 : 0);
  const es = Math.min(h * (nar ? 0.42 : 0.6), aw / 4.25), gp = aw / 4, ey = nar ? y + h * 0.35 : cy;
  if (!sel) ctx.globalAlpha = 0.72;
  // FLOW: the cup's four levels: each is a tap target on the chosen card once reached; its medal (or a tick) sits on its corner
  for (let k = 0; k < 4; k++) {
    const ex = ax + gp * (k + 0.5), open = cupReached(i, k), pl = cupLv[i][k].place, lh = cup.lv[i][k]; lh[0] = ex; lh[1] = ey; lh[2] = open ? Math.min(gp * 0.5, es * 0.75) : 0;
    ctx.globalAlpha = (sel ? 1 : 0.72) * (open ? 1 : 0.32);
    if (sel && open) { ctx.fillStyle = 'rgba(255,183,3,0.22)'; ctx.beginPath(); ctx.arc(ex, ey, es * 0.62, 0, 6.3); ctx.fill(); }
    E(ic[k], ex, ey - (sel && open ? Math.max(0, Math.sin(time * 3.4 - k * 0.7)) * es * 0.1 : 0), es * 0.9);
    ctx.globalAlpha = 1;
    if (pl >= 1 && pl <= 3) E(MED[pl - 1], ex + es * 0.36, ey + es * 0.36, es * 0.52);
    else if (pl) { ctx.fillStyle = sel ? '#8a7a5a' : 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(ex + es * 0.36, ey + es * 0.36, es * 0.1, 0, 6.3); ctx.fill(); }
    else if (!open) E('🔒', ex + es * 0.34, ey + es * 0.34, es * 0.36);
  }
  ctx.globalAlpha = 1;
  const bs = cup.bs[i];
  let tx, tyy, ts, fs, bx2, by2, al;
  if (nar) { fs = Math.min(13 * U, h * 0.17); ts = h * 0.3; tyy = y + h * 0.75; tx = bs ? x + w / 2 - fs * 1.9 : x + w / 2; bx2 = tx + ts * 0.62; by2 = tyy + U; al = 'left'; }
  else {
    ctx.fillStyle = sel ? 'rgba(90,42,10,0.16)' : 'rgba(255,255,255,0.16)'; ctx.fillRect(x + w - tw - U, y + h * 0.2, 2 * U, h * 0.6);
    fs = Math.min(13 * U, h * 0.2, tw * 0.2); ts = Math.min(h * (bs ? 0.5 : 0.62), tw * 0.62); tx = x + w - tw / 2 - h * 0.04; tyy = cy - (bs ? fs * 0.7 : 0); bx2 = tx; by2 = cy + ts * 0.5 + fs * 0.25; al = 'center';
  }
  if (t.won) {
    E('🏆', tx, tyy, ts);
    const tw2 = Math.sin(time * 2.6 + i * 2.1); if (tw2 > 0) { ctx.globalAlpha = tw2; E('✨', tx + ts * 0.42, tyy - ts * 0.36, ts * 0.42); ctx.globalAlpha = 1; }
  } else { ctx.globalAlpha = sel ? 0.5 : 0.6; cupDrawOutline(sel ? '#7a4a12' : '#ffffff', tx, tyy, ts); ctx.globalAlpha = 1; }
  if (bs) txt(bs, bx2, by2, fs, sel ? (t.won ? '#8a5200' : '#8a7a5a') : (t.won ? '#ffd23f' : 'rgba(255,255,255,0.75)'), al);
}
// menu taps: true when the tap belonged to the chooser (so it must not start the race)
function cupTap(px, py) {
  if (state !== 'menu') return false;
  const b = cup.box; if (!(b[2] > 0) || px < b[0] - 6 || px > b[0] + b[2] + 6 || py < b[1] - 6 || py > b[1] + b[3] + 6) return false;
  let bi = 0, bd = 1e9; // (a tap in the gap between the two goes to the nearer one)
  for (let i = 0; i < CUP_N; i++) { const h = cup.hit[i], dx = Math.max(h[0] - px, 0, px - h[0] - h[2]), dy = Math.max(h[1] - py, 0, py - h[1] - h[3]), d = dx + dy; if (d < bd) { bd = d; bi = i; } }
  if (bi === cup.race) for (let k = 0; k < 4; k++) { const l = cup.lv[bi][k]; if (l[2] > 0 && Math.hypot(px - l[0], py - l[1]) < l[2]) { startLevel(bi, k); return true; } } // FLOW: straight into a reached level
  cupSet(bi); return true;
}
// menu keys: up / down pick race 1 / race 2, Q / E step back / forward. Space, Enter, left / right and 1-4 are left alone.
function cupKey(code) {
  if (state !== 'menu') return false;
  if (code === 'ArrowUp') cupSet(0); else if (code === 'ArrowDown') cupSet(1);
  else if (code === 'KeyQ') cupSet((cup.race + CUP_N - 1) % CUP_N); else if (code === 'KeyE') cupSet((cup.race + 1) % CUP_N);
  else return false;
  return true;
}

// ── results card ── (x, y, pw, ph, PU: the card rectangle and unit drawResults uses; call it in place of the old best-time lines)
function cupDrawResults(x, y, pw, ph, PU) {
  const c = R.cup; if (!c) return;
  const a = clamp(resultsT / 0.35, 0, 1), cx = x + pw / 2, t = cup.tro[c.race], ly = y + 185 * PU;
  // on the card, under the time: new best / the best time of this race
  if (c.newBest) { pill(cx - 52 * PU, ly - 13 * PU, 104 * PU, 26 * PU, '#ff5a4d'); txt('NEW BEST', cx, ly + PU, 13 * PU, '#fff', 'center'); }
  else if (cup.bs[c.race]) { txt('BEST', cx - 6 * PU, ly + PU, 12 * PU, '#b3a480', 'right'); txt(cup.bs[c.race], cx, ly + PU, 15 * PU, '#8a7a5a', 'left'); }
  // the trophy sits beside the card when there is room, else on top of it, else on its corner
  const side = (W - pw) / 2 - Math.max(SAL, SAR), big = c.won;
  let bx, by, sz;
  if (side >= 150 * PU) { sz = Math.min(120 * PU, side * 0.62); bx = x + pw + Math.min(side / 2, 110 * PU); by = y + ph * 0.36; }
  else if (y - SAT >= 96 * PU) { sz = 88 * PU; bx = cx; by = y - (big ? 46 : 34) * PU; }
  else { sz = 58 * PU; bx = big ? x + pw - 34 * PU : cx; by = big ? y + 14 * PU : Math.max(SAT + 22 * PU, y - 6 * PU); }
  const tt = resultsT - 0.6;
  if (!big) {
    // not this time: the empty outline and how far ahead the winner was
    const k = smooth(clamp(tt / 0.3 + 1, 0, 1)), pwd = 168 * PU, phh = 46 * PU, wide = sz > 80 * PU && side >= 150 * PU;
    ctx.globalAlpha = a * k;
    if (wide) {
      cupDrawOutline('#ffffff', bx, by, sz);
      pill(bx - 62 * PU, by + sz * 0.62, 124 * PU, 36 * PU, 'rgba(8,10,24,0.72)');
      E('🥇', bx - 42 * PU, by + sz * 0.62 + 18 * PU, 22 * PU); txt(c.gs, bx - 24 * PU, by + sz * 0.62 + 19 * PU, 17 * PU, '#fff', 'left');
    } else {
      pill(bx - pwd / 2, by - phh / 2, pwd, phh, 'rgba(8,10,24,0.78)');
      cupDrawOutline('#ffffff', bx - pwd / 2 + 28 * PU, by, 32 * PU);
      E('🥇', bx - pwd / 2 + 66 * PU, by, 22 * PU); txt(c.gs, bx - pwd / 2 + 84 * PU, by + PU, 18 * PU, '#fff', 'left');
    }
    ctx.globalAlpha = a; return;
  }
  if (tt < 0) return;
  // won: the trophy drops in, lands with a bounce, then shines
  const FALL = 0.42, tl = tt - FALL, base = by + sz * 0.5;
  if (tl < 0) { const f = tt / FALL; dB(cupTro(), bx, base - (1 - f * f) * (base + sz), sz, false, 0, 0.94, 1.08); return; }
  if (!c.landed) { c.landed = true; if (sfx.trophy) sfx.trophy(); if (cup.onTrophy) cup.onTrophy(c.race, c.first); }
  const sh = clamp(tl * 2.5, 0, 1), ray = cupRay(), rs = sz * (2.5 + Math.sin(time * 2.2) * 0.12), op = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * sh;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(time * 0.45); ctx.drawImage(ray, -rs / 2, -rs / 2, rs, rs); ctx.restore();
  ctx.globalCompositeOperation = op; ctx.globalAlpha = a;
  const e = Math.exp(-tl * 7) * Math.cos(tl * 21), hop = Math.abs(Math.sin(tl * 8.5)) * Math.exp(-tl * 5) * sz * 0.22, sw = Math.sin(time * 2.4) * 0.05 * sh;
  dB(cupTro(), bx, base - hop, sz, false, sw, 1 + e * 0.24, 1 - e * 0.3);
  const gp = (tl % 2.4) / 0.6; if (gp < 1 && Math.abs(e) < 0.03) { ctx.save(); ctx.translate(bx, base); ctx.rotate(sw); cupGlint(0, 0, sz, gp); ctx.restore(); }
  // landing burst, then twinkles
  if (tl < 0.8) {
    const n = c.first ? 14 : 9, f = tl / 0.8, d = sz * (0.35 + 1.25 * (1 - (1 - f) * (1 - f)));
    ctx.globalAlpha = a * (1 - f);
    for (let i = 0; i < n; i++) { const an = i * 6.2832 / n + 0.3; E(i & 1 ? '✨' : '⭐', bx + Math.cos(an) * d, by + Math.sin(an) * d * 0.8 - f * sz * 0.1, sz * (0.26 - f * 0.1)); }
  }
  for (let i = 0; i < 5; i++) {
    const tw = Math.sin(time * (2.2 + hash(i, 31) * 2) + i * 1.9); if (tw <= 0) continue;
    ctx.globalAlpha = a * tw * sh; E('✨', bx + (hash(i, 32) - 0.5) * sz * 1.5, by + (hash(i, 33) - 0.55) * sz * 1.2, sz * (0.2 + hash(i, 34) * 0.16));
  }
  ctx.globalAlpha = a;
  if (c.ws) { pill(bx - 24 * PU, base + 4 * PU, 48 * PU, 24 * PU, 'rgba(8,10,24,0.72)'); txt(c.ws, bx, base + 17 * PU, 14 * PU, '#ffd23f', 'center'); }
}
