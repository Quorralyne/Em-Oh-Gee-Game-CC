// ───────────────────────── WebGL2 core ─────────────────────────
let gl = null, glOK = false, glErr = '';
try { gl = glc.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch (e) { gl = null; }
glOK = !!gl;
const shaderLog = [];
// 4x4 column-major matrices, all operations in place (no per-frame garbage)
const mNew = () => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
function mIdent(o) { o.fill(0); o[0] = o[5] = o[10] = o[15] = 1; return o; }
function mCopy(o, a) { o.set(a); return o; }
function mMul(o, a, b) { // o = a*b (o may alias neither)
  for (let c = 0; c < 4; c++) { const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3; o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3; o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3; }
  return o;
}
function mTrans(o, x, y, z) { o[12] += o[0] * x + o[4] * y + o[8] * z; o[13] += o[1] * x + o[5] * y + o[9] * z; o[14] += o[2] * x + o[6] * y + o[10] * z; o[15] += o[3] * x + o[7] * y + o[11] * z; return o; }
function mScale(o, x, y, z) { for (let i = 0; i < 4; i++) { o[i] *= x; o[4 + i] *= y; o[8 + i] *= z; } return o; }
function mRotX(o, a) { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 4; i++) { const y = o[4 + i], z = o[8 + i]; o[4 + i] = y * c + z * s; o[8 + i] = z * c - y * s; } return o; }
function mRotY(o, a) { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 4; i++) { const x = o[i], z = o[8 + i]; o[i] = x * c - z * s; o[8 + i] = x * s + z * c; } return o; }
function mRotZ(o, a) { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < 4; i++) { const x = o[i], y = o[4 + i]; o[i] = x * c + y * s; o[4 + i] = y * c - x * s; } return o; }
function mPersp(o, fovy, asp, n, f) { const t = 1 / Math.tan(fovy / 2); o.fill(0); o[0] = t / asp; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f); return o; }
// rotate about a pivot point: o = o * T(p) R T(-p)
function mPivX(o, px, py, pz, a) { mTrans(o, px, py, pz); mRotX(o, a); return mTrans(o, -px, -py, -pz); }
function mPivZ(o, px, py, pz, a) { mTrans(o, px, py, pz); mRotZ(o, a); return mTrans(o, -px, -py, -pz); }

function mkShader(type, src, name) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { const l = name + ': ' + gl.getShaderInfoLog(s); shaderLog.push(l); console.error(l); }
  return s;
}
function mkProg(name, vs, fs, attribs) {
  const p = gl.createProgram();
  gl.attachShader(p, mkShader(gl.VERTEX_SHADER, '#version 300 es\nprecision highp float;\n' + vs, name + '.vs'));
  gl.attachShader(p, mkShader(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\n' + fs, name + '.fs'));
  if (attribs) attribs.forEach((a, i) => { if (a) gl.bindAttribLocation(p, i, a); });
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const l = name + ' link: ' + gl.getProgramInfoLog(p); shaderLog.push(l); console.error(l); }
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const inf = gl.getActiveUniform(p, i); if (!inf) continue; const nm = inf.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, inf.name); }
  return { p, u, name };
}
let curP = null;
function useP(P) { if (curP !== P) { gl.useProgram(P.p); curP = P; } return P.u; }
function mkTex(w, h, ifmt, fmt, type, data, filt, wrap, mips) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  return t;
}
function bindTex(unit, t) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); }

// ───────────────────────── procedural noise (CPU, once at load) ─────────────────────────
// periodic value-noise fbm on an N×N tile
function fbmTile(N, f0, oct, seed, ridged, gain) {
  const out = new Float32Array(N * N); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const f = f0 << o; if (f > N / 2) break;
    const rng = mulberry(seed * 977 + o * 131 + 7), lat = new Float32Array(f * f); for (let i = 0; i < f * f; i++) lat[i] = rng();
    const sc = f / N;
    for (let y = 0; y < N; y++) {
      const gy = y * sc, y0 = Math.floor(gy), ty = gy - y0, wy = ty * ty * ty * (ty * (ty * 6 - 15) + 10), ya = (y0 % f) * f, yb = ((y0 + 1) % f) * f;
      for (let x = 0; x < N; x++) {
        const gx = x * sc, x0 = Math.floor(gx), tx = gx - x0, wx = tx * tx * tx * (tx * (tx * 6 - 15) + 10), xa = x0 % f, xb = (x0 + 1) % f;
        let v = lerp(lerp(lat[ya + xa], lat[ya + xb], wx), lerp(lat[yb + xa], lat[yb + xb], wx), wy);
        if (ridged) { v = 1 - Math.abs(v * 2 - 1); v *= v; }
        out[y * N + x] += v * amp;
      }
    }
    tot += amp; amp *= gain || 0.5;
  }
  for (let i = 0; i < N * N; i++) out[i] /= tot;
  return out;
}
const f2h = (() => { const fv = new Float32Array(1), iv = new Int32Array(fv.buffer); return v => { fv[0] = v; const x = iv[0]; let b = (x >> 16) & 0x8000, m = (x >> 12) & 0x07ff, e = (x >> 23) & 0xff; if (e < 103) return b; if (e > 142) { b |= 0x7c00; return b; } if (e < 113) { m |= 0x0800; b |= (m >> (114 - e)) + ((m >> (113 - e)) & 1); return b; } b |= ((e - 112) << 10) | (m >> 1); b += m & 1; return b; }; })();
const FN = 512, DN = 256;
let FBM = null, texFbm = null, texDet = null;
function fbmAt(c, u, v) { // bilinear sample of channel c, tile coords (0..1 repeating)
  u = (u - Math.floor(u)) * FN; v = (v - Math.floor(v)) * FN; u -= 0.5; v -= 0.5;
  const x0 = Math.floor(u), y0 = Math.floor(v), tx = u - x0, ty = v - y0, m = FN - 1;
  const a = FBM[c], xa = x0 & m, xb = (x0 + 1) & m, ya = (y0 & m) * FN, yb = ((y0 + 1) & m) * FN;
  return lerp(lerp(a[ya + xa], a[ya + xb], tx), lerp(a[yb + xa], a[yb + xb], tx), ty);
}
function makeNoiseTextures() {
  // FBM tile (RGBA16F): r fbm · g ridged · b fbm (other seed) · a billowy clouds
  FBM = [fbmTile(FN, 4, 7, 1, false), fbmTile(FN, 4, 7, 2, true), fbmTile(FN, 3, 7, 3, false), fbmTile(FN, 6, 6, 4, false, 0.55)];
  const h = new Uint16Array(FN * FN * 4);
  for (let i = 0; i < FN * FN; i++) for (let c = 0; c < 4; c++) h[i * 4 + c] = f2h(FBM[c][i]);
  texFbm = mkTex(FN, FN, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, h, gl.LINEAR, gl.REPEAT, false);
  { // mip chain built on the CPU (half-float textures cannot be auto-mipmapped without extensions)
    let src = new Float32Array(FN * FN * 4); for (let i = 0; i < FN * FN; i++) for (let c = 0; c < 4; c++) src[i * 4 + c] = FBM[c][i];
    for (let n = FN >> 1, lv = 1; n >= 1; n >>= 1, lv++) {
      const dst = new Float32Array(n * n * 4), hh = new Uint16Array(n * n * 4), w2 = n * 2;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) { const v = (src[((y * 2) * w2 + x * 2) * 4 + c] + src[((y * 2) * w2 + x * 2 + 1) * 4 + c] + src[((y * 2 + 1) * w2 + x * 2) * 4 + c] + src[((y * 2 + 1) * w2 + x * 2 + 1) * 4 + c]) * 0.25; dst[(y * n + x) * 4 + c] = v; hh[(y * n + x) * 4 + c] = f2h(v); }
      gl.texImage2D(gl.TEXTURE_2D, lv, gl.RGBA16F, n, n, 0, gl.RGBA, gl.HALF_FLOAT, hh); src = dst;
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  // detail tile (RGBA8): r fine grain · g,b bump derivatives · a mid blotch
  const hgt = fbmTile(DN, 8, 5, 11, false, 0.62), grain = fbmTile(DN, 32, 3, 12, false, 0.8), blot = fbmTile(DN, 3, 5, 13, false, 0.55);
  const d = new Uint8Array(DN * DN * 4), m = DN - 1;
  for (let y = 0; y < DN; y++) for (let x = 0; x < DN; x++) {
    const i = y * DN + x, dx = hgt[y * DN + ((x + 1) & m)] - hgt[y * DN + ((x - 1) & m)], dy = hgt[((y + 1) & m) * DN + x] - hgt[((y - 1) & m) * DN + x];
    d[i * 4] = clamp(grain[i] * 1.6 - 0.3, 0, 1) * 255; d[i * 4 + 1] = clamp(0.5 + dx * 9, 0, 1) * 255; d[i * 4 + 2] = clamp(0.5 + dy * 9, 0, 1) * 255; d[i * 4 + 3] = clamp((blot[i] - 0.5) * 2.2 + 0.5, 0, 1) * 255;
  }
  texDet = mkTex(DN, DN, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, gl.LINEAR, gl.REPEAT, true);
  const an = gl.getExtension('EXT_texture_filter_anisotropic');
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
}

// ───────────────────────── mesh builder ─────────────────────────
// one shared vertex format for everything lit: pos3 nrm3 col4(rgb + gloss) ext2 (x: emissive / tint slot, y: bone index or sway)
const VS_ = 12;
const MB = {
  a: new Float32Array(1 << 20), n: 0, col: [1, 1, 1], gl: 0, em: 0, fl: 0, m: mNew(), cfn: null, lod: 1,
  c(r, g, b, gloss) { this.col = [r, g, b]; this.gl = gloss || 0; return this; },
  grow() { const b = new Float32Array(this.a.length * 2); b.set(this.a); this.a = b; },
  v(x, y, z, nx, ny, nz) {
    if (this.n * VS_ + VS_ > this.a.length) this.grow();
    const m = this.m, a = this.a, o = this.n * VS_;
    const X = m[0] * x + m[4] * y + m[8] * z + m[12], Y = m[1] * x + m[5] * y + m[9] * z + m[13], Z = m[2] * x + m[6] * y + m[10] * z + m[14];
    let NX = m[0] * nx + m[4] * ny + m[8] * nz, NY = m[1] * nx + m[5] * ny + m[9] * nz, NZ = m[2] * nx + m[6] * ny + m[10] * nz;
    const l = Math.hypot(NX, NY, NZ) || 1;
    let c = this.col; if (this.cfn) c = this.cfn(X, Y, Z, c);
    a[o] = X; a[o + 1] = Y; a[o + 2] = Z; a[o + 3] = NX / l; a[o + 4] = NY / l; a[o + 5] = NZ / l;
    a[o + 6] = c[0]; a[o + 7] = c[1]; a[o + 8] = c[2]; a[o + 9] = this.gl; a[o + 10] = this.em; a[o + 11] = this.fl;
    this.n++;
  },
  // foliage-card vertex: the normal slot carries (u, v, atlas tile); gloss slot = occlusion, em = canopy centre height, fl = sway
  uvv(x, y, z, u, v, t) {
    if (this.n * VS_ + VS_ > this.a.length) this.grow();
    const m = this.m, a = this.a, o = this.n * VS_, c = this.col;
    a[o] = m[0] * x + m[4] * y + m[8] * z + m[12]; a[o + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; a[o + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]; a[o + 3] = u; a[o + 4] = v; a[o + 5] = t;
    a[o + 6] = c[0]; a[o + 7] = c[1]; a[o + 8] = c[2]; a[o + 9] = this.gl; a[o + 10] = this.em; a[o + 11] = this.fl;
    this.n++;
  },
  // flat quad a,b,c,d (counter-clockwise seen from the front)
  quad(a, b, c, d) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const p of [a, b, c, a, c, d]) this.v(p[0], p[1], p[2], nx, ny, nz);
  },
  box(cx, cy, cz, sx, sy, sz) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
  },
  // parametric surface f(u,v) → [x,y,z], u,v in 0..1, smooth normals by finite differences; wrapU closes the seam.
  // bone(u,v) may return a per-vertex ext.y value
  surf(nu, nv, f, wrapU, flip, extf) {
    const P = [], e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v);
      const a = f(wrapU ? u + e : Math.min(1, u + e), v), b = f(wrapU ? u - e : Math.max(0, u - e), v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e));
      const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz);
      if (l < 1e-12) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
      if (p.length >= 6) { if (nx * (p[0] - p[3]) + ny * (p[1] - p[4]) + nz * (p[2] - p[5]) < 0) { nx = -nx; ny = -ny; nz = -nz; } } else if (flip) { nx = -nx; ny = -ny; nz = -nz; }
      P.push([p[0], p[1], p[2], nx, ny, nz, extf ? extf(u, v) : this.fl, u, v]);
    }
    const W = nu + 1, fl0 = this.fl;
    const em = (q) => { this.fl = q[6]; this.v(q[0], q[1], q[2], q[3], q[4], q[5]); };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = P[j * W + i], b = P[j * W + i + 1], c = P[(j + 1) * W + i + 1], d = P[(j + 1) * W + i];
      if (flip) { em(a); em(c); em(b); em(a); em(d); em(c); } else { em(a); em(b); em(c); em(a); em(c); em(d); }
    }
    this.fl = fl0;
  },
  // tube through control rings [x,y,z,rx,ry] (Catmull-Rom), elliptical section; hint = vector roughly along local "ry"
  tube(R, seg, sub, hint, extf, shape) {
    if (this.lod < 1) { seg = Math.max(5, Math.round(seg * this.lod)); sub = Math.max(1, Math.round(sub * this.lod)); }
    const n = R.length, H = hint || [0, 1, 0];
    const cr = (i, t, k) => { const p0 = R[Math.max(0, i - 1)][k], p1 = R[i][k], p2 = R[Math.min(n - 1, i + 1)][k], p3 = R[Math.min(n - 1, i + 2)][k]; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t); };
    const at = v => { const s = clamp(v, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(s)), t = s - i; return [cr(i, t, 0), cr(i, t, 1), cr(i, t, 2), Math.max(0.0005, cr(i, t, 3)), Math.max(0.0005, cr(i, t, 4))]; };
    this.surf(seg, (n - 1) * sub, (u, v) => {
      const c = at(v), a = at(v - 0.01), b = at(v + 0.01);
      let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let sx = ty * H[2] - tz * H[1], sy = tz * H[0] - tx * H[2], sz = tx * H[1] - ty * H[0]; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
      const ux = sy * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - sy * tx;
      const an = u * 6.2831853; let ca = Math.cos(an), sa = Math.sin(an);
      if (shape) { const q = shape(u, v); ca *= q; sa *= q; }
      return [c[0] + sx * c[3] * ca + ux * c[4] * sa, c[1] + sy * c[3] * ca + uy * c[4] * sa, c[2] + sz * c[3] * ca + uz * c[4] * sa, c[0], c[1], c[2]];
    }, true, false, extf);
  },
  cyl(p0, p1, r0, r1, seg, caps) {
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], hint = Math.abs(d[1]) > Math.abs(d[0]) + Math.abs(d[2]) ? [0, 0, 1] : [0, 1, 0];
    const R = caps ? [[p0[0], p0[1], p0[2], 0.001, 0.001], [p0[0], p0[1], p0[2], r0, r0], [p1[0], p1[1], p1[2], r1, r1], [p1[0], p1[1], p1[2], 0.001, 0.001]] : [[p0[0], p0[1], p0[2], r0, r0], [p1[0], p1[1], p1[2], r1, r1]];
    // straight segments: no spline overshoot
    const n = R.length, H = hint;
    this.surf(seg, n - 1, (u, v) => {
      const s = clamp(v, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(s)), t = s - i, A = R[i], B = R[i + 1];
      const c = [lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t), lerp(A[3], B[3], t)];
      let tx = d[0], ty = d[1], tz = d[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      let sx = ty * H[2] - tz * H[1], sy = tz * H[0] - tx * H[2], sz = tx * H[1] - ty * H[0]; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
      const ux = sy * tz - sz * ty, uy = sz * tx - sx * tz, uz = sx * ty - sy * tx, an = u * 6.2831853, ca = Math.cos(an) * c[3], sa = Math.sin(an) * c[3];
      return [c[0] + sx * ca + ux * sa, c[1] + sy * ca + uy * sa, c[2] + sz * ca + uz * sa, c[0], c[1], c[2]];
    }, true);
  },
  // lumpy ellipsoid (rocks, canopies): displaced by smooth pseudo-noise, optional flat-ish bottom
  blob(cx, cy, cz, rx, ry, rz, seed, rough, nu, nv, flat) {
    const k = seed * 12.9898, r = rough === undefined ? 0.25 : rough;
    if (this.lod < 1) { nu = Math.max(5, Math.round((nu || 10) * this.lod)); nv = Math.max(3, Math.round((nv || 7) * this.lod)); }
    this.surf(nu || 10, nv || 7, (u, v) => {
      const th = u * 6.2831853, ph = (v - 0.5) * 3.14159265, cp = Math.cos(ph);
      let x = Math.cos(th) * cp, y = Math.sin(ph), z = Math.sin(th) * cp;
      const d = 1 + r * (Math.sin(x * 3.1 + k) * Math.sin(y * 2.7 + k * 1.7) + 0.6 * Math.sin(z * 4.3 + k * 0.6 + x * 2.2) + 0.35 * Math.sin(y * 7.1 + z * 5.3 + k * 2.3)) * 0.6;
      if (flat && y < 0) y *= 0.35;
      return [cx + x * rx * d, cy + y * ry * d, cz + z * rz * d, cx, cy - ry * 0.3, cz];
    }, true);
  },
  mark() { return this.n; },
  range(from) { return { first: from, count: this.n - from }; },
  reset() { mIdent(this.m); this.em = 0; this.fl = 0; this.cfn = null; this.gl = 0; }
};
let geoVBO = null, geoVAO = null;
function bindGeoAttribs() {
  const B = VS_ * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, B, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, B, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, B, 24);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, B, 40);
}
function uploadGeo() {
  geoVBO = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, geoVBO); gl.bufferData(gl.ARRAY_BUFFER, MB.a.subarray(0, MB.n * VS_), gl.STATIC_DRAW);
  geoVAO = gl.createVertexArray(); gl.bindVertexArray(geoVAO); bindGeoAttribs(); gl.bindVertexArray(null);
}
