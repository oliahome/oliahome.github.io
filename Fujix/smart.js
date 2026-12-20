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
const FILMBASE={"Velvia":{"contrast":14,"saturation":18,"vibrance":10,"blacks":-6,"hsl":[[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0],[0,6,0],[0,0,0],[0,0,0]]},"ProNegHi":{"contrast":4,"saturation":-8,"highlights":-6,"hsl":[[0,-4,0],[0,-6,8],[0,0,0],[0,-10,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]]},"ProNegStd":{"contrast":-6,"saturation":-8,"highlights":-6,"hsl":[[0,-4,0],[0,-6,8],[0,0,0],[0,-10,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]]},"Astia":{"contrast":-4,"highlights":-8,"saturation":6,"hsl":[[0,0,0],[0,-4,6],[0,6,0],[0,0,0],[0,0,0],[0,8,0],[0,0,0],[0,0,0]]},"CChrome":{"contrast":10,"shadows":-4,"saturation":-22,"gs":[210,8],"hsl":[[0,-8,0],[0,0,0],[-6,-22,0],[-5,-24,0],[0,0,0],[-5,-14,-8],[0,0,0],[0,0,0]]},"CNeg":{"contrast":16,"highlights":-8,"saturation":-8,"gs":[190,14],"gh":[50,10],"hsl":[[8,0,0],[0,0,0],[-10,0,0],[12,-14,0],[10,0,0],[-10,-6,0],[0,0,0],[0,0,0]]},"Reala":{"contrast":6,"saturation":2,"hsl":[[0,0,0],[0,0,3],[0,0,0],[4,0,0],[0,0,0],[0,0,0],[0,0,0],[0,0,0]]},"Nostalgic":{"contrast":4,"shadows":4,"saturation":-8,"gh":[42,22],"gs":[30,6],"hsl":[[0,0,0],[0,0,0],[0,0,0],[-10,-14,0],[0,0,0],[0,-10,0],[0,0,0],[0,0,0]]},"Bleach":{"contrast":24,"saturation":-52,"clarity":8},"Eterna":{"contrast":-18,"highlights":-12,"shadows":12,"saturation":-30,"gs":[190,12]}};
const FILMCODE = { 0x120: "Astia", 0x200: "Velvia", 0x400: "Velvia", 0x500: "ProNegStd", 0x501: "ProNegHi", 0x600: "CChrome", 0x700: "Eterna", 0x800: "CNeg", 0x900: "Bleach", 0xa00: "Nostalgic", 0xb00: "Reala" };
async function rafShot(b) {              // phim và thông số ghi trong phần MakerNote của Fuji
  const o = { film: "", hl: 0, sh: 0, col: 0, r: 0, b: 0 }, all = {};
  try {
    const u = new Uint8Array(await b.slice(0, 131072).arrayBuffer()), v = new DataView(u.buffer), K = [70, 85, 74, 73, 70, 73, 76, 77, 12, 0, 0, 0], C = { 0x80: 1, 0x100: 2, 0xc0: 3, 0xe0: 4, 0x180: -1, 0x400: -2, 0x4c0: -3, 0x4e0: -4 };
    for (let i = 0; i < u.length - 20; i++) if (u[i] === 70 && K.every((k, j) => u[i + j] === k)) {
      for (let n = v.getUint16(i + 12, true), j = 0; j < n; j++) {
        const e = i + 14 + j * 12; if (e + 12 > u.length) break; const t = v.getUint16(e, true);
        all[t] = v.getUint16(e + 2, true) === 3 ? v.getUint16(e + 8, true) : v.getInt32(e + 8, true);
        if (t === 0x1401) o.film = FILMCODE[v.getUint16(e + 8, true)] || ""; else if (t === 0x1041) o.hl = -v.getInt32(e + 8, true) / 16; else if (t === 0x1040) o.sh = -v.getInt32(e + 8, true) / 16;
        else if (t === 0x1003) o.col = C[v.getUint16(e + 8, true)] || 0; else if (t === 0x100a) { const p = i + v.getUint32(e + 8, true); if (p + 8 <= u.length) { o.r = v.getInt32(p, true) / 20; o.b = v.getInt32(p + 4, true) / 20; } }
      }
      o.set = rxShot(all, o); o.dr = Math.max(100, all[0x1403] || 400); break;
    }
  } catch { } return o;
}
/// Phần công thức trùng với thông số lúc chụp: ảnh đã mang sẵn, không cộng hai lần.
function less(a, t, s) {
  const g = n => +(t.match(new RegExp(n + " ([+-]?[\\d.]+)")) || [0, 0])[1], both = (x, y) => x * y > 0 ? (x > 0 ? Math.min(x, y) : Math.max(x, y)) : 0, m = t.match(/ R([+-]?\d+) B([+-]?\d+)/);
  const h = both(g("Highlight"), s.hl), q = both(g("Shadow"), s.sh); if (h < 0) a.highlights -= h * 14; else { a.highlights -= h * 9; a.whites -= h * 2; a.contrast -= h * 3; }
  if (q < 0) a.shadows += q * 8; else { a.shadows += q * 9; a.blacks += q * 4; a.contrast -= q * 3; } a.saturation -= both(g("Color"), s.col) * 6;
  if (/DR400/.test(t)) { a.highlights += 20; a.shadows -= 3; } else if (/DR200|DR ?Auto| · Auto · /i.test(t)) { a.highlights += 10; a.shadows -= 3; }
  if (s.wb && s.set) {                   // RAW Fuji: bỏ phần Nhiệt độ/Sắc thái ước lượng, dùng đúng cân trắng + Shift của máy
    const x = rxParse(t), q = s.set, lo = (u, v) => Math.min(rxAmt(u), rxAmt(v)), w = rxWb(x); a.temp -= w[0]; a.tint -= w[1]; a.gain = rxGain(x, s.wb, s);
    a.clarity -= both(x.cl, q.cl) * 7; rxChrome(a, -lo(x.cce, q.cce), -lo(x.fx, q.fx)); if (q.grain === x.grain) a.grain = 0; return;
  }
  if (m && /WB Auto/.test(t) && !wbOf(P).some(Boolean)) {   // đã bù ám màu thì Shift lúc chụp cũng về trung tính
    const r = both(+m[1], s.r), b = both(+m[2], s.b); a.temp -= r * 2.4 - b * 2.2; a.tint -= r * 2.5 + b * 1.4; }
}
function lookA(l, x) {
  const a = full(l.a); if (x) { const n = rxAdjust(x), o = rxAdjust(rxParse(l.l)); for (const k of SCALARS) a[k] += n[k] - o[k]; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) a.hsl[i][j] += n.hsl[i][j] - o.hsl[i][j]; a.mono = clamp(a.mono); if (x.sim !== rxParse(l.l).sim) for (const k of ["gs", "gm", "gh"]) a[k] = n[k]; } if (P && P.shot && l.k === "fuji") less(a, x ? rxLine(x) : l.l || "", P.shot); if (x) a.exposure += x.ev || 0;
  const f = P && P.shot && FILMBASE[P.shot.film]; if (!f) return a; const b = full(f);
  for (const k of SCALARS) if (k !== "mono") a[k] -= b[k];
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) a.hsl[i][j] -= b.hsl[i][j];
  for (const k of ["gs", "gm", "gh"]) { const r = Math.PI / 180, x = a[k][1] * Math.cos(a[k][0] * r) - b[k][1] * Math.cos(b[k][0] * r), y = a[k][1] * Math.sin(a[k][0] * r) - b[k][1] * Math.sin(b[k][0] * r); a[k] = [(Math.atan2(y, x) / r + 360) % 360, Math.hypot(x, y)]; }
  return a;
}
/// Cân trắng phải bù. RAW Fuji giữ cân trắng của máy, chỉ phần ám nặng vượt ngưỡng mới bù.
function wbOf(P) { if (P.shot && P.shot.wb) return [0, 0]; const w = P.wb ??= wbComp(P), cut = (v, d) => Math.abs(v) <= d ? 0 : (Math.abs(v) - d) * .7 * Math.sign(v); return P.cam ? [cut(w[0], 11), cut(w[1], 8)] : w; }
/// Shift tuỳ ảnh: lấy chỗ vốn trung tính lúc chụp (mây, áo trắng, tường xám), áp công thức xong mà chỗ đó ngả xanh lá hoặc vàng/lam quá mức
/// thì nới kênh đỏ/lam lại cho vừa, vẫn còn sắc của công thức. Ảnh ít chỗ trung tính (hoàng hôn, đèn vàng) giữ đúng như máy.
const CASTMAX = { am: -.006, ap: .020, bm: -.032, bp: .034 };
/// Cân cả hai: chỗ trung tính trước, rồi màu da. Da chỉ được ấm thêm một chút so với lúc chụp, quá thì lùi cân trắng về phía lúc chụp.
function castFix(P, look, f) {
  const g0 = look.gain; if (!g0 || Math.abs(g0[0]) + Math.abs(g0[1]) < .03 || look.mono > .5 || look.saturation <= -90) return null;
  const d = castGray(P, look, f) || [0, 0], S = skinRef(P), out = v => Math.abs(v[0]) + Math.abs(v[1]) < .01 ? null : v; if (!S) return out(d);
  const g = [g0[0] + d[0], g0[1] + d[1]], at = k => S.hue(smartRender(S, add(look, { ...f, gain: [g[0] * k - g0[0], g[1] * k - g0[1]] })));
  const keep = clamp((Math.hypot(...g0) - .6) / .5) * .5, h1 = at(1), top = Math.max(47, S.h0 + 7); if (h1 <= top + 1) return out(d);
  const goal = top + (h1 - top) * keep; let a = 0, b = 1; if (at(0) >= goal) b = 0; else for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (at(m) > goal) b = m; else a = m; }
  const k = b === 0 ? 0 : a; return out([g[0] * k - g0[0], g[1] * k - g0[1]]);
}
/// Tối đa 300 điểm có sắc da, thuộc nửa sáng hơn, và sắc da lúc chụp.
function skinRef(P) {
  if (P.skin !== undefined) return P.skin; const q = [], hue = o => { let a = 0, b = 0; for (let i = 0; i < o.length / 3; i++) { const c = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); a += c[1]; b += c[2]; } return Math.atan2(b, a) * 180 / Math.PI; };
  for (let i = 0; i < P.n; i++) { const [l, a, b] = oklab(P.src[i * 3], P.src[i * 3 + 1], P.src[i * 3 + 2]), c = Math.hypot(a, b) / l, h = Math.atan2(b, a) * 180 / Math.PI; if (l > .45 && l < .93 && h > 15 && h < 62 && c > .05 && c < .18) q.push([l, i]); }
  if (q.length < P.n * .04) return P.skin = null; q.sort((x, y) => y[0] - x[0]); const m = q.length >> 1, n = Math.min(300, m), src = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const j = q[i * m / n | 0][1] * 3; src.set([P.src[j], P.src[j + 1], P.src[j + 2]], i * 3); } return P.skin = { n, w: n, h: 1, src, shot: P.shot, cam: P.cam, hue, h0: hue(src) };
}
function castGray(P, look, f) {
  const g0 = look.gain; if (!g0 || Math.abs(g0[0]) + Math.abs(g0[1]) < .03 || look.mono > .5 || look.saturation <= -90) return null;
  if (P.gray === undefined) {              // tối đa 400 điểm trung tính là đủ, nên ảnh nhỏ từng màu cũng tính kịp
    const q = []; for (let i = 0; i < P.n; i++) { const [l, a, b] = oklab(P.src[i * 3], P.src[i * 3 + 1], P.src[i * 3 + 2]); if (l > .4 && l < .97 && Math.hypot(a, b) < .035) q.push(i); }
    if (q.length < P.n * .06) P.gray = null; else { const n = Math.min(400, q.length), src = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = q[i * q.length / n | 0] * 3; src.set([P.src[j], P.src[j + 1], P.src[j + 2]], i * 3); } P.gray = { n, w: n, h: 1, src, shot: P.shot, cam: P.cam }; }
  }
  const G = P.gray; if (!G) return null;
  const at = d => { const o = smartRender(G, add(look, { ...f, gain: d })); let a = 0, b = 0; for (let i = 0; i < G.n; i++) { const q = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); a += q[1]; b += q[2]; } return [a / G.n, b / G.n]; };
  let d = [0, 0], c = at(d); const soft = (v, lo, hi) => { const m = clamp(v, lo, hi); return m + (v - m) * (.2 + clamp((Math.hypot(...g0) - .6) / .5) * .5); }, t = [soft(c[0], CASTMAX.am, CASTMAX.ap), soft(c[1], CASTMAX.bm, CASTMAX.bp)];      // màu cố tình lệch (RedScale…) vẫn còn chất
  if (Math.hypot(c[0] - t[0], c[1] - t[1]) < .003) return null;
  for (let k = 0; k < 4; k++) {            // Newton 2 chiều trên kênh đỏ, lam
    const e = [t[0] - c[0], t[1] - c[1]]; if (Math.hypot(...e) < .0015) break;
    const x = at([d[0] + .06, d[1]]), y = at([d[0], d[1] + .06]), A = (x[0] - c[0]) / .06, B = (y[0] - c[0]) / .06, C = (x[1] - c[1]) / .06, D = (y[1] - c[1]) / .06, q = A * D - B * C; if (Math.abs(q) < 1e-5) break;
    const n = [(D * e[0] - B * e[1]) / q, (A * e[1] - C * e[0]) / q].map((v, i) => clamp(d[i] + clamp(v, -.3, .3), -.9, .9)), z = at(n);
    if (Math.hypot(t[0] - z[0], t[1] - z[1]) >= Math.hypot(...e)) break; d = n; c = z;
  }
  return Math.abs(d[0]) + Math.abs(d[1]) < .01 ? null : d;
}
/// Giữ chi tiết vùng tối: màu phim đen sâu không được làm ảnh bết đen thêm quá 2% diện tích.
function keepBlack(P, look, f, room) {
  const den = q => { let k = 0; for (let i = 0; i < P.n; i++) if (Math.max(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]) <= .0177) k++; return k / P.n * 100; }, d0 = P.den ??= den(P.src);
  let q = smartRender(P, add(look, f)); if (den(q) <= d0 + 2) return f;
  const m = measure(q), g0 = Math.max(P.base.q[5], m.q[5]) * 1.15 + .02; room = Math.max(room, m.clip + .1);
  for (let k = 0; k < 7 && den(q) > d0 + 2; k++) { const c = full(f); c.blacks += 8; c.shadows += 5; const y = smartRender(P, add(look, c)), x = measure(y); if (x.clip > room || x.q[5] > g0) break; f = c; q = y; }
  return f;
}
/// Phần bù cộng thêm khi áp màu `look` lên ảnh P.
/// Màu của ảnh nhỏ: có cùng phần cân theo ảnh với ảnh lớn, để chọn rồi không ra màu khác.
function lookT(l) { const a = lookA(l), g = P && castFix(P, a, neutral()); return g ? add(a, { ...neutral(), gain: g }) : a; }
/// `org`: màu gốc của công thức. Phần cân theo ảnh luôn tính từ công thức gốc, nên chỉnh tay trong bảng thì mỗi nấc Shift đổi đúng một nấc như máy.
function smartFix(P, look, rx, org) {
  const same = look.gain && Math.abs(look.gain[0]) + Math.abs(look.gain[1]) < .004, g = org && !same && castFix(P, org, neutral()), f = smartFix0(P, g ? add(look, { ...neutral(), gain: g }) : look, rx); if (g) f.gain = g; return f;
}
function smartFix0(P, look, rx) {
  if (rx && rx.ev) return neutral();          // người dùng tự chọn Push/Pull: để y như đã chọn
  const f = neutral(), M = x => measure(smartRender(P, add(look, x))); P.base ??= measure(P.src);
  const src = P.base; [f.temp, f.tint] = wbOf(P);
  let o = M(f); const mid = o.q[5];
  if (P.cam && (rx || P.shot && P.shot.wb || mid >= .13 && mid <= .80)) {      // RAW Fuji chụp đúng sáng: chỉ áp giả lập như trong máy, không thêm bước nào
    const room = Math.max(src.clip, .3) + .8; for (let k = 0; k < 8 && M(f).clip > room; k++) { if (f.whites > -30) f.whites -= 8; else f.highlights -= 8; } return keepBlack(P, look, f, room);
  }
  if (mid < .30) f.exposure = clamp(Math.min(Math.log2(.36 / Math.max(.03, mid)) * .75, Math.max(.1, Math.log2(.95 / Math.max(.05, o.q[9])) * 2.2 + .15)), 0, 1.2);
  if (P.cam && f.exposure > 0) { const w = f.exposure * Math.min(1, (.13 - mid) / .06); f.exposure = Math.min(w * .5, .5, Math.max(0, Math.log2(.86 / Math.max(.05, o.q[9])) * 2.2)); f.shadows += Math.min(24, (w - f.exposure) * 30); }   // chụp thiếu sáng nhiều: cứu vừa phải
  if (mid > .68) f.exposure = Math.max(-.6, Math.log2(.6 / mid) * .75);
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
