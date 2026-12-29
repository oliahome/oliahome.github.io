// Xoá vật: cắt vùng quanh vật ở cỡ gốc, dò quầng mép và bóng đổ, thử nhiều bản lấp bằng mảng ảnh thật (ghép nhiều mảng, một mảng nguyên, khớp mảng dẫn, nền trơn rắc hạt thật), bù sáng màu mượt theo đường ghép, chấm độ lộ rồi chọn bản khó thấy nhất.
// Phần tính chỉ dùng mảng số nên chạy được trong worker và trong Node. Ngoài vùng vá và mép ghép, điểm ảnh giữ nguyên.
/// Tô hình vào mặt nạ: đa giác kín, hoặc nét cọ bán kính r (toạ độ theo mặt nạ).
function xRaster(m, w, h, pts, line, r) {
  const n = pts.length;
  if (!line) for (let y = 0; y < h; y++) { const c = y + .5, xs = []; for (let i = 0, j = n - 1; i < n; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > c) !== (b[1] > c)) xs.push(a[0] + (c - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i] - .5)); x < Math.min(w, xs[i + 1] - .5); x++) m[y * w + x] = 1; }
  for (let i = 0; i < (line ? Math.max(1, n - 1) : n); i++) {
    const a = pts[i], b = pts[(i + 1) % n] || a, dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
    for (let y = Math.max(0, Math.floor(Math.min(a[1], b[1]) - r)); y <= Math.min(h - 1, Math.max(a[1], b[1]) + r); y++) for (let x = Math.max(0, Math.floor(Math.min(a[0], b[0]) - r)); x <= Math.min(w - 1, Math.max(a[0], b[0]) + r); x++) { const t = clamp(((x + .5 - a[0]) * dx + (y + .5 - a[1]) * dy) / L2), u = x + .5 - a[0] - dx * t, v = y + .5 - a[1] - dy * t; if (u * u + v * v <= r * r) m[y * w + x] = 1; }
  }
}
/// Khoảng cách (xấp xỉ 3-4) tới mặt nạ, tính bằng điểm ảnh.
function xDist(m, w, h) {
  const d = new Float32Array(w * h); for (let i = 0; i < w * h; i++) d[i] = m[i] ? 0 : 1e9;
  for (let y = 0; y < h; y++) { const r = y * w; for (let x = 0; x < w; x++) { const i = r + x; let v = d[i]; if (x && d[i - 1] + 1 < v) v = d[i - 1] + 1; if (y) { const u = i - w; if (d[u] + 1 < v) v = d[u] + 1; if (x && d[u - 1] + 1.414 < v) v = d[u - 1] + 1.414; if (x < w - 1 && d[u + 1] + 1.414 < v) v = d[u + 1] + 1.414; } d[i] = v; } }
  for (let y = h - 1; y >= 0; y--) { const r = y * w; for (let x = w - 1; x >= 0; x--) { const i = r + x; let v = d[i]; if (x < w - 1 && d[i + 1] + 1 < v) v = d[i + 1] + 1; if (y < h - 1) { const u = i + w; if (d[u] + 1 < v) v = d[u] + 1; if (x && d[u - 1] + 1.414 < v) v = d[u - 1] + 1.414; if (x < w - 1 && d[u + 1] + 1.414 < v) v = d[u + 1] + 1.414; } d[i] = v; } }
  return d;
}
const xLum = (I, n) => { const L = new Float32Array(n); for (let i = 0; i < n; i++) L[i] = .299 * I[i * 3] + .587 * I[i * 3 + 1] + .114 * I[i * 3 + 2]; return L; };
const xMed = a => { if (!a.length) return 0; const s = Float32Array.from(a).sort(); return s[s.length >> 1]; };
const xRand = s => () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
/// Tổng khối có trọng số 4 kênh (xyz nhân trọng số, w là trọng số).
function xBox4(a, w, h, r) {
  const n = w * h, t = new Float32Array(n * 4), o = new Float32Array(n * 4);
  for (let y = 0; y < h; y++) {
    let s0 = 0, s1 = 0, s2 = 0, s3 = 0; const row = y * w;
    for (let x = 0; x < Math.min(w, r); x++) { const k = (row + x) * 4; s0 += a[k]; s1 += a[k + 1]; s2 += a[k + 2]; s3 += a[k + 3]; }
    for (let x = 0; x < w; x++) {
      if (x + r < w) { const k = (row + x + r) * 4; s0 += a[k]; s1 += a[k + 1]; s2 += a[k + 2]; s3 += a[k + 3]; }
      if (x - r - 1 >= 0) { const k = (row + x - r - 1) * 4; s0 -= a[k]; s1 -= a[k + 1]; s2 -= a[k + 2]; s3 -= a[k + 3]; }
      const k = (row + x) * 4; t[k] = s0; t[k + 1] = s1; t[k + 2] = s2; t[k + 3] = s3;
    }
  }
  const s = new Float32Array(w * 4);
  for (let y = 0; y < Math.min(h, r); y++) { const q = y * w * 4; for (let i = 0; i < w * 4; i++) s[i] += t[q + i]; }
  for (let y = 0; y < h; y++) {
    if (y + r < h) { const q = (y + r) * w * 4; for (let i = 0; i < w * 4; i++) s[i] += t[q + i]; }
    if (y - r - 1 >= 0) { const q = (y - r - 1) * w * 4; for (let i = 0; i < w * 4; i++) s[i] -= t[q + i]; }
    o.set(s, y * w * 4);
  }
  return o;
}
/// Co mặt nạ nhị phân đi E điểm theo hình vuông.
function xErode(a, w, h, E) {
  const n = w * h, t = new Uint8Array(n), o = new Uint8Array(n), L = 2 * E + 1;
  for (let y = 0; y < h; y++) {
    let s = 0, row = y * w;
    for (let x = 0; x < Math.min(w, E); x++) s += a[row + x];
    for (let x = 0; x < w; x++) {
      if (x + E < w) s += a[row + x + E];
      if (x - E - 1 >= 0) s -= a[row + x - E - 1];
      t[row + x] = (x >= E && x < w - E && s === L) ? 1 : 0;
    }
  }
  const col = new Int32Array(w);
  for (let y = 0; y < Math.min(h, E); y++) { const q = y * w; for (let x = 0; x < w; x++) col[x] += t[q + x]; }
  for (let y = 0; y < h; y++) {
    if (y + E < h) { const q = (y + E) * w; for (let x = 0; x < w; x++) col[x] += t[q + x]; }
    if (y - E - 1 >= 0) { const q = (y - E - 1) * w; for (let x = 0; x < w; x++) col[x] -= t[q + x]; }
    if (y >= E && y < h - E) { const q = y * w; for (let x = 0; x < w; x++) o[q + x] = col[x] === L ? 1 : 0; }
  }
  return o;
}
/// Nới mặt nạ nhị phân bán kính r.
function xDilate(m, w, h, r) {
  if (r <= 0) return m.slice();
  const n = w * h, t = new Uint8Array(n), o = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    const row = y * w; let last = -1e7;
    for (let x = 0; x < w; x++) { if (m[row + x]) last = x; if (x - last <= r) t[row + x] = 1; }
    last = 1e7;
    for (let x = w - 1; x >= 0; x--) { if (m[row + x]) last = x; if (last - x <= r) t[row + x] = 1; }
  }
  for (let x = 0; x < w; x++) {
    let last = -1e7;
    for (let y = 0; y < h; y++) { if (t[y * w + x]) last = y; if (y - last <= r) o[y * w + x] = 1; }
    last = 1e7;
    for (let y = h - 1; y >= 0; y--) { if (t[y * w + x]) last = y; if (last - y <= r) o[y * w + x] = 1; }
  }
  return o;
}
/// Lấp chỗ chưa biết bằng màng trơn (Laplace): tháp ảnh làm nền rồi lặp cho liền với vành.
function xMembrane(v, known, w, h) {
  if (w > 3 && h > 3) {
    const W = w + 1 >> 1, H = h + 1 >> 1, cv = new Float32Array(W * H * 3), ck = new Uint8Array(W * H), cnt = new Uint8Array(W * H); let miss = false;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!known[i]) continue; const j = (y >> 1) * W + (x >> 1); cnt[j]++; ck[j] = 1; cv[j * 3] += v[i * 3]; cv[j * 3 + 1] += v[i * 3 + 1]; cv[j * 3 + 2] += v[i * 3 + 2]; }
    for (let j = 0; j < W * H; j++) if (cnt[j]) { const inv = 1 / cnt[j]; cv[j * 3] *= inv; cv[j * 3 + 1] *= inv; cv[j * 3 + 2] *= inv; } else miss = true;
    if (miss) xMembrane(cv, ck, W, H);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (known[i]) continue; const fx = clamp((x - .5) / 2, 0, W - 1), fy = clamp((y - .5) / 2, 0, H - 1), a = fx | 0, b = fy | 0, u = fx - a, t = fy - b, a1 = Math.min(W - 1, a + 1), b1 = Math.min(H - 1, b + 1), p0 = (b * W + a) * 3, p1 = (b * W + a1) * 3, p2 = (b1 * W + a) * 3, p3 = (b1 * W + a1) * 3, w0 = (1 - u) * (1 - t), w1 = u * (1 - t), w2 = (1 - u) * t, w3 = u * t; v[i * 3] = cv[p0] * w0 + cv[p1] * w1 + cv[p2] * w2 + cv[p3] * w3; v[i * 3 + 1] = cv[p0 + 1] * w0 + cv[p1 + 1] * w1 + cv[p2 + 1] * w2 + cv[p3 + 1] * w3; v[i * 3 + 2] = cv[p0 + 2] * w0 + cv[p1 + 2] * w1 + cv[p2 + 2] * w2 + cv[p3 + 2] * w3; }
  }
  const U = []; for (let i = 0; i < w * h; i++) if (!known[i]) U.push(i);
  for (let it = 0; it < 28; it++) for (let k = 0; k < U.length; k++) { const i = U[k], x = i % w, a = (x ? i - 1 : i + 1) * 3, b = (x < w - 1 ? i + 1 : i - 1) * 3, c0 = (i >= w ? i - w : i + w) * 3, d = (i + w < w * h ? i + w : i - w) * 3, p = i * 3; v[p] += 1.45 * ((v[a] + v[b] + v[c0] + v[d]) * .25 - v[p]); v[p + 1] += 1.45 * ((v[a + 1] + v[b + 1] + v[c0 + 1] + v[d + 1]) * .25 - v[p + 1]); v[p + 2] += 1.45 * ((v[a + 2] + v[b + 2] + v[c0 + 2] + v[d + 2]) * .25 - v[p + 2]); }
}
/// Thu nhỏ ảnh và mặt nạ (trung bình khối; nếu clean, khối lẫn nền và vật chỉ lấy phần nền).
function xShrink(I, M, w, h, f, clean = false) {
  const W = Math.max(8, Math.round(w * f)), H = Math.max(8, Math.round(h * f)), im = new Float32Array(W * H * 3), m = new Uint8Array(W * H), n = new Float32Array(W * H), nc = clean ? new Float32Array(W * H) : null, ic = clean ? new Float32Array(W * H * 3) : null;
  for (let y = 0; y < h; y++) { const Y = Math.min(H - 1, y * H / h | 0) * W; for (let x = 0; x < w; x++) { const i = y * w + x, j = Y + Math.min(W - 1, x * W / w | 0); if (M[i]) m[j] = 1; n[j]++; im[j * 3] += I[i * 3]; im[j * 3 + 1] += I[i * 3 + 1]; im[j * 3 + 2] += I[i * 3 + 2]; if (clean && !M[i]) { nc[j]++; ic[j * 3] += I[i * 3]; ic[j * 3 + 1] += I[i * 3 + 1]; ic[j * 3 + 2] += I[i * 3 + 2]; } } }
  for (let j = 0; j < W * H; j++) { const useC = clean && nc[j] > 0, d = 1 / ((useC ? nc[j] : n[j]) || 1), src = useC ? ic : im; im[j * 3] = src[j * 3] * d; im[j * 3 + 1] = src[j * 3 + 1] * d; im[j * 3 + 2] = src[j * 3 + 2] * d; }
  return { im, m, W, H };
}
/// Trung bình khối bán kính r, bỏ qua chỗ bị che (skip). Trả RGB; chỗ không có điểm nào thì k = 0.
function xBlur(I, skip, w, h, r) {
  const n = w * h, T = new Float32Array(n * 4), o = new Float32Array(n * 3), k = new Uint8Array(n), C = new Float32Array(w * 4);
  for (let y = 0; y < h; y++) {
    let a = 0, b = 0, c = 0, m = 0; const q = y * w;
    for (let x = 0; x < Math.min(r, w); x++) { const i = q + x; if (!skip || !skip[i]) { a += I[i * 3]; b += I[i * 3 + 1]; c += I[i * 3 + 2]; m++; } }
    for (let x = 0; x < w; x++) {
      if (x + r < w) { const i = q + x + r; if (!skip || !skip[i]) { a += I[i * 3]; b += I[i * 3 + 1]; c += I[i * 3 + 2]; m++; } }
      if (x - r - 1 >= 0) { const i = q + x - r - 1; if (!skip || !skip[i]) { a -= I[i * 3]; b -= I[i * 3 + 1]; c -= I[i * 3 + 2]; m--; } }
      const j = (q + x) * 4; T[j] = a; T[j + 1] = b; T[j + 2] = c; T[j + 3] = m;
    }
  }
  for (let y = 0; y < Math.min(r, h); y++) { const q = y * w * 4; for (let x = 0; x < w * 4; x++) C[x] += T[q + x]; }
  for (let y = 0; y < h; y++) {
    if (y + r < h) { const q = (y + r) * w * 4; for (let x = 0; x < w * 4; x++) C[x] += T[q + x]; }
    if (y - r - 1 >= 0) { const q = (y - r - 1) * w * 4; for (let x = 0; x < w * 4; x++) C[x] -= T[q + x]; }
    for (let x = 0; x < w; x++) { const m = C[x * 4 + 3]; if (m < .5) continue; const i = y * w + x; k[i] = 1; o[i * 3] = C[x * 4] / m; o[i * 3 + 1] = C[x * 4 + 1] / m; o[i * 3 + 2] = C[x * 4 + 2] / m; }
  }
  return { o, k };
}
/// Khung làm việc quanh vật (như EraseFuse.job): vật sát mép nới bù về phía còn ảnh, giới hạn diện tích cho nhẹ bộ nhớ 40 MP.
function xBox(SW, SH, it) {
  const P = it.poly || it.line, big = Math.max(SW, SH), g = it.line ? Math.max(big * .0035, (it.width || 0) * big * .75) : 0, xs = P.map(p => p[0] * SW), ys = P.map(p => p[1] * SH);
  const a = Math.min(...xs) - g, b = Math.max(...xs) + g, c = Math.min(...ys) - g, d = Math.max(...ys) + g, bw = b - a, bh = d - c, size = Math.max(bw, bh), thin = Math.min(bw, bh);
  const span = (s, e, n, p) => { let l = s - p, r = e + p; if (l < 0) { r += Math.min(-l, p * .7); l = 0; } if (r > n) { l = Math.max(0, l - Math.min(r - n, p * .7)); r = n; } const x0 = Math.floor(clamp(l, 0, n - 1)); return [x0, Math.ceil(clamp(r, x0 + 1, n))]; };
  let pad = Math.min(Math.max(256, size * .85, thin * 1.2), big * .5), [x0, x1] = span(a, b, SW, pad), [y0, y1] = span(c, d, SH, pad);
  while ((x1 - x0) * (y1 - y0) > 6_800_000 && pad > size * .30) { pad *= .9; [x0, x1] = span(a, b, SW, pad); [y0, y1] = span(c, d, SH, pad); }
  return { x0, y0, x1, y1, g, size };
}
/// Thu khung RGBA về cỡ làm việc (trung bình khối), trả RGB số thực.
function xDown(F, cw, ch, w, h) {
  const o = new Float32Array(w * h * 3); if (cw === w && ch === h) { for (let i = 0; i < w * h; i++) { o[i * 3] = F[i * 4]; o[i * 3 + 1] = F[i * 4 + 1]; o[i * 3 + 2] = F[i * 4 + 2]; } return o; }
  const n = new Float32Array(w * h), st = Math.max(1, Math.floor(cw / w / 3));
  for (let y = 0; y < ch; y += st) { const r = Math.min(h - 1, y * h / ch | 0) * w; for (let x = 0; x < cw; x += st) { const j = r + Math.min(w - 1, x * w / cw | 0), i = (y * cw + x) * 4; n[j]++; o[j * 3] += F[i]; o[j * 3 + 1] += F[i + 1]; o[j * 3 + 2] += F[i + 2]; } }
  for (let j = 0; j < w * h; j++) { const inv = 1 / (n[j] || 1); o[j * 3] *= inv; o[j * 3 + 1] *= inv; o[j * 3 + 2] *= inv; }
  return o;
}
// ——— Hình vùng xoá: quầng mép + bóng đổ dính vật (EraseFuse.shape & shade) ———
function xShape(I, core, ban, w, h, scaleToOrig, doShadow = true) {
  const f = Math.min(1, 200 / Math.max(w, h)), sw = Math.max(16, Math.round(w * f)), sh = Math.max(16, Math.round(h * f)), n = sw * sh;
  const sI = f < .99 ? xShrink(I, core, w, h, f, false).im : I, m0 = new Uint8Array(n), bn = new Uint8Array(n);
  if (f < .99) {
    for (let y = 0; y < h; y++) { const Y = Math.min(sh - 1, y * sh / h | 0) * sw; for (let x = 0; x < w; x++) { const i = y * w + x, j = Y + Math.min(sw - 1, x * sw / w | 0); if (core[i]) m0[j] = 1; if (ban[i]) bn[j] = 1; } }
  } else { m0.set(core); bn.set(ban); }
  const long = Math.max(sw, sh), D = Math.max(2, Math.min(3, long / 80 | 0)); let own = 0; for (let i = 0; i < n; i++) own += m0[i]; if (!own) return 0;
  let oy0 = 0; for (let i = 0; i < n; i++) if (m0[i]) oy0 += i / sw | 0; oy0 /= own; const own0 = own;
  // 1. quầng mép: điểm sát vật giống màu vật hơn giống nền xa (giới hạn bán kính nhỏ để không lan ra ngoài vùng vá)
  const d0 = xDist(m0, sw, sh), m = m0.slice(), a4 = new Float32Array(n * 4), b4 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const r = sI[i * 3], g = sI[i * 3 + 1], b = sI[i * 3 + 2], k = i * 4;
    if (m0[i]) { b4[k] = r; b4[k + 1] = g; b4[k + 2] = b; b4[k + 3] = 1; }
    else if (d0[i] > D && d0[i] <= D * 3 && !bn[i]) { a4[k] = r; a4[k + 1] = g; a4[k + 2] = b; a4[k + 3] = 1; }
  }
  const B0 = xBox4(a4, sw, sh, D * 2), O0 = xBox4(b4, sw, sh, D), e4 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const k = i * 4; if (a4[k + 3] > 0 && B0[k + 3] > .5) { const q0 = B0[k] / B0[k + 3], q1 = B0[k + 1] / B0[k + 3], q2 = B0[k + 2] / B0[k + 3], dr = sI[i * 3] - q0, dg = sI[i * 3 + 1] - q1, db = sI[i * 3 + 2] - q2; e4[k] = dr * dr + dg * dg + db * db; e4[k + 3] = 1; } }
  const S0 = xBox4(e4, sw, sh, D * 2), seen0 = m0.slice(), st0 = new Int32Array(n); let sp0 = 0; const addH = [];
  for (let i = 0; i < n; i++) if (m0[i]) st0[sp0++] = i;
  while (sp0) {
    const i = st0[--sp0], x = i % sw, y = i / sw | 0;
    for (let dir = 0; dir < 4; dir++) {
      const u = x + (dir === 0) - (dir === 1), v = y + (dir === 2) - (dir === 3); if (u < 0 || v < 0 || u >= sw || v >= sh) continue;
      const j = v * sw + u, k = j * 4; if (seen0[j] || bn[j] || d0[j] <= 0 || d0[j] > D || B0[k + 3] <= .5 || O0[k + 3] <= .5) continue;
      const r = sI[j * 3], g = sI[j * 3 + 1], b = sI[j * 3 + 2], q0 = B0[k] / B0[k + 3], q1 = B0[k + 1] / B0[k + 3], q2 = B0[k + 2] / B0[k + 3], o0 = O0[k] / O0[k + 3], o1 = O0[k + 1] / O0[k + 3], o2 = O0[k + 2] / O0[k + 3];
      const dn = Math.hypot(r - q0, g - q1, b - q2), du = Math.hypot(r - o0, g - o1, b - o2), sd0 = S0[k + 3] > .5 ? Math.sqrt(S0[k] / S0[k + 3]) : 30;
      if (dn > Math.max(14, 2.2 * sd0) && du < dn * .9) { seen0[j] = 1; addH.push(j); st0[sp0++] = j; }
    }
  }
  let bandN = 0; for (let i = 0; i < n; i++) if (d0[i] > 0 && d0[i] <= D) bandN++;
  if (addH.length * 2 < bandN) for (let i = 0; i < addH.length; i++) m[addH[i]] = 1;
  // 2. bóng đổ dính vật (EraseFuse.shade + nhánh trung bình cho nền hoạ tiết đều như cỏ, lưới pin)
  let shadeCnt = 0;
  if (doShadow) {
    const lum = (r, g, b) => .3 * r + .59 * g + .11 * b, d1 = xDist(m, sw, sh);
    let rim = 0, bx0 = sw, by0 = sh, bx1 = 0, by1 = 0; own = 0;
    for (let i = 0; i < n; i++) { if (m[i]) { own++; const x = i % sw, y = i / sw | 0; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; } else if (d1[i] <= 1.5) rim++; }
    const objSize = Math.max(bx1 - bx0 + 1, by1 - by0 + 1);
    if (objSize >= 8) {
      const c4 = new Float32Array(n * 4), far4 = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) if (!m[i] && !bn[i]) { const k = i * 4; c4[k] = sI[i * 3]; c4[k + 1] = sI[i * 3 + 1]; c4[k + 2] = sI[i * 3 + 2]; c4[k + 3] = 1; if (d1[i] > 2) { far4[k] = c4[k]; far4[k + 1] = c4[k + 1]; far4[k + 2] = c4[k + 2]; far4[k + 3] = 1; } }
      let ratio = null, tone = null, sd = 9, bestR = 2;
      const evalRef = (P, Bref, z) => {
        const a = new Float32Array(n).fill(1), b = new Float32Array(n).fill(1), rel = new Float32Array(n >> 2); let rn = 0;
        for (let i = 0; i < n; i++) if (!m[i]) {
          const k = i * 4; if (P[k + 3] <= .5 || Bref[k + 3] <= .5) continue;
          const px = P[k] / P[k + 3], py = P[k + 1] / P[k + 3], pz = P[k + 2] / P[k + 3], qx = Bref[k] / Bref[k + 3], qy = Bref[k + 1] / Bref[k + 3], qz = Bref[k + 2] / Bref[k + 3], lq = lum(qx, qy, qz);
          if (lq <= 6) continue; const lp = lum(px, py, pz), e = lp / lq, lpm = Math.max(1, lp);
          a[i] = e; b[i] = Math.max(Math.abs(px / lpm - qx / lq), Math.abs(py / lpm - qy / lq), Math.abs(pz / lpm - qz / lq)) / Math.max(1, Math.max(qx, qy, qz) / lq);
          if (d1[i] > 5 && e > .68 && e < 1.45 && (i & 3) === 0 && rn < rel.length) rel[rn++] = e;
        }
        if (rn <= 40) return 9;
        const rSub = rel.subarray(0, rn); rSub.sort(); const mid = rSub[rn >> 1];
        for (let i = 0; i < rn; i++) rSub[i] = Math.abs(rSub[i] / mid - 1); rSub.sort(); const v = rSub[rn >> 1] * 1.48;
        if (v < sd * .85) { for (let i = 0; i < n; i++) if (a[i] !== 1) a[i] /= mid; ratio = a; tone = b; sd = v; bestR = z; }
        return v;
      };
      for (const R of [Math.max(14, long / 6 | 0), Math.max(10, long / 11 | 0)]) {
        const B1 = xBox4(far4, sw, sh, R);
        for (const z of [2, 4, 7]) {
          const P = xBox4(c4, sw, sh, z), lit = far4.slice();
          for (let i = 0; i < n; i++) { const k = i * 4; if (far4[k + 3] > 0 && P[k + 3] > .5 && B1[k + 3] > .5 && lum(P[k], P[k + 1], P[k + 2]) / P[k + 3] < lum(B1[k], B1[k + 1], B1[k + 2]) / B1[k + 3] * .97) { lit[k] = lit[k + 1] = lit[k + 2] = lit[k + 3] = 0; } }
          evalRef(P, xBox4(lit, sw, sh, R), z); if (sd < .035) break;
        }
        if (sd < .035) break;
      }
      if (sd > .10) { const R = Math.max(18, long / 4 | 0), B1 = xBox4(far4, sw, sh, R); for (const z of [5, 8]) { evalRef(xBox4(c4, sw, sh, z), B1, z); if (sd <= .14) break; } }
      if (ratio && sd <= .16) {
        const top = 1 - Math.max(.07, 1.6 * sd), E = 2, bands = [], maxDist = objSize * 1.15;
        for (let lo = .25; lo <= .701; lo += .075) bands.push([lo, Math.min(top, lo + .26)]);
        for (const lo of [.2, .35, .5, .65, .8]) bands.push([lo, top]);
        let best = null, good = 0, bestInner = 1;
        const rimList = []; for (let i = 0; i < n; i++) if (!m[i] && d1[i] <= 1.5) rimList.push(i);
        const rx0 = Math.max(0, bx0 - Math.ceil(maxDist) - 4), rx1 = Math.min(sw - 1, bx1 + Math.ceil(maxDist) + 4), ry0 = Math.max(0, by0 - Math.ceil(maxDist) - 4), ry1 = Math.min(sh - 1, by1 + Math.ceil(maxDist) + 4);
        const rw = rx1 - rx0 + 1, rh = ry1 - ry0 + 1;
        const band = new Uint8Array(n), comb = new Uint8Array(rw * rh), st = new Int32Array(n), got = new Uint8Array(n), seen = new Uint8Array(n);
        for (const [lo, hi] of bands) {
          if (hi - lo < .05) continue;
          band.fill(0);
          for (let y = ry0; y <= ry1; y++) { const row = y * sw, r2 = (y - ry0) * rw; for (let x = rx0; x <= rx1; x++) { const i = row + x, on = !bn[i] && ratio[i] > lo && ratio[i] < hi && tone[i] < .24 ? 1 : 0; band[i] = on; comb[r2 + x - rx0] = on || m[i] ? 1 : 0; } }
          const deep = xErode(comb, rw, rh, E); seen.set(m);
          for (let ri = 0; ri < rimList.length; ri++) {
            const s0 = rimList[ri]; if (seen[s0] || !band[s0]) continue;
            const sx0 = (s0 % sw) - rx0, sy0 = (s0 / sw | 0) - ry0; if (sx0 < 0 || sy0 < 0 || sx0 >= rw || sy0 >= rh || !deep[sy0 * rw + sx0]) continue;
            const reg = [s0]; let sp = 0; st[sp++] = s0; seen[s0] = 1; let edge = false, farOut = false;
            while (sp) {
              const i = st[--sp], x = i % sw, y = i / sw | 0; if (d1[i] > maxDist) farOut = true;
              for (let dir = 0; dir < 4; dir++) { const u = x + (dir === 0) - (dir === 1), v = y + (dir === 2) - (dir === 3); if (u < rx0 || v < ry0 || u > rx1 || v > ry1) continue; const j = v * sw + u; if (!seen[j] && band[j] && deep[(v - ry0) * rw + u - rx0]) { seen[j] = 1; reg.push(j); st[sp++] = j; if (u <= E || v <= E || u >= sw - 1 - E || v >= sh - 1 - E) edge = true; } }
            }
            let touch = 0; for (let k = 0; k < reg.length; k++) if (d1[reg[k]] <= 1.5) touch++;
            if (edge || farOut || reg.length * 40 < own || reg.length > 1.15 * own + 30 || touch * 22 < rim) continue;
            got.set(m); for (let k = 0; k < reg.length; k++) got[reg[k]] = 1; const bL = reg.length;
            for (let idx = 0; idx < bL; idx++) { const i = reg[idx], x = i % sw, y = i / sw | 0; for (let v = Math.max(0, y - E); v <= Math.min(sh - 1, y + E); v++) for (let u = Math.max(0, x - E); u <= Math.min(sw - 1, x + E); u++) { const j = v * sw + u; if (!got[j] && band[j] && d1[j] <= maxDist) { got[j] = 1; reg.push(j); } } }
            let sum = 0, sq = 0; for (let k = 0; k < reg.length; k++) { const r0 = ratio[reg[k]]; sum += r0; sq += r0 * r0; }
            const inner = sum / reg.length, inSd = Math.sqrt(Math.max(0, sq / reg.length - inner * inner)); if (inSd > .095) continue;
            let ok = 0, all = 0, perim = 0; const stepK = Math.min(18, bestR * 2 + 3);
            for (let k = 0; k < reg.length; k++) {
              const i = reg[k], x = i % sw, y = i / sw | 0;
              for (let dir = 0; dir < 4; dir++) {
                const dx = (dir === 0) - (dir === 1), dy = (dir === 2) - (dir === 3), u = x + dx, v = y + dy;
                if (u < 0 || v < 0 || u >= sw || v >= sh || got[v * sw + u]) continue; perim++;
                let near = false, far2 = false;
                for (let t = stepK; t <= stepK * 2; t += stepK) { const p = x + dx * t, q = y + dy * t; if (p < 0 || q < 0 || p >= sw || q >= sh || got[q * sw + p]) break; near = true; const j = q * sw + p; if (ratio[j] > Math.max(.82, Math.min(.96, inner * 1.12)) && ratio[j] < 1.45 && tone[j] < .28) far2 = true; }
                if (near) { all++; if (far2) ok++; }
              }
            }
            if (all <= 6 || ok / all < .8 || perim > Math.sqrt(reg.length) * 4.9) continue;
            let ry = 0; for (let k = 0; k < reg.length; k++) ry += reg[k] / sw | 0; if (ry / reg.length < oy0 - .1 * Math.sqrt(own0)) continue;      // mảng tối phía trên vật: của cảnh, không phải bóng
            const sc = (ok / all) ** 2 * (1 - inner) * Math.sqrt(reg.length) / (1 + inSd * 8);
            if (sc > good) { good = sc; best = reg; bestInner = inner; }
          }
        }
        if (best) {
          const on = new Uint8Array(n); for (let k = 0; k < best.length; k++) on[best[k]] = 1;
          const maxPen = Math.max(2, Math.round(9 * f * scaleToOrig)), penD = Math.min(maxPen, bestR * 2 + 2), dd = xDist(on, sw, sh), soft = 1 - Math.max(.035, .85 * sd);
          for (let i = 0; i < n; i++) if (!m[i] && !bn[i] && (on[i] || dd[i] <= Math.min(maxPen, bestR * .45 + 1) && ratio[i] < 1 - .02 || dd[i] <= penD && ratio[i] < soft && ratio[i] > Math.max(.2, bestInner - .15) && tone[i] < .26)) { m[i] = 1; shadeCnt++; }
        }
      }
    }
  }
  if (f < .99) {
    for (let y = 0; y < h; y++) {
      const fy = clamp((y + .5) * sh / h - .5, 0, sh - 1), b0 = fy | 0, b1 = Math.min(sh - 1, b0 + 1), v = fy - b0;
      for (let x = 0; x < w; x++) {
        const i = y * w + x; if (core[i] || ban[i]) continue;
        const fx = clamp((x + .5) * sw / w - .5, 0, sw - 1), a0 = fx | 0, a1 = Math.min(sw - 1, a0 + 1), u = fx - a0;
        const val = m[b0 * sw + a0] * (1 - u) * (1 - v) + m[b0 * sw + a1] * u * (1 - v) + m[b1 * sw + a0] * (1 - u) * v + m[b1 * sw + a1] * u * v;
        if (val > .45) core[i] = 1;
      }
    }
  } else for (let i = 0; i < n; i++) if (m[i] && !ban[i]) core[i] = 1;
  return Math.round(shadeCnt / (f * f));
}
// ——— Đặc trưng và cảm nhận độ nét/màu nền (EraseFuse.feel & feats) ———
function xFeel(I, w, h, A, W, H, cls) {
  const N = W * H, LW = xLum(I, w * h), hf = new Float32Array(N * 4), col = new Float32Array(N * 4);
  const stx = Math.max(1, (w / W / 3) | 0), sty = Math.max(1, (h / H / 3) | 0);
  for (let y = 0; y < h - 1; y += sty) {
    const Y = Math.min(H - 1, y * H / h | 0) * W;
    for (let x = 0; x < w - 1; x += stx) {
      const j = Y + Math.min(W - 1, x * W / w | 0); if (cls[j] === 1 || cls[j] === 3) continue;
      const i = y * w + x, l = LW[i]; hf[j * 4] += Math.abs(LW[i + 1] - l) + Math.abs(LW[i + w] - l); hf[j * 4 + 3] += 2;
    }
  }
  for (let j = 0; j < N; j++) if (hf[j * 4 + 3] > 0) { hf[j * 4] /= hf[j * 4 + 3]; hf[j * 4 + 3] = 1; col[j * 4] = A[j * 3]; col[j * 4 + 1] = A[j * 3 + 1]; col[j * 4 + 2] = A[j * 3 + 2]; col[j * 4 + 3] = 1; }
  const eb = xBox4(hf, W, H, 3), mb = xBox4(col, W, H, 3), x3 = new Float32Array(N * 3), y3 = new Float32Array(N * 3), kn = new Uint8Array(N);
  for (let j = 0; j < N; j++) if (cls[j] !== 1 && eb[j * 4 + 3] > .5 && mb[j * 4 + 3] > .5) {
    kn[j] = 1; x3[j * 3] = Math.log2(eb[j * 4] / eb[j * 4 + 3] + .5);
    y3[j * 3] = mb[j * 4] / mb[j * 4 + 3]; y3[j * 3 + 1] = mb[j * 4 + 1] / mb[j * 4 + 3]; y3[j * 3 + 2] = mb[j * 4 + 2] / mb[j * 4 + 3];
  }
  xMembrane(x3, kn, W, H); xMembrane(y3, kn, W, H);
  const out = new Float32Array(N * 4); for (let j = 0; j < N; j++) { out[j * 4] = y3[j * 3]; out[j * 4 + 1] = y3[j * 3 + 1]; out[j * 4 + 2] = y3[j * 3 + 2]; out[j * 4 + 3] = x3[j * 3]; }
  return out;
}
function xOdd(feel, a, b) {
  const a4 = a * 4, b4 = b * 4, d0 = feel[a4] - feel[b4], d1 = feel[a4 + 1] - feel[b4 + 1], d2 = feel[a4 + 2] - feel[b4 + 2], dw = Math.abs(feel[a4 + 3] - feel[b4 + 3]);
  return 8 * Math.min(2.2, Math.max(0, dw - .12)) + .16 * Math.min(70, Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2));
}
function xFeat(I, w, h, cls) {
  const n = w * h, L = xLum(I, n), F = new Float32Array(n * 5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, r = x < w - 1 ? i + 1 : i, a = x ? i - 1 : i, d = y < h - 1 ? i + w : i, u = y ? i - w : i;
    let gx = L[r] - L[a], gy = L[d] - L[u];
    if (cls) { if (cls[r] === 1 || cls[a] === 1) gx = 0; if (cls[d] === 1 || cls[u] === 1) gy = 0; }
    F[i * 5] = I[i * 3]; F[i * 5 + 1] = I[i * 3 + 1]; F[i * 5 + 2] = I[i * 3 + 2]; F[i * 5 + 3] = gx; F[i * 5 + 4] = gy;
  }
  return F;
}
/// Các bước dời phổ biến của cảnh (ShiftFill.common + mép lỗ + đường thẳng chạm lỗ).
/// Tìm chu kỳ hoạ tiết lặp (px, py) trên vành quanh vật bằng tự tương quan sau khi trừ nền sáng chậm.
function xPeriod(I, core, ban, w, h) {
  const f = Math.min(1, 200 / Math.max(w, h));
  const { im: A, m: B, W, H } = f < .99 ? xShrink(I, core, w, h, f) : { im: I, m: core, W: w, H: h };
  const bad = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) bad[i] = B[i];
  if (ban) { const bn = xMask(ban, w, h, W, H); for (let i = 0; i < W * H; i++) bad[i] |= bn[i]; }
  const d = xDist(B, W, H);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < W * H; i++) if (B[i]) { const x = i % W, y = i / W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) return null;
  const sz = Math.max(x1 - x0 + 1, y1 - y0 + 1), rMax = Math.max(24, sz * 1.4), L = xLum(A, W * H), a4 = new Float32Array(W * H * 4);
  let ringN = 0;
  for (let i = 0; i < W * H; i++) if (!bad[i] && d[i] > 1 && d[i] <= rMax) { a4[i * 4] = L[i]; a4[i * 4 + 3] = 1; ringN++; }
  if (ringN < 80) return null;
  const bl = xBox4(a4, W, H, 6), Z = new Float32Array(W * H), on = new Uint8Array(W * H);
  let varSum = 0;
  for (let i = 0; i < W * H; i++) if (a4[i * 4 + 3] > 0 && bl[i * 4 + 3] > 10) { const v = L[i] - bl[i * 4] / bl[i * 4 + 3]; Z[i] = v; on[i] = 1; varSum += v * v; }
  if (Math.sqrt(varSum / ringN) < 10) return null;
  const rx0 = Math.max(0, x0 - (rMax | 0)), rx1 = Math.min(W - 1, x1 + (rMax | 0)), ry0 = Math.max(0, y0 - (rMax | 0)), ry1 = Math.min(H - 1, y1 + (rMax | 0));
  const pts = [], stp = ringN > 1400 ? 2 : 1;
  for (let y = ry0; y <= ry1; y += stp) for (let x = rx0; x <= rx1; x += stp) if (on[y * W + x]) pts.push(y * W + x);
  const maxX = Math.min(W >> 2, 36), maxY = Math.min(H >> 2, 36), GW = 2 * maxX + 1, GH = maxY + 1, C = new Float32Array(GW * GH);
  const at = (dx, dy) => (dy > 0 || (dy === 0 && dx >= 0)) ? C[dy * GW + dx + maxX] : C[(-dy) * GW + (-dx) + maxX];
  for (let dy = 0; dy <= maxY; dy++) for (let dx = -maxX; dx <= maxX; dx++) {
    if (dy === 0 && dx < 0) continue;
    let num = 0, a2 = 0, b2 = 0, cnt = 0;
    for (let k = 0; k < pts.length; k++) { const i = pts[k], x = i % W + dx, y = (i / W | 0) + dy; if (x < 0 || x >= W || y < 0 || y >= H) continue; const j = y * W + x; if (!on[j]) continue; const u = Z[i], v = Z[j]; num += u * v; a2 += u * u; b2 += v * v; cnt++; }
    if (cnt > pts.length * .25 && a2 > 1 && b2 > 1) C[dy * GW + dx + maxX] = num / Math.sqrt(a2 * b2);
  }
  let best = null;
  for (let dy = 0; dy <= maxY; dy++) for (let dx = -maxX; dx <= maxX; dx++) {
    if (dy === 0 && dx <= 0) continue;
    const rad = Math.hypot(dx, dy); if (rad < 3.5) continue;
    const v = C[dy * GW + dx + maxX]; if (v < .42) continue;
    let ok = true;
    for (let oy = -1; oy <= 1 && ok; oy++) for (let ox = -1; ox <= 1; ox++) { if (!ox && !oy) continue; const nx = dx + ox, ny = dy + oy; if (Math.abs(nx) <= maxX && Math.abs(ny) <= maxY && at(nx, ny) > v) ok = false; }
    if (!ok) continue;
    let minRay = 1; const st = Math.max(4, Math.ceil(rad * 1.5));
    for (let k = 1; k < st; k++) { const t = k / st; if (t < .18 || t > .82) continue; const c = at(Math.round(dx * t), Math.round(dy * t)); if (c < minRay) minRay = c; }
    if (minRay > .15 || v - minRay < .35) continue;
    if (!best || v > best[0]) best = [v, dx, dy];
  }
  if (!best) return null;
  let [, bx, by] = best;
  if (Math.hypot(bx, by) >= 6) { const hx = Math.round(bx / 2), hy = Math.round(by / 2); if (at(hx, hy) > .32) { bx = hx; by = hy; } }
  return { r: best[0], px: bx / f, py: by / f };
}
function xSteps(I, M, ban, w, h, want = 30) {
  const n = w * h, bad = new Uint8Array(n); for (let i = 0; i < n; i++) bad[i] = M[i] | ban[i];
  const f = Math.min(1, 120 / Math.max(w, h)), { im: A, m: B, W, H } = f < .99 ? xShrink(I, bad, w, h, f) : { im: I, m: bad, W: w, H: h }, R = 3, T = (2 * R + 1) * 3, rnd = xRand(88172645), kx = w / W, ky = h / H, d = xDist(B, W, H);
  const C = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < W; x++) { r += B[y * W + x]; C[(y + 1) * (W + 1) + x + 1] = C[y * (W + 1) + x + 1] + r; }
  const ok = new Uint8Array(W * H), pts = []; for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) if (!(C[(y + R + 1) * (W + 1) + x + R + 1] - C[(y - R) * (W + 1) + x + R + 1] - C[(y + R + 1) * (W + 1) + x - R] + C[(y - R) * (W + 1) + x - R])) { ok[y * W + x] = 1; pts.push(y * W + x); }
  let x1 = W, y1 = H, x2 = 0, y2 = 0; const inn = []; for (let i = 0; i < W * H; i++) if (B[i]) { const x = i % W, y = i / W | 0; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y; if ((x + y) % 3 === 0) inn.push(i); }
  let uniq = null; const bw = x2 - x1 + 1, bh = y2 - y1 + 1, out = [];
  const dist = (p, q, cap) => { let s = 0; for (let v = -R; v <= R; v++) { let a = (p + v * W - R) * 3, b = (q + v * W - R) * 3; for (let u = 0; u < T; u++, a++, b++) { const e = A[a] - A[b]; s += e * e; } if (s > cap) return s; } return s; };
  const useful = (dx, dy) => { let c = 0; for (let k = 0; k < inn.length; k++) { const i = inn[k], x = i % W + dx, y = (i / W | 0) + dy; if (x >= 0 && y >= 0 && x < W && y < H && !B[y * W + x]) c++; } return c / (inn.length || 1); };
  if (pts.length > 60) {
    const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, L = xLum(A, W * H), rim = pts.filter(i => d[i] <= R + 2.3).map(i => ({ i, a: Math.atan2((i / W | 0) - cy, i % W - cx), g: Math.hypot(L[i + 1] - L[i - 1], L[i + W] - L[i - W]) })), pick = [];
    rim.sort((p, q) => p.a - q.a); for (let t = 0; t < 12 && rim.length; t++) pick.push(rim[t * rim.length / 12 | 0].i);
    for (const r of rim.slice().sort((p, q) => q.g - p.g)) { if (pick.length >= 20) break; if (pick.every(i => Math.abs(i % W - r.i % W) + Math.abs((i / W | 0) - (r.i / W | 0)) > 3)) pick.push(r.i); }
    for (let pi = 0; pi < pick.length; pi++) {
      const p = pick[pi], px = p % W, py = p / W | 0, ux = Math.sign(Math.round((cx - px) / (bw / 2 + 4) * 2)), uy = Math.sign(Math.round((cy - py) / (bh / 2 + 4) * 2)); let b0 = 1e12, b1 = 1e12, q0 = -1, q1 = -1;
      for (let qi = 0; qi < pts.length; qi++) {
        const q = pts[qi], dx = q % W - px, dy = (q / W | 0) - py; if (dx * dx + dy * dy < 30) continue; const s = dist(p, q, b1) + (dx * dx + dy * dy) * .3; if (s >= b1) continue;
        let good = 0; for (let k = 3; k <= 8; k++) { const X = px + ux * k + dx, Y = py + uy * k + dy; if (X >= 0 && Y >= 0 && X < W && Y < H && !B[Y * W + X]) good++; } if (good < 4) continue;
        if (s < b0) { if (q0 < 0 || Math.abs(q0 % W - q % W) + Math.abs((q0 / W | 0) - (q / W | 0)) > 3) { b1 = b0; q1 = q0; } b0 = s; q0 = q; }
        else if (Math.abs(q0 % W - q % W) + Math.abs((q0 / W | 0) - (q / W | 0)) > 3) { b1 = s; q1 = q; }
      }
      if (q0 >= 0) out.push([q0 % W - px, (q0 / W | 0) - py, 3 - b0 / (T * 7 * 400), p]);
      if (q1 >= 0) out.push([q1 % W - px, (q1 / W | 0) - py, 3 - b1 / (T * 7 * 400), p]);
    }
    const near = Math.max(5, Math.max(bw, bh) / 5) ** 2, S = new Int32Array(W * H).fill(-1), D = new Float32Array(W * H).fill(1e12);
    const tryIt = (p, q) => { if (q < 0 || q >= W * H || !ok[q]) return; const dx = q % W - p % W, dy = (q / W | 0) - (p / W | 0); if (dx * dx + dy * dy < near) return; const s = dist(p, q, D[p]); if (s < D[p]) { D[p] = s; S[p] = q; } };
    for (let t = 0; t < 3; t++) { const s = t % 2 ? 1 : -1; for (let k = 0; k < pts.length; k++) { const p = pts[t % 2 ? pts.length - 1 - k : k]; if (ok[p + s] && S[p + s] >= 0) tryIt(p, S[p + s] - s); if (ok[p + s * W] && S[p + s * W] >= 0) tryIt(p, S[p + s * W] - s * W); if (S[p] >= 0) for (let r = Math.max(W, H) / 2; r >= 1; r /= 2.5) { const x = clamp(S[p] % W + (rnd() * 2 - 1) * r | 0, 0, W - 1), y = clamp((S[p] / W | 0) + (rnd() * 2 - 1) * r | 0, 0, H - 1); tryIt(p, y * W + x); } tryIt(p, pts[rnd() * pts.length | 0]); } }
    { const vals = []; for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (d[p] < Math.max(bw, bh) && S[p] >= 0) vals.push(Math.sqrt(D[p] / (T * 7))); } const m = xMed(vals) * 1.7 + 3; uniq = new Float32Array(W * H); for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (S[p] >= 0) uniq[p] = clamp((Math.sqrt(D[p] / (T * 7)) - m) / m); } }
    const HW = 2 * W + 1, his = new Float32Array(HW * (2 * H + 1)), peak = [];
    for (let k = 0; k < pts.length; k++) { const p = pts[k]; if (S[p] < 0) continue; const g = Math.abs(L[p + 1] - L[p]) + Math.abs(L[p + W] - L[p]), v = Math.exp(-d[p] / Math.max(12, bw, bh)) * Math.min(1, g / 12 + .15) * Math.exp(-D[p] / (T * 7 * 260)), dx = S[p] % W - p % W, dy = (S[p] / W | 0) - (p / W | 0); for (const sg of [1, -1]) for (let v2 = -1; v2 < 2; v2++) for (let u = -1; u < 2; u++) { const X = sg * dx + u + W, Y = sg * dy + v2 + H; if (X > 1 && Y > 1 && X < HW - 2 && Y < 2 * H - 1) his[Y * HW + X] += v * (u && v2 ? .35 : u || v2 ? .6 : 1); } }
    for (let i = HW * 2; i < his.length - HW * 2; i++) { const v = his[i]; if (v <= .4) continue; let top = true; for (let b = -2; b < 3 && top; b++) for (let a = -2; a < 3; a++) if (his[i + b * HW + a] > v) { top = false; break; } if (top) peak.push([v, i % HW - W, (i / HW | 0) - H]); }
    peak.sort((a, b) => b[0] - a[0]); let got = 0; for (const [, dx, dy] of peak) { if (got >= 14) break; if (useful(dx, dy) > .1) { out.push([dx, dy, 2.3 - got * .05]); got++; } }
    const dir = new Float32Array(180); for (let k = 0; k < rim.length; k++) { const i = rim[k].i, gx = L[i + 1 - W] + 2 * L[i + 1] + L[i + 1 + W] - L[i - 1 - W] - 2 * L[i - 1] - L[i - 1 + W], gy = L[i + W - 1] + 2 * L[i + W] + L[i + W + 1] - L[i - W - 1] - 2 * L[i - W] - L[i - W + 1], g = Math.hypot(gx, gy); if (g < 50) continue; dir[(Math.round(Math.atan2(gx, -gy) * 57.2958) + 360) % 180] += Math.min(400, g); }
    const sm = Array.from({ length: 180 }, (_, i) => [-2, -1, 0, 1, 2].reduce((s, k) => s + dir[(i + k + 180) % 180] * (3 - Math.abs(k)), 0)), tot = sm.reduce((a, b) => a + b, 0) || 1, ways = [];
    for (const a of [...sm.keys()].sort((p, q) => sm[q] - sm[p])) { if (ways.length >= 3 || sm[a] < tot * .012) break; if (ways.every(b => Math.min(Math.abs(a - b), 180 - Math.abs(a - b)) > 7)) ways.push(a); }
    for (const a of ways) { const c = Math.cos(a / 57.2958), s = Math.sin(a / 57.2958), full = Math.min(bw / Math.max(.05, Math.abs(c)), bh / Math.max(.05, Math.abs(s))); for (const t of [.4, .7, 1.05]) for (const g of [1, -1]) { const u = Math.round(c * full * t * g), v = Math.round(s * full * t * g); if (useful(u, v) > .1) out.push([u, v, 2.5 - t * .3]); } }
  }
  for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const dx = Math.round(u * bw * 1.08), dy = Math.round(v * bh * 1.08); if (useful(dx, dy) > .3) out.push([dx, dy, 1]); }
  const e = xDist(M, w, h), ring = []; for (let i = 0; i < n; i++) if (!bad[i] && e[i] <= 5) ring.push(i);
  const thin = Math.max(1, ring.length / 150), smp = []; for (let t = 0; t < ring.length; t += thin) smp.push(ring[t | 0]);
  const res = [], r = Math.ceil(Math.max(kx, ky) / 2) + 1;
  for (const [dx, dy, s, p] of out) {
    let X = Math.round(dx * kx), Y = Math.round(dy * ky), P = smp;
    if (p !== undefined) { P = []; const q = Math.round((p % W + .5) * kx), t = Math.round(((p / W | 0) + .5) * ky); for (let b = -6; b <= 6; b += 2) for (let a = -6; a <= 6; a += 2) { const x = q + a, y = t + b; if (x >= 0 && y >= 0 && x < w && y < h && !bad[y * w + x]) P.push(y * w + x); } }
    let best = 1e12, bx = X, by = Y;
    if (kx > 1.01) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      let c = (a * a + b * b) * .02, k = 0;
      for (let pi = 0; pi < P.length; pi++) { const i = P[pi], x = i % w + X + a, y = (i / w | 0) + Y + b; if (x < 0 || y < 0 || x >= w || y >= h) continue; const j = y * w + x; if (bad[j]) continue; c += Math.min(90, Math.abs(I[i * 3] - I[j * 3]) + Math.abs(I[i * 3 + 1] - I[j * 3 + 1]) + Math.abs(I[i * 3 + 2] - I[j * 3 + 2])); k++; }
      if (k < P.length * .3) continue; c /= k; if (c < best) { best = c; bx = X + a; by = Y + b; }
    }
    res.push([bx, by, s]);
  }
  res.sort((a, b) => b[2] - a[2]); const list = [[0, 0]]; for (const [a, b] of res) { if (list.length > want) break; if (list.every(t => Math.abs(t[0] - a) + Math.abs(t[1] - b) > 1)) list.push([a, b]); }
  if (uniq) { list.uniq = new Float32Array(n); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) list.uniq[y * w + x] = uniq[Math.min(H - 1, y / ky | 0) * W + Math.min(W - 1, x / kx | 0)]; }
  return list;
}
/// Những chỗ chép nguyên một mảng lấp cả lỗ (EraseFuse.whole): kiểm tra sạch trên toàn lõi nên không bị loại oan.
function xWhole(A, F, cls, feel, w, h, box) {
  const n = w * h, core = new Uint8Array(n), bd = new Uint8Array(n);
  for (let i = 0; i < n; i++) { if (cls[i] === 1) core[i] = 1; if (cls[i] === 1 || cls[i] === 3) bd[i] = 1; }
  const d = xDist(core, w, h), ringAll = [], heartAll = [];
  for (let i = 0; i < n; i++) { if (core[i]) heartAll.push(i); else if (d[i] > 0 && d[i] <= 5 && (cls[i] === 0 || cls[i] === 2)) ringAll.push(i); }
  if (ringAll.length < 24 || !heartAll.length) return [];
  const thin = (a, k) => { const s = Math.max(1, a.length / k), o = []; for (let t = 0; t < a.length; t += s) o.push(a[t | 0]); return o; };
  const ring = thin(ringAll, 200), heart = thin(heartAll, 56), [bx0, by0, bx1, by1] = box, bw = bx1 - bx0 + 1, bh = by1 - by0 + 1, size = Math.max(bw, bh);
  const W1 = w + 1, s1 = new Float64Array(W1 * (h + 1)), s2 = new Float64Array(W1 * (h + 1)), sn = new Float64Array(W1 * (h + 1)), sb = new Int32Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) {
    let r1 = 0, r2 = 0, rn = 0, rb = 0;
    for (let x = 0; x < w; x++) {
      const i = y * w + x; rb += bd[i];
      if (!bd[i]) { const l = .3 * F[i * 5] + .59 * F[i * 5 + 1] + .11 * F[i * 5 + 2]; r1 += l; r2 += l * l; rn++; }
      const p = (y + 1) * W1 + x + 1, u = y * W1 + x + 1; s1[p] = s1[u] + r1; s2[p] = s2[u] + r2; sn[p] = sn[u] + rn; sb[p] = sb[u] + rb;
    }
  }
  const sdBox = (x0, y0, x1, y1) => {
    const a = y0 * W1 + x0, b = y0 * W1 + x1, c = y1 * W1 + x0, e = y1 * W1 + x1, nn = sn[e] - sn[b] - sn[c] + sn[a];
    if (nn < 1) return 0; const m = (s1[e] - s1[b] - s1[c] + s1[a]) / nn; return Math.sqrt(Math.max(0, (s2[e] - s2[b] - s2[c] + s2[a]) / nn - m * m));
  };
  let rm = 0, r2 = 0; for (let k = 0; k < ring.length; k++) { const i = ring[k], l = .3 * F[i * 5] + .59 * F[i * 5 + 1] + .11 * F[i * 5 + 2]; rm += l; r2 += l * l; }
  rm /= ring.length; const rd = Math.sqrt(Math.max(0, r2 / ring.length - rm * rm));
  const rx = new Int32Array(ring.length), ry = new Int32Array(ring.length), hx = new Int32Array(heart.length), hy = new Int32Array(heart.length);
  for (let k = 0; k < ring.length; k++) { rx[k] = ring[k] % w; ry[k] = ring[k] / w | 0; }
  for (let k = 0; k < heart.length; k++) { hx[k] = heart[k] % w; hy[k] = heart[k] / w | 0; }
  const cleanAll = (dx, dy) => {
    const x0 = bx0 + dx, y0 = by0 + dy, x1 = bx1 + dx + 1, y1 = by1 + dy + 1;
    if (x0 < 0 || y0 < 0 || x1 > w || y1 > h) return false;
    if (sb[y1 * W1 + x1] - sb[y0 * W1 + x1] - sb[y1 * W1 + x0] + sb[y0 * W1 + x0] === 0) return true;
    for (let k = 0; k < heartAll.length; k++) { const i = heartAll[k], u = i % w + dx, v = (i / w | 0) + dy; if (u < 0 || v < 0 || u >= w || v >= h || bd[v * w + u]) return false; }
    return true;
  };
  const cost = (dx, dy, stp) => {
    if (!cleanAll(dx, dy)) return 1e9;
    let s = 0, wsum = 0;
    for (let k = 0; k < ring.length; k += stp) {
      const u = rx[k] + dx, v = ry[k] + dy, p = ring[k] * 5;
      const gwt = 1 + Math.min(2.5, Math.hypot(F[p + 3], F[p + 4]) / 18); wsum += gwt;
      if (u < 0 || v < 0 || u >= w || v >= h) { s += 45 * gwt; continue; }
      const j = v * w + u; if (bd[j]) { s += 45 * gwt; continue; }
      const q = j * 5, d0 = F[q] - F[p], d1 = F[q + 1] - F[p + 1], d2 = F[q + 2] - F[p + 2], d3 = F[q + 3] - F[p + 3], d4 = F[q + 4] - F[p + 4];
      s += Math.min(90, Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3 + d4 * d4)) * gwt;
    }
    let o = 0; for (let k = 0; k < heart.length; k++) o += xOdd(feel, (hy[k] + dy) * w + hx[k] + dx, heart[k]);
    return s / wsum + 1.6 * o / heart.length;
  };
  const step = Math.max(2, Math.round(Math.max(w, h) / 70)), all = [];
  for (let dy = -by0; dy <= h - 1 - by1; dy += step) for (let dx = -bx0; dx <= w - 1 - bx1; dx += step) {
    if (Math.abs(dx) < bw * .65 && Math.abs(dy) < bh * .65) continue;
    const c0 = cost(dx, dy, 2); if (c0 >= 1e8) continue;
    const sd = sdBox(bx0 + dx, by0 + dy, bx1 + dx + 1, by1 + dy + 1);
    all.push([c0 + .5 * Math.min(60, Math.abs(sd - rd)) + 9 * Math.abs(dy) / size + 2 * Math.abs(dx) / size, dx, dy]);
  }
  all.sort((a, b) => a[0] - b[0]);
  const top = [];
  for (const [, dx, dy] of all) {
    if (top.length >= 6) break;
    if (top.every(t => Math.abs(t[0] - dx) > 4 || Math.abs(t[1] - dy) > 4)) {
      let bx = dx, by = dy, bc = cost(dx, dy, 1);
      for (let oy = -step + 1; oy < step; oy++) for (let ox = -step + 1; ox < step; ox++) { const q = cost(dx + ox, dy + oy, 1); if (q < bc) { bc = q; bx = dx + ox; by = dy + oy; } }
      if (bc < 1e8) top.push([bx, by, bc]);
    }
  }
  return top.sort((a, b) => a[2] - b[2]).map(t => [t[0], t[1]]);
}
/// Ảnh dẫn khớp mảng nhiều tầng ở cỡ nhỏ (Inpaint.run): tạo ảnh dẫn cho cắt luồng chép điểm ảnh thật.
function xPMGuide(I0, core0, W0, H0) {
  const f = Math.min(1, 130 / Math.max(W0, H0)), R = 3;
  const { im, m: ho, W: w0, H: h0 } = f < .99 ? xShrink(I0, core0, W0, H0, f, true) : { im: I0.slice(), m: core0.slice(), W: W0, H: H0 };
  const lv = [{ im, ho, w: w0, h: h0 }];
  while (lv.length < 4) {
    const L = lv[lv.length - 1]; if (Math.min(L.w, L.h) < 30) break;
    const W = L.w >> 1, H = L.h >> 1, a = new Float32Array(W * H * 3), b = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let n = 0, r = 0, g = 0, bl = 0, any = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) { const p = (y * 2 + dy) * L.w + x * 2 + dx; if (L.ho[p]) { any = 1; continue; } n++; r += L.im[p * 3]; g += L.im[p * 3 + 1]; bl += L.im[p * 3 + 2]; }
      const q = y * W + x; b[q] = any; if (n) { a[q * 3] = r / n; a[q * 3 + 1] = g / n; a[q * 3 + 2] = bl / n; }
    }
    lv.push({ im: a, ho: b, w: W, h: H });
  }
  const rnd = xRand(42424242); let nx, ny, pw, ph, ok = false;
  for (let li = lv.length - 1; li >= 0; li--) {
    const { im: I, ho: O, w: W, h: H } = lv[li], dil = xDilate(O, W, H, R), good = new Uint8Array(W * H), T = [], src = [];
    for (let y = R; y < H - R; y++) for (let x = R; x < W - R; x++) { const i = y * W + x; if (dil[i]) T.push(i); else { good[i] = 1; src.push(i); } }
    if (src.length < 16 || !T.length) continue;
    const mx = new Int32Array(W * H), my = new Int32Array(W * H), D = new Float32Array(W * H).fill(1e12), inT = new Uint8Array(W * H);
    for (let k = 0; k < T.length; k++) {
      const p = T[k]; inT[p] = 1; const x = p % W, y = p / W | 0; let set = false;
      if (ok) { const q = Math.min(ph - 1, y >> 1) * pw + Math.min(pw - 1, x >> 1); if (nx[q] >= R) { const sx = clamp(nx[q] * 2 + (x & 1), R, W - R - 1), sy = clamp(ny[q] * 2 + (y & 1), R, H - R - 1); if (good[sy * W + sx]) { mx[p] = sx; my[p] = sy; set = true; } } }
      if (!set) { const s = src[rnd() * src.length | 0]; mx[p] = s % W; my[p] = s / W | 0; }
    }
    if (!ok) { const kn = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) kn[i] = O[i] ? 0 : 1; xMembrane(I, kn, W, H); }
    else { const P = lv[li + 1]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (O[y * W + x]) { const q = (Math.min(P.h - 1, y >> 1) * P.w + Math.min(P.w - 1, x >> 1)) * 3, p = (y * W + x) * 3; I[p] = P.im[q]; I[p + 1] = P.im[q + 1]; I[p + 2] = P.im[q + 2]; } }
    const dist = (x, y, sx, sy, cap) => { let s = 0; for (let dy = -R; dy <= R; dy++) { let a = ((y + dy) * W + x - R) * 3, b = ((sy + dy) * W + sx - R) * 3; for (let u = 0; u < (2 * R + 1) * 3; u++, a++, b++) { const e = I[a] - I[b]; s += e * e; } if (s > cap) return s; } return s; };
    const ems = li === 0 ? 1 : 2;
    for (let e = 0; e < ems; e++) {
      for (let k = 0; k < T.length; k++) { const p = T[k]; D[p] = dist(p % W, p / W | 0, mx[p], my[p], 1e12); }
      for (let pass = 0; pass < 2; pass++) {
        const sg = pass ? 1 : -1;
        for (let k = 0; k < T.length; k++) {
          const p = T[pass ? T.length - 1 - k : k], x = p % W, y = p / W | 0;
          const tryC = (sx, sy) => { if (sx < R || sy < R || sx >= W - R || sy >= H - R || !good[sy * W + sx]) return; const c = dist(x, y, sx, sy, D[p]); if (c < D[p]) { D[p] = c; mx[p] = sx; my[p] = sy; } };
          if (inT[p + sg]) tryC(mx[p + sg] - sg, my[p + sg]); if (inT[p + sg * W]) tryC(mx[p + sg * W], my[p + sg * W] - sg);
          for (let rad = Math.max(W, H) >> 1; rad >= 1; rad >>= 1) tryC(mx[p] + ((rnd() * 2 - 1) * rad | 0), my[p] + ((rnd() * 2 - 1) * rad | 0));
        }
      }
      const acc = new Float32Array(W * H * 3), wt = new Float32Array(W * H);
      for (let k = 0; k < T.length; k++) {
        const p = T[k], x = p % W, y = p / W | 0, w0 = 1 / (50 + D[p] / 49);
        for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const q = (y + dy) * W + x + dx; if (!O[q]) continue; const s = ((my[p] + dy) * W + mx[p] + dx) * 3; acc[q * 3] += I[s] * w0; acc[q * 3 + 1] += I[s + 1] * w0; acc[q * 3 + 2] += I[s + 2] * w0; wt[q] += w0; }
      }
      for (let i = 0; i < W * H; i++) if (O[i] && wt[i] > 0) { const inv = 1 / wt[i]; I[i * 3] = acc[i * 3] * inv; I[i * 3 + 1] = acc[i * 3 + 1] * inv; I[i * 3 + 2] = acc[i * 3 + 2] * inv; }
    }
    nx = mx; ny = my; pw = W; ph = H; ok = true;
  }
  if (!ok) return null;
  const guide = I0.slice(), L0 = lv[0], kx = W0 / L0.w, ky = H0 / L0.h;
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) if (core0[y * W0 + x]) {
    const u = Math.min(L0.w - 1, x * L0.w / W0 | 0), v = Math.min(L0.h - 1, y * L0.h / H0 | 0), q = (v * L0.w + u) * 3, p = (y * W0 + x) * 3;
    guide[p] = L0.im[q]; guide[p + 1] = L0.im[q + 1]; guide[p + 2] = L0.im[q + 2];
  }
  const his = new Map();
  for (let y = R; y < L0.h - R; y++) for (let x = R; x < L0.w - R; x++) if (L0.ho[y * L0.w + x]) {
    const i = y * L0.w + x, dx = Math.round((nx[i] - x) * kx), dy = Math.round((ny[i] - y) * ky), key = (dx + 4096) * 8192 + dy + 4096;
    his.set(key, (his.get(key) || 0) + 1);
  }
  const extra = [...his.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => [(k / 8192 | 0) - 4096, (k % 8192) - 4096]).slice(0, 24);
  return { guide, extra };
}
/// Lát cắt nhỏ nhất (Boykov, Kolmogorov) trên lưới bốn ô kề. Trả 1 = về phía đích.
function xCut(n, nb, rc, tr) {
  const NO = -1, ROOT = -2, CUT = -3, E = 1e-3; if ((xCut.cap || 0) < n) { xCut.cap = n; xCut.m = [0, 0, 0, 0].map(() => new Int32Array(n + 1)); xCut.b = [0, 0, 0].map(() => new Uint8Array(n)); }
  const [par, ts, ds, Q] = xCut.m, [tree, wait, o] = xCut.b, lost = []; par.fill(NO, 0, n); ts.fill(0, 0, n); wait.fill(0, 0, n); let a = 0, b = 0, time = 0, cur = -1;
  for (let i = 0; i < n; i++) if (tr[i] > E || tr[i] < -E) { par[i] = ROOT; tree[i] = tr[i] > 0 ? 0 : 1; ds[i] = 1; wait[i] = 1; Q[b++] = i; if (b > n) b = 0; }
  for (;;) {
    if (cur < 0 || par[cur] === NO) { cur = -1; while (a !== b) { const i = Q[a++]; if (a > n) a = 0; wait[i] = 0; if (par[i] !== NO) { cur = i; break; } } if (cur < 0) break; }
    const i = cur, s = tree[i]; let md = -1;
    for (let d = 0; d < 4; d++) {
      const j = nb[i * 4 + d]; if (j < 0 || (s ? rc[j * 4 + (d ^ 1)] : rc[i * 4 + d]) <= E) continue;
      if (par[j] === NO) { tree[j] = s; par[j] = d ^ 1; ts[j] = ts[i]; ds[j] = ds[i] + 1; if (!wait[j]) { wait[j] = 1; Q[b++] = j; if (b > n) b = 0; } } else if (tree[j] !== s) { md = d; break; } else if (ts[j] <= ts[i] && ds[j] > ds[i] + 1 && par[j] !== ROOT) { par[j] = d ^ 1; ts[j] = ts[i]; ds[j] = ds[i] + 1; }
    }
    time++; if (md < 0) { cur = -1; continue; }
    const p = s ? nb[i * 4 + md] : i, q = s ? i : nb[i * 4 + md], da = s ? md ^ 1 : md; let f = rc[p * 4 + da], u = p;
    while (par[u] !== ROOT) { const d = par[u], v = nb[u * 4 + d]; const r0 = rc[v * 4 + (d ^ 1)]; if (r0 < f) f = r0; u = v; } if (tr[u] < f) f = tr[u]; u = q; while (par[u] !== ROOT) { const r0 = rc[u * 4 + par[u]]; if (r0 < f) f = r0; u = nb[u * 4 + par[u]]; } if (-tr[u] < f) f = -tr[u];
    if (!(f > 0)) { rc[p * 4 + da] = 0; cur = -1; continue; }
    rc[p * 4 + da] -= f; rc[q * 4 + (da ^ 1)] += f;
    u = p; while (par[u] !== ROOT) { const d = par[u], v = nb[u * 4 + d], k = v * 4 + (d ^ 1); rc[u * 4 + d] += f; rc[k] -= f; if (rc[k] <= E) { par[u] = CUT; lost.push(u); } u = v; } tr[u] -= f; if (tr[u] <= E) { par[u] = CUT; lost.push(u); }
    u = q; while (par[u] !== ROOT) { const d = par[u], v = nb[u * 4 + d], k = u * 4 + d; rc[v * 4 + (d ^ 1)] += f; rc[k] -= f; if (rc[k] <= E) { par[u] = CUT; lost.push(u); } u = v; } tr[u] += f; if (tr[u] >= -E) { par[u] = CUT; lost.push(u); }
    while (lost.length) {
      const x = lost.pop(), t = tree[x]; let best = NO, bd = 1e9;
      for (let d = 0; d < 4; d++) { const j = nb[x * 4 + d]; if (j < 0 || par[j] === NO || tree[j] !== t || (t ? rc[x * 4 + d] : rc[j * 4 + (d ^ 1)]) <= E) continue; let k = j, l = 0; for (;;) { if (ts[k] === time) { l += ds[k]; break; } const e = par[k]; l++; if (e === ROOT) { ts[k] = time; ds[k] = 1; break; } if (e < 0) { l = 1e9; break; } k = nb[k * 4 + e]; } if (l >= 1e9) continue; if (l < bd) { best = d; bd = l; } k = j; while (ts[k] !== time) { ts[k] = time; ds[k] = l--; k = nb[k * 4 + par[k]]; } }
      if (best !== NO) { par[x] = best; ts[x] = time; ds[x] = bd + 1; continue; }
      for (let d = 0; d < 4; d++) { const j = nb[x * 4 + d]; if (j < 0 || par[j] === NO || tree[j] !== t) continue; if ((t ? rc[x * 4 + d] : rc[j * 4 + (d ^ 1)]) > E && !wait[j]) { wait[j] = 1; Q[b++] = j; if (b > n) b = 0; } if (par[j] >= 0 && nb[j * 4 + par[j]] === x) { par[j] = CUT; lost.push(j); } } par[x] = NO;
    }
  }
  for (let i = 0; i < n; i++) o[i] = par[i] !== NO && tree[i] ? 1 : 0; return o;
}
/// Mở rộng từng nhãn (alpha expansion). Nhãn 0 = giữ nền thật (chỉ dùng ngoài lõi). Trả {lab, cost}.
function xExpand(F, w, h, core, nodes, lab, steps, ok, unary, rounds, potts = 3) {
  const N = nodes.length, K = steps.length, id = new Int32Array(w * h).fill(-1), nb = new Int32Array(N * 4).fill(-1), fix = [], lb = new Uint8Array(N), co = new Uint8Array(N), BIG = 1e5;
  for (let k = 0; k < N; k++) { id[nodes[k]] = k; co[k] = core[nodes[k]]; }
  const at = (i, l) => { const s = steps[l]; let x = i % w + s[0], y = (i / w | 0) + s[1]; x = x < 0 ? 0 : x >= w ? w - 1 : x; y = y < 0 ? 0 : y >= h ? h - 1 : y; return (y * w + x) * 5; };
  const d5 = (a, b) => a === b ? 0 : Math.abs(F[a] - F[b]) + Math.abs(F[a + 1] - F[b + 1]) + Math.abs(F[a + 2] - F[b + 2]) + Math.abs(F[a + 3] - F[b + 3]) + Math.abs(F[a + 4] - F[b + 4]);
  const J = steps.map((_, l) => { const a = new Int32Array(N); for (let k = 0; k < N; k++) a[k] = at(nodes[k], l); return a; });
  const V = (k, m, a, b) => { if (a === b) return 0; const A = J[a], B = J[b]; if (!a || !b) { if (co[k]) return 2 * d5(A[m], B[m]) + potts; if (co[m]) return 2 * d5(A[k], B[k]) + potts; } return d5(A[k], B[k]) + d5(A[m], B[m]) + potts; };
  for (let k = 0; k < N; k++) {
    const i = nodes[k], x = i % w, y = i / w | 0;
    const j0 = x < w - 1 ? i + 1 : -1, j1 = x ? i - 1 : -1, j2 = y < h - 1 ? i + w : -1, j3 = y ? i - w : -1;
    if (j0 >= 0) { if (id[j0] >= 0) nb[k * 4] = id[j0]; else fix.push([k, j0, lab[j0]]); }
    if (j1 >= 0) { if (id[j1] >= 0) nb[k * 4 + 1] = id[j1]; else fix.push([k, j1, lab[j1]]); }
    if (j2 >= 0) { if (id[j2] >= 0) nb[k * 4 + 2] = id[j2]; else fix.push([k, j2, lab[j2]]); }
    if (j3 >= 0) { if (id[j3] >= 0) nb[k * 4 + 3] = id[j3]; else fix.push([k, j3, lab[j3]]); }
  }
  const UN = steps.map((_, l) => {
    const u = new Float32Array(N);
    for (let k = 0; k < N; k++) u[k] = ok(nodes[k], l) ? unary(nodes[k], l) : BIG;
    for (let fi = 0; fi < fix.length; fi++) { const [k, j, b] = fix[fi]; if (u[k] < BIG && b !== l) { const p = d5(J[l][k], J[b][k]), q = d5(at(j, l), at(j, b)); u[k] += (!l || !b) && (co[k] || core[j]) ? 2 * (co[k] ? q : p) + potts : p + q + potts; } }
    return u;
  });
  for (let k = 0; k < N; k++) { let b = lab[nodes[k]]; if (UN[b][k] >= BIG) { b = 0; for (let l = 1; l < K; l++) if (UN[l][k] < UN[b][k]) b = l; } lb[k] = b; }
  const rc = new Float32Array(N * 4), tr = new Float32Array(N), e0 = new Float32Array(N); let used = steps.map((_, l) => l);
  for (let t = 0; t < rounds; t++) {
    let moved = 0;
    for (let ui = 0; ui < used.length; ui++) {
      const l = used[ui], u1 = UN[l], Jl = J[l]; let any = false; rc.fill(0);
      for (let k = 0; k < N; k++) { if (u1[k] >= BIG) { tr[k] = 0; continue; } const c = lb[k]; tr[k] = u1[k] - UN[c][k]; e0[k] = d5(J[c][k], Jl[k]); if (c !== l) any = true; }
      if (!any) continue;
      for (let k = 0; k < N; k++) for (let d = 0; d < 4; d += 2) {
        const m = nb[k * 4 + d]; if (m < 0) continue; const a = lb[k], b = lb[m]; if (a === l && b === l) continue; const ka = u1[k] < BIG, ma = u1[m] < BIG; if (!ka && !ma) continue;
        if (a === b && a && l) { const s = e0[k] + e0[m] + potts; if (ka && ma) { tr[k] += s; tr[m] -= s; rc[k * 4 + d] = 2 * s; } else if (ka) tr[k] += V(k, m, l, b); else tr[m] += V(k, m, a, l); continue; }
        const A = V(k, m, a, b); if (ka && ma) { const B = V(k, m, a, l), C = V(k, m, l, b); tr[k] += C - A; tr[m] -= C; rc[k * 4 + d] = Math.max(0, B + C - A); } else if (ka) tr[k] += V(k, m, l, b) - A; else tr[m] += V(k, m, a, l) - A;
      }
      const s = xCut(N, nb, rc, tr); for (let k = 0; k < N; k++) if (s[k] && u1[k] < BIG && lb[k] !== l) { lb[k] = l; moved++; }
    }
    if (moved < N * .003) break;
    if (!t && K > 10) { const c = new Uint32Array(K); for (let k = 0; k < N; k++) c[lb[k]]++; used = used.filter(l => c[l]).sort((a, b) => c[b] - c[a]); }
  }
  let energy = 0; for (let k = 0; k < N; k++) { energy += UN[lb[k]][k]; for (let d = 0; d < 4; d += 2) { const m = nb[k * 4 + d]; if (m >= 0) energy += V(k, m, lb[k], lb[m]); } }
  for (let k = 0; k < N; k++) lab[nodes[k]] = lb[k];
  return { lab, cost: energy / (N || 1) / 3 };
}
/// Dời đường ghép ở cỡ làm việc trên dải hẹp quanh đường cũ (EraseFuse.polish: tách đồ thị con theo từng nhãn).
function xPolish(F, w, h, core, M, bad, lab, steps, f) {
  const n = w * h, r = Math.max(2, Math.ceil(1 / f) + 1), seam = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, l = lab[i]; if (x < w - 1 && lab[i + 1] !== l) { seam[i] = 1; seam[i + 1] = 1; } if (y < h - 1 && lab[i + w] !== l) { seam[i] = 1; seam[i + w] = 1; } }
  const near = xDilate(seam, w, h, r), id = new Int32Array(n).fill(-1), nodes = [];
  for (let i = 0; i < n; i++) if (near[i] && M[i]) { id[i] = nodes.length; nodes.push(i); }
  const N = nodes.length; if (!N || N > 60000) return;
  const K = steps.length, bits = new Uint32Array(N), usedSet = new Set();
  for (let k = 0; k < N; k++) {
    const i = nodes[k], x = i % w, y = i / w | 0; let s = 1 << (lab[i] & 31);
    for (let dy = -r; dy <= r; dy += r) for (let dx = -r; dx <= r; dx += r) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) s |= 1 << (lab[Y * w + X] & 31); }
    bits[k] = s;
  }
  for (let l = 0; l < K; l++) for (let k = 0; k < N; k++) if (bits[k] & (1 << (l & 31))) { usedSet.add(l); break; }
  const used = [...usedSet];
  const at = (i, l) => { const s = steps[l]; const x = i % w + s[0], y = (i / w | 0) + s[1]; if (x < 0 || y < 0 || x >= w || y >= h) return -1; const j = y * w + x; if (!l) return core[i] ? -1 : j * 5; return bad[j] ? -1 : j * 5; };
  const d5 = (a, b) => a === b ? 0 : a < 0 || b < 0 ? 280 : Math.abs(F[a] - F[b]) + Math.abs(F[a + 1] - F[b + 1]) + Math.abs(F[a + 2] - F[b + 2]) + Math.abs(F[a + 3] - F[b + 3]) + Math.abs(F[a + 4] - F[b + 4]);
  const pair = (i, j, a, b) => a === b ? 0 : d5(at(i, a), at(i, b)) + d5(at(j, a), at(j, b)) + 3;
  const sub = new Int32Array(N);
  for (let round = 0; round < 2; round++) {
    let moved = 0;
    for (let ui = 0; ui < used.length; ui++) {
      const a = used[ui], list = []; let anyDiff = false;
      for (let k = 0; k < N; k++) {
        sub[k] = -1;
        if ((bits[k] & (1 << (a & 31))) && at(nodes[k], a) >= 0) { sub[k] = list.length; list.push(k); if (lab[nodes[k]] !== a) anyDiff = true; }
      }
      const M2 = list.length; if (!M2 || !anyDiff) continue;
      const nb = new Int32Array(M2 * 4).fill(-1), rc = new Float32Array(M2 * 4), tr = new Float32Array(M2);
      for (let m = 0; m < M2; m++) {
        const i = nodes[list[m]], li = lab[i], x = i % w, y = i / w | 0;
        const nbs = [x < w - 1 ? i + 1 : -1, x ? i - 1 : -1, y < h - 1 ? i + w : -1, y ? i - w : -1];
        for (let d = 0; d < 4; d++) {
          const j = nbs[d]; if (j < 0) continue; const lj = lab[j], z = id[j] >= 0 ? sub[id[j]] : -1;
          if (z < 0) tr[m] += pair(i, j, a, lj) - pair(i, j, li, lj);
          else {
            nb[m * 4 + d] = z;
            if (d === 0 || d === 2) { const A0 = pair(i, j, li, lj), B0 = pair(i, j, li, a), C0 = pair(i, j, a, lj); tr[m] += C0 - A0; tr[z] -= C0; rc[m * 4 + d] = Math.max(0, B0 + C0 - A0); }
          }
        }
      }
      const s = xCut(M2, nb, rc, tr);
      for (let m = 0; m < M2; m++) if (s[m] && lab[nodes[list[m]]] !== a) { lab[nodes[list[m]]] = a; moved++; }
    }
    if (!moved) break;
  }
}
/// Đường rõ (mái, chân trời, mép bàn, nếp vải) đi vào lỗ ở bên này và ra ở bên kia.
function xLines(A, m, bad, w, h) {
  const n = w * h, d = xDist(m, w, h), T = new Float32Array(n * 3), ok = i => !bad[i], P = [], out = { on: new Float32Array(n), con: new Float32Array(n), col: new Float32Array(n * 3), steps: [], count: 0 };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (d[i] > 9 || !(ok(i - 1) && ok(i + 1) && ok(i - w) && ok(i + w))) continue; for (let c = 0; c < 3; c++) { const a = A[(i + 1) * 3 + c] - A[(i - 1) * 3 + c], b = A[(i + w) * 3 + c] - A[(i - w) * 3 + c]; T[i * 3] += a * a; T[i * 3 + 1] += b * b; T[i * 3 + 2] += a * b; } }
  for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) {
    const i = y * w + x; if (d[i] <= 2.5 || d[i] > 4.5 || bad[i]) continue; let a = 0, b = 0, c = 0, k = 0; for (let v = -2; v < 3; v++) for (let u = -2; u < 3; u++) { const j = (i + v * w + u) * 3; if (T[j] + T[j + 1] > 0) k++; a += T[j]; b += T[j + 1]; c += T[j + 2]; } if (k < 8) continue;
    const q = Math.sqrt((a - b) ** 2 + 4 * c * c), g = Math.sqrt((a + b + q) / 2 / k); if (g < 12 || q < (a + b) * .45) continue; const t = Math.atan2(2 * c, a - b) / 2; let tx = -Math.sin(t), ty = Math.cos(t); const go = s => { let e = 0; for (let k = 3; k <= 9; k += 2) { const X = Math.round(x + tx * s * k), Y = Math.round(y + ty * s * k); if (X >= 0 && Y >= 0 && X < w && Y < h && m[Y * w + X]) e++; } return e; }, f = go(1), r = go(-1); if (Math.max(f, r) < 2) continue; if (r > f) { tx = -tx; ty = -ty; } P.push({ x, y, tx, ty, g: g * (q / (a + b)) });
  }
  P.sort((a, b) => b.g - a.g); const E = []; for (const p of P) { if (E.length >= 26) break; if (E.every(e => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > 3)) E.push(p); }
  const R = 5, prof = (p, nx, ny) => { const o = new Float32Array((2 * R + 1) * 3); for (let u = -R; u <= R; u++) { let k = 0; for (let s = 0; s < 9; s++) { const X = Math.round(p.x - p.tx * s + nx * u), Y = Math.round(p.y - p.ty * s + ny * u); if (X < 0 || Y < 0 || X >= w || Y >= h || bad[Y * w + X]) continue; k++; for (let c = 0; c < 3; c++) o[(u + R) * 3 + c] += A[(Y * w + X) * 3 + c]; } if (!k) return null; for (let c = 0; c < 3; c++) o[(u + R) * 3 + c] /= k; } return o; }, pairs = [];
  for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) {
    const a = E[i], b = E[j], vx = b.x - a.x, vy = b.y - a.y, len = Math.hypot(vx, vy); if (len < 8 || !m[Math.round(a.y + vy / 2) * w + Math.round(a.x + vx / 2)]) continue; const ux = vx / len, uy = vy / len, ca = a.tx * ux + a.ty * uy, cb = -(b.tx * ux + b.ty * uy); if (ca < .96 || cb < .96) continue;
    const nx = -uy, ny = ux, p = prof(a, nx, ny); if (!p) continue;
    let e = 1e9, q = null, z = 0; for (let t = -4; t <= 4; t++) { const v = prof({ x: b.x + nx * t, y: b.y + ny * t, tx: b.tx, ty: b.ty }, nx, ny); if (!v) continue; let s = Math.abs(t) * .25; for (let k = 0; k < p.length; k++) s += Math.abs(p[k] - v[k]) / p.length; if (s < e) { e = s; q = v; z = t; } } if (!q) continue;
    let lo = 1e9, hi = -1e9; for (let k = 1; k < p.length; k += 3) { lo = Math.min(lo, p[k], q[k]); hi = Math.max(hi, p[k], q[k]); } if (hi - lo < 14 || e > Math.max(16, (hi - lo) * .38)) continue; const dev = Math.abs((a.tx * nx + a.ty * ny) / ca * len - z) + Math.abs((b.tx * nx + b.ty * ny) / cb * len - z);
    pairs.push({ a, b, ux, uy, nx, ny, len, z, p, q, hi: hi - lo, w: 1, sa: ((a.tx * nx + a.ty * ny) / ca - z / len) * .6, sb: ((b.tx * nx + b.ty * ny) / cb - z / len) * .6, s: Math.sqrt(a.g * b.g) * (ca + cb - 1.9) * 10 - e * .8 - dev * 2.2 });
  }
  pairs.sort((a, b) => b.s - a.s); const got = [], side = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  for (const g of pairs) { if (got.length >= 5 || g.s < 6) break; if (got.some(o => o.a === g.a || o.b === g.b || o.a === g.b || o.b === g.a || side(o.a, o.b, g.a) * side(o.a, o.b, g.b) < 0 && side(g.a, g.b, o.a) * side(g.a, g.b, o.b) < 0)) continue; got.push(g); }
  let more = 0; for (const e of E) {
    if (more || e.g < 110 || got.some(o => [o.a, o.b].some(p => Math.hypot(p.x - e.x, p.y - e.y) < 7))) continue; let len = 0; for (let s = 4; s < w + h; s++) { const X = Math.round(e.x + e.tx * s), Y = Math.round(e.y + e.ty * s); if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) break; if (m[Y * w + X]) len = s; else if (len) break; }
    if (len < 8) continue; const p = prof(e, -e.ty, e.tx); if (!p) continue; let lo = 1e9, hi = -1e9; for (let k = 1; k < p.length; k += 3) { lo = Math.min(lo, p[k]); hi = Math.max(hi, p[k]); } if (hi - lo < 24) continue; got.push({ a: e, b: { x: e.x + e.tx * len, y: e.y + e.ty * len }, ux: e.tx, uy: e.ty, nx: -e.ty, ny: e.tx, len, p, q: p, hi: hi - lo, w: .7, sa: 0, sb: 0 }); more++;
  }
  for (const g of got) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!m[i]) continue; const X = x - g.a.x, Y = y - g.a.y, s = (X * g.ux + Y * g.uy) / g.len; if (s < -.02 || s > 1.02) continue; const u = X * g.nx + Y * g.ny - (g.z || 0) * s - g.len * (g.sa * s * (1 - s) ** 2 + g.sb * s * s * (1 - s)), k = 1 - Math.abs(u) / (R + 1); const wt = k * g.w * (g.w < 1 ? 1 - s * .6 : 1); if (k <= .08 || wt <= out.on[i]) continue;
      const f = clamp(u + R, 0, 2 * R - .001), b = f | 0, t = f - b, z = clamp(s); out.on[i] = wt; out.con[i] = 90 / (3 * Math.max(24, g.hi)); for (let c = 0; c < 3; c++) out.col[i * 3 + c] = (g.p[b * 3 + c] * (1 - t) + g.p[b * 3 + 3 + c] * t) * (1 - z) + (g.q[b * 3 + c] * (1 - t) + g.q[b * 3 + 3 + c] * t) * z;
    }
    for (const t of got.length > 3 ? [.4, .75, 1.1] : [.3, .5, .75, 1, 1.3]) for (const s of [1, -1]) out.steps.push([Math.round((g.ux + g.nx * (g.z || 0) / g.len) * (g.len + 8) * t * s), Math.round((g.uy + g.ny * (g.z || 0) / g.len) * (g.len + 8) * t * s)]);
  }
  out.count = got.length; return out;
}
/// Màng bù sáng màu (EraseFuse.compose): giải trên lưới thô quanh vùng vá (≤ 140 ô), trung bình quanh đường ghép, bỏ chỗ lệch lớn (> 36).
function xLevel(I, lab, steps, core, w, h) {
  const n = w * h; let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[y * w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const o = new Float32Array(n * 3); if (x1 < x0) return o;
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2);
  const rw = x1 - x0 + 1, rh = y1 - y0 + 1, a = Math.max(1, Math.ceil(Math.max(rw, rh) / 100)), gw = Math.ceil(rw / a), gh = Math.ceil(rh / a), gn = gw * gh;
  const la = new Uint8Array(gn);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const px = x0 + Math.min(rw - 1, x * a + (a >> 1)), py = y0 + Math.min(rh - 1, y * a + (a >> 1)); la[y * gw + x] = lab[py * w + px]; }
  const jx = new Float32Array(gn * 3), jy = new Float32Array(gn * 3), wx = new Float32Array(gn).fill(1), wy = new Float32Array(gn).fill(1);
  const R = Math.max(2, a + 1), sp = Math.max(1, R / 2 | 0);
  const take = (l, x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return -1; if (!l) return core[y * w + x] ? -1 : (y * w + x) * 3; const u = x + steps[l][0], v = y + steps[l][1]; if (u < 0 || v < 0 || u >= w || v >= h) return -1; return (v * w + u) * 3; };
  const jump = (l, m, X, Y, outArr, idx, wArr, wi) => {
    let t0 = 0, t1 = 0, t2 = 0, cnt = 0;
    for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
      const p = take(l, X + ox * sp, Y + oy * sp), q = take(m, X + ox * sp, Y + oy * sp);
      if (p >= 0 && q >= 0) { t0 += I[p] - I[q]; t1 += I[p + 1] - I[q + 1]; t2 += I[p + 2] - I[q + 2]; cnt++; }
    }
    if (cnt < 4) { wArr[wi] = .05; return; }
    t0 /= cnt; t1 /= cnt; t2 /= cnt; const g = Math.max(Math.abs(t0), Math.abs(t1), Math.abs(t2));
    outArr[idx] = t0; outArr[idx + 1] = t1; outArr[idx + 2] = t2; wArr[wi] = g < 22 ? 1 : Math.max(0, 1 - (g - 22) / 14);
  };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, l = la[i], px = x0 + x * a + (a >> 1), py = y0 + y * a + (a >> 1);
    if (x < gw - 1 && la[i + 1] !== l) jump(l, la[i + 1], px + (a >> 1), py, jx, i * 3, wx, i);
    if (y < gh - 1 && la[i + gw] !== l) jump(l, la[i + gw], px, py + (a >> 1), jy, i * 3, wy, i);
  }
  const A = new Float32Array(gn * 3), sweeps = Math.min(80, Math.max(45, Math.round(Math.max(gw, gh) * .9)));
  for (let k = 0; k < sweeps; k++) {
    const om = k < 5 ? 1 : 1.9;
    for (let o2 = 0; o2 < 2; o2++) for (let y = 0; y < gh; y++) for (let x = (y + o2) & 1; x < gw; x += 2) {
      const i = y * gw + x; if (!la[i]) continue;
      let v0 = 0, v1 = 0, v2 = 0, dn = .0004;
      if (x > 0) { const e = wx[i - 1], p = (i - 1) * 3; v0 += e * (A[p] + jx[p]); v1 += e * (A[p + 1] + jx[p + 1]); v2 += e * (A[p + 2] + jx[p + 2]); dn += e; }
      if (x < gw - 1) { const e = wx[i], p = (i + 1) * 3, j = i * 3; v0 += e * (A[p] - jx[j]); v1 += e * (A[p + 1] - jx[j + 1]); v2 += e * (A[p + 2] - jx[j + 2]); dn += e; }
      if (y > 0) { const e = wy[i - gw], p = (i - gw) * 3; v0 += e * (A[p] + jy[p]); v1 += e * (A[p + 1] + jy[p + 1]); v2 += e * (A[p + 2] + jy[p + 2]); dn += e; }
      if (y < gh - 1) { const e = wy[i], p = (i + gw) * 3, j = i * 3; v0 += e * (A[p] - jy[j]); v1 += e * (A[p + 1] - jy[j + 1]); v2 += e * (A[p + 2] - jy[j + 2]); dn += e; }
      const p = i * 3, inv = 1 / dn;
      A[p] += (v0 * inv - A[p]) * om; A[p + 1] += (v1 * inv - A[p + 1]) * om; A[p + 2] += (v2 * inv - A[p + 2]) * om;
    }
  }
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * w + x, l = lab[i]; if (!l) continue;
    const fx = (x - x0 + .5) / a - .5, fy = (y - y0 + .5) / a - .5, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    let t0 = 0, t1 = 0, t2 = 0, dn = 0;
    for (let dy = 0; dy <= 1; dy++) {
      const v = iy + dy; if (v < 0 || v >= gh) continue; const wy2 = dy ? ty : 1 - ty;
      for (let dx = 0; dx <= 1; dx++) {
        const u = ix + dx; if (u < 0 || u >= gw) continue; const g = v * gw + u;
        if (la[g] === l) { const wt = (dx ? tx : 1 - tx) * wy2; t0 += A[g * 3] * wt; t1 += A[g * 3 + 1] * wt; t2 += A[g * 3 + 2] * wt; dn += wt; }
      }
    }
    if (dn <= .02) for (let d = 1; d <= 3 && !dn; d++) for (let v = Math.max(0, iy - d); v <= Math.min(gh - 1, iy + d); v++) for (let u = Math.max(0, ix - d); u <= Math.min(gw - 1, ix + d); u++) { const g = v * gw + u; if (la[g] === l) { t0 += A[g * 3]; t1 += A[g * 3 + 1]; t2 += A[g * 3 + 2]; dn++; } }
    if (dn > 0) { o[i * 3] = clamp(t0 / dn, -36, 36); o[i * 3 + 1] = clamp(t1 / dn, -36, 36); o[i * 3 + 2] = clamp(t2 / dn, -36, 36); }
  }
  return o;
}
/// Tinh lại từng bước dời theo điểm ảnh dọc đường ghép.
function xTune(A, z, w, h, smp, steps, r) {
  const at = (x, y) => (clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)) * z, size = smp.map(s => s.length), order = steps.map((_, l) => l).filter(l => l && size[l] > 5).sort((a, b) => size[b] - size[a]);
  for (const l of order) {
    const S = smp[l], st = Math.max(1, S.length / 360), P = []; for (let t = 0; t < S.length; t += st) { const [x, y, m] = S[t | 0], j = at(x + steps[m][0], y + steps[m][1]), g = Math.abs(A[at(x + steps[m][0] + 2, y + steps[m][1]) + 1] - A[at(x + steps[m][0] - 2, y + steps[m][1]) + 1]) + Math.abs(A[at(x + steps[m][0], y + steps[m][1] + 2) + 1] - A[at(x + steps[m][0], y + steps[m][1] - 2) + 1]); P.push([x, y, A[j], A[j + 1], A[j + 2], 1 + Math.min(12, g / 8)]); }
    const cost = (dx, dy, cap) => { let s = 0; for (let k = 0; k < P.length; k++) { const p = P[k], j = at(p[0] + dx, p[1] + dy); s += Math.min(110, Math.abs(A[j] - p[2]) + Math.abs(A[j + 1] - p[3]) + Math.abs(A[j + 2] - p[4])) * p[5]; if (s > cap) return s; } return s; };
    const [X, Y] = steps[l]; let bx = X, by = Y, best = cost(X, Y, 1e12) * .985; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const c = cost(X + a, Y + b, best); if (c < best) { best = c; bx = X + a; by = Y + b; } } steps[l] = [bx, by];
  }
}
function xSeams(lab, core, w, h, K, map) {
  const o = Array.from({ length: K }, () => []);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, a = lab[i]; if (x < w - 1 && lab[i + 1] !== a) { const b = lab[i + 1]; if (a && b) { o[a].push([...map(x, y), b]); o[b].push([...map(x + 1, y), a]); } else if (a) o[a].push([...map(x + 1, y), 0]); else o[b].push([...map(x, y), 0]); } if (y < h - 1 && lab[i + w] !== a) { const b = lab[i + w]; if (a && b) { o[a].push([...map(x, y), b]); o[b].push([...map(x, y + 1), a]); } else if (a) o[a].push([...map(x, y + 1), 0]); else o[b].push([...map(x, y), 0]); } }
  return o;
}
const xMask = (m, w, h, W, H) => { const o = new Uint8Array(W * H); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) o[Math.min(H - 1, y * H / h | 0) * W + Math.min(W - 1, x * W / w | 0)] = 1; return o; };
/// Chấm độ lộ (EraseFuse.judge tối ưu tốc độ): hạt, nét, lạ, vệt mép (trừ viền giả), quầng, vạch gãy, đốm lặp gần.
function xFake(I, M, w, h, extra) {
  let bx0 = w, bx1 = -1, by0 = h, by1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (M[y * w + x]) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  if (bx1 < bx0) return { total: 0 };
  const size = Math.max(bx1 - bx0, by1 - by0) + 1, rim = Math.min(140, Math.max(36, size * .5 | 0));
  const X0 = Math.max(0, bx0 - rim), Y0 = Math.max(0, by0 - rim), X1 = Math.min(w, bx1 + 1 + rim), Y1 = Math.min(h, by1 + 1 + rim), W = X1 - X0, H = Y1 - Y0, N = W * H;
  const C = new Float32Array(N * 3), L = new Float32Array(N), on = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, g = (Y0 + y) * w + X0 + x;
    const r = I[g * 3], gr = I[g * 3 + 1], b = I[g * 3 + 2]; C[i * 3] = r; C[i * 3 + 1] = gr; C[i * 3 + 2] = b; L[i] = .3 * r + .59 * gr + .11 * b; on[i] = M[g] ? 1 : 0;
  }
  // 1. khối 8/16: hạt, nét, lạ
  const B = Math.min(bx1 - bx0, by1 - by0) >= 64 ? 16 : 8, ins = [], outs = [], lv = new Float32Array(B * B), nx = new Float32Array(B * B);
  for (let y = 0; y <= H - B; y += B) for (let x = 0; x <= W - B; x += B) {
    let k = 0; for (let v = y; v < y + B; v++) for (let u = x; u < x + B; u++) k += on[v * W + u];
    if (k > 0 && k < B * B * .9) continue;
    let m0 = 0, m1 = 0, m2 = 0;
    for (let v = 0; v < B; v++) for (let u = 0; u < B; u++) { const q = (y + v) * W + x + u; m0 += C[q * 3]; m1 += C[q * 3 + 1]; m2 += C[q * 3 + 2]; lv[v * B + u] = L[q]; }
    const invA = 1 / (B * B); m0 *= invA; m1 *= invA; m2 *= invA;
    const e = [0, 0, 0, 0]; let n0 = B, d = 0, cur = lv, nxt = nx;
    while (n0 > 1 && d < 4) {
      const t = n0 >> 1; let s = 0;
      for (let v = 0; v < t; v++) for (let u = 0; u < t; u++) {
        const a = cur[2 * v * n0 + 2 * u], b = cur[2 * v * n0 + 2 * u + 1], c0 = cur[(2 * v + 1) * n0 + 2 * u], f = cur[(2 * v + 1) * n0 + 2 * u + 1], q = (a + b + c0 + f) * .25;
        nxt[v * t + u] = q; s += (a - q) ** 2 + (b - q) ** 2 + (c0 - q) ** 2 + (f - q) ** 2;
      }
      e[d++] = Math.sqrt(s / (n0 * n0)); const tmp = cur; cur = nxt; nxt = tmp; n0 = t;
    }
    (k > 0 ? ins : outs).push([x, y, m0, m1, m2, Math.log2(e[0] + .45), Math.log2(e[1] + .45), Math.log2(e[2] + .45), Math.log2(e[3] + .45)]);
  }
  const thin = (a, lim) => { if (a.length <= lim) return a; const s = a.length / lim, o = []; for (let t = 0; t < a.length; t += s) o.push(a[t | 0]); return o; };
  const inS = thin(ins, 60), outS = thin(outs, 140); let grain = 0, crisp = 0, alien = 0;
  if (inS.length >= 3 && outS.length >= 10) {
    const topD = new Float32Array(7), topI = new Int32Array(7), tmp7 = new Float32Array(7), invSz = .8 / size;
    const look = (b, skip) => {
      let cnt = 0; const bx = b[0], by = b[1], bm0 = b[2], bm1 = b[3], bm2 = b[4], be2 = b[7], be3 = b[8];
      for (let i = 0; i < outS.length; i++) {
        const o = outS[i]; if (skip && Math.abs(o[0] - bx) <= B && Math.abs(o[1] - by) <= B) continue;
        const d0 = bm0 - o[2], d1 = bm1 - o[3], d2 = bm2 - o[4], dx = o[0] - bx, dy = o[1] - by;
        const s = Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2) * .1111 + Math.abs(be2 - o[7]) * .9 + Math.abs(be3 - o[8]) * .7 + Math.sqrt(dx * dx + dy * dy) * invSz;
        if (cnt < 7) { let k = cnt++; while (k > 0 && s < topD[k - 1]) { topD[k] = topD[k - 1]; topI[k] = topI[k - 1]; k--; } topD[k] = s; topI[k] = i; }
        else if (s < topD[6]) { let k = 6; while (k > 0 && s < topD[k - 1]) { topD[k] = topD[k - 1]; topI[k] = topI[k - 1]; k--; } topD[k] = s; topI[k] = i; }
      }
      if (!cnt) return [0, 0, 0];
      const med = f => { for (let k = 0; k < cnt; k++) tmp7[k] = outS[topI[k]][f]; const sub = tmp7.subarray(0, cnt); sub.sort(); return sub[cnt >> 1]; };
      return [topD[0], b[5] - med(5), (b[6] - med(6) + b[7] - med(7)) * .5];
    };
    const a = inS.map(b => look(b, false)), z = thin(outS, 60).map(b => look(b, true));
    const q = (v, t) => { const s = Float32Array.from(v).sort(); return s[Math.min(s.length - 1, s.length * t | 0)]; };
    const off = idx => { const u = a.map(x => x[idx]), v = z.map(x => x[idx]); return Math.max(Math.abs(q(u, .5) - q(v, .5)), Math.max(0, q(v, .2) - q(u, .2)) * .8); };
    grain = clamp((off(1) - .16) / 1.0); crisp = clamp((off(2) - .2) / 1.1);
    const lim = q(z.map(x => x[0]), .92) * 1.35 + .35; let al = 0; for (let i = 0; i < a.length; i++) if (a[i][0] > lim) al++;
    alien = clamp((al / a.length - .06) * 1.5);
  }
  // 2. vệt mép & quầng chỉ tính khoảng cách trong khung chặt quanh lỗ
  const mx0 = Math.max(0, bx0 - X0 - 15), my0 = Math.max(0, by0 - Y0 - 15), mx1 = Math.min(W, bx1 - X0 + 16), my1 = Math.min(H, by1 - Y0 + 16), mw = mx1 - mx0, mh = my1 - my0;
  const subOn = new Uint8Array(mw * mh), subInv = new Uint8Array(mw * mh);
  for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { const v = on[(my0 + y) * W + mx0 + x]; subOn[y * mw + x] = v; subInv[y * mw + x] = v ? 0 : 1; }
  const dinS = xDist(subInv, mw, mh), doutS = xDist(subOn, mw, mh), G = 24, cw = Math.ceil(W / G), ch = Math.ceil(H / G), cn = cw * ch;
  const i1 = new Float32Array(cn * 4), o1 = new Float32Array(cn * 4), o2 = new Float32Array(cn * 4), c1 = new Float32Array(cn * 4), c2 = new Float32Array(cn * 4);
  const cross = new Float32Array(cn), crossN = new Float32Array(cn), sideS = new Float32Array(cn), sideN = new Float32Array(cn), clean = new Uint8Array(cn).fill(1);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on[y * W + x]) clean[(y / G | 0) * cw + (x / G | 0)] = 0;
  for (let y = 0; y < mh - 1; y++) for (let x = 0; x < mw - 1; x++) {
    const sy = my0 + y, sx = mx0 + x, i = sy * W + sx, si = y * mw + x, g = (sy / G | 0) * cw + (sx / G | 0), g4 = g * 4, r = C[i * 3], gr = C[i * 3 + 1], b = C[i * 3 + 2];
    if (subOn[si]) { if (dinS[si] <= 3) { i1[g4] += r; i1[g4 + 1] += gr; i1[g4 + 2] += b; i1[g4 + 3]++; } }
    else {
      const d = doutS[si];
      if (d <= 3) { o1[g4] += r; o1[g4 + 1] += gr; o1[g4 + 2] += b; o1[g4 + 3]++; }
      else if (d > 8 && d <= 13) { o2[g4] += r; o2[g4 + 1] += gr; o2[g4 + 2] += b; o2[g4 + 3]++; }
      if (d > 7 && d <= 10) { c1[g4] += r; c1[g4 + 1] += gr; c1[g4 + 2] += b; c1[g4 + 3]++; }
      else if (d > 10 && d <= 13) { c2[g4] += r; c2[g4 + 1] += gr; c2[g4 + 2] += b; c2[g4 + 3]++; }
    }
    const e1 = Math.abs(L[i] - L[i + 1]), e2 = Math.abs(L[i] - L[i + W]);
    if (subOn[si] !== subOn[si + 1]) { cross[g] += e1; crossN[g]++; } else if (doutS[si] < 12 && dinS[si] < 12) { sideS[g] += e1; sideN[g]++; }
    if (subOn[si] !== subOn[si + mw]) { cross[g] += e2; crossN[g]++; } else if (doutS[si] < 12 && dinS[si] < 12) { sideS[g] += e2; sideN[g]++; }
  }
  const natAll = [];
  for (let Y = 0; Y < ch - 1; Y++) for (let X = 0; X < cw - 1; X++) if (clean[Y * cw + X]) natAll.push([X, Y]);
  const natPick = thin(natAll, 36), nat = [];
  for (let ni = 0; ni < natPick.length; ni++) {
    const [X, Y] = natPick[ni]; let a0 = 0, b0 = 0;
    for (let t = 0; t < 2; t++) {
      const sr = new Float32Array(8), sg = new Float32Array(8), sb = new Float32Array(8);
      for (let k = 0; k < 8; k++) { let mr = 0, mg = 0, mb = 0; for (let l = 0; l < G; l += 2) for (let e = 0; e < 3; e++) { const q = (t ? (Y * G + k * 3 + e) * W + X * G + l : (Y * G + l) * W + X * G + k * 3 + e) * 3; mr += C[q]; mg += C[q + 1]; mb += C[q + 2]; } sr[k] = mr / (G * 1.5); sg[k] = mg / (G * 1.5); sb[k] = mb / (G * 1.5); }
      for (let k = 0; k < 7; k++) a0 += Math.max(Math.abs(sr[k + 1] - sr[k]), Math.abs(sg[k + 1] - sg[k]), Math.abs(sb[k + 1] - sb[k])) / 14;
      for (let k = 0; k < 5; k++) b0 += Math.max(Math.abs(sr[k + 3] - sr[k]), Math.abs(sg[k + 3] - sg[k]), Math.abs(sb[k + 3] - sb[k])) / 10;
    }
    nat.push([X, Y, a0, b0]);
  }
  const bigD = (A, a4, B, b4) => Math.max(Math.abs(A[a4] / A[a4 + 3] - B[b4] / B[b4 + 3]), Math.abs(A[a4 + 1] / A[a4 + 3] - B[b4 + 1] / B[b4 + 3]), Math.abs(A[a4 + 2] / A[a4 + 3] - B[b4 + 2] / B[b4 + 3]));
  const seam = [], fake = [], rough = [], halo = [];
  for (let Y = 0; Y < ch; Y++) for (let X = 0; X < cw; X++) {
    const g = Y * cw + X, g4 = g * 4, real = i1[g4 + 3] >= 14 && o1[g4 + 3] >= 14, sham = c1[g4 + 3] >= 14 && c2[g4 + 3] >= 14;
    if (!real && !sham) continue;
    let a0 = 2, b0 = 3;
    if (nat.length) { const near = nat.map(v => [(v[0] - X) ** 2 + (v[1] - Y) ** 2, v[2], v[3]]).sort((p, q) => p[0] - q[0]).slice(0, 6); a0 = near.reduce((s, v) => s + v[1], 0) / near.length; b0 = near.reduce((s, v) => s + v[2], 0) / near.length; }
    if (sham) fake.push(clamp((bigD(c1, g4, c2, g4) - a0 * 1.7 * (1 + 8 / Math.sqrt(Math.min(c1[g4 + 3], c2[g4 + 3]))) - .9) / 7));
    if (!real) continue;
    const few = 1 + 8 / Math.sqrt(Math.min(i1[g4 + 3], o1[g4 + 3]));
    seam.push(clamp((bigD(i1, g4, o1, g4) - a0 * 1.7 * few - .9) / 7));
    if (crossN[g] > 6 && sideN[g] > 40) rough.push(clamp((Math.log2((cross[g] / crossN[g] + .5) / (sideS[g] / sideN[g] + .5)) - .35) / 1.4));
    if (o2[g4 + 3] > 20) halo.push(clamp((bigD(o1, g4, o2, g4) - b0 * 2.2 * few - 2) / 14));
  }
  const worst = v => { if (!v.length) return 0; v.sort((a, b) => b - a); const m = Math.max(1, v.length >> 2); return .5 * v.reduce((a, b) => a + b, 0) / v.length + .5 * v.slice(0, m).reduce((a, b) => a + b, 0) / m; };
  const sSeam = Math.max(0, worst(seam) - worst(fake)), sRough = worst(rough), sHalo = worst(halo);
  // 3. vạch thật chạm mép bị gãy
  const z = Math.max(1, size / 80 | 0), lw = W / z | 0, lh = H / z | 0, ln2 = lw * lh;
  const ls = new Float32Array(ln2), lo = new Uint8Array(ln2), li = new Uint8Array(ln2), gx = new Float32Array(ln2), gy = new Float32Array(ln2);
  for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { let s = 0, k = 0; for (let v = y * z; v < y * z + z; v++) for (let u = x * z; u < x * z + z; u++) { const q = v * W + u; s += L[q]; k += on[q]; } const j = y * lw + x; ls[j] = s / (z * z); lo[j] = k * 2 > z * z ? 1 : 0; li[j] = lo[j] ? 0 : 1; }
  if (lw > 8 && lh > 8) for (let y = 1; y < lh - 1; y++) for (let x = 1; x < lw - 1; x++) {
    const i = y * lw + x;
    gx[i] = (ls[i + 1 - lw] + 2 * ls[i + 1] + ls[i + 1 + lw] - ls[i - 1 - lw] - 2 * ls[i - 1] - ls[i - 1 + lw]) * .25;
    gy[i] = (ls[i - 1 + lw] + 2 * ls[i + lw] + ls[i + 1 + lw] - ls[i - 1 - lw] - 2 * ls[i - lw] - ls[i + 1 - lw]) * .25;
  }
  const ld = xDist(lo, lw, lh), lni = xDist(li, lw, lh), mags = new Float32Array(ln2); let mn = 0;
  for (let i = 0; i < ln2; i++) if (!lo[i]) mags[mn++] = Math.hypot(gx[i], gy[i]); const mSub = mags.subarray(0, mn); mSub.sort();
  const thr = Math.max(17, mn ? mSub[(mn - 1) * .88 | 0] : 17);
  const follow = (x, y, s, at) => {
    const i = y * lw + x, m = Math.hypot(gx[i], gy[i]), ex = gx[i] / m, ey = gy[i] / m, tx = -ey * s, ty = ex * s; let keep = 0;
    for (let ai = 0; ai < at.length; ai++) for (let o = -2; o <= 2; o++) { const u = Math.round(x + tx * at[ai] + ex * o), v = Math.round(y + ty * at[ai] + ey * o); if (u < 1 || v < 1 || u >= lw - 1 || v >= lh - 1) return null; const p = v * lw + u, dot = gx[p] * ex + gy[p] * ey; if (dot > keep) keep = dot; }
    return clamp(1 - keep / (.5 * m));
  };
  const isLine = (x, y, s) => { const a = follow(x, y, s, [3, 4, 5]), b = follow(x, y, s, [6, 7, 8]); return a !== null && a < .35 && b !== null && b < .5; };
  let brk = 0, bw2 = 0, base = 0, sw2 = 0;
  if (lw > 14 && lh > 14) for (let y = 2; y < lh - 2; y++) for (let x = 2; x < lw - 2; x++) {
    const i = y * lw + x, m = Math.hypot(gx[i], gy[i]); if (m < thr) continue;
    const edge = !lo[i] ? ld[i] >= 1.5 && ld[i] <= 2.6 : lni[i] >= 1.5 && lni[i] <= 2.6, far = !lo[i] && ld[i] > 9;
    if (edge) { const f = !lo[i] ? ld : lni, nx2 = f[i + 1] - f[i - 1], ny2 = f[i + lw] - f[i - lw], nn = Math.hypot(nx2, ny2); if (nn < .4) continue; const dot = (-gy[i] * nx2 + gx[i] * ny2) / (m * nn); if (Math.abs(dot) < .55 || !isLine(x, y, dot > 0 ? 1 : -1)) continue; const k = follow(x, y, dot > 0 ? -1 : 1, [3, 4, 5]); if (k !== null) { brk += k * m; bw2 += m; } }
    else if (far && ((x + y) & 1) === 0) for (const s of [1, -1]) if (isLine(x, y, -s)) { const k = follow(x, y, s, [3, 4, 5]); if (k !== null) { base += k * m; sw2 += m; } }
  }
  const sLine = bw2 > thr * 3 ? clamp((brk / bw2 - (sw2 > 0 ? base / sw2 : .1) * 1.15 - .07) * 1.7) * Math.min(1, bw2 / thr / 18) : 0;
  // 4. đốm/góc chép lặp gần
  let rep = 0;
  if (extra && extra.steps && extra.steps.length > 1 && ln2 > 16) {
    const g4 = new Float32Array(ln2 * 4); for (let i = 0; i < ln2; i++) { g4[i * 4] = gx[i] * gx[i]; g4[i * 4 + 1] = gy[i] * gy[i]; g4[i * 4 + 2] = gx[i] * gy[i]; g4[i * 4 + 3] = 1; }
    const J = xBox4(g4, lw, lh, 3), D = new Float32Array(ln2), outD = new Float32Array(ln2); let on2 = 0;
    for (let i = 0; i < ln2; i++) { const k = i * 4, a = J[k] / J[k + 3], b = J[k + 1] / J[k + 3], c = J[k + 2] / J[k + 3], h0 = (a + b) * .5; D[i] = Math.sqrt(Math.max(0, h0 - Math.sqrt((a - b) ** 2 * .25 + c * c))); if (!lo[i]) outD[on2++] = D[i]; }
    const dSub = outD.subarray(0, on2); dSub.sort(); const sd = Math.max(2, on2 ? dSub[on2 * .9 | 0] : 2);
    let cnt = 0, acc = 0;
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) if (lo[y * lw + x]) {
      cnt++; const u = X0 + x * z + (z >> 1), v = Y0 + y * z + (z >> 1), l = extra.lab[v * w + u];
      if (l <= 0 || l >= extra.steps.length) continue;
      const e = D[y * lw + x] / sd; if (e > 1.3) acc += Math.min(1, (e - 1.3) / 1.2) * Math.exp(-Math.hypot(extra.steps[l][0], extra.steps[l][1]) / (1.6 * size));
    }
    rep = Math.min(1, acc / Math.max(1, cnt) * 10);
  }
  const parts = { edge: Math.max(sSeam, sRough * .8), grain, sharp: crisp, odd: alien, broken: sLine, rep, halo: sHalo };
  const s = 100 * (1 - (1 - .9 * parts.edge) * (1 - .75 * parts.grain) * (1 - .75 * parts.sharp) * (1 - .7 * parts.odd) * (1 - .75 * parts.broken) * (1 - .5 * parts.rep) * (1 - .55 * parts.halo));
  return { total: s, ...parts };
}
/// Nền quanh lỗ có trơn không (EraseFuse.plain).
function xPlain(A, cls, w, h, box) {
  const [bx0, by0, bx1, by1] = box, g = Math.max(6, Math.max(bx1 - bx0, by1 - by0) / 3 | 0), a4 = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) if (cls[i] === 0 || cls[i] === 2) { a4[i * 4] = A[i * 3]; a4[i * 4 + 1] = A[i * 3 + 1]; a4[i * 4 + 2] = A[i * 3 + 2]; a4[i * 4 + 3] = 1; }
  const m = xBox4(a4, w, h, Math.max(2, g / 3 | 0)), e = [];
  for (let y = Math.max(0, by0 - g); y <= Math.min(h - 1, by1 + g); y++) for (let x = Math.max(0, bx0 - g); x <= Math.min(w - 1, bx1 + g); x++) {
    const i = y * w + x, k = i * 4; if (a4[k + 3] > 0 && m[k + 3] > .5) {
      const l1 = .3 * a4[k] + .59 * a4[k + 1] + .11 * a4[k + 2], l2 = (.3 * m[k] + .59 * m[k + 1] + .11 * m[k + 2]) / m[k + 3];
      e.push(Math.abs(l1 - l2));
    }
  }
  e.sort((a, b) => a - b); return e.length > 0 && e[e.length * .9 | 0] < 5;
}
/// Dựng một ứng viên từ bản đồ nhãn cỡ nhỏ (nhích bước dời, dời đường ghép mịn, bù sáng màu mượt, chấm điểm).
function xBuildCand(I, Fw, w, h, core, M, bad, W, H, f, labLo, stLo, kind, cost) {
  const n = w * h, use = [0], re = new Map([[0, 0]]);
  for (let i = 0; i < W * H; i++) if (labLo[i] && !re.has(labLo[i])) { re.set(labLo[i], use.length); use.push(labLo[i]); }
  const labS = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) labS[i] = re.get(labLo[i]) || 0;
  const steps = use.map(l => [Math.round(stLo[l][0] * w / W), Math.round(stLo[l][1] * h / H)]);
  let lab;
  if (f < 1) {
    lab = new Uint8Array(n); const v = new Float32Array(use.length), fallback = use.length > 1 ? 1 : 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!M[i]) continue;
      const fx = clamp((x + .5) * W / w - .5, 0, W - 1), fy = clamp((y + .5) * H / h - .5, 0, H - 1), a = fx | 0, d = fy | 0, a1 = Math.min(W - 1, a + 1), d1 = Math.min(H - 1, d + 1), u = fx - a, t = fy - d;
      const j0 = labS[d * W + a], j1 = labS[d * W + a1], j2 = labS[d1 * W + a], j3 = labS[d1 * W + a1];
      v[j0] += (1 - u) * (1 - t); v[j1] += u * (1 - t); v[j2] += (1 - u) * t; v[j3] += u * t;
      let bestL = 0, bv = -1;
      for (const l of [j0, j1, j2, j3]) { if ((l || !core[i]) && v[l] > bv) { bv = v[l]; bestL = l; } }
      v[j0] = v[j1] = v[j2] = v[j3] = 0; lab[i] = bestL || (core[i] ? fallback : 0);
    }
    xTune(I, 3, w, h, xSeams(lab, core, w, h, steps.length, (x, y) => [x, y]), steps, Math.ceil(.5 / f) + 1);
    xPolish(Fw, w, h, core, M, bad, lab, steps, f);
  } else lab = labS;
  const corr = xLevel(I, lab, steps, core, w, h), out = I.slice();
  for (let i = 0; i < n; i++) if (lab[i]) {
    const s = steps[lab[i]], j = (clamp((i / w | 0) + s[1], 0, h - 1) * w + clamp(i % w + s[0], 0, w - 1)) * 3;
    out[i * 3] = clamp(I[j] + corr[i * 3], 0, 255); out[i * 3 + 1] = clamp(I[j + 1] + corr[i * 3 + 1], 0, 255); out[i * 3 + 2] = clamp(I[j + 2] + corr[i * 3 + 2], 0, 255);
  }
  const s = xFake(out, core, w, h, { lab, steps });
  return { kind, lab, steps, corr, s, cost };
}
/// Tính "công thức vá" cho hình it. src: {width, height, read(x, y, w, h) → RGBA đúng cỡ}. null nếu vùng quá rộng.
function xPlan(src, it, all = [], only) {
  const SW = src.width, SH = src.height, b = xBox(SW, SH, it), cw = b.x1 - b.x0, ch = b.y1 - b.y0, big = Math.max(SW, SH), F = src.read(b.x0, b.y0, cw, ch);
  const k = Math.min(1, 480 / Math.max(cw, ch)), w = Math.max(16, Math.round(cw * k)), h = Math.max(16, Math.round(ch * k)), n = w * h, kx = w / cw, ky = h / ch, I = xDown(F, cw, ch, w, h);
  const to = p => p.map(q => [(q[0] * SW - b.x0) * kx, (q[1] * SH - b.y0) * ky]), core0 = new Uint8Array(n), ban = new Uint8Array(n);
  xRaster(core0, w, h, to(it.poly || it.line), !!it.line, it.line ? Math.max(1.5, b.g * kx) : 1);
  for (const o of all) if (o !== it) xRaster(ban, w, h, to(o.poly || o.line), !!o.line, Math.max(2, o.line ? (o.width || 0) * big * .75 * kx : 2));
  const solve = doShadow => {
    const core = core0.slice();
    const shade = xShape(I, core, ban, w, h, 1 / kx, doShadow);
    // nới vừa đủ quanh hình vẽ ban đầu (không nới chồng lên quầng/bóng để không lan quá xa vùng vá)
    { const g = Math.max(2, Math.round(Math.max(w, h) * .002 + (it.line ? 0 : b.size * kx * .022))), e0 = xDist(core0, w, h), es = xDist(core, w, h); for (let i = 0; i < n; i++) core[i] = (e0[i] <= g || es[i] <= 1.5) && !ban[i] ? 1 : 0; }
    const band = clamp(Math.round(Math.max(w, h) * .008), 3, 6), dc = xDist(core, w, h), M = new Uint8Array(n), bad = new Uint8Array(n); let na = 0;
    for (let i = 0; i < n; i++) { if (dc[i] <= band && !ban[i]) { M[i] = 1; na++; } bad[i] = core[i] | ban[i]; }
    if (!na || na > n * .75) return null;
    const Fw = xFeat(I, w, h, core);
    let f = Math.min(1, Math.sqrt(2200 / na), 250 / Math.max(w, h)); if (f > .85) f = 1;
    const W = Math.max(16, Math.round(w * f)), H = Math.max(16, Math.round(h * f)), m = xMask(M, w, h, W, H), c = xMask(core, w, h, W, H), bn = xMask(ban, w, h, W, H);
    const A = f === 1 ? I : xShrink(I, core, w, h, W / w, true).im, cls = new Uint8Array(W * H), bd = new Uint8Array(W * H), N = [];
    let bx0 = W, by0 = H, bx1 = 0, by1 = 0;
    for (let i = 0; i < W * H; i++) {
      cls[i] = c[i] ? 1 : bn[i] ? 3 : m[i] ? 2 : 0; bd[i] = c[i] | bn[i];
      if (m[i]) { N.push(i); const x = i % W, y = i / W | 0; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
    }
    const boxLo = [bx0, by0, bx1, by1], feel = xFeel(I, w, h, A, W, H, cls), FA = xFeat(A, W, H, cls), sizeLo = Math.max(bx1 - bx0, by1 - by0) + 1;
    const rank = cd => cd.s.total + (cd.kind === "whole" ? 4.5 + (LN ? 3 : 0) + Math.min(4, cd.cost * .18) : cd.kind === "pm" ? 3 + Math.min(4, cd.cost * .06) : Math.min(4, cd.cost * .06));
    let best = null, LN = 0, stBase = null, mixCand = null; const tried = [];
    const keep = cd => { tried.push([cd.kind, Math.round(cd.s.total)]); if (!best || rank(cd) < rank(best)) best = cd; };
    // 1. ghép nhiều mảng (ShiftFill + đường thẳng + feel)
    if (!only || only === "mix" || only === "flat") {
      const st = xSteps(A, c, bn, W, H, 24), ln = xLines(A, m, bd, W, H), per = xPeriod(I, core, ban, w, h), isPer = new Uint8Array(96);
      if (per) {
        const px = per.px * W / w, py = per.py * H / h, maxK = Math.min(16, Math.ceil(Math.max(W, H) / Math.max(3, Math.hypot(px, py))));
        for (let k = 1; k <= maxK; k++) for (const sg of [1, -1]) {
          const a = Math.round(px * k * sg), e = Math.round(py * k * sg);
          if (Math.abs(a) < 2 && Math.abs(e) < 2) continue;
          let cov = 0; for (let qi = 0; qi < N.length; qi += 3) { const i = N[qi], x = i % W + a, y = (i / W | 0) + e; if (x >= 0 && y >= 0 && x < W && y < H && !bd[y * W + x]) cov++; }
          if (cov < N.length / 3 * .15) continue;
          const idx = st.findIndex(t => Math.abs(t[0] - a) + Math.abs(t[1] - e) <= 1);
          if (idx >= 0 && idx < isPer.length) isPer[idx] = 1; else if (st.length < 80) { isPer[st.length] = 1; st.push([a, e]); }
        }
      }
      for (const [a, e] of ln.steps) if (st.every(t => Math.abs(t[0] - a) + Math.abs(t[1] - e) > 0)) st.push([a, e]);
      LN = ln.count;
      const good = (i, l) => { if (!l) return !c[i]; const x = i % W + st[l][0], y = (i / W | 0) + st[l][1]; return x >= 0 && y >= 0 && x < W && y < H && !bd[y * W + x]; };
      const rnd = xRand(7654321); for (let t = 0; t < 10; t++) { const lack = N.filter(i => { for (let l = 0; l < st.length; l++) if (good(i, l)) return false; return true; }); if (!lack.length) break; const i = lack[rnd() * lack.length | 0]; let bestD = 1e9, s = null; for (let q = 0; q < 240; q++) { const x = rnd() * W | 0, y = rnd() * H | 0; if (bd[y * W + x]) continue; const dx = x - i % W, dy = y - (i / W | 0), e = Math.hypot(dx, dy); if (e < bestD) { bestD = e; s = [dx, dy]; } } if (s) st.push(s); }
      stBase = st;
      const uq = st.uniq;
      const una = (i, l) => {
        if (!l) return 0; const s = st[l], j = i + s[1] * W + s[0];
        if (!c[i]) { const p = i * 5, q = j * 5; return .35 * Math.min(120, Math.abs(FA[q] - FA[p]) + Math.abs(FA[q + 1] - FA[p + 1]) + Math.abs(FA[q + 2] - FA[p + 2]) + Math.abs(FA[q + 3] - FA[p + 3]) + Math.abs(FA[q + 4] - FA[p + 4])); }
        const z = ln.on[i]; if (z) return z * Math.min(150, 2 * (Math.abs(A[j * 3] - ln.col[i * 3]) + Math.abs(A[j * 3 + 1] - ln.col[i * 3 + 1]) + Math.abs(A[j * 3 + 2] - ln.col[i * 3 + 2])) * ln.con[i]);
        return xOdd(feel, j, i) + (uq ? uq[j] * 12 : 0) + (l < isPer.length && isPer[l] ? 0 : (per ? 8 : 0) + (.12 * Math.abs(s[1]) + .05 * Math.abs(s[0])) / sizeLo * 3);
      };
      const ex = xExpand(FA, W, H, c, N, new Uint8Array(W * H), st, good, una, 3, 3);
      mixCand = xBuildCand(I, Fw, w, h, core, M, bad, W, H, f, ex.lab, st, "mix", ex.cost);
      if (!only || only === "mix") keep(mixCand);
    }
    // 2. một mảng nguyên (EraseFuse.whole): chọn bản giá đường ghép nhỏ nhất rồi dựng
    if (!only || only === "whole") {
      const ws = xWhole(A, FA, cls, feel, W, H, boxLo); let bestW = null;
      for (let wi = 0; wi < Math.min(ws.length, 3); wi++) {
        const s = ws[wi], st2 = [[0, 0], s];
        const good2 = (i, l) => { if (!l) return !c[i]; const x = i % W + s[0], y = (i / W | 0) + s[1]; return x >= 0 && y >= 0 && x < W && y < H && !bd[y * W + x]; };
        const una2 = (i, l) => { if (!l) return 0; const j = i + s[1] * W + s[0]; if (!c[i]) { const p = i * 5, q = j * 5; return .35 * Math.min(120, Math.abs(FA[q] - FA[p]) + Math.abs(FA[q + 1] - FA[p + 1]) + Math.abs(FA[q + 2] - FA[p + 2])); } return xOdd(feel, j, i); };
        const ex = xExpand(FA, W, H, c, N, new Uint8Array(W * H), st2, good2, una2, 1, 2);
        if (!bestW || ex.cost < bestW.ex.cost) bestW = { ex, st2 };
      }
      if (bestW) keep(xBuildCand(I, Fw, w, h, core, M, bad, W, H, f, bestW.ex.lab, bestW.st2, "whole", bestW.ex.cost));
    }
    // 3. khớp mảng dẫn (EraseFuse "khớp mảng"): chỉ chạy khi bản trước còn lộ rõ (điểm > 20)
    if ((!only && (!best || best.s.total > 20)) || only === "pm") {
      const pm = xPMGuide(A, c, W, H);
      if (pm) {
        const st2 = (stBase ? stBase.slice(0, 10) : [[0, 0]]);
        for (const [dx, dy] of pm.extra) if (st2.length < 18 && st2.every(t => Math.abs(t[0] - dx) > 1 || Math.abs(t[1] - dy) > 1)) st2.push([dx, dy]);
        const FG = xFeat(pm.guide, W, H, null);
        const good3 = (i, l) => { if (!l) return !c[i]; const x = i % W + st2[l][0], y = (i / W | 0) + st2[l][1]; return x >= 0 && y >= 0 && x < W && y < H && !bd[y * W + x]; };
        const una3 = (i, l) => {
          if (!l) return 0; const s = st2[l], j = i + s[1] * W + s[0], p = i * 5, q = j * 5;
          if (!c[i]) return .35 * Math.min(120, Math.abs(FA[q] - FA[p]) + Math.abs(FA[q + 1] - FA[p + 1]) + Math.abs(FA[q + 2] - FA[p + 2]));
          const d0 = FA[q] - FG[p], d1 = FA[q + 1] - FG[p + 1], d2 = FA[q + 2] - FG[p + 2], d3 = FA[q + 3] - FG[p + 3], d4 = FA[q + 4] - FG[p + 4];
          return xOdd(feel, j, i) + .5 * Math.min(110, Math.max(0, Math.sqrt(d0 * d0 + d1 * d1 + d2 * d2 + d3 * d3 + d4 * d4) - 5));
        };
        const ex = xExpand(FA, W, H, c, N, new Uint8Array(W * H), st2, good3, una3, 2, 4);
        keep(xBuildCand(I, Fw, w, h, core, M, bad, W, H, f, ex.lab, st2, "pm", ex.cost));
      }
    }
    // 4. nền trơn rắc hạt thật (EraseFuse.plain + tone): màng trơn từ vành cộng hạt thật từ bước dời của mix
    if ((!only || only === "flat") && (xPlain(A, cls, W, H, boxLo) || only === "flat" || !best)) {
      const bl = xBlur(I, bad, w, h, 3), bLab = mixCand ? mixCand.lab : null, bSt = mixCand ? mixCand.steps : [[0, 0], [0, 0]];
      let u1 = w, v1 = h, u2 = 0, v2 = 0; for (let i = 0; i < n; i++) if (M[i]) { const x = i % w, y = i / w | 0; u1 = Math.min(u1, x); u2 = Math.max(u2, x); v1 = Math.min(v1, y); v2 = Math.max(v2, y); }
      u1 = Math.max(0, u1 - 6); v1 = Math.max(0, v1 - 6); u2 = Math.min(w - 1, u2 + 6); v2 = Math.min(h - 1, v2 + 6);
      const GW = u2 - u1 + 1, GH = v2 - v1 + 1, G = new Float32Array(GW * GH * 3), kn = new Uint8Array(GW * GH);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const i = (y + v1) * w + x + u1, j = y * GW + x; if (!bad[i] && (!bLab || !bLab[i]) && bl.k[i]) { kn[j] = 1; G[j * 3] = bl.o[i * 3]; G[j * 3 + 1] = bl.o[i * 3 + 1]; G[j * 3 + 2] = bl.o[i * 3 + 2]; } }
      xMembrane(G, kn, GW, GH);
      const corr = new Float32Array(n * 3), out = I.slice(), lab = bLab ? bLab.slice() : new Uint8Array(n);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const i = (y + v1) * w + x + u1, j = y * GW + x;
        if (bLab ? !lab[i] : dc[i] > 1) continue;
        if (!bLab) lab[i] = 1;
        const l = lab[i], s = bSt[l] || [0, 0], sx0 = clamp(x + u1 + s[0], 0, w - 1), sy0 = clamp(y + v1 + s[1], 0, h - 1), q = sy0 * w + sx0;
        for (let c0 = 0; c0 < 3; c0++) { corr[i * 3 + c0] = G[j * 3 + c0]; const z = bLab ? I[q * 3 + c0] - bl.o[q * 3 + c0] : 0; out[i * 3 + c0] = clamp(G[j * 3 + c0] + z, 0, 255); }
      }
      const s = xFake(out, core, w, h);
      keep({ kind: "flat", lab, steps: bSt, corr, s, cost: 1 });
    }
    if (!best) return null;
    return { best, core, shade, lines: LN, tried };
  };
  let res = solve(true); if (!res) return null;
  const worry = r => r.best.s.total + Math.max(0, r.best.cost - 14);
  if (res.shade > 0 && (res.best.s.total > 45 || res.best.cost > 28)) { const alt = solve(false); if (alt && worry(alt) < worry(res)) res = alt; }
  const best = res.best, st = best.steps.map(s => [Math.round(s[0] / kx), Math.round(s[1] / ky)]);
  if (k < .999 && best.kind !== "flat") xTune(F, 4, cw, ch, xSeams(best.lab, res.core, w, h, st.length, (x, y) => [Math.round((x + .5) / kx), Math.round((y + .5) / ky)]), st, Math.ceil(.8 / k) + 1);
  let u1 = w, v1 = h, u2 = 0, v2 = 0; for (let i = 0; i < n; i++) if (best.lab[i]) { const x = i % w, y = i / w | 0; u1 = Math.min(u1, x); u2 = Math.max(u2, x); v1 = Math.min(v1, y); v2 = Math.max(v2, y); }
  const bw = u2 - u1 + 1, bh = v2 - v1 + 1, lab = new Uint8Array(bw * bh), corr = new Int16Array(bw * bh * 3);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = (y + v1) * w + x + u1, j = y * bw + x; lab[j] = best.lab[i]; corr[j * 3] = Math.round(best.corr[i * 3] * 16); corr[j * 3 + 1] = Math.round(best.corr[i * 3 + 1] * 16); corr[j * 3 + 2] = Math.round(best.corr[i * 3 + 2] * 16); }
  const map = { v: 2, kind: best.kind, x0: b.x0 / SW, y0: b.y0 / SH, x1: b.x1 / SW, y1: b.y1 / SH, w, h, bx: u1, by: v1, bw, bh, lab, corr, st: st.flatMap(s => [s[0] / SW, s[1] / SH]), tile: best.tile || null };
  return { map, lines: res.lines, score: Math.round(best.s.total), parts: best.s, tried: res.tried, shade: res.shade, F };
}
/// Cộng phần bù sáng vào một điểm chép. Gần đen, gần trắng thì uốn cong dần: cộng thẳng sẽ chạm 0 hoặc 255, thành cụm đen tuyền hay trắng bệt giữa mảng tối, mảng sáng.
const xAdd = (s, c) => { const t = s + c; return c < 0 ? t >= 16 ? t : Math.min(s, 16 * Math.exp(t / 16 - 1)) : t <= 239 ? t : Math.max(s, 255 - 16 * Math.exp((239 - t) / 16)); };
const xWrap = (v, n) => { v %= 2 * n; return v < n ? v : 2 * n - 1 - v; };
/// Dựng mảnh vá từ công thức ở đúng cỡ của src: chép điểm ảnh gốc theo bước dời, cộng phần bù sáng; ngoài vùng vá giữ nguyên từng điểm. Trả {x, y, w, h, data}.
function xRender(src, m, F0) {
  const SW = src.width, SH = src.height, X0 = m.x0 * SW, Y0 = m.y0 * SH, sx = (m.x1 - m.x0) * SW / m.w, sy = (m.y1 - m.y0) * SH / m.h, { bw, bh, lab, corr } = m, a = Math.round(X0), b = Math.round(Y0), rw = Math.min(SW, Math.round(m.x1 * SW)) - a, rh = Math.min(SH, Math.round(m.y1 * SH)) - b, F = F0 || src.read(a, b, rw, rh);
  const x = Math.max(0, Math.floor(X0 + m.bx * sx) - 2 - a), y = Math.max(0, Math.floor(Y0 + m.by * sy) - 2 - b), W = Math.min(rw, Math.ceil(X0 - a + (m.bx + bw) * sx) + 2) - x, H = Math.min(rh, Math.ceil(Y0 - b + (m.by + bh) * sy) + 2) - y, data = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) data.set(F.subarray(((y + j) * rw + x) * 4, ((y + j) * rw + x + W) * 4), j * W * 4);
  const K = m.st.length / 2, dx = [], dy = []; for (let l = 0; l < K; l++) { dx.push(Math.round(m.st[l * 2] * SW)); dy.push(Math.round(m.st[l * 2 + 1] * SH)); }
  const v = [0, 0, 0], flat = m.kind === "flat", rad = Math.max(2, Math.round(2.5 * sx));
  const put = (i, j, l, cr, cg, cb, wt) => {
    let q; if (!l) { q = ((y + j) * rw + x + i) * 4; v[0] += F[q] * wt; v[1] += F[q + 1] * wt; v[2] += F[q + 2] * wt; return; }
    const ux = clamp(x + i + dx[l], 0, rw - 1), vy = clamp(y + j + dy[l], 0, rh - 1); q = (vy * rw + ux) * 4;
    if (flat) {
      const lx = Math.max(0, ux - rad), rx = Math.min(rw - 1, ux + rad), ty = Math.max(0, vy - rad), by = Math.min(rh - 1, vy + rad);
      const q0 = (ty * rw + lx) * 4, q1 = (ty * rw + rx) * 4, q2 = (by * rw + lx) * 4, q3 = (by * rw + rx) * 4;
      const m0 = (F[q0] + F[q1] + F[q2] + F[q3] + F[q]) * .2, m1 = (F[q0 + 1] + F[q1 + 1] + F[q2 + 1] + F[q3 + 1] + F[q + 1]) * .2, m2 = (F[q0 + 2] + F[q1 + 2] + F[q2 + 2] + F[q3 + 2] + F[q + 2]) * .2;
      v[0] += xAdd(clamp(cr, 0, 255), F[q] - m0) * wt; v[1] += xAdd(clamp(cg, 0, 255), F[q + 1] - m1) * wt; v[2] += xAdd(clamp(cb, 0, 255), F[q + 2] - m2) * wt; return;
    }
    v[0] += xAdd(F[q], cr) * wt; v[1] += xAdd(F[q + 1], cg) * wt; v[2] += xAdd(F[q + 2], cb) * wt;
  };
  const Lb = (u, t) => u < 0 || t < 0 || u >= bw || t >= bh ? 0 : lab[t * bw + u], sharp = Math.max(1, sx / 2.2), soft = sx < 1.6, ws = new Float32Array(K), cc = new Float32Array(K * 3);
  for (let t = -1; t <= bh; t++) {
    const j0 = Math.max(0, Math.ceil(Y0 - b + (m.by + t + .5) * sy - .5 - y)), j1 = Math.min(H, Math.ceil(Y0 - b + (m.by + t + 1.5) * sy - .5 - y));
    for (let u = -1; u <= bw; u++) {
      const a0 = Lb(u, t), a1 = Lb(u + 1, t), a2 = Lb(u, t + 1), a3 = Lb(u + 1, t + 1), same = a0 === a1 && a0 === a2 && a0 === a3; if (same && !a0) continue;
      const i0 = Math.max(0, Math.ceil(X0 - a + (m.bx + u + .5) * sx - .5 - x)), i1 = Math.min(W, Math.ceil(X0 - a + (m.bx + u + 1.5) * sx - .5 - x)), p = (t * bw + u) * 3, q = p + 3, r = p + bw * 3, s = r + 3;
      for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
        const fx = clamp((a + x + i + .5 - X0) / sx - .5 - m.bx - u), fy = clamp((b + y + j + .5 - Y0) / sy - .5 - m.by - t), w0 = (1 - fx) * (1 - fy), w1 = fx * (1 - fy), w2 = (1 - fx) * fy, w3 = fx * fy, o = (j * W + i) * 4; v[0] = v[1] = v[2] = 0;
        if (same) put(i, j, a0, (corr[p] * w0 + corr[q] * w1 + corr[r] * w2 + corr[s] * w3) / 16, (corr[p + 1] * w0 + corr[q + 1] * w1 + corr[r + 1] * w2 + corr[s + 1] * w3) / 16, (corr[p + 2] * w0 + corr[q + 2] * w1 + corr[r + 2] * w2 + corr[s + 2] * w3) / 16, 1);
        else {
          const list = [], add = (l, wt, k) => { if (wt <= 0) return; if (!ws[l]) list.push(l); ws[l] += wt; if (l) for (let c = 0; c < 3; c++) cc[l * 3 + c] += corr[k + c] * wt / 16; }; let S = 0;
          add(a0, w0, p); add(a1, w1, q); add(a2, w2, r); add(a3, w3, s);
          const sh = soft ? 1.5 : sharp;
          for (const l of list) S += clamp((ws[l] - .5) * sh + .5) + 1e-4; for (const l of list) { const g = ws[l]; put(i, j, l, cc[l * 3] / g, cc[l * 3 + 1] / g, cc[l * 3 + 2] / g, (clamp((g - .5) * sh + .5) + 1e-4) / S); ws[l] = 0; cc[l * 3] = cc[l * 3 + 1] = cc[l * 3 + 2] = 0; }
        }
        data[o] = v[0]; data[o + 1] = v[1]; data[o + 2] = v[2];
      }
    }
  }
  return { x: a + x, y: b + y, w: W, h: H, data };
}
/// Đọc điểm ảnh của một khung vẽ (hoặc nguồn mảng số trong bài thử).
function xSource(S) {
  if (S.read) return S;
  return { width: S.width, height: S.height, read: (x, y, w, h) => S.getContext("2d").getImageData(x, y, w, h).data };
}
const toCanvas = r => { const cv = document.createElement("canvas"); cv.width = r.w; cv.height = r.h; const x = cv.getContext("2d"), im = x.createImageData(r.w, r.h); im.data.set(r.data); x.putImageData(im, 0, 0); return { x: r.x, y: r.y, w: r.w, h: r.h, cv }; };
const renderPatch = (S, map) => toCanvas(xRender(xSource(S), map));
// ——— Nét mảnh (dây điện, vết xước): khớp mảng nhiều tầng trên cả sợi. Vùng mảnh luôn có nền thật hai bên nên cách này ít lộ và nhanh hơn cắt luồng ———
/// Nét tô thẳng, dài hơn bề ngang bốn lần, bề ngang không quá 4% cạnh dài
const XTHIN = 9.5e6;            // nét mảnh: vùng đọc tối đa, quá thì về cách cắt luồng (iPhone chỉ cho mỗi khung khoảng 16 triệu điểm)
function xThin(it) {
  if (!it.line || it.line.length < 2) return false; const L = it.line, xs = L.map(p => p[0]), ys = L.map(p => p[1]), size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), wd = (it.width || 0) * 1.5; let len = 0; for (let i = 1; i < L.length; i++) len += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
  return wd <= .0401 && size >= Math.max(.03, wd * 4) && len <= size * 1.3;
}
const FAR = 9000, PR = 3;                                   // nửa cạnh mảng so khớp: 7×7
function fillHole(img, hole, w, h) {            // img: Float32 RGB (0..255), hole: 1 = cần lấp. Trả {img, nx, ny}: chỗ lấy mảng của từng điểm
  const lv = [{ img, hole, w, h }];
  while (true) {                                // thu nhỏ tới khi vùng xoá chỉ còn vài điểm
    const L = lv[lv.length - 1]; if (Math.min(L.w, L.h) < 36 || lv.length > 5) break;
    const W = L.w >> 1, H = L.h >> 1, im = new Float32Array(W * H * 3), ho = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let n = 0, r = 0, g = 0, b = 0, any = 0; for (let k = 0; k < 4; k++) { const p = (2 * y + (k >> 1)) * L.w + 2 * x + (k & 1); if (L.hole[p]) { any = 1; continue; } n++; r += L.img[p * 3]; g += L.img[p * 3 + 1]; b += L.img[p * 3 + 2]; }
      const q = y * W + x; ho[q] = any; if (n) { im[q * 3] = r / n; im[q * 3 + 1] = g / n; im[q * 3 + 2] = b / n; }
    }
    lv.push({ img: im, hole: ho, w: W, h: H });
  }
  let nx, ny, pw, ph, ok = false;
  for (let l = lv.length - 1; l >= 0; l--) {
    const { img: I, hole: O, w: W, h: H } = lv[l], good = new Uint8Array(W * H), T = [], src = [];
    // tổng tích luỹ để biết nhanh mảng nào không dính vùng xoá
    const S = new Int32Array((W + 1) * (H + 1)); for (let y = 0; y < H; y++) for (let x = 0, r = 0; x < W; x++) { r += O[y * W + x]; S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + r; }
    const cnt = (x0, y0, x1, y1) => S[y1 * (W + 1) + x1] - S[y0 * (W + 1) + x1] - S[y1 * (W + 1) + x0] + S[y0 * (W + 1) + x0];
    for (let y = PR; y < H - PR; y++) for (let x = PR; x < W - PR; x++) if (!cnt(x - PR, y - PR, x + PR + 1, y + PR + 1)) { good[y * W + x] = 1; src.push(y * W + x); }
    if (src.length < 20) { if (ok || !l) return null; continue; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (cnt(Math.max(0, x - PR), Math.max(0, y - PR), Math.min(W, x + PR + 1), Math.min(H, y + PR + 1))) T.push(y * W + x);
    const mx = new Int32Array(W * H), my = new Int32Array(W * H), rnd = () => src[Math.random() * src.length | 0];
    const set = (p, x, y) => { x = clamp(x, PR, W - PR - 1); y = clamp(y, PR, H - PR - 1); if (!good[y * W + x]) return false; mx[p] = x; my[p] = y; return true; };
    for (const p of T) {
      const x = p % W, y = p / W | 0; if (ok) { const a = Math.min(pw - 1, x >> 1), b = Math.min(ph - 1, y >> 1), q = b * pw + a; if (nx[q] && set(p, nx[q] * 2 + (x & 1), ny[q] * 2 + (y & 1))) continue; }
      const s = rnd(); mx[p] = s % W; my[p] = s / W | 0;
    }
    if (!ok) {                                  // tầng nhỏ nhất: loang màu từ mép vào để có nền ban đầu
      const u = O.slice(); for (let go = true; go;) { go = false; const add = []; for (let p = 0; p < W * H; p++) if (u[p]) { const x = p % W, y = p / W | 0; let n = 0, r = 0, g = 0, b = 0; for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = Y * W + X; if (!u[q]) { n++; r += I[q * 3]; g += I[q * 3 + 1]; b += I[q * 3 + 2]; } } if (n) add.push([p, r / n, g / n, b / n]); } for (const [p, r, g, b] of add) { I[p * 3] = r; I[p * 3 + 1] = g; I[p * 3 + 2] = b; u[p] = 0; go = true; } }
    }
    const cost = (p, sx, sy, best) => { const x = p % W, y = p / W | 0; let c = 0, n = 0; for (let dy = -PR; dy <= PR; dy++) { const Y = y + dy; if (Y < 0 || Y >= H) continue; for (let dx = -PR; dx <= PR; dx++) { const X = x + dx; if (X < 0 || X >= W) continue; const a = (Y * W + X) * 3, b = ((sy + dy) * W + sx + dx) * 3, r = I[a] - I[b], g = I[a + 1] - I[b + 1], q = I[a + 2] - I[b + 2], k = O[Y * W + X] ? 1 : 2.5; c += (r * r + g * g + q * q) * k; n += k; } if (c > best * n && n > 60) return 1e12; } const ex = (sx - x) / W, ey = (sy - y) / H; return c / n + FAR * (ex * ex + 5 * ey * ey); };
    const vote = () => {
      const A = new Float32Array(W * H * 3), K = new Float32Array(W * H);
      for (const p of T) { const x = p % W, y = p / W | 0, k = 1 / (30 + D[p]); for (let dy = -PR; dy <= PR; dy++) for (let dx = -PR; dx <= PR; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const q = Y * W + X; if (!O[q]) continue; const s = ((my[p] + dy) * W + mx[p] + dx) * 3; A[q * 3] += I[s] * k; A[q * 3 + 1] += I[s + 1] * k; A[q * 3 + 2] += I[s + 2] * k; K[q] += k; } }
      for (let q = 0; q < W * H; q++) if (O[q] && K[q]) { I[q * 3] = A[q * 3] / K[q]; I[q * 3 + 1] = A[q * 3 + 1] / K[q]; I[q * 3 + 2] = A[q * 3 + 2] / K[q]; }
    };
    const D = new Float32Array(W * H); if (ok) vote();
    const inT = new Uint8Array(W * H); for (const p of T) inT[p] = 1;
    for (let it = 0, N = l === 0 ? 3 : l === 1 ? 5 : 8; it < N; it++) {
      for (const p of T) D[p] = cost(p, mx[p], my[p], 1e12);
      for (let pass = 0; pass < 2; pass++) {
        const s = pass ? 1 : -1, n = T.length;
        for (let i = 0; i < n; i++) {
          const p = T[pass ? n - 1 - i : i], x = p % W, y = p / W | 0, tryIt = (a, b) => { a = clamp(a, PR, W - PR - 1); b = clamp(b, PR, H - PR - 1); if (!good[b * W + a]) return; const c = cost(p, a, b, D[p]); if (c < D[p]) { D[p] = c; mx[p] = a; my[p] = b; } };
          if (x + s >= 0 && x + s < W && inT[p + s]) tryIt(mx[p + s] - s, my[p + s]); if (y + s >= 0 && y + s < H && inT[p + s * W]) tryIt(mx[p + s * W], my[p + s * W] - s);
          for (let r = Math.max(W, H) / 2; r > 1; r /= 3) tryIt(mx[p] + (Math.random() * 2 - 1) * r | 0, my[p] + (Math.random() * 2 - 1) * r | 0);
        }
      }
      vote();
    }
    nx = mx; ny = my; pw = W; ph = H; ok = true;
  }
  return ok ? { nx, ny } : null;
}
/// Vá nét mảnh trên khung vẽ S. Trả mảnh vá {x,y,w,h,cv} hoặc null.
/// Diện tích vùng đọc của nét mảnh trên ảnh S, tính như trong eraseThin
function thinArea(S, it) {
  const X = it.line.map(p => p[0] * S.width), Y = it.line.map(p => p[1] * S.height), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y), big = Math.max(S.width, S.height), e = Math.max(big * .0035, (it.width || 0) * big * .75) * 2 + Math.max(big * .06, Math.min(Math.max(x1 - x0, y1 - y0) * .9, big * .4)) + 1;
  return (Math.min(S.width, x1 + e) - Math.max(0, x0 - e)) * (Math.min(S.height, y1 + e) - Math.max(0, y0 - e));
}
function eraseThin(S, it, all = []) {
  const P0 = it.poly || it.line, xs = P0.map(p => p[0] * S.width), ys = P0.map(p => p[1] * S.height), big = Math.max(S.width, S.height);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), g = it.line ? Math.max(big * .0035, (it.width || 0) * big * .75) : Math.max(big * .006, size * .05);
  const hx0 = Math.max(0, Math.min(...xs) - g * 2), hy0 = Math.max(0, Math.min(...ys) - g * 2), hx1 = Math.min(S.width, Math.max(...xs) + g * 2), hy1 = Math.min(S.height, Math.max(...ys) + g * 2);
  const pad = Math.max(big * .06, Math.min(size * .9, big * .4)), x0 = Math.floor(Math.max(0, hx0 - pad)), y0 = Math.floor(Math.max(0, hy0 - pad)), x1 = Math.ceil(Math.min(S.width, hx1 + pad)), y1 = Math.ceil(Math.min(S.height, hy1 + pad)), rw = x1 - x0, rh = y1 - y0; if (rw * rh > XTHIN) return null;
  const k = Math.min(1, 420 / Math.max(rw, rh)), w = Math.max(16, Math.round(rw * k)), h = Math.max(16, Math.round(rh * k)), kx = w / rw, ky = h / rh;
  const C = (a, b) => { const c = document.createElement("canvas"); c.width = a; c.height = b; return [c, c.getContext("2d", { willReadFrequently: true })]; };
  const [a, ax] = C(w, h); ax.imageSmoothingQuality = "high"; ax.drawImage(S, x0, y0, rw, rh, 0, 0, w, h); const d = ax.getImageData(0, 0, w, h).data, im = new Float32Array(w * h * 3); for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) im[i * 3 + c] = d[i * 4 + c];
  const [m, mx] = C(w, h); mx.lineJoin = mx.lineCap = "round"; mx.lineWidth = Math.max(it.line ? 3 : 2, g * 2 * k); mx.beginPath(); P0.forEach((p, i) => mx[i ? "lineTo" : "moveTo"]((p[0] * S.width - x0) * kx, (p[1] * S.height - y0) * ky)); if (!it.line) { mx.closePath(); mx.fill(); } mx.stroke();
  const read = () => { const d = mx.getImageData(0, 0, w, h).data, o = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) o[i] = d[i * 4 + 3] > 20 ? 1 : 0; return o; }, own = read();
  for (const o of all) if (o !== it) { const p = o.poly || o.line; mx.lineWidth = Math.max(3, big * .009 * k, o.line ? (o.width || 0) * big * 1.5 * k : 0); mx.beginPath(); p.forEach((q, i) => mx[i ? "lineTo" : "moveTo"]((q[0] * S.width - x0) * kx, (q[1] * S.height - y0) * ky)); if (!o.line) { mx.closePath(); mx.fill(); } mx.stroke(); }
  const hole = read(); let n = 0; for (const v of hole) n += v;
  if (!n || n > w * h * .72) return null; const low = im.slice(), R = fillHole(im, hole, w, h); if (!R) return null;
  // dựng lại ở cỡ thật: màu theo bản nhỏ, chi tiết chép từ chỗ khớp → nét, không bệt
  const X0 = Math.floor(hx0), Y0 = Math.floor(hy0), W = Math.ceil(hx1) - X0, H = Math.ceil(hy1) - Y0; if (W < 1 || H < 1) return null;
  const reg = C(rw, rh); reg[1].drawImage(S, -x0, -y0); const F = reg[1].getImageData(0, 0, rw, rh).data, [cv, cx] = C(W, H), out = cx.createImageData(W, H), o = out.data;
  const al = new Float32Array(w * h); for (let i = 0; i < w * h; i++) al[i] = own[i]; for (let t = 0; t < 1; t++) { const s = al.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (s[i]) continue; let q = 0; for (let j = -1; j < 2; j++) for (let l = -1; l < 2; l++) q += s[i + j * w + l]; al[i] = q / 12; } }
  const bl = (A, x, y, c, s) => { const i = clamp(Math.floor(x), 0, w - 2), j = clamp(Math.floor(y), 0, h - 2), u = clamp(x - i), v = clamp(y - j), p = (j * w + i) * s + c, q = p + w * s; return (A[p] * (1 - u) + A[p + s] * u) * (1 - v) + (A[q] * (1 - u) + A[q + s] * u) * v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const rx = X0 + x - x0, ry = Y0 + y - y0, lx = (rx + .5) * kx - .5, ly = (ry + .5) * ky - .5, A = clamp(bl(al, lx, ly, 0, 1)), i = (y * W + x) * 4; if (A <= .002) continue;
    const cx0 = clamp(Math.round(lx), 0, w - 1), cy0 = clamp(Math.round(ly), 0, h - 1), q = cy0 * w + cx0, has = R.nx[q] > 0, ox = has ? R.nx[q] - cx0 : 0, oy = has ? R.ny[q] - cy0 : 0;
    const fx = clamp(Math.round(rx + ox / kx), 0, rw - 1), fy = clamp(Math.round(ry + oy / ky), 0, rh - 1), f = (fy * rw + fx) * 4;
    for (let c = 0; c < 3; c++) o[i + c] = bl(im, lx, ly, c, 3) + (has ? F[f + c] - bl(low, lx + ox, ly + oy, c, 3) : 0);
    o[i + 3] = A * 255;
  }
  cx.putImageData(out, 0, 0); reg[0].width = 0; return { x: X0, y: Y0, w: W, h: H, cv };
}
const HARD = 35;
function erasePatch(S, it, all = []) {
  if (xThin(it) && S.getContext) { try { const p = eraseThin(S, it, all); if (p) return p; } catch (e) { console.warn("erase thin", e); } }
  const src = xSource(S), p = xPlan(src, it, all); if (!p) return null;
  return { ...toCanvas(xRender(src, p.map, p.F)), map: p.map, hard: p.score >= HARD };
}
// ——— Tính ở luồng riêng cho màn không đứng ———
function xWork(j) { const src = { width: j.SW, height: j.SH, read: () => j.F }, p = xPlan(src, j.it, j.all); return p && { r: xRender(src, p.map, p.F), map: p.map, score: p.score }; }
if (typeof document === "undefined" && typeof importScripts === "function") {
  self.clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  onmessage = e => { let o = null, err = ""; try { o = xWork(e.data); } catch (x) { err = String(x && x.message || x); } postMessage({ id: e.data.id, o, err }, o ? [o.r.data.buffer] : []); };
}
let xW = null, xNo = 0, xIdle = 0; const xWait = new Map();
async function eraseAsync(S, it, all = []) {
  if (xThin(it) && S.getContext) { try { const p = eraseThin(S, it, all); if (p) return p; } catch (e) { console.warn("erase thin", e); } }
  if (xW === null) try { xW = new Worker("erase.js"); xW.onmessage = e => { const f = xWait.get(e.data.id); xWait.delete(e.data.id); f?.(e.data); }; xW.onerror = e => { e.preventDefault?.(); xW = false; for (const f of xWait.values()) f({ err: "worker" }); xWait.clear(); }; } catch { xW = false; }
  if (!xW) return erasePatch(S, it, all);
  clearTimeout(xIdle); const b = xBox(S.width, S.height, it), F = xSource(S).read(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0), id = ++xNo, a = await new Promise(r => { xWait.set(id, r); xW.postMessage({ id, SW: S.width, SH: S.height, it, all, F }, [F.buffer]); });
  xIdle = setTimeout(() => { if (xW && !xWait.size) { xW.terminate(); xW = null; } }, 20000); if (a.err) { console.error("erase", a.err); return erasePatch(S, it, all); }
  return a.o && { ...toCanvas(a.o.r), map: a.o.map, hard: a.o.score >= HARD };
}
/// S: ảnh đang làm. Nét mảnh chỉ chia đoạn khi cả sợi cần vùng đọc lớn quá trần
function cutWire(it, S) {
  const thin = xThin(it); if (!it.line || it.line.length < 2 || thin && !(S?.width && thinArea(S, it) > XTHIN)) return [it]; const L = it.line, xs = L.map(p => p[0]), ys = L.map(p => p[1]), size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); let len = 0; for (let i = 1; i < L.length; i++) len += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
  if (size < (thin ? .13 : .25) || len > size * 1.3 || (it.width || 0) > size / 6) return [it]; const step = Math.max(thin ? .1 : .12, (it.width || 0) * 6), nho = thin ? .015 : .03, out = []; let cur = [L[0]], d = 0;
  for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], e = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(e / nho)); for (let j = 1; j <= n; j++) { const p = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]; cur.push(p); d += e / n; if (d >= step) { out.push({ line: cur, width: it.width }); cur = [p]; d = 0; } } }
  if (cur.length > 1) out.push({ line: cur, width: it.width }); return out;
}
// ——— Gợi ý chi tiết thừa (chuyển từ Clutter.swift, không dùng mạng) ———
const JW = 1200;
/// Bảng tổng tích luỹ 2D cho mảng 1 kênh, truy vấn tổng khối trong O(1).
function xSat(a, w, h) {
  const W1 = w + 1, s = new Float64Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) {
    let r = 0; const row = y * w, p = (y + 1) * W1, u = y * W1;
    for (let x = 0; x < w; x++) { r += a[row + x]; s[p + x + 1] = s[u + x + 1] + r; }
  }
  return s;
}
function xSum1(a, w, h, r) {
  const S = xSat(a, w, h), W1 = w + 1, o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = y > r ? y - r : 0, y1 = y + r + 1 < h ? y + r + 1 : h, a0 = y0 * W1, a1 = y1 * W1, row = y * w;
    for (let x = 0; x < w; x++) { const x0 = x > r ? x - r : 0, x1 = x + r + 1 < w ? x + r + 1 : w; o[row + x] = S[a1 + x1] - S[a0 + x1] - S[a1 + x0] + S[a0 + x0]; }
  }
  return o;
}
/// Bảo vệ vùng da/mặt/người và cụm chữ dày (không chặn trời, cỏ, đường, tường). Trả Uint8Array(w*h), 1 = giữ.
function xPeople(I, w, h) {
  const f = Math.min(1, 300 / Math.max(w, h)), sw = Math.max(16, Math.round(w * f)), sh = Math.max(16, Math.round(h * f)), sn = sw * sh;
  const skin = new Uint8Array(sn), keepS = new Uint8Array(sn), L = new Float32Array(sn);
  for (let y = 0; y < sh; y++) {
    const sy = Math.min(h - 1, Math.round((y + .5) * h / sh - .5));
    for (let x = 0; x < sw; x++) {
      const sx = Math.min(w - 1, Math.round((x + .5) * w / sw - .5)), q = (sy * w + sx) * 3;
      const r = I[q], g = I[q + 1], b = I[q + 2], i = y * sw + x;
      L[i] = .3 * r + .59 * g + .11 * b;
      if (r > 85 && g > 38 && b > 20 && r > g && r > b && r - Math.min(g, b) > 15 && Math.abs(r - g) > 12) {
        const cb = 128 - .1687 * r - .3313 * g + .5 * b, cr = 128 + .5 * r - .4187 * g - .0813 * b;
        if (cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173) skin[i] = 1;
      }
    }
  }
  // Chỉ giữ mảng da có kích cỡ hợp lý (tránh đốm nhỏ ngẫu nhiên và tránh tường/gỗ phủ cả ảnh)
  const seen = new Uint8Array(sn), st = new Int32Array(sn);
  for (let s = 0; s < sn; s++) if (skin[s] && !seen[s]) {
    let sp = 0, cnt = 0, x0 = sw, x1 = 0, y0 = sh, y1 = 0;
    st[sp++] = s; seen[s] = 1;
    while (sp) {
      const i = st[--sp], x = i % sw, y = i / sw | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let d = 0; d < 4; d++) { const u = x + (d === 0) - (d === 1), v = y + (d === 2) - (d === 3); if (u < 0 || v < 0 || u >= sw || v >= sh) continue; const j = v * sw + u; if (skin[j] && !seen[j]) { seen[j] = 1; st[sp++] = j; } }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (cnt < sn * .0008 || cnt > sn * .35 || (bw * bh) > sn * .55) continue;
    // Mở khung bao trọn mắt, tóc, cổ và thân người dưới mặt
    const gx = Math.max(4, Math.round(bw * .35)), gu = Math.max(5, Math.round(bh * .55)), gd = Math.max(6, Math.round(bh * 1.4));
    for (let y = Math.max(0, y0 - gu); y <= Math.min(sh - 1, y1 + gd); y++) for (let x = Math.max(0, x0 - gx); x <= Math.min(sw - 1, x1 + gx); x++) keepS[y * sw + x] = 1;
  }
  // Cụm chữ / biển hiệu: chỉ chặn mảng cạnh dày đủ rộng (không chặn mẩu rác nhỏ lẻ)
  const ed = new Float32Array(sn);
  for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
    const i = y * sw + x, gx = Math.abs(L[i + 1] - L[i - 1]), gy = Math.abs(L[i + sw] - L[i - sw]);
    ed[i] = (gx > 30 && gy > 20) || gx > 52 ? 1 : 0;
  }
  const em = xSum1(ed, sw, sh, 4), txt = new Uint8Array(sn);
  for (let i = 0; i < sn; i++) if (em[i] > 32) txt[i] = 1;
  seen.fill(0);
  for (let s = 0; s < sn; s++) if (txt[s] && !seen[s]) {
    let sp = 0, x0 = sw, x1 = 0, y0 = sh, y1 = 0; const comp = [];
    st[sp++] = s; seen[s] = 1;
    while (sp) {
      const i = st[--sp], x = i % sw, y = i / sw | 0; comp.push(i);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let d = 0; d < 4; d++) { const u = x + (d === 0) - (d === 1), v = y + (d === 2) - (d === 3); if (u < 0 || v < 0 || u >= sw || v >= sh) continue; const j = v * sw + u; if (txt[j] && !seen[j]) { seen[j] = 1; st[sp++] = j; } }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (bw >= sw * .08 && bw > bh * 1.4 && comp.length >= 40) for (let k = 0; k < comp.length; k++) keepS[comp[k]] = 1;
  }
  const dil = xDilate(keepS, sw, sh, 3), out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) { const Y = Math.min(sh - 1, y * sh / h | 0) * sw; for (let x = 0; x < w; x++) out[y * w + x] = dil[Y + Math.min(sw - 1, x * sw / w | 0)]; }
  return out;
}
/// Khớp bậc hai t = a + b*s + c*s² (Clutter.fit).
function xFitBow(u, t) {
  const n = u.length; if (n <= 20) return null;
  let umin = 1e9, umax = -1e9, usum = 0; for (let i = 0; i < n; i++) { const v = u[i]; usum += v; if (v < umin) umin = v; if (v > umax) umax = v; }
  const c0 = usum / n, m = Math.max(1, (umax - umin) / 2), s = [0, 0, 0, 0, 0], r = [0, 0, 0];
  for (let i = 0; i < n; i++) { const x = (u[i] - c0) / m; let p = 1; for (let k = 0; k < 5; k++) { s[k] += p; if (k < 3) r[k] += p * t[i]; p *= x; } }
  const a = s[2] * s[4] - s[3] * s[3], b = s[1] * s[4] - s[2] * s[3], c = s[1] * s[3] - s[2] * s[2], d = s[0] * a - s[1] * b + s[2] * c;
  if (Math.abs(d) <= 1e-9) return null;
  const x = (r[0] * a - s[1] * (r[1] * s[4] - s[3] * r[2]) + s[2] * (r[1] * s[3] - s[2] * r[2])) / d;
  const y = (s[0] * (r[1] * s[4] - s[3] * r[2]) - r[0] * b + s[2] * (s[1] * r[2] - r[1] * s[2])) / d;
  const z = (s[0] * (s[2] * r[2] - r[1] * s[3]) - s[1] * (s[1] * r[2] - r[1] * s[2]) + r[0] * c) / d;
  return q => { const e = (q - c0) / m; return x + y * e + z * e * e; };
}
/// Dây mảnh sẫm băng qua nền trơn sáng (Clutter.wires).
function xWires(L, satL, keep, w, h) {
  const n = w * h, W1 = w + 1, D = Math.max(3, Math.round(5 * Math.max(w, h) / 1800)), R = 3, nR = (2 * R + 1) ** 2;
  const L2 = new Float32Array(n); for (let i = 0; i < n; i++) L2[i] = L[i] * L[i];
  const satL2 = xSat(L2, w, h), on = new Uint8Array(n);
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const qBox = (S, x, y, r) => S[(y + r + 1) * W1 + x + r + 1] - S[(y - r) * W1 + x + r + 1] - S[(y + r + 1) * W1 + x - r] + S[(y - r) * W1 + x - r];
  const pad = D + R * 2 + 1;
  for (let y = pad; y < h - pad; y++) for (let x = pad; x < w - pad; x++) {
    const i = y * w + x, c = (L[i] * 2 + Math.min(L[i - 1], L[i + 1]) + Math.min(L[i - w], L[i + w])) * .25;
    if (c > 225) continue;
    for (let di = 0; di < 4; di++) {
      const dx = dirs[di][0], dy = dirs[di][1], step = dy * w + dx, a = i + step * D, b = i - step * D;
      const p = L[a], z = L[b], r = Math.min(p, z) - c;
      if (r < 8 || Math.abs(p - z) > .35 * r + 3 || Math.min(p, z) < 95) continue;
      const ax = x + dx * (D + R), ay = y + dy * (D + R), bx = x - dx * (D + R), by = y - dy * (D + R);
      const ma = qBox(satL, ax, ay, R) / nR, mb = qBox(satL, bx, by, R) / nR;
      if (qBox(satL2, ax, ay, R) / nR - ma * ma < 14 && qBox(satL2, bx, by, R) / nR - mb * mb < 14) { on[i] = 1; break; }
    }
  }
  const id = new Uint8Array(n), parts = [], st = new Int32Array(n);
  for (let s = 0; s < n; s++) if (on[s] && !id[s]) {
    let sp = 0; const c = []; st[sp++] = s; id[s] = 1;
    while (sp) {
      const i = st[--sp]; c.push(i); const x = i % w, y = i / w | 0;
      for (let yy = Math.max(0, y - 2); yy <= Math.min(h - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(w - 1, x + 2); xx++) { const j = yy * w + xx; if (on[j] && !id[j]) { id[j] = 1; st[sp++] = j; } }
    }
    if (c.length >= 30) parts.push(c);
  }
  parts.sort((a, b) => b.length - a.length);
  const out = [], done = new Set(), limP = Math.min(40, parts.length), limM = Math.min(80, parts.length);
  for (let ni = 0; ni < limP; ni++) {
    if (done.has(ni)) continue;
    const p = parts[ni]; let xmin = w, xmax = 0, ymin = h, ymax = 0;
    for (let k = 0; k < p.length; k++) { const x = p[k] % w, y = p[k] / w | 0; if (x < xmin) xmin = x; if (x > xmax) xmax = x; if (y < ymin) ymin = y; if (y > ymax) ymax = y; }
    const flat = xmax - xmin >= ymax - ymin;
    if ((flat ? xmax - xmin : ymax - ymin) <= .05 * Math.max(w, h)) continue;
    let u = p.map(i => flat ? i % w : (i / w | 0)), t = p.map(i => flat ? (i / w | 0) : i % w), f = xFitBow(u, t);
    if (!f) continue;
    const mine = new Set([ni]);
    for (let rep = 0; rep < 2; rep++) {
      for (let k = 0; k < limM; k++) if (!mine.has(k) && !done.has(k)) {
        const q = parts[k], a = q.map(i => flat ? i % w : (i / w | 0)), b = q.map(i => flat ? (i / w | 0) : i % w);
        const off = Float32Array.from(a, (v0, idx) => Math.abs(b[idx] - f(v0))).sort();
        if (off[(off.length * .8) | 0] < 4) { mine.add(k); for (let idx = 0; idx < a.length; idx++) { u.push(a[idx]); t.push(b[idx]); } }
      }
      const g = xFitBow(u, t); if (!g) break; f = g;
    }
    let lo = 1e9, hi = -1e9; for (let k = 0; k < u.length; k++) { if (u[k] < lo) lo = u[k]; if (u[k] > hi) hi = u[k]; }
    const off = Float32Array.from(u, (v0, idx) => Math.abs(t[idx] - f(v0))).sort(), bins = ((hi - lo) / 4 | 0) + 1, got = new Uint8Array(bins);
    for (let k = 0; k < u.length; k++) if (Math.abs(t[k] - f(u[k])) < 3.5) got[Math.min(bins - 1, (u[k] - lo) / 4 | 0)] = 1;
    let cov = 0; for (let k = 0; k < bins; k++) cov += got[k];
    const cover = cov / bins, wide = u.length / Math.max(1, hi - lo);
    if (hi - lo < .2 * Math.max(w, h) || cover < .72 || off[(off.length * .85) | 0] > 2.6 || wide > 8) continue;
    let hit = 0, tot = 0; const line = [], stp = Math.max(8, Math.round((hi - lo) / 24));
    for (let s = Math.round(lo); s <= Math.round(hi); s += stp) { const c0 = clamp(Math.round(f(s)), 0, (flat ? h : w) - 1), x = flat ? s : c0, y = flat ? c0 : s; tot++; if (keep[y * w + x]) hit++; line.push([(x + .5) / w, (y + .5) / h]); }
    const sEnd = Math.round(hi), cEnd = clamp(Math.round(f(sEnd)), 0, (flat ? h : w) - 1);
    line.push([((flat ? sEnd : cEnd) + .5) / w, ((flat ? cEnd : sEnd) + .5) / h]);
    if (hit * 3 > tot) continue;
    for (const k of mine) done.add(k);
    out.push({ line, width: clamp(Math.max(wide * 1.1, 4) / Math.max(w, h), .0035, .02), kind: "dây", score: 60 + cover * 20 });
    if (out.length >= 6) break;
  }
  return out;
}
/// Gợi ý chi tiết thừa: mẩu rác nhỏ lẻ trên nền đều, dây điện ngang trời, đốm bụi cảm biến (Clutter.find).
function xJunk(I, w, h, most = 10) {
  if (w < 180 || h < 120) return [];
  const N = w * h, W1 = w + 1, L = new Float32Array(N), A = new Float32Array(N), B = new Float32Array(N);
  for (let i = 0; i < N; i++) { const r = I[i * 3], g = I[i * 3 + 1], b = I[i * 3 + 2]; L[i] = .3 * r + .59 * g + .11 * b; A[i] = (r - g) * .7; B[i] = (b - g) * .7; }
  const mid = new Float32Array(Math.ceil(N / 97)); let mn = 0; for (let i = 0; i < N; i += 97) mid[mn++] = L[i]; mid.subarray(0, mn).sort();
  if (mid[mn >> 1] < 42) return []; // ảnh đêm: đốm sáng là đèn, là sao
  const satL = xSat(L, w, h), satA = xSat(A, w, h), satB = xSat(B, w, h);
  const keep = xPeople(I, w, h), out = xWires(L, satL, keep, w, h), hits = [];
  const dl = new Float32Array(N), da = new Float32Array(N), db = new Float32Array(N), eArr = new Float32Array(N);
  const box = (S, x, y, r) => S[(y + r + 1) * W1 + x + r + 1] - S[(y - r) * W1 + x + r + 1] - S[(y + r + 1) * W1 + x - r] + S[(y - r) * W1 + x - r];
  const hunt = (s, dust) => {
    const r1 = s, r2 = (s * 17 / 10 | 0) + 1, r3 = s * 3 + 2, r4 = s * 8 + 10;
    const edge = r3 + 2; if (w <= edge * 2 + 2 || h <= edge * 2 + 2) return;
    const inv1 = 1 / ((2 * r1 + 1) ** 2), n3 = (2 * r3 + 1) ** 2, inv23 = 1 / (n3 - (2 * r2 + 1) ** 2);
    eArr.fill(0);
    for (let y = r3; y < h - r3; y++) {
      const row = y * w;
      for (let x = r3; x < w - r3; x++) {
        const i = row + x, dL = box(satL, x, y, r1) * inv1 - (box(satL, x, y, r3) - box(satL, x, y, r2)) * inv23;
        dl[i] = dL;
        if (dust) eArr[i] = dL * dL;
        else {
          const dA = box(satA, x, y, r1) * inv1 - (box(satA, x, y, r3) - box(satA, x, y, r2)) * inv23;
          const dB = box(satB, x, y, r1) * inv1 - (box(satB, x, y, r3) - box(satB, x, y, r2)) * inv23;
          da[i] = dA; db[i] = dB; eArr[i] = dL * dL + .8 * (dA * dA + dB * dB);
        }
      }
    }
    const satE = xSat(eArr, w, h), stp = Math.max(1, s >> 1);
    for (let y = edge; y < h - edge; y++) {
      const by0 = y > r4 ? y - r4 : 0, by1 = y + r4 + 1 < h ? y + r4 + 1 : h, a0 = by0 * W1, a1 = by1 * W1, byH = by1 - by0;
      for (let x = edge; x < w - edge; x++) {
        const i = y * w + x; if (keep[i]) continue;
        const ev = eArr[i]; if (dust ? (dl[i] > -1.3 || dl[i] < -16) : ev < 144) continue;
        const bx0 = x > r4 ? x - r4 : 0, bx1 = x + r4 + 1 < w ? x + r4 + 1 : w;
        const bSum = satE[a1 + bx1] - satE[a0 + bx1] - satE[a1 + bx0] + satE[a0 + bx0], d34 = Math.max(1, (bx1 - bx0) * byH - n3);
        const v = Math.max(0, bSum - box(satE, x, y, r3)) / d34, m = Math.sqrt(ev), z = m / Math.sqrt(v + (dust ? .06 : 1.4));
        if (dust ? (z < 7.5 || v > .5) : (z < 10.5 || m < 12)) continue;
        let top = true;
        for (let dv = -s; dv <= s && top; dv += stp) for (let du = -s; du <= s; du += stp) if (eArr[i + dv * w + du] > ev) { top = false; break; }
        if (!top) continue;
        hits.push({ x, y, s, z, dl: dl[i], da: dust ? 0 : da[i], db: dust ? 0 : db[i], dust });
      }
    }
  };
  for (const s of [2, 4, 7, 10]) hunt(s, false);
  for (const s of [5, 8, 12]) hunt(s, true);
  hits.sort((a, b) => b.z - a.z);
  const kept = [], used = new Uint8Array(N), seen = new Uint32Array(N); let mark = 0;
  const st = new Int32Array(16384), longSide = Math.max(w, h);
  for (let hi = 0; hi < Math.min(400, hits.length); hi++) {
    const t = hits[hi], c = t.y * w + t.x; if (used[c] || keep[c]) continue;
    const R = t.s * 4 + 4, x0 = Math.max(1, t.x - R), x1 = Math.min(w - 2, t.x + R), y0 = Math.max(1, t.y - R), y1 = Math.min(h - 2, t.y + R);
    let bgl = 0, bga = 0, bgb = 0, rn = 0; const rL = new Float32Array(48), rA = new Float32Array(48), rB = new Float32Array(48);
    for (let a = 0; a < 48; a++) { const q = a / 48 * 6.2831853, u = t.x + (Math.cos(q) * R | 0), v = t.y + (Math.sin(q) * R | 0); if (u >= 0 && v >= 0 && u < w && v < h) { const i = v * w + u; rL[rn] = L[i]; rA[rn] = A[i]; rB[rn] = B[i]; bgl += L[i]; bga += A[i]; bgb += B[i]; rn++; } }
    if (rn <= 40) continue;
    bgl /= rn; bga /= rn; bgb /= rn; let sd2 = 0;
    for (let k = 0; k < rn; k++) { const d0 = rL[k] - bgl, d1 = rA[k] - bga, d2 = rB[k] - bgb; sd2 += d0 * d0 + d1 * d1 + d2 * d2; }
    const sd = Math.sqrt(sd2 / rn), m = Math.hypot(t.dl, t.da, t.db);
    if (!t.dust && sd * 3.2 > m) continue;
    // Nền phải đều cả tám phía ở tầm rộng hơn
    const D = t.s * 5 + 6, e = Math.max(1, t.s), side = [];
    for (let vv = -1; vv <= 1; vv++) for (let uu = -1; uu <= 1; uu++) if (uu || vv) {
      const sx = t.x + uu * D, sy = t.y + vv * D; if (sx - e < 0 || sy - e < 0 || sx + e >= w || sy + e >= h) continue;
      let q0 = 0, q1 = 0, q2 = 0, cnt = (2 * e + 1) ** 2;
      for (let bb = -e; bb <= e; bb++) for (let aa = -e; aa <= e; aa++) { const i = (sy + bb) * w + sx + aa; q0 += L[i]; q1 += A[i]; q2 += B[i]; }
      side.push([q0 / cnt, q1 / cnt, q2 / cnt]);
    }
    if (side.length < 5) continue;
    let sm0 = 0, sm1 = 0, sm2 = 0; for (const q of side) { sm0 += q[0]; sm1 += q[1]; sm2 += q[2]; }
    sm0 /= side.length; sm1 /= side.length; sm2 /= side.length;
    let wide = 0; for (const q of side) wide = Math.max(wide, Math.hypot(q[0] - sm0, q[1] - sm1, q[2] - sm2));
    if (wide > (t.dust ? 6 : m * .42)) continue;
    const lim = Math.max(t.dust ? .9 : sd * 1.6, m * .42), far = i => t.dust ? (bgl - L[i]) : Math.hypot(L[i] - bgl, A[i] - bga, B[i] - bgb);
    mark++; let sp = 0, outEdge = false, hitKeep = false; const reg = [c]; st[sp++] = c; seen[c] = mark;
    while (sp) {
      const i = st[--sp], x = i % w, y = i / w | 0;
      if (x <= x0 || x >= x1 || y <= y0 || y >= y1 || reg.length >= st.length - 4) { outEdge = true; break; }
      if (keep[i]) { hitKeep = true; break; }
      const nbs = [i - 1, i + 1, i - w, i + w];
      for (let ni = 0; ni < 4; ni++) { const j = nbs[ni]; if (seen[j] !== mark && far(j) > lim) { seen[j] = mark; st[sp++] = j; reg.push(j); } }
    }
    if (outEdge || hitKeep || reg.length < 6) continue;
    const rn2 = reg.length; let cx = 0, cy = 0;
    for (let k = 0; k < rn2; k++) { cx += reg[k] % w; cy += reg[k] / w | 0; }
    cx /= rn2; cy /= rn2; let aa = 0, bb = 0, gg = 0;
    for (let k = 0; k < rn2; k++) { const u = (reg[k] % w) - cx, v = (reg[k] / w | 0) - cy; aa += u * u; bb += v * v; gg += u * v; }
    const q0 = Math.sqrt((aa - bb) ** 2 / 4 + gg * gg), l1 = ((aa + bb) / 2 + q0) / rn2, l2 = Math.max(.15, ((aa + bb) / 2 - q0) / rn2);
    const thin = Math.sqrt(l1 / l2), full = rn2 / (4 * Math.PI * Math.sqrt(l1 * l2)), diam = Math.sqrt(rn2 / Math.PI) * 2;
    if (diam > longSide * .042 || thin > (t.dust ? 1.7 : 4.8) || full < (t.dust ? .72 : .48)) continue;
    if (t.dust) { let g = 0; for (let k = 0; k < rn2; k++) { const i = reg[k]; if (i + 2 < N && i + 2 * w < N) g = Math.max(g, Math.abs(L[i + 2] - L[i]), Math.abs(L[i + 2 * w] - L[i])); } if (g > Math.max(2.6, m * .75)) continue; }
    else if (t.dl > 0 && bgl < 60) continue; // đốm sáng trên nền tối: đèn, phản chiếu
    for (let k = 0; k < rn2; k++) { const x = reg[k] % w, y = reg[k] / w | 0; for (let yy = Math.max(0, y - 2); yy <= Math.min(h - 1, y + 2); yy++) for (let xx = Math.max(0, x - 2); xx <= Math.min(w - 1, x + 2); xx++) used[yy * w + xx] = 1; }
    kept.push({ t, reg, cx, cy, l1, l2, ang: Math.atan2(2 * gg, aa - bb) / 2 });
  }
  // Nằm lẻ và không cùng loạt (hoa, sỏi, cửa sổ, chim)
  for (let ni = 0; ni < kept.length; ni++) {
    const { t, reg, cx, cy, l1, l2, ang } = kept[ni], m = Math.hypot(t.dl, t.da, t.db); let close = 0, same = 0;
    for (let k = 0; k < kept.length; k++) if (k !== ni) {
      const o = kept[k].t, d = Math.hypot(o.x - t.x, o.y - t.y);
      if (d < Math.max(70, t.s * 14)) close++;
      const mo = Math.hypot(o.dl, o.da, o.db);
      if (!t.dust && !o.dust && (o.dl * t.dl + o.da * t.da + o.db * t.db) / (m * mo + 1e-6) > .92 && mo / m > .5 && mo / m < 2) same++;
    }
    if (close > 2 || same > 3) continue;
    const rx = Math.max(4, Math.sqrt(l1) * 2.15 + (t.dust ? 3 : 2)), ry = Math.max(4, Math.sqrt(l2) * 2.15 + (t.dust ? 3 : 2));
    const ca = Math.cos(ang), sa = Math.sin(ang), poly = [];
    for (let a = 0; a < 16; a++) {
      const th = a / 16 * 6.2831853, ux = Math.cos(th) * rx, vy = Math.sin(th) * ry;
      poly.push([clamp((cx + ux * ca - vy * sa + .5) / w), clamp((cy + ux * sa + vy * ca + .5) / h)]);
    }
    out.push({ poly, kind: t.dust ? "bụi" : "đốm", score: t.z });
  }
  out.sort((a, b) => b.score - a.score);
  return out.slice(0, most).map(({ score, ...rest }) => rest);
}
function findJunk(S) {
  const k = Math.min(1, JW / Math.max(S.width, S.height)), w = Math.max(8, Math.round(S.width * k)), h = Math.max(8, Math.round(S.height * k)), c = document.createElement("canvas"); c.width = w; c.height = h; const t = c.getContext("2d", { willReadFrequently: true }); t.imageSmoothingQuality = "high"; t.drawImage(S, 0, 0, w, h); const d = t.getImageData(0, 0, w, h).data, I = new Float32Array(w * h * 3); c.width = 0;
  for (let i = 0; i < w * h; i++) for (let z = 0; z < 3; z++) I[i * 3 + z] = d[i * 4 + z]; return xJunk(I, w, h);
}
