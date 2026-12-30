function drawLoading() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0b0d16'; ctx.fillRect(0, 0, cv.width, cv.height); setT(DPR);
  const f = glOK ? (bake.biome * bake.STRIPS + bake.strip) / (4 * bake.STRIPS) : 0;
  E('🏇', W / 2, H / 2 - 46 * U, 64 * U, true, Math.sin(performance.now() / 120) * 0.08);
  if (!glOK) { txt('WebGL2 is needed to run this game', W / 2, H / 2 + 20 * U, 17 * U, '#fff', 'center'); txt('🙏 try an up-to-date browser', W / 2, H / 2 + 48 * U, 14 * U, 'rgba(255,255,255,0.7)', 'center', null, '600'); return; }
  const bw = Math.min(260 * U, W * 0.7); pill(W / 2 - bw / 2, H / 2 + 14 * U, bw, 10 * U, 'rgba(255,255,255,0.16)'); pill(W / 2 - bw / 2, H / 2 + 14 * U, Math.max(10 * U, bw * f), 10 * U, '#ffd23f');
  for (let i = 0; i < 4; i++) { ctx.globalAlpha = bake.biome > i ? 1 : 0.3; E(BI[i].icon, W / 2 + (i - 1.5) * 44 * U, H / 2 + 52 * U, 26 * U); } ctx.globalAlpha = 1;
}
function render(dt) {
  if (state === 'menu' || state === 'finished' || (R && !R.train.on)) trainRumble(0);
  render3D(dt);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
  if (window.__noHud) return;
  setT(DPR); snap = true; vBudget = 3; ctx.globalAlpha = 1;
  if (state === 'menu') drawMenu();
  else {
    drawHUD();
    if (state === 'finished') drawResults();
    if (state === 'paused') { ctx.fillStyle = 'rgba(10,10,40,0.55)'; ctx.fillRect(0, 0, W, H); E('⏸️', W / 2, H / 2 - 20 * U, 110 * U); pill(W / 2 - 60 * U, H / 2 + 60 * U, 120 * U, 40 * U, '#34c759'); E('▶️', W / 2, H / 2 + 80 * U, 26 * U); }
  }
  for (const q of SP) { ctx.globalAlpha = Math.min(1, q.life / q.max * 3); dS(spr(q.ch), q.x, q.y, q.size, false, q.rot); }
  ctx.globalAlpha = 1;
}

// ───────────────────────── input ─────────────────────────
let RSC = 1, qFixed = 0;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  DPR = Math.min(dpr, 2); // HUD layer: always crisp
  // notch / home-indicator insets (viewport-fit=cover): HUD and buttons stay inside them, the world draws full-bleed
  try { const cs = getComputedStyle(document.getElementById('sa')); SAT = parseFloat(cs.paddingTop) || 0; SAR = parseFloat(cs.paddingRight) || 0; SAB = parseFloat(cs.paddingBottom) || 0; SAL = parseFloat(cs.paddingLeft) || 0; } catch (e) { SAT = SAR = SAB = SAL = 0; }
  W = Math.max(200, window.innerWidth); H = Math.max(200, window.innerHeight);
  const cw = Math.round(W * DPR), chh = Math.round(H * DPR);
  if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
  ctx._f = '';
  for (const q of SPR.values()) { q.v = null; q.vn = 0; } // pre-scaled sprite copies belong to the old scale
  // the 3D layer renders at an adaptive internal resolution (up to 2 device px per CSS px) and is scaled up by the compositor
  RSC = Math.min(dpr, Math.max(1, Math.min(3, Math.sqrt(2.5e6 / (W * H))))) * quality; // full device resolution, capped at about 2.5 megapixels
  const gw = Math.max(64, Math.round(W * RSC)), gh = Math.max(64, Math.round(H * RSC));
  if (glc.width !== gw || glc.height !== gh) { glc.width = gw; glc.height = gh; }
  if (glOK && ready0) initTargets(gw, gh, quality >= 1 ? msaaWanted : 0);
  const asp = W / H; portrait = asp < 0.9;
  U = clamp(Math.min(W / 470, H / 480), 0.7, 1.5);
  oneRow = !portrait && W - SAL - SAR >= 730 * U;
  VW = 6000; // (legacy sim constant: how far ahead the train runs before it is retired)
}
let pausedFrom = 'playing';
function togglePause() {
  if (state === 'playing' || state === 'countdown' || state === 'finishing') { pausedFrom = state; state = 'paused'; if (AC) AC.suspend(); }
  else if (state === 'paused') { state = pausedFrom; inp.jp = false; inp.sp = false; if (AC && !document.hidden) AC.resume(); }
}
function primary() {
  if (state === 'menu') start();
  else if (state === 'finished' && resultsT > 0.7) cupNext(); // FLOW: next level / cup table / menu
  else if (state === 'paused') togglePause();
}
const KJ = { Space: 1, ArrowUp: 1, KeyW: 1 }, KD = { ArrowDown: 1, KeyS: 1 }, KS = { ArrowRight: 1, KeyD: 1, ShiftLeft: 1, ShiftRight: 1 };
window.addEventListener('keydown', e => {
  const c = e.code;
  if (KJ[c] || KD[c] || KS[c] || c === 'Enter') e.preventDefault();
  if (e.repeat) return;
  initAudio();
  if (c === 'KeyM') { setMute(!muted); return; }
  if (c === 'KeyP' || (c === 'Escape' && state !== 'finished')) { togglePause(); return; }
  if (cupKey(c)) return;
  if (state === 'finished' && resultsT > 0.7) { if (c === 'KeyR') { cupRetry(); return; } if (c === 'Escape' || c === 'Backspace') { toMenu(); return; } if (c === 'KeyN') { cupNext(); return; } }
  if (state === 'menu' && mountKey(c)) { e.preventDefault(); return; } // ← → or 1-4 choose the mount
  if (c === 'Enter' || (c === 'Space' && state !== 'playing' && state !== 'countdown' && state !== 'finishing')) { primary(); return; }
  if (KJ[c]) { inp.jump = true; inp.jp = true; }
  if (KD[c]) inp.duck = true;
  if (KS[c]) { inp.sprint = true; inp.sp = true; }
});
window.addEventListener('keyup', e => {
  const c = e.code;
  if (KJ[c]) inp.jump = false;
  if (KD[c]) inp.duck = false;
  if (KS[c]) inp.sprint = false;
});
const ptr = { jump: -1, duck: -1, sprint: -1 };
const inBtn = (b, x, y) => b[2] > 0 && (x - b[0]) * (x - b[0]) + (y - b[1]) * (y - b[1]) < b[2] * b[2];
cv.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio();
  if (e.pointerType === 'touch' && !touchMode) { touchMode = true; resize(); }
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  const x = e.clientX, y = e.clientY;
  if (inBtn(btn.mute, x, y)) { setMute(!muted); sfx.ui(); return; }
  if (state !== 'menu' && state !== 'finished' && inBtn(btn.pause, x, y)) { togglePause(); return; }
  if (state === 'menu' && mountTap(x, y)) return;
  if (cupTap(x, y)) return;
  if (state === 'finished') { if (resultsT > 0.7) { const k = resultsTap(x, y); if (k === 'next') cupNext(); else if (k === 'retry') cupRetry(); else if (k === 'menu') toMenu(); } return; } // FLOW: only the three buttons act
  if (state === 'menu' || state === 'paused') { primary(); return; }
  if (inBtn(btn.duck, x, y)) { ptr.duck = e.pointerId; inp.duck = true; return; }
  if (inBtn(btn.sprint, x, y)) { ptr.sprint = e.pointerId; inp.sprint = true; inp.sp = true; return; }
  ptr.jump = e.pointerId; inp.jump = true; inp.jp = true;
});
function pup(e) {
  if (e.pointerId === ptr.jump) { ptr.jump = -1; inp.jump = false; }
  if (e.pointerId === ptr.duck) { ptr.duck = -1; inp.duck = false; }
  if (e.pointerId === ptr.sprint) { ptr.sprint = -1; inp.sprint = false; }
}
window.addEventListener('pointerup', pup); window.addEventListener('pointercancel', pup);
// iOS only unlocks audio on the end of a gesture
for (const ev of ['pointerup', 'touchend', 'click']) window.addEventListener(ev, initAudio, { passive: true });
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('blur', () => { inp.jump = inp.duck = inp.sprint = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'playing' || state === 'countdown' || state === 'finishing') togglePause(); else if (AC) AC.suspend(); } else if (AC && state !== 'paused') AC.resume(); });
window.addEventListener('resize', resize); window.addEventListener('orientationchange', resize);

// ───────────────────────── boot ─────────────────────────
let ready0 = false, ready = false;
try { const m = /[?&]pano=(\d+)/.exec(location.search); if (m) window.__panoW = +m[1]; } catch (e) {}
resize();
newRace(true);
if (initGL()) { if (window.__panoW) { PW = window.__panoW; PH = PW >> 1; for (let i = 0; i < 4; i++) { gl.bindTexture(gl.TEXTURE_2D, panoTex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, PW, PH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); } } ready0 = true; resize(); }
// warm the HUD sprite cache gradually
const warm = [];
for (const e of MED.concat(['✨', '⭐', '🎉', '🎊', '🥕', '🔥', '🚀', '📉', '🥵', '🚫', '⚠️', '💨', '⚡', '⬆️', '⬇️', '🏁', '⏱️', '🔄', '🏆', '🟢', '🚦', '⏸️', '▶️', '🔊', '🔇', '👆', '🏜️', '🏞️', '🏖️', '🛤️', '🚂', '💥', '🏔️', '🌴', '🌋', '🌃', '🏠', '🔒', '🚋'])) warm.push([e, 112]);
const idle = window.requestIdleCallback ? f => window.requestIdleCallback(f, { timeout: 250 }) : f => setTimeout(f, 40);
function warmSome() {
  const t0 = performance.now();
  for (let i = 0; i < 6 && warm.length && performance.now() - t0 < 5; i++) { const w = warm.shift(); spr(w[0], w[1]); }
  if (warm.length) idle(warmSome);
}
setTimeout(warmSome, 200);

// adaptive resolution. The frame is fill-rate bound, so a struggling device renders fewer pixels instead of dropping
// frames: judged on ~1 s windows in every state (menu included), straight to the floor when frames are very slow.
// There are only three levels, so the picture changes rarely and never by a sliver. A drop that buys nothing
// (vsync-capped 30 Hz, CPU-bound) is undone and retried only after a long, growing pause. A device that has been
// smooth for a while gets a level back; if that fails it is undone and the wait before the next try triples, so the
// resolution settles instead of hunting. The result is remembered.
const QL = [0.55, 0.75, 1];
let qi = quality < 0.6 ? 0 : quality < 0.85 ? 1 : 2;
let qLock = false, qSkipT = 1, qFirst = true, wT = 0, wN = 0, wSq = 0, qPrev = -1, qPrevAvg = 0, qBlock = 0, qBlockLen = 20,
  qGood = 0, qBad = 0, qUpWait = 15, qLastUp = false, qUpAge = 0, qTop = 0;
function setQ(i) {
  qi = clamp(i, 0, 2); quality = QL[qi]; resize(); qSkipT = 0.8; // (the frames right after a change pay for it and are not judged)
  try { localStorage.setItem('emohgee.derby.q', quality.toFixed(2)); } catch (e) {}
}
function adapt(dt) {
  if (qLock || qFixed || !ready || !(dt > 0) || dt > 0.5 || document.hidden) { wT = wN = wSq = 0; return; }
  if (qSkipT > 0) { qSkipT -= dt; return; }
  wT += dt; wN++; wSq += dt * dt;
  if (wT < (qFirst ? 0.5 : 1) || wN < 4) return; // (the very first verdict comes early, so a slow phone is not left waiting)
  const avg = wT / wN, sd = Math.sqrt(Math.max(0, wSq / wN - avg * avg)), first = qFirst; wT = wN = wSq = 0; qFirst = false;
  const capped = avg > 0.03 && sd < avg * 0.07; // rock-steady at a slow rate: most likely a 30 Hz display cap (Low Power Mode)
  if (qBlock > 0) qBlock--;
  qUpAge++;
  if (qPrev >= 0) { // judging the last drop
    if (avg > qPrevAvg * 0.9) {
      if (qi > 0) { setQ(0); return; } // maybe just not enough: try the floor once
      const q = qPrev; qPrev = -1; qBlock = capped ? Math.max(600, qBlockLen) : qBlockLen; qBlockLen = Math.min(2400, qBlockLen * 2); qBad = qGood = 0; setQ(q); return;
    }
    qPrev = -1;
  }
  if (avg > 0.0215) {
    qGood = qTop = 0; qBad++;
    if (qi > 0 && qBlock <= 0 && (qBad >= 2 || avg > 0.027 || first)) { // one mildly slow second is a hitch, not a trend
      qBad = 0;
      if (qLastUp) { // a drop after a step up: wait much longer before the next try, and if it came soon, simply undo the step
        qLastUp = false; qUpWait = Math.min(120, qUpWait * (qUpAge <= 20 ? 3 : 2));
        if (qUpAge <= 20) { setQ(qi - 1); return; }
      }
      qPrev = qi; qPrevAvg = avg;
      setQ(avg > 0.036 || capped ? 0 : qi - 1);
    }
  } else {
    qBad = 0;
    if (avg >= 0.0185) { qGood = Math.max(0, qGood - 2); return; }
    if (qi >= 2) { if (++qTop >= 90) qUpWait = 15; return; } // full resolution has held for a good while: forget the back-off
    if (++qGood >= qUpWait) { qGood = 0; qLastUp = true; qUpAge = 0; setQ(qi + 1); }
  }
}
let last = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  let dt = (ts - last) / 1000; last = ts;
  if (!(dt > 0)) dt = 0;
  if (!ready) { if (glOK) { if (bakeStep()) ready = true; } drawLoading(); return; }
  adapt(dt);
  if (window.__manual) { render(window.__manualDt || 0); return; } // (tests drive the simulation themselves)
  // physics always advances in real time at fixed-size substeps; only below 4 fps does the game slow down
  if (dt > 0.25) dt = 0.25;
  if (state === 'finishing' && finishDelay > 1.9) dt *= 0.3; // photo finish
  // (120 Hz substeps; a device already below 20 fps gets 60 Hz ones, so catching up does not cost it even more)
  const n = Math.max(1, Math.ceil(dt * (dt > 0.05 ? 60 : 120) - 0.01)), h = dt / n;
  for (let i = 0; i < n; i++) step(h);
  render(dt);
}
requestAnimationFrame(ts => { last = ts; requestAnimationFrame(frame); });

window.__game = {
  get state() { return state; },
  get stage() { return R.demo ? R.race * 4 + stageAt(R.p.x) : R.stage; }, // absolute stage 0-7 of the current level
  get progress() { return clamp((R.p.x - R.x0) / (R.x1 - R.x0), 0, 1); }, // within the current level
  get place() { return state === 'finished' || state === 'finishing' ? R.place : place(); },
  get time() { return R.t; },
  get best() { return best; },
  get quality() { return quality; },
  start, debugSkipTo, get _resBtn() { return resBtn; }, get _cupHit() { return { hit: cup.hit, lv: cup.lv }; },
  get mount() { return mountName; }, setMount(n) { return setMount(n); }, get _mountBtn() { return mountBtn; },
  get ready() { return ready; }, get glError() { return (glOK ? '' : 'no webgl2 ') + glErr + shaderLog.join('\n'); },
  get stats() { return { draws: stats.draws, tris: Math.round(stats.tris), jsMs: stats.jsAvg, w: FB.w, h: FB.h, msaa: FB.ms, scale: RSC, bakeMs: bake.ms, verts: MB.n, meshes: Object.fromEntries(Object.entries(MESH).map(([k, v]) => [k, v.count / 3 | 0])), props: Object.fromEntries(Object.entries(PROPI).map(([k, v]) => [k, v.hi - v.lo])) }; },
  lockQuality(q) { qFixed = 1; quality = q; resize(); }, _tick(dt) { step(dt); }, _cam: cam, _gl: gl,
  get _r() { return R; }, _horn: HORN, _inp: inp, get _btn() { return btn; }
};
cupApi(window.__game);
