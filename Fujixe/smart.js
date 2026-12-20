// Áp màu thông minh: bù nhiệt độ màu, đo sáng lại, chống cháy và chống bệt (theo Analysis.swift của app).
const QS = [.005, .03, .1, .2, .35, .5, .65, .8, .9, .97, .995];
function smartPrep(px, w, h) {           // px: RGBA 8-bit, cạnh dài ~130
  const n = w * h, src = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) src[i * 3 + c] = px[i * 4 + c] / 255;
  return { n, src };
}
function smartRender(P, adj) {
  const N = 17, A = partA(adj), B = partB(adj), T = bake((r, g, b) => { const o = A(r, g, b); return B ? B(o[0], o[1], o[2]) : o; }, N), out = new Float32Array(P.n * 3), s = P.src;
  for (let i = 0; i < P.n; i++) {
    const x = s[i * 3] * (N - 1), y = s[i * 3 + 1] * (N - 1), z = s[i * 3 + 2] * (N - 1), a = Math.min(N - 2, x | 0), b = Math.min(N - 2, y | 0), c = Math.min(N - 2, z | 0), fx = x - a, fy = y - b, fz = z - c, k = (c * N * N + b * N + a) * 4;
    for (let q = 0; q < 3; q++) {
      const e = k + q, f = e + N * N * 4, l = (t, u, v) => t + (u - t) * v;
      out[i * 3 + q] = clamp(l(l(l(T[e], T[e + 4], fx), l(T[e + N * 4], T[e + N * 4 + 4], fx), fy), l(l(T[f], T[f + 4], fx), l(T[f + N * 4], T[f + N * 4 + 4], fx), fy), fz));
    }
  }
  return out;
}
function measure(o) {
  const n = o.length / 3, lum = new Float32Array(n), Ls = new Float32Array(n), mx = new Float32Array(n); let clip = 0, hi = 0, lo = 0, hot = 0, ch = 0;
  for (let i = 0; i < n; i++) {
    const r = o[i * 3], g = o[i * 3 + 1], b = o[i * 3 + 2], m = Math.max(r, g, b), k = oklab(r, g, b);
    lum[i] = .299 * r + .587 * g + .114 * b; Ls[i] = k[0]; ch += Math.hypot(k[1], k[2]); mx[i] = m;
    if (m >= .9785) clip++; if (m >= .9945) hi++; if (m <= .0095) lo++; if (.211 * r + .715 * g + .074 * b >= .933) hot++;
  }
  lum.sort(); Ls.sort(); mx.sort();
  const q = QS.map(t => lum[Math.min(n - 1, t * n | 0)]), p = 100 / n;
  return { clip: clip * p, clipHi: hi * p, clipLo: lo * p, hot: hot * p, chroma: ch / n, median: Ls[n >> 1], p99: mx[Math.min(n - 1, n * .99 | 0)], q, spread: q[8] - q[2], mid: q[5] };
}
function neutralCast(P) {
  const s = P.src, st = Math.max(1, Math.floor(P.n / 2600)), idx = [], A = [], B = [];
  for (let i = 0; i < P.n; i += st) { const [L, a, b] = oklab(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]); if (L > .3 && L < .96 && Math.hypot(a, b) < .06) { idx.push(i); A.push(a); B.push(b); } }
  if (idx.length <= 20) return null;
  const md = v => v.slice().sort((x, y) => x - y)[v.length >> 1], ma = md(A), mb = md(B), m = idx.filter((_, k) => Math.hypot(A[k] - ma, B[k] - mb) < .018);
  return { m, share: m.length / (P.n / st) };
}
function wbComp(P) {
  const c = neutralCast(P); if (!c || c.m.length < 31 || c.share < .05) return [0, 0];
  const s = P.src; let a = 0, b = 0, R = 0, Bl = 0;
  for (const i of c.m) { const k = oklab(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]); a += k[1]; b += k[2]; R += dec(s[i * 3]); Bl += dec(s[i * 3 + 2]); }
  if (Math.hypot(a, b) / c.m.length * 100 <= .8) return [0, 0];
  const K = clamp(6500 * Math.pow(clamp(R / Math.max(1e-4, Bl), .2, 5), -1.35), 2000, 12000);
  const cast = (t, ti) => { const f = partA(Object.assign(neutral(), { temp: t, tint: ti })); let a = 0, b = 0; for (const i of c.m) { const o = f(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]), k = oklab(clamp(o[0]), clamp(o[1]), clamp(o[2])); a += k[1]; b += k[2]; } return (a * a + b * b) / (c.m.length ** 2); };
  let bt = 0, bi = 0, best = cast(0, 0);
  for (const step of [16, 6, 2]) for (let up = true; up;) { up = false; for (const [x, y] of [[step, 0], [-step, 0], [0, step], [0, -step]]) { const t = clamp(bt + x, -100, 100), u = clamp(bi + y, -100, 100), v = cast(t, u); if (v < best - 1e-8) { best = v; bt = t; bi = u; up = true; } } }
  const keep = K < 2800 ? .12 : K < 3500 ? .28 : K < 4200 ? .5 : K > 7500 ? .6 : .7, lim = K < 3500 ? 8 : 25;
  return [clamp(bt * keep, -lim, lim), clamp(bi * keep, -lim * .6, lim * .6)];
}
/// Phần bù cộng thêm khi áp màu `look` lên ảnh P.
function smartFix(P, look) {
  const f = neutral(), M = x => measure(smartRender(P, add(look, x))); P.base ??= measure(P.src); P.wb ??= wbComp(P);
  const src = P.base; [f.temp, f.tint] = P.wb;
  let o = M(f); const mid = o.q[5];
  if (mid < .30) f.exposure = clamp(Math.min(Math.log2(.36 / Math.max(.03, mid)) * .75, Math.max(.1, Math.log2(.95 / Math.max(.05, o.q[9])) * 2.2 + .15)), 0, 1.2);
  else if (mid > .68) f.exposure = Math.max(-.6, Math.log2(.6 / mid) * .75);
  const mono = look.mono > .5 || look.saturation <= -90, limit = Math.max(src.clip, .3) + .5;
  for (let k = 0; k < 5; k++) {
    o = M(f); let ch = false;
    if (o.clipHi <= 2 && o.clip <= limit) {
      if (!mono && f.vibrance < 28 && o.chroma < .019 && o.median > .25) { f.vibrance += 14; ch = true; }
      if (o.median < .19 && f.shadows < 60) { f.shadows += Math.min(30, (.22 - o.median) * 220); f.exposure += Math.min(.25, (.2 - o.median) * 2); ch = true; }
      if (o.clipLo > 6 && f.blacks < 50) { f.blacks += Math.min(25, o.clipLo * 1.6); ch = true; }
      if (!ch) break; continue;
    }
    const over = Math.max(o.clipHi - 2, o.clip - limit);
    if (f.highlights > -70) { f.highlights -= Math.min(40, 6 + over * 2.2); f.whites -= Math.min(20, 3 + over * .8); } else f.exposure -= Math.min(.5, .1 + over * .02);
  }
  o = M(f); const a = src.q[7] - src.q[3], b = o.q[7] - o.q[3];
  if (b < a * .75 && b < .38) { f.contrast += Math.min(18, (a * .75 - b) * 140); f.clarity += 6; }
  if (!mono && o.chroma < src.chroma * .6 && o.chroma < .035) f.vibrance += Math.min(16, (src.chroma * .6 - o.chroma) * 600);
  // chốt histogram: không cháy hơn ảnh gốc, không bệt, trắng vẫn ra trắng
  const mc = Math.max(src.clip, .3) + .3, mp = Math.max(src.p99, .95), mh = src.hot + 4, ok = l => l.clip <= mc && l.p99 <= mp + .005;
  o = M(f);
  for (let k = 0; o.hot > mh && k < 12; k++) { if (f.highlights > -60) f.highlights -= 10; else f.exposure -= .08; o = M(f); }
  for (let k = 0; !ok(o) && k < 22; k++) { if (f.whites > -35) f.whites -= 10; else if (f.highlights > -30) f.highlights -= 10; else f.exposure -= .1; o = M(f); }
  for (let k = 0; (o.spread < src.spread * .97 || o.mid < src.mid * .93) && k < 5; k++) {
    const c = full(f); if (o.spread < src.spread * .97) { c.contrast += 6; c.shadows -= 2; } if (o.mid < src.mid * .93) c.exposure += .06;
    let x = M(c); if (!ok(x)) { c.whites -= 6; x = M(c); if (!ok(x)) break; }
    Object.assign(f, c); o = x;
  }
  if (src.p99 >= .93) for (let k = 0; k < 16 && o.p99 < Math.min(.91, src.p99 - .01); k++) {
    const c = full(f); if (c.highlights < 0) c.highlights = Math.min(0, c.highlights + 10); else if (c.whites < 40) c.whites += 8; else c.exposure += .06;
    const x = M(c); if (!ok(x) || x.hot > mh || x.mid > Math.max(src.mid * 1.14, .5)) break;
    Object.assign(f, c); o = x;
  }
  return f;
}
if (typeof module !== "undefined") module.exports = { smartPrep, smartRender, measure, smartFix };
