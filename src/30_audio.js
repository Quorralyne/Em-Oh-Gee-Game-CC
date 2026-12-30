// ───────────────────────── audio ─────────────────────────
let AC = null, master = null, sfxG = null, musG = null, NB = null, muted = false;
try { muted = localStorage.getItem('emohgee.derby.mute') === '1'; } catch (e) {}
try { const q = parseFloat(localStorage.getItem('emohgee.derby.q')); if (q >= 0.5 && q <= 1) quality = q < 0.65 ? 0.55 : q < 0.85 ? 0.75 : 1; } catch (e) {}
function initAudio() {
  if (AC) { if (AC.state !== 'running' && AC.state !== 'closed' && state !== 'paused' && !document.hidden) { try { AC.resume(); } catch (e) {} } return; }
  try {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    AC = new A();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.85;
    const comp = AC.createDynamicsCompressor(); master.connect(comp); comp.connect(AC.destination);
    sfxG = AC.createGain(); sfxG.gain.value = 0.9; sfxG.connect(master);
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600;
    musG = AC.createGain(); musG.gain.value = 0.5; musG.connect(lp); lp.connect(master);
    NB = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
    const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    mus.next = AC.currentTime + 0.1;
    setInterval(musicTick, 40);
  } catch (e) { AC = null; }
}
// continuous train rumble: looping brown-ish noise + low hum, gain follows how close the train is
let rumG = null, rumF = null;
function trainRumble(level) {
  if (!AC) return;
  if (!rumG) { if (level <= 0) return;
    try { const s = AC.createBufferSource(); s.buffer = NB; s.loop = true; rumF = AC.createBiquadFilter(); rumF.type = 'lowpass'; rumF.frequency.value = 120; rumF.Q.value = 0.7;
      rumG = AC.createGain(); rumG.gain.value = 0; s.connect(rumF); rumF.connect(rumG);
      const o = AC.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 43; const og = AC.createGain(); og.gain.value = 0.16; o.connect(og); og.connect(rumF);
      rumG.connect(sfxG); s.start(); o.start(); } catch (e) { rumG = null; return; } }
  const t = AC.currentTime; rumG.gain.setTargetAtTime(muted ? 0 : level * 0.9, t, 0.08); rumF.frequency.setTargetAtTime(90 + level * 260, t, 0.1);
}
function tone(f, d, type, v, f2, t0, dest) {
  if (!AC || muted) return; const t = t0 || AC.currentTime;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g); g.connect(dest || sfxG); o.start(t); o.stop(t + d + 0.03); o.onended = () => g.disconnect();
}
function noise(d, v, fc, q, t0, type, dest, f2) {
  if (!AC || muted) return; const t = t0 || AC.currentTime;
  const s = AC.createBufferSource(); s.buffer = NB; s.loop = true;
  const f = AC.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(fc, t); f.Q.value = q || 1;
  if (f2) f.frequency.exponentialRampToValueAtTime(f2, t + d);
  const g = AC.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(f); f.connect(g); g.connect(dest || sfxG); s.start(t, Math.random() * 0.8); s.stop(t + d + 0.03); s.onended = () => g.disconnect();
}
const sfx = {
  jump() { tone(300, 0.16, 'square', 0.1, 620); },
  jump2() { tone(480, 0.18, 'square', 0.1, 980); tone(720, 0.12, 'sine', 0.08, 1300); },
  land() { noise(0.09, 0.28, 220, 0.8, 0, 'lowpass'); },
  clop(v) { noise(0.035, v, 900 + Math.random() * 500, 3); },
  hit() { noise(0.3, 0.5, 600, 0.7, 0, 'lowpass', null, 90); tone(160, 0.3, 'sawtooth', 0.22, 45); },
  carrot() { const t = AC ? AC.currentTime : 0; tone(880, 0.08, 'triangle', 0.16, 0, t); tone(1320, 0.12, 'triangle', 0.16, 0, t + 0.06); },
  star() { if (!AC) return; const t = AC.currentTime; [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'square', 0.09, 0, t + i * 0.06)); },
  clear(n) { tone(520 + Math.min(n, 12) * 40, 0.06, 'sine', 0.09); },
  burn() { tone(300, 0.5, 'sawtooth', 0.12, 70); },
  beep(hi) { tone(hi ? 880 : 440, hi ? 0.5 : 0.18, 'square', 0.14); },
  splash() { noise(0.4, 0.4, 1800, 0.6, 0, 'bandpass', null, 500); },
  horn() { if (!AC) return; const t = AC.currentTime; for (let k = 0; k < 2; k++) { tone(311, 0.45, 'sawtooth', 0.13, 0, t + k * 0.55); tone(370, 0.45, 'sawtooth', 0.11, 0, t + k * 0.55); tone(466, 0.45, 'square', 0.05, 0, t + k * 0.55); } },
  chug() { noise(0.09, 0.2, 260, 1.2, 0, 'lowpass'); },
  board() { if (!AC) return; const t = AC.currentTime; tone(392, 0.1, 'square', 0.1, 0, t); tone(523, 0.1, 'square', 0.1, 0, t + 0.08); tone(784, 0.22, 'square', 0.1, 0, t + 0.16); },
  stage() { if (!AC) return; const t = AC.currentTime; [392, 523, 659, 784].forEach((f, i) => tone(f, 0.22, 'triangle', 0.15, 0, t + i * 0.09)); },
  finish() { if (!AC) return; const t = AC.currentTime; [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 7 ? 0.7 : 0.16, 'square', 0.12, 0, t + i * 0.13)); [262, 330, 392].forEach(f => tone(f, 1.0, 'triangle', 0.1, 0, t + 0.91)); },
  ui() { tone(660, 0.07, 'triangle', 0.12); },
  warn() { tone(1250, 0.045, 'square', 0.05); },
  pass() { if (!AC) return; const t = AC.currentTime; tone(660, 0.08, 'triangle', 0.14, 0, t); tone(990, 0.14, 'triangle', 0.14, 0, t + 0.07); },
  lose() { tone(330, 0.16, 'triangle', 0.1, 220); },
  launch() { noise(0.5, 0.3, 500, 0.8, 0, 'bandpass', null, 3000); tone(220, 0.4, 'sawtooth', 0.1, 880); },
  // FUN (tow and kick): player kick whoosh · rival wind-up warning (three rising blips) · rival kick surge · hoofbeats of a rival charging behind (v 0..1)
  kick() { noise(0.28, 0.2, 900, 0.7, 0, 'bandpass', null, 2600); tone(440, 0.16, 'triangle', 0.1, 880); },
  wind() { if (!AC) return; const t = AC.currentTime; tone(196, 0.09, 'square', 0.09, 0, t); tone(196, 0.09, 'square', 0.09, 0, t + 0.16); tone(262, 0.14, 'square', 0.1, 0, t + 0.32); },
  rkick() { noise(0.35, 0.16, 500, 0.8, 0, 'bandpass', null, 1500); tone(330, 0.2, 'sawtooth', 0.07, 165); },
  hoof(v) { noise(0.06, 0.06 + 0.3 * v, 150 + 110 * v, 1.1, 0, 'lowpass'); noise(0.03, 0.02 + 0.1 * v, 520, 2.5); }
};
const r_ = -99;
const MUS = [
  { bpm: 124, root: 52, sc: [0, 1, 4, 5, 7, 8, 10], prog: [0, 1, 0, 6], wave: 'sawtooth', vol: 0.05,
    mel: [0, r_, 1, 2, 1, 0, r_, 0, 4, r_, 3, 2, 1, r_, 0, r_, 0, r_, 1, 2, 4, 5, 4, 2, 3, 2, 1, 0, 1, r_, 0, r_] },
  { bpm: 130, root: 55, sc: [0, 2, 4, 7, 9], prog: [0, 3, 2, 3], wave: 'triangle', vol: 0.12,
    mel: [5, 6, 7, r_, 7, 8, 9, r_, 8, 7, 6, 7, 5, r_, r_, r_, 7, 8, 9, r_, 10, 9, 8, 7, 8, 7, 6, 5, 5, r_, r_, r_] },
  { bpm: 138, root: 48, sc: [0, 2, 4, 5, 7, 9, 11], prog: [0, 3, 4, 0], wave: 'square', vol: 0.045,
    mel: [11, r_, 11, 9, r_, 11, r_, 12, 10, r_, 10, 8, r_, 10, r_, 12, 11, r_, 11, 9, r_, 8, r_, 9, 7, r_, 9, 11, 14, r_, r_, r_] },
  { bpm: 150, root: 45, sc: [0, 2, 3, 5, 7, 8, 10], prog: [0, 5, 3, 4], wave: 'sawtooth', vol: 0.05,
    mel: [7, 7, 9, 7, 11, 7, 9, 7, 12, 11, 9, 7, 9, r_, 11, r_, 7, 7, 9, 7, 11, 7, 13, 14, 12, 11, 9, 11, 7, r_, r_, r_] }
];
const mus = { next: 0, step: 0, biome: 0, on: true };
const mfreq = m => 440 * Math.pow(2, (m - 69) / 12);
function deg(M, d) { const n = M.sc.length, o = Math.floor(d / n); return M.root + 12 * o + M.sc[((d % n) + n) % n]; }
function musicTick() {
  if (!AC || AC.state !== 'running') return;
  if (mus.next < AC.currentTime - 0.3) mus.next = AC.currentTime + 0.05;
  while (mus.next < AC.currentTime + 0.16) {
    const M = MUS[mus.biome], sd = 60 / M.bpm / 4, t = mus.next, st = mus.step;
    if (mus.on) {
      const bar = (st >> 4) & 3, s16 = st & 15, b4 = s16 & 3, chord = M.prog[bar];
      if (b4 === 0 || b4 === 2 || b4 === 3) tone(mfreq(deg(M, chord) - 12 + (b4 === 3 ? 7 : 0)), sd * (b4 === 0 ? 1.7 : 0.9), 'triangle', b4 === 0 ? 0.3 : 0.2, 0, t, musG);
      if (b4 === 0) { tone(120, 0.11, 'sine', 0.4, 42, t, musG); }
      if (b4 === 2 || b4 === 3) noise(0.03, 0.09, 6500, 1.5, t, 'highpass', musG);
      if (s16 === 4 || s16 === 12) noise(0.09, 0.14, 1700, 0.8, t, 'bandpass', musG);
      if ((s16 & 1) === 0) { const m = M.mel[((st >> 1) & 31)]; if (m !== r_) tone(mfreq(deg(M, m) + 12), sd * 1.8, M.wave, M.vol, 0, t, musG); }
      if (mus.biome === 3 && (s16 & 1) === 0) noise(0.04, 0.05, 420, 1, t, 'lowpass', musG);
    }
    mus.step++; mus.next += sd;
  }
}
function setMute(m) {
  muted = m; if (master) master.gain.value = m ? 0 : 0.85;
  try { localStorage.setItem('emohgee.derby.mute', m ? '1' : '0'); } catch (e) {}
}

// ───────────────────────── persistence ─────────────────────────
let best = null;
try { const b = JSON.parse(localStorage.getItem('emohgee.derby.best') || 'null'); if (b && typeof b.time === 'number') best = b; } catch (e) {}
function saveBest() { try { localStorage.setItem('emohgee.derby.best', JSON.stringify(best)); } catch (e) {} }
