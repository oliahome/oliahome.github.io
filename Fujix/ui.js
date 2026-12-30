"use strict";
// Khung như app iPhone. Số đo lấy từ EditorView, LookBrowser, HauKyPage, EditPanel của app.
Object.assign(EN, { "Gợi ý chi tiết thừa": "Find clutter", "Bỏ gợi ý": "Dismiss", "Chạm chỗ muốn giữ lại": "Tap a mark to keep it", "Đang tìm chi tiết thừa…": "Looking for clutter…", "Không thấy chi tiết thừa rõ ràng": "No obvious clutter found", "Chỗ này khó, còn lộ thì hoàn tác rồi tô sát vật hơn": "Tricky spot. If it shows, undo and paint closer to the object", "Phân tích ảnh": "Photo analysis", "Phim": "Film", "Nguồn": "Site", "Tông": "Tone", "Cảnh": "Scene", "Tinh chỉnh": "Fine-tune", "Gập lại": "Less", "Cân sáng": "Balance", "Làm trong": "Clear up", "Da tự nhiên": "Natural skin", "Khử mù": "Dehaze", "Khử ám": "Clean cast", "Bỏ hết": "Clear", "Mức áp": "Amount", "Xuất": "Export", "Sáng": "Light", "Màu": "Color", "Chi tiết": "Detail", "Film": "Film", "Đường cong": "Curve", "Đen trắng": "B&W", "Phủ màu": "Tint", "Cân bằng": "Balance", "Trung tính": "Midtones", "Xoá vật": "Erase", "Cỡ cọ": "Brush size", "Tô lên vật muốn xoá rồi nhấc tay.": "Paint over an object, then lift your finger.", "Đang xoá…": "Erasing…", "Vùng tô rộng quá, thử tô nhỏ hơn": "That area is too large, try a smaller stroke", "Ảnh gốc": "Original", "Bản đã lưu": "Saved edit", "Bỏ màu": "No look", "Lịch sử": "History", "Thông tin ảnh": "Photo info", "Xem mọi màu": "All looks", "Bật tắt bộ lọc": "Choose sources", "Toàn màn hình": "Full screen", "Về màn mở ảnh": "Back", "Đặt lại": "Reset", "Xong": "Done", "Tắt": "Off", "Cắt, xoay": "Crop", "Tệp": "File", "Cỡ ảnh": "Photo size", "Máy ảnh": "Camera", "Ống kính": "Lens", "Ngày chụp": "Taken", "Thông số": "Exposure", "Chỉnh tay": "Edits", "Chỉnh nhiều mục": "Edits", "Ảnh đang chỉnh": "Current photo", "Đang tắt": "Off", "Nhóm này trống.": "Nothing here yet." });
Object.assign(I, {
  home: '<path d="M15 4.500L7.500 12l7.500 7.500"/>', full: '<path d="M14 4h6v6M20 4l-6.500 6.500M10 20H4v-6M4 20l6.500-6.500"/>', info: '<path d="M12 10.500V17M12 6.800v.2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
  pal: '<path d="M12 3.500a8.500 8.500 0 100 17c1.500 0 2-1 1.600-2.200-.5-1.400.3-2.300 1.700-2.300h2.200c1.800 0 3-1.200 3-3.200 0-5-3.800-9.300-8.500-9.300z"/><path d="M8 11v.1M11 7.600v.1M15.500 8.600v.1" stroke-width="2.600"/>', tri: '<path d="M12 4.500L20.500 19h-17z"/>',
  film: '<rect x="3" y="4.500" width="18" height="15" rx="2"/><path d="M7.500 4.500v15M16.500 4.500v15M3 9.500h4.500M3 14.500h4.500M16.500 9.500H21M16.500 14.500H21M7.500 12h9"/>', curve: '<circle cx="5.500" cy="6" r="2"/><circle cx="18.500" cy="18" r="2"/><path d="M7.500 6h2.500c5 0 1 12 6.500 12"/>',
  grid: '<rect x="4" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1.500"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1.500"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1.500"/>', list: '<circle cx="6" cy="17" r="2.300"/><path d="M12 7h8M12 17h8M3.800 7l1.700 1.700L8.500 5.500"/>',
  eraser: '<path d="M9.500 19.500l-5-5a1.800 1.800 0 010-2.500L12.500 4a1.800 1.800 0 012.500 0l5 5a1.800 1.800 0 010 2.500l-8 8z"/><path d="M8.500 8l7.500 7.500"/>', rotc: '<path d="M8.500 6v9.500H18M6 8.500h9.500V18"/><path d="M14.500 2.500a7.500 7.500 0 017 7M9.500 21.500a7.500 7.500 0 01-7-7"/>',
  tune: '<path d="M4 7h8M17 7h3M4 17h3M12 17h8"/><circle cx="14.500" cy="7" r="2.300"/><circle cx="9.500" cy="17" r="2.300"/>', up: '<path d="M6 14.500l6-6 6 6"/>', bal: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500l4.300 7.500M20 9.500l-8.700.2M19.300 16.500l-4.600-7.300M12 20.500L7.700 13M4 14.500l8.700-.2M4.700 7.500l4.600 7.300"/>',
  wand: '<path d="M4.500 19.500l10-10M13 8l3 3M18 3v3M16.500 4.500h3M9 4v2M8 5h2M19.500 12.500v2M18.500 13.500h2"/>', face: '<circle cx="12" cy="12" r="8.500"/><path d="M8.500 14.200c2 2.600 5 2.600 7 0M9 9.300v.4M15 9.300v.4"/>', haze: '<path d="M7 13a5 5 0 0110 0M12 4.500V3M5.500 7.500l-1-1M18.500 7.500l1-1M3 13h1.500M19.500 13H21M5 16.500h14M7.500 20h9"/>', pick: '<path d="M4 20l1-3.500 8-8 2.500 2.500-8 8zM11.500 7l5.500 5.500M14.500 8.500l2.300-3a1.900 1.900 0 012.800 2.700l-3 2.400"/>',
});
for (const k of ["home", "full"]) $("#" + k).innerHTML = ic(k); $("#inf").innerHTML = ic("info");

const LRP = [["Sáng", "light"], ["Màu", "pal"], ["Chi tiết", "tri"], ["Film", "film"]], WAYS = [["film", "Phim"], ["set", "Nguồn"], ["tone", "Tông"], ["sub", "Cảnh"], ["fav", ""]];
const ROWS = [[["exposure", "Phơi sáng", -4, 4, .05], ...SL.light.slice(1), ...SL.color, ["mono", "Đen trắng", 0, 1, .01]], [], ["dehaze", "clarity", "texture", "sharpen", "noise", "glow", "vignette"].map(k => SL.fx.find(r => r[0] === k)), ["fade", "grain"].map(k => SL.fx.find(r => r[0] === k))];
const VS = "linear-gradient(90deg,#6b6b6e,#6f8a94 30%,#54a58a 50%,#d8b84a 76%,#e0523f)", TR = { temp: "linear-gradient(90deg,#0a84ff,#6b6b6e 50%,#ffd60a)", tint: "linear-gradient(90deg,#30d158,#6b6b6e 50%,#ff375f)", vibrance: VS, saturation: VS };
const PN = Object.fromEntries(ROWS.flat().map(r => [r[0], r[1]]));
const BLK = [["bal", "Cân sáng", "bal", "cân sáng"], ["clear", "Làm trong", "wand", "làm trong"], ["skin", "Da tự nhiên", "face", "da trong, tự nhiên"], ["haze", "Khử mù", "haze", "khử mờ"], ["cast", "Khử ám", "pick", "khử ám"], ["match"], ["sach"], ["ruc"], ["han"], ["hong"]];
let sel = store.get("sel", "tone:0"), more = store.get("more", true), setOff = new Set(store.get("setoff", [])), lrp = store.get("lrp", 0), zone = 0, gridOn = false, curveOn = false, histOn = store.get("histOn", true), homeGen = -1, brush = store.get("brush", 4);
const isWide = () => matchMedia("(orientation:landscape) and (min-width:560px)").matches, isPad = () => Math.min(innerWidth, innerHeight) >= 600, body = (c, o) => document.body.classList.toggle(c, o);

// ——— Màu theo nhóm ———
const cls = l => CLS.m[l.i] || [-1, -1, "", ""], lname = l => en && l.e || L(l.n);
const inSel = (l, s) => { const [w, k] = s.split(":"), c = cls(l); return w === "fav" ? fav.has(l.i) : !setOff.has(c[1]) && (w === "film" ? c[0] === +k : w === "set" ? c[1] === +k : c[w === "tone" ? 2 : 3].includes(k)); };
const looksOf = s => LOOKS.filter(l => inSel(l, s)), chipsOf = w => w === "fav" ? [] : CLS[w].map((n, i) => [w + ":" + i, n[+en], looksOf(w + ":" + i).length]).filter(c => c[2]);
function seg(items, on, go, dots) { const r = el("div", "seg"); items.forEach(([n, i], k) => { const q = el("button", k === on ? "on" : "", (i ? ic(i) : "") + (n ? `<span>${L(n)}</span>` : "")); q.setAttribute("aria-label", L(n || "Yêu thích")); q.setAttribute("aria-pressed", k === on); if (dots?.[k]) q.append(el("u")); q.onclick = () => go(k); r.append(q); }); return r; }
const ibtn = (i, la, fn, on) => { const q = el("button", "ib" + (on ? " on" : ""), ic(i)); q.setAttribute("aria-label", L(la)); q.onclick = fn; return q; };
const seen = new IntersectionObserver(es => { for (const e of es) { const c = e.target; if (e.isIntersecting) { if (c.dataset.g == gen) continue; c.width = c.height = TH; queue.push([c, c.l, gen]); if (queue.length === 1) requestAnimationFrame(pump); } else if (c.dataset.g) { delete c.dataset.g; c.width = c.height = 1; } } }, { rootMargin: "220px" });      // ô trôi xa thì trả bộ nhớ
let strip = null, stripSig = "";
function buildStrip(ls, grid) {
  const s = el("div", "strip" + (grid ? " g" : "")); s.cells = {};
  for (const l of ls) {
    const e = el("button", "lk"), c = cache(l), n = el("span"); n.textContent = lname(l); e.append(c, n); if (!sel.startsWith("set:")) { const m = el("small"); m.textContent = (CLS.set[cls(l)[1]] || ["", ""])[+en]; e.append(m); } e.append(el("b", "", ic("heart")));
    e.onclick = v => { if (st.look === l.i && v.target.closest("b")) { fav.has(l.i) ? fav.delete(l.i) : fav.add(l.i); store.set("fav", [...fav]); return panel(true); } st.look = st.look === l.i && !st.nl ? "" : l.i; st.str = 1; delete st.nl; ensureFix(); LEARN.use("look", st.look); draw(); commit(); panel(true); };
    c.l = l; seen.unobserve(c); seen.observe(c); s.cells[l.i] = e; s.append(e);
  }
  if (!ls.length) s.append(el("p", "", L(sel === "fav" ? "Chọn một màu rồi bấm ♥ để lưu vào đây." : "Nhóm này trống."))); return s;
}
function finn(b) {
  const way = sel.split(":")[0], grid = gridOn || isWide() && innerHeight >= 480, cs = chipsOf(way), cur = byId[st.look]; if (cs[0] && !cs.some(c => c[0] === sel)) sel = cs[0][0];
  const f = el("div", "fr"), to = s => { sel = s; store.set("sel", s); panel(); };
  f.append(seg(WAYS.map(([k, n]) => k === "fav" ? ["", "heart"] : [n]), WAYS.findIndex(w => w[0] === way), k => { const w = WAYS[k][0]; to(w === "fav" ? w : w === "set" && cur && cls(cur)[1] >= 0 ? "set:" + cls(cur)[1] : w + ":0"); }));
  if (P.cam && !P.jpg) { const q = el("button", "ib rw", "RAW"); q.setAttribute("aria-label", "RAW Conversion"); q.onclick = () => { rxOpen = true; panel(); }; f.append(q); }
  f.append(ibtn("grid", "Xem mọi màu", () => { gridOn = !gridOn; panel(); }, gridOn), ibtn("list", "Bật tắt bộ lọc", pickSets)); b.append(f);
  if (cs.length) { const r = el("div", "row"); for (const [k, n, c] of cs) { const q = el("button", "chip" + (k === sel ? " on" : "")); q.textContent = n; q.append(el("i", "", c)); q.onclick = () => to(k); r.append(q); } b.append(r); setTimeout(() => r.querySelector(".on")?.scrollIntoView({ block: "nearest", inline: "center" })); }
  const ls = looksOf(sel); if (cur && cur !== RAWL && !ls.includes(cur)) ls.unshift(cur);
  const sig = [sel, gen, en, grid, [...setOff], ls[0]?.i, ls.length].join(); if (sig !== stripSig) { strip = buildStrip(ls, grid); stripSig = sig; } b.append(strip);
  for (const id in strip.cells) { const e = strip.cells[id], on = st.look === id && !st.nl; e.classList.toggle("on", on); e.classList.toggle("fv", fav.has(id)); e.setAttribute("aria-pressed", on); }
  if (gridOn && !isWide() && !isPad()) return;
  if (cur) b.append(slider("Mức áp", () => st.str, v => { st.str = v; LEARN.drag("str"); draw(); }, 0, 1.5, .01, null, v => Math.round(v * 100) + "%"));
  blocks(b);
}
/// Khối nút kỹ thuật: bấm lần nữa thì bỏ đúng phần nút đó đã thêm.
const bshift = (u, d, k) => { for (const n in d.s) u[n] += d.s[n] * k; for (const [i, j, v] of d.h) u.hsl[i][j] += v * k; };
function bdiff(a, b) { const s = {}, h = []; for (const k of SCALARS) if (Math.abs(b[k] - a[k]) > .004) s[k] = b[k] - a[k]; for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) if (b.hsl[i][j] !== a.hsl[i][j]) h.push([i, j, b.hsl[i][j] - a.hsl[i][j]]); return Object.keys(s).length || h.length ? { s, h } : null; }
function bdone(n) { delete st.nu; if (st.bk && !Object.keys(st.bk).length) delete st.bk; if (st.u.kt) ktAgain(st); stepName = n; draw(); LEARN.skip(); commit(); panel(true); }
function bpress([id, n, , ask]) {
  if (st.bk?.[id]) { bshift(st.u, st.bk[id], -1); if ("dr0" in st.bk[id]) st.dr = st.bk[id].dr0; delete st.bk[id]; return bdone(n); }
  const r = lrun(ask, copy(st)), d = bdiff(st.u, r[0].u), drCh = !VD.on && r[0].dr !== st.dr; if (!d && !drCh) return toast(String(r[1])); const rec = d || { s: {}, h: [] }; if (drCh) { rec.dr0 = st.dr; st.dr = r[0].dr; } bshift(st.u, rec, 1); (st.bk ||= {})[id] = rec; bdone(n);
}
function blocks(b) {
  const bk = st.bk || {}, kt = st.u.kt || {}, any = st.bk || st.u.kt, N = isWide() ? 4 : 6, it = [[more ? "Gập lại" : "Tinh chỉnh", ic(more ? "up" : "tune"), 0, () => { more = !more; store.set("more", more); panel(true); }]];
  for (const x of more ? BLK : BLK.slice(0, N - 1)) { const [k] = x; it.push(x[1] ? [x[1], ic(x[2]), bk[k], () => bpress(x)] : [KTS[k][0], svg(KTS[k][2]), kt[k], () => { stepName = KTS[k][0]; ktSet(k, !kt[k]); }]); }
  if (more) it.push(["Bỏ hết", ic("undo"), 0, () => { for (const k in st.bk) bshift(st.u, st.bk[k], -1); delete st.bk; delete st.u.kt; bdone("Bỏ hết"); }, !any]);
  const g = el("div", "bl"); for (let i = 0; i < it.length; i += N) { const r = el("div", N < 6 ? "br w4" : "br"); for (const [n, h, on, fn, off] of it.slice(i, i + N)) { const q = el("button", on ? "on" : "", h + `<span>${L(n)}</span>`); q.disabled = !!off; q.setAttribute("aria-pressed", !!on); q.onclick = fn; r.append(q); } g.append(r); } b.append(g);
  if (!more) return; for (const n in KTS) if (ktLive(n)) b.append(ktSlide(n));
  const a = el("div", "bl"), r = el("div", "br one"), q = el("button", "", ic("spark") + `<span>${L("Phân tích ảnh")}</span>`); q.onclick = () => $("#manl").click(); r.append(q); a.append(r); b.append(a);
  const l = byId[st.look]; if (l?.l) { const i = el("div"); i.id = "info"; i.textContent = rxOf(l) ? rxLine(rxOf(l)) : l.l; b.append(i); }
}
// ——— Lr ———
const drRow = () => {
  const r = slider("Dải sáng", () => st.dr == null ? (drMap ? drAuto(drMap) : 0) : st.dr, v => { st.dr = v; delete st.nu; drSyncP(); ensureFix(); draw(); }, 0, 100, 1, null, v => st.dr == null ? "Auto " + Math.round(drMap ? drAuto(drMap) : 0) : Math.round(v));
  r.classList.add("dr");
  r.ondblclick = () => { st.dr = null; dragging = false; drSyncP(); ensureFix(); draw(); commit(); panel(true); };
  return r;
};
const bar1 = (n, get, set, ...x) => slider(n, get, v => { set(v); delete st.nu; draw(); }, ...x), uRow = ([k, n, mn, mx, s, t]) => bar1(n, () => st.u[k], v => { st.u[k] = v; LEARN.drag(k); }, mn, mx, s, TR[k] || t);
function lr(b) {
  const u = st.u, any = r => r.some(x => Math.abs(u[x[0]]) > .004), f = el("div", "fr"), G = ["gs", "gm", "gh"];
  f.append(seg(LRP, lrp, k => { lrp = k; store.set("lrp", k); panel(); }, [any(ROWS[0]), u.hsl.some(h => h.some(Boolean)) || G.some(k => u[k][1]), any(ROWS[2]), any(ROWS[3])]), ibtn("curve", "Đường cong", () => { curveOn = true; panel(); }, !!(u.cv || u.cv3))); b.append(f);
  const w = el("div", "ls"); b.append(w); if (lrp !== 1) { for (const r of ROWS[lrp]) { if (!lrp && r[0] === "highlights" && !VD.on) w.append(drRow()); w.append(r[0] === "temp" || r[0] === "tint" ? wbRow(uRow(r), r[0]) : uRow(r)); } return; }
  const d = el("div", "dots"); HN.forEach((n, i) => { const x = el("button", i === band ? "on" : "", `<b style="background:${HC[i]}"></b>`); x.setAttribute("aria-label", L(n)); x.onclick = () => { band = i; panel(true); }; d.append(x); }); w.append(d);
  const c = HC[band], tr = [`linear-gradient(90deg,${HC[(band + 7) % 8]},${c},${HC[(band + 1) % 8]})`, `linear-gradient(90deg,#77777b,${c})`, `linear-gradient(90deg,#222,${c},#eee)`]; ["Sắc màu", "Độ đậm", "Độ sáng"].forEach((n, j) => w.append(bar1(n, () => st.u.hsl[band][j], v => { st.u.hsl[band][j] = v; }, -100, 100, 1, tr[j])));
  const z = G[zone]; w.append(gradeRow(), seg([["Vùng tối"], ["Trung tính"], ["Vùng sáng"]], zone, k => { zone = k; panel(true); }, G.map(k => u[k][1])));
  w.append(bar1("Phủ màu", () => st.u[z][0], v => { st.u[z][0] = v; }, 0, 360, 1, "linear-gradient(90deg,red,#ff0,#0c0,#0cc,#33f,#c0c,red)"), bar1("Độ đậm", () => st.u[z][1], v => { st.u[z][1] = v; }, 0, 100), bar1("Cân bằng", () => st.u.gradeBalance, v => { st.u.gradeBalance = v; }), gradeNote(z));
}
// ——— Đường cong vẽ đè lên ảnh ———
const cvS = $("#cv"), cvP = () => st.u.cv || [[0, 0], [1, 1]]; let cvD = -1;
function curveDraw() {
  cvS.toggleAttribute("hidden", !curveOn || !S || hold); if (!curveOn || !S) { pbL.hidden = true; return; } const m = 14, x0 = Math.max(0, box.x) + m, y0 = Math.max(0, box.y) + m, w = Math.min(box.w, box.W) - m * 2, h = Math.min(box.h, box.H) - m * 2, P0 = cvP(), T = curveLUT(P0), X = v => (v * w).toFixed(1), Y = v => ((1 - v) * h).toFixed(1);
  Object.assign(cvS.style, { left: x0 + "px", top: y0 + "px", width: w + "px", height: h + "px" }); let g = ""; for (let i = 0; i < 5; i++) g += `M${X(i / 4)} 0V${h}M0 ${Y(i / 4)}H${w}`; let p = ""; for (let i = 0; i <= 64; i++) p += (i ? "L" : "M") + X(i / 64) + " " + Y(T[i * 4]);
  cvS.innerHTML = `<path d="${g}" stroke="#fff5" stroke-width=".6"/><path d="M0 ${h}L${w} 0" stroke="#fff5"/><path d="${p}" stroke="#0009" stroke-width="4"/><path d="${p}" stroke="#fff" stroke-width="2"/>` + P0.map((q, i) => `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="7.500" fill="${i === cvD ? "#fff" : "#0006"}" stroke="#fff" stroke-width="2"/>`).join("") + pbSvg(w, h, x0, y0, T);
}
cvS.onpointerdown = e => {
  e.stopPropagation(); cvS.setPointerCapture(e.pointerId); if (pbOn) return pbDown(e); const r = cvS.getBoundingClientRect(), at = v => [clamp((v.clientX - r.left) / r.width), clamp(1 - (v.clientY - r.top) / r.height)]; let p = cvP().map(q => q.slice()), d = -1, mv = false;
  p.forEach((q, i) => { const t = Math.hypot(q[0] * r.width - (e.clientX - r.left), (1 - q[1]) * r.height - (e.clientY - r.top)); if (t < 28 && (d < 0 || t < d)) { d = t; cvD = i; } }); if (d < 0) { const q = at(e), z = p[p.length - 1][0]; if (Math.abs(q[0] - p[0][0]) < .01) q[0] = p[0][0] + .01; else if (Math.abs(q[0] - z) < .01) q[0] = z - .01;
    if (p.some(o => Math.abs(o[0] - q[0]) < .0099)) { cvS.onpointermove = cvS.onpointerup = cvS.onpointercancel = null; cvD = -1; return; }      // ngay trên hay dưới một điểm có sẵn: không thêm, hai điểm trùng chỗ làm hỏng đường cong
    p.push(q); p.sort((a, b) => a[0] - b[0]); cvD = p.indexOf(q); mv = true; }
  const put = () => { st.u.cv = p; st.u.cvk = "own"; delete st.nu; dragging = true; draw(); curveDraw(); }, i0 = cvD; let di = false; if (mv) put();
  cvS.onpointermove = v => { if (!di && Math.hypot(v.clientX - e.clientX, v.clientY - e.clientY) < 4 || cvD < 0) return; di = mv = true; const n = p.length; if ((v.clientY < r.top - 30 || v.clientY > r.bottom + 30) && cvD && cvD < n - 1) { p.splice(cvD, 1); cvD = -1; return put(); } const q = at(v); p[cvD] = [clamp(q[0], cvD ? p[cvD - 1][0] + .01 : 0, cvD < n - 1 ? p[cvD + 1][0] - .01 : 1), q[1]]; put(); };
  cvS.onpointerup = cvS.onpointercancel = v => { cvS.onpointermove = null; cvD = -1; dragging = false; if (di || v?.type === "pointercancel") cvT = null; else if (cvTwice(e)) return cvBack(p, i0); if (mv) { if (p.length === 2 && p[0][0] + p[0][1] === 0 && p[1][0] + p[1][1] === 2 && !st.u.cv3) setCurve(""); stepName = "Đường cong"; draw(); commit(); panel(true); } else curveDraw(); };
};
/// Nhấp đôi vào điểm: điểm giữa thì bỏ, hai đầu thì về góc; hết điểm thì tắt đường cong.
let cvT = null; const cvTwice = e => { const a = cvT; cvT = { t: e.timeStamp, x: e.clientX, y: e.clientY }; if (!a || e.timeStamp - a.t > 420 || Math.hypot(e.clientX - a.x, e.clientY - a.y) > 28) return false; cvT = null; return true; };
function cvBack(p, i) {
  const n = p.length - 1; if (i <= 0) p[0] = [0, 0]; else if (i >= n) p[n] = [1, 1]; else p.splice(i, 1); stepName = "Đường cong"; delete st.nu;
  if (p.length === 2 && p[0][0] + p[0][1] === 0 && p[1][0] + p[1][1] === 2 && !st.u.cv3) setCurve(""); else { st.u.cv = p; st.u.cvk = "own"; } draw(); commit(); panel(true); curveDraw();
}
function curveBar(b) {
  const w = el("div", "cvb"), r = el("div", "row"); for (const [k, n] of [["", "Tắt"], ["airy", "Trong trẻo"], ["deep", "Đậm khối"], ["mono", "Tương phản đều"]]) { const on = (st.u.cvk || (st.u.cv3 ? "own" : "")) === k, q = el("button", "chip" + (on ? " on" : "") + (k === "mono" ? " cvm" : ""), L(n)); q.setAttribute("aria-pressed", on); q.onclick = () => { stepName = "Đường cong"; delete st.nu; setCurve(k); panel(true); }; r.append(q); }
  const d = el("button", "chip ok", L("Xong")); d.onclick = () => { curveOn = false; pb = null; panel(); }; w.append(r, Object.assign(ibtn("dot", "Chấm trên ảnh", () => { pbOn = !pbOn; pb = null; panel(true); curveDraw(); }, pbOn), { className: "ib pbb" + (pbOn ? " on" : "") }), d); b.append(w);
}
// ——— Cắt, xoá vật ———
function cropP(b) {
  if (thOn && thGen === gen) return thPanel(b);
  const set = (f, n) => { f(); Object.assign(st.c, { x: 0, y: 0 }); stepName = "Cắt, xoay"; crop(); panel(true); }, s = slider("Cân thẳng", () => st.c.ang, v => { st.c.ang = v; rebase(); }, -thXoay(), thXoay(), .1), r = el("div", "row"); b.append(s, r);
  r.append(ibtn("persp", "Kẻ đường chỉnh thẳng", () => thSet(true), !!st.c.g?.length), ibtn("rot", "Xoay 90°", () => set(() => { st.c.rot = (st.c.rot + 1) % 4; if (st.c.r) st.c.r = 1 / st.c.r; })), ibtn("ori", "Khung dọc hay ngang", () => set(() => { const z = geo(); st.c.r = z.h / z.w; })), ibtn("flip", "Lật ngang", () => set(() => { st.c.flip ^= 1; st.c.ang = -st.c.ang || 0; }), st.c.flip));
  for (const [v, n] of RATIO) { const q = el("button", "chip" + (Math.abs(st.c.r - v) < 1e-6 ? " on" : ""), L(n)); q.onclick = () => set(() => { st.c.r = v; }); r.append(q); }
  const q = el("button", "chip", L("Đặt lại")); q.onclick = () => set(() => { st.c = fresh().c; }); r.append(q); cgRow(b);
}
// Gợi ý chi tiết thừa: tô đỏ từng chỗ, chạm để bỏ bớt, bấm nút xoá thì mới xoá
let junk = [], junkOf = -1;
const junkOn = () => tab === "erase" && junk.length && junkOf === gen && !gopen;
function junkDraw() {
  if (!junkOn() || ink) return; const k = 2, c = pt.getContext("2d"); pt.hidden = false; pt.width = box.W * k; pt.height = box.H * k; c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = c.strokeStyle = "#ff3b30"; c.lineCap = c.lineJoin = "round";
  for (const j of junk) { const q = (j.poly || j.line).map(p => toView(...p)); c.beginPath(); q.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...p)); if (j.poly) { c.closePath(); c.fill(); c.lineWidth = 6; } else c.lineWidth = Math.max(6, j.width * 1.5 * Math.max(S.width, S.height) * box.w / geo().w); c.stroke(); }
}
function junkClear() { if (!junk.length) return; junk = []; pt.hidden = true; }
/// Chạm trúng chỗ gợi ý thì bỏ chỗ đó
function junkTap(x, y) {
  const i = junk.findIndex(j => { const q = (j.poly || j.line).map(p => toView(...p)); if (j.line) return q.some(p => Math.hypot(p[0] - x, p[1] - y) < 24); const X = q.map(p => p[0]), Y = q.map(p => p[1]); return x > Math.min(...X) - 14 && x < Math.max(...X) + 14 && y > Math.min(...Y) - 14 && y < Math.max(...Y) + 14; });
  if (i < 0) return false; junk.splice(i, 1); if (junk.length) junkDraw(); else pt.hidden = true; panel(); return true;
}
function junkFind() {
  if (busy || !S) return; busy = true; toast("Đang tìm chi tiết thừa…");
  setTimeout(() => { try { junk = findJunk(S); } catch (e) { console.error(e); junk = []; } busy = false; junkOf = gen; if (!junk.length) return toast("Không thấy chi tiết thừa rõ ràng"); toast("Chạm chỗ muốn giữ lại"); panel(); junkDraw(); }, 40);
}
/// Xoá lần lượt các hình (tính ở luồng riêng), gộp thành một bước hoàn tác
async function eraseRun(items) {
  busy = true; toast("Đang xoá…"); const g = gen, list = items.flatMap(q => cutWire(q, S)); let done = 0, hard = false; await new Promise(r => setTimeout(r, 40));
  for (const it of list) { let r = null; try { r = await eraseAsync(S, it, list); } catch (e) { console.error(e); } if (g !== gen) { busy = false; return; } if (!r) continue; hard ||= r.hard; delete r.hard; addPatch(r); done++; }
  busy = false; pt.hidden = true; if (!done) { draw(); return toast("Vùng tô rộng quá, thử tô nhỏ hơn"); }
  $("#toast").classList.remove("on"); if (hard) toast("Chỗ này khó, còn lộ thì hoàn tác rồi tô sát vật hơn"); rebase(); stepName = "Xoá vật"; commit(); savePatches(); panel();
}
function eraseP(b) {
  if (junkOf !== gen) junk = [];
  b.append(Object.assign(slider("Cỡ cọ", () => brush, v => { brush = v; store.set("brush", v); }, .5, 15, .1), { goc: 4 }));
  const r = el("div", "row jr"), chip = (t, fn, c = "") => { const q = el("button", "chip" + c); q.innerHTML = t; q.onclick = fn; return q; };
  if (junk.length) r.append(chip(ic("eraser") + L("Xoá") + " " + junk.length, () => { if (busy) return; const l = junk; junk = []; eraseRun(l); }, " on"), chip(L("Bỏ gợi ý"), () => { junkClear(); panel(); }), el("span", "hint", L("Chạm chỗ muốn giữ lại")));
  else r.append(chip("✦ " + L("Gợi ý chi tiết thừa"), junkFind), el("span", "hint", L("Tô lên vật muốn xoá rồi nhấc tay.")));
  b.append(r); requestAnimationFrame(junkDraw);
}
/// Điểm trên ảnh nguồn → điểm trên khung xem (ngược của toSrc)
function toView(u, v) {
  const g = geo(), c = st.c, t = c.rot * Math.PI / 2, a = c.ang * Math.PI / 180; let X = (u - .5) * S.width, Y = (v - .5) * S.height; if (c.p) [X, Y] = thP(thH(c), X, Y); [X, Y] = [X * Math.cos(t) - Y * Math.sin(t), X * Math.sin(t) + Y * Math.cos(t)]; if (c.flip) X = -X; X -= g.cx; Y -= g.cy;
  return [box.x + (X * Math.cos(a) - Y * Math.sin(a) + g.w / 2) / g.w * box.w, box.y + (X * Math.sin(a) + Y * Math.cos(a) + g.h / 2) / g.h * box.h];
}
const fitJ = fit; fit = function (...a) { const r = fitJ.apply(this, a); if (junk.length) { if (junkOn()) junkDraw(); else pt.hidden = true; } return r; };
/// Điểm trên khung xem → điểm trên ảnh nguồn (ngược với paint: cắt, xoay, lật)
function toSrc(x, y) {
  const g = geo(), c = st.c, a = -c.ang * Math.PI / 180, X = (x - box.x) / box.w * g.w - g.w / 2, Y = (y - box.y) / box.h * g.h - g.h / 2; let u = X * Math.cos(a) - Y * Math.sin(a) + g.cx, v = X * Math.sin(a) + Y * Math.cos(a) + g.cy; if (c.flip) u = -u;
  const t = -c.rot * Math.PI / 2; let x1 = u * Math.cos(t) - v * Math.sin(t), y1 = u * Math.sin(t) + v * Math.cos(t); if (c.p) { thH(c); [x1, y1] = thP(thHc.i, x1, y1); } return [clamp(x1 / S.width + .5), clamp(y1 / S.height + .5)];
}
let ink = null; const pt = $("#pt");
function inkTo(x, y) {
  ink ||= []; ink.push([x, y]); const k = 2, c = pt.getContext("2d"); if (ink.length === 1) { pt.hidden = false; pt.width = box.W * k; pt.height = box.H * k; }
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, box.W, box.H); c.strokeStyle = "#ff3b30"; c.lineWidth = Math.max(4, brush / 100 * Math.max(S.width, S.height) * box.w / geo().w); c.lineCap = c.lineJoin = "round"; c.beginPath(); ink.forEach((p, i) => c[i ? "lineTo" : "moveTo"](...p)); c.lineTo(x + .1, y); c.stroke();
}
function inkEnd(ok) {
  const p = ink; ink = null; if (!ok || !p) { pt.hidden = true; junkDraw(); return; }
  if (junkOn()) { const [x, y] = p[p.length - 1]; if (Math.hypot(x - p[0][0], y - p[0][1]) < 8 && junkTap(...p[0])) return; junk = []; panel(); }
  const l = p.map(q => toSrc(...q)); if (l.length < 2) l.push([l[0][0] + 1e-4, l[0][1]]);
  eraseRun([{ line: l, width: brush / 150 }]);
}
// ——— Lịch sử ———
const HM = new WeakMap(); let stepName = "", hT = 0;
const commit0 = commit; commit = function () { const h = hist[hi]; commit0(); if (hist[hi] !== h && stepName) HM.set(hist[hi], { n: stepName }); stepName = ""; histSoon(); };
const btns0 = btns; btns = function () { if (homeGen >= 0 && homeGen !== gen) home(false); btns0(); body("none", !S); navDraw(); histSoon(); };
const histSoon = () => { hT ||= requestAnimationFrame(() => { hT = 0; histDraw(); }); };
function stepOf(i) {
  const b = hist[i], a = hist[i - 1], m = HM.get(b); if (m?.n) return L(m.n); if (JSON.stringify(b) === JSON.stringify(fresh())) return L("Ảnh gốc"); if (!a) return L("Bản đã lưu"); if (i === 1 && b === hist.saved) return L("Bản đã lưu");
  if (a.look !== b.look) return b.look && byId[b.look] ? lname(byId[b.look]) : L("Bỏ màu"); if (a.str !== b.str) return L("Mức áp") + " " + Math.round(b.str * 100) + "%"; if (a.dr !== b.dr) return L("Dải sáng") + " " + (b.dr == null ? L("Tự động") : Math.round(b.dr)); if (!a.nl !== !b.nl) return "Finn"; if (!a.nu !== !b.nu) return "Lr"; if (!a.nly !== !b.nly || JSON.stringify(a.ly) !== JSON.stringify(b.ly)) return L("Lớp (PTs)"); if (a.er !== b.er) return L("Xoá vật"); if (JSON.stringify(a.c) !== JSON.stringify(b.c)) return L("Cắt, xoay");
  const d = SCALARS.filter(k => a.u[k] !== b.u[k]); if (d.length === 1) { const v = b.u[d[0]]; return L(PN[d[0]] || "Cân bằng") + " " + (v > 0 ? "+" : "") + (d[0] === "exposure" || d[0] === "mono" ? +v.toFixed(2) : Math.round(v)); } if (d.length) return L("Chỉnh nhiều mục");
  const h = b.u.hsl.findIndex((x, j) => x.some((v, q) => v !== a.u.hsl[j][q])); if (h >= 0) return L(HN[h]); if (JSON.stringify(a.u.cv) !== JSON.stringify(b.u.cv)) return L("Đường cong"); for (const k in KTS) if (a.u.kt?.[k]?.v !== b.u.kt?.[k]?.v) return L(KTS[k][0]); return fkey(a) !== fkey(b) ? "RAW" : L("Màu");
}
function histDraw() {
  const h = $("#hist"), off = !S || VD.on || !histOn && !isPad() || curveOn || innerHeight < 480 || document.body.classList.contains("kb"); if (h.hidden !== off) { h.hidden = off; fit(); } if (off || teGen !== gen || !te?.src) return; h.innerHTML = ""; let cur;      // ảnh mới chưa nạp xong thì chưa vẽ ô nhỏ
  hist.forEach((s, i) => { let m = HM.get(s); if (!m) HM.set(s, m = {}); if (!m.c || m.g !== gen) { m.g = gen; m.c = canvas(138, 138); const q = thMini(s.c); if (q) te.source(q); te.render(gfinal(s), { n: 17, dr: drAmtOf(s) }); m.c.getContext("2d").drawImage(te.cv, 0, 0, 138, 138); if (q) te.source(thumbBase); } const e = el("button", i === hi ? "on" : i > hi ? "nx" : ""), n = el("span"); n.textContent = stepOf(i); e.append(m.c, n); e.onclick = () => go(i - hi); h.append(e); if (i === hi) cur = e; });
  if (cur) h.scrollLeft = cur.offsetLeft - h.clientWidth / 2 + 26;
}
// ——— Thanh dưới ———
const F = (x) => `M${x} 9.450V4.118M${x} 6.591C${x + .52} 3.456 ${x + 4.35} 3.456 ${x + 4.35} 6.591V9.450`, NAV = [["finn", "Bộ lọc", `<img src="cam.png" alt=""><svg viewBox="0 0 26.2 10.600" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.300" stroke-linecap="round" stroke-linejoin="round"><path d="M1.150 9.450V3.900Q1.150 1.150 3.900 1.150H6.450M1.150 5.510H5.390"/><path class="i2" d="M9.950 4.470V9.450"/><path d="${F(13.6)}${F(20.65)}"/></g><circle class="i3" cx="9.950" cy="1.290" r="1.290"/></svg>`], ["lr", "Chỉnh tay", "Lr"], ["pts", "Lớp (PTs)", "PTs"], ["crop", "Cắt", ic("rotc")], ["erase", "Xoá vật", ic("eraser")]];
function build() { if ($("#nav").children.length) return; for (const [k, n, h] of NAV) { const q = el("button", "n-" + k, h); q.dataset.la = n; q.onclick = () => navGo(k); $("#nav").append(q); } };
function navGo(k) {
  if (k !== tab || rxOpen && k === "finn") { tab = k; rxOpen = false; if (k === "erase" || k === "crop") { cmp = false; draw(); } return panel(); }
  const f = k === "finn" ? "nl" : k === "lr" ? "nu" : k === "pts" ? "nly" : ""; if (!f || (k === "finn" ? !st.look : k === "pts" ? !st.ly?.length : !st.nu && JSON.stringify(st.u) === JSON.stringify(neutral()))) return; if (st[f]) delete st[f]; else st[f] = 1; draw(); LEARN.skip(); commit(); panel(true);      // chạm lại trang đang mở: bật tắt
}
function navDraw() { for (const q of $("#nav").children) { const k = q.className.match(/n-(\w+)/)[1], lit = k === "finn" ? S && st.look && !st.nl : k === "lr" ? S && !st.nu : k === "pts" ? S && st.ly?.length && !st.nly : false; q.classList.toggle("on", k === tab); q.classList.toggle("lit", !!lit); q.setAttribute("aria-current", k === tab); } }
// ——— Bảng, cỡ khung ———
panel = function (keep) {
  if (!S) return; if (wbOn && (tab !== "lr" || lrp || curveOn)) { wbOn = true; return wbSet(false); } const b = $("#body"), at = strip && [strip.scrollLeft, strip.scrollTop], y = b.scrollTop; b.innerHTML = ""; b.className = curveOn ? "t-curve" : "t-" + tab;
  if (curveOn) curveBar(b); else if (tab === "finn" && rxOpen && P.cam && !P.jpg) rxPanel(b); else ({ finn, lr, pts: ptsPanel, crop: cropP, erase: eraseP, ...VD.tabs })[tab](b);
  fit(); btns(); if (keep) { b.scrollTop = y; if (at && strip.isConnected) [strip.scrollLeft, strip.scrollTop] = at; } else if (strip?.isConnected) strip.querySelector(".on")?.scrollIntoView({ block: "nearest", inline: "center" });
};
function lay() {
  const free = !S || isWide() || curveOn || !gopen && (tab === "crop" || tab === "erase") || homeGen >= 0 || document.body.classList.contains("full"), a = $("#app"); $("#panel").style.flex = free && !isWide() ? "none" : ""; if (free) { stage.style.flex = stage.style.height = ""; return; }
  const kb = document.body.classList.contains("kb"), H = a.getBoundingClientRect().bottom - stage.getBoundingClientRect().top - ($("#hist").hidden ? 0 : $("#hist").offsetHeight) - ($("#vt").hidden ? 0 : $("#vt").offsetHeight) - (gopen ? 0 : $("#nav").offsetHeight), min = kb ? 150 : gopen ? 262 : isPad() ? 380 : VD.on ? (innerHeight < 680 ? 206 : 236) : innerHeight < 680 ? 232 : tab === "finn" || tab === "pts" || tab === "lr" && lrp === 1 ? 304 : 250;
  let h = Math.round(Math.max(110, Math.min((a.clientWidth - 8) * (pv ? pv.height / pv.width : .67), H - min))); if (VD.on && tab in VD.tabs && !kb && !gopen) h = VD.cao(H, Math.round((a.clientWidth - 8) * pv.height / pv.width)); stage.style.flex = "none"; stage.style.height = h + "px";
}
const fit0 = fit; fit = function () {
  lay(); fit0(); const x = Math.max(0, box.x), v = stage.style; v.setProperty("--bx", x + "px"); v.setProperty("--by", Math.max(0, box.y) + "px"); v.setProperty("--bl", Math.max(0, Math.min(x, ((box.W || 0) - 236) / 2)) + "px"); v.setProperty("--bb", Math.max(0, (box.H || 0) - box.y - box.h) + "px"); Object.assign(bnV.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" }); curveDraw(); cgDraw(); if (typeof ptsOverlay === "function") ptsOverlay(); thOverlay();
  const b = $("#body"), used = q => { let n = 0; for (const c of b.children) if (c !== q) n += c.offsetHeight + 3; return b.clientHeight - n - 5; };
  if (strip?.isConnected && !strip.classList.contains("g")) { b.style.removeProperty("--bh"); const f = used(strip) - 29, n = b.querySelectorAll(".br").length; strip.style.setProperty("--cs", Math.floor(clamp(f, 54, 160)) + "px"); if (f > 160 && n) b.style.setProperty("--bh", Math.floor(Math.min(46, 33 + (f - 160) / n)) + "px"); }
  const w = b.querySelector(".ls"); if (w) w.style.setProperty("--rh", clamp((used(w) - 2) / w.children.length, 23.5, 46) + "px");
};
const over0 = overlay; overlay = function () { over0(); body("held", hold); body("cvon", curveOn); body("cmpon", cmp); curveDraw(); cgDraw(); if (typeof ptsOverlay === "function") ptsOverlay(); thOverlay(); };
addEventListener("resize", () => { histSoon(); fit(); }); matchMedia("(orientation:landscape) and (min-width:560px)").addEventListener("change", () => { if (S) panel(true); });
// ——— Màn mở ảnh, toàn màn hình, hộp nhỏ ———
function home(o) { homeGen = o ? gen : -1; body("home", o); $("#empty").hidden = !o; const c = $("#hc"); c.hidden = !o || !S; if (o && S) { const v = $("#view"), k = 480 / Math.max(v.width, v.height); c.width = v.width * k; c.height = v.height * k; c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); } fit(); }
$("#home").onclick = () => home(true); $("#hc").onclick = () => home(false);
$("#full").onclick = () => { const o = !document.body.classList.contains("full"); body("full", o); $("#full").innerHTML = ic(o ? "x" : "full"); zoomTo("fit"); fit(); };
function pop(t, fill) { const d = el("div", "dlg"), s = el("section"), h = el("div", "uh"), x = el("button", "x", ic("x")), u = el("div", "us"), b = el("b"); b.textContent = L(t); x.setAttribute("aria-label", L("Đóng")); x.onclick = () => d.remove(); d.onclick = e => { if (e.target === d) d.remove(); }; h.append(b, x); fill(u); s.setAttribute("role", "dialog"); s.append(h, u); d.append(s); document.body.append(d); x.focus({ preventScroll: true }); }
function pickSets() { pop("Bật tắt bộ lọc", u => CLS.set.forEach((n, i) => { const c = LOOKS.filter(l => cls(l)[1] === i).length; if (!c) return; const r = el("label", "cpr"), b = el("b"), k = el("input"); b.textContent = n[+en] + " · " + c; k.type = "checkbox"; k.checked = !setOff.has(i); k.onchange = () => { k.checked ? setOff.delete(i) : setOff.add(i); store.set("setoff", [...setOff]); panel(); }; r.append(b, k); u.append(r); })); }
function exifRead(u) {
  const o = {}; if (!u) return o; try {
    const v = new DataView(u.buffer, u.byteOffset), t = 10, le = v.getUint16(t) === 0x4949, a = p => v.getUint16(p, le), b = p => v.getUint32(p, le), dir = p => { for (let i = 0, c = a(p); i < c; i++) { const e = p + 2 + i * 12, g = a(e), n = b(e + 4), q = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8][a(e + 2)] * n > 4 ? t + b(e + 8) : e + 8, s = () => { let r = ""; for (let j = 0; j < n && v.getUint8(q + j); j++) r += String.fromCharCode(v.getUint8(q + j)); return r.trim(); }, r = () => b(q) / (b(q + 4) || 1); if (g === 0x8769) dir(t + b(e + 8)); else if (g === 0x110) o.cam = s(); else if (g === 0x829a) o.t = r(); else if (g === 0x829d) o.f = r(); else if (g === 0x8827) o.iso = a(q); else if (g === 0x9003) o.at = s(); else if (g === 0x920a) o.mm = r(); else if (g === 0xa434) o.lens = s(); } }; dir(t + b(t + 4));
  } catch { } return o;
}
$("#inf").onclick = () => pop("Thông tin ảnh", u => { const x = exifRead(exif), w = nat[0], h = nat[1], T = x.t ? (x.t < 1 ? "1/" + Math.round(1 / x.t) : +x.t.toFixed(1)) + "s" : ""; for (const [n, v] of [["Tệp", fname], ["Cỡ ảnh", `${w} × ${h} · ${(w * h / 1e6).toFixed(1)} MP`], ["Máy ảnh", x.cam], ["Ống kính", x.lens], ["Thông số", [x.mm && Math.round(x.mm) + "mm", x.f && "f/" + +x.f.toFixed(1), T, x.iso && "ISO " + x.iso].filter(Boolean).join(" · ")], ["Ngày chụp", x.at?.replace(/^(\d+):(\d+):(\d+)/, "$3/$2/$1")], ["Bộ lọc", byId[st.look] && lname(byId[st.look])]]) if (v) { const r = el("div", "cpr"), a = el("span"), b = el("b"); a.textContent = L(n); b.textContent = v; r.append(a, b); u.append(r); } });
$("#mhist").onclick = () => { menu(false); histOn = !histOn; store.set("histOn", histOn); histDraw(); if (histOn && innerHeight < 480) toast("Xoay dọc máy để thấy Lịch sử"); }; $("#mreset").onclick = () => { menu(false); $("#reset").click(); }; let lp = 0, lpOn = false; $("#undo").addEventListener("pointerdown", () => { clearTimeout(lp); lpOn = false; lp = setTimeout(() => { lpOn = true; histOn = !histOn; store.set("histOn", histOn); histDraw(); }, 450); }); $("#undo").addEventListener("click", e => { if (lpOn) { lpOn = false; e.stopImmediatePropagation(); } }, true); for (const t of ["pointerup", "pointercancel", "pointerleave"]) $("#undo").addEventListener(t, () => clearTimeout(lp));      // nhấn giữ Hoàn tác: mở lịch sử như app
build();
