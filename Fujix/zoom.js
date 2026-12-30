// Thu phóng: mọi tỉ lệ, vừa khung, phủ khung, 100% điểm ảnh, khoanh vùng. Phóng to thì dựng lại phần đang thấy từ ảnh gốc cho nét.
// zoom.s tính theo "vừa khung" = 1, nên đổi cỡ cửa sổ ảnh vẫn theo khung. zoom.m: "fill" = luôn phủ khung.
const dprZ = () => Math.min(3, devicePixelRatio || 1), realZ = () => S ? box.w * dprZ() / geo().w : 1, Z0 = .1, zmax = () => Math.max(8, zoom.s / Math.max(1e-6, realZ()) * 8);
const fillS = () => pv ? Math.max(box.W / pv.width, box.H / pv.height) / Math.min(box.W / pv.width, box.H / pv.height) : 1;
function zoomAt(s, x = box.W / 2, y = box.H / 2) { s = clamp(s, Z0, zmax()); const q = s / zoom.s; zoom = { s, x: (zoom.x - x + box.W / 2) * q + x - box.W / 2, y: (zoom.y - y + box.H / 2) * q + y - box.H / 2 }; fit(); }
function zoomTo(k) { if (!S) return; if (k === "fit") zoom = { s: 1, x: 0, y: 0 }; else if (k === "fill") zoom = { s: fillS(), x: 0, y: 0, m: "fill" }; else return zoomAt(zoom.s / realZ() * k); fit(); }
let hdE = null, hdT = 0, areaOn = false;
// Thu về vừa khung, sắp lưu hay xuất loạt thì trả bộ nhớ của khung vẽ nét (ảnh lớn giữ tới 340 MB)
function hdFree() { if (!hdE) return; hdE.free(); hdE.cv.width = hdE.cv.height = 8; }
function hdOff() { clearTimeout(hdT); $("#hd").hidden = true; if (zoom.s <= 1) hdFree(); if (S && pv && !dragging && box.w * dprZ() > pv.width * 1.1 && geo().w > pv.width * 1.02) hdT = setTimeout(hdDraw, 260); }
function hdDraw() {
  if (!S || busy || pts.size && !hold) return; const g = geo(), k = Math.min(1, realZ()), a = final(), M = Math.max(Math.ceil((a.glow > 0 ? 66 : a.clarity || ktSoft(a) ? 50 : 12) * Math.max(g.w, g.h) * k / 1200) + 8, typeof lopPad === "function" ? lopPad(a.ly, Math.max(g.w, g.h) * k) : 0), W = Math.round(g.w * k), H = Math.round(g.h * k), q = W / box.w;
  const x = Math.max(0, Math.floor(-box.x * q)), y = Math.max(0, Math.floor(-box.y * q)), r = Math.min(W, Math.ceil((box.W - box.x) * q)), b = Math.min(H, Math.ceil((box.H - box.y) * q)), x0 = Math.max(0, x - M), y0 = Math.max(0, y - M), x1 = Math.min(W, r + M), y1 = Math.min(H, b + M); if (r <= x || b <= y) return;
  try {
    hdE ||= new Engine(canvas(8, 8)); const t = canvas(x1 - x0, y1 - y0), c = $("#hd"); paint(t.getContext("2d", { willReadFrequently: true }), g, W / g.w, x0, y0); hdE.drMap(drMapUse); hdE.source(t); hdE.render(a, { full: [W, H], org: [x0, H - y1], low: pv, show: cmp || hold, split: hold ? 1 : cmp ? clamp((split * W - x0) / (x1 - x0), 0, 1) : 0, dr: drAmtOf() });
    c.width = r - x; c.height = b - y; c.getContext("2d").drawImage(hdE.cv, x - x0, y - y0, r - x, b - y, 0, 0, r - x, b - y); t.width = 0; Object.assign(c.style, { left: box.x + x / q + "px", top: box.y + y / q + "px", width: (r - x) / q + "px", height: (b - y) / q + "px" }); c.hidden = false;
  } catch (e) { console.error(e); }
}
function zoomUI() {
  $("#zb").hidden = !S || bare || cmp && !hold; if (!S) { $("#zp").hidden = true; return; } const p = Math.max(1, Math.round(realZ() * 100)); $("#zb").textContent = zoom.s > 1.02 ? zoom.s.toFixed(1) + "×" : VD.on ? VD.tag : P?.cam && !P.jpg ? "RAW" : "JPG"; $("#zb").classList.toggle("raw", !!P?.cam && zoom.s <= 1.02); $("#zo").textContent = p + "%";
  $("#zr").value = Math.log(zoom.s / Z0) / Math.log(zmax() / Z0) * 1000; for (const b of document.querySelectorAll("#zp [data-z]")) { const k = b.dataset.z, on = k === "fit" ? Math.abs(zoom.s - 1) < .001 : k === "fill" ? zoom.m === "fill" : k === "1" ? Math.abs(realZ() - 1) < .005 : areaOn; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }
}
const zopen = o => { $("#zp").hidden = !o; $("#zb").setAttribute("aria-expanded", o); if (!o) area(false); else zoomUI(); };
function area(o) { areaOn = o; stage.style.cursor = o ? "crosshair" : ""; zoomUI(); }
$("#zb").onclick = () => zopen($("#zp").hidden); $("#zr").oninput = e => zoomAt(Z0 * (zmax() / Z0) ** (e.target.value / 1000)); $("#zm").onclick = () => zoomAt(zoom.s / 1.25); $("#zq").onclick = () => zoomAt(zoom.s * 1.25);
for (const b of document.querySelectorAll("#zp [data-z]")) b.onclick = () => { const k = b.dataset.z; if (k === "area") { area(!areaOn); if (areaOn) toast("Kéo một khung trên ảnh để phóng to"); } else { area(false); zoomTo(k === "1" ? 1 : k); } };
// Khoanh vùng: bắt thao tác trước phần chạm thường
let ar = null; const abox = $("#zr2");
stage.addEventListener("pointerdown", e => { if (!$("#zp").hidden && !e.target.closest("#zp,#zb") && !areaOn) zopen(false); if (!areaOn || !S || e.target.closest("button,#zp")) return; e.stopImmediatePropagation(); try { stage.setPointerCapture(e.pointerId); } catch { } ar = { id: e.pointerId, p: rel(e), q: rel(e) }; }, true);
stage.addEventListener("pointermove", e => { if (!ar || ar.id !== e.pointerId) return; e.stopImmediatePropagation(); ar.q = rel(e); const [a, b] = ar.p, [c, d] = ar.q; abox.hidden = false; Object.assign(abox.style, { left: Math.min(a, c) + "px", top: Math.min(b, d) + "px", width: Math.abs(a - c) + "px", height: Math.abs(b - d) + "px" }); }, true);
const arEnd = e => { if (!ar || ar.id !== e.pointerId) return; e.stopImmediatePropagation(); const [a, b] = ar.p, [c, d] = ar.q, w = Math.abs(a - c), h = Math.abs(b - d); ar = null; abox.hidden = true; if (e.type !== "pointerup" || w < 12 || h < 12) return; const X = (a + c) / 2, Y = (b + d) / 2, s = clamp(zoom.s * Math.min(box.W / w, box.H / h), Z0, zmax()), q = s / zoom.s; zoom = { s, x: (zoom.x - X + box.W / 2) * q, y: (zoom.y - Y + box.H / 2) * q }; fit(); zopen(false); };
stage.addEventListener("pointerup", arEnd, true); stage.addEventListener("pointercancel", arEnd, true);
addEventListener("keydown", e => { if (!S || e.metaKey || e.ctrlKey || e.altKey || e.target?.matches?.("select,input:not([type=range])") || document.querySelector(".dlg:not([hidden]),#out:not([hidden]),#gk:not([hidden])")) return; const k = e.key; if (k === "+" || k === "=") zoomAt(zoom.s * 1.25); else if (k === "-") zoomAt(zoom.s / 1.25); else if (k === "0") zoomTo("fit"); else if (k === "1") zoomTo(1); else if (k === "Escape") zopen(false); });
// Kéo vạch giữa ảnh và bảng chỉnh (khổ ngang) để đổi cỡ khung; nhấn đúp về mặc định
const bar = $("#bar"), setPw = v => { v ? $("#app").style.setProperty("--pw", `max(290px,${v}%)`) : $("#app").style.removeProperty("--pw"); bar.setAttribute("aria-valuenow", Math.round(v || 34)); }; let pw = +store.get("pw", 0) || 0; setPw(pw);
const pwTo = x => { const r = $("#app").getBoundingClientRect(); pw = clamp((r.right - x) / r.width * 100, 15, 60); setPw(pw); };
bar.onpointerdown = e => { bar.setPointerCapture(e.pointerId); bar.onpointermove = v => pwTo(v.clientX); }; bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = null; store.set("pw", pw); }; bar.ondblclick = () => { pw = 0; setPw(0); store.set("pw", 0); };
bar.onkeydown = e => { const d = e.key === "ArrowLeft" ? 2 : e.key === "ArrowRight" ? -2 : 0; if (d) { pw = clamp((pw || 34) + d, 15, 60); setPw(pw); store.set("pw", pw); } };
