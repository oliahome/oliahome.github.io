// Đọc tông: mức đen/giữa/trắng, 2–3 tông chính, đường cong tự động. Cùng cách tính với app (ToneRead.swift, Palette.swift).
// Mốc đo từ khoảng 1.000 ảnh kiểu Fuji và 139 bài Lightroom Community.
function toneRead(d) {
  const n = d.length / 4, H = new Uint32Array(256); for (let i = 0; i < d.length; i += 4) H[54 * d[i] + 183 * d[i + 1] + 19 * d[i + 2] >> 8]++;
  const q = p => { let a = 0; const t = p * n; for (let v = 0; v < 256; v++) if ((a += H[v]) > t) return v / 255; return 1; }; return { p1: q(.01), p5: q(.05), p50: q(.5), p99: q(.99), z: histRead(H) };
}
/// Biểu đồ theo năm vùng như Lightroom, mỗi vùng ứng với một thanh: Đen, Vùng tối, Phơi sáng, Vùng sáng, Trắng (HistRead của app).
/// u: dồn hai đầu, giữa lõm = tương phản cao. hill: dồn giữa, hai đầu trống = tương phản thấp.
function histRead(H) {
  const E = [.1, .3, .7, .9], s = [0, 0, 0, 0, 0]; let n = 0; H.forEach((c, i) => { const y = (i + .5) / H.length, k = E.findIndex(e => y < e); s[k < 0 ? 4 : k] += c; n += c; }); const S = s.map(v => v / Math.max(1, n));
  return { share: S, u: smooth(.22, .38, Math.min(S[0] + S[1], S[3] + S[4])) * smooth(.42, .24, S[2]), hill: smooth(.62, .84, S[2]) * smooth(.07, .01, S[0] + S[4]) };
}
function toneCurve(t, deep) {
  if (t.p99 - t.p1 <= .15) return null;
  const go = (v, lo, hi, cap) => v + clamp((clamp(v, lo, hi) - v) * .6, -cap, cap), b = deep ? go(t.p1, .02, .035, .05) : go(t.p1, .03, .1, .05), w = t.p99 > .985 ? t.p99 - .03 : go(t.p99, .9, .96, .07), m = deep ? go(t.p50, .26, .4, .05) : go(t.p50, .44, .6, .1), P = [];
  for (const p of [[t.p1, b], [t.p50, m], [t.p99, w]]) { const l = P[P.length - 1]; if (p[0] > .03 && p[0] < .97 && !(l && (p[0] - l[0] < .08 || p[1] - l[1] < .03))) P.push(p); }
  return [[0, t.p1 <= .03 ? clamp(b - t.p1, 0, .05) : 0], ...P, [1, t.p99 >= .97 ? Math.max(.97, 1 - (t.p99 - w)) : 1]].map(p => p.map(v => Math.round(v * 1000) / 1000));
}
/// Bảng 257 mức, luôn đi lên đều (Fritsch–Carlson).
function curveLUT(P) {
  const n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / Math.max(1e-6, P[i + 1][0] - P[i][0]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 / (1 / d[i - 1] + 1 / d[i]);
  for (let i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; } }
  return Float32Array.from({ length: 257 }, (_, k) => { const x = k / 256; let i = 0; while (i < n - 2 && x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = h > 0 ? clamp((x - P[i][0]) / h) : 0, a = t * t, c = a * t; return clamp((2 * c - 3 * a + 1) * P[i][1] + (c - 2 * a + t) * h * m[i] + (3 * a - 2 * c) * P[i + 1][1] + (c - a) * h * m[i + 1]); });
}
function palette(d) {
  const n = d.length / 4, w = new Float64Array(36), A = Array.from({ length: 36 }, () => new Float64Array(7)); let col = 0;
  for (let i = 0; i < d.length; i += 4) {
    const [L, a, b] = oklab(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255), c = Math.hypot(a, b); if (c <= .03) continue; col++;
    const k = Math.min(35, (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 / 10 | 0); w[k] += c; [a * c, b * c, L * c, d[i] * c, d[i + 1] * c, d[i + 2] * c, c * c].forEach((v, j) => A[k][j] += v);
  }
  const sum = w.reduce((a, b) => a + b, 0), T = [], o = { tones: T, gray: 1 - col / n }; if (col <= n / 25 || !sum) return o;
  for (let z = 0; z < 3; z++) {
    let best = 0, at = -1; for (let i = 0; i < 36; i++) { let s = 0; for (let j = -2; j <= 2; j++) s += w[(i + j + 36) % 36]; if (s > best) { best = s; at = i; } } if (at < 0 || best / sum < .1) break;
    const m = j => { let s = 0; for (let k = -2; k <= 2; k++) { const i = (at + k + 36) % 36; if (w[i]) s += A[i][j]; } return s / best; };
    T.push({ h: (Math.atan2(m(1), m(0)) * 180 / Math.PI + 360) % 360, s: best / sum, L: m(2), C: m(6), c: `rgb(${m(3) | 0} ${m(4) | 0} ${m(5) | 0})` }); for (let j = -3; j <= 3; j++) w[(at + j + 36) % 36] = 0;
  } return o;
}
const hgap = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
const hname = h => [[20, "hồng"], [45, "đỏ"], [75, "cam"], [105, "vàng"], [130, "ô liu"], [165, "lục"], [215, "ngọc"], [275, "lam"], [335, "tím"], [361, "hồng"]].find(x => h < x[0])[1];
function pkind(p) {
  const t = p.tones; if (!t.length) return "Gần như không màu"; if (t.length === 1) return "Một tông"; const d = hgap(t[0].h, t[1].h);
  if (t.length === 3) { const g = [d, hgap(t[1].h, t[2].h), hgap(t[0].h, t[2].h)]; if (Math.min(...g) > 85) return "Bộ ba"; if (Math.max(...g) >= 135) return "Tương phản chia nhánh"; }
  return d >= 135 ? "Hai màu tương phản" : d >= 85 ? "Tương phản nhẹ" : "Bổ trợ";
}
function pmatch(cur, ref) {          // từng tông của ảnh mẫu so với ảnh đang chỉnh
  const free = cur.tones.slice(); return ref.tones.map(t => {
    const k = free.map((x, i) => [hgap(x.h, t.h), i]).sort((a, b) => a[0] - b[0])[0]; if (!k || k[0] >= 50) return { t, c: null, o: [L("thiếu tông này")] };
    const c = free.splice(k[1], 1)[0], o = []; let r = t.h - c.h; if (r > 180) r -= 360; if (r < -180) r += 360;
    if (Math.abs(r) > 9) o.push(L("xoay sắc") + " " + (r > 0 ? "+" : "−") + Math.abs(Math.round(r)) + "°"); if (c.C < t.C * .8) o.push(L("tăng độ đậm")); else if (c.C > t.C * 1.25) o.push(L("giảm độ đậm")); if (c.L < t.L - .07) o.push(L("nâng độ sáng")); else if (c.L > t.L + .07) o.push(L("hạ độ sáng")); return { t, c, o };
  });
}
function toneTips(t) {
  const o = []; if (t.p1 < .008 && t.p5 < .03) o.push("Bóng đặc: nâng Đen"); else if (t.p1 > .13) o.push("Thiếu đen nên ảnh mờ: hạ Đen một chút");
  if (t.p50 < .34) o.push("Vùng giữa tối: nâng Phơi sáng hoặc Vùng tối"); else if (t.p50 > .66) o.push("Vùng giữa rất sáng: hạ nhẹ để màu dày hơn"); if (t.p99 > .985) o.push("Trắng sát trần: hạ Vùng sáng"); else if (t.p99 < .8) o.push("Trắng chưa tới nên ảnh xỉn: nâng Trắng"); const z = t.z;
  if (z) {
    if (z.u > .4) o.push("Biểu đồ dồn hai đầu, giữa lõm: tương phản cao, nâng Vùng tối và hạ Vùng sáng"); else if (z.hill > .4) o.push("Biểu đồ dồn giữa, hai đầu trống: tương phản thấp, tăng Tương phản");
    if (t.p99 > .985 && z.share[4] > .2) o.push("Vùng Trắng dồn nhiều: hạ Trắng tới khi nút báo cháy hết đỏ"); if (z.share[0] > .35) o.push("Vùng Đen dồn nhiều: tăng Đen hoặc Vùng tối nếu muốn thấy chi tiết");
  } return o.length ? o : ["Sáng tối cân đối"];
}
if (typeof module !== "undefined") module.exports = { toneRead, toneCurve, curveLUT, palette, pkind, pmatch };
