// Xoá vật: lấp vùng xoá bằng các mảng thật ở xung quanh (PatchMatch nhiều tầng), chỉ đụng trong vùng xoá.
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
    if (src.length < 20) continue;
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
/// items: [{poly:[[x,y]…]} | {line:[[x,y]…], width}] theo toạ độ 0..1 của ảnh S. Trả mảnh vá {x,y,w,h,cv} hoặc null.
function erasePatch(S, it, all = []) {
  const P0 = it.poly || it.line, xs = P0.map(p => p[0] * S.width), ys = P0.map(p => p[1] * S.height), big = Math.max(S.width, S.height);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), g = it.line ? Math.max(big * .0035, (it.width || 0) * big * .75) : Math.max(big * .006, size * .05);
  const hx0 = Math.max(0, Math.min(...xs) - g * 2), hy0 = Math.max(0, Math.min(...ys) - g * 2), hx1 = Math.min(S.width, Math.max(...xs) + g * 2), hy1 = Math.min(S.height, Math.max(...ys) + g * 2);
  const pad = Math.max(big * .06, Math.min(size * .9, big * .4)), x0 = Math.floor(Math.max(0, hx0 - pad)), y0 = Math.floor(Math.max(0, hy0 - pad)), x1 = Math.ceil(Math.min(S.width, hx1 + pad)), y1 = Math.ceil(Math.min(S.height, hy1 + pad)), rw = x1 - x0, rh = y1 - y0;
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
