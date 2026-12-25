// Hai kỹ thuật học từ clip (23/12/2026), cùng công thức với HauKy.swift của app. Đo trên từng ảnh rồi mới đặt số.
//   ruc "Dịu màu": 1) màu càng gắt càng bớt nhiều, màu nhạt đứng yên  2) chỉnh lại sáng tối cho hết xám.
//   han "Hàn ấm":  1) ấm nhẹ, khử ám xanh lá  2) gom bóng, làm mềm  3) đường cong đen mềm, giữa sáng, tối hơi lạnh  4) lá dịu  5) tách tông  6) giữ màu da  7) hạt mịn.
// Kết quả nằm trong st.u.kt nên hoàn tác, sao chép, lưu ảnh đều đi theo. v = độ mạnh, 1 là đúng mức đo được.

// ——— Công thức (vào/ra sRGB 0…1), ghép vào cuối bảng màu ———
function ktCurve(p) {                  // đường cong Hermite như Layers.spline của app, bảng 1025 mức
  const n = p.length, d = [], m = Array(n).fill(0), T = new Float64Array(1025); for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / Math.max(1e-6, p[i + 1][0] - p[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2; for (let i = 0; i < n - 1; i++) if (d[i] === 0) m[i] = m[i + 1] = 0;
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
const ktFn = k => ktChain([k.ruc && k.ruc.v > .01 && ktRuc(k.ruc), k.han && k.han.v > .01 && ktHan(k.han), k.hong && k.hong.v > .01 && ktHong(k.hong)]);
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
function ktSky(o, w, h) {
  const n = w * h, L = new Float32Array(n), e = new Float32Array(n), on = new Uint8Array(n), todo = []; for (let i = 0; i < n; i++) L[i] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2])[0];
  for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const u = i % w + x, v = (i / w | 0) + y; if (u < 1 || v < 1 || u >= w || v >= h) continue; const j = v * w + u; s += Math.max(Math.abs(L[j] - L[j - 1]), Math.abs(L[j] - L[j - w])); k++; } e[i] = k ? s / k : 1; }
  const seed = []; for (let i = 0; i < Math.max(1, h / 6 | 0) * w; i++) if (L[i] > .6 && e[i] < .03) seed.push(i); if (seed.length <= n / 400) return 0;
  const floor = Math.max(.6, seed.map(i => L[i]).sort((a, b) => a - b)[seed.length * .7 | 0] - .13); let c = 0; for (const i of seed) if (L[i] > floor) { on[i] = 1; todo.push(i); }
  while (todo.length) { const i = todo.pop(), u = i % w; c++; for (const j of [u ? i - 1 : -1, u < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !on[j] && L[j] > floor && e[j] < .03) { on[j] = 1; todo.push(j); } } return c / n;
}
/// Sắc da sau khi chỉnh lệch dải đẹp thì trả về: sắc 40…45 (không ngả vàng), đủ đậm mà không gắt. `only`: chỉ sửa khi lệch hẳn.
function ktSkinFix(face, f, only, to = [40, 45], go = .8, low = 0) {
  if (!face) return null; const s = ktSee(face, f), c = Math.hypot(s.a, s.b), h = Math.atan2(s.b, s.a) * 180 / Math.PI; if (c < .012 || h < -40 || h > 110 || only && c >= .036 && c <= .1 && h >= 32 && h <= 64) return null;
  const dh = (clamp(h, ...to) - h) * go, k = c + (clamp(c, low || (s.mean > .76 ? .046 : .044), .064) - c) * .7; return Math.abs(dh) < .8 && Math.abs(k / c - 1) < .04 ? null : [h, dh, k / c].map(v => +v.toFixed(3));
}

// ——— Tìm số cho ảnh đang mở ———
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
  if (on.ruc) { const r = ktSolveRuc(T(o), face) || (on.ruc.k !== undefined && { k: 0, t: 0 }); if (r) {      // đang bật mà bộ lọc mới không rực thì nghỉ, không tắt hẳn
    r.v = on.ruc.v ?? 1; k.ruc = r; const f = ktRuc(r); o = wear(f, o); face = face && wear(f, face); } }
  if (on.han) { k.han = ktSolveHan(T(o), face, ktSky(o, P.w, P.h)); k.han.v = on.han.v ?? 1; }
  if (on.hong) { const r = ktSolveHong(T(o), face); if (r || on.hong.ev !== undefined) { k.hong = r || { ev: 0, temp: 0, tint: 0, hot: 0, pit: 0 }; k.hong.v = on.hong.v ?? 1; } }      // đang bật mà bộ lọc mới không hợp thì giữ mức nền, không tắt hẳn
  if (Object.keys(k).length) s.u.kt = k; ktDone = ktSig(s); return k;
}
let ktDone = ""; const ktSig = s => fkey(s) + JSON.stringify(s.u.kt, (k, v) => k === "v" ? 0 : v);      // số đo gần nhất là của bộ lọc nào
/// Vừa đổi bộ lọc bằng lời thì đo lại ngay.
const ktFit = (s, s0) => { if (s.u.kt && fkey(s) !== fkey(s0)) ktAgain(s); return s; };
if (typeof module !== "undefined") module.exports = { ktFn, ktRuc, ktHan, ktSolveRuc, ktSolveHan, ktSky, ktSee };

// ——— Nút ———
const KTS = { ruc: ["Dịu màu", "Màu ảnh này không quá rực", '<path d="M12 3.500s6 6.200 6 10.500a6 6 0 01-12 0c0-4.300 6-10.500 6-10.500z"/><path d="M12 9v11"/>'], han: ["Hàn ấm", "", '<circle cx="12" cy="13" r="4"/><path d="M12 4v2M4 13h2M18 13h2M6.300 7.300l1.400 1.400M17.700 7.300l-1.400 1.400M4 20h16"/>'], hong: ["Trắng hồng", "Ảnh này không hợp kiểu này", '<circle cx="12" cy="12" r="2.200"/><path d="M12 9.800c-2.600-2-2.400-5.800 0-5.800s2.600 3.800 0 5.800M14.100 11.300c.8-3.200 4.400-4.200 5.200-1.900s-2.700 3.600-5.200 1.900M13.300 13.800c3.300-.3 5.500 2.700 3.600 4.200s-4.500-1.100-3.600-4.200M10.700 13.800c.9 3.100-1.700 5.700-3.600 4.200s.3-4.500 3.600-4.200M9.900 11.300c-2.500 1.700-6 .4-5.200-1.900s4.400-1.300 5.200 1.900"/>'] };
const ktOne = (w, k) => { if (k === "hong") delete w.han; else if (k === "han") delete w.hong; return w; };      // hai kiểu màu ngược nhau: bật kiểu này thì tắt kiểu kia
function ktSet(k, on) {
  if (!S || busy) return; ktFlush(); const w = { ...st.u.kt }; if (on) ktOne(w, k)[k] = { v: 1 }; else delete w[k];
  const r = ktAgain(st, w); if (on && !r[k]) toast(KTS[k][1]); draw(); commit(); panel(true);
}
/// Đổi bộ lọc (chạm, câu lệnh, bảng RAW) thì màu nền khác hẳn: đo lại cho hợp, ghi luôn vào bước lịch sử vừa tạo.
/// Đo sau 30 ms cho nút phản hồi ngay; việc nào cần đúng (bước mới, hoàn tác, lưu ảnh) thì đo xong trước rồi mới làm.
let ktDue = 0, ktGen = 0;
function ktFlush() {
  if (!ktDue) return; clearTimeout(ktDue); ktDue = 0; const h = hist[hi]; if (ktGen !== gen || !h?.u.kt) return;
  const n = copy(h), old = ktSig(h); ktAgain(n); hist[hi] = n; if (ktSig(st) === old) { const v = st.u.kt; delete st.u.kt; st.u.kt = copy(n.u.kt || {}); for (const k in st.u.kt) st.u.kt[k].v = v[k]?.v ?? 1; if (!n.u.kt) delete st.u.kt; }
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
  for (const n in KTS) if (st.u.kt?.[n]) b.append(slider(KTS[n][0], () => st.u.kt?.[n]?.v ?? 1, v => { if (st.u.kt?.[n]) st.u.kt[n] = { ...st.u.kt[n], v }; draw(); }, 0, 1.5, .01, null, v => Math.round(v * 100) + "%")); fit();
};
