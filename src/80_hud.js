// ───────────────────────── HUD ─────────────────────────
function txt(s, x, y, size, col, align, stroke, weight) {
  const f = (weight || '800') + ' ' + size + 'px ' + TF; if (ctx._f !== f) { ctx.font = f; ctx._f = f; }
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size * 0.16); ctx.strokeStyle = stroke; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
}
// text that changes rarely (timer, counters): rasterised into its own little canvas only when the string changes
const TXC = {};
function txtC(id, str, x, y, size, col) {
  let t = TXC[id]; if (!t) { t = TXC[id] = { c: document.createElement('canvas'), g: null, s: null, z: 0, col: '', d: 0 }; t.g = t.c.getContext('2d'); }
  if (t.s !== str || t.z !== size || t.col !== col || t.d !== DPR) {
    t.s = str; t.z = size; t.col = col; t.d = DPR;
    const g = t.g, f = '800 ' + size + 'px ' + TF; g.setTransform(1, 0, 0, 1, 0, 0); g.font = f;
    const w = Math.ceil(g.measureText(str).width * DPR) + 6, h = Math.ceil(size * 1.5 * DPR);
    if (t.c.width < w || t.c.height !== h) { t.c.width = w + 24; t.c.height = h; } else g.clearRect(0, 0, t.c.width, h);
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.font = f; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(str, 2 / DPR, size * 0.75);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(t.c, Math.round(x * DPR) - 2, Math.round((y - size * 0.75) * DPR)); ctx.setTransform(TS, 0, 0, TS, TX, TY);
}
// static UI chrome is drawn once into a device-resolution layer and blitted; only the moving parts are drawn per frame
const hudL = { c: null, g: null, key: '' }, chipL = { c: null, g: null, key: '' };
function layer(Lr, key, x, y, w, h, draw) {
  const X = Math.floor(x * DPR), Y = Math.floor(y * DPR), cw = Math.ceil((x + w) * DPR) - X, chh = Math.ceil((y + h) * DPR) - Y;
  if (cw < 1 || chh < 1) return;
  if (Lr.key !== key) {
    Lr.key = key;
    if (!Lr.c) { Lr.c = document.createElement('canvas'); Lr.g = Lr.c.getContext('2d'); }
    Lr.c.width = cw; Lr.c.height = chh; Lr.g._f = ''; Lr.g.imageSmoothingQuality = 'high';
    const main = ctx; ctx = Lr.g; setT(DPR, -X, -Y);
    try { draw(); } finally { ctx = main; setT(DPR); }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(Lr.c, X, Y); ctx.setTransform(TS, 0, 0, TS, TX, TY);
}
function pill(x, y, w, h, col) { ctx.fillStyle = col; ctx.beginPath(); rr(x, y, w, h, Math.min(h / 2, w / 2)); ctx.fill(); }
const btn = { mute: [0, 0, 0], pause: [0, 0, 0], duck: [0, 0, 0], sprint: [0, 0, 0], play: [0, 0, 0] };
const SEGC = ['#f2a94e', '#62b84f', '#35c3df', '#7a6aa8'];
function place() { let n = 1; const p = R.p; for (const r of R.riv) if (r.x > p.x) n++; return n; }

function rr(x, y, w, h, r) { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
// rival marker: jockey silks as a two-tone cap
function silkDot(i, x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 6.3); ctx.fill();
  ctx.fillStyle = SILKC[i]; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.beginPath(); ctx.arc(x, y, r, Math.PI * 1.15, Math.PI * 1.85); ctx.closePath(); ctx.fill();
}
// what the next obstacle wants, shown as it enters the action window (depth timing is harder in first person)
const cue = { k: '', a: 0, t: 9 };
function nextCue() {
  const p = R.p; let best = 9, kind = '';
  if (state !== 'playing') return ['', 9];
  if (p.onT || p.rode) { for (const g of R.gants) { if (g.hit || g.x < p.x - 10) continue; const t = (g.x - p.x) / Math.max(p.speed, 200); if (t < best) { best = t; kind = 'D'; } break; } return [kind, best]; }
  const obs = R.obs;
  for (let i = 0; i < obs.length; i++) { const o = obs[i]; if (o.bx > p.x + 1500) break; if (o.done || o.dead || o.hit || o.x + o.w / 2 < p.x) continue;
    const t = (o.x - o.w / 2 - 22 - p.x) / Math.max(p.speed - (o.vx || 0), 200); if (t < best) { best = t; kind = o.kind === 'high' ? 'D' : o.kind === 'tall' ? 'UU' : o.kind === 'ball' ? '' : 'U'; } }
  return [kind, best];
}
function drawCue() {
  const c = nextCue(), on = c[0] && c[1] < 1.15 && c[1] > -0.05;
  if (on) { cue.k = c[0]; cue.t = c[1]; }
  cue.a += ((on ? 1 : 0) - cue.a) * 0.3; if (cue.a < 0.03) return;
  const urgent = cue.t < 0.45, s = (portrait ? 46 : 42) * U * (1 + (urgent ? 0.18 * Math.abs(Math.sin(time * 16)) : 0)), x = W / 2, y = H * (portrait ? 0.335 : 0.3);
  ctx.globalAlpha = cue.a * 0.92;
  const dn = cue.k === 'D', n = cue.k === 'UU' ? 2 : 1, wd = s * (n > 1 ? 2.5 : 1.55);
  pill(x - wd / 2, y - s * 0.72, wd, s * 1.44, dn ? 'rgba(20,110,200,0.72)' : cue.k === 'UU' ? 'rgba(220,90,20,0.75)' : 'rgba(30,150,70,0.72)');
  for (let i = 0; i < n; i++) E(dn ? '⬇️' : '⬆️', x + (i - (n - 1) / 2) * s * 1.02, y + (dn ? 1 : -1) * Math.abs(Math.sin(time * 9 + i)) * s * 0.07, s);
  ctx.globalAlpha = 1;
}
function drawToasts() {
  for (const t of TOAST) { const a = t.t < 0.12 ? t.t / 0.12 : clamp((1.1 - t.t) / 0.35, 0, 1); ctx.globalAlpha = a; E(t.ch, W / 2 + t.dx * U, H * (portrait ? 0.47 : 0.5) - t.t * 70 * U, t.size * U * (1 + Math.max(0, 0.15 - t.t) * 3)); }
  ctx.globalAlpha = 1;
}
let hudTn = -1, hudTs = '';
function drawHUD() {
  const p = R.p, m = 12 * U + SAL, mr = 12 * U + SAR, vs = state === 'paused' ? pausedFrom : state;
  const bx = m + 6 * U, bwid = W - m - mr - 12 * U, by = 30 * U + SAT, bh = 12 * U, ry = 86 * U + SAT, bs = 20 * U;
  btn.pause[0] = W - mr - bs; btn.pause[1] = ry; btn.pause[2] = bs + 6;
  btn.mute[0] = W - mr - bs * 3 - 6 * U; btn.mute[1] = ry; btn.mute[2] = bs + 6;
  const sx = m + 88 * U, sw = Math.min(250 * U, btn.mute[0] - bs - 10 * U - sx), sh = 22 * U;
  const ix = sx + 20 * U, barX = sx + 38 * U, barW = sw - 50 * U;
  const ty = oneRow ? ry : ry + 42 * U, hh = (oneRow ? 44 : 30) * U, c0 = oneRow ? sx + sw + 8 * U : m;
  // everything that never moves: bar track, biome icons, pill backgrounds, buttons
  layer(hudL, cv.width + '|' + cv.height + '|' + W + '|' + U + '|' + SAT + '|' + SAL + '|' + SAR + '|' + (muted ? 1 : 0) + (state === 'paused' ? 1 : 0) + (oneRow ? 1 : 0) + R.stage, 0, 0, W, ty + hh / 2 + 4 * U, () => {
    pill(bx - 3 * U, by - 3 * U, bwid + 6 * U, bh + 6 * U, 'rgba(0,0,0,0.45)');
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = SEGC[R.level]; ctx.fillRect(bx, by, bwid, bh); // FLOW: the bar is the current level only
    ctx.globalAlpha = 1;
    E(CUP_ICONS[R.race][R.level], bx + 11 * U, by + bh + 13 * U, 18 * U);
    E('🏁', bx + bwid - 6 * U, by + bh + 13 * U, 18 * U);
    pill(m, ry - 22 * U, 78 * U, 44 * U, 'rgba(0,0,0,0.45)');
    txt('/6', m + 56 * U, ry + 3 * U, 17 * U, 'rgba(255,255,255,0.8)', 'center');
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.arc(btn.pause[0], ry, bs, 0, 6.3); ctx.fill(); ctx.beginPath(); ctx.arc(btn.mute[0], ry, bs, 0, 6.3); ctx.fill();
    E(state === 'paused' ? '▶️' : '⏸️', btn.pause[0], ry, 24 * U); E(muted ? '🔇' : '🔊', btn.mute[0], ry, 24 * U);
    pill(sx, ry - 22 * U, sw, 44 * U, 'rgba(0,0,0,0.45)');
    pill(barX, ry - sh / 2, barW, sh, 'rgba(255,255,255,0.2)');
    pill(c0, ty - hh / 2, 104 * U, hh, 'rgba(0,0,0,0.45)');
    E('⏱️', c0 + 16 * U, ty, 18 * U);
  });
  // progress
  const lp = x => clamp((x - R.x0) / (R.x1 - R.x0), 0, 1), pr = lp(p.x);
  if (pr > 0) { ctx.fillStyle = SEGC[R.level]; ctx.fillRect(bx, by, bwid * pr, bh); }
  // FLOW: four pips = the cup's levels: this cup run's medal (or place) on the ones done, a ring on the current one
  for (let k = 0; k < 4; k++) {
    const qx = bx + bwid / 2 + (k - 1.5) * 24 * U, qy = by + bh + 13 * U, q = cupS.cup === R.race ? cupS.res[k] : null, cur = k === R.level;
    ctx.fillStyle = cur ? '#fff' : 'rgba(0,0,0,0.5)'; ctx.beginPath(); ctx.arc(qx, qy, (cur ? 9.5 : 8) * U, 0, 6.3); ctx.fill();
    ctx.fillStyle = cur ? SEGC[k] : 'rgba(255,255,255,0.28)'; ctx.beginPath(); ctx.arc(qx, qy, (cur ? 7 : 4) * U, 0, 6.3); ctx.fill();
    if (q && (!cur || vs === 'finished')) { if (q.place <= 3) E(MED[q.place - 1], qx, qy, 17 * U); else txt('' + q.place, qx, qy + U, 11 * U, '#fff', 'center'); }
  }
  for (const r of R.riv) silkDot(r.i, bx + bwid * lp(r.x), by - 8 * U, 5.5 * U);
  dS(horseSpr(0), bx + bwid * pr, by - 6 * U, 28 * U, true);
  // place
  const pl = vs === 'playing' ? R.pl : vs === 'countdown' ? place() : R.place, pp = 1 + R.plPulse * 0.35;
  if (R.plPulse > 0) pill(m, ry - 22 * U, 78 * U, 44 * U, 'rgba(40,150,70,' + (0.45 + R.plPulse * 0.4) + ')');
  if (pl <= 3) E(MED[pl - 1], m + 22 * U, ry, 34 * U * pp); else txt('' + pl, m + 22 * U, ry + U, 30 * U * pp, '#fff', 'center');
  // stamina
  const low = p.spr && p.stam < 28;
  const full = p.tow >= 1 && !p.spr && vs === 'playing'; // FUN: kick fully charged
  E(p.star > 0 ? '⭐' : p.burn > 0 || p.lock ? '🥵' : low ? '⚠️' : p.draft > 0.4 || p.tow > 0.5 ? '💨' : '⚡', ix, ry, 26 * U * (p.spr ? 1 + Math.sin(time * 30) * 0.1 : full ? 1.12 + Math.abs(Math.sin(time * 12)) * 0.22 : 1));
  const f = p.stam / 100;
  if (f > 0.02) {
    let col = f < 0.28 ? '#ff5a4d' : p.draft > 0.4 ? '#6fe3ff' : '#ffd23f';
    if (low && Math.sin(time * 30) > 0) col = '#fff';
    if (p.burn > 0) col = Math.sin(time * 20) > 0 ? '#8d8d99' : '#b5b5c0';
    else if (p.lock) col = '#9a9aa6'; // FUN: grey while sprint is locked after a burn-out
    if (p.star > 0) col = 'hsl(' + ((time * 400) % 360 | 0) + ',95%,62%)';
    pill(barX, ry - sh / 2, Math.max(sh, barW * f), sh, col);
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(barX + sh / 2, ry - sh / 2 + 3 * U, Math.max(0, barW * f - sh), 4 * U);
  }
  // FUN: feedback - unlock tick at LOCK_AT while sprint is locked; kick charge strip under the stamina bar (flashes when full, drains while kicking)
  if (p.lock) { const lx = barX + barW * LOCK_AT / 100; ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(lx - 2.5 * U, ry - sh / 2 - 4 * U, 5 * U, sh + 8 * U); ctx.fillStyle = '#fff'; ctx.fillRect(lx - 1.5 * U, ry - sh / 2 - 3 * U, 3 * U, sh + 6 * U); }
  if (p.tow > 0.02 && vs === 'playing') {
    const cy = ry + sh / 2 + 1.5 * U, ch = 7 * U, fl = p.tow >= 1 && Math.sin(time * 24) > 0;
    pill(barX - U, cy - U, barW + 2 * U, ch + 2 * U, 'rgba(0,0,0,0.55)');
    pill(barX, cy, Math.max(ch, barW * p.tow), ch, fl ? '#fff' : p.spr ? '#ff9f2e' : '#e86bff');
    if (full) { ctx.globalAlpha = 0.35 + 0.35 * Math.abs(Math.sin(time * 12)); ctx.strokeStyle = '#f3a6ff'; ctx.lineWidth = 3 * U; ctx.beginPath(); rr(sx - U, ry - 23 * U, sw + 2 * U, 46 * U, 23 * U); ctx.stroke(); ctx.globalAlpha = 1; }
  }
  // time + combo row
  const tn = Math.floor((R.finT || R.t) * 10 + 1e-6);
  if (tn !== hudTn) { hudTn = tn; const sec = tn % 600; hudTs = Math.floor(tn / 600) + ':' + (sec < 100 ? '0' : '') + Math.floor(sec / 10) + '.' + sec % 10; }
  txtC('time', hudTs, c0 + 30 * U, ty + U, 17 * U, '#fff');
  if (p.combo >= 2) {
    const cs = 1 + Math.min(p.combo, 12) * 0.02;
    pill(c0 + 112 * U, ty - hh / 2, 72 * U, hh, p.combo >= 10 ? 'rgba(255,90,30,0.85)' : 'rgba(0,0,0,0.45)');
    E('🔥', c0 + 128 * U, ty, 20 * U * cs); txtC('combo', '×' + p.combo, c0 + 142 * U, ty + U, 17 * U, '#fff');
  }
  if (p.carrots > 0) { const cx = c0 + (p.combo >= 2 ? 192 : 112) * U; pill(cx, ty - hh / 2, 62 * U, hh, 'rgba(0,0,0,0.45)'); E('🥕', cx + 16 * U, ty, 19 * U); txtC('car', '' + p.carrots, cx + 30 * U, ty + U, 17 * U, '#fff'); }

  drawCue(); drawToasts();
  // FUN: feedback - a fast rival charging a kick BEHIND you is behind the camera: chip at the bottom-left (silks = who),
  // the bar fills with r.tow, the chip flashes red during the wind-up and turns orange while the rival kicks
  if (state === 'playing' && !R.demo) {
    let n = 0;
    const br = touchMode ? (!portrait && H < 500 ? clamp((H - SAB - H * 0.78 - 8) / 2, 34, 52) : clamp(Math.min(W, H) * 0.13, 40, 64)) : 0;
    const cy0 = touchMode ? H - 2 * br - (!portrait && H < 500 ? 4 : 22) - SAB - 34 * U : H - SAB - 86 * U;
    for (const r of R.riv) {
      if (r.i < RK_MIN || r.x >= p.x || !(r.tow > 0.05 || r.wind > 0 || r.kick > 0)) continue;
      const hot = r.wind > 0, go = r.kick > 0, ph = Math.sin(time * 30) > 0, cx = SAL + 10 * U, cy = cy0 - n * 52 * U, k = hot ? 1 + Math.abs(Math.sin(time * 20)) * 0.14 : go ? 1.08 : 1, cw = 124 * U; n++;
      pill(cx, cy - 22 * U, cw, 44 * U, hot ? (ph ? 'rgba(235,45,45,0.94)' : 'rgba(255,255,255,0.94)') : go ? 'rgba(255,140,30,0.92)' : 'rgba(0,0,0,0.55)');
      silkDot(r.i, cx + 22 * U, cy, 13 * U * k);
      pill(cx + 42 * U, cy - 6 * U, 44 * U, 12 * U, hot ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.28)');
      pill(cx + 42 * U, cy - 6 * U, Math.max(12 * U, 44 * U * (hot || go ? 1 : r.tow)), 12 * U, hot && !ph ? '#eb2d2d' : hot || go ? '#fff' : '#ffb340');
      E(hot ? '⚠️' : '💨', cx + 104 * U, cy, (go ? 26 : 22) * U * k, go);
    }
  }
  // train warning
  const tr = R.train;
  if (tr.on && tr.x - p.x < 120 && !p.onT && state === 'playing') {
    const b = 1 + Math.sin(time * 14) * 0.12, wy = H * (portrait ? 0.4 : 0.42);
    const wx0 = W - SAR - 126 * U; ctx.save(); ctx.translate(wx0 - SAL - 8 * U, 0);
    pill(SAL + 8 * U, wy - 34 * U, 118 * U, 68 * U, 'rgba(230,40,40,' + (0.6 + 0.3 * Math.sin(time * 14)) + ')');
    dS(spr(R.race === 1 ? '🚋' : '🚂', BIG), SAL + 42 * U, wy, 48 * U * b, true); E('⬆️', SAL + 82 * U, wy - 10 * U * Math.abs(Math.sin(time * 8)), 22 * U); E('⬆️', SAL + 102 * U, wy - 10 * U * Math.abs(Math.sin(time * 8 + 1)), 22 * U);
    ctx.restore();
  }
  // touch buttons
  if (touchMode && (state === 'playing' || state === 'countdown')) {
    // a short landscape screen has no room under the track for full-size buttons: they shrink into the strip below the
    // ground line (the touch target stays generous) and go fainter, so they do not hide what is coming along the track
    const low = !portrait && H < 500, gpx = H * 0.78;
    const r = low ? clamp((H - SAB - gpx - 8) / 2, 34, 52) : clamp(Math.min(W, H) * 0.13, 40, 64), yb = H - r - (low ? 4 : 22) - SAB, ba = low ? 0.22 : 0.38;
    btn.duck[0] = r + 18 + SAL; btn.duck[1] = yb; btn.duck[2] = Math.max(r * 1.25, 52); btn.sprint[0] = W - r - 18 - SAR; btn.sprint[1] = yb; btn.sprint[2] = Math.max(r * 1.25, 52);
    ctx.fillStyle = inp.duck ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,' + ba + ')'; ctx.beginPath(); ctx.arc(btn.duck[0], yb, r, 0, 6.3); ctx.fill();
    ctx.fillStyle = inp.sprint ? 'rgba(255,210,63,0.85)' : 'rgba(0,0,0,' + ba + ')'; ctx.beginPath(); ctx.arc(btn.sprint[0], yb, r, 0, 6.3); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(btn.duck[0], yb, r, 0, 6.3); ctx.stroke(); ctx.beginPath(); ctx.arc(btn.sprint[0], yb, r, 0, 6.3); ctx.stroke();
    E('⬇️', btn.duck[0], yb, r * 0.95); E('⚡', btn.sprint[0], yb, r * 1.05);
    if (R.t < 6) { ctx.globalAlpha = clamp(6 - R.t, 0, 1) * 0.9; E('👆', W / 2, yb - Math.abs(Math.sin(time * 5)) * 12, r * 0.9); E('⬆️', W / 2 + r * 0.8, yb - r * 0.5, r * 0.5); ctx.globalAlpha = 1; }
  } else {
    btn.duck[2] = 0; btn.sprint[2] = 0;
    if (!touchMode && (state === 'countdown' || (state === 'playing' && R.t < 7))) {
      const cs = Math.min(1.3, W / 620), cw = 158 * cs, cg = 8 * cs, x0 = W / 2 - (cw * 3 + cg * 2) / 2, cy = H - 32 * cs - SAB;
      ctx.globalAlpha = clamp(7 - R.t, 0, 1);
      for (let i = 0; i < 3; i++) { pill(x0 + i * (cw + cg), cy - 21 * cs, cw, 42 * cs, 'rgba(0,0,0,0.55)'); menuChip(i, x0 + i * (cw + cg), cy, cs, '⬆️'); }
      ctx.globalAlpha = 1;
    }
  }

  // banner
  if (R.banner && R.banner.t >= 0 && state !== 'countdown') {
    const t = R.banner.t, sc = t < 0.35 ? 1.5 - Math.cos(t / 0.35 * Math.PI) * 0.5 - 0.5 + Math.sin(t / 0.35 * Math.PI) * 0.3 : 1, a = t > 1.7 ? clamp((2.2 - t) / 0.5, 0, 1) : 1;
    ctx.globalAlpha = a; const cy = H * (portrait ? 0.3 : 0.36);
    pill(W / 2 - 96 * U * sc, cy - 46 * U * sc, 192 * U * sc, 92 * U * sc, 'rgba(0,0,0,0.42)');
    E(CUP_ICONS[R.race][R.banner.s], W / 2 - 34 * U * sc, cy, 62 * U * sc);
    txt((R.banner.s + 1) + '/4', W / 2 + 40 * U * sc, cy + 2 * U, 30 * U * sc, '#fff', 'center');
    ctx.globalAlpha = 1;
  }
  // countdown lights
  if (vs === 'countdown') {
    const n = Math.ceil(R.cd / 0.8), cy = H * (portrait ? 0.28 : 0.32), r = (portrait ? 30 : 26) * U;
    pill(W / 2 - r * 4.1, cy - r * 1.5, r * 8.2, r * 3, 'rgba(20,20,30,0.85)');
    for (let i = 0; i < 3; i++) { const on = n <= 3 - i; ctx.fillStyle = on ? '#ff3b3b' : '#4a2a2a'; ctx.beginPath(); ctx.arc(W / 2 + (i - 1) * r * 2.5, cy, r, 0, 6.3); ctx.fill(); if (on) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.arc(W / 2 + (i - 1) * r * 2.5 - r * 0.3, cy - r * 0.3, r * 0.3, 0, 6.3); ctx.fill(); } }
    E('🚦', W / 2 - r * 5.1, cy, r * 2.2); E('🚦', W / 2 + r * 5.1, cy, r * 2.2);
    // perfect-start hint: green light + sprint = rocket
    const hy = cy + r * 1.5 + 25 * U, hw = 190 * U;
    pill(W / 2 - hw / 2, hy - 19 * U, hw, 38 * U, 'rgba(0,0,0,0.5)');
    E('🟢', W / 2 - 66 * U, hy, 24 * U); txt('+', W / 2 - 37 * U, hy, 18 * U, '#fff', 'center'); E(touchMode ? '⚡' : '➡️', W / 2 - 8 * U, hy, 24 * U);
    txt('=', W / 2 + 24 * U, hy, 18 * U, '#fff', 'center'); E('🚀', W / 2 + 60 * U, hy, 28 * U * (1 + Math.sin(time * 8) * 0.08));
  } else if (state === 'playing' && R.t < 0.9) {
    const cy = H * (portrait ? 0.28 : 0.34), r = 30 * U, sc = 1 + R.t * 0.5; ctx.globalAlpha = clamp(1 - R.t / 0.9, 0, 1);
    pill(W / 2 - r * 4.1 * sc, cy - r * 1.5 * sc, r * 8.2 * sc, r * 3 * sc, 'rgba(20,20,30,0.85)');
    for (let i = 0; i < 3; i++) { ctx.fillStyle = '#3fe06a'; ctx.beginPath(); ctx.arc(W / 2 + (i - 1) * r * 2.5 * sc, cy, r * sc, 0, 6.3); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  if (state === 'finishing') { const sc = 1 + Math.abs(Math.sin(time * 6)) * 0.15; E('🏁', W / 2, H * 0.34, 110 * U * sc); }
}

function menuChip(i, x, y, c, j) {
  if (i === 0) { E(j, x + 24 * c, y, 26 * c); txt('JUMP ×2', x + 46 * c, y + c, 17 * c, '#fff', 'left'); }
  else if (i === 1) { E('⬇️', x + 24 * c, y, 26 * c); txt('DUCK', x + 46 * c, y + c, 17 * c, '#fff', 'left'); }
  else if (i === 2) { E(touchMode ? '⚡' : '➡️', x + 24 * c, y, 26 * c); txt('SPRINT', x + 46 * c, y + c, 17 * c, '#fff', 'left'); }
  else if (i === 3) { E('🥕', x + 26 * c, y, 26 * c); E('💨', x + 56 * c, y, 24 * c, true); txt('=', x + 86 * c, y, 18 * c, '#fff', 'center'); E('⚡', x + 116 * c, y, 28 * c); }
  else { E(j, x + 20 * c, y, 20 * c); E(j, x + 42 * c, y, 20 * c); E('🚂', x + 74 * c, y, 30 * c); txt('=', x + 102 * c, y, 18 * c, '#fff', 'center'); E('🚀', x + 126 * c, y, 26 * c); }
}
// mount picker: four big tiles, the chosen one lit
const mountBtn = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; let mountPickT = -9;
function pickMount(i) { if (MOUNTS[i] !== mountName) { setMount(MOUNTS[i]); mountPickT = time; sfx.ui(); } }
function mountKey(c) {
  const i = MOUNTS.indexOf(mountName), d = c === 'ArrowLeft' ? -1 : c === 'ArrowRight' ? 1 : 0, n = d ? (i + d + 4) % 4 : /^(Digit|Numpad)[1-4]$/.test(c) ? +c.slice(-1) - 1 : -1;
  if (n < 0) return false; pickMount(n); return true;
}
function mountTap(x, y) { for (let i = 0; i < 4; i++) { const b = mountBtn[i]; if (b[2] > 0 && x >= b[0] - 4 && x <= b[0] + b[2] + 4 && y >= b[1] - 6 && y <= b[1] + b[3] + 6) { pickMount(i); return true; } } return false; }
function drawMountRow(chipTop) {
  const g = 8, ts = portrait ? Math.min(80, (W - SAL - SAR - 28 - 3 * g) / 4) : clamp(Math.min(66, H * 0.165, (W / 2 - 96 - SAL - 16 - 3 * g) / 4), 44, 66);
  const tw = ts * 4 + g * 3, x0 = portrait ? W / 2 - tw / 2 : SAL + 16, y = chipTop - 12 - ts, sel = MOUNTS.indexOf(mountName), pop = clamp(1 - (time - mountPickT) / 0.25, 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.beginPath(); rr(x0 - 7, y - 7, tw + 14, ts + 14, 20); ctx.fill();
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * (ts + g), on = i === sel, b = mountBtn[i]; b[0] = x; b[1] = y; b[2] = ts; b[3] = ts;
    if (on) {
      const k = 3 + pop * 5, tg = ctx.createLinearGradient(0, y, 0, y + ts); tg.addColorStop(0, '#fffdf2'); tg.addColorStop(1, '#ffe9b0');
      ctx.fillStyle = tg; ctx.beginPath(); rr(x - k, y - k, ts + 2 * k, ts + 2 * k, 16); ctx.fill(); ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4; ctx.stroke();
    } else { ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.beginPath(); rr(x, y, ts, ts, 14); ctx.fill(); }
    ctx.globalAlpha = on ? 1 : 0.82; E(MOUNT_ICON[i], x + ts / 2, y + ts / 2 - (on ? Math.abs(Math.sin(time * 4)) * 3 : 0), ts * (on ? 0.74 + pop * 0.12 : 0.6)); ctx.globalAlpha = 1;
  }
}
function drawMenu() {
  // title: the prompt itself, galloping
  const n = 6, es = Math.min(86 * U, W / 8.6, H * (portrait ? 0.17 : 0.13)), gap = es * 1.24, ty = H * (portrait ? 0.14 : 0.2), x0 = W / 2 - gap * (n - 1) / 2;
  const pw = gap * (n - 1) + es * 1.8, ph = es * 1.7, px = x0 - es * 0.9, py0 = ty - ph / 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); rr(px + 3 * U, py0 + 7 * U, pw, ph, ph / 2); ctx.fill();
  const tg = ctx.createLinearGradient(0, py0, 0, py0 + ph); tg.addColorStop(0, '#fffdf2'); tg.addColorStop(1, '#ffe9b0');
  ctx.fillStyle = tg; ctx.beginPath(); rr(px, py0, pw, ph, ph / 2); ctx.fill();
  ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 5 * U; ctx.stroke();
  ctx.strokeStyle = 'rgba(90,42,10,0.18)'; ctx.lineWidth = 2 * U; ctx.setLineDash([8 * U, 8 * U]); ctx.lineDashOffset = -time * 30;
  ctx.beginPath(); ctx.moveTo(px + ph / 2, py0 + ph - 13 * U); ctx.lineTo(px + pw - ph / 2, py0 + ph - 13 * U); ctx.stroke(); ctx.setLineDash([]);
  { const fs = Math.min(es * 0.56, py0 * 0.5), ny = py0 * 0.5; ctx.save(); ctx.font = '900 ' + fs + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round'; ctx.lineWidth = fs * 0.22; ctx.strokeStyle = 'rgba(60,28,6,0.85)'; ctx.strokeText('Em-Oh-Gee Game', W / 2, ny); ctx.fillStyle = '#fff6d6'; ctx.fillText('Em-Oh-Gee Game', W / 2, ny); ctx.restore(); }
  const ci = CUP_ICONS[cup.race], icons = ['🏇', ci[0], ci[1], ci[2], ci[3], '🏁'];
  for (let i = 0; i < n; i++) {
    const bo = Math.max(0, Math.sin(time * 3.4 - i * 0.6)) * es * 0.2, x = x0 + i * gap;
    if (i === 0) dS(horseSpr(0), x, ty - bo - es * 0.02, es * 1.08, true, Math.sin(time * 10) * 0.09);
    else if (i === n - 1) E(icons[i], x, ty - bo, es * 0.92, false, Math.sin(time * 5) * 0.12);
    else E(icons[i], x, ty - bo, es * 0.94);
  }
  for (let i = 0; i < 7; i++) {
    const a = Math.sin(time * (2 + hash(i, 5) * 2) + i * 2); if (a <= 0) continue;
    ctx.globalAlpha = a; E('✨', px + hash(i, 6) * pw, py0 + (i & 1 ? ph + 4 * U : -4 * U), es * (0.22 + hash(i, 7) * 0.2));
  }
  ctx.globalAlpha = 1;
  // play
  const py = H * (portrait ? 0.36 : 0.53), pr0 = Math.min(52 * U, H * 0.09), pr = pr0 * (1 + Math.sin(time * 5) * 0.06);
  btn.play[0] = W / 2; btn.play[1] = py; btn.play[2] = pr * 1.3;
  const rt = (time * 0.9) % 1;
  ctx.globalAlpha = (1 - rt) * 0.8; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * U; ctx.beginPath(); ctx.arc(W / 2, py, pr0 * (1.05 + rt * 0.7), 0, 6.3); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.arc(W / 2, py + 6, pr, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#34c759'; ctx.beginPath(); ctx.arc(W / 2, py, pr, 0, 6.3); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 * U; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(W / 2 - pr * 0.3, py - pr * 0.45); ctx.lineTo(W / 2 + pr * 0.5, py); ctx.lineTo(W / 2 - pr * 0.3, py + pr * 0.45); ctx.closePath(); ctx.fill();
  // how to start
  const hy = py + pr0 + 34 * U;
  if (touchMode) E('👆', W / 2, hy - Math.abs(Math.sin(time * 5)) * 8 * U + 4 * U, 38 * U);
  else {
    const kw = 118 * U, kh = 34 * U, dn = Math.sin(time * 5) > 0.6 ? 3 * U : 0;
    ctx.fillStyle = '#8f8a9c'; ctx.beginPath(); rr(W / 2 - kw / 2, hy - kh / 2 + 5 * U, kw, kh, 8 * U); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); rr(W / 2 - kw / 2, hy - kh / 2 + dn, kw, kh, 8 * U); ctx.fill();
    txt('SPACE', W / 2, hy + dn + U, 16 * U, '#3a3550', 'center');
  }
  cupMenuLayout(); cupDrawChooser(cup.L.race[0], cup.L.race[1], cup.L.race[2], cup.L.race[3]); // FLOW: cup chooser (85_cup.js); the best time is on each cup card
  // control + hint chips
  const j = touchMode ? '👆' : '⬆️', ck = cv.width + '|' + cv.height + '|' + W + '|' + H + '|' + U + '|' + SAB + (touchMode ? 't' : 'k') + (portrait ? 'p' : 'l');
  if (portrait) {
    const c = Math.min(1.15 * U, (W - 30) / 324), cw = 158 * c, rh = 42 * c, cg = 8 * c, y0 = H - 20 - SAB - rh * 2.82;
    drawMountRow(y0);
    layer(chipL, ck, 0, y0 - 2, W, H - y0 + 2, () => {
      for (let i = 0; i < 5; i++) {
        const row = i >> 1, col = i & 1, y = y0 + row * 1.15 * rh + rh / 2;
        const x = i === 4 ? W / 2 - cw / 2 : W / 2 - cw - cg / 2 + col * (cw + cg);
        pill(x, y - rh / 2, cw, rh, 'rgba(0,0,0,0.55)'); menuChip(i, x, y, c, j);
      }
    });
  } else {
    const cs = Math.min(1.5, W / 860), cw = 158 * cs, cg = 8 * cs, tot = cw * 5 + cg * 4, cy = H - 34 * cs - SAB;
    drawMountRow(cy - 21 * cs);
    layer(chipL, ck, 0, cy - 21 * cs - 2, W, 42 * cs + 4, () => {
      for (let i = 0; i < 5; i++) { const x = W / 2 - tot / 2 + i * (cw + cg); pill(x, cy - 21 * cs, cw, 42 * cs, 'rgba(0,0,0,0.55)'); menuChip(i, x, cy, cs, j); }
    });
  }
  // mute
  const bs = 20 * U; btn.mute[0] = W - 12 * U - bs - SAR; btn.mute[1] = 12 * U + bs + SAT; btn.mute[2] = bs + 6;
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(btn.mute[0], btn.mute[1], bs, 0, 6.3); ctx.fill(); E(muted ? '🔇' : '🔊', btn.mute[0], btn.mute[1], 24 * U);
  btn.pause[2] = 0;
}

const resBtn = { next: [0, 0, 0, 0], retry: [0, 0, 0], menu: [0, 0, 0] };
// which results button a tap hit: 'next' | 'retry' | 'menu' | ''
function resultsTap(px, py) {
  const n = resBtn.next; if (px >= n[0] && px <= n[0] + n[2] && py >= n[1] && py <= n[1] + n[3]) return 'next';
  for (const k of ['retry', 'menu']) { const q = resBtn[k]; if (q[2] > 0 && Math.hypot(px - q[0], py - q[1]) < q[2]) return k; }
  return '';
}
function drawResults() {
  const a = clamp(resultsT / 0.35, 0, 1);
  ctx.fillStyle = 'rgba(10,10,40,' + 0.5 * a + ')'; ctx.fillRect(0, 0, W, H);
  const PU = Math.min(W / 400, H / 540, 1.7), pw = 372 * PU, ph = 512 * PU, x = W / 2 - pw / 2, y = H / 2 - ph / 2 + (1 - smooth(a)) * 60;
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); rr(x + 4, y + 8, pw, ph, 26 * PU); ctx.fill();
  ctx.fillStyle = '#fffaf0'; ctx.beginPath(); rr(x, y, pw, ph, 26 * PU); ctx.fill();
  ctx.fillStyle = '#ffd23f'; ctx.beginPath(); rr(x, y, pw, 112 * PU, 26 * PU); ctx.fill(); ctx.fillRect(x, y + 80 * PU, pw, 32 * PU);
  // FLOW: two pictures on the same card: this level's result, and after level 4 the cup table (cupS.view === 'cup')
  const cupV = cupS.view === 'cup' && cupS.fin, F = cupS.fin, ic = CUP_ICONS[R.race];
  const pl = cupV ? F.place : R.place, cx = W / 2;
  const ms = 76 * PU * (1 + Math.max(0, 0.5 - resultsT) * 1.2);
  if (cupV) { for (let k = 0; k < 4; k++) E(ic[k], cx + (k < 2 ? -148 + k * 44 : 104 + (k - 2) * 44) * PU, y + 56 * PU, 34 * PU); }
  else { E(ic[R.level], cx - 120 * PU, y + 56 * PU, 50 * PU); txt((R.level + 1) + '/4', cx - 120 * PU, y + 97 * PU, 14 * PU, '#5a2a0a', 'center'); E('🏁', cx + 120 * PU, y + 56 * PU, 50 * PU, true, -Math.sin(time * 4) * 0.15); }
  if (cupV && F.won) E('🏆', cx, y + 56 * PU, ms); else if (pl <= 3) E(['🥇', '🥈', '🥉'][pl - 1], cx, y + 56 * PU, ms); else txt('#' + pl, cx, y + 58 * PU, 60 * PU, '#5a2a0a', 'center');
  txt(fmt(cupV ? F.time : R.finT), cx, y + 146 * PU, 40 * PU, '#2b2140', 'center', null, '900');
  E('⏱️', cx - 110 * PU, y + 145 * PU, 30 * PU);
  if (cupV) cupDrawResults(x, y, pw, ph, PU); // (the cup's best total time, and the trophy: dropped in when won, an empty outline when not)
  else if (R.newBest) { pill(cx - 52 * PU, y + 172 * PU, 104 * PU, 26 * PU, '#ff5a4d'); txt('NEW BEST', cx, y + 186 * PU, 13 * PU, '#fff', 'center'); }
  else if (R.bestS) { txt('BEST', cx - 6 * PU, y + 186 * PU, 12 * PU, '#b3a480', 'right'); txt(R.bestS, cx, y + 186 * PU, 15 * PU, '#8a7a5a', 'left'); }
  const res = cupV ? F.table : R.results;
  for (let i = 0; i < res.length; i++) {
    const ry = y + 222 * PU + i * 31 * PU, e = res[i];
    if (e.me) pill(x + 26 * PU, ry - 14 * PU, pw - 52 * PU, 28 * PU, '#ffe9a6');
    txt('' + (i + 1), x + 50 * PU, ry + PU, 17 * PU, e.me ? '#2b2140' : '#8a7a5a', 'center');
    if (e.me) dS(horseSpr(0), x + 92 * PU, ry, 28 * PU, true); else silkDot(e.ri, x + 92 * PU, ry, 10 * PU);
    if (cupV) { if (i === 0 && F.full) E('🏆', x + 132 * PU, ry, 20 * PU); } else if (i < 3) E(['🥇', '🥈', '🥉'][i], x + 132 * PU, ry, 20 * PU);
    txt(cupV ? '' + e.points : '+' + e.pts, x + 196 * PU, ry + PU, 17 * PU, e.me ? '#b85c00' : '#a8956a', 'right', null, '900'); // cup points
    txt(fmt(cupV ? e.time : e.t), x + pw - 44 * PU, ry + PU, 17 * PU, e.me ? '#2b2140' : '#8a7a5a', 'right', null, e.me ? '900' : '600');
  }
  const sy = y + 420 * PU, p = R.p;
  const stats = [['💨', p.kicks], ['🥵', p.burns], ['🔥', p.maxCombo], ['💥', p.hits], [R.race === 1 ? '🚋' : '🚂', p.rides]]; // FUN: kicks and burn-outs replace the carrot count
  if (cupV) { // the cup's four levels with the medals of this run
    for (let k = 0; k < 4; k++) { const sx = x + pw * (k + 0.5) / 4, q = cupS.res[k]; E(ic[k], sx - 14 * PU, sy, 26 * PU); if (q) { if (q.place <= 3) E(MED[q.place - 1], sx + 14 * PU, sy, 22 * PU); else txt('#' + q.place, sx + 14 * PU, sy + PU, 15 * PU, '#8a7a5a', 'center'); } else txt('–', sx + 14 * PU, sy, 16 * PU, '#b3a480', 'center'); }
  } else for (let i = 0; i < stats.length; i++) { const sx = x + pw * (i + 0.5) / stats.length; E(stats[i][0], sx - 16 * PU, sy, 24 * PU); txt('' + stats[i][1], sx + 2 * PU, sy + PU, 18 * PU, '#2b2140', 'left'); }
  // FLOW: nothing advances by itself. menu · retry · NEXT (the big one: next level, the cup table after level 4, the menu from the cup table)
  const byy = y + 468 * PU, bh = 46 * PU, nx0 = x + (cupV ? 84 : 140) * PU, nx1 = x + pw - 24 * PU, nw = (nx1 - nx0) * (1 + Math.sin(time * 5) * 0.025), ncx = (nx0 + nx1) / 2, rad = 23 * PU;
  const rb = resBtn; rb.next[0] = nx0; rb.next[1] = byy - bh / 2 - 4 * PU; rb.next[2] = nx1 - nx0; rb.next[3] = bh + 8 * PU;
  rb.retry[0] = x + (cupV ? 48 : 104) * PU; rb.retry[1] = byy; rb.retry[2] = rad + 4 * PU; rb.menu[0] = x + 48 * PU; rb.menu[1] = byy; rb.menu[2] = cupV ? 0 : rad + 4 * PU;
  btn.play[0] = ncx; btn.play[1] = byy; btn.play[2] = bh / 2;
  pill(ncx - nw / 2, byy - bh / 2 + 4 * PU, nw, bh, '#1f8f3d'); pill(ncx - nw / 2, byy - bh / 2, nw, bh, '#34c759');
  if (cupV) { E('🏠', ncx, byy, 30 * PU); }
  else { E('▶️', ncx - 24 * PU, byy, 28 * PU); E(R.level < 3 ? ic[R.level + 1] : cupFull() ? '🏆' : '🏠', ncx + 20 * PU, byy, 32 * PU); }
  for (const k of cupV ? ['retry'] : ['retry', 'menu']) { const q = rb[k]; ctx.fillStyle = '#c9bfa5'; ctx.beginPath(); ctx.arc(q[0], q[1] + 3 * PU, rad, 0, 6.3); ctx.fill(); ctx.fillStyle = '#efe6cf'; ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 6.3); ctx.fill(); E(k === 'retry' ? '🔄' : '🏠', q[0], q[1], 26 * PU); }
  if (!touchMode) { const ky = byy + 33 * PU, kc = '#a8956a'; txt('R', rb.retry[0], ky, 10 * PU, kc, 'center'); if (!cupV) txt('ESC', rb.menu[0], ky, 10 * PU, kc, 'center'); txt('SPACE', ncx, ky, 10 * PU, kc, 'center'); }
  ctx.globalAlpha = 1;
}
