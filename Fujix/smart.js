// Áp màu thông minh: bù nhiệt độ màu, đo sáng lại, chống cháy và chống bệt (theo Analysis.swift của app).
const QS = [.005, .03, .1, .2, .35, .5, .65, .8, .9, .97, .995];
function smartPrep(px, w, h) {           // px: RGBA 8-bit, cạnh dài ~130
  const n = w * h, src = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) src[i * 3 + c] = px[i * 4 + c] / 255;
  const tr = []; for (let i = 0; i < n; i++) if (px[i * 4 + 3] < 128) tr.push(i);      // PNG có chỗ trong suốt: coi như màu trung bình của phần có hình, không tính là đen
  if (tr.length && tr.length < n) { const m = [0, 0, 0]; for (let i = 0; i < n; i++) if (px[i * 4 + 3] >= 128) for (let c = 0; c < 3; c++) m[c] += src[i * 3 + c] / (n - tr.length); for (const i of tr) src.set(m, i * 3); }
  return { n, src, src0: src, w, h };
}
function smartRender(P, adj) {
  const N = 17, A = partA(adj), B = partB(adj), F = (r, g, b) => { const o = A(r, g, b); return B ? B(o[0], o[1], o[2]) : o; }, out = new Float32Array(P.n * 3), s = P.src;
  if (P.n < 1200) { for (let i = 0; i < P.n; i++) { const o = F(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]); for (let q = 0; q < 3; q++) out[i * 3 + q] = clamp(o[q]); } return out; }      // ít điểm: tính thẳng, khỏi dựng bảng 4913 ô
  const T = bake(F, N);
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
        else if (t === 0x1003) o.col = C[v.getUint16(e + 8, true)] || 0; else if (t === 0x100a) { const p = i + v.getUint32(e + 8, true); if (p + 8 <= u.length) { o.r = clamp(v.getInt32(p, true) / 20, -9, 9); o.b = clamp(v.getInt32(p + 4, true) / 20, -9, 9); } }
      }
      o.set = rxShot(all, o); o.dr = Math.max(100, all[0x1403] || 400); if (all[0x144a] > 0 && all[0x144b] > 0 && all[0x144c] > 0) o.k = [all[0x144a], all[0x144b], all[0x144c]]; break;
    }
  } catch { } return o;
}
/// Ảnh JPG chép thẳng từ máy Fuji chính là ảnh JPEG nằm trong RAF: đi cùng một đường thì màu ra như nhau, không cộng phim hai lần, không bị rực.
/// Phần mềm khác lưu lại thì mất dòng "Digital Camera X…" trong tệp, ảnh đó coi như JPG thường.
const jpgShot = () => { const q = { film: "", hl: 0, sh: 0, col: 0, r: 0, b: 0, dr: 100, set: rxParse("Provia · DR100 · WB Auto R0 B0") }; q.wb = jpgGains(q); return q; };
async function jpgPrep(P, b) {
  P.shot = jpgShot();                    // ảnh máy khác: coi như chụp Provia, cân trắng Auto, để cân trắng của công thức chạy đúng trục đỏ, lam như trên máy
  try {
    const u = new Uint8Array(await b.slice(0, 131072).arrayBuffer()); if (u[0] !== 255 || u[1] !== 216 || !/Digital Camera (X|GFX)/.test(new TextDecoder("latin1").decode(u))) return false;
    const q = await rafShot(b); if (!q.set || /acros|monochrome/i.test(q.set.sim)) return false; q.wb = jpgGains(q); P.cam = true; P.jpg = 1; P.shot = q; return true;
  } catch { return false; }
}
/// JPG không có bảng cân trắng như RAF. Máy đời mới ghi hệ số đã dùng; máy cũ thì suy từ cân trắng chọn trên máy, Auto coi như 5200K.
function jpgGains(q) {
  const G = { auto: [0, 0], used: [0, 0], a: [.32, 1.52], d: [1.08, .73] }, at = w => rxGain({ wb: w, r: 0, b: 0 }, G, { r: 0, b: 0 }), s = [q.r * RX.step, q.b * RX.step], tu = /auto|custom|underwater/i.test(q.set.wb), k = q.k && q.k.every(v => v > q.k[1] / 8 && v < q.k[1] * 8) ? q.k : null;      // số hỏng thì coi như không có
  const t = k ? [Math.log2(k[0] / k[1]) - s[0], Math.log2(k[2] / k[1]) - s[1]] : at(tu || !at(q.set.wb).some(Boolean) ? "5200K" : q.set.wb), a = k || tu ? t : at("5200K"); return { ...G, auto: a, used: [t[0] + s[0], t[1] + s[1]] };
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
function wbOf(P) { if (P.cam && P.shot && P.shot.wb) return [0, 0]; const w = P.wb ??= wbComp(P), cut = (v, d) => Math.abs(v) <= d ? 0 : (Math.abs(v) - d) * .7 * Math.sign(v); return [cut(w[0], 11), cut(w[1], 8)]; }
/// Shift tuỳ ảnh: lấy chỗ vốn trung tính lúc chụp (mây, áo trắng, tường xám), áp công thức xong mà chỗ đó ngả xanh lá hoặc vàng/lam quá mức
/// thì nới kênh đỏ/lam lại cho vừa, vẫn còn sắc của công thức. Ảnh ít chỗ trung tính (hoàng hôn, đèn vàng) giữ đúng như máy.
const CASTMAX = { am: -.006, ap: .020, bm: -.032, bp: .034 };
/// Cân cả hai: chỗ trung tính trước, rồi màu da. Da chỉ được ấm thêm một chút so với lúc chụp, quá thì lùi cân trắng về phía lúc chụp.
function castFix(P, look, f) {
  const g0 = look.gain; if (!g0 || Math.abs(g0[0]) + Math.abs(g0[1]) < .03 || look.mono > .5 || look.saturation <= -90) return null;
  const d = castGray(P, look, f) || [0, 0], S = skinRef(P), out = v => Math.abs(v[0]) + Math.abs(v[1]) < .01 ? null : v; if (!S) return out(d);
  const g = [g0[0] + d[0], g0[1] + d[1]], at = k => S.hue(smartRender(S, add(look, { ...f, gain: [g[0] * k - g0[0], g[1] * k - g0[1]] })));
  const keep = clamp((Math.hypot(...g0) - .6) / .5) * .5, h1 = at(1), top = Math.max(47, S.h0 + 7); if (h1 <= top + 1 || at(0) >= h1) return out(d);      // cân trắng của công thức đang kéo mát lại thì giữ nguyên
  const goal = top + (h1 - top) * keep; let a = 0, b = 1; if (at(0) >= goal) b = 0; else for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (at(m) > goal) b = m; else a = m; }
  const k = b === 0 ? 0 : a; return out([g[0] * k - g0[0], g[1] * k - g0[1]]);
}
// ——— Nhận da ngay trong trình duyệt ———
/// Mạng nhỏ 1689 số, học từ ảnh chân dung (đổi nền trời, biển, lá; đổi màu da từ rất sẫm tới rất trắng) và ảnh phong cảnh; ảnh của người dùng không gửi đi đâu.
const DANET = (() => { const s = [0.000114481, 0.000100983, 1.70336e-05, 1.58361e-05, 5.56475e-05, 7.02292e-06], k = [1044, 36, 576, 16, 16, 1], b = Uint8Array.from(atob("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"), c => c.charCodeAt(0)), v = new DataView(b.buffer); let at = 0; return k.map((m, i) => { const o = new Float32Array(m); for (let j = 0; j < m; j++, at += 2) o[j] = v.getInt16(at, true) * s[i]; return o; }); })();
/// Trọng số để chọn mảng nào là mặt người giữa các mảng giống da (gỗ, cát, tường).
const DASEL = [0.298, 13.69, 2.005, -2.327, -0.383, 0.802, -5.321, -0.995, -10.258, 1.926, 0.206, -1.551, -2.384, -3.353, -2.935, -0.541, -0.176, -0.834, -5.162];
/// Trung bình trong ô vuông bán kính r, mép ảnh chia đúng số điểm có thật.
function daBox(a, w, h, r) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) { const q = y * w; let s = 0, c = 0; for (let x = 0; x < Math.min(w, r); x++) { s += a[q + x]; c++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += a[q + x + r]; c++; } if (x - r - 1 >= 0) { s -= a[q + x - r - 1]; c--; } t[q + x] = s / c; } }
  for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let y = 0; y < Math.min(h, r); y++) { s += t[y * w + x]; c++; } for (let y = 0; y < h; y++) { if (y + r < h) { s += t[(y + r) * w + x]; c++; } if (y - r - 1 >= 0) { s -= t[(y - r - 1) * w + x]; c--; } o[y * w + x] = s / c; } }
  return o;
}
/// 29 số đo quanh mỗi điểm: màu ở bốn cỡ vùng, độ gợn, màu chung cả ảnh, chỗ tối (tóc) gần đó.
function daFeat(o, w, h) {
  const n = w * h, L = new Float32Array(n), A = new Float32Array(n), B = new Float32Array(n), S0 = new Float32Array(n), S1 = new Float32Array(n), D = new Float32Array(n), ok = new Uint8Array(n), sq = v => { const q = new Float32Array(n); for (let i = 0; i < n; i++) q[i] = v[i] * v[i]; return q; }; let gl = 0, ga = 0, gb = 0, gs = 0;
  for (let i = 0; i < n; i++) {
    const [l, a, b] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]), c = Math.hypot(a, b), t = Math.atan2(b, a) * 180 / Math.PI; L[i] = l; A[i] = a * 8; B[i] = b * 8; gl += l; ga += a * 8; gb += b * 8;
    ok[i] = l > .12 && l < .985 && (c < .02 || t > -28 && t < 104) ? 1 : 0; D[i] = l < .26 ? 1 : 0; const e = (t - 46) / 24, k = c / Math.max(.05, l); gs += S0[i] = Math.exp(-e * e) * smooth(.012, .036, k) * smooth(.34, .24, k) * smooth(.1, .28, l); S1[i] = Math.exp(-e * e) * smooth(.02, .05, k) * smooth(.34, .24, k) * smooth(.2, .4, l);
  }
  const f = []; for (const r of [1, 3, 8, 20]) f.push(daBox(L, w, h, r), daBox(A, w, h, r), daBox(B, w, h, r));
  const sd = (v, r) => { const m = daBox(v, w, h, r), q = daBox(sq(v), w, h, r); for (let i = 0; i < n; i++) q[i] = Math.sqrt(Math.max(0, q[i] - m[i] * m[i])) * 6; return q; };
  f.push(sd(L, 2), sd(L, 6), sd(A, 3), sd(B, 3), gl / n, ga / n, gb / n, S0, daBox(S0, w, h, 3), daBox(S0, w, h, 8), daBox(S0, w, h, 20), daBox(D, w, h, 5), daBox(D, w, h, 12), gs / n * 2, S1, daBox(S1, w, h, 3), daBox(S1, w, h, 12)); return { f, ok };
}
/// Chạy mạng nhỏ: hai lớp ẩn, trả về 0…1 cho từng điểm.
function daNet(f, ok, n, net) {
  const [W1, b1, W2, b2, W3, b3] = net, K = f.length, H = b1.length, G = b2.length, x = new Float32Array(K), u = new Float32Array(H), v = new Float32Array(G), out = new Float32Array(n), num = f.map(q => typeof q === "number");
  for (let i = 0; i < n; i++) {
    if (!ok[i]) continue; for (let k = 0; k < K; k++) x[k] = num[k] ? f[k] : f[k][i];
    for (let j = 0; j < H; j++) { let s = b1[j]; for (let k = 0, q = j * K; k < K; k++) s += W1[q + k] * x[k]; u[j] = s > 0 ? s : s * .1; }
    for (let j = 0; j < G; j++) { let s = b2[j]; for (let k = 0, q = j * H; k < H; k++) s += W2[q + k] * u[k]; v[j] = s > 0 ? s : s * .1; }
    let s = b3[0]; for (let k = 0; k < G; k++) s += W3[k] * v[k]; out[i] = 1 / (1 + Math.exp(-s));
  } return out;
}
/// Vùng da của ảnh: `at` là các điểm trong mảng da rõ nhất (thường là mặt), `on` là mọi chỗ có da. Không thấy người thì null: gỗ, cát, lá thu không bị tính là da.
function daMap(P) {
  if (P.da !== undefined) return P.da; const { w, h, n, src } = P; if (!(w > 15 && h > 15)) return P.da = null;
  const { f, ok } = daFeat(src, w, h), p = daNet(f, ok, n, DANET), q = daBox(p, w, h, 1), q4 = daBox(p, w, h, 4), seen = new Uint8Array(n), u = i => f[1][i] / 8 / Math.max(.05, f[0][i]), v = i => f[2][i] / 8 / Math.max(.05, f[0][i]); let all = 0, top = -.3, main = null; for (let i = 0; i < n; i++) all += p[i];
  for (let s = 0; s < n; s++) {
    if (seen[s] || !(q[s] >= .5)) continue; const st = [s]; seen[s] = 1; let a = 0, pk = 0, hi = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, dk = 0, L = 0, L2 = 0, sx = 0, U = 0, V = 0, W2 = 0;
    for (let z = 0; z < st.length; z++) {
      const i = st[z], x = i % w, y = i / w | 0, l = f[0][i], c = u(i), d = v(i); a += q[i]; pk = Math.max(pk, q4[i]); if (q[i] > .8) hi++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); dk += f[23][i]; L += l; L2 += l * l; sx += f[13][i]; U += c; V += d; W2 += c * c + d * d;
      for (const [m, t] of [[i - 1, x > 0], [i + 1, x < w - 1], [i - w, y > 0], [i + w, y < h - 1]]) if (t && !seen[m] && q[m] >= .5) { seen[m] = 1; st.push(m); }
    }
    const m = st.length; if (a < n * .004) continue; const bw = x1 - x0 + 1, bh = y1 - y0 + 1, k = Math.hypot(U / m, V / m), t = Math.atan2(V, U) * 180 / Math.PI, sd = x => Math.sqrt(Math.max(0, x));
    const o = [Math.log(a / n), a / m, pk, hi / m, m / (bw * bh), Math.log(bh / bw), dk / m, L / m, sd(L2 / m - (L / m) ** 2), sx / m, Math.log(Math.max(.01, k)), t / 40, Math.abs(t - 48) / 40, sd(W2 / m - k * k) * 5, Math.abs((x0 + x1) / 2 / w - .5), (y0 + y1) / 2 / h, Math.log(Math.max(0, all - a) / n + .005), (x0 === 0) + (x1 === w - 1) + (y0 === 0) + (y1 === h - 1)].reduce((r, x, i) => r + x * DASEL[i], DASEL[18]); if (o > top) { top = o; main = st; }
  }
  if (!main) return P.da = null;
  // học màu da của chính người này rồi soát lại: cùng màu mà mạng còn ngờ thì nhận, khác hẳn màu thì bỏ
  const mid = a => a.sort((x, y) => x - y)[a.length >> 1], sure = main.filter(i => p[i] > .6), at0 = sure.length > 11 ? sure : main, u0 = mid(at0.map(u)), v0 = mid(at0.map(v)), r0 = Math.max(.03, Math.hypot(u0, v0)), far = i => Math.hypot(u(i) - u0, v(i) - v0) / r0;
  const on = new Uint8Array(n); for (let i = 0; i < n; i++) on[i] = ok[i] && (q[i] >= .5 && far(i) < 1.1 || q[i] > .22 && far(i) < .4) ? 1 : 0; const at = at0.filter(i => ok[i] && far(i) < .8); return P.da = at.length > 11 ? { at, on } : null;
}
/// Tối đa 300 điểm da ở nửa sáng hơn của mảng da lớn nhất, và sắc da lúc chụp.
function skinRef(P) {
  if (P.skin !== undefined) return P.skin; const d = daMap(P), hue = o => { let a = 0, b = 0; for (let i = 0; i < o.length / 3; i++) { const c = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); a += c[1]; b += c[2]; } return Math.atan2(b, a) * 180 / Math.PI; };
  if (!d) return P.skin = null; const q = d.at.map(i => [oklab(P.src[i * 3], P.src[i * 3 + 1], P.src[i * 3 + 2])[0], i]).filter(x => x[0] < .95).sort((x, y) => y[0] - x[0]), m = Math.max(1, q.length >> 1), n = Math.min(300, m), src = new Float32Array(n * 3); if (q.length < 8) return P.skin = null;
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
const denOf = q => { const n = q.length / 3; let k = 0; for (let i = 0; i < n; i++) if (Math.max(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]) <= .0177) k++; return k / n * 100; };
function keepBlack(P, look, f, room, ref = 0) {
  const den = denOf, d0 = Math.max(P.den ??= den(P.src), ref);
  let q = smartRender(P, add(look, f)); if (den(q) <= d0 + 2) return f;
  const m = measure(q), g0 = Math.max(P.base.q[5], m.q[5]) * 1.15 + .02; room = Math.max(room, m.clip + .1);
  for (let k = 0; k < 7 && den(q) > d0 + 2; k++) { const c = full(f); c.blacks += 8; c.shadows += 5; const y = smartRender(P, add(look, c)), x = measure(y); if (x.clip > room || x.q[5] > g0) break; f = c; q = y; }
  return f;
}
/// Phần bù cộng thêm khi áp màu `look` lên ảnh P.
/// Màu của ảnh nhỏ: có cùng phần cân theo ảnh với ảnh lớn, để chọn rồi không ra màu khác.
function lookT(l) {
  const a = lookA(l); if (!P) return a;
  if (!P.nhoP) {                         // vài trăm điểm rải đều của ảnh là đủ, nên cả hàng ảnh nhỏ vẫn hiện kịp
    const n = Math.min(P.n, 360), d = P.n / n, src = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = Math.floor((i + .5) * d) * 3; src.set([P.src[j], P.src[j + 1], P.src[j + 2]], i * 3); }
    const q = { n, w: n, h: 1, src, shot: P.shot, cam: P.cam, skin: skinRef(P), wb: P.wb ??= wbComp(P) }; if (!P.cam) { const t = (P.nen ??= jpgPlain(P)).src, u = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const j = Math.floor((i + .5) * d) * 3; u.set([t[j], t[j + 1], t[j + 2]], i * 3); } q.nen = { n, w: n, h: 1, src: u }; }
    castFix(P, { ...neutral(), gain: [.2, .2] }, neutral()); q.gray = P.gray; P.nhoP = q;
  }
  return add(a, smartFix(P.nhoP, a, null, a));
}
/// `org`: màu gốc của công thức. Phần cân theo ảnh luôn tính từ công thức gốc, nên chỉnh tay trong bảng thì mỗi nấc Shift đổi đúng một nấc như máy.
// ——— Ảnh JPG thường: điện thoại và mạng xã hội đã lên màu sẵn ———
const JG = { lo: .13, knee: .125, room: .10, up: .95, dn: .92, add: 12 };
const chromaQ = o => { const n = o.length / 3, c = new Float32Array(n); for (let i = 0; i < n; i++) { const k = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); c[i] = Math.hypot(k[1], k[2]); } c.sort(); return t => c[Math.min(n - 1, t * n | 0)]; };
/// ln của độ đậm so với nền trung tính, đoán từ chính tấm ảnh (cùng công thức với app: màu đã đầy khoảng sRGB tới đâu, bao nhiêu điểm có kênh cạn, chênh màu so với chênh sáng ở các cạnh).
function jpgWorn(P) {
  const s = P.src, F = []; let L = 0, L2 = 0, dry = 0, dl = 0, dc = 0, m = 0, z = null;
  for (let i = 0; i < P.n; i++) {
    const r = s[i * 3], g = s[i * 3 + 1], b = s[i * 3 + 2], o = oklab(r, g, b), hi = Math.max(r, g, b), lo = Math.min(r, g, b); L += o[0]; L2 += o[0] * o[0]; if (lo <= .0125 && hi > .249) dry++;
    if (i % P.w) { dl += Math.abs(o[0] - z[0]); dc += Math.hypot(o[1] - z[1], o[2] - z[2]); m++; } z = o; if (o[0] <= .2 || o[0] >= .97) continue;
    const y = .2126 * r + .7152 * g + .0722 * b; F.push(Math.max((hi - y) / Math.max(.001, 1 - y), (y - lo) / Math.max(.001, y)));
  }
  if (F.length < 16 || !m) { P._dry = 0; return 0; } F.sort((a, b) => a - b); const q = t => Math.log(F[Math.min(F.length - 1, F.length * t | 0)] + .05), N = P.n, sc = clamp((F.length - 16) / 84), dr = Math.sqrt(dry / N); P._dry = sc * dr;
  return sc * (.2981 - .0367 * q(.95) + .6078 * q(.99) + .3803 * dr + .2629 * (Math.log(dc / m + .002) - Math.log(dl / m + .004)) + .7735 * Math.sqrt(Math.max(0, L2 / N - L * L / N / N)));
}
/// Ảnh sau khi gỡ phần đậm quá tay: chia bớt độ đậm đoán được, rồi nén dần vùng quá rực.
function jpgPlain(P) {
  const g = jpgWorn(P), d0 = g > .16 ? Math.min(.32, (g - .16) * .85) : g < -.06 ? Math.max(-.45, (g + .06) * 1.15) : 0, d = g > .19 ? Math.max(d0, Math.min(1, (g - .19) / .03) * Math.min(.135, Math.max(0, (P._dry || 0) - .02) * 4)) : d0, k = Math.exp(-d), o = new Float32Array(P.n * 3), s = P.src;
  for (let i = 0; i < P.n; i++) {
    const [l, a, b] = oklab(s[i * 3], s[i * 3 + 1], s[i * 3 + 2]), c0 = Math.hypot(a, b) * k, x = c0 - JG.knee, c = x > 0 ? JG.knee + x / (1 + x / JG.room) : c0, t = Math.hypot(a, b) > 1e-6 ? c / Math.hypot(a, b) : 1, A = a * t, B = b * t;
    const u = (l + .3963377774 * A + .2158037573 * B) ** 3, v = (l - .1055613458 * A - .0638541728 * B) ** 3, w = (l - .0894841775 * A - 1.291485548 * B) ** 3;
    o[i * 3] = clamp(enc(Math.max(0, 4.0767416621 * u - 3.3077115913 * v + .2309699292 * w))); o[i * 3 + 1] = clamp(enc(Math.max(0, -1.2684380046 * u + 2.6097574011 * v - .3413193965 * w))); o[i * 3 + 2] = clamp(enc(Math.max(0, -.0041960863 * u - .7034186147 * v + 1.707614701 * w)));
  }
  return { n: P.n, w: P.w, h: P.h, src: o };
}
/// Đích là chính màu đang chọn áp lên ảnh đã gỡ; ra đậm hơn đích thì bớt Vibrance rồi Saturation, nhạt hơn nhiều thì thêm một chút.
function jpgHold(P, look, f) {
  if (look.mono > .5 || look.saturation <= -90) return f;
  const T = P.nen ??= jpgPlain(P), c = full(f), S = look.saturation, M = () => chromaQ(smartRender(P, add(look, c)))(.95), want = chromaQ(smartRender(T, add(look, { ...f, vibrance: 0, saturation: 0 })))(.95) + .002; if (want < .008 || (P.bw ??= chromaQ(P.src)(.95) < .004)) return f; let v = M() + .002;
  if (v > want * JG.up && c.vibrance > 0) { c.vibrance = 0; v = M() + .002; }
  for (let i = 0; i < 4 && v > want * JG.up; i++) { c.saturation = Math.max(-45, c.saturation + Math.min(-1, (want * JG.up * .99 / v - 1) * (100 + S + c.saturation))); v = M() + .002; }
  for (let i = 0; i < 3 && v < want * JG.dn && c.saturation < JG.add; i++) { c.saturation = Math.min(JG.add, c.saturation + Math.max(1, (want * JG.dn / v - 1) * (100 + S + c.saturation))); v = M() + .002; }
  return c;
}
function smartFix(P, look, rx, org) {
  const as = rx && rx.as && P.cam && !P.jpg, g = org && !as && !(look.mono > .5) && castFix(P, org, neutral()), lk = g ? add(look, { ...neutral(), gain: g }) : look; let f;
  if (rx && org && !as && rx.look !== RAWL.i) {      // chỉnh tay trong bảng: phần bù theo ảnh giữ y như lúc chưa chạm, chỉ canh thêm khi nấc vừa đổi làm ảnh cháy hoặc bết hơn
    const k = JSON.stringify(org); if (P.goc?.k !== k) { const b = smartFix(P, org, null, org), q = smartRender(P, add(org, b)); P.goc = { k, f: b, clip: measure(q).clip, den: denOf(q) }; }
    f = full(P.goc.f); delete f.gain; if (!P.cam && org.mono > .5 && !(look.mono > .5)) f = jpgHold(P, lk, f); if (!rx.ev) f = guardFix(P, lk, f, P.goc.clip + .05, P.goc.den - 1.95); if (g) f.gain = g; return f;
  }
  f = smartFix0(P, lk, rx); if (g) f.gain = g; return P.cam || rx ? f : jpgHold(P, look, f);
}
/// Chỉ canh cho khỏi cháy và khỏi bết đen. `clip`, `den`: mức đã có sẵn trước khi đổi, không gỡ quá mức đó.
function guardFix(P, look, f, clip = 0, den = 0) {
  const room = Math.max(Math.max(P.base.clip, .3) + .8, clip); for (let k = 0; k < 8 && measure(smartRender(P, add(look, f))).clip > room; k++) { if (f.whites > -30) f.whites -= 8; else f.highlights -= 8; }
  return keepBlack(P, look, f, room, den);
}
/// Ảnh tối mà có mặt người: nâng vừa đủ để thấy da, đo trên nửa sáng của mảng da. Ảnh đêm không người, da đã đủ sáng, ngược sáng nền chói thì để yên.
function faceLift(P, look, f) {
  const d = 1 - smooth(.26, .40, P.base.q[5]), S = d > 0 ? skinRef(P) : null; if (!S) return;
  const L = () => { const o = smartRender(S, add(look, f)), l = new Float32Array(S.n); for (let i = 0; i < S.n; i++) l[i] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2])[0]; l.sort(); return l[S.n >> 1]; };
  const l0 = L(), e = f.exposure; if (l0 >= .64) return; const want = l0 + (.64 - l0) * .75 * d; let a = 0, b = 1.3; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; f.exposure = e + m; if (L() < want) a = m; else b = m; } f.exposure = e + a;
}
function smartFix0(P, look, rx) {
  const f = neutral(), M = x => measure(smartRender(P, add(look, x))); P.base ??= measure(P.src);
  const src = P.base; [f.temp, f.tint] = wbOf(P); if (rx && rx.ev) return f;          // người dùng tự chọn Push/Pull: để y như đã chọn
  let o = M(f); const mid = o.q[5];
  if (!P.cam && !rx && mid < JG.lo) {      // JPG thường giữ độ sáng của ảnh; tối hẳn mới nâng, càng tối nâng càng nhiều nhưng vẫn nhẹ tay
    const w = clamp(Math.min(Math.log2(.36 / Math.max(.03, mid)) * .75, Math.max(.1, Math.log2(.95 / Math.max(.05, o.q[9])) * 2.2 + .15)), 0, 1.2) * Math.min(1, (JG.lo - mid) / .06);
    f.exposure = Math.min(w * .5, .5, Math.max(0, Math.log2(.86 / Math.max(.05, o.q[9])) * 2.2)); f.shadows += Math.min(24, (w - f.exposure) * 30);
  }
  if (!P.cam || rx || P.shot && P.shot.wb || mid >= .13 && mid <= .80) {      // RAW Fuji chụp đúng sáng và JPG: chỉ áp giả lập như trong máy, không thêm bước nào
    if (!rx) faceLift(P, look, f); return guardFix(P, look, f);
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
