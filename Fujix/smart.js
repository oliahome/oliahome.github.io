// Áp màu thông minh: bù nhiệt độ màu, đo sáng lại, chống cháy và chống bệt (theo Analysis.swift của app).
const QS = [.005, .03, .1, .2, .35, .5, .65, .8, .9, .97, .995];
function smartPrep(px, w, h) {           // px: RGBA 8-bit, cạnh dài ~130
  const n = w * h, src = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) src[i * 3 + c] = px[i * 4 + c] / 255;
  return { n, src, w, h };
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
// ——— RAF: JPEG trong tệp đã mang màu phim chọn trên máy. Trừ phim đó ra trước khi áp phim khác, nếu không màu bị chồng hai lớp ———
const FILMBASE={"Velvia":{"contrast":36,"highlights":-2,"shadows":-19,"whites":6,"blacks":-4,"temp":4,"tint":-2,"vibrance":14,"saturation":38,"hsl":[[1,-1,0],[14,8,0],[1,0,0],[-1,11,0],[4,0,0],[19,-21,0],[0,0,0],[0,0,0]],"gs":[0,4],"gm":[220,18],"gh":[278,10]},"Astia":{"contrast":13,"shadows":-6,"whites":-1,"blacks":-4,"tint":1,"vibrance":6,"saturation":12,"hsl":[[13,4,0],[3,-3,6],[-1,6,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]],"gs":[18,3],"gm":[180,3],"gh":[270,4]},"Reala":{"contrast":2,"highlights":-1,"shadows":1,"whites":12,"blacks":2,"vibrance":-1,"saturation":3,"hsl":[[1,-6,0],[0,0,3],[0,0,0],[3,1,0],[0,0,0],[-3,-4,0],[0,0,0],[0,0,0]],"gs":[22,4],"gm":[207,3],"gh":[297,3]},"Nostalgic":{"highlights":-4,"shadows":10,"whites":14,"blacks":7,"temp":-1,"tint":2,"vibrance":-5,"saturation":-7,"hsl":[[20,-5,0],[1,6,0],[-7,0,0],[-12,-21,0],[-2,0,0],[-9,7,0],[0,0,0],[0,0,0]],"gs":[53,5],"gm":[28,15],"gh":[43,37]},"ProNegHi":{"contrast":28,"shadows":-13,"whites":1,"blacks":-8,"temp":-1,"tint":1,"vibrance":4,"saturation":-4,"hsl":[[0,-10,0],[0,-7,8],[4,0,0],[2,-8,0],[0,0,0],[-2,-4,0],[0,0,0],[0,0,0]],"gs":[14,3],"gm":[153,1],"gh":[333,1]},"ProNegStd":{"contrast":-16,"shadows":4,"whites":1,"blacks":-1,"temp":2,"tint":-2,"vibrance":9,"saturation":-22,"hsl":[[-12,-16,0],[-3,-13,8],[6,0,0],[9,-8,0],[0,0,0],[-1,1,0],[0,0,0],[0,0,0]],"gs":[0,3],"gm":[27,4],"gh":[248,5]},"CChrome":{"contrast":17,"highlights":8,"shadows":-16,"whites":6,"blacks":12,"temp":3,"tint":1,"saturation":-2,"hsl":[[-6,-8,0],[-11,-2,0],[-17,-22,0],[-10,-25,0],[-1,0,0],[-36,-7,-8],[0,0,0],[0,0,0]],"gs":[323,3],"gm":[90,5],"gh":[4,1]},"CNeg":{"contrast":8,"highlights":7,"shadows":-9,"whites":14,"blacks":-4,"temp":12,"tint":-4,"vibrance":-28,"saturation":-8,"hsl":[[35,38,0],[1,27,0],[26,-6,0],[60,-34,0],[11,0,0],[-10,-12,0],[0,0,0],[0,0,0]],"gs":[198,9],"gm":[207,9],"gh":[347,31]},"Eterna":{"contrast":-30,"highlights":-11,"shadows":34,"whites":23,"blacks":-3,"temp":4,"tint":2,"vibrance":17,"saturation":-42,"hsl":[[3,0,0],[-1,3,0],[14,0,0],[11,0,0],[0,0,0],[-7,9,0],[0,0,0],[0,0,0]],"gs":[270,1],"gm":[27,7],"gh":[172,7]},"Bleach":{"highlights":2,"shadows":-28,"whites":35,"blacks":-6,"tint":2,"vibrance":2,"saturation":-58,"clarity":8,"hsl":[[3,-7,0],[3,3,0],[-1,0,0],[0,-16,0],[0,0,0],[7,24,0],[0,0,0],[0,0,0]],"gs":[336,10],"gm":[43,18],"gh":[104,8]}};
const FILMCODE = { 0x120: "Astia", 0x200: "Velvia", 0x400: "Velvia", 0x500: "ProNegStd", 0x501: "ProNegHi", 0x600: "CChrome", 0x700: "Eterna", 0x800: "CNeg", 0x900: "Bleach", 0xa00: "Nostalgic", 0xb00: "Reala" };
async function rafShot(b) {              // phim và thông số ghi trong phần MakerNote của Fuji
  const o = { film: "", hl: 0, sh: 0, col: 0, r: 0, b: 0 };
  try {
    const u = new Uint8Array(await b.slice(0, 131072).arrayBuffer()), v = new DataView(u.buffer), K = [70, 85, 74, 73, 70, 73, 76, 77, 12, 0, 0, 0], C = { 0x80: 1, 0x100: 2, 0xc0: 3, 0xe0: 4, 0x180: -1, 0x400: -2, 0x4c0: -3, 0x4e0: -4 };
    for (let i = 0; i < u.length - 20; i++) if (u[i] === 70 && K.every((k, j) => u[i + j] === k)) {
      for (let n = v.getUint16(i + 12, true), j = 0; j < n; j++) {
        const e = i + 14 + j * 12; if (e + 12 > u.length) break; const t = v.getUint16(e, true);
        if (t === 0x1401) o.film = FILMCODE[v.getUint16(e + 8, true)] || ""; else if (t === 0x1041) o.hl = -v.getInt32(e + 8, true) / 16; else if (t === 0x1040) o.sh = -v.getInt32(e + 8, true) / 16;
        else if (t === 0x1003) o.col = C[v.getUint16(e + 8, true)] || 0; else if (t === 0x100a) { const p = i + v.getUint32(e + 8, true); if (p + 8 <= u.length) { o.r = v.getInt32(p, true) / 20; o.b = v.getInt32(p + 4, true) / 20; } }
      }
      break;
    }
  } catch { } return o;
}
/// Phần công thức trùng với thông số lúc chụp: ảnh đã mang sẵn, không cộng hai lần.
function less(a, l, s) {
  const t = l.l || "", g = n => +(t.match(new RegExp(n + " ([+-]?[\\d.]+)")) || [0, 0])[1], both = (x, y) => x * y > 0 ? (x > 0 ? Math.min(x, y) : Math.max(x, y)) : 0, m = t.match(/ R([+-]?\d+) B([+-]?\d+)/);
  const h = both(g("Highlight"), s.hl), q = both(g("Shadow"), s.sh); if (h < 0) a.highlights -= h * 14; else { a.highlights -= h * 9; a.whites -= h * 2; a.contrast -= h * 3; }
  if (q < 0) a.shadows += q * 8; else { a.shadows += q * 9; a.blacks += q * 4; a.contrast -= q * 3; } a.saturation -= both(g("Color"), s.col) * 6;
  if (/DR400/.test(t)) { a.highlights += 20; a.shadows -= 3; } else if (/DR200|DRAuto|DR Auto/i.test(t)) { a.highlights += 10; a.shadows -= 3; }
  if (m && /WB Auto/.test(t)) { const r = both(+m[1], s.r), b = both(+m[2], s.b); a.temp -= r * 1.6 - b * 1.7; a.tint -= r * 2.7 + b * 2.3; }
}
function lookA(l) {
  const a = full(l.a); if (P && P.shot && l.k === "fuji") less(a, l, P.shot);
  const f = P && P.shot && FILMBASE[P.shot.film]; if (!f) return a; const b = full(f);
  for (const k of SCALARS) if (k !== "mono") a[k] -= b[k];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) a.hsl[i][j] -= b.hsl[i][j];
  for (const k of ["gs", "gm", "gh"]) { const r = Math.PI / 180, x = a[k][1] * Math.cos(a[k][0] * r) - b[k][1] * Math.cos(b[k][0] * r), y = a[k][1] * Math.sin(a[k][0] * r) - b[k][1] * Math.sin(b[k][0] * r); a[k] = [(Math.atan2(y, x) / r + 360) % 360, Math.hypot(x, y)]; }
  return a;
}
/// Giữ chi tiết vùng tối: màu phim đen sâu không được làm ảnh bết đen thêm quá 2% diện tích.
function keepBlack(P, look, f, room) {
  const den = q => { let k = 0; for (let i = 0; i < P.n; i++) if (Math.max(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]) <= .0177) k++; return k / P.n * 100; }, d0 = P.den ??= den(P.src);
  let q = smartRender(P, add(look, f)); if (den(q) <= d0 + 2) return f;
  const m = measure(q), g0 = Math.max(P.base.q[5], m.q[5]) * 1.15 + .02; room = Math.max(room, m.clip + .1);
  for (let k = 0; k < 7 && den(q) > d0 + 2; k++) { const c = full(f); c.blacks += 8; c.shadows += 5; const y = smartRender(P, add(look, c)), x = measure(y); if (x.clip > room || x.q[5] > g0) break; f = c; q = y; }
  return f;
}
/// RAW Fuji: máy đã đo sáng và cân trắng đúng, chỉ chặn cháy thêm và bết đen thêm.
function keepCamera(P, look) {
  const f = neutral(), M = x => measure(smartRender(P, add(look, x))); P.base ??= measure(P.src); const room = Math.max(P.base.clip, .3) + .8;
  for (let k = 0; k < 8 && M(f).clip > room; k++) if (f.whites > -30) f.whites -= 8; else f.highlights -= 8;
  return keepBlack(P, look, f, room);
}
/// Phần bù cộng thêm khi áp màu `look` lên ảnh P.
function smartFix(P, look) {
  if (P.cam) return keepCamera(P, look);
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
  return keepBlack(P, look, f, mc);
}
if (typeof module !== "undefined") module.exports = { smartPrep, smartRender, measure, smartFix };
