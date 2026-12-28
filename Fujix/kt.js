// Hai kỹ thuật học từ clip (23/12/2026), cùng công thức với HauKy.swift của app. Đo trên từng ảnh rồi mới đặt số.
//   ruc "Dịu màu": 1) màu càng gắt càng bớt nhiều, màu nhạt đứng yên  2) chỉnh lại sáng tối cho hết xám.
//   han "Hàn ấm":  1) ấm nhẹ, khử ám xanh lá  2) gom bóng, làm mềm  3) đường cong đen mềm, giữa sáng, tối hơi lạnh  4) lá dịu  5) tách tông  6) giữ màu da  7) hạt mịn.
// Kết quả nằm trong st.u.kt nên hoàn tác, sao chép, lưu ảnh đều đi theo. v = độ mạnh, 1 là đúng mức đo được.

// ——— Công thức (vào/ra sRGB 0…1), ghép vào cuối bảng màu ———
function ktCurve(p, mono) {            // đường cong Hermite như Layers.spline của app, bảng 1025 mức; mono: không cho vọt quá hai mốc (sáng không đi lùi)
  const n = p.length, d = [], m = Array(n).fill(0), T = new Float64Array(1025); for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / Math.max(1e-6, p[i + 1][0] - p[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2; for (let i = 0; i < n - 1; i++) if (d[i] === 0) m[i] = m[i + 1] = 0;
  if (mono) for (let i = 0; i < n; i++) m[i] = clamp(m[i], 0, 3 * Math.min(d[Math.max(0, i - 1)], d[Math.min(n - 2, i)]));
  for (let q = 0, k = 0; q <= 1024; q++) {
    const x = q / 1024; while (k < n - 2 && x > p[k + 1][0]) k++; const h = p[k + 1][0] - p[k][0], t = clamp((x - p[k][0]) / h), a = t * t, b = a * t;
    T[q] = clamp((2 * b - 3 * a + 1) * p[k][1] + (b - 2 * a + t) * h * m[k] + (3 * a - 2 * b) * p[k + 1][1] + (b - a) * h * m[k + 1]);
  }
  return T;
}
const ktLum = (r, g, b) => .299 * r + .587 * g + .114 * b, ktChain = fs => { fs = fs.filter(Boolean); return (r, g, b) => { let c = [r, g, b]; for (const f of fs) c = f(c[0], c[1], c[2]); return c; }; };
const ktUnlab = (L, a, b) => { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [clamp(enc(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s)), clamp(enc(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s)), clamp(enc(-.0041960863 * l - .7034186147 * m + 1.707614701 * s))]; };
/// Đường Soft Light của clip tính sẵn thành đường cong thường; t = đi bao nhiêu phần.
const ktTone = t => ktCurve([[0, 0], [.12, .098], [.3, .293], [.5, .545], [.75, .808], [1, 1]].map(([x, y]) => [x, x + (y - x) * t]));
/// Đưa sắc da về dải đẹp: chỉ màu gần sắc da của ảnh này mới xoay, màu khác đứng yên.
function ktSkin(s, q = 1) {            // q: đi bao nhiêu phần, theo thanh độ mạnh
  if (!s) return null; const h0 = s[0], dh = s[1] * q, rc = 1 + (s[2] - 1) * q, D = 180 / Math.PI;
  return (r, g, b) => {
    const [L, A, B] = oklab(r, g, b), c = Math.hypot(A, B); if (c < .012 || L < .3) return [r, g, b];
    let e = Math.atan2(B, A) * D - h0; e -= 360 * Math.round(e / 360); const w = smooth(40, 14, Math.abs(e)) * smooth(.012, .03, c) * smooth(.18, .12, c) * smooth(.3, .42, L); if (w < .004) return [r, g, b];
    const h = (h0 + e + dh * w) / D, k = c * (1 + (rc - 1) * w); return ktUnlab(L, k * Math.cos(h), k * Math.sin(h));
  };
}
function ktRuc(o) {
  const k = Math.min(1, o.k * o.v), t = o.t * Math.min(1, o.v), T = t > .01 ? ktTone(t) : null;
  const q = (o.turn || 0) * Math.min(1, k / .8), warm = q > .1 && ((r, g, b) => { const [h, s, l] = rgb2hsl(clamp(r), clamp(g), clamp(b)), w = ktBand(h, 0) * Math.min(1, s * 4); return w > 0 ? hsl2rgb(h + q * w, s, l) : [r, g, b]; });      // đỏ bớt đậm trông ngả hồng tím: xoay nhẹ về cam cho da còn ánh nắng
  return ktChain([warm, (r, g, b) => { const x = Math.max(r, g, b), n = Math.min(r, g, b), c = (x + n) / 2, f = 1 - k * (x - n) / Math.max(x, 1e-6); return [c + (r - c) * f, c + (g - c) * f, c + (b - c) * f]; }, T && ((r, g, b) => [lookup(T, r), lookup(T, g), lookup(T, b)]), ktSkin(o.skin, Math.min(1, o.v))]);
}
/// Đường cong chỉ đổi độ sáng, giữ sắc: mở nốt phần sáng cho ảnh trắng còn xám.
function ktAir(k) {
  const T = ktCurve([[0, 0], [.2, .2 - .015 * k], [.5, .5 + .055 * k], [.75, .75 + .12 * k], [1, 1]]);
  return (r, g, b) => {
    const y = ktLum(r, g, b); if (y < 1e-4) return [0, 0, 0]; const z = lookup(T, y), c = Math.pow(z / y, .2); let R = z + (r - y) * c, G = z + (g - y) * c, B = z + (b - y) * c;
    const n = Math.min(R, G, B); if (n < 0) { const s = z / Math.max(1e-6, z - n); R = z + (R - z) * s; G = z + (G - z) * s; B = z + (B - z) * s; }
    const x = Math.max(R, G, B); if (x > 1) { const s = Math.max(0, (1 - z) / Math.max(1e-6, x - z)); R = z + (R - z) * s; G = z + (G - z) * s; B = z + (B - z) * s; } return [R, G, B];
  };
}
const ktBand = (h, c) => { let d = Math.abs(h - c) % 360; if (d > 180) d = 360 - d; return d <= 15 ? 1 : Math.max(0, 1 - (d - 15) / 30); };
function ktHan(o) {
  const N = neutral, A = partA(Object.assign(N(), { exposure: o.ev, temp: o.temp, tint: o.tint, shadows: o.sh })), V = partB(Object.assign(N(), { vibrance: 4 }));
  const M = ktCurve([[0, o.blk], [.2, .2 + o.up * .22], [.43, .43 + o.up], [.72, .72 + o.up * .78], [1, 1]]), R = ktCurve([[0, 0], [.5, .503], [.8, .803], [1, 1]]), B = ktCurve([[0, .045], [.3, .305], [.6, .592], [.85, .848], [1, 1]]);
  const H = [[5, 4, -3], [0, -22, 0], [7, -14, 0], [12 * o.nong, 45 * o.nong, 0]];      // đỏ, vàng, lục, ngọc: sắc, đậm, sáng
  const leaf = (r, g, b) => {
    let [h, s, l] = rgb2hsl(clamp(r), clamp(g), clamp(b)), dh = 0, ds = 0, dl = 0; for (let i = 0; i < 4; i++) { const w = ktBand(h, i * 60) * Math.min(1, s * 4); if (w > 0) { dh += H[i][0] * w; ds += H[i][1] * w; dl += H[i][2] * w; } }
    s = ds >= 0 ? s + (1 - s) * Math.min(1, ds / 100) * s : s * (1 + Math.max(-1, ds / 100)); l = dl >= 0 ? l + (1 - l) * dl / 100 : l * (1 + dl / 100); return hsl2rgb(h + dh, clamp(s), clamp(l));
  };
  const tong = (r, g, b) => { const L = ktLum(r, g, b), ws = 1 - smooth(0, .5, L), wh = smooth(.5, 1, L), wm = Math.max(0, 1 - ws - wh), x = r + (1.5 * ws + 3 * wm - 3 * wh) * .0035, z = b - (ws + 3 * wm) * .0035, d = L - ktLum(x, g, z); return [clamp(x + d), clamp(g + d), clamp(z + d)]; };
  const F = ktChain([A, V, (r, g, b) => [lookup(R, lookup(M, r)), lookup(M, g), lookup(B, lookup(M, b))], leaf, tong, o.air > .1 && ktAir(o.air), ktSkin(o.skin)]);
  return o.v === 1 ? F : (r, g, b) => { const c = F(r, g, b); return [clamp(r + (c[0] - r) * o.v), clamp(g + (c[1] - g) * o.v), clamp(b + (c[2] - b) * o.v)]; };
}
/// "Trắng hồng" (HauKy.white của app, học từ bài ảnh cưới): nền mềm, đường cong nhẹ, đổi ba màu gốc cho da hồng, bớt vàng và lá, vùng sáng mát nhẹ, rồi đưa sắc da về dải hồng.
function ktHong(o) {
  const A = partA(Object.assign(neutral(), { exposure: o.ev, contrast: -14, highlights: -22 * o.hot, whites: -14 * o.hot, shadows: 18, blacks: 16 * o.pit, temp: o.temp, tint: o.tint })), M = ktCurve([[0, 0], [.25, .22], [.55, .56], [.82, .845], [1, 1]]), G = calFn({ rH: -6, rS: -12, gH: 14, gS: -12, bH: 4, bS: 16, tint: 3 }), H = [[-6, 0], [-14, 5], [-30, 0], [-20, 0], [-8, 0]];      // đỏ, vàng, lục, ngọc, lam: đậm, sáng
  const loc = (r, g, b) => { let [h, s, l] = rgb2hsl(clamp(r), clamp(g), clamp(b)), ds = 0, dl = 0; for (let i = 0; i < 5; i++) { const w = ktBand(h, i * 60) * Math.min(1, s * 4); if (w > 0) { ds += H[i][0] * w; dl += H[i][1] * w; } } return hsl2rgb(h, clamp(s * (1 + Math.max(-1, ds / 100))), clamp(l + (1 - l) * dl / 100)); };
  const tong = (r, g, b) => { const [h, s, l] = rgb2hsl(clamp(r), clamp(g), clamp(b)), skin = smooth(5, 15, h) * smooth(50, 38, h) * smooth(.08, .2, s) * smooth(.75, .55, s) * smooth(.25, .4, l) * smooth(.92, .82, l), k = (1 - .85 * skin) * .0035, L = ktLum(r, g, b), ws = 1 - smooth(0, .5, L), wh = smooth(.5, 1, L), x = r + (2 * ws - 1.5 * wh) * k, z = b + (4 * wh - 1.5 * ws) * k, d = L - ktLum(x, g, z); return [clamp(x + d), clamp(g + d), clamp(z + d)]; };      // màu mát không phủ lên da
  const F = ktChain([A, (r, g, b) => [lookup(M, r), lookup(M, g), lookup(M, b)], G, loc, tong, ktSkin(o.skin)]);
  return o.v === 1 ? F : (r, g, b) => { const c = F(r, g, b); return [clamp(r + (c[0] - r) * o.v), clamp(g + (c[1] - g) * o.v), clamp(b + (c[2] - b) * o.v)]; };
}
/// "Màu sạch" (ZoneClean của app, clip 27/12/2026): hai màu bù lẫn nhau thì ra xám. Trời lẫn vàng thì rút vàng (Giữa 64, Sáng 30 về lam), cỏ cây lẫn hồng thì rút hồng (Giữa 66 về lục), giữ độ sáng.
/// Bảng màu không biết vị trí nên nhận vùng bằng đúng dải màu đo được của trời và cỏ cây trong ảnh này. y, g: mức rút; l, h0, h1: trời sáng từ đâu, sắc từ đâu tới đâu; lo: cỏ bắt đầu từ sắc nào; p: bóng cây ngả tím.
const ktBal = (r, g, b, mg, my, hy, mr = 0, hr = 0) => { const L = ktLum(r, g, b), ws = 1 - smooth(0, .5, L), wh = smooth(.5, 1, L), wm = Math.max(0, 1 - ws - wh), x = r + (mr * wm + hr * wh) * .0035, y = g + mg * .0035 * wm, z = b + (my * wm + hy * wh) * .0035, d = L - ktLum(x, y, z); return [clamp(x + d), clamp(y + d), clamp(z + d)]; };
const ktNums = (o, ...n) => n.every(k => Number.isFinite(o[k])), ktTurn = (h, m) => (((h - m + 540) % 360 + 360) % 360) - 180;      // thiếu số thì nghỉ, không để ra NaN; góc lệch ngắn nhất qua 0/360
const ktInSky = (o, L, c, h) => { const m = (o.h0 + o.h1) / 2, d = m + ktTurn(h, m); return smooth(o.l - .07, o.l + .01, L) * smooth(o.h0 - 24, o.h0 - 6, d) * smooth(o.h1 + 24, o.h1 + 6, d) * smooth(.003, .024, c); };
const ktInLeaf = (o, L, c, h) => Math.max(smooth(o.lo - 16, o.lo + 4, h) * smooth(200, 172, h) * (1 - .65 * smooth(122, 150, h)) * smooth(.004, .036, c) * smooth(.92, .74, L), o.p ? smooth(245, 270, h) * smooth(356, 340, h) * smooth(.56, .42, L) * smooth(.004, .022, c) : 0);
function ktSach(o) {
  const y = ktNums(o, "l", "h0", "h1") ? (o.y || 0) * o.v : 0, x = (o.x || 0) * o.v, g = Number.isFinite(o.lo) ? (o.g || 0) * o.v : 0, u = g ? (o.u || 0) * o.v : 0, D = 180 / Math.PI; if (!(y >= .5) && !(g >= .5)) return null;
  return (r, G, b) => {
    const [L, A, B] = oklab(clamp(r), clamp(G), clamp(b)), c = Math.hypot(A, B), h = (Math.atan2(B, A) * D + 360) % 360, s = y ? ktInSky(o, L, c, h) : 0, f = g ? ktInLeaf(o, L, c, h) * (1 - s) : 0;
    return s + f < .004 ? [r, G, b] : ktBal(r, G, b, g * f, y * s + u * f, y * .47 * s, -x * s, -x * .47 * s);
  };
}
/// "Khớp màu" theo một ảnh mẫu (ToneSkill và ZoneMatch của app): đường sáng theo mốc, xám ở ba vùng về ánh ngả của mẫu, sáu dải sắc xoay và đậm nhạt theo mẫu, trời theo trời.
const KNEED = ["x", "t"].flatMap(k => [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => k + i)).concat(["a", "b"].flatMap(k => [k + 0, k + 1, k + 2]), ["r", "k", "u"].flatMap(k => [0, 1, 2, 3, 4, 5].map(i => k + i)));
/// x, t: mốc sáng trước, sau; a, b: ánh ngả vùng tối, giữa, sáng; r, k, u: xoay, đậm, sáng của từng dải; s…: phần bù riêng cho trời.
const KB = [8, 58, 96, 138, 210, 292], ktZone = h => h < 35 || h >= 330 ? 0 : h < 80 ? 1 : h < 112 ? 2 : h < 165 ? 3 : h < 255 ? 4 : 5;
const ktGam = (L, a, b) => { const f = k => { const A = a * k, B = b * k, l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3, c = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]; c.in = Math.min(...c) > -.003 && Math.max(...c) < 1.004; return c; }; let c = f(1); if (!c.in) { let lo = 0, hi = 1; for (let i = 0; i < 7; i++) { const k = (lo + hi) / 2, d = f(k); if (d.in) { lo = k; c = d; } else hi = k; } if (!lo) c = f(0); } return c.map(v => clamp(enc(clamp(v)))); };      // ngoài gam thì bớt đậm, không cắt kênh
function ktMatch(o) {
  if (!(o.v > .01) || !ktNums(o, ...KNEED)) return null;
  const D = 180 / Math.PI, p = [[0, 0]]; for (let i = 0; i < 9; i++) if (o["x" + i] > p[p.length - 1][0] + .02 && o["x" + i] < .985 && p[p.length - 1][1] < .991) p.push([o["x" + i], Math.min(.995, Math.max(p[p.length - 1][1] + .004, o["t" + i]))]); p.push([1, 1]);
  for (let i = 1; i < p.length - 1; i++) p[i][1] = Math.max(i > 1 ? Math.min(p[i][1], p[i - 1][1] + 2.4 * (p[i][0] - p[i - 1][0])) : p[i][1], 1 - (1 - p[i][0]) * 2.6);      // không đoạn nào dốc quá, nhất là đoạn lên trắng: viền vùng sáng không bị gắt
  const T = ktCurve(p, true), g = n => [0, 1, 2, 3, 4, 5].map(i => o[n + i]), R = g("r"), K = g("k"), U = g("u"), A3 = [o.a0, o.a1, o.a2], B3 = [o.b0, o.b1, o.b2], skin = ktSkin(o.skin);
  const sky = o.s && ktNums(o, "l", "h0", "h1", "sa", "sb", "sl");
  return (r, g, b) => {
    let [L, A, B] = oklab(clamp(r), clamp(g), clamp(b)); const c0 = Math.hypot(A, B), s = sky ? ktInSky(o, L, c0, (Math.atan2(B, A) * D + 360) % 360) * (o.w > 0 ? 1 - smooth(.6, .75, L) * smooth(.8, .2, c0 / clamp(o.w, .015, .06)) : 1) : 0, l = T[Math.round(clamp(L) * 1024)], q = clamp(l / Math.max(.02, L), .7, 1.3); A *= q; B *= q;
    const i = l < .585 ? 0 : 1, m = clamp((l - (i ? .585 : .3)) / (i ? .275 : .285)), e = Math.min(1, l / .12, (1 - l) / .05); A += (A3[i] + (A3[i + 1] - A3[i]) * m) * e; B += (B3[i] + (B3[i + 1] - B3[i]) * m) * e; L = l;
    const c = Math.hypot(A, B), h = (Math.atan2(B, A) * D + 360) % 360, w = smooth(.02, .06, c);
    if (w) { let n = KB.findIndex(x => x >= h); if (n < 0) n = 0; const z = (n + 5) % 6, y = ((h - KB[z] + 360) % 360) / ((KB[n] - KB[z] + 360) % 360), f = (R[z] + (R[n] - R[z]) * y) * w, x = Math.exp((K[z] + (K[n] - K[z]) * y) * w), C = Math.cos(f) * x, S = Math.sin(f) * x; [A, B] = [A * C - B * S, A * S + B * C]; L += (U[z] + (U[n] - U[z]) * y) * w; }
    if (s) { A += o.sa * s; B += o.sb * s; L += o.sl * s; }
    if (o.bw) A = B = 0; let k = ktGam(clamp(L), A, B); if (skin && !o.bw) k = skin(...k); return [r + (k[0] - r) * o.v, g + (k[1] - g) * o.v, b + (k[2] - b) * o.v].map(v => clamp(v));
  };
}
const ktFn = k => ktChain([k.sach && k.sach.v > .01 && ktSach(k.sach), k.match && ktMatch(k.match), k.ruc && k.ruc.v > .01 && ktRuc(k.ruc), k.han && k.han.v > .01 && ktHan(k.han), k.hong && k.hong.v > .01 && ktHong(k.hong)]);
/// Phần không nằm trong bảng màu: độ mềm và hạt của kiểu Hàn.
const ktSoft = a => a.kt?.han ? -22 * Math.min(1.5, a.kt.han.v) : 0, ktGrain = a => a.kt?.han ? 10 * Math.min(1.5, a.kt.han.v) : 0;

// ——— Đo ———
function ktSee(o, f) {                 // o: màu 0…1 xếp r,g,b liền nhau; f: phép màu thử
  const n = o.length / 3, L = new Float32Array(n), C = new Float32Array(n); let hot = 0, a = 0, b = 0, m = 0;
  for (let i = 0; i < n; i++) {
    const c = f ? f(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]) : [o[i * 3], o[i * 3 + 1], o[i * 3 + 2]], k = oklab(clamp(c[0]), clamp(c[1]), clamp(c[2])); L[i] = k[0]; C[i] = Math.hypot(k[1], k[2]); a += k[1]; b += k[2]; m += k[0];
    if (Math.max(c[0], c[1], c[2]) >= 252 / 255) hot++;
  }
  const s = L.slice().sort(), q = t => s[Math.min(n - 1, n * t | 0)]; return { n, L, q, loud: C.sort()[Math.min(n - 1, n * .95 | 0)], clip: hot / n * 100, a: a / n, b: b / n, mean: m / n };
}
/// Mặt: những điểm sắc da sáng hơn (skinRef). Trả độ sáng trung bình và phần vượt `top`.
function ktFace(o, f, top) { if (!o) return [0, 0]; const s = ktSee(o, f); return [s.mean, s.L.reduce((n, v) => n + (v > top ? 1 : 0), 0) / s.n]; }
/// Trời: mảng sáng, mịn, nối liền từ phần trên khung.
function ktSky(o, w, h, map) {
  const n = w * h, L = new Float32Array(n), e = new Float32Array(n), on = new Uint8Array(n), todo = []; for (let i = 0; i < n; i++) L[i] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2])[0];
  for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const u = i % w + x, v = (i / w | 0) + y; if (u < 1 || v < 1 || u >= w || v >= h) continue; const j = v * w + u; s += Math.max(Math.abs(L[j] - L[j - 1]), Math.abs(L[j] - L[j - w])); k++; } e[i] = k ? s / k : 1; }
  const seed = []; for (let i = 0; i < Math.max(1, h / 6 | 0) * w; i++) if (L[i] > .6 && e[i] < .03) seed.push(i); if (seed.length <= n / 400) return map ? on : 0;
  const floor = Math.max(.6, seed.map(i => L[i]).sort((a, b) => a - b)[seed.length * .7 | 0] - .13); let c = 0; for (const i of seed) if (L[i] > floor) { on[i] = 1; todo.push(i); }
  while (todo.length) { const i = todo.pop(), u = i % w; c++; for (const j of [u ? i - 1 : -1, u < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !on[j] && L[j] > floor && e[j] < .03) { on[j] = 1; todo.push(j); } } return map ? on : c / n;
}
/// Sắc da sau khi chỉnh lệch dải đẹp thì trả về: sắc 40…45 (không ngả vàng), đủ đậm mà không gắt. `only`: chỉ sửa khi lệch hẳn.
function ktSkinFix(face, f, only, to = [40, 45], go = .8, low = 0) {
  if (!face) return null; const s = ktSee(face, f), c = Math.hypot(s.a, s.b), h = Math.atan2(s.b, s.a) * 180 / Math.PI; if (c < .012 || h < -40 || h > 110 || only && c >= .036 && c <= .1 && h >= 32 && h <= 64) return null;
  const dh = (clamp(h, ...to) - h) * go, k = c + (clamp(c, low || (s.mean > .76 ? .046 : .044), .064) - c) * .7; return Math.abs(dh) < .8 && Math.abs(k / c - 1) < .04 ? null : [h, dh, k / c].map(v => +v.toFixed(3));
}

// ——— Tìm số cho ảnh đang mở ———
/// Dấu màu của một ảnh thành dãy 49 số: 9 mốc sáng · ánh ngả của xám ở vùng tối, giữa, sáng · sáu dải sắc · độ đậm · trời.
function ktPrint(o, w, h, f, up0, lite) {
  const n = o.length / 3, L = new Float32Array(n), A = L.slice(), B = L.slice(), C = L.slice(), g = [0, 1, 2].map(() => [0, 0, 0]), s = KB.map(() => [0, 0, 0, 0]), q = [.01, .05, .15, .3, .5, .7, .85, .95, .99], on = up0 || ktSky(o, w, h, true); let ch = 0, m = 0;
  for (let i = 0; i < n; i += lite || 1) {
    const v = f ? f(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]) : [o[i * 3], o[i * 3 + 1], o[i * 3 + 2]], [l, a, b] = oklab(v[0], v[1], v[2]), c = Math.hypot(a, b), z = g[l < .45 ? 0 : l < .72 ? 1 : 2], k = Math.exp(-c * c / .002025); L[i] = l; A[i] = a; B[i] = b; C[i] = c; ch += c; m++; if (!on[i]) { z[0] += a * k; z[1] += b * k; z[2] += k; }      // càng gần xám càng đáng tin khi đo ám; màu của trời không phải ám
    if (c > .03 && l > .12) { const t = s[ktZone((Math.atan2(b, a) * 180 / Math.PI + 360) % 360)]; t[0]++; t[1] += a; t[2] += b; t[3] += l; }
  }
  const up = lite ? null : L.slice().sort(), r = q.map(x => up ? up[Math.min(n - 1, x * n | 0)] : 0); for (const z of g) r.push(z[0] / (z[2] || 1), z[1] / (z[2] || 1), z[2] / m); for (const t of s) r.push(t[0] / m, t[1] / (t[0] || 1), t[2] / (t[0] || 1), t[3] / (t[0] || 1)); r.push(ch / m); if (lite) return r;
  const at = []; for (let i = 0; i < n; i++) if (on[i]) at.push(i); const mean = v => { let a = 0, b = 0, l = 0; for (const i of v) { a += A[i]; b += B[i]; l += L[i]; } const m = v.length || 1; return [a / m, b / m, l / m]; };
  const ti = at.slice().sort((x, y) => C[y] - C[x]).slice(0, Math.max(1, at.length >> 1)), mi = at.slice().sort((x, y) => L[y] - L[x]).slice(0, Math.ceil(at.length * .3)), tint = mean(ti), may = mean(mi); r.push(at.length / n, ...tint, may[0], may[1]); r.sky = [ti, mi, at]; return r;      // sky: nửa đậm màu, mây sáng, cả trời
}
/// Đích cho ảnh này: mượn cách lên màu của mẫu, giữ ánh sáng của cảnh (ToneSkill.target của app).
function ktGoal(s, r) {
  const t = r.slice(), near = (a, b, k, lim) => a + clamp((b - a) * k, -lim, lim), fade = r[0] > .13, white = r[8] > .86;
  for (let j = 0; j < 9; j++) t[j] = j < 2 ? near(s[j], r[j], fade ? .8 : .4, fade ? .12 : .05) : j < 7 ? near(s[j], r[j], .55, .09) : near(s[j], r[j], white ? .7 : .2, white ? .08 : .03);
  for (let z = 0; z < 3; z++) { const i = 9 + z * 3, trust = clamp((Math.min(s[i + 2], r[i + 2]) - .03) * 12), c = Math.hypot(r[i], r[i + 1]), top = [.011, .018, .02][z], k = c > top ? top / c : 1;      // bóng tối ngả màu thường là màu của vật, mượn ít hơn
    for (const j of [i, i + 1]) t[j] = s[j] + (r[j] * k - s[j]) * trust; }
  for (let k = 0; k < 6; k++) {
    const i = 18 + k * 4; if (Math.min(s[i], r[i]) < .02) { t[i] = 0; continue; } const skin = k === 1, pc = Math.hypot(s[i + 1], s[i + 2]), qc = Math.hypot(r[i + 1], r[i + 2]), h0 = Math.atan2(s[i + 2], s[i + 1]); let d = Math.atan2(r[i + 2], r[i + 1]) - h0; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
    const h = h0 + clamp(d, skin ? -.22 : -.35, skin ? .22 : .35) * .8, c = clamp(qc, pc * (skin ? .75 : .6), pc * (skin ? 1.2 : 1.35)); t[i + 1] = c * Math.cos(h); t[i + 2] = c * Math.sin(h); t[i + 3] = near(s[i + 3], r[i + 3], .4, .06);
  }
  return t;
}
/// Khớp màu: tính thẳng từ hai dấu, rồi đo lại và bù phần còn lệch.
function ktSolveMatch(o, w, h, on, face) {
  const ref = [], up = ktSky(o, w, h, true); for (let i = 0; i < 49; i++) ref.push(on["m" + i] ?? 0); const s = ktPrint(o, w, h, null, up), t = ktGoal(s, ref), k = { v: 1 }, xam = s[42] < .008, bw = ref[42] < .008; if (bw && !xam) k.bw = 1;      // mẫu đen trắng thì ra đen trắng; ảnh mình đen trắng thì chỉ khớp sáng tối
  for (let i = 0; i < 49; i++) k["m" + i] = ref[i];
  for (let i = 0; i < 9; i++) { k["x" + i] = s[i]; const d = i && Math.max(0, s[i] - s[i - 1]); k["t" + i] = i ? Math.min(Math.max(t[i], k["t" + (i - 1)] + .35 * d), k["t" + (i - 1)] + Math.max(.02, 2.4 * d)) : t[0]; }
  for (let z = 0; z < 3; z++) k["a" + z] = k["b" + z] = 0; for (let i = 0; i < 6; i++) k["r" + i] = k["k" + i] = k["u" + i] = 0;
  for (let n = 0; n < 4 && !xam && !bw; n++) {
    const x = ktPrint(o, w, h, ktMatch(k), up, 3);
    for (let z = 0; z < 3; z++) if (Math.min(s[11 + z * 3], ref[11 + z * 3]) > .012) { let a = k["a" + z] + (t[9 + z * 3] - x[9 + z * 3]) * .9, b = k["b" + z] + (t[10 + z * 3] - x[10 + z * 3]) * .9; const c = Math.min(1, [.02, .04, .04][z] / Math.max(1e-6, Math.hypot(a, b))); k["a" + z] = a * c; k["b" + z] = b * c; }
    for (let i = 0; i < 6; i++) { const j = 18 + i * 4; if (t[j] < .02 || x[j] < .008) continue; let d = Math.atan2(t[j + 2], t[j + 1]) - Math.atan2(x[j + 2], x[j + 1]); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      k["r" + i] = clamp(k["r" + i] + d * .7, -.4, .4); k["k" + i] = clamp(k["k" + i] + Math.log(Math.hypot(t[j + 1], t[j + 2]) / Math.max(.01, Math.hypot(x[j + 1], x[j + 2]))) * .7, -.5, .4); k["u" + i] = clamp(k["u" + i] + (t[j + 3] - x[j + 3]) * .4, -.05, .05); }
  }
  // mẫu tối hơn thì mặt vẫn phải đủ sáng: nâng riêng khoảng sáng của mặt
  const f0 = face && ktSee(face); if (f0) for (let n = 0; n < 3; n++) { const d = Math.min(f0.mean, Math.max(f0.mean - .03, .7)) - ktFace(face, ktMatch(k))[0]; if (d < .006) break; for (let i = 1; i < 9; i++) k["t" + i] = Math.max(k["t" + (i - 1)] + .004, Math.min(i < 7 ? .95 : .99, k["t" + i] + d * Math.exp(-(((k["x" + i] - f0.mean) / .16) ** 2)))); }
  // trời với trời: kéo nửa đậm màu và độ sâu về phía mẫu; hai màu gần đối nhau (mẫu hoàng hôn) thì chỉ mượn một ít
  if (s[43] > .06 && ref[43] > .06 && !xam && !bw && s.sky[2].length > 15) {
    const [ti, mi, at] = s.sky, lab = i => oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]), hue = (a, b) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360, few = v => v.filter((_, i) => i % Math.max(1, v.length / 500 | 0) === 0), mid = hue(s[44], s[45]), L = [], H = []; let leak = 0;
    for (const i of few(at)) { const c = lab(i); L.push(c[0]); if (Math.hypot(c[1], c[2]) > .01) H.push(ktTurn(hue(c[1], c[2]), mid)); } L.sort((a, b) => a - b); H.sort((a, b) => a - b);
    if (H.length > L.length / 4 && H[H.length * .96 | 0] - H[H.length * .04 | 0] < 130) {
      Object.assign(k, { l: L[L.length * .05 | 0], h0: mid + H[H.length * .04 | 0], h1: mid + H[H.length * .96 | 0] }); if (k.h1 > 360) { k.h0 -= 360; k.h1 -= 360; } for (let i = 0; i < w * h; i += 3) if (!up[i]) { const c = lab(i); leak += ktInSky(k, c[0], Math.hypot(c[1], c[2]), hue(c[1], c[2])) * 3; }
      if (leak < at.length * .4) {
        const see = (v, F) => { let a = 0, b = 0, l = 0, hot = 0; for (const i of v) { const c = F(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]), x = oklab(...c); a += x[1]; b += x[2]; l += x[0]; if (Math.max(...c) > .985) hot++; } const m = v.length || 1; return [a / m, b / m, l / m, hot / m]; }, T = few(ti), M = few(mi), b0 = ktMatch(k), bT = see(T, b0)[3], bM = see(M, b0)[3];
        k.s = 1; k.sa = k.sb = k.sl = 0; if (Math.hypot(s[47], s[48]) < .03 && Math.hypot(ref[47], ref[48]) > .025) k.w = clamp(Math.max(Math.hypot(s[44], s[45]), Math.hypot(s[47], s[48]) * 1.6), .015, .06);      // mây trắng vẫn là mây trắng khi mẫu không có mây
        for (let n = 0; n < 3; n++) { const x = see(T, ktMatch(k)), cx = Math.hypot(x[0], x[1]), cy = Math.hypot(ref[44], ref[45]), lim = cx < .025 || cy < .025 || (x[0] * ref[44] + x[1] * ref[45]) / (cx * cy) > .35 ? .055 : .02; let a = k.sa + ref[44] - x[0], b = k.sb + ref[45] - x[1]; const c = Math.min(1, lim / Math.max(1e-6, Math.hypot(a, b))); k.sa = a * c; k.sb = b * c; k.sl = clamp(k.sl + (ref[46] - x[2]) * .5, -.07, .03); }
        for (let n = 0; n < 14; n++) { const F = ktMatch(k); if (see(T, F)[3] <= bT + .04 && see(M, F)[3] <= bM + .04) break; k.sa *= .85; k.sb *= .85; if (k.sl > 0) k.sl *= .5; }      // không để kênh lam chạm trần
      }
    }
  }
  const skin = ktSkinFix(face, ktMatch(k), false, [38, 52], 1, f0 ? clamp(Math.hypot(f0.a, f0.b) * .85, .044, .06) : 0); for (const n in k) k[n] = +k[n].toFixed(4); if (skin) k.skin = skin; return k;      // da theo mẫu nhưng không ra khỏi dải da đẹp
}
/// Màu sạch: đo riêng trời và cỏ cây, chỗ nào lẫn màu bù mới rút, rút vừa tới sắc sạch thì dừng. null: cả hai đã sạch.
function ktSolveSach(o, w, h, face) {
  const n = w * h, L = new Float32Array(n), C = new Float32Array(n), H = new Float32Array(n), up = ktSky(o, w, h, true), D = 180 / Math.PI, r = { v: 1, y: 0, x: 0, g: 0, u: 0, l: 0, h0: 0, h1: 0, lo: 86, p: 0 };
  for (let i = 0; i < n; i++) { const [l, a, b] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); L[i] = l; C[i] = Math.hypot(a, b); H[i] = (Math.atan2(b, a) * D + 360) % 360; }
  for (let u = 0; u < w; u++) { let run = [], gap = 0, met = false; for (let v = 0; v < h; v++) { const i = v * w + u; if (up[i]) { if (met) for (const j of run) up[j] = 1; met = true; run = []; gap = 0; } else if (L[i] > .58) { run.push(i); gap = 0; } else if (!met) run = []; else if (++gap > h / 50) break; } }      // kể cả ruột đám mây, nằm giữa hai điểm trời của cùng cột
  const some = (v, m = 900) => { const s = Math.max(1, Math.ceil(v.length / m)); return v.filter((_, i) => i % s === 0); }, all = []; for (let i = 0; i < n; i++) all.push(i);
  const mean = (at, f) => { let a = 0, b = 0; for (const i of at) { const c = f ? f(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]) : [o[i * 3], o[i * 3 + 1], o[i * 3 + 2]], k = oklab(clamp(c[0]), clamp(c[1]), clamp(c[2])); a += k[1]; b += k[2]; } a /= at.length || 1; b /= at.length || 1; return { b, c: Math.hypot(a, b), h: (Math.atan2(b, a) * D + 360) % 360 }; };
  const least = (top, ok) => { if (ok(0)) return 0; let lo = 0, hi = top; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi; }, sky = all.filter(i => up[i]);
  if (sky.length > n / 16) {
    const warm = sky.filter(i => C[i] > .028 && (H[i] < 88 || H[i] > 320)).length, tint = some(sky.slice().sort((a, b) => C[b] - C[a]).slice(0, sky.length >> 1)), may = some(sky.slice().sort((a, b) => L[b] - L[a]).slice(0, Math.max(1, sky.length * .3 | 0))), t0 = mean(tint), m0 = mean(may), moss = t0.h > 100 && t0.h < 224 && t0.c > .018, cloud = t0.h >= 224 && t0.h < 280 && t0.c > .012 && m0.b > .008;
    if (warm * 7 < sky.length && (moss || cloud)) {
      const k = sky.filter(i => C[i] > .01).map(i => ktTurn(H[i], t0.h)).sort((a, b) => a - b), l = sky.map(i => L[i]).sort((a, b) => a - b); Object.assign(r, { l: l[l.length * .05 | 0], h0: Math.max(88, t0.h + (k[k.length * .04 | 0] ?? 0)), h1: Math.min(285, t0.h + (k[k.length * .96 | 0] ?? 0)) });
      // vật ngoài trời mà trùng màu trời thì cũng bị rút theo: trùng nhiều quá thì thôi
      let leak = 0; for (let i = 0; i < n; i++) if (!up[i]) leak += ktInSky(r, L[i], C[i], H[i]); if (leak < sky.length * .4) r.y = Math.round(least(90, y => { const f = ktSach({ ...r, y, g: 0 }), t = mean(tint, f), c = mean(may, f); return c.b < -.03 || t.c > Math.max(.1, t0.c * 1.9) || (moss ? t.h >= 236 && t.h < 292 && t.c > .016 : c.b <= .002 || t.h > 258); }));
      if (r.y > 5 && mean(tint, ktSach({ ...r, g: 0 })).h > 262) r.x = Math.round(least(45, x => mean(tint, ktSach({ ...r, x, g: 0 })).h <= 256));      // trời ngả kaki: chỉ cộng lam thì lệch sang tím, thêm lơ cho về xanh
      const both = tint.concat(may), hot = f => both.filter(i => { const c = f ? f(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]) : [o[i * 3], o[i * 3 + 1], o[i * 3 + 2]]; return Math.max(...c) > .985; }).length / both.length, b0 = hot(); for (let i = 0; i < 10 && r.y > 5 && hot(ktSach({ ...r, g: 0 })) > b0 + .04; i++) { r.y = Math.round(r.y * .85); r.x = Math.round(r.x * .85); }      // không để kênh lam chạm trần
      if (r.y <= 5) r.y = r.x = 0;
    }
  }
  const dat = all.filter(i => !up[i]), dark = dat.filter(i => L[i] > .1 && L[i] < .42), tim = dark.filter(i => H[i] > 265 && H[i] < 345 && C[i] > .012).length, purple = dark.length > n / 33 && tim * 10 > dark.length * 3;
  const olive = dat.filter(i => H[i] >= 84 && H[i] < 122 && C[i] > .018 && C[i] < .13 && L[i] > .2 && L[i] < .85), green = dat.filter(i => H[i] >= 122 && H[i] < 172 && C[i] > .025 && L[i] > .12), gold = dat.filter(i => H[i] > 45 && H[i] < 84 && C[i] > .07).length, leaf = olive.concat(green);
  const at = some(leaf), a0 = mean(at), mud = leaf.length > n / 5 && a0.h > 98 && a0.c < .09 && gold * 3 < leaf.length;      // mảng lá ô liu xỉn, rộng, không phải lúa chín hay lá thu
  if (leaf.length > n / 12 && gold < leaf.length && (mud || (purple ? leaf.length > n / 8 && sky.length > n / 16 : green.length * 3 > leaf.length))) {
    r.p = purple ? 1 : 0; if (face) { const s = ktSee(face), k = Math.atan2(s.b, s.a) * D; if (k > 40 && k < 100) r.lo = Math.max(86, Math.min(104, k + 30)); }      // da người ngả vàng thì lùi mép vùng cỏ ra xa sắc da
    if (a0.h < 114 || a0.h < 124 && a0.c < .05 || purple && a0.h < 126) {
      // cộng lục cho tới sắc lá sạch; cỏ thành rực quá thì bớt vàng kèm theo (thêm lam) để xanh lại mà vẫn dịu
      const cap = Math.max(.064, a0.c * 1.12), see = (g, q) => mean(at, ktSach({ ...r, y: 0, g, u: g * q })); let best = null;
      for (const q of [0, .2, .4, .6, .8]) { const g = 66 * least(1, x => see(66 * x, q).h >= 126), c = see(g, q).c; if (!best || c < best.c) best = { g, u: g * q, c }; if (c <= cap) break; }
      r.g = Math.round(best.g); r.u = Math.round(best.u); if (r.g <= 5) r.g = r.u = 0;
    }
  }
  for (const k in r) r[k] = +r[k].toFixed(3); return r.y || r.g ? r : null;
}
/// o: màu đang thấy (chưa có kỹ thuật này); face: điểm da đang thấy; sky: phần trời.
function ktSolveRuc(o, face) {
  const was = ktSee(o).loud; if (was <= .085) return null; const goal = Math.max(.085, Math.min(was * .76, .108)), f = (k, t) => ktRuc({ k, t, v: 1 }); let k = .24, t = 1;
  while (k < .64 && ktSee(o, f(k, 0)).loud > goal) k += .04;
  const see = t => { const g = f(k, t), s = ktSee(o, g), m = ktFace(face, g, .84); return { clip: s.clip, lo: s.q(.02), hi: s.q(.98), wide: s.q(.85) - s.q(.15), face: m[0], hot: m[1] }; }, a = see(0);
  for (; t > .15; t -= .2) { const b = see(t); if (b.clip <= a.clip + .3 && b.hi <= Math.max(.96, a.hi + .004) && b.lo >= Math.min(a.lo, .2) - .035 && b.wide <= Math.max(a.wide * 1.06, Math.min(a.wide * 1.16, .56)) && b.face <= Math.max(.76, a.face + .004) && b.hot <= a.hot + .02) break; }
  if (t <= .15) t = 0; else while (k < .64 && ktSee(o, f(k, t)).loud > goal * 1.02) k += .04;      // đường cong từng kênh làm màu đậm lên lại một chút
  const r = { k: +k.toFixed(2), t: +t.toFixed(1), v: 1 }; if (face) { const f = ktSee(face, ktRuc(r)), h = Math.atan2(f.b, f.a) * 180 / Math.PI; if (Math.hypot(f.a, f.b) > .03 && h < 56) r.turn = Math.round(7 * Math.min(1, (56 - h) / 9)); }
  const s = ktSkinFix(face, ktRuc(r), true); if (s) r.skin = s; return r;
}
function ktSolveHan(o, face, sky) {
  const s0 = ktSee(o), mid0 = s0.q(.5), grey0 = smooth(.12, .27, s0.q(.02)), h = { ev: clamp((.48 - mid0) * 2.6, 0, .6), temp: 0, tint: 0, sh: 12 - 36 * grey0, blk: .022 + .016 * (1 - grey0), up: 0, nong: sky > .08 ? .4 : 1, air: 0, v: 1 }, mk = x => ktHan({ ...h, ...x });
  // vật gần trung tính (tường, đường, áo xám) là thước đo ám; lá và da có màu thật nên không tính
  let g = []; const blue = []; for (let i = 0; i < s0.n; i++) { const [L, a, b] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); if (Math.hypot(a, b) < .065 && L > .35 && L < .985) (a < .012 && b < Math.min(-.008, a * .6) ? blue : g).push(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); }
  const thin = v => { const r = [], n = v.length / 3, st = Math.max(1, Math.round(n / 1300)); for (let i = 0; i < n; i += st) r.push(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]); return r; }, share = g.length / 3 / s0.n, all = thin(g.concat(blue)), only = blue.length && (sky > .08 || g.length >= blue.length / 3);      // trời, nước xanh nhạt là màu thật; cả ảnh ngả lam mà không có trời thì mới là ám
  const least = (top, ok) => { if (ok(0)) return 0; let lo = 0, hi = top; for (let i = 0; i < 5; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } return hi; };
  if (share + (only ? 0 : blue.length / 3 / s0.n) >= 1 / 40) {       // ám lục còn lại 1/3 như ảnh trong clip, ấm lên rất nhẹ; ảnh không ám lục thì Sắc bằng 0
    g = only ? thin(g) : all; const c0 = ktSee(g), wa = Math.min(0, c0.a) * .33, warm = v => { const b = ktSee(v).b, wb = Math.min(Math.max(b, .012), b + .003); return () => least(16, x => ktSee(v, mk({ temp: x })).b >= wb); }, W = only ? [warm(g), warm(all)] : [warm(g)];
    for (let i = 0; i < 2; i++) { if (c0.a < -.005) h.tint = least(40, x => ktSee(g, mk({ tint: x })).a >= wa); h.temp = Math.min(...W.map(f => f())); }      // ấm lên: lấy mức nhẹ hơn trong hai cách đo
  }
  const goal = Math.max(mid0, Math.min(.63, mid0 + .14)), f0 = ktFace(face, null, .9), lit = Math.max(f0[0] + .005, .8);
  let burn = s0.clip + .6; const over = x => { const f = mk(x), s = ktSee(o, f), m = ktFace(face, f, .9); return s.q(.5) > goal || s.clip > burn || m[0] > lit || m[1] > f0[1] + .015; };
  while (h.ev > 0 && over({})) h.ev = Math.max(0, h.ev - .1); burn = Math.max(s0.clip, ktSee(o, mk({})).clip) + .6;      // chỉ tính phần cháy do bước nâng sáng này gây ra
  while (h.up < .15 && !over({ up: h.up + .015 })) h.up += .015;
  if (ktSee(o, mk({})).q(.98) < .93) for (let k = 1; k > .1; k -= .15) { const f = mk({ air: k }), s = ktSee(o, f), m = ktFace(face, f, .9); if (s.q(.99) <= Math.max(.95, s0.q(.99) + .003) && s.clip <= s0.clip + .5) { if (m[0] <= lit && m[1] <= f0[1] + .015) h.air = k; break; } }
  const s = ktSkinFix(face, mk({})); for (const k in h) h[k] = +h[k].toFixed(3); if (s) h.skin = s; return h;
}
/// Số cho kiểu Trắng hồng, null khi ảnh tối hay trầm quá: kéo trắng là vỡ.
function ktSolveHong(o, face) {
  const s0 = ktSee(o), mid = s0.q(.5), top = s0.q(.98); if (mid <= .3 || top <= .6) return null; const h = { ev: 0, temp: 0, tint: 0, hot: smooth(.84, .95, top), pit: smooth(.34, .14, s0.q(.02)), v: 1 }, mk = x => ktHong({ ...h, ...x }), pale = [];
  // vật gần trung tính và sáng (váy, tường) là thước đo ám vàng; trời xanh nhạt là màu thật nên bỏ ra
  for (let i = 0; i < s0.n; i++) { const [L, a, b] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]), c = Math.hypot(a, b), H = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360; if (c < .075 && L > .6 && L < .99 && !(c > .02 && H >= 190 && H < 290)) pale.push(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); }
  if (pale.length / 3 >= s0.n / 40) { while (h.temp > -30 && ktSee(pale, mk({})).b > -.003) h.temp -= 5; while (h.tint < 16 && ktSee(pale, mk({})).a < -.003) h.tint += 4; }
  const f0 = ktFace(face, null, .9)[0]; while (h.ev < .6) { const f = mk({ ev: h.ev + .1 }), s = ktSee(o, f); if (s.clip > s0.clip + .4 || s.q(.5) > Math.max(.78, mid) || ktFace(face, f, .9)[0] > Math.max(.86, f0)) break; h.ev = +(h.ev + .1).toFixed(1); }
  h.hot = +h.hot.toFixed(3); h.pit = +h.pit.toFixed(3); let s = null;      // nền mát kéo da nhạt đi: đo lại sau mỗi lần trả sắc, tới khi da đủ hồng ấm, không tái
  for (let i = 0; i < 3; i++) { const r = ktSkinFix(face, mk(s ? { skin: s } : {}), false, [38, 44], .8, .05); if (!r) break; s = s ? [s[0], +clamp(s[1] + r[1], -30, 30).toFixed(3), +clamp(s[2] * r[2], .5, 2.2).toFixed(3)] : r; }
  if (s) h.skin = s; return h;
}
/// Tính lại các kỹ thuật đang bật cho trạng thái s trên ảnh đang mở (đổi bộ lọc, dán sang ảnh khác), giữ nguyên độ mạnh đã chọn.
function ktAgain(s, on = s.u.kt || {}) {
  delete s.u.kt; const a = gfinal(s), T = o => { const v = []; for (let i = 0; i < P.n; i += Math.max(1, Math.round(P.n / 4000))) v.push(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); return Float32Array.from(v); }, S1 = skinRef(P);
  let o = smartRender(P, a), face = S1 && smartRender(S1, a), k = {}; const wear = (f, v) => { const r = new Float32Array(v.length); for (let i = 0; i < v.length; i += 3) r.set(f(v[i], v[i + 1], v[i + 2]).map(x => clamp(x)), i); return r; };
  if (on.match?.c && !on.sach) on = { ...on, sach: { v: 1, auto: 1 } };      // mẫu sạch màu thì ảnh nào bẩn cũng làm sạch trước, kể cả khi dán sang ảnh khác
  if (on.sach) { const r = ktSolveSach(o, P.w, P.h, face) || (on.sach.y !== undefined && !on.sach.auto && { y: 0, x: 0, g: 0, u: 0, l: 0, h0: 0, h1: 0, lo: 86, p: 0 }); if (r) { r.v = on.sach.v ?? 1; if (on.sach.auto) r.auto = 1; k.sach = r; const f = ktSach(r); if (f) { o = wear(f, o); face = face && wear(f, face); } } }      // sạch màu trước, rồi mới tới phong cách
  if (on.match?.m0 !== undefined) { const r = ktSolveMatch(o, P.w, P.h, on.match, face); r.v = on.match.v ?? 1; if (on.match.c) r.c = 1; const f = ktMatch(r); k.match = r; if (f) { o = wear(f, o); face = face && wear(f, face); } }
  if (on.ruc) { const r = ktSolveRuc(T(o), face) || (on.ruc.k !== undefined && { k: 0, t: 0 }); if (r) {      // đang bật mà bộ lọc mới không rực thì nghỉ, không tắt hẳn
    r.v = on.ruc.v ?? 1; k.ruc = r; const f = ktRuc(r); o = wear(f, o); face = face && wear(f, face); } }
  if (on.han) { k.han = ktSolveHan(T(o), face, ktSky(o, P.w, P.h)); k.han.v = on.han.v ?? 1; }
  if (on.hong) { const r = ktSolveHong(T(o), face); if (r || on.hong.ev !== undefined) { k.hong = r || { ev: 0, temp: 0, tint: 0, hot: 0, pit: 0 }; k.hong.v = on.hong.v ?? 1; } }      // đang bật mà bộ lọc mới không hợp thì giữ mức nền, không tắt hẳn
  if (Object.keys(k).length) s.u.kt = k; ktDone = ktSig(s); return k;
}
let ktDone = ""; const ktSig = s => fkey(s) + JSON.stringify(s.u.kt, (k, v) => k === "v" ? 0 : v);      // số đo gần nhất là của bộ lọc nào
/// Vừa đổi bộ lọc bằng lời thì đo lại ngay.
const ktFit = (s, s0) => { if (s.u.kt && fkey(s) !== fkey(s0)) ktAgain(s); return s; };
if (typeof module !== "undefined") module.exports = { ktFn, ktSach, ktSolveSach, ktMatch, ktPrint, ktSolveMatch, ktRuc, ktHan, ktSolveRuc, ktSolveHan, ktSky, ktSee };

// ——— Nút ———
/// Đang bật và có việc để làm: ảnh này đã sạch (hay không rực) thì nút vẫn sáng để đổi bộ lọc còn dùng, nhưng không hiện thanh kéo vô tác dụng.
const ktLive = n => { const q = st.u.kt?.[n]; return !!q && !(n === "sach" && !q.y && !q.g) && !(n === "ruc" && !q.k && !q.t); };
const ktSlide = n => slider(KTS[n][0], () => st.u.kt?.[n]?.v ?? 1, v => { if (st.u.kt?.[n]) { const { auto, ...q } = st.u.kt[n]; st.u.kt[n] = { ...q, v }; } draw(); }, 0, 1.5, .01, null, v => Math.round(v * 100) + "%");      // tự kéo rồi thì là của người dùng, không tắt theo Khớp màu nữa
const KTS = { match: ["Khớp màu", "", '<path d="M14.500 6l3.500 3.500M12.800 7.700l3.500 3.500M15.600 4.900a2.100 2.100 0 013 0l.5.5a2.100 2.100 0 010 3l-2.300 2.300-3.500-3.500z"/><path d="M13 9.300l-7.500 7.500-1 3.700 3.700-1 7.500-7.500"/>'], sach: ["Màu sạch", "Màu ảnh này đã sạch", '<path d="M12 3.500s6 6.200 6 10.500a6 6 0 01-12 0c0-4.300 6-10.500 6-10.500z"/><path d="M9.300 14.400l2 2 3.500-4"/>'], ruc: ["Dịu màu", "Màu ảnh này không quá rực", '<path d="M12 3.500s6 6.200 6 10.500a6 6 0 01-12 0c0-4.300 6-10.500 6-10.500z"/><path d="M12 9v11"/>'], han: ["Hàn ấm", "", '<circle cx="12" cy="13" r="4"/><path d="M12 4v2M4 13h2M18 13h2M6.300 7.300l1.400 1.400M17.700 7.300l-1.400 1.400M4 20h16"/>'], hong: ["Trắng hồng", "Ảnh này không hợp kiểu này", '<circle cx="12" cy="12" r="2.200"/><path d="M12 9.800c-2.600-2-2.400-5.800 0-5.800s2.600 3.800 0 5.800M14.100 11.300c.8-3.200 4.400-4.200 5.200-1.900s-2.700 3.600-5.200 1.900M13.300 13.800c3.300-.3 5.500 2.700 3.600 4.200s-4.500-1.100-3.600-4.200M10.700 13.800c.9 3.100-1.700 5.700-3.600 4.200s.3-4.500 3.600-4.200M9.900 11.300c-2.500 1.700-6 .4-5.200-1.900s4.400-1.300 5.200 1.900"/>'] };
const ktOne = (w, k) => { for (const x of { hong: ["han", "match"], han: ["hong", "match"], match: ["han", "hong", "ruc"] }[k] || []) delete w[x]; if (k !== "match" && !w.match && w.sach?.auto) delete w.sach; return w; };      // mỗi lúc một kiểu màu: bật kiểu này thì tắt kiểu kia; riêng Dịu màu bật sau khi khớp thì dịu thêm trên kết quả khớp
/// Ảnh mẫu có trời, cỏ cây sạch màu không: sạch thì ảnh đang mở cũng nên sạch trước khi khớp.
const ktPure = m => { const hue = (a, b) => (Math.atan2(b, a) * 180 / Math.PI + 360) % 360, s = hue(m.m44, m.m45), g = m.m26 + m.m30, l = hue(m.m26 * m.m27 + m.m30 * m.m31, m.m26 * m.m28 + m.m30 * m.m32); return !(m.m43 > .06 && Math.hypot(m.m44, m.m45) > .018 && (s < 224 || s > 285)) && !(g > .08 && l < 112); };
/// Dấu màu của ảnh mẫu, đo ở cỡ nhỏ như ảnh đang mở.
function ktRef(i) { const W = i.naturalWidth || i.width, H = i.naturalHeight || i.height, z = Math.min(1, 150 / Math.max(W, H)), c = canvas(Math.max(8, Math.round(W * z)), Math.max(8, Math.round(H * z))), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(i, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data, o = new Float32Array(c.width * c.height * 3); for (let n = 0; n < o.length / 3; n++) for (let j = 0; j < 3; j++) o[n * 3 + j] = d[n * 4 + j] / 255; return Object.fromEntries(ktPrint(o, c.width, c.height).map((v, n) => ["m" + n, +v.toFixed(4)])); }
/// Khớp ảnh đang mở theo ảnh mẫu `m` (dấu màu). Màu phim đang chọn nhường chỗ, như trong app.
function ktMatchTo(m) {
  if (!S || busy || !m) return false; ktFlush(); const w = ktOne({ ...st.u.kt }, "match"); w.match = { ...m, v: 1 }; if (ktPure(m)) w.match.c = 1; else delete w.match.c; if (w.sach?.auto) delete w.sach; st.look = ""; stepName = "Khớp màu"; ktAgain(st, w); draw(); commit(); panel(true); return true;
}
/// Mở tệp ảnh làm mẫu, kể cả RAF của máy Fuji.
async function ktOpen(f) { const u = URL.createObjectURL(/\.raf$/i.test(f.name) ? (await rafJpeg(f)) || f : f), i = new Image(); try { i.src = u; await i.decode(); return ktRef(i); } finally { URL.revokeObjectURL(u); } }
function ktPick() { const f = el("input"); f.type = "file"; f.accept = "image/*,.raf"; f.onchange = async () => { const x = f.files[0]; if (!x) return; try { if (ktMatchTo(await ktOpen(x))) toast("Đã khớp theo ảnh mẫu"); } catch { toast("Không mở được ảnh này"); } }; f.click(); }
function ktSet(k, on) {
  if (!S || busy) return; if (k === "match" && on) return ktPick(); ktFlush(); const w = { ...st.u.kt }; if (on) ktOne(w, k)[k] = { v: 1 }; else { delete w[k]; if (k === "match" && w.sach?.auto) delete w.sach; if (k === "sach" && w.match?.c) { w.match = { ...w.match }; delete w.match.c; } }
  const r = ktAgain(st, w); if (on && !r[k]) toast(KTS[k][1]); draw(); commit(); panel(true);
}
/// Đổi bộ lọc (chạm, câu lệnh, bảng RAW) thì màu nền khác hẳn: đo lại cho hợp, ghi luôn vào bước lịch sử vừa tạo.
/// Đo sau 30 ms cho nút phản hồi ngay; việc nào cần đúng (bước mới, hoàn tác, lưu ảnh) thì đo xong trước rồi mới làm.
let ktDue = 0, ktGen = 0;
function ktFlush() {
  if (!ktDue) return; clearTimeout(ktDue); ktDue = 0; const h = hist[hi]; if (ktGen !== gen || !h?.u.kt) return;
  const n = copy(h), old = ktSig(h); ktAgain(n); if (typeof LEARN !== "undefined") LEARN.keepSid(h, n); hist[hi] = n; if (ktSig(st) === old) { const v = st.u.kt; delete st.u.kt; st.u.kt = copy(n.u.kt || {}); for (const k in st.u.kt) st.u.kt[k].v = v[k]?.v ?? 1; if (!n.u.kt) delete st.u.kt; }
}
function ktTick() { if (busy || dragging) { ktDue = setTimeout(ktTick, 120); return; } ktFlush(); draw(); keep(); panel(true); }
const commitKt = commit; commit = function () {
  ktFlush(); const was = hist[hi]; commitKt(); if (was && hist[hi] !== was && st.u.kt && fkey(was) !== fkey(st) && ktSig(st) !== ktDone) { ktGen = gen; ktDue = setTimeout(ktTick, 30); }
};
const goKt = go; go = function (d) { ktFlush(); goKt(d); };
function ktRow() {
  const r = el("div", "row cvr"); r.append(el("span", "", L("Tự động")));
  for (const k in KTS) { const on = !!st.u.kt?.[k], b = el("button", "chip" + (on ? " on" : ""), `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${KTS[k][2]}</svg>` + L(KTS[k][0])); b.setAttribute("aria-pressed", on); b.onclick = () => ktSet(k, !on); r.append(b); } return r;
}
const panelKt = panel; panel = function (k) {
  panelKt(k); if (tab !== "color" || !S) return; const b = $("#body"); b.prepend(ktRow());
  for (const n in KTS) if (ktLive(n)) b.append(ktSlide(n)); fit();
};
