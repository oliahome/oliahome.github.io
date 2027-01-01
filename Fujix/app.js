"use strict";
const $ = q => document.querySelector(q), el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
setWB(WB_TABLE);
const I = {
  open: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3 16l5-5 4 4 3-3 6 5"/><circle cx="15.5" cy="9" r="1.3"/>', undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5.5 5.5 0 010 11h-3"/>', redo: '<path d="M16 5l4 4-4 4"/><path d="M20 9H10a5.5 5.5 0 000 11h3"/>',
  cmp: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 3v18"/><path d="M6 9v6M9 8v8" opacity=".6"/>', reset: '<path d="M4 12a8 8 0 108-8 8.5 8.5 0 00-6.5 3"/><path d="M5 3v4.5h4.5"/>',
  look: '<circle cx="9" cy="9.5" r="5.5"/><circle cx="15" cy="9.5" r="5.5"/><circle cx="12" cy="15" r="5.5"/>', light: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  color: '<path d="M12 3.5s6.5 6.7 6.5 11a6.5 6.5 0 01-13 0c0-4.300 6.500-11 6.500-11z"/><path d="M8.500 15a3.500 3.500 0 003.500 3.500"/>', hsl: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="3"/><path d="M12 3.500V9M12 15v5.500M3.500 12H9M15 12h5.500"/>',
  fx: '<path d="M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800z"/><path d="M18.500 16v4M16.500 18h4"/>', crop: '<path d="M7 2.500V17h14.500M2.500 7H17v14.500"/>',
  shot: '<rect x="3" y="7" width="18" height="12.5" rx="2.5"/><path d="M8 7l1.500-2.500h5L16 7"/><circle cx="12" cy="13" r="3.500"/>', ok: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
  heart: '<path d="M12 20S4 15 4 9.200A4.200 4.200 0 0112 7.500a4.200 4.200 0 018 1.700C20 15 12 20 12 20z"/>', none: '<circle cx="12" cy="12" r="8"/><path d="M6.500 17.500l11-11"/>', rot: '<path d="M4 12a8 8 0 018-8 8 8 0 016 2.700"/><path d="M18.500 3v4h-4"/><rect x="8" y="11" width="9" height="9" rx="1.500"/>', ori: '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M5.500 8V5a2 2 0 012-2h5a2 2 0 012 2v3M17 3.500c1.800 0 3 1.200 3 3M18.300 5.200L20 6.900l1.700-1.700"/>', flip: '<path d="M12 3v18"/><path d="M9 7L3.500 17H9zM15 7l5.500 10H15z"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
for (const k of ["undo", "redo", "cmp"]) $("#" + k).innerHTML = ic(k);

const SL = {
  light: [["exposure", "Phơi sáng", -3, 3, .05], ["contrast", "Tương phản"], ["highlights", "Vùng sáng"], ["shadows", "Vùng tối"], ["whites", "Trắng"], ["blacks", "Đen"]],
  color: [["temp", "Nhiệt độ", -100, 100, 1, "linear-gradient(90deg,#3f7fd6,#8a8a8e,#e8b23c)"], ["tint", "Sắc độ", -100, 100, 1, "linear-gradient(90deg,#4fae58,#8a8a8e,#c65fb8)"], ["vibrance", "Tươi màu"], ["saturation", "Bão hoà"]],
  fx: [["clarity", "Rõ nét"], ["texture", "Kết cấu"], ["dehaze", "Khử mờ"], ["fade", "Phai màu", 0], ["glow", "Toả sáng", 0], ["grain", "Hạt phim", 0], ["vignette", "Viền tối"], ["sharpen", "Làm nét", 0], ["noise", "Giảm nhiễu", 0]],
};
const HN = ["Đỏ", "Cam", "Vàng", "Lục", "Ngọc", "Lam", "Tím", "Hồng"], HC = ["#e5484d", "#ee8a3a", "#e6c73c", "#4cb05a", "#3fb8b0", "#4a86e0", "#8d63d8", "#d960ac"];
const RATIO = [[0, "Gốc"], [1, "1:1"], [4 / 5, "4:5"], [3 / 4, "3:4"], [2 / 3, "2:3"], [9 / 16, "9:16"], [3 / 2, "3:2"], [4 / 3, "4:3"], [16 / 9, "16:9"]];
const MAXPX = 49e6, SAFEPX = 16e6, byId = Object.fromEntries(LOOKS.map(l => [l.i, l]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem("fujix." + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem("fujix." + k, JSON.stringify(v)); } catch { } } };
let fav = new Set(store.get("fav", [])), tab = "finn", band = 0;
const TH = 300;        // cạnh ảnh nhỏ của ô màu
let S = null, st = null, hist = [], hi = 0, eng, te, P = null, fixes = {}, exif = null, fname = "photo";
byId[RAWL.i] = RAWL;
let gopen = false, gbusy = false, gpast = [], gref = null;
let cmp = false, split = .5, hold = false, zoom = { s: 1, x: 0, y: 0 }, box = { x: 0, y: 0, w: 1, h: 1 }, thumbBase = null, gen = 0, teGen = -1;
const fresh = () => ({ look: "", str: 1, er: 0, dr: null, u: neutral(), c: { r: 0, rot: 0, flip: 0, ang: 0, x: 0, y: 0 } });
// ——— Bản đồ dải sáng (Đề 13) ———
let drMap = null, drMapUse = null, drMapGen = -1, drDrawn = -1;
function drMatOf(cv) {
  const m = cv?.gm, W = cv?.sw, H = cv?.sh, cw = cv?.width, ch = cv?.height;
  if (!m || !W || !H || !cw || !ch) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  if (m.m14 || m.m24 || m.m44 !== 1) return thDr(m, W, H, cw, ch);
  const det = m.a * m.d - m.b * m.c; if (Math.abs(det) < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const ia = m.d / det, ib = -m.b / det, ic = -m.c / det, id = m.a / det, ie = (m.c * m.f - m.d * m.e) / det, if_ = (m.b * m.e - m.a * m.f) / det;
  // uv (bottom-left) -> cx,cy (top-left) -> sx,sy (S-centered) -> su,sv (top-left) -> q (bottom-left)
  const A = ia * cw / W, B = -ib * cw / H;
  const C = -ic * ch / W, D = id * ch / H;
  const E = (ic * ch + ie) / W + .5, F = .5 - (id * ch + if_) / H;
  return [A, B, 0, C, D, 0, E, F, 1];
}
function drAmtOf(s = st) {
  if (!drMap || !s) return 0;
  const v = s.dr === undefined ? 0 : s.dr === null ? (typeof drAuto === "function" ? drAuto(drMap) : 0) : s.dr;
  return clamp(v, 0, 100) / 100;
}
function drSyncMap() {
  if (!drMap) { drMapUse = null; drDrawn = -1; eng?.drMap(null); hdE?.drMap(null); te?.drMap(null); return; }
  const n = Math.min(st?.er || 0, patches.length);
  if (drMapGen === gen && drDrawn === n && drMapUse) return;
  let M = drMap;
  if (n > 0 && typeof drPatchMap === "function") {
    M = { w: drMap.w, h: drMap.h, max: drMap.max, raw: drMap.raw, stats: drMap.stats, a: new Uint8Array(drMap.a) };
    for (let i = 0; i < n; i++) { const p = patches[i]; drPatchMap(M, { ...p, sw: p.sw || S.width, sh: p.sh || S.height }); }
  }
  drMapUse = M; drMapGen = gen; drDrawn = n; eng?.drMap(M); hdE?.drMap(M); te?.drMap(drSmall(M, 400));
}
function drSyncP(s = st) {
  if (!P || !P.src0) return;
  const v = s?.dr === 0 ? 0 : drAmtOf({ dr: null }); if (P.drV === v && P.drM === drMapUse) return;
  P.drV = v; P.drM = drMapUse;
  P.src = drMapUse && v > 0 && typeof drApplySrc === "function" ? drApplySrc(P.src0, P.w, P.h, drMapUse, v) : P.src0;
  P.base = P.lf = P.nhoP = P.nen = P.gray = P.den = P.bw = null;
}
function drReset() { drMap = drMapUse = null; drMapGen = drDrawn = -1; eng?.drMap(null); hdE?.drMap(null); te?.drMap(null); }
/// Dựng bản đồ ở luồng riêng cho màn không khựng; máy không cho mở luồng thì tính ngay tại đây.
let drW = null, drJob = 0, drPend = null; const drDoi = new Map(), drXong = () => drPend && st.dr !== 0 ? Promise.race([drPend, new Promise(r => setTimeout(r, 15000))]) : null;      // xuất ảnh thì chờ bản đồ, quá 15 giây thì thôi
function drRun(file, img) {
  const tai = async () => { const M = await drFromFile(file, img, { maxDim: 1600 }); return M && drMask(M, img); };
  try {
    if (!drW) { drW = new Worker("drw.js"); drW.onmessage = e => { const f = drDoi.get(e.data.id); drDoi.delete(e.data.id); f?.(e.data); }; drW.onerror = e => { e.preventDefault?.(); drW = null; const l = [...drDoi.values()]; drDoi.clear(); l.forEach(f => f({ hong: true })); }; drW.onmessageerror = drW.onerror; }
    const id = ++drJob; return new Promise(r => { drDoi.set(id, r); drW.postMessage({ id, file, img }); }).then(d => d.hong ? tai() : d.M);
  } catch { drW = null; return tai(); }
}
/// Ảnh thu cạnh dài 1600, đúng chiều, để so với cảm biến.
function drImg(src, W, H) { const q = Math.min(1, 1600 / Math.max(W, H)), w = Math.max(1, Math.round(W * q)), h = Math.max(1, Math.round(H * q)), c = canvas(w, h), x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, w, h); const data = x.getImageData(0, 0, w, h).data; c.width = c.height = 0; return { w, h, data }; }
async function drBuildAsync(file, g) {
  if (typeof drFromFile !== "function" || !S) return;
  try {
    const M = await drRun(typeof TV !== "undefined" && TV.drSrc || file, drImg(S, S.width, S.height)); if (g !== gen || !M) return;
    if (M.raw && typeof TV !== "undefined") drPack(M).then(z => TV.drPut?.(g, z)).catch(() => { });
    drMap = M; drSyncMap(); if (drAmtOf() > 0) { fixes = {}; drSyncP(); if (st.look) { const l = byId[st.look]; fixes[fkey(st)] = smartFix(P, lookA(l, rxOf(l)), rxOf(l), lookA(l)); } thumbsAgain(); draw(); } if (tab === "lr" && !lrp) panel(true);
  } catch (e) { console.warn("dr:", e); }
}
/// Ô màu đã vẽ thì vẽ lại theo bản đồ vừa có.
function thumbsAgain() { document.querySelectorAll("#panel canvas").forEach(c => { if (c.l && c.dataset.g == gen) queue.push([c, c.l, gen]); }); if (queue.length) requestAnimationFrame(pump); }

const copy = o => JSON.parse(JSON.stringify(o));

const toast = (t, ms = 1900) => { const e = $("#toast"); e.textContent = L(t); e.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove("on"), ms); };

// ——— Ảnh: mở, cắt, vẽ ———
function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
async function rafJpeg(f) {           // RAW Fuji: lấy ảnh JPEG máy ảnh lưu sẵn trong tệp RAF
  const h = new DataView(await f.slice(0, 160).arrayBuffer()); if (h.byteLength < 92) return null; let m = ""; for (let i = 0; i < 8; i++) m += String.fromCharCode(h.getUint8(i));
  if (m !== "FUJIFILM") return null; const o = h.getUint32(84), n = h.getUint32(88); return n > 0 && o + n <= f.size ? new Blob([await f.slice(o, o + n).arrayBuffer()], { type: "image/jpeg" }) : null;
}
async function readExif(b) {
  try {
    const d = new DataView(await b.slice(0, 262144).arrayBuffer()); if (d.getUint16(0) !== 0xFFD8) return null;
    for (let p = 2; p + 4 < d.byteLength;) {
      const m = d.getUint16(p), n = d.getUint16(p + 2); if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) return null;
      if (m === 0xFFE1 && d.getUint32(p + 4) === 0x45786966 && p + 2 + n <= d.byteLength) {
        const u = new Uint8Array(d.buffer.slice(p, p + 2 + n)), v = new DataView(u.buffer), t = 10, le = v.getUint16(t) === 0x4949, ifd = t + v.getUint32(t + 4, le), c = v.getUint16(ifd, le);
        for (let i = 0; i < c; i++) { const e = ifd + 2 + i * 12; if (v.getUint16(e, le) === 0x112) v.setUint16(e + 8, 1, le); } return u;      // ảnh lưu ra đã xoay đúng chiều
      }
      p += 2 + n;
    }
  } catch { } return null;
}
/// Đổ ảnh vào khung nguồn S theo số MP đã chọn trong menu (mặc định đủ cỡ). Máy đời cũ không cho khung vẽ lớn (khung ra trống) thì lùi về 16 MP.
let nat = [1, 1], srcBlob = null, openN = 0, opening = 0, mpS = 0;
const mpx = () => store.get("mp", 0) * 1e6 || MAXPX;
const fitPx = px => { const [W, H] = nat, k = Math.min(1, Math.sqrt(px / (W * H)), 8192 / Math.max(W, H)); return [Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k))]; };
function fill(im) {
  nat = [im.naturalWidth, im.naturalHeight]; mpS = mpx(); if (S) S.width = S.height = 0; SM = null;
  for (const px of [mpx(), Math.min(mpx(), SAFEPX)]) {
    S = canvas(...fitPx(px)); const x = S.getContext("2d", { willReadFrequently: true }); if (!x) continue; let ok = false;
    x.fillRect(S.width - 1, S.height - 1, 1, 1); try { ok = x.getImageData(S.width - 1, S.height - 1, 1, 1).data[3] === 255; } catch { }
    if (ok || px <= SAFEPX) { x.clearRect(S.width - 1, S.height - 1, 1, 1); x.imageSmoothingQuality = "high"; x.drawImage(im, 0, 0, S.width, S.height); break; } S.width = S.height = 0;
  }
}
/// Đổi số MP khi đang mở ảnh: nạp lại từ tệp gốc, giữ nguyên mọi chỉnh sửa và các chỗ đã xoá vật.
async function setMP(v) {
  store.set("mp", v); if (!S || busy || opening || mpx() === mpS || fitPx(mpx())[0] === S.width) return; busy = true; const n = openN, url = URL.createObjectURL(srcBlob), im = new Image();
  try { im.src = url; await im.decode(); if (n === openN) { fill(im); patches = patches.map(fitPatch); drawn = 0; syncPatches(); } } catch (e) { console.error(e); }
  URL.revokeObjectURL(url); im.src = ""; busy = false; if (n === openN) rebase();
}
async function openFile(file, saved, rawd, own) {
  const n = ++openN; while (!own && (busy || opening)) await new Promise(r => setTimeout(r, 50)); if (!own && n !== openN) return; opening++;
  toast("Đang mở ảnh…"); let url = "";
  try {
    const rj = await rafJpeg(file).catch(() => null), raw = /\.raf$/i.test(file.name || "") || !!rj, b = rj || file;
    url = URL.createObjectURL(b); const im = new Image(), o = {}; im.src = url; await im.decode(); const ex = await readExif(b);
    if (raw || saved && rawd) { o.cam = true; o.shot = await rafShot(b); o.shot.wb = raw ? await rafGains(file) : rawd.wb || null; } else await jpgPrep(o, b); if (!own && n !== openN) { im.src = ""; return; }
    fill(im); srcBlob = b; im.src = ""; exif = ex; fname = (file.name || "photo").replace(/\.[^.]+$/, "");
    const q = 130 / Math.max(S.width, S.height), s = canvas(Math.max(1, Math.round(S.width * q)), Math.max(1, Math.round(S.height * q))), sx = s.getContext("2d", { willReadFrequently: true }); sx.imageSmoothingQuality = "high"; sx.drawImage(S, 0, 0, s.width, s.height);
    P = Object.assign(smartPrep(sx.getImageData(0, 0, s.width, s.height).data, s.width, s.height), o); fixes = {};
    const m = Math.min(S.width, S.height); thumbBase = canvas(TH, TH); const tx = thumbBase.getContext("2d"); tx.imageSmoothingQuality = "high"; tx.drawImage(S, (S.width - m) / 2, (S.height - m) / 2, m, m, 0, 0, TH, TH); thumbBase.gm = new DOMMatrix().scale(TH / m, TH / m).translate(m / 2, m / 2); thumbBase.sw = S.width; thumbBase.sh = S.height;
    st = saved || fresh(); if (saved && saved.dr === undefined) { const bo = o => { const { dr, ...r } = o; return JSON.stringify(r); }; st.dr = bo(st) === bo(fresh()) ? null : 0; } if (st.look && !byId[st.look]) st.look = ""; hist = JSON.stringify(st) === JSON.stringify(fresh()) ? [copy(st)] : [fresh(), copy(st)]; hi = hist.length - 1; zoom = { s: 1, x: 0, y: 0 }; gen++; patches = []; drawn = 0; gchatReset();
    $("#empty").hidden = true; $("#view").hidden = $("#panel").hidden = false; $("#toast").classList.remove("on");
    if (raw) toast("RAW: dùng ảnh JPEG máy ảnh lưu trong tệp");
    drReset(); if (saved && rawd?.dr) { const g = gen, M = await drOpen(rawd.dr).catch(() => null); if (g !== gen) return; drMap = M; } if (st.er) { const g = gen; await loadPatches(); if (g !== gen) return; } drSyncMap(); drSyncP(); te?.source(thumbBase); teGen = gen; rebase(); ensureFix(); panel(); btns(); drPend = drMap ? null : drBuildAsync(file, gen);
    if (!saved) { st.er = 0; (b instanceof File ? b.arrayBuffer().then(a => new Blob([a], { type: b.type || "image/jpeg" })).catch(() => b) : Promise.resolve(b)).then(sb => db("put", { blob: sb, name: fname, raw: raw && { wb: P.shot.wb } }, "cur")).then(() => db("put", [], "er")).then(keep).catch(() => { }); }
  } catch (e) { console.error(e); toast("Không mở được ảnh này"); } finally { URL.revokeObjectURL(url); opening--; setMP(store.get("mp", 0)); }
}
function geo(c = st.c, F = c === st.c && thFullOn()) {              // khung cắt lớn nhất, không lộ góc trống khi xoay
  const odd = c.rot % 2, W = odd ? S.height : S.width, H = odd ? S.width : S.height, r = c.r || W / H, a = Math.abs(c.ang) * Math.PI / 180, C = Math.cos(a), N = Math.sin(a);
  let g; if (c.p) g = thCrop(c, W, H, r); else { const h = Math.min(W / (r * C + N), H / (r * N + C)), w = h * r, sx = Math.max(0, W - w * C - h * N) / 2, sy = Math.max(0, H - w * N - h * C) / 2; g = { W, H, w, h, sx, sy, cx: c.x * sx, cy: c.y * sy }; } return F ? thFull(c, g) : g;
}
// Bản 4096 của ảnh nguồn: vẽ khung xem trước từ đây cho nhẹ, chỉ phóng to và lưu ảnh mới đọc ảnh đủ cỡ
let SM = null; const SMALL = 4096;
function small() { const k = Math.min(1, SMALL / Math.max(S.width, S.height)); if (!SM) { SM = canvas(Math.round(S.width * k), Math.round(S.height * k)); const x = SM.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(S, 0, 0, SM.width, SM.height); } return SM; }
function paint(ctx, g, k, ox, oy, c = st.c) {   // vẽ ảnh nguồn (đã cắt/xoay) vào ctx, phóng k, dời (ox,oy)
  const v = ctx.canvas; ctx.clearRect(0, 0, v.width, v.height); if (g.full) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, v.width, v.height); }
  if (c.p) { const M = new DOMMatrix([k, 0, 0, k, -ox, -oy]).multiply(thMat(c, g)); thPaint(ctx, M, !ox && !oy && v.width >= g.w * k - 1.5 && v.height >= g.h * k - 1.5 && k * Math.max(S.width, S.height) <= THB, g.full); v.gm = M; v.sw = S.width; v.sh = S.height; return; }
  ctx.setTransform(k, 0, 0, k, -ox, -oy); ctx.imageSmoothingQuality = "high";
  ctx.translate(g.w / 2, g.h / 2); ctx.rotate(c.ang * Math.PI / 180); ctx.translate(-g.cx, -g.cy); if (c.flip) ctx.scale(-1, 1); ctx.rotate(c.rot * Math.PI / 2); ctx.drawImage(k < 1 && k * Math.max(S.width, S.height) <= SMALL ? small() : S, -S.width / 2, -S.height / 2, S.width, S.height); ctx.canvas.gm = ctx.getTransform(); ctx.canvas.sw = S.width; ctx.canvas.sh = S.height; ctx.setTransform(1, 0, 0, 1, 0, 0);
}
// Mảnh vá khi xoá vật: giữ cả trước và sau để hoàn tác được
let patches = [], drawn = 0;
function syncPatches() {
  const n = Math.min(st.er || 0, patches.length), x = S.getContext("2d"); if (n === drawn) return false; SM = null;
  while (drawn < n) { const p = patches[drawn++]; if (!p.cv) Object.assign(p, renderPatch(S, p.map)); if (!p.old) { p.old = canvas(p.w, p.h); p.old.getContext("2d").drawImage(S, -p.x, -p.y); } x.drawImage(p.cv, p.x, p.y); }
  while (drawn > n) { const p = patches[--drawn]; x.clearRect(p.x, p.y, p.w, p.h); x.drawImage(p.old, p.x, p.y); } if (drMap) drSyncMap(); return true;
}
/// Mảnh vá ghi theo cỡ S lúc xoá vật (sw). S đổi cỡ thì co giãn theo, luôn tính từ mảnh đầu tiên cho khỏi mờ dần.
function fitPatch(p) {
  const o = p.o || p, r = S.width / o.sw; o.old = null; if (r === 1) return o;
  if (o.map) return { map: o.map, sw: S.width, o };       // có công thức vá: dựng lại từ điểm ảnh thật lúc áp, khỏi phóng to mảnh cũ
  const x = Math.round(o.x * r), y = Math.round(o.y * r), w = Math.max(1, Math.round((o.x + o.w) * r) - x), h = Math.max(1, Math.round((o.y + o.h) * r) - y), cv = canvas(w, h), c = cv.getContext("2d");
  c.imageSmoothingQuality = "high"; c.drawImage(o.cv, 0, 0, w, h); return { x, y, w, h, cv, sw: S.width, o };
}
function addPatch(p) { p.sw = S.width; patches.length = Math.min(patches.length, st.er || 0); patches.push(p); st.er = patches.length; syncPatches(); }
async function savePatches() { try { const g = gen, o = []; for (const q of patches) { const p = q.o || q; o.push({ x: p.x, y: p.y, w: p.w, h: p.h, sw: p.sw, map: p.map, blob: await new Promise(r => p.cv.toBlob(r)) }); } if (g === gen) await db("put", o, "er"); } catch (e) { console.error(e); } }
async function loadPatches() { const g = gen, a = []; try { for (const p of (await db("get", 0, "er")) || []) { const i = new Image(), u = URL.createObjectURL(p.blob); i.src = u; await i.decode(); URL.revokeObjectURL(u); const c = canvas(p.w, p.h); c.getContext("2d").drawImage(i, 0, 0); a.push({ x: p.x, y: p.y, w: p.w, h: p.h, cv: c, sw: p.sw || fitPx(SAFEPX)[0], map: p.map }); } } catch (e) { console.error(e); } if (g !== gen) return; patches = a.map(fitPatch); st.er = Math.min(st.er, a.length); hist[0].er = st.er; syncPatches(); }
// Mặt nạ của lớp đi theo ảnh khi cắt, xoay, lật: mỗi mặt nạ nhớ khung (k) nó đang tính theo; đổi khung thì quy sang khung mới, luôn tính từ bản gốc (g) nên cắt đi cắt lại không mòn.
const lyK = c => [c.r, c.rot, c.flip, c.ang, c.x, c.y, +(S.width / S.height).toFixed(3), ...(c.p?.[3] > 0 ? c.p : [])].map(v => +v || 0), lyC = k => k.slice(0, 6).concat(k.slice(7)).join(), lyDau = q => { let h = 7; const b = q.bitmap || ""; for (let i = 0; i < b.length; i++) h = h * 31 + b.charCodeAt(i) | 0; return [q.x0, q.y0, q.x1, q.y1, q.r, b.length, h].join(); };
function lyMt([r, rot, flip, ang, x, y, , ...p]) { const c = { r, rot, flip, ang, x, y }; if (p.length === 4) c.p = p; const g = geo(c); return { m: thMat(c, g).translate(-S.width / 2, -S.height / 2), w: g.w, h: g.h }; }
function lyBit(b, M, B) {
  const s = maskDecode(b); if (!s) return b; const L = 512 / Math.max(B.w, B.h), w = Math.max(1, Math.round(B.w * L)), h = Math.max(1, Math.round(B.h * L)), c0 = canvas(s.w, s.h), x0 = c0.getContext("2d"), d = x0.createImageData(s.w, s.h), c = canvas(w, h), x = c.getContext("2d", { willReadFrequently: true }), r = new Uint8Array(w * h);
  if (M.m14 || M.m24 || Math.abs(M.m44 - 1) > 1e-9) {      // có phối cảnh: lấy mẫu từng điểm
    const I = M.inverse(), D = s.data; for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { const p = thP(I, (X + .5) / w, (y + .5) / h); if (!(p[2] > 0) || p[0] < 0 || p[1] < 0 || p[0] > 1 || p[1] > 1) continue; const a = clamp(p[0] * s.w - .5, 0, s.w - 1), b = clamp(p[1] * s.h - .5, 0, s.h - 1), i = a | 0, j = b | 0, u = a - i, v = b - j, n = i < s.w - 1 ? 1 : 0, o = j * s.w + i, q = j < s.h - 1 ? s.w : 0; r[y * w + X] = (D[o] * (1 - u) + D[o + n] * u) * (1 - v) + (D[o + q] * (1 - u) + D[o + q + n] * u) * v + .5; }
    c0.width = c.width = 0; return maskEncode(w, h, r);
  }
  for (let i = 0; i < s.data.length; i++) { d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = s.data[i]; d.data[i * 4 + 3] = 255; } x0.putImageData(d, 0, 0); x.fillStyle = "#000"; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = "high";
  x.setTransform(new DOMMatrix([w, 0, 0, h, 0, 0]).multiply(M).multiply(new DOMMatrix([1 / s.w, 0, 0, 1 / s.h, 0, 0]))); x.drawImage(c0, 0, 0); const o = x.getImageData(0, 0, w, h).data; for (let i = 0; i < r.length; i++) r[i] = o[i * 4]; c0.width = c.width = 0; return maskEncode(w, h, r);
}
let lyMs = 0, lyT = 0, lyH = 0;
function lyTheo() {
  if (!S || !st.ly?.length) return; const k = lyK(st.c), ks = lyC(k), t0 = performance.now(); let B = null;
  if (lyMs > 8 && (dragging || g0?.k === "crop") && t0 - lyT < lyMs * 4) { if (st.ly.some(l => Array.isArray(l.mask?.k) && lyC(l.mask.k) !== ks)) { clearTimeout(lyH); lyH = setTimeout(draw, lyMs * 4 + 20); } return; }      // nhiều mặt nạ cọ: đang kéo khung thì quy thưa ra, thả tay thì quy đủ
  for (const l of st.ly) {
    const q = l.mask; if (!q) continue; if (!Array.isArray(q.k) || Math.abs(q.k[6] - k[6]) > .02) { q.k = k; delete q.g; continue; } if (lyC(q.k) === ks) continue;
    if (!q.g || q.g.z !== lyDau(q)) q.g = { k: q.k, x0: q.x0 ?? .5, y0: q.y0 ?? .15, x1: q.x1 ?? .5, y1: q.y1 ?? .65, r: q.r ?? .35, bitmap: q.bitmap || null };
    const g = q.g; q.k = k; if (lyC(g.k) === ks) { const { k: _, z, ...v } = g; Object.assign(q, v); delete q.g; continue; }
    const A = lyMt(g.k); B ||= lyMt(k); const M = new DOMMatrix([1 / B.w, 0, 0, 1 / B.h, 0, 0]).multiply(B.m).multiply(A.m.inverse()).multiply(new DOMMatrix([A.w, 0, 0, A.h, 0, 0])), p = (x, y) => { const e = M.transformPoint({ x, y }), w = Math.max(e.w, 1e-3); return [e.x / w, e.y / w]; }, sc = () => { const T = B.m.multiply(A.m.inverse()), x = g.x0 * A.w, y = g.y0 * A.h, [a, b] = thP(T, x, y), [c, d] = thP(T, x + 1, y), [e, f] = thP(T, x, y + 1), v = Math.sqrt(Math.abs((c - a) * (f - b) - (d - b) * (e - a))); return Number.isFinite(v) ? clamp(v, .1, 10) : 1; };
    [q.x0, q.y0] = p(g.x0, g.y0); [q.x1, q.y1] = p(g.x1, g.y1); q.r = g.r * Math.max(A.w, A.h) / Math.max(B.w, B.h) * (g.k.length > 7 || k.length > 7 ? sc() : 1); q.bitmap = g.bitmap ? lyBit(g.bitmap, M, B) : null; g.z = lyDau(q);
  }
  if (B) { lyT = performance.now(); lyMs = lyT - t0; }
}
let pv = null;
function rebase() {
  thSach(st.c); if (!st.c.p) thFree();
  lyTheo();
  const g = geo(), k = Math.min(1, 2048 / Math.max(g.w, g.h)), w = Math.max(1, Math.round(g.w * k)), h = Math.max(1, Math.round(g.h * k));
  if (!pv || pv.width !== w || pv.height !== h) pv = canvas(w, h); paint(pv.getContext("2d"), g, w / g.w, 0, 0); pv.v = (pv.v || 0) + 1; eng.source(pv); eng.drMap(drMapUse); fit(); draw();
}
function final() {
  let a = st.nu ? neutral() : st.u; const l = !st.nl && byId[st.look];
  if (l) { const b = lookA(l, rxOf(l)), f = fixes[fkey(st)] || fixes[fkey({ ...st, dr: st.dr === 0 ? null : 0 })]; a = add(scaled(b, st.str), a); if (f) a = add(a, scaled(f, st.str)); }
  if (!st.nly && st.ly?.length && !thFullOn()) { lyTheo(); a = { ...a, ly: st.ly }; }
  return a;
}
let raf = 0;
function draw() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (!S || busy) return; drSyncP(); eng.render(final(), { show: cmp || hold, split: hold ? 1 : cmp ? split : 0, n: dragging ? 25 : 33, dr: drAmtOf() }); overlay(); hdOff(); scope(); }); }
let dragging = false, busy = false;
function ensureFix() {
  const id = fkey(st); if (!st.look || fixes[id]) return; const g = gen;
  setTimeout(() => { if (g !== gen || fkey(st) !== id || fixes[id]) return; const l = byId[st.look]; fixes[id] = smartFix(P, lookA(l, rxOf(l)), rxOf(l), lookA(l)); draw(); }, 20);
}
function fit() {
  const r = $("#stage").getBoundingClientRect(), v = $("#view"); if (!pv || !r.width) return;
  if (zoom.m === "fill") zoom.s = Math.max(r.width / pv.width, r.height / pv.height) / Math.min(r.width / pv.width, r.height / pv.height);
  const k = Math.min(r.width / pv.width, r.height / pv.height), w = pv.width * k * zoom.s, h = pv.height * k * zoom.s;
  const lx = Math.max(0, (w - r.width) / 2), ly = Math.max(0, (h - r.height) / 2); zoom.x = clamp(zoom.x, -lx, lx); zoom.y = clamp(zoom.y, -ly, ly);
  box = { x: (r.width - w) / 2 + zoom.x, y: (r.height - h) / 2 + zoom.y, w, h, W: r.width, H: r.height }; Object.assign(v.style, { left: box.x + "px", top: box.y + "px", width: w + "px", height: h + "px" }); overlay(); hdOff(); zoomUI();
}
function overlay() {
  const on = cmp && !hold && !!S, x0 = Math.max(0, box.x), y0 = Math.max(0, box.y); $("#line").hidden = $("#ts").hidden = !on; $("#tg").hidden = !(on || hold);
  Object.assign($("#line").style, { left: box.x + split * box.w + "px", top: y0 + "px", bottom: Math.max(0, box.H - box.y - box.h) + "px" });
  Object.assign($("#tg").style, { left: x0 + 8 + "px", top: y0 + 8 + "px" }); Object.assign($("#ts").style, { right: Math.max(0, box.W - box.x - box.w) + 8 + "px", top: y0 + 8 + "px" });
}

// ——— Lịch sử ———
function commit() { const s = JSON.stringify(st); if (s === JSON.stringify(hist[hi])) return; hist = hist.slice(0, hi + 1); hist.push(JSON.parse(s)); if (hist.length > 60) hist.shift(); hi = hist.length - 1; btns(); keep(); }
function keep() { store.set("st", st); }
function go(d) { const n = hi + d; if (busy || n < 0 || n >= hist.length) return; thBo(true); const c = JSON.stringify(st.c); hi = n; st = copy(hist[hi]); if (syncPatches() | JSON.stringify(st.c) !== c) rebase(); ensureFix(); panel(true); draw(); btns(); keep(); }
function btns() { const n = !S; $("#undo").disabled = n || hi === 0; $("#redo").disabled = n || hi >= hist.length - 1; $("#reset").disabled = n || JSON.stringify(st) === JSON.stringify(fresh()); $("#cmp").disabled = $("#save").disabled = n; $("#save").style.opacity = n ? .3 : 1; $("#cmp").classList.toggle("on", cmp); $("#gb").hidden = n || gopen; scopeUI(); }

// ——— Bảng dưới (dựng trong ui.js) ———
function slider(name, get, set, mn = -100, mx = 100, stp = 1, tr, lab) {
  const r = el("div", "sl"), l = el("label", "", L(name)), i = el("input"), o = el("output"); i.type = "range"; i.min = mn; i.max = mx; i.step = stp; i.setAttribute("aria-label", L(name)); if (tr) i.style.setProperty("--tr", tr);
  const show = () => { const v = get(), z = (0 - mn) / (mx - mn) * 100, p = (v - mn) / (mx - mn) * 100; i.value = v; i.style.setProperty("--a0", Math.min(z, p) + "%"); i.style.setProperty("--a1", Math.max(z, p) + "%"); o.textContent = lab ? lab(v) : (v > 0 && mn < 0 ? "+" : "") + (stp < 1 ? v.toFixed(2).replace(/\.?0+$/, "") || "0" : Math.round(v)); };
  i.oninput = () => { let v = +i.value; if (mn < 0 && Math.abs(v) < (mx - mn) * .012) v = 0; dragging = true; set(v); show(); };
  i.onchange = () => { dragging = false; draw(); commit(); };
  const zero = () => { set(r.goc ?? (lab ? 1 : 0)); dragging = false; show(); draw(); commit(); }; r.ondblclick = zero; twice(r, () => r.ondblclick()); show(); r.append(l, i, o); return r;
}
/// Nhấp đôi bằng ngón tay hay chuột. iPhone không báo dblclick trên thanh kéo nên tự đếm hai lần chạm gần nhau, không kéo.
let tap2 = null;      // lần chạm trước, để chung vì bảng có thể dựng lại giữa hai lần chạm
function twice(e, f) {
  let a = null; const o = { capture: true, passive: true };
  e.addEventListener("pointerdown", v => { a = v.target.closest("button") ? null : v; }, o); e.addEventListener("pointercancel", () => { a = tap2 = null; }, o);
  e.addEventListener("pointerup", v => { const b = a, q = tap2, k = e.querySelector("label")?.textContent || ""; a = tap2 = null; if (!b || v.pointerType === "mouse" && e.ondblclick || v.pointerId !== b.pointerId || v.timeStamp - b.timeStamp > 400 || Math.hypot(v.clientX - b.clientX, v.clientY - b.clientY) > 9) return; if (q && q.k === k && b.timeStamp - q.t < 380 && Math.hypot(v.clientX - q.x, v.clientY - q.y) < 30) setTimeout(f); else tap2 = { t: v.timeStamp, x: v.clientX, y: v.clientY, k }; }, o);
}
let io = null, queue = [];
function pump() {
  const t = performance.now(); while (queue.length && performance.now() - t < 12) { const [c, l, g] = queue.shift(); if (g !== gen || !c.isConnected) continue; te.render(lookT(l), { n: 17, dr: drAmtOf() }); c.getContext("2d").drawImage(te.cv, 0, 0); c.dataset.g = g; }
  if (queue.length) requestAnimationFrame(pump);
}
let panel = () => {};
const tc = {}; const cache = l => tc[l.i] ??= canvas(TH, TH);
function crop() { zoom = { s: 1, x: 0, y: 0 }; rebase(); commit(); }

// ——— Chạm trên ảnh: giữ = gốc, kéo = so sánh, chụm = phóng ———
const pts = new Map(); let g0 = null, ht = 0, tap = 0;
const stage = $("#stage"), rel = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
stage.addEventListener("pointerdown", e => {
  if (!S || e.target.closest("button")) return; if (e.isPrimary) pts.clear(); else if (pts.size > 1) return;      // ngón thứ ba lúc đang chụm: bỏ qua, ảnh không giật
  try { stage.setPointerCapture(e.pointerId); } catch { } pts.set(e.pointerId, rel(e)); clearTimeout(ht);
  const [x, y] = rel(e);
  if (pts.size === 2) { hold = false; if (g0?.k === "ink") inkEnd(false); const [a, b] = [...pts.values()]; g0 = { k: "pinch", d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: { ...zoom }, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; draw(); return; }
  if (tab === "erase" && !gopen && !busy) { g0 = { k: "ink" }; return inkTo(x, y); }
  const near = Math.abs(x - box.x - split * box.w) < 44; g0 = { k: cmp && (zoom.s <= 1 || near) ? "split" : box.w > box.W + 1 || box.h > box.H + 1 ? "pan" : tab === "crop" ? "crop" : "none", x, y, z: { ...zoom }, c: { ...st.c }, s: split, mv: false, t: Date.now() };
  if (g0.k !== "split") ht = setTimeout(() => { if (g0 && !g0.mv && pts.size === 1) { hold = true; g0.k = "hold"; draw(); } }, 220);
});
stage.addEventListener("pointermove", e => {
  if (!pts.has(e.pointerId) || !g0) return; pts.set(e.pointerId, rel(e)); const [x, y] = rel(e); if (g0.k === "ink") return inkTo(x, y);
  if (g0.k === "pinch" && pts.size === 2) { const [a, b] = [...pts.values()], s = clamp(g0.z.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, g0.d), Z0, zmax()), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = s / g0.z.s; zoom = { s, x: (g0.z.x - g0.m[0] + box.W / 2) * q + m[0] - box.W / 2, y: (g0.z.y - g0.m[1] + box.H / 2) * q + m[1] - box.H / 2 }; fit(); return; }
  const dx = x - g0.x, dy = y - g0.y; if (!g0.mv && Math.hypot(dx, dy) < 6) return; g0.mv = true; if (g0.k !== "hold") clearTimeout(ht);
  if (g0.k === "split") { split = clamp(g0.s + dx / box.w, .01, .99); draw(); } else if (g0.k === "pan") { zoom.x = g0.z.x + dx; zoom.y = g0.z.y + dy; fit(); }
  else if (g0.k === "crop") { const g = geo(), k = g.w / box.w; st.c.x = g.sx > .5 ? clamp(g0.c.x - dx * k / g.sx, -1, 1) : 0; st.c.y = g.sy > .5 ? clamp(g0.c.y - dy * k / g.sy, -1, 1) : 0; rebase(); }
});
const up = e => {
  if (!pts.delete(e.pointerId)) return; clearTimeout(ht); const g = g0, [x, y] = rel(e); if (hold) { hold = false; draw(); } if (g?.k === "ink") { g0 = null; return inkEnd(e.type === "pointerup"); }
  if (g?.k === "crop" && g.mv) commit();
  if (g && !g.mv && g.k !== "pinch" && g.k !== "hold" && e.type === "pointerup") { const n = Date.now(); if (n - tap < 320) { tap = 0; if (Math.abs(zoom.s - 1) > .01) zoomTo("fit"); else zoomAt(2.5, x, y); } else tap = n; }
  // chụm xong mới nhấc một ngón: ngón còn lại kéo tiếp từ chỗ đang đứng
  const f = pts.size === 1 && g?.k === "pinch" && (box.w > box.W + 1 || box.h > box.H + 1) ? [...pts.values()][0] : null;
  g0 = f ? { k: "pan", x: f[0], y: f[1], z: { ...zoom }, c: { ...st.c }, s: split, mv: true, t: Date.now() } : null; if (!pts.size) hdOff();
};
stage.addEventListener("pointerup", up); stage.addEventListener("pointercancel", up);
stage.addEventListener("wheel", e => { if (!S) return; e.preventDefault(); zoomAt(zoom.s * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 16 : 1), -80, 80) * (e.ctrlKey ? .012 : .004)), ...rel(e)); }, { passive: false });
document.addEventListener("gesturestart", e => e.preventDefault());

// ——— Lưu: dựng từng ô để không quá bộ nhớ iPhone ———
/// Nối các dải JPG thành một tệp. Safari đặt mốc nối lại sau mỗi hàng ô nên dữ liệu các dải ghép thẳng được, không nén lại lần hai. Trình duyệt nén kiểu khác thì trả null.
async function joinJpeg(parts, w, h) {
  let head = null; const scans = [];
  for (const b of parts) {
    if (!b) return null; const u = new Uint8Array(await b.arrayBuffer()), seg = []; let p = 2, end = 0, step = 0, hs = 0;
    while (p + 4 < u.length && u[p] === 255) {
      const m = u[p + 1], n = 2 + (u[p + 2] << 8 | u[p + 3]), s = u.slice(p, p + n); p += n;
      if (m === 0xC0) { hs = s[11] >> 4; s[5] = h >> 8; s[6] = h & 255; } else if (m > 0xC0 && m < 0xD0 && m !== 0xC4) return null; else if (m === 0xDD) step = s[4] << 8 | s[5];
      if (m < 0xE0) seg.push(...s); if (m === 0xDA) { end = p; break; }
    }
    if (!end || !hs || step !== Math.ceil(w / (8 * hs)) || u[u.length - 2] !== 255 || u[u.length - 1] !== 0xD9) return null;
    if (!head) head = seg; else if (seg.length !== head.length || seg.some((v, i) => v !== head[i])) return null;
    if (scans.length) scans.push(new Uint8Array([255, 0xD7])); scans.push(u.subarray(end, u.length - 2));
  }
  const jfif = [255, 0xE0, 0, 16, 74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
  return new Blob([new Uint8Array([255, 0xD8]), exif || new Uint8Array(jfif), new Uint8Array(head), ...scans, new Uint8Array([255, 0xD9])], { type: "image/jpeg" });
}
/// Lưu đủ cỡ theo dải 1024 hàng: khỏi cần khung thứ hai to bằng cả ảnh, nhẹ bộ nhớ và nhanh hơn nhiều.
let joinOk = true;      // Chrome nén mỗi dải một bảng mã riêng nên không ghép được: thử một lần rồi thôi, lần sau khỏi mất thời gian
async function exportImage(join = joinOk, px = mpx()) {
  const g = geo(st.c, false), q = Math.min(1, Math.sqrt(px / (g.w * g.h))), w = Math.max(1, Math.round(g.w * q)), h = Math.max(1, Math.round(g.h * q)), a = final(), cpu = { willReadFrequently: true },
    M = Math.max(Math.ceil((a.glow > 0 ? 66 : a.clarity || ktSoft(a) ? 50 : 12) * Math.max(w, h) / 1200) + 8, lopPad(a.ly, Math.max(w, h))), T = M > 200 ? 1024 : 2048, H = join ? 1024 : h, t = canvas(1, 1), parts = []; let low = null;
  if (a.ly?.some(l => lopXa(l, Math.max(w, h)))) { const k = Math.min(1, 1400 / Math.max(g.w, g.h)); low = canvas(Math.max(1, Math.round(g.w * k)), Math.max(1, Math.round(g.h * k))); paint(low.getContext("2d"), g, low.width / g.w, 0, 0); }
  for (let y = 0; y < h; y += H) {
    const sh = Math.min(H, h - y), O = canvas(w, sh), ox = O.getContext("2d", cpu), got = [];
    for (let v = y; v < y + sh; v += 1024) {
      for (let x = 0; x < w; x += T) {
        const x0 = Math.max(0, x - M), y0 = Math.max(0, v - M), tw = Math.min(T, w - x), th = Math.min(1024, y + sh - v), x1 = Math.min(w, x + tw + M), y1 = Math.min(h, v + th + M), W = x1 - x0, V = y1 - y0;
        if (t.width !== W || t.height !== V) { t.width = W; t.height = V; } const tx = t.getContext("2d", cpu); paint(tx, g, w / g.w, x0, y0); const id = tx.getImageData(0, 0, W, V); id.gm = t.gm; id.sw = t.sw; id.sh = t.sh; eng.drMap(drMapUse); eng.source(id); eng.render(a, { full: [w, h], org: [x0, h - y1], dr: drAmtOf(), low });
        got.push([x, v - y, eng.read(x - x0, V - (v - y0) - th, tw, th)]);
      }
      for (const [x, d, read] of got.splice(0)) ox.putImageData(await read(), x, d);
    }
    await parts[parts.length - 1]; parts.push(new Promise(r => O.toBlob(b => { O.width = O.height = 0; r(b); }, "image/jpeg", .95)));
    if (join && !y && h > H && !(await joinJpeg([await parts[0]], w, h))) { joinOk = false; return exportImage(false, px); }
  }
  t.width = 0; if (low) low.width = 0; const bs = await Promise.all(parts); let b = bs[0];
  if (bs.length > 1) { b = await joinJpeg(bs, w, h); if (!b) { joinOk = false; return exportImage(false, px); } } else { if (!b) throw new Error("toBlob"); if (exif) b = new Blob([b.slice(0, 2), exif, b.slice(2)], { type: "image/jpeg" }); }
  return [b, w, h];
}
/// Lưu đủ cỡ; máy thiếu bộ nhớ thì tự lùi về 16 MP thay vì báo lỗi. Xong là trả khung nhớ các ô lớn.
async function saveImage() { thSet(false); ktFlush(); await drXong(); try { return await exportImage(); } catch (e) { if (mpx() <= SAFEPX || eng.gl.isContextLost()) throw e; console.error(e); eng.free(); return await exportImage(joinOk, SAFEPX); } finally { eng.free(); thFree(false); } }
let outFile = null, outUrl = "";
$("#save").onclick = async () => {
  if (busy || opening || !S) return; busy = $("#app").inert = true; hdFree(); $("#view").style.visibility = "hidden"; toast("Đang lưu ảnh đủ nét…"); clearTimeout(toast.t);
  try {
    await new Promise(r => setTimeout(r, 30)); const [b, w, h] = await saveImage(); outFile = new File([b], fname + "_Fujix.jpg", { type: "image/jpeg" }); URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(b); $("#oimg").src = outUrl; $("#toast").classList.remove("on");
    const can = navigator.canShare?.({ files: [outFile] }); $("#oshare").textContent = L(can ? "Lưu vào Ảnh" : "Tải ảnh về"); $("#otx").textContent = `${w} × ${h} · ${(b.size / 1e6).toFixed(1)} MB` + (can ? L(". Bấm nút rồi chọn “Lưu hình ảnh”.") : ""); $("#out").hidden = false;
  } catch (e) { console.error(e); toast("Chưa lưu được, bạn thử lại"); }
  $("#view").style.visibility = ""; busy = $("#app").inert = false; rebase(); setMP(store.get("mp", 0));
};
$("#oshare").onclick = async () => { if (navigator.canShare?.({ files: [outFile] })) { try { await navigator.share({ files: [outFile] }); $("#out").hidden = true; } catch (e) { if (e.name !== "AbortError") toast("Nhấn giữ ảnh để lưu"); } } else { const a = el("a"); a.href = outUrl; a.download = outFile.name; a.click(); } };
$("#oclose").onclick = () => { $("#out").hidden = true; };

// ——— Nhớ ảnh đang chỉnh trên máy ———
const dbM = new Map();      // Safari duyệt riêng tư không cho cất ảnh vào kho: giữ tạm trong bộ nhớ tới khi đóng trang
function db(op, val, key = "cur") {
  if (op === "get" && dbM.has(key)) return Promise.resolve(dbM.get(key)); if (op !== "get") dbM.delete(key);
  return new Promise((ok, no) => {
    let done = false; const fin = (fn, v) => { if (done) return; done = true; clearTimeout(tm); fn(v); }, tm = setTimeout(() => fin(no, Error("timeout")), 10000);
    const r = indexedDB.open("fujix", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onerror = () => fin(no, r.error); r.onblocked = () => fin(no, Error("blocked"));
    r.onsuccess = () => { let e = null; const d = r.result, x = v => { try { d.close(); } catch { } fin(no, e || v || Error("kho")); }; if (done) { try { d.close(); } catch { } return; } try { const t = d.transaction("f", op === "get" ? "readonly" : "readwrite"), s = t.objectStore("f"), q = op === "put" ? s.put(val, key) : op === "del" ? s.delete(key) : s.get(key); q.onerror = () => { e = q.error; }; t.oncomplete = () => { try { d.close(); } catch { } fin(ok, q.result); }; t.onerror = t.onabort = () => x(t.error); } catch (v) { x(v); } };
  }).catch(e => { if (op !== "get" && e?.name !== "QuotaExceededError") { if (op === "put") dbM.set(key, val); return key; } throw e; });
}
const file = $("#file"), openPicker = inp => { const t = inp && typeof inp.click === "function" ? inp : file; try { if (typeof hdFree === "function") hdFree(); if (SM) { SM.width = SM.height = 0; SM = null; } } catch { } t.click(); };
$("#pick").onclick = () => openPicker(); file.onchange = async () => { const fs = Array.from(file.files || []); if (!fs.length) return; try { if (typeof TV !== "undefined" && TV.importFiles) await TV.importFiles(fs); else await openFile(fs[0]); } finally { file.value = ""; } };
$("#undo").onclick = () => go(-1); $("#redo").onclick = () => go(1); $("#cmp").onclick = () => { cmp = !cmp; split = .5; btns(); draw(); };
$("#reset").onclick = () => { const c = JSON.stringify(st.c); st = fresh(); if (syncPatches() | c !== JSON.stringify(st.c)) { zoom = { s: 1, x: 0, y: 0 }; rebase(); } draw(); LEARN.wiped(); commit(); panel(); toast("Đã về ảnh gốc, bấm ↶ để lấy lại"); };
addEventListener("dragover", e => e.preventDefault()); addEventListener("drop", e => { e.preventDefault(); const a = [...e.dataTransfer.files], v = a.filter(VD.is); if (v.length) VD.open(v, VD.on); else if (a.length > 1 && typeof TV !== "undefined" && TV.importFiles) TV.importFiles(a); else if (a[0]) openFile(a[0]); });
addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "z") { e.preventDefault(); go(e.shiftKey ? 1 : -1); } });
new ResizeObserver(() => fit()).observe(stage);

function start() {
  try { eng = new Engine($("#view")); te = new Engine(canvas(TH, TH)); } catch (e) { console.error(e); $("#empty p").textContent = L("Trình duyệt này chưa hỗ trợ. Bạn mở bằng Safari bản mới nhé."); $("#pick").hidden = true; return; }
  $("#view").addEventListener("webglcontextlost", e => { e.preventDefault(); }); $("#view").addEventListener("webglcontextrestored", () => location.reload());
  btns(); if (typeof TV !== "undefined") TV.init();
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => { });
}
// ——— Menu và ngôn ngữ ———
function applyLang() {
  document.documentElement.lang = en ? "en" : "vi"; $("#sw").checked = en;
  for (const e of document.querySelectorAll("[data-l]")) e.textContent = L(e.dataset.l ||= e.textContent);
  for (const e of document.querySelectorAll("[data-la]")) e.setAttribute("aria-label", L(e.dataset.la));
  if (S) panel(true); gchatLang();
}
const menu = o => { $("#mn").hidden = !o; $("#menu").setAttribute("aria-expanded", o); };
$("#menu").onclick = () => menu($("#mn").hidden); $("#mp").value = store.get("mp", 0); $("#mp").onchange = e => { menu(false); setMP(+e.target.value); }; $("#mopen").onclick = () => { menu(false); openPicker(); };
$("#sw").onchange = e => { en = e.target.checked; try { localStorage.setItem("fujix.lang", en ? "en" : "vi"); } catch { } applyLang(); };
document.addEventListener("pointerdown", e => { if (!$("#mn").hidden && !e.target.closest("#mn,#menu")) menu(false); });
// ——— Khung chat Gemini ———
I.spark = I.fx; $("#gb").innerHTML = ic("spark"); $("#gx").innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'; $("#gs").innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>'; $("#gp").innerHTML = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const QUICK = ["Tự làm đẹp theo cảnh", "Da trong, tự nhiên", "Dịu màu", "Hàn ấm", "Bớt ám màu", "Giống phim Kodak", "Trong trẻo kiểu Nhật", "Cứu ảnh tối", "Sáng mà không cháy", "Trời xanh hơn", "Màu điện ảnh", "Xoá dây điện", "Xoá người phía sau", "Xoá rác dưới đất", "Xoá biển, chữ thừa"];
function gshow(o) { gopen = o; $("#panel").classList.toggle("chat", o); $("#gm").hidden = !o; btns(); if (!o) $("#gi").blur(); requestAnimationFrame(fit); }
function gsay(cls, text, sub) { const e = el("div", cls); e.textContent = text; if (sub) { const s = el("small"); s.textContent = sub; e.append(s); } $("#gl").append(e); $("#gl").hidden = false; $("#gl").scrollTop = 1e6; return e; }
function gchatReset() { gpast = []; gref = null; $("#gl").innerHTML = ""; $("#gl").hidden = true; $("#gr").hidden = true; }
function gchatLang() {
  $("#gi").placeholder = L("Bạn muốn chỉnh gì?"); $("#gin").placeholder = L("Dán khoá Gemini"); $("#mgem").textContent = L(G.key ? "Gemini: đã kết nối" : "Kết nối Gemini"); $("#gq").innerHTML = "";
  for (const q of QUICK) { const b = el("button", "chip"); b.textContent = L(q); b.onclick = () => gsend(L(q)); $("#gq").append(b); }
}
$("#gb").onclick = () => { gshow(true); if (!G.key && !$("#gl").childElementCount) gsay("ai", L("Chưa nối Gemini: đang chỉnh bằng kỹ năng có sẵn trong máy")).onclick = () => gkey(true); }; $("#gx").onclick = () => gshow(false);
$("#gf").onsubmit = e => { e.preventDefault(); const t = $("#gi").value.trim(); if (t || gref) { if (gsend(t || L("Khớp màu theo ảnh mẫu"))) $("#gi").value = ""; } };
$("#gp").onclick = () => $("#gfile").click(); $("#gfile").onchange = async () => {
  const f = $("#gfile").files[0]; $("#gfile").value = ""; if (!f) return; const u = URL.createObjectURL(f), i = new Image(); i.src = u;
  try { await i.decode(); const k = Math.min(1, 768 / Math.max(i.naturalWidth, i.naturalHeight)), c = canvas(Math.round(i.naturalWidth * k), Math.round(i.naturalHeight * k)); c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); gref = b64(c); $("#gr").src = "data:image/jpeg;base64," + gref; $("#gr").hidden = false; } catch { toast("Không mở được ảnh này"); } URL.revokeObjectURL(u);
};
$("#gr").onclick = () => { gref = null; $("#gr").hidden = true; };
function gsend(ask) {
  if (gbusy || !S) return false; let mine = true;
  if (!gref && !lwhy(Ask(ask))) {      // hai kỹ thuật từ clip nằm trong máy: chỉ nói về chúng thì làm ngay; có tắt hay bớt kèm việc khác thì làm phần đó trước, còn lại mới gửi đi
    const r = lkt(ask, st.u.kt), on = st.u.kt || {}; if (r.any && (lbare(r.rest) || r.kept || Object.keys(r.on).some(k => !r.on[k] || on[k]))) {
      gsay("me", ask); if (lbare(r.rest) || !G.key || !navigator.onLine) { glocal(ask, ""); return true; }
      const [s, say, mild] = lktDo(st, r); if (JSON.stringify(s) !== JSON.stringify(st)) { st = s; draw(); LEARN.skip(); commit(); panel(true); } if (say) gsay("ai", say + "."); mine = false; ask = r.rest.replace(/^[\s,;.]+|[\s,;]+$/g, "").replace(/(\s*,\s*)+/g, ", ") + (mild ? ", " + L("bớt màu") : "");
    }
  }
  if (!G.key || !navigator.onLine) { if (gref) { const i = new Image(), r = gref; gref = null; $("#gr").hidden = true; gsay("me", ask); i.src = "data:image/jpeg;base64," + r; i.decode().then(() => gsay("ai", L(ktMatchTo(ktRef(i)) ? "Đã khớp theo ảnh mẫu bằng kỹ năng trong máy." : "Không mở được ảnh này"))).catch(() => toast("Không mở được ảnh này")); return true; } gsay("me", ask); glocal(ask, L(G.key ? "Không có mạng, làm bằng kỹ năng trong máy" : "Chưa kết nối Gemini, làm bằng kỹ năng trong máy")); return true; }
  const ref = gref, g = gen; gref = null; $("#gr").hidden = true; gbusy = true; $("#gs").disabled = true; $("#gb").classList.add("work"); if (mine) gsay("me", ask); const w = gsay("ai wait", L("Gemini đang xem ảnh…")), say = t => { w.textContent = t; };
  (async () => {
    const before = copy(st), jpg = gsnap(before, 1024); const p = await G.ask(gprompt(ask, before, gpast.slice(-4), ref), ref ? [jpg, ref] : [jpg]); if (g !== gen) return;
    let reply = String(p.reply || ""), s = gguard(ktFit(gapply(p, before), before), before), moved = JSON.stringify(s) !== JSON.stringify(before);
    const use = n => { const c = st.c, er = st.er; st = copy(n); st.c = c; st.er = er; draw(); };
    if (moved) {
      use(s); say(L("Gemini đang xem lại kết quả…"));
      try { const c = await G.ask(gcheck(ask, s), [gsnap(before, 768), gsnap(s, 768)]); if (g !== gen) return; if (c && c.ok === false) { delete c.look; const n = gguard(gapply(c, s), before); if (JSON.stringify(n) !== JSON.stringify(s)) { s = n; use(s); if (c.reply) reply += (reply ? " " : "") + c.reply; } } } catch (e) { console.warn(e.message); }
    }
    const sub = moved ? gchanges(before, s) : ""; if (typeof p.remove === "string" && p.remove.trim()) { const n = await gerase(p.remove.trim(), say); if (g !== gen) return; if (n) { rebase(); } reply = (moved && reply ? reply + " " : "") + L(n ? "Đã xoá xong. Bấm ↶ nếu chưa ưng." : "Không thấy vật cần xoá trong ảnh."); }
    if (moved) LEARN.graded(p, before); commit(); panel(true); for (const d of (Array.isArray(p.do) ? p.do : []).slice(0, 6)) gdo(d); w.remove(); gsay("ai", reply || L("Xong"), sub); gpast.push(ask);
  })().catch(e => { w.remove(); LEARN.sent = null; if (g === gen && lcovers(e) && !ref) { LEARN.skip(); commit(); glocal(ask, e.message); } else if (g === gen) { LEARN.skip(); commit(); panel(true); const m = gsay("ai err", e.message || L("Chưa làm được, bạn thử lại")); if (e.key) m.onclick = () => gkey(true); } }).finally(() => { LEARN.sent = null; gbusy = false; $("#gs").disabled = false; $("#gb").classList.remove("work"); });
  return true;
}
let gtone = null;                      // các lời "đưa về một kiểu" gần nhất: hỏi lại hay hỏi xen kẽ đều tính lại từ ảnh trước đó, không cộng dồn
const gkeyOf = s => JSON.stringify([s.u, fkey(s), s.str]);
function glocal(ask, why) {            // chỉnh ngay trên máy, không gửi ảnh đi đâu
  LEARN.sent = null;
  try {
    const a = copy(st), goal = ltarget(ask), on = goal && gtone && gtone.out === gkeyOf(a), before = on ? copy(gtone.before) : a, parts = on ? { ...gtone.parts } : {}; let s = before, say = "", todo = [];
    if (goal) { parts[goal] = ask; for (const k of ["tone", "skin"]) if (parts[k]) { const r = lrun(parts[k], s); s = r[0]; if (k === goal) [, say, todo] = r; } gtone = { before: copy(before), parts, out: gkeyOf(s) }; }
    else { [s, say, todo] = lrun(ask, a); gtone = null; }
    if (on && gkeyOf(s) === gkeyOf(a)) { panel(true); gsay("ai", L("Ảnh đã đúng kiểu này rồi."), why); gpast.push(ask); return; }
    const c = st.c, er = st.er, moved = JSON.stringify(s.u) !== JSON.stringify(a.u) || s.look !== a.look; if (moved) { st = copy(s); st.c = c; st.er = er; LEARN.use("local"); draw(); commit(); } panel(true); for (const d of todo) gdo(d); gsay("ai", say, [moved ? gchanges(a, s).split(" · ").filter(x => !say.includes(x)).join(" · ") : "", why].filter(Boolean).join(" · ")); gpast.push(ask); }
  catch (e) { console.error(e); gsay("ai err", L("Chưa làm được, bạn thử lại")); }
}
function gdo(d) {
  const R = { original: 0, "1:1": 1, "4:5": 4 / 5, "3:4": 3 / 4, "2:3": 2 / 3, "9:16": 9 / 16, "3:2": 3 / 2, "4:3": 4 / 3, "16:9": 16 / 9 }, z = () => Object.assign(st.c, { x: 0, y: 0 });
  switch (d?.do) {
    case "crop": if (d.ratio in R) { st.c.r = R[d.ratio]; z(); crop(); } break; case "straighten": if (num(d.deg) != null) { st.c.ang = clamp(num(d.deg), -15, 15); crop(); } break;
    case "rotate": st.c.rot = (st.c.rot + 1) % 4; if (st.c.r) st.c.r = 1 / st.c.r; z(); crop(); break; case "flip": st.c.flip ^= 1; st.c.ang = -st.c.ang || 0; z(); crop(); break;
    case "original": $("#reset").click(); break; case "undo": go(-1); break; case "redo": go(1); break; case "compare": cmp = d.on !== false; split = .5; btns(); draw(); break;
    case "favorite": if (st.look) { fav.add(st.look); store.set("fav", [...fav]); } break; case "save": $("#save").click(); break; case "lang": if ((d.to !== "vi") !== en) $("#sw").click(); break;
    case "calm": ktSet("ruc", true); break; case "upright": thAuto(true); break; case "korean": ktSet("han", true); break; case "remember": if (d.text) store.set("gnote", [...store.get("gnote", []), String(d.text).slice(0, 120)].slice(-20)); break;
  }
  panel(true);
}
// ——— Khoá Gemini ———
function gkey(o) { const k = G.key; $("#gk").hidden = !o; if (!o) return; menu(false); $("#gin").value = ""; $("#gerr").textContent = ""; $("#gin").hidden = $("#gok").hidden = $("#gget").hidden = $("#gone").hidden = !!k; $("#goff").hidden = !k; const u = G.used(); $("#guse").textContent = k ? (en ? `Connected. ${u[0]} requests today, ${u[1]} this month on this device.` : `Đã kết nối. Hôm nay ${u[0]} lượt, tháng này ${u[1]} lượt trên máy này.`) : ""; $("#guse").hidden = !k; }
$("#mgem").onclick = () => gkey(true); $("#gkx").onclick = () => gkey(false);
$("#gkf").onsubmit = async e => {
  e.preventDefault(); const v = $("#gin").value.trim(); if (!v) return; $("#gok").disabled = true; $("#gerr").textContent = L("Đang thử khoá…"); G.key = v; const [s] = await G.call("models?pageSize=1", null, 20000); $("#gok").disabled = false;
  if (s === 200) { gkey(false); gchatLang(); toast("Đã kết nối Gemini"); if (S) gshow(true); } else { G.key = ""; $("#gerr").textContent = L(s === 0 || s === 504 ? "Không có mạng" : "Khoá Gemini không hợp lệ"); }
};
$("#goff").onclick = () => { G.key = ""; gkey(true); gchatLang(); };
// Bàn phím iPhone che nửa dưới: thu khung app theo phần màn hình còn thấy
const vv = window.visualViewport; if (vv) { const f = () => { const o = innerHeight - vv.height > 120 && vv.scale < 1.01, a = $("#app"); document.body.classList.toggle("kb", o); a.style.top = o ? vv.offsetTop + "px" : ""; a.style.bottom = o ? "auto" : ""; a.style.height = o ? vv.height + "px" : ""; $("#gl").scrollTop = 1e6; }; vv.addEventListener("resize", f); vv.addEventListener("scroll", f); }

