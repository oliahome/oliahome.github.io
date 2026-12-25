// Bộ màu Fujix — cùng công thức với app iOS (Renderer.swift, ColorCube.swift).
const SCALARS = ["exposure","contrast","highlights","shadows","whites","blacks","temp","tint","vibrance","saturation","clarity","texture","dehaze","fade","vignette","grain","glow","sharpen","noise","mono","gradeBalance"];
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const enc = l => l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055;
const dec = s => s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);

function neutral() {
  const a = {}; for (const k of SCALARS) a[k] = 0;
  a.hsl = Array.from({ length: 8 }, () => [0, 0, 0]);       // [màu, đậm, sáng]
  a.gs = [0, 0]; a.gm = [0, 0]; a.gh = [0, 0];              // [góc màu, độ đậm]
  return a;
}
// dạng gọn {c:..} -> đủ trường
function full(p) { const a = neutral(); for (const k in p) a[k] = k === "hsl" ? p.hsl.map(x => x.slice()) : Array.isArray(p[k]) ? p[k].slice() : p[k]; return a; }
function scaled(a, t) {
  const o = full(a); for (const k of SCALARS) o[k] *= t;
  for (const h of o.hsl) { h[0] *= t; h[1] *= t; h[2] *= t; }
  for (const k of ["gs", "gm", "gh"]) o[k][1] *= t;
  if (a.gain) o.gain = a.gain.map(v => v * t);
  return o;
}
function add(a, b) {
  const o = full(a); for (const k of SCALARS) o[k] += b[k];
  o.mono = clamp(o.mono);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) o.hsl[i][j] += b.hsl[i][j];
  for (const k of ["cv", "cv3", "cal", "kt"]) if (b[k]) o[k] = b[k];
  if (b.gain) o.gain = (a.gain || [0, 0]).map((v, i) => v + b.gain[i]);      // cân trắng như máy Fuji
  for (const k of ["gs", "gm", "gh"]) { const x = a[k], y = b[k]; o[k] = y[1] <= 0 ? x.slice() : x[1] <= 0 ? y.slice() : [y[0], x[1] + y[1]]; }
  return o;
}

function tonePoints(a) {
  const c = a.contrast / 100, hp = Math.max(0, a.highlights) / 100, wv = a.whites / 100, bv = a.blacks / 100, fd = Math.max(0, a.fade) / 100, dz = a.dehaze / 100, lift = Math.max(0, a.shadows) / 100;
  const x0 = Math.max(0, -bv) * 0.10 + Math.max(0, dz) * 0.045 + lift * 0.11;
  const y0 = Math.max(0, bv) * 0.08 + fd * 0.10 + Math.max(0, -dz) * 0.06;
  const x4 = wv > 0 ? 1 - wv * 0.10 : 1;
  const y4 = (wv < 0 ? 1 + wv * 0.12 : 1) - fd * 0.03;
  const xs = [0, .25, .5, .75, 1], ys = [0, 0.25 - c * 0.055 - dz * 0.03, 0.5, 0.75 + c * 0.045 + hp * 0.07 + dz * 0.01, 1];
  const X = [], Y = [];
  for (let i = 0; i < 5; i++) {
    let y = y0 + ys[i] * (y4 - y0);
    if (i === 3) y = Math.min(y, y4 - 0.025);
    if (i === 1) y = Math.max(y, y0 + 0.01);
    X.push(x0 + xs[i] * (x4 - x0)); Y.push(clamp(y));
  }
  const g = Math.pow(2, Math.max(0, a.exposure) / 2.2);
  if (g <= 1.0001) return [X, Y];
  const cv = v => { if (v <= X[0]) return Y[0]; for (let i = 1; i < 5; i++) if (v <= X[i]) return Y[i - 1] + (v - X[i - 1]) / Math.max(1e-6, X[i] - X[i - 1]) * (Y[i] - Y[i - 1]); return Y[4]; };
  // liền mạch với ảnh gốc khi phơi sáng gần 0; bản cũ kéo trắng từ 1 xuống .92 ngay ở +.01 EV làm ảnh bệt (cùng công thức với Renderer.swift)
  const k = .78, m = (g - k) / (1 - k), top = 1 - .03 * Math.min(1, a.exposure), sh = v => { if (v <= k) return v; const u = Math.min(1, (v - k) / (g - k)); return k + (top - k) * m * u / (1 + (m - 1) * u); };
  return [xs, xs.map(x => clamp(cv(sh(x * g))))];
}
// đường cong bậc ba tự nhiên qua 5 điểm (giống CIToneCurve), bảng 1025 mức
function curveTable(a) {
  const [X, Y] = tonePoints(a);
  if (X.every((x, i) => Math.abs(x - i / 4) < 1e-6 && Math.abs(Y[i] - x) < 1e-6)) return null;
  const n = 5, h = [], u = [0], z = [0], M = [0, 0, 0, 0, 0];
  for (let i = 0; i < 4; i++) h.push(Math.max(1e-6, X[i + 1] - X[i]));
  for (let i = 1; i < n - 1; i++) {
    const al = 6 * ((Y[i + 1] - Y[i]) / h[i] - (Y[i] - Y[i - 1]) / h[i - 1]);
    const l = 2 * (h[i - 1] + h[i]) - h[i - 1] * (u[i - 1] || 0);
    u[i] = h[i] / l; z[i] = (al - h[i - 1] * z[i - 1]) / l;
  }
  for (let i = n - 2; i > 0; i--) M[i] = z[i] - u[i] * M[i + 1];
  const N = 1024, T = new Float64Array(N + 1);
  for (let k = 0; k <= N; k++) {
    const q = clamp(k / N, X[0], X[4]); let i = 0; while (i < 3 && q > X[i + 1]) i++;
    const t = q - X[i], v = X[i + 1] - q, H = h[i];
    T[k] = clamp(M[i] * v * v * v / (6 * H) + M[i + 1] * t * t * t / (6 * H) + (Y[i] / H - M[i] * H / 6) * v + (Y[i + 1] / H - M[i + 1] * H / 6) * t);
  }
  return T;
}
const lookup = (T, v) => { const p = clamp(v) * 1024, i = Math.min(1023, p | 0); return T[i] + (T[i + 1] - T[i]) * (p - i); };

// ma trận nhiệt độ / sắc độ: nội suy trong bảng đo từ app
let WB = null;
function setWB(t) { WB = t; }
function wbMatrix(t, ti) {
  const x = clamp((t + 100) / 10, 0, 20), y = clamp((ti + 100) / 20, 0, 10), i = Math.min(19, x | 0), j = Math.min(9, y | 0), fx = x - i, fy = y - j, m = [];
  const at = (i, j, k) => WB[(i * 11 + j) * 9 + k];
  for (let k = 0; k < 9; k++) m.push((at(i, j, k) * (1 - fx) + at(i + 1, j, k) * fx) * (1 - fy) + (at(i, j + 1, k) * (1 - fx) + at(i + 1, j + 1, k) * fx) * fy);
  return m;
}

const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function rgb2hsl(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hsl2rgb(h, s, l) {
  if (s <= 0) return [l, l, l];
  const q = l < .5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, H = ((h % 360) + 360) % 360 / 360;
  const f = t => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(H + 1 / 3), f(H), f(H - 1 / 3)];
}
const BANDS = [0, 30, 60, 120, 180, 220, 275, 320];
function bandWeights(h) {
  const w = []; const hd = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
  for (let i = 0; i < 8; i++) {
    const c = BANDS[i]; let rel = h - c; if (rel > 180) rel -= 360; if (rel < -180) rel += 360;
    const W = hd(c, BANDS[(i + (rel < 0 ? 7 : 1)) % 8]), d = Math.abs(rel); w.push(d < W ? .5 * (1 + Math.cos(Math.PI * d / W)) : 0);
  }
  return w;
}
const tintColor = h => { const [r, g, b] = hsl2rgb(h, 1, .5), y = .2126 * r + .7152 * g + .0722 * b; return [r - y, g - y, b - y]; };

/// Phần 1: cân trắng → phơi sáng → vùng sáng/tối → đường cong → khử mờ. Vào/ra: sRGB 0…1.
function partA(a) {
  const M = a.temp || a.tint ? wbMatrix(a.temp, a.tint) : null, ev = a.exposure < 0 ? Math.pow(2, a.exposure) : 1;
  const hi = Math.min(0, a.highlights) / 100, sh = a.shadows / 100, T = curveTable(a), d = a.dehaze / 100, K = a.cv && cvFn(a.cv), C3 = a.cv3 && a.cv3.some(Boolean) && a.cv3.map(c => c ? cvFn(c) : v => v);
  const F = a.gain && Math.abs(a.gain[0]) + Math.abs(a.gain[1]) > .004 ? gainFn(a.gain) : null;
  return (r, g, b) => {
    if (F) [r, g, b] = F(r, g, b);
    if (M || ev !== 1) {
      let R = dec(r), G = dec(g), B = dec(b);
      if (M) [R, G, B] = [M[0] * R + M[3] * G + M[6] * B, M[1] * R + M[4] * G + M[7] * B, M[2] * R + M[5] * G + M[8] * B];
      r = enc(Math.max(0, R * ev)); g = enc(Math.max(0, G * ev)); b = enc(Math.max(0, B * ev));
    }
    if (hi || sh) {
      r = clamp(r); g = clamp(g); b = clamp(b);
      const y = .2126 * r + .7152 * g + .0722 * b;
      if (y > 1e-5) {
        const L = Math.pow(Math.min(1, y), 1 / 2.2), ws = 3.4 * L * (1 - L) * (1 - L), wh = 3.4 * L * L * (1 - L) + .6 * Math.pow(L, 6);
        const y2 = Math.pow(clamp(L + .42 * sh * ws + .42 * hi * wh), 2.2), s = y2 / y, k = s < 1 ? Math.pow(s, .35) : Math.pow(1 / s, .45);
        r = clamp(y2 + (r - y) * s * k); g = clamp(y2 + (g - y) * s * k); b = clamp(y2 + (b - y) * s * k);
      }
    }
    if (T) { r = dec(lookup(T, enc(clamp(r)))); g = dec(lookup(T, enc(clamp(g)))); b = dec(lookup(T, enc(clamp(b)))); }
    if (d > 0) {
      const y = .2126 * r + .7152 * g + .0722 * b, f = d * .012;
      if (y > 1e-5) { const s = Math.max(0, y - f * (1 - y)) / (1 - f * .5) / y; r = clamp(r * s); g = clamp(g * s); b = clamp(b * s); } else r = g = b = 0;
    }
    if (K) { r = K(r); g = K(g); b = K(b); }
    return C3 ? [C3[0](r), C3[1](g), C3[2](b)] : [r, g, b];
  };
}
/// Đường cong thành hàm đổi một mức sáng.
const cvFn = c => { const K = curveLUT(c); return v => { v = clamp(v) * 256; const i = Math.min(255, v | 0); return K[i] + (K[i + 1] - K[i]) * (v - i); }; };
/// Calibration của Lightroom: đổi ba màu gốc nên mọi màu cùng dịch, trắng xám đen đứng yên (ClipTools.primaries, calibrate của app).
function calFn(p) {
  const m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t = p.tint || 0;
  ["r", "g", "b"].forEach((k, c) => { const h = (p[k + "H"] || 0) / 100 * .32, s = (p[k + "S"] || 0) / 100 * .3, up = (c + 1) % 3, dn = (c + 2) % 3, q = h >= 0 ? up : dn; m[q][c] += Math.abs(h); m[q][q] -= Math.abs(h); for (const o of [up, dn]) { m[o][c] -= s; m[o][o] += s; } });
  return (r, g, b) => {
    const i = [dec(clamp(r)), dec(clamp(g)), dec(clamp(b))], Y = c => .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; let o = m.map(q => q[0] * i[0] + q[1] * i[1] + q[2] * i[2]); const y0 = Y(i), y1 = Math.max(1e-6, Y(o));
    if (y0 > 1e-6) { const k = clamp(Math.pow(y0 / y1, .6), .6, 1.6); o = o.map(v => v * k); }      // màu dịch mà độ sáng gần như giữ
    const y = clamp(Y(o)), hi = Math.max(...o), lo = Math.min(...o); let q = 1; if (hi > 1) q = Math.min(q, (1 - y) / Math.max(1e-6, hi - y)); if (lo < 0) q = Math.min(q, y / Math.max(1e-6, y - lo));      // vượt khung: kéo về xám cùng độ sáng
    o = o.map(v => enc(clamp(y + (v - y) * Math.max(0, q)))); if (t) { const s = Math.sqrt(y0), w = t / 100 * .05 * (1 - smooth(.1, .5, s)) * smooth(0, .06, s); o = [o[0] + w * .6, o[1] - w, o[2] + w * .6]; } return o.map(v => clamp(v));
  };
}
/// Phần 2: tươi/đậm, 8 dải màu, phân tông, đen trắng.
const partB = a => { const B = partB0(a), C = a.cal && calFn(a.cal), K0 = a.kt && ktFn(a.kt), K = C && K0 ? (r, g, b) => { const c = C(r, g, b); return K0(c[0], c[1], c[2]); } : C || K0; return K ? B ? (r, g, b) => { const c = B(r, g, b); return K(c[0], c[1], c[2]); } : (r, g, b) => K(clamp(r), clamp(g), clamp(b)) : B; };      // kt: hai kỹ thuật từ clip (kt.js)
function partB0(a) {
  const vib = a.vibrance + a.dehaze * .15, sat = a.saturation, has = a.hsl.some(h => h[0] || h[1] || h[2]), grade = a.gs[1] > 0 || a.gm[1] > 0 || a.gh[1] > 0;
  if (!vib && !sat && !has && !grade && !a.mono) return null;
  const ts = tintColor(a.gs[0]), tm = tintColor(a.gm[0]), th = tintColor(a.gh[0]), pv = .5 - a.gradeBalance / 100 * .25;
  return (r, g, b) => {
    r = clamp(r); g = clamp(g); b = clamp(b);
    let [h, s, l] = rgb2hsl(r, g, b);
    const skin = smooth(5, 15, h) * smooth(50, 38, h) * smooth(.08, .2, s) * smooth(.75, .55, s) * smooth(.25, .4, l) * smooth(.92, .82, l);
    const gate = smooth(.03, .3, s) * smooth(0, .08, l) * smooth(1, .92, l);
    if (has && gate > 0) {
      const w = bandWeights(h); let dh = 0, ds = 0, dl = 0;
      for (let j = 0; j < 8; j++) if (w[j] > 0) { dh += w[j] * a.hsl[j][0]; ds += w[j] * a.hsl[j][1]; dl += w[j] * a.hsl[j][2]; }
      h += dh / 100 * 30 * gate; s *= Math.max(0, 1 + ds / 100 * gate * (1 - (ds < 0 ? .5 : .35) * skin)); l += dl / 100 * .22 * gate * Math.min(l, 1 - l) * 2;
    }
    if (vib) s *= Math.max(0, 1 + vib / 100 * (1 - Math.min(1, s)) * (h > 10 && h < 50 ? .55 : 1) * 1.1);
    if (sat) s *= Math.max(0, 1 + sat / 100 * (1 - (sat < 0 ? .45 : .5) * skin));
    [r, g, b] = hsl2rgb(h, clamp(s), clamp(l));
    if (grade) {
      const y = .2126 * r + .7152 * g + .0722 * b, ws = Math.pow(clamp((pv - y) / pv), 1.2), wh = Math.pow(clamp((y - pv) / (1 - pv)), 1.2), wm = Math.max(0, 1 - ws - wh) * .8, e = Math.min(1, Math.min(y, 1 - y) * 4 + .15);
      const A = a.gs[1] / 100 * ws * .35 * e, B = a.gm[1] / 100 * wm * .3, C = a.gh[1] / 100 * wh * .35 * e;
      r += ts[0] * A + tm[0] * B + th[0] * C; g += ts[1] * A + tm[1] * B + th[1] * C; b += ts[2] * A + tm[2] * B + th[2] * C;
    }
    if (a.mono > 0) { const y = .2126 * r + .7152 * g + .0722 * b; r += (y - r) * a.mono; g += (y - g) * a.mono; b += (y - b) * a.mono; }
    return [clamp(r), clamp(g), clamp(b)];
  };
}
/// Bảng màu 3D n³ (Float32 RGBA) cho card đồ hoạ.
function bake(f, n) {
  const o = new Float32Array(n * n * n * 4); let i = 0;
  for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { const c = f ? f(r / (n - 1), g / (n - 1), b / (n - 1)) : [r / (n - 1), g / (n - 1), b / (n - 1)]; o[i++] = c[0]; o[i++] = c[1]; o[i++] = c[2]; o[i++] = 1; }
  return o;
}

function oklab(r, g, b) {
  r = dec(r); g = dec(g); b = dec(b);
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
if (typeof module !== "undefined") module.exports = { SCALARS, neutral, full, scaled, add, partA, partB, bake, setWB, oklab, clamp, enc, dec };
