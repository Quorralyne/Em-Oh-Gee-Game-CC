// ───────────────────────── sprite cache ─────────────────────────
const SPR = new Map(), SPR1 = new Map();
let scr = null, scrG = null;
function makeSprite(ch, R, hue, tint, amt) {
  // glyphs are rasterised and measured on one shared read-back canvas, then the trimmed result is copied into a plain
  // canvas: nothing drawn per frame is a willReadFrequently (CPU-pinned) surface, and no transparent padding gets blended
  if (!scr) { scr = document.createElement('canvas'); scrG = scr.getContext('2d', { willReadFrequently: true }); }
  const N = Math.ceil(R * 1.5), g = scrG;
  scr.width = scr.height = N; // (re)setting the size clears the canvas and resets its state
  if (hue && typeof g.filter === 'string') g.filter = 'hue-rotate(' + hue + 'deg) saturate(1.25)';
  else if (hue) { tint = 'hsl(' + ((hue + 20) % 360) + ',85%,52%)'; amt = 0.42; } // no canvas filter: tint rivals instead
  g.font = R + 'px ' + EF; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(ch, N / 2, N / 2 + R * 0.05);
  g.filter = 'none';
  let x0 = N, y0 = N, x1 = 0, y1 = 0;
  try {
    const d = g.getImageData(0, 0, N, N).data;
    for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) {
      if (d[(y * N + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
  } catch (e) { x0 = N; }
  if (x1 <= x0 || y1 <= y0) { x0 = N * 0.17; x1 = N * 0.83; y0 = N * 0.17; y1 = N * 0.83; }
  if (tint) {
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = amt; g.fillStyle = tint; g.fillRect(0, 0, N, N);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  const bw = x1 - x0 + 2, bh = y1 - y0 + 2, pad = R > 150 ? 6 : 4;
  const ox = Math.max(0, Math.floor(x0) - pad), oy = Math.max(0, Math.floor(y0) - pad);
  const w = Math.min(N, Math.ceil(x1) + pad + 2) - ox, h = Math.min(N, Math.ceil(y1) + pad + 2) - oy;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(scr, ox, oy, w, h, 0, 0, w, h);
  return { c, w, h, cx: x0 + bw / 2 - ox, cy: y0 + bh / 2 - oy, bot: y0 + bh - oy, bw, bh, m: Math.max(bw, bh), v: null, vn: 0 };
}
function spr(ch, R, hue, tint, amt) {
  const key = ch + '|' + (R || 112) + '|' + (hue || 0) + '|' + (tint || '') + (amt || '');
  let s = SPR.get(key);
  if (!s) { s = makeSprite(ch, R || 112, hue, tint, amt); SPR.set(key, s); }
  return s;
}
function spr1(ch) { let s = SPR1.get(ch); if (!s) { s = spr(ch); SPR1.set(ch, s); } return s; }
// current canvas transform (uniform scale TS, device-pixel translation TX/TY) and whether sprites may be pixel-snapped
let TS = 1, TX = 0, TY = 0, snap = true, vBudget = 3;
function setT(k, x, y) { TS = k; TX = x || 0; TY = y || 0; ctx.setTransform(k, 0, 0, k, TX, TY); }
// un-rotated sprite draw. A size that keeps recurring gets a copy pre-scaled to device pixels, which is then
// copied 1:1 on whole pixels (no per-frame resampling); anything else is a plain scaled drawImage
function blit(s, x, y, k) {
  const dw = s.w * k * TS;
  if (snap && dw >= 3 && dw <= 640) {
    const key = Math.round(dw), m = s.v || (s.v = new Map());
    let v = m.get(key);
    if (v === undefined) { if (m.size < 48) m.set(key, 1); }
    else if (v === 1 || v === 2) m.set(key, v + 1);
    else if (v === 3) {
      if (s.vn >= 12) m.set(key, 4);
      else if (vBudget > 0) { // (a few per frame: after a resolution change they must not all be rebuilt in one frame)
        vBudget--;
        v = document.createElement('canvas'); v.width = key; v.height = Math.max(1, Math.round(s.h * key / s.w));
        const g = v.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s.c, 0, 0, v.width, v.height);
        m.set(key, v); s.vn++;
      }
    }
    if (v && v.width) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(v, Math.round(x * TS + TX), Math.round(y * TS + TY)); ctx.setTransform(TS, 0, 0, TS, TX, TY); return; }
  }
  ctx.drawImage(s.c, x, y, s.w * k, s.h * k);
}
// center anchored
function dS(s, x, y, size, flip, rot, sx, sy) {
  const k = size / s.m;
  if (!flip && !rot && sx === undefined) { blit(s, x - s.cx * k, y - s.cy * k, k); return; }
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.scale((flip ? -1 : 1) * (sx === undefined ? 1 : sx), sy === undefined ? 1 : sy);
  ctx.drawImage(s.c, -s.cx * k, -s.cy * k, s.w * k, s.h * k); ctx.restore();
}
// bottom anchored
function dB(s, x, y, size, flip, rot, sx, sy) {
  const k = size / s.m;
  if (!flip && !rot && sx === undefined) { blit(s, x - s.cx * k, y - s.bot * k, k); return; }
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.scale((flip ? -1 : 1) * (sx === undefined ? 1 : sx), sy === undefined ? 1 : sy);
  ctx.drawImage(s.c, -s.cx * k, -s.bot * k, s.w * k, s.h * k); ctx.restore();
}
const E = (ch, x, y, size, flip, rot, sx, sy) => dS(spr1(ch), x, y, size, flip, rot, sx, sy);
const Eb = (ch, x, y, size, flip, rot, sx, sy) => dB(spr1(ch), x, y, size, flip, rot, sx, sy);
const BIG = 232;
const HSP = {};
const horseSpr = hue => HSP[hue] || (HSP[hue] = spr('🏇', BIG, hue));
