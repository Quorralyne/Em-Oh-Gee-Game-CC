// ───────────────────────── constants ─────────────────────────
const L = 23000, NS = 4, TOTAL = L * NS; // FLOW: one stage is one level-race now (was 13000): about 35-44 s each
const ROOF = 185, GRAV = 2500, J1 = 860, J2 = 800;
const LOCO = 250, CAR = 250, NCAR = 5, TLEN = LOCO + NCAR * CAR;
const TRACK_TOP = 52, TRACK_BOT = 28;
const EF = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Twemoji Mozilla",sans-serif';
const TF = 'system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif';
// rival silks (rider jacket/cap) and coat colours: who is who, in the world and on the HUD
const SILK = [[0.80, 0.10, 0.12], [0.10, 0.32, 0.80], [0.95, 0.72, 0.08], [0.10, 0.55, 0.30], [0.55, 0.20, 0.70]], MYSILK = [0.92, 0.92, 0.9];
const SILKC = SILK.map(c => 'rgb(' + c.map(v => Math.round(Math.sqrt(v) * 255)).join(',') + ')');
const LANE = [-1.75, 1.75, -3.5, 3.5, -5.2], TRAINX = 8.2;
const SXM = 1 / 30, SYM = 1 / 40; // sim units → metres (along track / vertical)
const RS = [505, 535, 562, 596];
const RB_SLOW = [0.36, 0.27, 0.13, 0.07, 0.04], RB_FAST = 0.05;
const SKILL = [1.0, 1.05, 1.10, 1.16, 1.22];
const MED = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣'];

const cv = document.getElementById('c'), glc = document.getElementById('g');
let ctx = cv.getContext('2d');
let W = 1, H = 1, DPR = 1, S = 1, S0 = 1, zoomK = 1, zSteady = true, GY0 = 380, FSF = 1, VW = 900, VH = 500, GY = 380, portrait = false, U = 1, FS = 1, oneRow = false, hudV = 120, quality = 1, SAT = 0, SAR = 0, SAB = 0, SAL = 0;

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
function hash(i, s) {
  let n = Math.imul(i | 0, 374761393) + Math.imul(s | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const css = c => 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
const mixc = (a, b, t) => 'rgb(' + (lerp(a[0], b[0], t) | 0) + ',' + (lerp(a[1], b[1], t) | 0) + ',' + (lerp(a[2], b[2], t) | 0) + ')';
const stageAt = x => clamp(Math.floor(x / L), 0, NS - 1);
function fmt(t) { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }

// ───────────────────────── biomes ─────────────────────────
const BI = [
  { icon: '🏜️', skyT: [250, 150, 62], skyB: [255, 232, 172], far: [208, 112, 66], far2: [238, 176, 104], haze: [255, 214, 150],
    track: [243, 210, 146], ground: [226, 176, 104], dark: [192, 136, 74], dust: '#f6dfae', cloud: 0.35,
    mid: ['🌵', '🐪', '🌵', '⛺', '🌵', '🐫'], near: ['🛖', '🌾', '⛺', '🌴', '🌾'], fg: ['🪨', '🦴', '🌾', '🦎', '💀', '🌵'] },
  { icon: '🏞️', skyT: [62, 160, 250], skyB: [206, 240, 255], far: [116, 146, 190], far2: [66, 150, 96], haze: [196, 232, 250],
    track: [203, 176, 124], ground: [104, 182, 84], dark: [66, 138, 60], dust: '#e2cfa0', cloud: 1,
    mid: ['🌲', '🌳', '🌲', '🏕️', '🌲', '🦌'], near: ['🌲', '🌳', '🌲', '🌲', '🌳'], fg: ['🌼', '🌿', '🍄', '🌷', '🌱', '🌻'] },
  { icon: '🏖️', skyT: [16, 160, 232], skyB: [186, 246, 255], far: [22, 150, 200], far2: [64, 200, 214], haze: [214, 248, 255],
    track: [252, 238, 194], ground: [242, 220, 162], dark: [218, 188, 126], dust: '#fff3cf', cloud: 0.8,
    mid: ['⛵', '🏝️', '🚤', '⛵', '🐬', '🛥️'], near: ['🌴', '⛱️', '🌴', '🛖', '🌴'], fg: ['🐚', '🪸', '🌺', '🩴', '🪣', '🐚'] },
  { icon: '🛤️', skyT: [22, 20, 68], skyB: [246, 122, 132], far: [44, 36, 92], far2: [62, 50, 110], haze: [112, 84, 150],
    track: [128, 120, 140], ground: [86, 80, 104], dark: [58, 54, 78], dust: '#b9b3c6', cloud: 0.22,
    mid: ['🏠', '🏭', '🏢', '🏡', '⛪', '🏬'], near: ['🌳', '🚏', '🏚️', '🌲', '📮'], fg: ['🪨', '🌿', '🧱', '🌾', '🔩', '🌿'] }
];
for (const b of BI) { b.cTrack = css(b.track); b.cGround = css(b.ground); b.cDark = css(b.dark); b.cFar = css(b.far); b.cFar2 = css(b.far2); b.cHaze = css(b.haze); b.ls = { mid: [], near: [] }; }

// obstacle types
const OT = {
  cactus: { e: '🌵', size: 84, w: 34, h: 64, kind: 'low' },
  bigcactus: { e: '🌵', size: 148, w: 44, h: 126, kind: 'tall' },
  camel: { e: '🐪', size: 128, w: 70, h: 100, kind: 'tall' },
  rock: { e: '🪨', size: 72, w: 52, h: 44, kind: 'low' },
  snake: { e: '🐍', size: 62, w: 44, h: 38, kind: 'low' },
  tumble: { e: '', size: 68, w: 44, h: 50, kind: 'low', vx: -210 },
  vulture: { e: '🦅', size: 86, w: 54, h: 70, y0: 64, kind: 'high' },
  log: { e: '🪵', size: 92, w: 62, h: 44, kind: 'low' },
  shroom: { e: '🍄', size: 70, w: 42, h: 52, kind: 'low' },
  bear: { e: '🐻', size: 122, w: 64, h: 108, kind: 'tall' },
  deer: { e: '🦌', size: 126, w: 54, h: 106, kind: 'tall' },
  owl: { e: '🦉', size: 76, w: 50, h: 70, y0: 64, kind: 'high' },
  gap: { e: '', size: 0, w: 220, h: 0, kind: 'gap' },
  crab: { e: '🦀', size: 62, w: 44, h: 36, kind: 'low' },
  castle: { e: '🏰', size: 96, w: 62, h: 76, kind: 'low' },
  umbrella: { e: '⛱️', size: 146, w: 50, h: 124, kind: 'tall' },
  flamingo: { e: '🦩', size: 132, w: 40, h: 112, kind: 'tall' },
  ball: { e: '🏐', size: 54, w: 40, h: 44, kind: 'ball' },
  wave: { e: '🌊', size: 88, w: 60, h: 50, kind: 'low' },
  gull: { e: '🕊️', size: 78, w: 50, h: 70, y0: 64, kind: 'high' },
  barrier: { e: '🚧', size: 86, w: 60, h: 54, kind: 'low' },
  luggage: { e: '🧳', size: 70, w: 42, h: 54, kind: 'low' },
  barrel: { e: '🛢️', size: 80, w: 42, h: 62, kind: 'low' },
  signal: { e: '🚦', size: 142, w: 34, h: 124, kind: 'tall' },
  gate: { e: '', size: 0, w: 124, h: 28, y0: 64, kind: 'high' },
  bat: { e: '🦇', size: 76, w: 50, h: 70, y0: 64, kind: 'high' }
};
const STAGE_OBS = [
  [['cactus', 4], ['rock', 2], ['snake', 1.5], ['tumble', 2.2], ['bigcactus', 1.6], ['vulture', 1.8], ['camel', 1]],
  [['log', 3], ['shroom', 1.5], ['rock', 1], ['bear', 2], ['deer', 1.3], ['owl', 2.2], ['gap', 2.6]],
  [['crab', 2.4], ['castle', 2.4], ['umbrella', 1.5], ['flamingo', 1.2], ['ball', 2.2], ['wave', 2.6], ['gull', 2.2], ['gap', 1.2]],
  [['barrier', 3], ['luggage', 2], ['barrel', 2], ['signal', 2.2], ['gate', 3.2], ['bat', 1.6]]
];
