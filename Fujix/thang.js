// Chỉnh thẳng theo đường kẻ: chấm hai điểm thành một đường. Một đường thì xoay cho thẳng, từ hai đường thì nắn cả phối cảnh, như xoay lại máy ảnh lúc chụp.
// st.c.p = [nghiêng quanh trục ngang, nghiêng quanh trục dọc (radian, theo ảnh gốc), tiêu cự / cạnh dài, mức nắn 0–1]
// st.c.g = các đường [u0, v0, u1, v1, k] trên ảnh gốc, k: 0 dọc, 1 ngang (theo chiều ảnh gốc). Ảnh cũ không có hai mục này thì chạy y như trước.
let thOn = false, thGen = -1;
const thFullOn = () => thOn && thGen === gen && tab === "crop" && !gopen && homeGen < 0 && !curveOn;

// ——— Hình học ———
const thP = (M, x, y) => { const w = M.m14 * x + M.m24 * y + M.m44; return [(M.m11 * x + M.m21 * y + M.m41) / w, (M.m12 * x + M.m22 * y + M.m42) / w, w]; };
/// Xoay máy một góc quanh trục nằm trong mặt ảnh.
function thR(x, y) { const a = Math.hypot(x, y); if (a < 1e-9) return [1, 0, 0, 0, 1, 0, 0, 0, 1]; x /= a; y /= a; const c = Math.cos(a), s = Math.sin(a), q = 1 - c; return [c + x * x * q, x * y * q, y * s, x * y * q, c + y * y * q, -x * s, -y * s, x * s, c]; }
/// Điểm ảnh gốc (tính từ tâm) → điểm ảnh đã nắn; giữa ảnh giữ nguyên cỡ.
let thHc = null;
function thH(c) {
  const k = c.p + "," + S.width + "," + S.height; if (thHc?.k === k) return thHc.m; const [x, y, f, a] = c.p, R = thR(x * a, y * a), F = f * Math.max(S.width, S.height), s = R[8] ** 1.5;
  const m = new DOMMatrix([s * R[0], s * R[3], 0, R[6] / F, s * R[1], s * R[4], 0, R[7] / F, 0, 0, 1, 0, s * F * R[2], s * F * R[5], 0, R[8]]); thHc = { k, m, i: m.inverse() }; return m;
}
/// Ảnh gốc (tính từ tâm) → khung cắt g, chưa phóng.
function thMat(c, g) { const m = new DOMMatrix().translate(g.w / 2, g.h / 2).rotate(c.ang).translate(-g.cx, -g.cy).scale(c.flip ? -1 : 1, 1).rotate(c.rot * 90); return c.p ? m.multiply(thH(c)) : m; }
/// Số nắn hay đường kẻ hỏng (tệp lạ, dán nhầm) thì bỏ để ảnh vẫn mở được.
function thSach(c) {
  if (c.g && !(Array.isArray(c.g) && c.g.length < 9 && c.g.every(q => Array.isArray(q) && q.length === 5 && q.every(Number.isFinite)))) delete c.g; const p = c.p; if (!p) return;
  const X = S.width / 2, Y = S.height / 2, m = Array.isArray(p) && p.length === 4 && p.every(Number.isFinite) && Math.hypot(p[0], p[1]) < .8 && p[2] > .15 && p[2] < 20 && p[3] >= 0 && p[3] <= 1 && thH(c); if (!m || ![[X, Y], [-X, Y], [X, -Y], [-X, -Y]].every(([x, y]) => (x * m.m14 + y * m.m24) / m.m44 > -.85)) delete c.p;
}
/// Ảnh nghiêng hơn 15° (kẻ tay) thì thanh xoay phải đủ dài.
const thXoay = () => Math.abs(st.c.ang) > 15 ? 45 : 15;
/// Bốn góc ảnh sau khi nắn, xoay 90°, lật; chưa tính góc cân thẳng.
function thQuad(c) { const t = new DOMMatrix().scale(c.flip ? -1 : 1, 1).rotate(c.rot * 90), m = c.p ? t.multiply(thH(c)) : t, X = S.width / 2, Y = S.height / 2, q = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]].map(p => thP(m, ...p)); return c.flip ? q.reverse() : q; }
/// Giải hệ n ẩn, vế phải ghép sẵn ở cột cuối; suy biến thì trả null.
function thSol(A) {
  const n = A.length; A = A.map(r => r.slice()); for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; if (Math.abs(A[p][i]) < 1e-14) return null; [A[i], A[p]] = [A[p], A[i]];
    for (let j = 0; j < n; j++) if (j !== i) { const f = A[j][i] / A[i][i]; if (f) for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; }
  } return A.map((r, i) => r[n] / r[i]);
}
/// Khung cắt lớn nhất đúng tỉ lệ nằm gọn trong ảnh đã nắn (bốn cạnh xiên). Kéo khung về phía mép thì khung nhỏ lại, nhiều nhất 15%.
function thCrop(c, W, H, r) {
  const a = c.ang * Math.PI / 180, C = Math.cos(a), N = Math.sin(a), Q = thQuad(c), E = Q.map((A, i) => {      // mỗi cạnh: x·px + y·py + s·cao ≤ d
    const B = Q[(i + 1) % 4], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, x = (B[1] - A[1]) / l, y = (A[0] - B[0]) / l; return [x, y, (Math.abs(x * C - y * N) * r + Math.abs(x * N + y * C)) / 2, x * A[0] + y * A[1]];
  }), high = (x, y) => Math.min(...E.map(([n, m, s, d]) => (d - n * x - m * y) / s)); let h = 0, X = 0, Y = 0;
  for (let i = 0; i < 4; i++) { const z = thSol(E.filter((_, j) => j !== i)); if (z && z[2] > h && high(z[0], z[1]) >= z[2] - 1e-7 * (W + H)) [X, Y, h] = z; }
  let P = [[-1e6, -1e6], [1e6, -1e6], [1e6, 1e6], [-1e6, 1e6]]; for (const [n, m, s, d] of E) {      // còn chỗ trượt thì đứng giữa
    const f = p => n * p[0] + m * p[1] + s * h * (1 - 1e-6) - d, o = []; P.forEach((A, i) => { const B = P[(i + 1) % P.length], u = f(A), v = f(B); if (u <= 0) o.push(A); if (u < 0 !== v < 0 && u !== v) { const t = u / (u - v); o.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } }); P = o;
  }
  if (P.length) { const x = P.map(p => p[0]), y = P.map(p => p[1]); X = (Math.min(...x) + Math.max(...x)) / 2; Y = (Math.min(...y) + Math.max(...y)) / 2; }
  const X0 = X, Y0 = Y, lim = (x, y) => Math.max(0, Math.min(...E.map(([n, m, s, d]) => { const v = n * x + m * y; return v > 1e-9 ? (d - s * h * .85 - n * X0 - m * Y0) / v : 1e9; }))), R = [lim(1, 0), lim(-1, 0), lim(0, 1), lim(0, -1)];
  const dx = c.x * R[c.x < 0 ? 1 : 0], dy = c.y * R[c.y < 0 ? 3 : 2], k = Math.min(1, lim(dx, dy)); X += dx * k; Y += dy * k; h = Math.min(h, high(X, Y));
  return { W, H, w: h * r, h, sx: (R[0] + R[1]) / 2, sy: (R[2] + R[3]) / 2, cx: X, cy: Y };
}
/// Đang kẻ đường thì thấy cả ảnh, kể cả phần sẽ cắt bỏ. full = [trái, trên, rộng, cao] của khung cắt thật, tính theo khung nhìn.
function thFull(c, g) {
  const a = c.ang * Math.PI / 180, C = Math.cos(a), N = Math.sin(a), Q = thQuad(c).map(([x, y]) => [x * C - y * N, x * N + y * C]), X = Q.map(q => q[0]), Y = Q.map(q => q[1]), kx = g.cx * C - g.cy * N, ky = g.cx * N + g.cy * C;
  const x0 = Math.max(Math.min(...X), kx - g.w * .95), x1 = Math.min(Math.max(...X), kx + g.w * .95), y0 = Math.max(Math.min(...Y), ky - g.h * .95), y1 = Math.min(Math.max(...Y), ky + g.h * .95), w = x1 - x0, h = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  return { ...g, w, h, cx: mx * C + my * N, cy: my * C - mx * N, full: [(kx - g.w / 2 - x0) / w, (ky - g.h / 2 - y0) / h, g.w / w, g.h / h] };
}
/// Khung vẽ (gốc dưới trái) → bản đồ dải sáng, khi ảnh có nắn phối cảnh.
function thDr(m, W, H, cw, ch) {
  const I = m.inverse(), r = [[I.m11, I.m21, I.m41], [I.m12, I.m22, I.m42], [I.m14, I.m24, I.m44]].map(([a, b, c]) => [a * cw, -b * ch, b * ch + c]), [X, Y, Z] = r;
  return [0, 1, 2].flatMap(i => [X[i] / W + Z[i] / 2, Z[i] / 2 - Y[i] / H, Z[i]]);
}

// ——— Vẽ ảnh đã nắn: chip đồ hoạ lấy mẫu thẳng từ ảnh gốc, một lần duy nhất nên không mờ dần ———
let thW = null; const THB = 3072;
function thGL() {
  if (thW && !thW.g.isContextLost()) return thW; const cv = canvas(8, 8), g = cv.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true }); if (!g) throw new Error("webgl2"); cv.addEventListener("webglcontextlost", () => { if (thW?.cv === cv) thW = null; });
  const p = g.createProgram(), sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, "#version 300 es\nprecision highp float;precision highp sampler2D;" + s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); };
  sh(g.VERTEX_SHADER, "void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}");
  sh(g.FRAGMENT_SHADER, `uniform sampler2D t; uniform mat3 m; uniform vec2 z; uniform vec4 r; uniform float H; out vec4 o;
    vec3 s(float x,float y){ return textureLod(t,vec2(x,y),0.).rgb; }
    vec3 cr(vec2 p){ vec2 c=floor(p-.5)+.5,f=p-c,a=f*(-.5+f*(1.-.5*f)),b=1.+f*f*(-2.5+1.5*f),d=f*(.5+f*(2.-1.5*f)),e=f*f*(-.5+.5*f),n=b+d,x=(c-1.)/z,y=(c+d/n)/z,w=(c+2.)/z;
      float A=n.x*a.y,B=a.x*n.y,C=n.x*n.y,D=e.x*n.y,E=n.x*e.y; return clamp((s(y.x,x.y)*A+s(x.x,y.y)*B+s(y.x,y.y)*C+s(w.x,y.y)*D+s(y.x,w.y)*E)/(A+B+C+D+E),0.,1.); }
    void main(){ vec3 h=m*vec3(gl_FragCoord.x,H-gl_FragCoord.y,1.); vec2 q=h.xy/max(h.z,1e-7),u=dFdx(q),v=dFdy(q); float k=max(length(u),length(v)); vec3 c=cr(q); if(k>1.02) c=mix(c,textureGrad(t,q/z,u/z,v/z).rgb,smoothstep(1.02,1.6,k));
      if(h.z<=1e-7||q.x<r.x||q.y<r.y||q.x>r.z||q.y>r.w) c=vec3(0.); o=vec4(c,1.); }`);
  g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); g.useProgram(p); const an = g.getExtension("EXT_texture_filter_anisotropic"), U = Object.fromEntries(["m", "z", "r", "H"].map(k => [k, g.getUniformLocation(p, k)]));
  const tex = () => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); if (an) g.texParameterf(g.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; };
  return thW = { cv, g, U, tex, base: null, cell: null };
}
const thUp = (w, t, c) => { const g = w.g; g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, c); g.generateMipmap(g.TEXTURE_2D); };
/// Trả bộ nhớ khi ảnh không còn nắn phối cảnh.
function thFree(all = true) { if (!thW || !thW.cell && !(all && thW.base)) return; for (const k of all ? ["base", "cell"] : ["cell"]) { if (thW[k]) thW.g.deleteTexture(thW[k].t); thW[k] = null; } thW.cv.width = thW.cv.height = 8; }
/// M: ảnh gốc (tính từ tâm) → khung vẽ của ctx. whole: vẽ cả khung một lần (xem trước), dùng bản thu giữ sẵn cho nhanh.
function thPaint(ctx, M, whole, full) {
  const W = ctx.canvas.width, H = ctx.canvas.height, w = thGL(), g = w.g, I = M.inverse(), X = S.width, Y = S.height, L = Math.max(X, Y); let x0 = 0, y0 = 0, x1 = X, y1 = Y, T = null, tw, th;
  if (!whole) {      // từng ô: chỉ lấy đúng vùng ảnh gốc ô này cần, đủ nét ở chỗ bị kéo giãn nhiều nhất
    let lo = 1e9, out = false, b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H], [W / 2, H / 2]]) {
      const p = thP(I, x, y), q = thP(I, x + 1, y), s = thP(I, x, y + 1); if (!(p[2] > 0) || !(q[2] > 0) || !(s[2] > 0)) { out = true; continue; } const A = q[0] - p[0], B = s[0] - p[0], C = q[1] - p[1], D = s[1] - p[1];
      lo = Math.min(lo, Math.abs(Math.hypot((A + D) / 2, (C - B) / 2) - Math.hypot((A - D) / 2, (C + B) / 2))); b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])];
    }
    let q = Math.min(1, 1 / Math.max(lo, 1e-3)); if (!out) { const e = 4 / q; x0 = clamp(Math.floor(b[0] + X / 2 - e), 0, X - 1); y0 = clamp(Math.floor(b[1] + Y / 2 - e), 0, Y - 1); x1 = clamp(Math.ceil(b[2] + X / 2 + e), x0 + 1, X); y1 = clamp(Math.ceil(b[3] + Y / 2 + e), y0 + 1, Y); }
    q = Math.min(q, 4096 / Math.max(x1 - x0, y1 - y0)); tw = Math.max(1, Math.round((x1 - x0) * q)); th = Math.max(1, Math.round((y1 - y0) * q)); const c = canvas(tw, th), x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(q < 1 && q * L <= SMALL ? small() : S, ...(k => [x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k])(q < 1 && q * L <= SMALL ? small().width / X : 1), 0, 0, tw, th);
    w.cell ??= { t: w.tex() }; thUp(w, w.cell.t, c); T = w.cell.t; c.width = c.height = 0;
  } else {
    const k = small(); if (w.base?.k !== k) { const q = Math.min(1, THB / L), c = canvas(Math.max(1, Math.round(X * q)), Math.max(1, Math.round(Y * q))), x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(k, 0, 0, c.width, c.height); w.base ??= { t: w.tex() }; thUp(w, w.base.t, c); Object.assign(w.base, { k, w: c.width, h: c.height }); c.width = c.height = 0; }
    T = w.base.t; tw = w.base.w; th = w.base.h;
  }
  if (w.cv.width !== W || w.cv.height !== H) { w.cv.width = W; w.cv.height = H; } g.viewport(0, 0, W, H); g.bindTexture(g.TEXTURE_2D, T);
  const fx = tw / (x1 - x0), fy = th / (y1 - y0), row = (a, b, c) => [a, b, c], Z = row(I.m14, I.m24, I.m44), A = row(I.m11, I.m21, I.m41).map((v, i) => fx * (v + (X / 2 - x0) * Z[i])), B = row(I.m12, I.m22, I.m42).map((v, i) => fy * (v + (Y / 2 - y0) * Z[i]));
  g.uniformMatrix3fv(w.U.m, false, [0, 1, 2].flatMap(i => [A[i], B[i], Z[i]])); g.uniform2f(w.U.z, tw, th); g.uniform1f(w.U.H, H); g.uniform4f(w.U.r, ...(full ? [-x0 * fx, -y0 * fy, (X - x0) * fx, (Y - y0) * fy] : [-1e9, -1e9, 1e9, 1e9])); g.drawArrays(g.TRIANGLES, 0, 3);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(w.cv, 0, 0);
}

// ——— Tính góc nắn từ các đường ———
/// Tiêu cự chia cho cạnh dài của ảnh, đọc trong EXIF; không có thì coi như ống 36 mm.
function thFoc() {
  try {
    const u = exif, v = new DataView(u.buffer, u.byteOffset, u.length), t = 10, le = v.getUint16(t) === 0x4949, U = o => v.getUint16(o, le), D = o => v.getUint32(o, le), dir = o => Object.fromEntries(Array.from({ length: U(o) }, (_, i) => o + 2 + i * 12).map(e => [U(e), e]));
    const x = dir(t + D(dir(t + D(t + 4))[0x8769] + 8)), a = x[0xA405] && U(x[0xA405] + 8), b = x[0x920A] && t + D(x[0x920A] + 8), f = a ? a / 36 : b ? D(b) / D(b + 4) * 1.53 / 36 : 1; return f > 0 ? clamp(f, .4, 6) : 1;
  } catch { return 1; }
}
/// Độ lệch (radian) còn lại của một đường sau khi nắn. z = [xoay, nghiêng x, nghiêng y, ln(tiêu cự)]
function thDev(c, f0) {
  const L = Math.max(S.width, S.height), ax = S.width / L, ay = S.height / L; return z => {
    const R = z[1] || z[2] ? thR(z[1], z[2]) : null, F = f0 * Math.exp(z[3]), at = (u, v) => { const x = (u - .5) * ax, y = (v - .5) * ay; if (!R) return [x, y]; const w = (R[6] * x + R[7] * y) / F + R[8]; return [(R[0] * x + R[1] * y + F * R[2]) / w, (R[3] * x + R[4] * y + F * R[5]) / w]; };
    return q => { const A = at(q[0], q[1]), B = at(q[2], q[3]); let x = B[0] - A[0], y = B[1] - A[1]; for (let i = 0; i < c.rot; i++) [x, y] = [-y, x]; if (c.flip) x = -x; const a = (q[4] + c.rot) % 2 ? Math.atan2(y, x) + z[0] : Math.atan2(x, y) - z[0]; return a - Math.PI * Math.round(a / Math.PI); };
  };
}
/// Tìm góc xoay và độ nghiêng máy làm mọi đường thẳng đúng hướng; thiếu đường thì chọn cách nắn nhẹ nhất.
function thFit(G, c, f0) {
  const D = thDev(c, f0), W = [1, .35, .35, .06], N = 1e-5; let z = [0, 0, 0, 0]; const d0 = D(z); z[0] = G.reduce((s, q) => s + ((q[4] + c.rot) % 2 ? -1 : 1) * d0(q), 0) / G.length; if (G.length < 2) return z;
  for (let i = 0; i < 16; i++) {
    const d = D(z), r = G.map(d), J = W.map((w, j) => { const e = D(z.map((v, k) => k === j ? v + w * N : v)); return G.map((q, k) => (e(q) - r[k]) / N); });
    const y = thSol(J.map((a, j) => [...J.map((b, k) => a.reduce((s, v, n) => s + v * b[n], 0) + (j === k ? 1e-9 : 0)), -a.reduce((s, v, n) => s + v * r[n], 0)])); if (!y || !y.every(Number.isFinite)) break;
    const s = Math.min(1, .3 / Math.max(1e-9, Math.abs(y[1] * W[1]), Math.abs(y[2] * W[2]))); z = z.map((v, j) => v + y[j] * W[j] * s); z[3] = clamp(z[3], -.7, .7); const t = Math.hypot(z[1], z[2]); if (t > .75) { z[1] *= .75 / t; z[2] *= .75 / t; } if (Math.max(...y.map(Math.abs)) < 1e-8) break;
  } return z;
}
/// Trả { ang (độ), p, weak }. weak: các đường không đủ để nắn phối cảnh (gần nhau quá, hay trái ngược nhau) nên chỉ xoay.
function thSolve(G, c = st.c) {
  const f0 = thFoc(), z = thFit(G, c, f0), t = Math.hypot(z[1], z[2]), d = thDev(c, f0)(z), n = v => Math.round(v * 1e5) / 1e5, deg = v => Math.round(v * 18e4 / Math.PI) / 1e3; let ok = true;
  if (t > .0015) { const R = thR(z[1], z[2]), F = f0 * Math.exp(z[3]), L = Math.max(S.width, S.height), x = S.width / L / 2, y = S.height / L / 2; ok = t < .7 && Math.abs(z[0]) < .8 && [[x, y], [-x, y], [x, -y], [-x, -y]].every(([a, b]) => { const w = (R[6] * a + R[7] * b) / F / R[8] + 1; return w > .35 && w < 2.6; }) && G.every(q => Math.abs(d(q)) < .02); }
  if (!ok) { const a = thFit(G.slice(0, 1), c, f0)[0], e = thDev(c, f0)([0, 0, 0, 0]); return { ang: deg(G.length > 1 ? G.reduce((s, q) => s + ((q[4] + c.rot) % 2 ? -1 : 1) * e(q), 0) / G.length : a), p: null, weak: true }; }
  return { ang: deg(z[0]), p: t > .0015 ? [n(z[1]), n(z[2]), n(f0 * Math.exp(z[3]))] : null, weak: false };
}

// ——— Bắt mép và dò đường, chạy trong máy ———
let thG = null;
function thGray() {
  const k = small(); if (thG?.k === k) return thG; const q = Math.min(1, 1280 / Math.max(S.width, S.height)), w = Math.max(8, Math.round(S.width * q)), h = Math.max(8, Math.round(S.height * q)), c = canvas(w, h), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(k, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; c.width = c.height = 0;
  const n = w * h, a = new Float32Array(n), b = new Float32Array(n), dao = (R, G, B) => {      // đạo hàm của một kênh trộn từ ba màu, làm mượt nhẹ trước
    const gx = new Float32Array(n), gy = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = d[i * 4] * R + d[i * 4 + 1] * G + d[i * 4 + 2] * B;
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) b[i] = (a[x ? i - 1 : i] + 2 * a[i] + a[x < w - 1 ? i + 1 : i]) / 4;
    for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) a[i] = (b[y ? i - w : i] + 2 * b[i] + b[y < h - 1 ? i + w : i]) / 4;
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { gx[i] = (3 * (a[i - w + 1] - a[i - w - 1] + a[i + w + 1] - a[i + w - 1]) + 10 * (a[i + 1] - a[i - 1])) / 32; gy[i] = (3 * (a[i + w - 1] - a[i - w - 1] + a[i + w + 1] - a[i - w + 1]) + 10 * (a[i + w] - a[i - w])) / 32; } return [gx, gy];
  }, [gx, gy] = dao(.299, .587, .114), [ux, uy] = dao(-.5, 0, .5); for (let i = 0; i < n; i++) if (ux[i] * ux[i] + uy[i] * uy[i] > 1.7 * (gx[i] * gx[i] + gy[i] * gy[i])) { gx[i] = ux[i]; gy[i] = uy[i]; }      // nhà ấm trên trời xanh sáng bằng nhau: nhìn khác biệt màu
  return thG = { k, w, h, gx, gy };
}
/// Dời hai đầu đường (nhiều nhất R điểm ảnh của bản xám) cho nằm khít lên mép rõ nhất gần đó. Không có mép rõ thì giữ nguyên chỗ người dùng chấm.
function thSnap(q, R) {
  const { w, h, gx, gy } = thGray(), x0 = q[0] * w - .5, y0 = q[1] * h - .5, x1 = q[2] * w - .5, y1 = q[3] * h - .5, l = Math.hypot(x1 - x0, y1 - y0); if (l < 12 || !(R > 0)) return q; const nx = -(y1 - y0) / l, ny = (x1 - x0) / l, N = Math.round(clamp(l / 5, 24, 90));
  const val = (a, b) => { let s = 0, m = 0; for (let i = 0; i < N; i++) { if (i % 8 === 0) { m += Math.abs(s); s = 0; } const t = (i + .5) / N, o = a + (b - a) * t, x = x0 + (x1 - x0) * t + nx * o, y = y0 + (y1 - y0) * t + ny * o, X = Math.floor(x), Y = Math.floor(y); if (X < 0 || Y < 0 || X >= w - 1 || Y >= h - 1) continue; const u = x - X, v = y - Y, j = Y * w + X, f = g => (g[j] * (1 - u) + g[j + 1] * u) * (1 - v) + (g[j + w] * (1 - u) + g[j + w + 1] * u) * v; const e = f(gx) * nx + f(gy) * ny; s += e / (1 + Math.abs(e) / 24); } return (m + Math.abs(s)) / N; };
  let A = 0, B = 0, m = -1, e = Math.max(.5, R / 8); const go = (a0, b0, r, e) => { for (let a = a0 - r; a <= a0 + r + 1e-6; a += e) for (let b = b0 - r; b <= b0 + r + 1e-6; b += e) { if (Math.abs(a) > R || Math.abs(b) > R) continue; const v = val(a, b) * Math.exp(-(a * a + b * b) / (3 * R * R)); if (v > m) { m = v; A = a; B = b; } } };
  go(0, 0, R, e); for (; e > .06; e /= 4) go(A, B, e, e / 4); if (val(A, B) < 2.5) return q; return [(x0 + nx * A + .5) / w, (y0 + ny * A + .5) / h, (x1 + nx * B + .5) / w, (y1 + ny * B + .5) / h, q[4]];
}
/// Các mép thẳng, gần dọc hay gần ngang, dài trước ngắn sau: [{ q, w (độ tin), n (dài, theo cạnh dài) }]
function thFind() {
  const { w, h, gx, gy } = thGray(), n = w * h, L = Math.max(w, h), T = 1.6, m = new Float32Array(n), used = new Uint8Array(n), cnt = new Uint32Array(258), Q = new Int32Array(n), O = [-1, 1, -w, w, -w - 1, 1 - w, w - 1, w + 1];
  const bin = i => 255 - Math.min(255, m[i] * 6 | 0); let N = 0; for (let i = 0; i < n; i++) { m[i] = Math.hypot(gx[i], gy[i]); if (m[i] > T) { cnt[bin(i) + 1]++; N++; } } for (let i = 1; i < 258; i++) cnt[i] += cnt[i - 1]; const ord = new Int32Array(N); for (let i = 0; i < n; i++) if (m[i] > T) ord[cnt[bin(i)]++] = i;
  const grow = (s, tol) => { let k = 1, X = gx[s] / m[s], Y = gy[s] / m[s], l = 1; Q[0] = s; used[s] = 1; for (let i = 0; i < k; i++) { const p = Q[i], px = p % w; for (const d of O) { const o = p + d; if (o < 0 || o >= n || used[o] || m[o] <= T || Math.abs(o % w - px) > 1 || gx[o] * X + gy[o] * Y < tol * m[o] * l) continue; used[o] = 1; Q[k++] = o; X += gx[o] / m[o]; Y += gy[o] / m[o]; l = Math.hypot(X, Y); } } return k; };
  const line = (M, E) => { const [W, x, y, xx, xy, yy] = M, cx = x / W, cy = y / W, a = xx / W - cx * cx, b = xy / W - cx * cy, d = yy / W - cy * cy, t = Math.atan2(2 * b, a - d) / 2, ux = Math.cos(t), uy = Math.sin(t); let lo = 1e9, hi = -1e9; for (const [X, Y] of E) { const e = (X - cx) * ux + (Y - cy) * uy; if (e < lo) lo = e; if (e > hi) hi = e; } return { M, cx, cy, ux, uy, lo, hi, n: hi - lo, thick: Math.sqrt(Math.max(0, (a + d) / 2 - Math.hypot((a - d) / 2, b))), E: [[cx + ux * lo, cy + uy * lo], [cx + ux * hi, cy + uy * hi]] }; };
  const read = k => { const M = [0, 0, 0, 0, 0, 0], E = []; for (let i = 0; i < k; i++) { const p = Q[i], v = m[p], x = p % w, y = p / w | 0; M[0] += v; M[1] += v * x; M[2] += v * y; M[3] += v * x * x; M[4] += v * x * y; M[5] += v * y * y; E.push([x, y]); } return Object.assign(line(M, E), { px: k }); };
  let A = []; for (const s of ord) {
    if (used[s] || Math.max(Math.abs(gx[s]), Math.abs(gy[s])) < .82 * m[s]) continue; let k = grow(s, .924), e = null; if (k > .02 * L) { e = read(k); if (e.thick > 1.5 || k < .8 * e.n) { for (let i = 0; i < k; i++) used[Q[i]] = 0; k = grow(s, .988); e = k > .02 * L ? read(k) : null; if (e && (e.thick > 1.6 || k < .7 * e.n)) e = null; } }
    if (e && e.n > .025 * L && Math.min(Math.abs(e.ux), Math.abs(e.uy)) < .5) A.push(e); if (A.length > 700) break;
  }
  A.sort((a, b) => b.n - a.n); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) {      // nối các đoạn cùng nằm trên một đường
    const a = A[i], b = A[j]; if (Math.abs(a.ux * b.uy - a.uy * b.ux) > .035) continue; const s = b.E.map(([x, y]) => [(x - a.cx) * a.ux + (y - a.cy) * a.uy, Math.abs((y - a.cy) * a.ux - (x - a.cx) * a.uy)]), g = Math.max(Math.min(s[0][0], s[1][0]) - a.hi, a.lo - Math.max(s[0][0], s[1][0])); if (g > .06 * L || s.some(v => v[1] > 1.4 + .002 * L)) continue;
    const c = line(a.M.map((v, k) => v + b.M[k]), [...a.E, ...b.E]); if (c.thick > 1.7) continue; c.px = a.px + b.px; A[i] = c; A.splice(j, 1); j = i;
  }
  const o = A.filter(e => e.n > .045 * L && e.E.some(([x, y]) => x > 3 && y > 3 && x < w - 4 && y < h - 4)).map(e => { const [[a, b], [c, d]] = e.E; return { q: [(a + .5) / w, (b + .5) / h, (c + .5) / w, (d + .5) / h, Math.abs(e.uy) > Math.abs(e.ux) ? 0 : 1], n: e.n / L, w: e.n / L * Math.sqrt(Math.min(1, e.M[0] / e.px / 9)) * Math.min(1, e.px / e.n / 1.5), e }; }).sort((a, b) => b.w - a.w), r = [];
  for (const a of o) if (!r.some(b => b.q[4] === a.q[4] && Math.abs(a.e.ux * b.e.uy - a.e.uy * b.e.ux) < .03 && a.e.E.every(([x, y]) => Math.abs((y - b.e.cy) * b.e.ux - (x - b.e.cx) * b.e.uy) < .008 * L) && (z => Math.max(...z) > b.e.lo && Math.min(...z) < b.e.hi)(a.e.E.map(([x, y]) => (x - b.e.cx) * b.e.ux + (y - b.e.cy) * b.e.uy)))) r.push(a); return r;
}
/// Tự chọn đường trong máy: thử từng cách nghiêng máy, giữ cách làm được nhiều mép dài thẳng nhất mà nắn nhẹ nhất.
function thPick(C, c0 = st.c) {
  const c = { ...c0, ang: 0 }, f0 = thFoc(), D = thDev(c, f0), side = e => (e.q[4] + c.rot) % 2, V = C.filter(e => !side(e)).slice(0, 26), H = C.filter(side).slice(0, 26), sum = (d, A) => A.reduce((s, e) => s + e.w * Math.exp(-((d(e.q) / .011) ** 2)), 0);
  const far = (a, b) => { const M = q => [(q[0] + q[2]) / 2 * S.width, (q[1] + q[3]) / 2 * S.height], [x, y] = M(a.q), [X, Y] = M(b.q), q = a.q, dx = (q[2] - q[0]) * S.width, dy = (q[3] - q[1]) * S.height; return Math.abs((X - x) * dy - (Y - y) * dx) / Math.hypot(dx, dy) / Math.max(S.width, S.height); };
  const mark = (z, k) => { const d = D(z), a = c.rot % 2 ? [z[2], z[1]] : [z[1], z[2]]; return (sum(d, V) + .6 * sum(d, H)) * Math.exp(-((z[0] / .2) ** 2) - (a[0] / .5) ** 2 - (a[1] / .16) ** 2) * (1 - .03 * k); };
  const nil = mark([0, 0, 0, 0], 0); let best = { L: [], v: nil }; const thu = (...L) => { const s = thSolve(L.map(e => e.q), c); if (s.weak) return; const z = thFit(L.map(e => e.q), c, f0), v = mark(z, L.length); if (v > best.v) best = { L, v }; };
  const v = V.slice(0, 13), h = H.slice(0, 13); v.forEach(e => thu(e)); h.forEach(e => thu(e)); v.forEach((a, i) => v.slice(i + 1).forEach(b => far(a, b) > .12 && thu(a, b))); if (best.L.length === 2) { const [a, b] = best.L; h.forEach(e => thu(a, b, e)); } else { h.forEach((a, i) => h.slice(i + 1).forEach(b => far(a, b) > .12 && thu(a, b))); const l = best.L[0]; if (l) (side(l) ? v : h).forEach(e => thu(l, e)); }
  return best.v > nil * 1.06 + .03 ? best.L : [];
}

// ——— Thao tác trên ảnh: chạm hai điểm, hoặc kéo một nét; kéo đầu đường để chỉnh lại ———
let thSel = -1, thPend = null, thA = null, thWork = false, thSay = "", thJob = 0; const thIds = new Set(), thS = $("#th"), thL = $("#thl"), THC = ["#ffb340", "#64d2ff"];
Object.assign(I, { persp: '<path d="M9 5.500L5.500 18.500M15 5.500l3.500 13"/><circle cx="9" cy="4.500" r="1.700"/><circle cx="5.300" cy="19.500" r="1.700"/><circle cx="15" cy="4.500" r="1.700"/><circle cx="18.700" cy="19.500" r="1.700"/>', vh: '<path d="M8 4v16M5 7l3-3 3 3M5 17l3 3 3-3"/><path d="M14 12h7M18.500 9.500L21 12l-2.500 2.500"/>', bin: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>' });
Object.assign(EN, {
  "Kẻ đường chỉnh thẳng": "Straighten with lines", "Chỉnh thẳng": "Straighten", "Mức nắn": "Amount", "Đổi đường dọc hay ngang": "Switch vertical or horizontal", "Bỏ đường này": "Delete this line", "Đang tìm đường thẳng…": "Finding straight lines…", "Gemini đang chọn đường…": "Gemini is choosing lines…",
  "Chấm hai điểm theo cạnh nhà, cửa hay chân trời": "Tap two points along a wall, door or horizon", "Kẻ thêm một đường để nắn phối cảnh": "Add another line to fix perspective", "Kéo đầu đường để chỉnh cho khít": "Drag an end to fine-tune", "Chấm điểm thứ hai": "Tap the second point",
  "Kẻ đường dài hơn cho chính xác": "Draw a longer line for accuracy", "Tối đa 4 đường. Chạm một đường rồi bỏ bớt": "Up to 4 lines. Tap one to delete it", "Hai đường gần nhau quá, kẻ thêm đường ở phía xa": "These lines are too close, add one further away",
  "Không thấy cạnh thẳng rõ, bạn chấm hai điểm nhé": "No clear straight edges, tap two points", "Ảnh đã thẳng rồi": "Already straight", "Gemini không thấy cạnh nào cần nắn": "Gemini found nothing to straighten", "dọc": "vertical", "ngang": "horizontal", "Đã nắn theo": "Straightened by", "tự dò trong máy": "found on device", "Nhà bị nghiêng, chân trời lệch, toà nhà chúm đầu": "Tilted houses, crooked horizons, leaning buildings",
  "Vào Cắt, bấm nút hai đường chụm": "Open Crop and tap the two leaning lines button", "Chạm hai điểm dọc theo cạnh nhà, cửa hay cột: ảnh xoay cho cạnh đó thẳng": "Tap two points along a wall, door or column and the photo turns until that edge is straight",
  "Kẻ thêm một cạnh ở phía bên kia để nắn cả phối cảnh": "Add another edge on the far side to fix the perspective too", "Kéo đầu đường để chỉnh cho khít, kính lúp hiện cạnh ngón tay": "Drag an end to fine-tune, a magnifier appears by your finger",
  "Bấm Tự động để máy tự dò cạnh; có khoá Gemini thì Gemini chọn giúp cạnh đáng thẳng": "Tap Auto to find edges by itself. With a Gemini key, Gemini picks the edges that should be straight", "Kéo Mức nắn xuống nếu muốn nắn nhẹ hơn": "Lower Amount for a gentler fix"
});
/// Đầu đường gần chỗ chạm nhất; đường đang chọn được ưu tiên.
function thHit([x, y], R) { let b = null, m = R; (st.c.g || []).forEach((q, i) => [0, 1].forEach(e => { const h = toView(q[e * 2], q[e * 2 + 1]), d = Math.hypot(h[0] - x, h[1] - y) * (i === thSel ? .7 : 1); if (d < m) { m = d; b = { k: "pt", i, e, h, l0: q.slice() }; } })); return b; }
/// Thân đường gần chỗ chạm.
function thNear([x, y], R) { let b = -1, m = R; (st.c.g || []).forEach((q, i) => { const A = toView(q[0], q[1]), B = toView(q[2], q[3]), X = B[0] - A[0], Y = B[1] - A[1], t = clamp(((x - A[0]) * X + (y - A[1]) * Y) / (X * X + Y * Y || 1)), d = Math.hypot(A[0] + X * t - x, A[1] + Y * t - y); if (d < m) { m = d; b = i; } }); return b; }
/// Kính lúp cạnh ngón tay, có vạch hướng của đường đang kéo.
function thLens(p, o, k) {
  thL.hidden = !p; if (!p) return; const x = thL.firstElementChild.getContext("2d"), r = 21.5 * pv.width / box.w, X = (p[0] - box.x) / box.w * pv.width, Y = (p[1] - box.y) / box.h * pv.height; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = "#000"; x.fillRect(0, 0, 224, 224); x.imageSmoothingQuality = "high"; x.drawImage(pv, X - r, Y - r, 2 * r, 2 * r, 0, 0, 224, 224);
  const net = (a, b, c, d, s, w) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.strokeStyle = s; x.lineWidth = w; x.stroke(); }; if (o) { const l = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1, u = (o[0] - p[0]) / l * 170, v = (o[1] - p[1]) / l * 170; net(112, 112, 112 + u, 112 + v, "#0008", 6); net(112, 112, 112 + u, 112 + v, THC[k], 2.5); }
  for (const [s, w] of [["#0009", 6], ["#fff", 2]]) { net(92, 112, 132, 112, s, w); net(112, 92, 112, 132, s, w); } const up = p[1] > 152; Object.assign(thL.style, { left: (up ? clamp(p[0] - 56, 4, Math.max(4, box.W - 116)) : p[0] < box.W / 2 ? Math.min(box.W - 116, p[0] + 58) : Math.max(4, p[0] - 170)) + "px", top: (up ? p[1] - 150 : Math.max(4, p[1] - 56)) + "px" });
}
function thOverlay() {
  if (thOn && !thFullOn()) Promise.resolve().then(() => thSet(false)); const on = thFullOn() && !!S; thS.toggleAttribute("hidden", !on); if (!on) { thL.hidden = true; return; }
  const n = v => v.toFixed(1), f = geo().full || [0, 0, 1, 1], X = box.x + f[0] * box.w, Y = box.y + f[1] * box.h, w = f[2] * box.w, h = f[3] * box.h; let o = w < box.w - 1 || h < box.h - 1 ? `<path fill-rule="evenodd" fill="#0007" d="M${n(box.x)} ${n(box.y)}h${n(box.w)}v${n(box.h)}h${n(-box.w)}zM${n(X)} ${n(Y)}h${n(w)}v${n(h)}h${n(-w)}z"/><rect x="${n(X)}" y="${n(Y)}" width="${n(w)}" height="${n(h)}" stroke="#fffa"/>` : "";
  const cham = (p, c, s) => `<circle cx="${n(p[0])}" cy="${n(p[1])}" r="${s ? 10 : 8.5}" fill="${s ? c + "55" : "#0003"}" stroke="#0009" stroke-width="4"/><circle cx="${n(p[0])}" cy="${n(p[1])}" r="${s ? 10 : 8.5}" stroke="${c}" stroke-width="2"/><circle cx="${n(p[0])}" cy="${n(p[1])}" r="1.7" fill="${c}"/>`;
  const net = (A, B, k, s) => { const c = THC[k], x = B[0] - A[0], y = B[1] - A[1], e = 3000 / (Math.hypot(x, y) || 1), d = `M${n(A[0])} ${n(A[1])}L${n(B[0])} ${n(B[1])}`; return `<path d="M${n(A[0] - x * e)} ${n(A[1] - y * e)}L${n(B[0] + x * e)} ${n(B[1] + y * e)}" stroke="${c}" stroke-dasharray="3 5" opacity=".6"/><path d="${d}" stroke="#0009" stroke-width="5"/><path d="${d}" stroke="${c}" stroke-width="${s ? 2.6 : 2}"/>` + cham(A, c, s) + cham(B, c, s); };
  (st.c.g || []).forEach((q, i) => { o += net(toView(q[0], q[1]), toView(q[2], q[3]), (q[4] + st.c.rot) % 2, i === thSel); });
  const a = thA?.mv && thA.k === "new" ? thPend ? toView(...thPend) : thA.p0 : null; if (a) o += net(a, thA.at, Math.abs(thA.at[0] - a[0]) < Math.abs(thA.at[1] - a[1]) ? 0 : 1, true); else if (thPend) o += cham(toView(...thPend), "#fff", true); thS.innerHTML = o;
}
/// Tính lại góc nắn theo các đường đang có.
function thRun() {
  const c = st.c, g = c.g; thSay = ""; if (!g?.length) { delete c.g; delete c.p; c.ang = 0; } else { const z = thSolve(g), a = c.p?.[3] ?? 1; c.ang = z.ang; if (z.p) c.p = [...z.p, a]; else delete c.p; if (z.weak && g.length > 1) thSay = "Hai đường gần nhau quá, kẻ thêm đường ở phía xa"; }
  c.x = c.y = 0; stepName = "Chỉnh thẳng"; rebase(); commit(); panel(true);
}
/// R: bán kính bắt mép tính theo điểm ảnh trên màn; phóng to thì bắt hẹp lại nên muốn chính xác cứ phóng to.
const thR0 = (e, m = 1) => (e.pointerType === "mouse" ? 5 : 9) * m * geo().w / box.w * thGray().w / S.width;
function thAdd(a, b, R) {
  const A = toView(...a), B = toView(...b), g = st.c.g || []; if (Math.hypot(A[0] - B[0], A[1] - B[1]) < 34) return toast("Kẻ đường dài hơn cho chính xác"); if (g.length >= 4) return toast("Tối đa 4 đường. Chạm một đường rồi bỏ bớt");
  thBo(); const k = ((Math.abs(B[0] - A[0]) < Math.abs(B[1] - A[1]) ? 0 : 1) + st.c.rot) % 2; st.c.g = [...g, thGon(thSnap([...a, ...b, k], clamp(R, 0, 16)))]; thSel = g.length; thRun();
}
/// Bỏ lượt tự dò đang chờ. net: bỏ cả nét đang kéo và điểm đang chấm (hoàn tác, làm lại).
function thBo(net) { thJob++; if (thWork) { thWork = false; thSay = ""; } if (net) { thPend = thA = null; thSel = -1; thLens(); } }
const thGon = q => q.map((v, i) => i < 4 ? Math.round(v * 1e5) / 1e5 : v);
function thSet(o) {
  if (o === thOn) return; thOn = o; thSel = -1; thPend = thA = null; thIds.clear(); thSay = ""; thWork = false; thJob++; thL.hidden = true; body("thon", o); if (o) { thGen = gen; if (cmp) { cmp = false; btns(); } } if (!S) return;
  zoom = { s: 1, x: 0, y: 0 }; rebase(); if (!o) { drSyncP(); eng.render(final(), { n: 33, dr: drAmtOf() }); if (!st.c.p) thFree(); } if (tab === "crop" && homeGen < 0 && !gopen) panel(true);
}
stage.addEventListener("pointerdown", e => {
  if (e.isPrimary) { thIds.clear(); thA = null; } thIds.add(e.pointerId); if (!thFullOn()) return;
  if (thIds.size > 1) { if (thA) { const { id, at, l0, i } = thA; if (l0 && st.c.g?.[i]) st.c.g[i] = l0; thA = null; thLens(); pts.clear(); pts.set(id, at); thOverlay(); } return; }      // ngón thứ hai: bỏ nét đang kéo, nhường cho phần chụm phóng to
  if (busy || areaOn || e.target.closest("button, #zp, #pk")) return; e.stopImmediatePropagation(); try { stage.setPointerCapture(e.pointerId); } catch { }
  const at = rel(e), R = e.pointerType === "mouse" ? 14 : 26, p = thPend && toView(...thPend); thA = { id: e.pointerId, at, p0: at, mv: false, ...(p && Math.hypot(p[0] - at[0], p[1] - at[1]) < R ? { k: "pend", h: p } : (!thPend && thHit(at, R)) || { k: "new" }) };
  if (thA.k === "pt") { thSel = thA.i; const q = st.c.g[thA.i], u = thA.e ? 0 : 2; thLens(thA.h, toView(q[u], q[u + 1]), (q[4] + st.c.rot) % 2); } else thLens(thA.k === "pend" ? thA.h : at); thOverlay();
}, true);
stage.addEventListener("pointermove", e => {
  if (!thA || thA.id !== e.pointerId) return; e.stopImmediatePropagation(); const at = rel(e); if (!thA.mv && Math.hypot(at[0] - thA.p0[0], at[1] - thA.p0[1]) < (e.pointerType === "mouse" ? 3 : 8)) return; thA.mv = true; thA.at = at;
  if (thA.k === "new") { const a = thPend ? toView(...thPend) : thA.p0; thLens(at, a, Math.abs(at[0] - a[0]) < Math.abs(at[1] - a[1]) ? 0 : 1); return thOverlay(); }
  const h = [thA.h[0] + at[0] - thA.p0[0], thA.h[1] + at[1] - thA.p0[1]], s = toSrc(...h), v = toView(...s); if (thA.k === "pend") { thPend = s; thLens(v); } else { const q = st.c.g?.[thA.i], u = thA.e ? 0 : 2; if (!q) return void (thA = null); [q[thA.e * 2], q[thA.e * 2 + 1]] = s; thLens(v, toView(q[u], q[u + 1]), (q[4] + st.c.rot) % 2); } thOverlay();
}, true);
const thUpp = e => {
  thIds.delete(e.pointerId); if (!thA || thA.id !== e.pointerId) return; e.stopImmediatePropagation(); const a = thA; thA = null; thLens(); if (e.type !== "pointerup") { if (a.l0 && st.c.g?.[a.i]) st.c.g[a.i] = a.l0; return thOverlay(); }
  if (a.k === "pend") { if (!a.mv) thPend = null; }
  else if (a.k === "pt") { if (a.mv && st.c.g?.[a.i]) { thBo(); st.c.g[a.i] = thGon(thSnap(st.c.g[a.i], clamp(thR0(e, .5), 0, 9))); return thRun(); } }
  else if (thPend) { const p = thPend; thPend = null; thAdd(p, toSrc(...(a.mv ? a.at : a.p0)), thR0(e)); } else if (a.mv) thAdd(toSrc(...a.p0), toSrc(...a.at), thR0(e));
  else { const i = thNear(a.p0, e.pointerType === "mouse" ? 7 : 12); if (i >= 0) thSel = i === thSel ? -1 : i; else if (a.p0[0] > box.x - 12 && a.p0[1] > box.y - 12 && a.p0[0] < box.x + box.w + 12 && a.p0[1] < box.y + box.h + 12) { if ((st.c.g || []).length >= 4) toast("Tối đa 4 đường. Chạm một đường rồi bỏ bớt"); else { thPend = toSrc(...a.p0); thSel = -1; } } }
  thOverlay(); panel(true);
};
stage.addEventListener("pointerup", thUpp, true); stage.addEventListener("pointercancel", thUpp, true);
const thDel = () => { const g = st.c.g; if (thPend) { thPend = null; thOverlay(); return panel(true); } if (!g?.length) return; thBo(); st.c.g = g.filter((_, i) => i !== (thSel < 0 ? g.length - 1 : thSel)); thSel = -1; thRun(); };
addEventListener("keydown", e => { if (!thFullOn() || /^(TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.type === "text") return; if (e.key === "Escape" || e.key === "Enter" && document.activeElement?.tagName !== "BUTTON") thSet(false); else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); thDel(); } });
$("#save").addEventListener("click", () => thSet(false), true);

// ——— Bảng dưới khi đang kẻ đường ———
function thPanel(b) {
  const g = st.c.g || [], n = g.length, chip = (t, f, c = "") => { const q = el("button", "chip" + c); q.innerHTML = t; q.onclick = f; return q; }, r = el("div", "row thr"), h = el("p", "hint cgt"), gh = (i, la, f, off) => { const q = ibtn(i, la, f); q.disabled = off; return q; };
  const m = Object.assign(slider("Mức nắn", () => Math.round((st.c.p?.[3] ?? 1) * 100), v => { if (st.c.p) { st.c.p[3] = v / 100; rebase(); } }, 0, 100, 1, 0, v => v + "%"), { goc: 100 }); if (!st.c.p) { m.classList.add("off"); m.querySelector("input").disabled = true; }
  b.append(slider("Cân thẳng", () => st.c.ang, v => { st.c.ang = v; rebase(); }, -thXoay(), thXoay(), .1), m, r, h); const a = chip("✦ " + L("Tự động"), thAuto, thWork ? " on" : ""); a.disabled = thWork;
  r.append(a, gh("vh", "Đổi đường dọc hay ngang", () => { const q = st.c.g?.[thSel]; if (q) { thBo(); st.c.g[thSel] = [...q.slice(0, 4), 1 - q[4]]; thRun(); } }, thSel < 0), gh("bin", "Bỏ đường này", thDel, !n && !thPend), chip(L("Đặt lại"), () => { thBo(true); delete st.c.g; thRun(); }), chip(L("Xong"), () => thSet(false), " ok"));
  h.setAttribute("role", "status"); h.textContent = L(thSay || (thPend ? "Chấm điểm thứ hai" : n > 1 ? "Kéo đầu đường để chỉnh cho khít" : n ? "Kẻ thêm một đường để nắn phối cảnh" : "Chấm hai điểm theo cạnh nhà, cửa hay chân trời"));
}

// ——— Tự động: máy dò mép thẳng, Gemini chọn mép nào đáng thẳng ———
/// Ảnh thu nhỏ đúng chiều đang xem, chưa nắn. o: ảnh gốc → điểm trên bản thu, i: ngược lại.
function thShot(long) {
  const c = st.c, W = c.rot % 2 ? S.height : S.width, H = c.rot % 2 ? S.width : S.height, k = Math.min(1, long / Math.max(W, H)), v = canvas(Math.round(W * k), Math.round(H * k)), x = v.getContext("2d"), m = new DOMMatrix([k, 0, 0, k, v.width / 2, v.height / 2]).scale(c.flip ? -1 : 1, 1).rotate(c.rot * 90), i = m.inverse();
  x.imageSmoothingQuality = "high"; x.setTransform(m); x.drawImage(small(), -S.width / 2, -S.height / 2, S.width, S.height); x.setTransform(1, 0, 0, 1, 0, 0); v.o = (a, b) => thP(m, (a - .5) * S.width, (b - .5) * S.height).slice(0, 2); v.i = (a, b) => { const p = thP(i, a, b); return [clamp(p[0] / S.width + .5), clamp(p[1] / S.height + .5)]; }; return v;
}
/// Các mép đánh số để Gemini chọn: nhiều nhất 11 dọc, 9 ngang.
function thMarks(C, long = 1024) {
  const side = e => (e.q[4] + st.c.rot) % 2, N = [...C.filter(e => !side(e)).slice(0, 11), ...C.filter(side).slice(0, 9)], v = thShot(long), x = v.getContext("2d"), f = Math.round(Math.max(v.width, v.height) / 56), had = []; x.font = `700 ${f}px -apple-system,system-ui,sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.lineCap = "round";
  N.forEach(e => { const A = v.o(e.q[0], e.q[1]), B = v.o(e.q[2], e.q[3]); for (const [s, w] of [["#000c", f / 4 + 2], [side(e) ? "#00b7ff" : "#ff9500", f / 6 + .5]]) { x.strokeStyle = s; x.lineWidth = w; x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); } });
  N.forEach((e, i) => { const A = v.o(e.q[0], e.q[1]), B = v.o(e.q[2], e.q[3]), w = f * (i > 8 ? 1.5 : 1.15), h = f * 1.25; let p = null; for (const t of [.5, .35, .65, .2, .8, .08, .92]) { const q = [clamp(A[0] + (B[0] - A[0]) * t, w, v.width - w), clamp(A[1] + (B[1] - A[1]) * t, h, v.height - h)]; p ||= q; if (!had.some(o => Math.abs(o[0] - q[0]) < w * 1.05 && Math.abs(o[1] - q[1]) < h)) { p = q; break; } } had.push(p); x.fillStyle = side(e) ? "#00b7ff" : "#ff9500"; x.fillRect(p[0] - w / 2, p[1] - h / 2, w, h); x.fillStyle = "#000"; x.fillText(i + 1, p[0], p[1] + 1); });
  return { N, v };
}
const thAskText = () => `You are straightening a photo the way Photoshop's guided upright does. Image 1 is the photo. Image 2 is the same photo with numbered edges found by a detector: orange = close to vertical, blue = close to horizontal.
Choose the edges that are truly vertical or truly horizontal in the real world and must look perfectly vertical or horizontal in the finished photo: corners of buildings, walls, door and window frames, columns, poles, the sea horizon, shelf or table edges seen from the front.
Never choose: anything that recedes into the distance (roads, railings, eaves, floor or ceiling lines running to a vanishing point), roofs, stairs, slanted or curved objects, shadows, trees, people, reflections, and, even if long and straight, anything lying on a sloped roof (solar panels, tiles, skylights), gutters, hanging cables, crane booms.
At most 2 vertical and 2 horizontal. Prefer long edges far apart from each other: one near the left and one near the right, one near the top and one near the bottom. Prefer building corners and main wall edges over pipes and thin poles; of two parallel edges close together pick only the cleaner one. A wall is seen from an angle when its horizontal lines slope or converge to one side: then choose no horizontal edge on it. If only the horizon is reliable, choose only that.
Return JSON {"v":[numbers],"h":[numbers],"extra":[{"type":"v" or "h","line":[[y,x],[y,x]]}],"say":"one short sentence in ${glang()}, at most 12 words, naming the edges you used"}. "extra" is only for an important edge that has no number (for example the horizon), coordinates 0-1000 of image 1. If nothing should be straightened return empty lists.`;
/// Đọc câu trả lời của Gemini thành các đường. Số lạ, sai loại hay trùng thì bỏ.
function thRead(o, N, v) {
  const rot = st.c.rot, G = [], so = (a, k) => { let n = 0; for (const i of new Set((Array.isArray(a) ? a : []).map(Number))) { const e = N[i - 1]; if (e && (e.q[4] + rot) % 2 === k && n < 2) { G.push(thGon(e.q)); n++; } } }; so(o?.v, 0); so(o?.h, 1);
  for (const e of (Array.isArray(o?.extra) ? o.extra : []).slice(0, 4)) { const l = e?.line, k = e?.type === "h" ? 1 : e?.type === "v" ? 0 : -1; if (k < 0 || !Array.isArray(l) || l.length !== 2 || !l.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)) || G.filter(q => (q[4] + rot) % 2 === k).length > 1) continue; const p = l.map(([y, x]) => [x / 1000 * v.width, y / 1000 * v.height]), X = Math.abs(p[1][0] - p[0][0]), Y = Math.abs(p[1][1] - p[0][1]); if (Math.hypot(X, Y) < .08 * v.width || (k ? Y > X * .6 : X > Y * .6)) continue; G.push(thGon(thSnap([...v.i(...p[0]), ...v.i(...p[1]), (k + rot) % 2], 14))); }
  return { G, no: Array.isArray(o?.v) && Array.isArray(o?.h) && !o.v.length && !o.h.length && !o.extra?.length, say: typeof o?.say === "string" ? o.say.trim().slice(0, 110) : "" };
}
/// im: gọi từ khung trò chuyện thì không mở bảng kẻ đường, xong thì nhắn lại.
async function thAuto(im) {
  im = im === true; if (thWork || !S || busy) return; if (!thOn && !im) thSet(true); const g = gen, id = ++thJob, c0 = JSON.stringify(st.c), het = () => g !== gen || !thOn && !im || id !== thJob || JSON.stringify(st.c) !== c0; thPend = null; thWork = true; thSay = "Đang tìm đường thẳng…"; panel(true); await new Promise(r => setTimeout(r, 40)); let G1 = null, say = "", vi = "";
  try {
    const C = thFind(); if (G.key && navigator.onLine && C.length) { thSay = "Gemini đang chọn đường…"; panel(true); try { const { N, v } = thMarks(C), r = thRead(await G.ask(thAskText(), [b64(thShot(1024)), b64(v)]), N, v); if (r.G.length) { const z = thSolve(r.G); if (!z.weak && Math.abs(z.ang) < 20) { G1 = r.G; say = (r.say || L("Đã nắn theo") + " " + thDem(r.G)) + " · Gemini"; } } else if (r.no) { G1 = []; say = L("Gemini không thấy cạnh nào cần nắn"); } } catch (e) { console.warn("th:", e); vi = e?.message || ""; } }
    if (het()) return thHet(id); if (!G1) { G1 = thPick(C).map(e => thGon(e.q)); say = G1.length ? L("Đã nắn theo") + " " + thDem(G1) + " · " + L("tự dò trong máy") : L(C.length && C[0].n > .2 ? "Ảnh đã thẳng rồi" : "Không thấy cạnh thẳng rõ, bạn chấm hai điểm nhé"); if (vi) toast(vi); }
  } catch (e) { console.error(e); if (het()) return thHet(id); G1 = []; say = L("Không thấy cạnh thẳng rõ, bạn chấm hai điểm nhé"); }
  thWork = false; thSel = -1; if (G1.length) { st.c.g = G1; thRun(); } thSay = say; panel(true); if (im) gopen ? gsay("ai", say) : toast(say);
}
/// Ảnh nhỏ của một bước đã cắt, xoay hay nắn; bước chưa đụng tới khung thì trả null.
function thMini(c) { if (JSON.stringify(c) === JSON.stringify(fresh().c)) return null; const g = geo(c, false), k = TH / Math.min(g.w, g.h), v = canvas(TH, TH); paint(v.getContext("2d"), g, k, (g.w * k - TH) / 2, (g.h * k - TH) / 2, c); return v; }
/// Đang tìm mà người dùng làm việc khác: bỏ kết quả, trả nút về như cũ.
function thHet(id) { if (thWork) { thWork = false; if (id === thJob) thSay = ""; if (thOn) panel(true); } }
const thDem = G => { const a = [0, 1].map(k => G.filter(q => (q[4] + st.c.rot) % 2 === k).length); return [a[0] && a[0] + " " + L("dọc"), a[1] && a[1] + " " + L("ngang")].filter(Boolean).join(", "); };
