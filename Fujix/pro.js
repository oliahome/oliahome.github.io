"use strict";
// Công cụ của bản 52 trên app, cùng công thức: báo cháy (Clipping), ống hút cân bằng trắng (WhitePick), khung cắt (CropGuide),
// chấm trên ảnh (CurveProbe), gợi ý phân tông (GradeGuide), Tương phản đều (ClipTools.mono), preset .xmp .dng (PresetXMP, PhotoDNG).
Object.assign(EN, {
  "Báo cháy sáng": "Highlight clipping", "Báo cháy tối": "Shadow clipping", "Đỏ là cháy sáng: giảm Vùng sáng hoặc Trắng tới khi hết đỏ": "Red is clipped: lower Highlights or Whites until the red is gone", "Không có chỗ cháy sáng": "No clipped highlights", "Xanh là bết đen: tăng Vùng tối hoặc Đen tới khi hết xanh": "Blue is crushed black: raise Shadows or Blacks until the blue is gone", "Không có chỗ bết đen": "No crushed blacks",
  "Ống hút cân bằng trắng": "White Balance picker", "Cân bằng trắng": "White Balance", "Chấm chỗ đáng lẽ trắng hay xám": "Pick a spot that should be white or gray", "Đã cân trắng theo chỗ vừa chấm": "White balance set from that spot", "Chỗ này quá tối hoặc đã cháy, bạn chấm chỗ khác": "This spot is too dark or clipped. Pick another",
  "Một phần ba": "Rule of Thirds", "Tỉ lệ vàng": "Golden Ratio", "Xoắn ốc vàng": "Golden Spiral", "Đường chéo": "Diagonal", "Tam giác vàng": "Golden Triangle", "Chính giữa": "Center", "Lưới": "Grid", "Tắt khung": "Off",
  "Chấm trên ảnh": "Point on Photo", "Rê trên ảnh để xem vùng, kéo vòng tròn lên xuống để chỉnh": "Move over the photo to see the range; drag the circle up or down to change it", "Tương phản đều": "Mono Contrast", "Hai đầu biểu đồ đã đủ": "Both ends are already full", "Trắng hồng": "Bright Rosy", "Ảnh này không hợp kiểu này": "This style doesn't suit this photo",
  "Phân tông": "Grading", "Đã bỏ phân tông": "Color grading removed", "Nóng lạnh": "Warm and Cool", "Vintage": "Vintage", "Retro Mỹ": "American Retro", "Hồng cam": "Pink Orange", "Xanh mát": "Cool Teal",
  "Trắng mát, tối ấm nhẹ: nền và áo trắng sạch, ảnh có chiều sâu": "Cool whites, slightly warm shadows: clean background, more depth", "Cam vàng giữ da ấm, xanh ngọc ở vùng tối làm chủ thể nổi": "Orange keeps skin warm; teal shadows make the subject stand out", "Vàng xanh lá ở vùng sáng, xanh ngọc ở vùng tối: hoài cổ, da vẫn tươi": "Yellow-green highlights, teal shadows: nostalgic, skin stays fresh", "Đỏ cam ở trung tính, giữ nhẹ để không ám đỏ": "Red-orange midtones, kept light to avoid a red cast", "Hồng tím ở vùng sáng hợp hoàng hôn, hoa, trời chiều": "Pink-violet highlights suit sunsets, flowers, and evening skies", "Xanh ngọc cho biển, trời; vùng sáng ấm nhẹ để không lạnh cả ảnh": "Teal for sea and sky, with slightly warm highlights so it isn’t all cold",
  "Preset": "Preset", "Preset…": "Presets…", "Tên preset": "Preset name", "Lưu preset": "Save preset", "Đã lưu preset": "Preset saved", "Nhập .xmp, .dng": "Import .xmp, .dng", "Áp": "Apply", "Xoá": "Delete", "Bấm lần nữa để xoá": "Tap again to delete", "Đã áp": "Applied", "Chưa có preset nào. Chỉnh ảnh xong, đặt tên rồi bấm Lưu preset để dùng lại cho ảnh khác.": "No presets yet. Edit a photo, name it, then tap Save preset to reuse it on other photos.", "Xuất ra .xmp cho Lightroom máy tính, .dng cho Lightroom điện thoại. Màu phim được quy ra đường cong và HSL nên gần giống.": "Export .xmp for Lightroom on a computer, .dng for Lightroom on a phone. Film looks become curves and HSL, so they are close, not identical.", "Tệp này không có thông số chỉnh": "This file has no edit settings", "Đã nhập": "Imported", "Không mang theo được": "Not carried over", "Không lưu được preset": "Could not save the preset", "Độ sáng và màu chung của Color Grading": "Color Grading luminance and global color", "Sửa méo ống kính": "Lens correction", "Mở một ảnh để áp preset": "Open a photo to apply a preset", "Chưa tạo được tệp, bạn thử lại": "Could not create the file, try again",
});
Object.assign(I, {
  burn: '<path d="M12 4.500L20.500 19h-17z"/><path d="M12 10v4M12 16.500v.1"/>', mono: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500a8.500 8.500 0 010 17z" fill="currentColor" stroke="none"/>',
  dot: '<path d="M4 8V5.500A1.500 1.500 0 015.500 4H8M16 4h2.500A1.500 1.500 0 0120 5.500V8M20 16v2.500a1.500 1.500 0 01-1.500 1.500H16M8 20H5.500A1.500 1.500 0 014 18.500V16"/><circle cx="12" cy="12" r="2.600" fill="currentColor" stroke="none"/>',
  book: '<path d="M5 4.500h11A2.500 2.500 0 0118.500 7v12.500H7.500A2.500 2.500 0 015 17z"/><path d="M5 17a2.500 2.500 0 012.500-2.500h11"/>', stack: '<path d="M12 4l8.500 4.500L12 13 3.500 8.500z"/><path d="M4 12.500l8 4.200 8-4.200M4 16.300l8 4.200 8-4.200"/>',
});

// ——— Báo cháy sáng, cháy tối: hai tam giác ở hai góc trên biểu đồ như Lightroom ———
let burnHi = store.get("burnHi", false), burnLo = store.get("burnLo", false), bnT = 0, bnHeld = false; const bnLit = [false, false], bnC = canvas(1, 1), bnV = $("#burn"), bnB = [$("#bn0"), $("#bn1")], BNSOME = .0002;
/// Đếm trên đúng ảnh đang thấy. Trong một ô chỉ cần một điểm cháy là cả ô báo, nên chỗ nhỏ vẫn nhìn ra. Đang kéo thanh thì đọc thưa cho nhẹ máy, nhấc tay là đọc đủ.
function burnRead() {
  const v = $("#view"), z = dragging ? Math.max(1, Math.sqrt(v.width * v.height / 6e5)) : 1, w = Math.round(v.width / z), h = Math.round(v.height / z); if (!w || !h) return; if (bnC.width !== w || bnC.height !== h) { bnC.width = w; bnC.height = h; }
  const x = bnC.getContext("2d", { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(v, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, on = burnHi || burnLo, k = Math.max(1, Math.max(w, h) / 800), W = Math.ceil(w / k), H = Math.ceil(h / k), o = on && new Uint8Array(W * H); let hi = 0, lo = 0;
  for (let y = 0, i = 0; y < h; y++) {
    const q = (y / k | 0) * W; for (let c = 0; c < w; c++, i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (r > 253 || g > 253 || b > 253) { hi++; if (o) o[q + (c / k | 0)] |= r > 253 && g > 253 && b > 253 ? 2 : 1; } else if (r < 3 && g < 3 && b < 3) { lo++; if (o) o[q + (c / k | 0)] |= 4; } }
  }
  bnLit[0] = lo / (w * h) > BNSOME; bnLit[1] = hi / (w * h) > BNSOME; burnUI(); bnV.hidden = !on; if (!on) return;
  if (bnV.width !== W || bnV.height !== H) { bnV.width = W; bnV.height = H; } const X = bnV.getContext("2d"), m = X.createImageData(W, H), e = m.data;
  for (let i = 0; i < o.length; i++) { const f = o[i]; if (burnHi && f & 3) { e[i * 4] = 255; e[i * 4 + 1] = 37; e[i * 4 + 2] = 30; e[i * 4 + 3] = f & 2 ? 235 : 140; } else if (burnLo && f & 4) { e[i * 4] = 37; e[i * 4 + 1] = 100; e[i * 4 + 2] = 255; e[i * 4 + 3] = 235; } } X.putImageData(m, 0, 0);
}
function burnTick() { clearTimeout(bnT); bnT = 0; if (S && !busy && !bare) burnRead(); }
/// Đang bật thì theo kịp tay kéo; đang tắt thì chỉ đo khi dừng tay, để đèn trên hai nút đúng mà không hao pin.
function burnSoon() {
  const on = burnHi || burnLo; if (!S || bare || !on && !scOn.includes("hist")) { clearTimeout(bnT); bnT = 0; bnV.hidden = true; return; }
  if (on) { const flip = hold !== bnHeld; bnHeld = hold; if (flip) return burnTick(); if (!bnT) bnT = setTimeout(burnTick, dragging ? 110 : 40); } else { clearTimeout(bnT); bnT = setTimeout(burnTick, 450); }
}
function burnUI() {
  const show = !!S && !bare && scOn.includes("hist"), x = scOn.includes("vec") ? 54 : 0, w = (scOn.length > 2 ? 62 : 82) / 2;
  bnB.forEach((b, i) => { b.hidden = !show; b.style.left = `calc(var(--bl,0px) + ${41 + x + i * w}px)`; b.style.width = w + "px"; });
  for (const b of document.querySelectorAll(".bn")) { const i = +b.dataset.k, on = i ? burnHi : burnLo; b.classList.toggle("on", on); b.classList.toggle("lit", bnLit[i]); b.setAttribute("aria-pressed", on); }
}
function burnTap(i) {
  const on = i ? burnHi = !burnHi : burnLo = !burnLo; store.set(i ? "burnHi" : "burnLo", on); burnTick(); if (!on) return;
  toast(i ? bnLit[1] ? "Đỏ là cháy sáng: giảm Vùng sáng hoặc Trắng tới khi hết đỏ" : "Không có chỗ cháy sáng" : bnLit[0] ? "Xanh là bết đen: tăng Vùng tối hoặc Đen tới khi hết xanh" : "Không có chỗ bết đen");
}
const bnArt = `<svg viewBox="0 0 12 11" aria-hidden="true"><path d="M6 1.200L11 9.800H1z"/></svg>`, bnMake = (b, i) => { b.dataset.k = i; b.innerHTML = bnArt; b.setAttribute("aria-label", L(b.dataset.la = i ? "Báo cháy sáng" : "Báo cháy tối")); b.onclick = e => { e.stopPropagation(); burnTap(i); }; return b; };
bnB.forEach(bnMake);
const scopeUIp = scopeUI; scopeUI = function () { scopeUIp(); burnUI(); }; const scopeP = scope; scope = function () { scopeP(); burnSoon(); };
const anDrawP = anDraw; anDraw = function (d) { anDrawP(d); const f = scOn.includes("hist") && $("#anb .chs figure"); if (!f) return; for (const i of [0, 1]) f.append(bnMake(el("button", "bn big" + (i ? " r" : "")), i)); burnUI(); };
addEventListener("keydown", e => { if (!S || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input,textarea,select") || document.querySelector(".dlg:not([hidden])")) return; if (e.key === "j" || e.key === "J") { const on = !(burnHi && burnLo); burnHi = burnLo = on; store.set("burnHi", on); store.set("burnLo", on); burnTick(); } });

// ——— Ống hút cân bằng trắng ———
let wbOn = false, pkKey = ""; const pkE = $("#pk"), pkC = canvas(1, 1), lpE = $("#lp");
/// Ma trận cân trắng, ngoài ±100 thì kéo dài theo bước cuối: để biết ảnh ám nặng hơn sức của thanh kéo bao nhiêu.
function wbAt(t, g) {
  const T = clamp(t, -100, 100), G = clamp(g, -100, 100), m = wbMatrix(T, G), o = m.slice(), far = (d, s, n) => { for (let i = 0; i < 9; i++) o[i] += (m[i] - n[i]) * d / s; };
  if (t !== T) far(t - T, Math.sign(t) * 10, wbMatrix(T - Math.sign(t) * 10, G)); if (g !== G) far(g - G, Math.sign(g) * 20, wbMatrix(T, G - Math.sign(g) * 20)); return o;
}
/// Còn lệch bao nhiêu so với xám: (đỏ so với lam, lục so với hai kênh kia). c: RGB tuyến tính.
const wbOff = (c, t, g) => { const M = wbAt(t, g), v = [0, 1, 2].map(i => Math.max(1e-5, M[i] * c[0] + M[i + 3] * c[1] + M[i + 6] * c[2])); return [Math.log(v[0] / v[2]), Math.log(v[1] * v[1] / (v[0] * v[2])) / 2]; };
function wbNewton(h, jump, top, f) {
  let x = 0, y = 0;
  for (let i = 0; i < 9; i++) {
    const o = f(x, y); if (Math.abs(o[0]) < .002 && Math.abs(o[1]) < .002) break; const a = f(x + h, y), b = f(x, y + h), j = [(a[0] - o[0]) / h, (b[0] - o[0]) / h, (a[1] - o[1]) / h, (b[1] - o[1]) / h], d = j[0] * j[3] - j[1] * j[2]; if (Math.abs(d) < 1e-9) return null;
    x = clamp(x + clamp(-(o[0] * j[3] - o[1] * j[1]) / d, -jump, jump), -top, top); y = clamp(y + clamp(-(j[0] * o[1] - j[2] * o[0]) / d, -jump, jump), -top, top);
  }
  return [x, y];
}
/// Số đặt lên hai thanh để màu c về xám. shift: phần Nhiệt độ, Sắc độ app đã tự bù. Ám quá nặng thì thanh dừng ở ±70, phần còn lại sửa bằng mức khuếch đại đỏ, lam.
function wbSolve(c, shift = [0, 0]) {
  const hi = Math.max(...c), lo = Math.min(...c); if (!(hi < .985 && hi > .012 && lo > .0005)) return null; const s = wbNewton(2, 45, 140, (t, g) => wbOff(c, t, g)); if (!s) return null; const t = s[0] - shift[0], g = s[1] - shift[1], R = v => Math.round(v) || 0;
  if (Math.abs(t) <= 100 && Math.abs(g) <= 100) return { temp: R(t), tint: R(g) }; const T = R(clamp(t, -70, 70)), G = R(clamp(g, -70, 70)), e = c.map(enc);
  const x = wbNewton(.02, .6, 2.6, (r, b) => wbOff(gainFn([r, b])(...e).map(dec), shift[0] + T, shift[1] + G)); return x ? { temp: T, tint: G, gain: x.map(v => +v.toFixed(4)) } : { temp: R(clamp(t, -100, 100)), tint: R(clamp(g, -100, 100)) };
}
/// Màu trung bình (tuyến tính) quanh chỗ chấm trên ảnh trước mọi chỉnh sửa, sau cân trắng của công thức.
function wbColor(x, y, gain) {
  const W = pv.width, H = pv.height, r = Math.max(2, Math.max(W, H) / 300), x0 = clamp(Math.floor(x * W - r), 0, W - 1), y0 = clamp(Math.floor(y * H - r), 0, H - 1), w = clamp(Math.ceil(x * W + r), x0 + 1, W) - x0, h = clamp(Math.ceil(y * H + r), y0 + 1, H) - y0;
  const d = pv.getContext("2d").getImageData(x0, y0, w, h).data, F = gain && Math.abs(gain[0]) + Math.abs(gain[1]) > .004 && gainFn(gain), s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { let c = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255]; if (F) c = F(...c); for (let k = 0; k < 3; k++) s[k] += dec(c[k]); } return s.map(v => v / (w * h));
}
function wbDo(x, y) {
  delete st.nu; const u = st.u, was = u.gain; delete u.gain; const g = final().gain, f = st.look && !st.nl && fixes[fkey(st)], r = wbSolve(wbColor(x, y, g), f ? [f.temp * st.str, f.tint * st.str] : [0, 0]);
  if (!r) { if (was) u.gain = was; toast("Chỗ này quá tối hoặc đã cháy, bạn chấm chỗ khác"); return false; }
  u.temp = r.temp; u.tint = r.tint; if (r.gain) u.gain = r.gain; if (u.kt) ktAgain(st); stepName = "Cân bằng trắng"; draw(); commit(); wbSet(false); toast("Đã cân trắng theo chỗ vừa chấm"); return true;
}
function wbSet(o) { if (wbOn === o) return; wbOn = o; pkE.hidden = !o; lpE.hidden = true; pkKey = ""; document.body.classList.toggle("wbon", o); if (!o) pkC.width = pkC.height = 1; if (o && cmp) { cmp = false; draw(); btns(); } if (S) panel(true); }
/// Kính lúp 7×7 ô quanh chỗ chấm và số R G B, đọc từ ảnh đang thấy.
function wbLoupe(sx, sy) {
  const x = (sx - box.x) / box.w, y = (sy - box.y) / box.h, inn = x >= 0 && y >= 0 && x < 1 && y < 1; lpE.hidden = !inn; if (!inn) return null; const v = $("#view"), X = pkC.getContext("2d", { willReadFrequently: true });
  if (pkKey !== eng.key + v.width) { pkKey = eng.key + v.width; pkC.width = v.width; pkC.height = v.height; X.drawImage(v, 0, 0); } const px = Math.min(v.width - 1, x * v.width | 0), py = Math.min(v.height - 1, y * v.height | 0), c = lpE.firstElementChild, k = c.getContext("2d");
  k.imageSmoothingEnabled = false; k.fillStyle = "#000"; k.fillRect(0, 0, 105, 105); k.drawImage(pkC, px - 3, py - 3, 7, 7, 0, 0, 105, 105); k.strokeStyle = "#0006"; k.strokeRect(44.5, 44.5, 16, 16); k.strokeStyle = "#fff"; k.strokeRect(45.5, 45.5, 14, 14);
  const d = X.getImageData(px, py, 1, 1).data; lpE.lastElementChild.textContent = ["R", "G", "B"].map((n, i) => n + " " + Math.round(d[i] / 2.55)).join("  ") + " %"; Object.assign(lpE.style, { left: clamp(sx - 54, 4, Math.max(4, box.W - 112)) + "px", top: (sy > 170 ? sy - 166 : sy + 40) + "px" }); return [x, y];
}
pkE.onpointerdown = e => { if (e.target.closest("button")) return; e.stopPropagation(); if (!e.isPrimary) return; pkE.setPointerCapture(e.pointerId); wbLoupe(...rel(e)); };
pkE.onpointermove = e => { if (!e.isPrimary || e.pointerType !== "mouse" && !e.buttons) return; wbLoupe(...rel(e)); };
pkE.onpointerup = e => { if (!e.isPrimary || e.target.closest("button")) return; const p = wbLoupe(...rel(e)); lpE.hidden = true; if (p) wbDo(...p); }; pkE.onpointercancel = pkE.onpointerleave = () => { lpE.hidden = true; };
$("#pkx").innerHTML = ic("x"); $("#pkx").onclick = () => wbSet(false); addEventListener("keydown", e => { if (e.key === "Escape" && wbOn) wbSet(false); });
/// Chữ Nhiệt độ thành nút ống hút. Đưa thanh về 0 thì bỏ luôn phần khuếch đại của lần chấm trước.
function wbRow(r, k) {
  const i = r.querySelector("input"), f = i.onchange, z = r.ondblclick, off = () => { if (Math.abs(st.u[k]) < .5) delete st.u.gain; }; i.onchange = () => { off(); f(); }; r.ondblclick = () => { st.u[k] = 0; off(); z(); };
  if (k !== "temp") return r; const l = r.querySelector("label"), b = el("button", "wbp" + (wbOn ? " on" : ""), ic("pick")); b.append(l.textContent); b.setAttribute("aria-label", L("Ống hút cân bằng trắng")); b.setAttribute("aria-pressed", wbOn); b.onclick = () => wbSet(!wbOn); b.ondblclick = e => e.stopPropagation(); l.replaceWith(b); return r;
}

// ——— Khung cắt: bảy kiểu bố cục ———
const CG = [["thirds", "Một phần ba", "Chủ thể ở điểm giao, chân trời theo vạch"], ["phi", "Tỉ lệ vàng", "Như một phần ba, chủ thể gần giữa hơn"], ["spiral", "Xoắn ốc vàng", "Chủ thể vào vòng tròn. Chạm lại để xoay"], ["diagonal", "Đường chéo", "Đường dẫn, ánh mắt chạy theo vạch chéo"], ["triangle", "Tam giác vàng", "Chủ thể ở góc vuông. Chạm lại để lật"], ["center", "Chính giữa", "Ảnh đối xứng, chân dung chính diện"], ["grid", "Lưới", "Canh thẳng nhà cửa, đường chân trời"], ["off", "Tắt khung", "Không hiện khung"]];
let cgK = store.get("cropG", "thirds"), cgF = store.get("cropF", 0); if (!CG.some(c => c[0] === cgK)) cgK = "thirds"; const cgS = $("#cg"), PHI = .618034;
const cgCoil = (() => {      // xoắn ốc vàng trong ô 1×1: mỗi bước một góc tư, ô còn lại nhỏ dần
  let b = [0, 0, 1, 1]; const p = [[0, 1]]; for (let i = 0; i < 9; i++) {
    const [x, y, w, h] = b, k = i % 4, g = PHI, q = k === 0 ? [x, y, w * g, h] : k === 1 ? [x, y, w, h * g] : k === 2 ? [x + w * (1 - g), y, w * g, h] : [x, y + h * (1 - g), w, h * g]; b = k === 0 ? [x + w * g, y, w * (1 - g), h] : k === 1 ? [x, y + h * g, w, h * (1 - g)] : k === 2 ? [x, y, w * (1 - g), h] : [x, y, w, h * (1 - g)];
    const cx = k === 0 || k === 3 ? q[0] + q[2] : q[0], cy = k < 2 ? q[1] + q[3] : q[1], a = Math.PI * (1 + k / 2); for (let j = 1; j <= 14; j++) { const t = a + Math.PI / 2 * j / 14; p.push([cx + q[2] * Math.cos(t), cy + q[3] * Math.sin(t)]); }
  } return p;
})();
/// Nét của một kiểu khung trong ô w×h; f: hướng lật.
function cgPath(k, w, h, f = 0) {
  const n = v => v.toFixed(1), l = (a, b, c, d) => `M${n(a)} ${n(b)}L${n(c)} ${n(d)}`, cuts = v => v.map(t => l(w * t, 0, w * t, h) + l(0, h * t, w, h * t)).join(""), m = Math.min(w, h);
  if (k === "thirds") return cuts([1 / 3, 2 / 3]); if (k === "phi") return cuts([1 - PHI, PHI]); if (k === "center") return cuts([.5]);
  if (k === "grid" || k === "fine") { const s = m / (k === "grid" ? 6 : 12); let o = ""; for (let x = w / 2 % s; x < w; x += s) if (x > .5) o += l(x, 0, x, h); for (let y = h / 2 % s; y < h; y += s) if (y > .5) o += l(0, y, w, y); return o; }
  if (k === "diagonal") return l(0, 0, m, m) + l(w, 0, w - m, m) + l(0, h, m, h - m) + l(w, h, w - m, h - m);
  if (k === "triangle") { const d = w * w + h * h, a = h * h / d, b = w * w / d, X = v => f & 1 ? w - v : v; return l(X(0), h, X(w), 0) + l(X(0), 0, X(a * w), h - a * h) + l(X(w), h, X(b * w), h - b * h); }
  if (k === "spiral") { const M = cgMap(w, h, f); return "M" + cgCoil.map(p => M(p).map(n).join(" ")).join("L"); } return "";
}
/// Khung dọc thì đổi hai trục, rồi lật ngang, lật dọc.
const cgMap = (w, h, f) => ([x, y]) => { if (h > w) [x, y] = [y, x]; if (f & 1) x = 1 - x; if (f & 2) y = 1 - y; return [x * w, y * h]; };
function cgDraw() {
  const on = !!S && tab === "crop" && !thOn && !hold && !cmp && !curveOn && homeGen < 0 && !gopen, k = dragging ? "fine" : cgK; cgS.toggleAttribute("hidden", !on || k === "off"); if (!on || k === "off") return; const w = box.w, h = box.h, p = cgPath(k, w, h, cgF); Object.assign(cgS.style, { left: box.x + "px", top: box.y + "px", width: w + "px", height: h + "px" });
  let o = `<path d="${p}" stroke="#0006" stroke-width="2.400"/><path d="${p}" stroke="#fffd" stroke-width="${k === "fine" ? .6 : 1}"/>`; if (k === "spiral") { const [x, y] = cgMap(w, h, cgF)([.7236, .7236]), r = Math.max(7, Math.min(w, h) * .035); o += `<circle cx="${x}" cy="${y}" r="${r}" stroke="#0006" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r}" stroke="#f5e3bb" stroke-width="1.600"/>`; } cgS.innerHTML = o;
}
function cgRow(b) {
  const z = geo(), d = z.h > z.w * 1.001, a = d ? 18 : 26, c0 = d ? 26 : 18, g = el("div", "cgr" + (d ? " v" : "")); for (const [k, n] of CG) { const on = k === cgK, q = el("button", on ? "on" : "", `<svg viewBox="-1 -1 ${a + 2} ${c0 + 2}" fill="none" stroke="currentColor" aria-hidden="true"><rect x="0" y="0" width="${a}" height="${c0}" rx="2.500" stroke-width="1.300"/><path d="${k === "off" ? `M3 ${c0 - 2}L${a - 3} 2` : cgPath(k, a, c0, on ? cgF : 0)}" stroke-width="${k === "grid" ? .7 : 1}"/></svg>`); q.setAttribute("aria-label", L(n)); q.setAttribute("aria-pressed", on);
    q.onclick = () => { if (on && k === "spiral") cgF = (cgF + 1) % 4; else if (on && k === "triangle") cgF ^= 1; cgK = k; store.set("cropG", k); store.set("cropF", cgF); panel(true); cgDraw(); }; g.append(q); }
  const c = CG.find(x => x[0] === cgK), p = el("p", "hint cgt"), s = el("b"); s.textContent = L(c[1]); p.append(s, " " + L(c[2])); b.append(g, p);
}

// ——— Chấm trên ảnh: chỗ đó thuộc vùng nào của đường cong, kéo lên xuống để đổi đúng tông đó ———
let pbOn = false, pb = null, pbK = "", pbF = null; const pbL = $("#pbl"), noCurve = () => { const a = full(final()); delete a.cv; delete a.cv3; return a; };
function pbTone(x, y) {      // độ sáng ngay trước đường cong
  const a = noCurve(), k = JSON.stringify(a); if (k !== pbK) { pbK = k; pbF = partA(a); } const W = pv.width, H = pv.height, x0 = clamp(Math.round(x * W) - 2, 0, Math.max(0, W - 5)), y0 = clamp(Math.round(y * H) - 2, 0, Math.max(0, H - 5)), d = pv.getContext("2d").getImageData(x0, y0, Math.min(5, W), Math.min(5, H)).data, s = [0, 0, 0], n = d.length / 4;
  for (let i = 0; i < d.length; i++) if (i % 4 < 3) s[i % 4] += d[i] / 255 / n; const c = pbF(...s); return clamp(.2126 * c[0] + .7152 * c[1] + .0722 * c[2]);
}
function pbAt(sx, sy) { const x = clamp((sx - box.x) / box.w), y = clamp((sy - box.y) / box.h); pb = { x, y, t: pbTone(x, y), g: gen }; curveDraw(); }
const pbOut = (T, t) => { const v = t * 256, i = Math.min(255, v | 0); return T[i] + (T[i + 1] - T[i]) * (v - i); };
/// Phần vẽ thêm trên khung đường cong. x0, y0: góc khung trong khung xem.
function pbSvg(w, h, x0, y0, T) {
  pbL.hidden = !pbOn || !curveOn || hold; if (!pbOn) return ""; if (pb && pb.g !== gen) pb = null; if (!pb) { pbL.textContent = L("Rê trên ảnh để xem vùng, kéo vòng tròn lên xuống để chỉnh"); return ""; }
  const o = pbOut(T, pb.t), X = pb.t * w, Y = (1 - o) * h, px = box.x + pb.x * box.w - x0, py = box.y + pb.y * box.h - y0, pc = v => Math.round(v * 100) + "%"; pbL.textContent = L(["Vùng tối", "Trung tính", "Vùng sáng"][pb.t < .25 ? 0 : pb.t < .75 ? 1 : 2]) + " · " + pc(pb.t) + (Math.abs(o - pb.t) > .004 ? " → " + pc(o) : "");
  return `<path d="M${X} ${Y}V${h}" stroke="#f5e3bb" stroke-dasharray="3 4"/><circle cx="${X}" cy="${Y}" r="5.500" fill="#f5e3bb" stroke="#0008"/><circle cx="${px}" cy="${py}" r="17" stroke="#0007" stroke-width="4"/><circle cx="${px}" cy="${py}" r="17" stroke="#f5e3bb" stroke-width="2"/><circle cx="${px}" cy="${py}" r="2" fill="#f5e3bb"/>`;
}
function pbDown(e) {
  const at = rel(e), near = pb && Math.hypot(at[0] - box.x - pb.x * box.w, at[1] - box.y - pb.y * box.h) < 34, H = cvS.getBoundingClientRect().height; if (!near) pbAt(...at); let how = "", p = null, i = -1, y0 = 0, off = 0;
  cvS.onpointermove = v => {
    const q = rel(v), dx = q[0] - at[0], dy = q[1] - at[1];
    if (!how) { if (Math.hypot(dx, dy) < 5) return; how = (near || e.pointerType === "mouse") && Math.abs(dy) > Math.abs(dx) ? "pin" : "go"; if (how === "pin") { p = cvP().map(c => c.slice()); i = p.findIndex(c => Math.abs(c[0] - pb.t) < .045); if (i < 0) { const n = [pb.t, pbOut(curveLUT(p), pb.t)]; p.push(n); p.sort((a, b) => a[0] - b[0]); i = p.indexOf(n); } y0 = p[i][1]; off = dy > 0 ? 5 : -5; } }
    if (how === "go") return pbAt(...q); p[i][1] = clamp(y0 - (dy - off) / H); cvD = i; st.u.cv = p.map(c => c.slice()); st.u.cvk = "own"; delete st.nu; dragging = true; draw(); curveDraw();
  };
  cvS.onpointerup = cvS.onpointercancel = () => { cvS.onpointermove = null; cvD = -1; dragging = false; if (how === "pin") { stepName = "Đường cong"; draw(); commit(); panel(true); } else if (!how && near && cvTwice(e)) { const q = cvP().map(c => c.slice()), j = q.findIndex((c, x) => x && x < q.length - 1 && Math.abs(c[0] - pb.t) < .045); if (j > 0) cvBack(q, j); else curveDraw(); } else curveDraw(); };
}
$("#cv").addEventListener("pointermove", e => { if (pbOn && e.pointerType === "mouse" && !e.buttons) pbAt(...rel(e)); });

// ——— Tương phản đều: kéo cả ba kênh cùng một mức nên màu giữ nguyên ———
/// Bỏ 0,1% điểm ở mỗi đầu biểu đồ gộp ba kênh. Trả về [đen, trắng] 0…255, hoặc null khi hai đầu đã đủ.
function monoEnds(d) {
  const n = new Uint32Array(256); for (let i = 0; i < d.length; i += 4) { n[d[i]]++; n[d[i + 1]]++; n[d[i + 2]]++; } const cut = Math.floor(d.length / 4 * 3 * .001); let a = 0, b = 255, s = n[0]; while (a < 255 && s <= cut) s += n[++a]; s = n[255]; while (b > 0 && s <= cut) s += n[--b];
  if (b - a <= 2 || !(a > 1 || b < 254)) return null; if (b - a < 64) { const lo = Math.max(Math.max(0, b - 64), Math.min(Math.min(a, 191), (a + b) / 2 * (1 - 64 / 255))); return [lo, lo + 64]; } return [a, b];      // ảnh gần một tông: không kéo quá bốn lần, khỏi vỡ
}
function monoCurve() {      // đo trên ảnh ngay dưới đường cong, đủ cỡ khung xem
  const a = noCurve(), z = neutral(); for (const k of ["vibrance", "saturation", "clarity", "texture", "vignette", "grain", "glow", "sharpen", "noise", "mono", "gradeBalance", "hsl", "gs", "gm", "gh"]) a[k] = z[k]; a.vibrance = -a.dehaze * .15; delete a.kt; delete a.cal;
  eng.render(a, { n: 33 }); const v = $("#view"), c = canvas(v.width, v.height), x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(v, 0, 0); const r = monoEnds(x.getImageData(0, 0, c.width, c.height).data); c.width = 1; return r && [[r[0] / 255, 0], [r[1] / 255, 1]];
}

// ——— Gợi ý phân tông (Color Grading) theo ảnh ———
const GPN = ["Đỏ cam: kiểu retro Mỹ, khó dùng, giữ Độ đậm thấp", "Cam vàng: hợp Trung tính, nơi có da, gần như ảnh nào cũng dùng được", "Vàng xanh lá: Trung tính tới Vùng sáng, da tươi, hợp vintage", "Xanh ngọc: hợp Vùng tối để cân màu nóng, ảnh trong sáng thì thêm ở Vùng sáng", "Tím hồng: hợp Vùng sáng, tông hồng cam"], GZ = ["gs", "gm", "gh"];
const gpNote = h => { const x = (h % 360 + 360) % 360; return GPN[x < 37 || x >= 345 ? 0 : x < 70 ? 1 : x < 150 ? 2 : x < 236 ? 3 : 4]; };
let gpKey = "", gpVal = null;
/// Số đo của ảnh khi chưa phủ màu: tỉ lệ ba vùng, các màu đang có, da nằm vùng nào.
function gradeRead() {
  const own = GZ.map(k => st.u[k]); for (const k of GZ) st.u[k] = [0, 0]; const a = final(); GZ.forEach((k, i) => { st.u[k] = own[i]; }); const key = gen + JSON.stringify(a); if (key === gpKey) return gpVal; const o = smartRender(P, a), n = P.n, who = a.mono > .5 || a.saturation <= -90 ? null : daMap(P), r = { L: 0, chroma: 0, share: [0, 0, 0], skin: 0, skinY: 0, blue: 0, green: 0, warm: 0, pink: 0 };
  for (let i = 0; i < n; i++) {
    const y = .2126 * o[i * 3] + .7152 * o[i * 3 + 1] + .0722 * o[i * 3 + 2], [l, p, q] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]), c = Math.hypot(p, q), h = (Math.atan2(q, p) * 180 / Math.PI + 360) % 360; r.share[y < .25 ? 0 : y < .75 ? 1 : 2] += 1 / n; r.L += l / n; r.chroma += c / n;
    if (who?.on[i]) { r.skin++; r.skinY += y; continue; } if (c <= .035) continue; if (h >= 200 && h < 290) r.blue += 1 / n; else if (h >= 105 && h < 175) r.green += 1 / n; else if (h >= 30 && h < 105) r.warm += 1 / n; else if (h >= 330 || h < 30) r.pink += 1 / n;
  }
  r.skinY = r.skin ? r.skinY / r.skin : .55; r.skin /= n; r.zone = r.skinY < .25 ? 0 : r.skinY < .75 ? 1 : 2; gpKey = key; return gpVal = r;
}
/// Sáu bộ màu xếp theo mức hợp với ảnh: [tên, vì sao, tối, giữa, sáng].
function gradePicks(r) {
  const who = r.skin > .015, k = clamp(1.15 - (r.chroma - .06) * 5, .65, 1.2), z = (h, s) => [h, Math.max(1, Math.round(s * k))], sk = (q, h, s) => who && r.zone === q && !(h >= 20 && h <= 70) ? z(42, Math.min(s, 5)) : z(h, s), up = clamp((r.L - .6) / .16), top = who && r.zone === 2;
  return [[.3 + .45 * up + (r.chroma < .06 ? .08 : 0), "Trong trẻo", "Trắng mát, tối ấm nhẹ: nền và áo trắng sạch, ảnh có chiều sâu", z(25, 4), sk(1, 193, 4), top ? z(230, 3) : z(230, 6)],
    [.46 + (who ? .24 : 0) + Math.min(.12, r.warm * .3) - .12 * up, "Nóng lạnh", "Cam vàng giữ da ấm, xanh ngọc ở vùng tối làm chủ thể nổi", z(205, 11), z(45, 8), z(45, 6)],
    [.32 + Math.min(.4, r.green * 1.2) + (who ? .04 : 0), "Vintage", "Vàng xanh lá ở vùng sáng, xanh ngọc ở vùng tối: hoài cổ, da vẫn tươi", z(200, 9), z(50, 8), top ? z(58, 6) : z(92, 8)],
    [.26 + Math.min(.3, r.warm * .7) - (who ? .08 : 0), "Retro Mỹ", "Đỏ cam ở trung tính, giữ nhẹ để không ám đỏ", z(188, 7), z(who ? 30 : 20, who ? 5 : 7), z(42, 9)],
    [.28 + Math.min(.42, r.pink * 1.6 + (r.warm > .2 && r.blue > .08 ? .18 : 0)), "Hồng cam", "Hồng tím ở vùng sáng hợp hoàng hôn, hoa, trời chiều", z(215, 7), z(34, 6), top ? z(345, 3) : z(318, 7)],
    [.24 + Math.min(.42, r.blue * 1.1) - (who ? .14 : 0), "Xanh mát", "Xanh ngọc cho biển, trời; vùng sáng ấm nhẹ để không lạnh cả ảnh", z(212, 10), sk(1, 192, 5), z(46, 4)]].map((p, i) => [p, i]).sort((a, b) => b[0][0] - a[0][0] || a[1] - b[1]).map(p => p[0].slice(1));
}
const gpDot = ([h, s]) => { const S1 = Math.min(1, .35 + s / 22), v = .92, l = v * (1 - S1 / 2); return `<i style="background:hsl(${h} ${Math.round((v - l) / Math.min(l, 1 - l) * 100)}% ${Math.round(l * 100)}%)"></i>`; };
function gradeRow() {
  const r = el("div", "row gpr"), R = gradeRead(); gradePicks(R).forEach(([n, why, ...z], i) => {
    const on = GZ.every((k, j) => st.u[k][0] === z[j][0] && st.u[k][1] === z[j][1]), q = el("button", "chip gp" + (on ? " on" : ""), `<span>${z.map(gpDot).join("")}</span>`); q.append((i ? "" : "★ ") + L(n)); q.setAttribute("aria-pressed", on);
    q.onclick = () => { GZ.forEach((k, j) => { st.u[k] = on ? [0, 0] : z[j].slice(); }); delete st.nu; stepName = "Phân tông"; draw(); commit(); panel(true); toast(on ? "Đã bỏ phân tông" : why); }; r.append(q);
  }); return r;
}
function gradeNote(z) {
  const p = el("p", "hint gpn"), [h, s] = st.u[z]; if (s > 0) { p.textContent = L(gpNote(h)); return p; } const r = gradeRead(), f = r.share.map(v => Math.round(v * 100)), k = r.skin > .015;
  p.textContent = (en ? `Shadows ${f[0]}% · Mids ${f[1]}% · Highlights ${f[2]}%` : `Tối ${f[0]}% · Giữa ${f[1]}% · Sáng ${f[2]}%`) + (k ? (en ? " · Skin in " : " · Da ở ") + L(["Vùng tối", "Trung tính", "Vùng sáng"][r.zone]) : ""); return p;
}

// ——— Preset: lưu trong máy này, nhập và xuất .xmp .dng của Lightroom ———
const PMIX = ["Red", "Orange", "Yellow", "Green", "Aqua", "Blue", "Purple", "Magenta"], PCAL = [["rH", "RedHue"], ["rS", "RedSaturation"], ["gH", "GreenHue"], ["gS", "GreenSaturation"], ["bH", "BlueHue"], ["bS", "BlueSaturation"], ["tint", "ShadowTint"]], xesc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const bseq = s => new TextEncoder().encode(s), bfind = (u, s, from) => { for (let i = u.indexOf(s[0], from); i >= 0 && i + s.length <= u.length; i = u.indexOf(s[0], i + 1)) { let j = 1; while (j < s.length && u[i + j] === s[j]) j++; if (j === s.length) return i; } return -1; };
const bback = (u, s, lo, hi) => { for (let i = u.lastIndexOf(s[0], hi - s.length); i >= lo; i = i ? u.lastIndexOf(s[0], i - 1) : -1) { let j = 1; while (j < s.length && u[i + j] === s[j]) j++; if (j === s.length) return i; } return -1; };
/// Đoạn XMP có nhiều thông số chỉnh nhất trong tệp; mỗi chỗ đóng ghép với chỗ mở gần nhất phía trước.
function prePacket(u) {
  const a = bseq("<x:xmpmeta"), z = bseq("</x:xmpmeta>"); let from = 0, best = "", top = 0; const cnt = s => s.split("crs:").length - 1, dec8 = (p, q) => new TextDecoder().decode(u.subarray(p, q));
  for (let e; (e = bfind(u, z, from)) >= 0;) { const s = bback(u, a, Math.max(from, e - 8388608), e); from = e + z.length; if (s < 0) continue; const t = dec8(s, from), n = cnt(t); if (n > top) { top = n; best = t; } } if (best) return best;
  if (u.length > 4194304) return ""; const s = bfind(u, bseq("<rdf:RDF"), 0), e = s < 0 ? -1 : bfind(u, bseq("</rdf:RDF>"), s), t = e < 0 ? "" : dec8(s, e + 10); return cnt(t) ? t : "";
}
/// Mọi cặp tên, giá trị crs của cả ảnh; phần trong mặt nạ, lớp chỉnh cục bộ thì bỏ.
function preParse(x) {
  if (!x || /<!DOCTYPE|<!ENTITY/i.test(x)) return null; const o = { at: Object.create(null), lists: Object.create(null), name: "" }, bad = n => n.startsWith("crs:") && /Correction|MaskGroup|RetouchAreas|Look/.test(n), d = new DOMParser().parseFromString(x, "application/xml");
  if (d.querySelector("parsererror")) { for (const m of x.matchAll(/crs:(\w+)\s*=\s*"([^"]*)"/g)) if (o.at[m[1]] === undefined) o.at[m[1]] = m[2]; return Object.keys(o.at).length ? o : null; }
  (function go(e, key) {
    const n = e.nodeName; if (bad(n)) return; for (const a of e.attributes) if (a.name.startsWith("crs:")) { const k = a.name.slice(4); if (k === "Name") o.name ||= a.value; else if (o.at[k] === undefined) o.at[k] = a.value; }
    const kids = [...e.children], t = kids.length ? "" : e.textContent.trim(); if (n.startsWith("crs:") || n === "dc:title") key = n; if (t) { if (n === "rdf:li") { if (key === "crs:Name" || key === "dc:title") o.name ||= t; else if (key) (o.lists[key.slice(4)] ||= []).push(t); } else if (n.startsWith("crs:") && o.at[n.slice(4)] === undefined) o.at[n.slice(4)] = t; } for (const k of kids) go(k, key);
  })(d.documentElement, ""); return Object.keys(o.at).length || Object.keys(o.lists).length ? o : null;
}
/// Bốn thanh Shadows, Darks, Lights, Highlights: mỗi thanh nâng hạ một phần tư đường cong, hai đầu đứng yên.
function preBend(c, q) { const T = curveLUT(c); let last = 0; return [0, .125, .25, .375, .5, .625, .75, .875, 1].map(x => { let y = pbOut(T, x); [.125, .375, .625, .875].forEach((m, i) => { y += q[i] / 100 * .11 * Math.max(0, 1 - Math.abs(x - m) / .25) * Math.min(1, 8 * x * (1 - x)); }); return [x, last = Math.max(last, clamp(y))]; }); }
/// Thông số Lightroom → preset. miss: phần tệp có mà web không mang sang được.
function preFrom(r, name) {
  const v = (...k) => { for (const n of k) { const s = r.at[n]?.trim().replace(",", "."), x = s ? Number(s) : NaN; if (Number.isFinite(x)) return x; } return null; }, lim = (x, m = 100) => clamp(x ?? 0, -m, m), u = neutral(), miss = [];
  Object.assign(u, { exposure: lim(v("Exposure2012", "Exposure"), 4), contrast: lim(v("Contrast2012", "Contrast")), highlights: lim(v("Highlights2012")), shadows: lim(v("Shadows2012")), whites: lim(v("Whites2012")), blacks: lim(v("Blacks2012")), texture: lim(v("Texture")), clarity: lim(v("Clarity2012", "Clarity")), dehaze: lim(v("Dehaze")), vibrance: lim(v("Vibrance")), saturation: lim(v("Saturation")), vignette: lim(v("PostCropVignetteAmount")), grain: Math.max(0, lim(v("GrainAmount"))), noise: Math.max(0, lim(v("LuminanceSmoothing"))), temp: lim(v("IncrementalTemperature")), tint: lim(v("IncrementalTint")) });
  const sh = v("Sharpness"); if (sh !== null) u.sharpen = clamp(sh - 40, 0, 100); const K = v("Temperature"); if (K > 1000 && r.at.WhiteBalance !== "As Shot") miss.push(L("Nhiệt độ") + " " + Math.round(K) + " K");      // 40 là mức nét sẵn của Lightroom; số Kelvin chỉ đúng cho riêng tấm RAW đó
  PMIX.forEach((n, i) => { u.hsl[i] = ["Hue", "Saturation", "Luminance"].map(t => lim(v(t + "Adjustment" + n))); }); if (/^true$/i.test(r.at.ConvertToGrayscale || "")) { u.mono = 1; u.hsl = neutral().hsl; }
  const zone = (h, s) => { const x = Math.max(0, lim(v(s))); return x > 0 ? [clamp(v(h) ?? 0, 0, 360), x] : [0, 0]; }; u.gs = zone("SplitToningShadowHue", "SplitToningShadowSaturation"); u.gm = zone("ColorGradeMidtoneHue", "ColorGradeMidtoneSat"); u.gh = zone("SplitToningHighlightHue", "SplitToningHighlightSaturation"); u.gradeBalance = lim(v("SplitToningBalance"));
  const cv = ["", "Red", "Green", "Blue"].map(n => { const p = (r.lists["ToneCurvePV2012" + n] || !n && r.lists.ToneCurve || []).map(s => s.split(",").map(Number)).filter(c => c.length === 2 && c.every(Number.isFinite)).map(c => c.map(x => clamp(x / 255))).sort((a, b) => a[0] - b[0]).filter((c, i, l) => !i || c[0] > l[i - 1][0]); return p.length > 1 && p.some(c => Math.abs(c[0] - c[1]) > .002) ? p : null; }), par = ["Shadows", "Darks", "Lights", "Highlights"].map(n => v("Parametric" + n) ?? 0);
  if (par.some(Boolean)) cv[0] = preBend(cv[0] || [[0, 0], [1, 1]], par); if (cv[0]) { u.cv = cv[0]; u.cvk = "own"; } if (cv[1] || cv[2] || cv[3]) u.cv3 = cv.slice(1); const cal = {}; for (const [k, n] of PCAL) { const x = lim(v(n)); if (x) cal[k] = x; } if (Object.keys(cal).length) u.cal = cal;
  if (["ColorGradeShadowLum", "ColorGradeMidtoneLum", "ColorGradeHighlightLum", "ColorGradeGlobalSat", "ColorGradeGlobalLum"].some(k => v(k))) miss.push(L("Độ sáng và màu chung của Color Grading")); const cp = r.at.CameraProfile; if (cp && !["Embedded", "Adobe Standard", "Default Color"].includes(cp)) miss.push(cp); if (r.at.LensProfileEnable === "1") miss.push(L("Sửa méo ống kính"));
  return JSON.stringify(u) === JSON.stringify(neutral()) ? null : { name: (name || r.name || "Lightroom").slice(0, 80), s: { look: "", str: 1, u }, miss };
}
/// Đọc một tệp người dùng chọn. Tệp do web này xuất thì lấy lại trọn từng thông số.
async function preRead(f) {
  const M = 25165824, big = f.size > 67108864, u = new Uint8Array(big ? await new Blob([f.slice(0, M), f.slice(f.size - M)]).arrayBuffer() : await f.arrayBuffer()), x = prePacket(u); if (!x) return null; const own = x.match(/fujix:Web="([A-Za-z0-9+/=]+)"/), base = f.name.replace(/\.[^.]+$/, "");
  if (own) try { const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(own[1]), c => c.charCodeAt(0)))), s = preClean(p.s); if (s) return { name: String(p.name || base).slice(0, 80), s, miss: [] }; } catch { }
  const r = preParse(x); return r && preFrom(r, r.name || base);
}
/// Chỉ nhận đúng các trường đã biết, đúng kiểu số: preset cũ, preset từ tệp lạ đều qua đây.
function preClean(s) {
  if (!s || typeof s !== "object" || !s.u) return null; const u = neutral(), num = (v, m) => Number.isFinite(v) ? clamp(v, -m, m) : 0, pts = c => { const p = Array.isArray(c) ? c.filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [clamp(q[0]), clamp(q[1])]).sort((a, b) => a[0] - b[0]) : []; return p.length > 1 ? p : null; };
  for (const k of SCALARS) u[k] = num(s.u[k], k === "exposure" ? 5 : 150); u.mono = clamp(u.mono); if (Array.isArray(s.u.hsl)) for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) u.hsl[i][j] = num(s.u.hsl[i]?.[j], 100); for (const k of GZ) u[k] = [num(s.u[k]?.[0], 360), Math.max(0, num(s.u[k]?.[1], 100))]; if (Array.isArray(s.u.gain)) u.gain = [num(s.u.gain[0], 5), num(s.u.gain[1], 5)];
  const cv = pts(s.u.cv); if (cv) { u.cv = cv; u.cvk = ["airy", "deep", "mono"].includes(s.u.cvk) ? s.u.cvk : "own"; } if (Array.isArray(s.u.cv3)) { const c = [0, 1, 2].map(i => pts(s.u.cv3[i])); if (c.some(Boolean)) u.cv3 = c; } if (s.u.cal && typeof s.u.cal === "object") { u.cal = {}; for (const [k] of PCAL) if (num(s.u.cal[k], 100)) u.cal[k] = num(s.u.cal[k], 100); }
  if (s.u.kt && typeof s.u.kt === "object") { const kt = {}; for (const k in KTS) { const q = s.u.kt[k]; if (!q || typeof q !== "object") continue; const o = kt[k] = {}; for (const n in q) if (Number.isFinite(q[n])) o[n] = clamp(q[n], -400, 400); if (Array.isArray(q.skin) && q.skin.length === 3 && q.skin.every(Number.isFinite)) o.skin = q.skin.slice(); o.v = clamp(o.v ?? 1, .05, 1.5); } if (Object.keys(kt).length) u.kt = kt; }
  const o = { look: byId[s.look] ? s.look : "", str: clamp(Number.isFinite(s.str) ? s.str : 1, 0, 1.5), u }; if (s.dr === null) o.dr = null; else if (Number.isFinite(s.dr)) o.dr = clamp(s.dr, 0, 100); if (o.look && s.rx && s.rx.look === o.look) o.rx = copy(s.rx); if (Array.isArray(s.ly) && s.ly.length) { const ly = typeof ptsCleanLayers === "function" ? ptsCleanLayers(s.ly) : copy(s.ly); if (ly.length) o.ly = ly; } return o;
}
const preNow = () => { const s = { look: st.nl ? "" : st.look, str: st.str, dr: st.dr, u: st.nu ? neutral() : copy(st.u) }; if (st.rx && st.rx.look === s.look) s.rx = rxBare(st.rx); if (!st.nly && st.ly?.length) s.ly = copy(st.ly); return s; }, preAll = () => { const a = store.get("presets", []); return Array.isArray(a) ? a.filter(p => p && p.s && p.name) : []; };
const prePut = a => { try { localStorage.setItem("fujix.presets", JSON.stringify(a)); return true; } catch { toast("Không lưu được preset"); return false; } };
function preApply(p) { const s = preClean(p.s); if (!s || !S || busy) return false; ktFlush(); st = { ...fresh(), ...s, dr: s.dr === undefined ? st.dr : s.dr, c: st.c, er: st.er }; if (st.u.kt) ktAgain(st); ensureFix(); stepName = p.name; draw(); LEARN.swapped(); commit(); panel(); toast(L("Đã áp") + ": " + p.name); return true; }
/// Màu phim và các lớp phủ quy ra đường cong từng kênh và HSL: đo thang xám 15 nấc với 8 ô màu. Các thanh người dùng kéo không tính ở đây vì đã ghi thẳng.
function preMeasure(s) {
  const u = s.u, keep = neutral(); for (const k of ["temp", "tint", "fade", "mono"]) keep[k] = u[k]; for (const k of ["gain", "cv", "cv3", "cal"]) if (u[k]) keep[k] = u[k]; const kt = {}; for (const k in u.kt) if (Number.isFinite(u.kt[k][{ ruc: "k", sach: "y", match: "x0" }[k] || "ev"])) kt[k] = u.kt[k]; if (Object.keys(kt).length) keep.kt = kt; const l = s.look && byId[s.look], a = l ? add(scaled(lookA(l, s.rx), s.str), keep) : keep, A = partA(a), B = partB(a), f = c => { const o = A(...c); return B ? B(...o) : o.map(v => clamp(v)); };
  const hsv = (h, s, v) => [5, 3, 1].map(n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }), q = c => f(c).map(v => Math.round(v * 255) / 255), gray = Array.from({ length: 15 }, (_, i) => q([i / 14, i / 14, i / 14])), curve = [0, 1, 2].map(k => { let last = 0; return gray.map((g, i) => [Math.round(i / 14 * 255), last = Math.max(last, Math.round(g[k] * 255))]); });
  const run = (v, k) => { const t = clamp(v) * 14, i = Math.min(13, t | 0); return (curve[k][i][1] * (1 - t + i) + curve[k][i + 1][1] * (t - i)) / 255; }; let top = 0;
  const hsl = BANDS.map(h => { const c = hsv(h, .55, .65), a = oklab(...c.map(run)), b = oklab(...q(c)), ca = Math.hypot(a[1], a[2]), cb = Math.hypot(b[1], b[2]); top = Math.max(top, cb); let d = (Math.atan2(b[2], b[1]) - Math.atan2(a[2], a[1])) * 180 / Math.PI; if (d > 180) d -= 360; if (d < -180) d += 360; if (cb < .02 || ca < .02) d = 0; return [clamp(d / 30 * 100, -60, 60), clamp((cb / Math.max(.02, ca) - 1) * 100, -100, 60), clamp((b[0] - a[0]) * 250, -50, 50)]; }); return { curve, hsl, gray: top < .012 };
}
/// sparse: tệp preset .xmp, chỉ ghi thanh nào có đụng tới. Không sparse: thông số nằm trong tệp .dng.
function preXmp(p, sparse) {
  const s = p.s, u = s.u, m = preMeasure(s), k = {}, put = (n, v, lim = 100, plain) => { const x = Math.round(clamp(v, -lim, lim)) || 0; k[n] = (x > 0 && !plain ? "+" : "") + x; }, l = s.look && byId[s.look], e = l ? add(scaled(lookA(l, s.rx), s.str), u) : u, hue = h => (h % 360 + 360) % 360, bin = b => { let t = ""; for (const c of b) t += String.fromCharCode(c); return btoa(t); };
  Object.assign(k, { Version: "15.4", ProcessVersion: "11.0", HasSettings: "True", CameraProfile: "Embedded", ToneCurveName2012: "Custom", Exposure2012: (u.exposure < 0 ? "" : "+") + clamp(u.exposure, -5, 5).toFixed(2) });
  put("Contrast2012", u.contrast); put("Highlights2012", u.highlights); put("Shadows2012", u.shadows); put("Whites2012", u.whites); put("Blacks2012", u.blacks); put("Texture", e.texture); put("Clarity2012", e.clarity + ktSoft(u)); put("Dehaze", e.dehaze); put("Vibrance", u.vibrance); put("Saturation", m.gray ? -100 : u.saturation);
  put("Sharpness", Math.max(0, 40 + e.sharpen), 150, true); put("LuminanceSmoothing", Math.max(0, e.noise), 100, true); put("GrainAmount", Math.max(0, e.grain + ktGrain(u)), 100, true); put("PostCropVignetteAmount", e.vignette); const T3 = ["Hue", "Saturation", "Luminance"]; PMIX.forEach((n, i) => T3.forEach((t, j) => put(t + "Adjustment" + n, u.hsl[i][j] + m.hsl[i][j])));
  const Z = [["SplitToningShadowHue", "SplitToningShadowSaturation", u.gs], ["ColorGradeMidtoneHue", "ColorGradeMidtoneSat", u.gm], ["SplitToningHighlightHue", "SplitToningHighlightSaturation", u.gh]]; for (const [h, s, z] of Z) { put(h, hue(z[0]), 359, true); put(s, z[1], 100, true); } put("SplitToningBalance", u.gradeBalance); const flat = c => c.every(q => Math.abs(q[0] - q[1]) <= 1);
  if (sparse) {      // lệch 1–2 mức là do làm tròn 8 bit, không phải ý của preset
    for (const [h, s] of Z) if (k[s] === "0") { delete k[h]; delete k[s]; } if (!e.sharpen) delete k.Sharpness; if (m.curve.every(flat)) delete k.ToneCurveName2012; PMIX.forEach((n, i) => T3.forEach((t, j) => { if (!u.hsl[i][j] && (Math.abs(m.hsl[i][j]) < 3 || m.gray && j === 1)) delete k[t + "Adjustment" + n]; })); delete k.CameraProfile;
    for (const n in k) if (["0", "+0.00", "-0.00"].includes(k[n]) && !n.endsWith("Hue") && n !== "Sharpness") delete k[n]; const id = (p.id || "").replace(/-/g, "").toUpperCase().padEnd(32, "0").slice(0, 32); Object.assign(k, { PresetType: "Normal", Cluster: "", UUID: id, SupportsAmount: "True", SupportsColor: "True", SupportsMonochrome: "True", SupportsHighDynamicRange: "True", SupportsNormalDynamicRange: "True", SupportsSceneReferred: "True", SupportsOutputReferred: "True" });
  }
  const seq = (n, c) => sparse && flat(c) ? "" : `   <crs:${n}><rdf:Seq>${c.map(q => `<rdf:li>${q[0]}, ${q[1]}</rdf:li>`).join("")}</rdf:Seq></crs:${n}>\n`, alt = (n, t) => `   <${n}><rdf:Alt><rdf:li xml:lang="x-default">${xesc(t)}</rdf:li></rdf:Alt></${n}>\n`, own = bin(bseq(JSON.stringify({ name: p.name, s })));
  const x = `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">\n  <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:crs="http://ns.adobe.com/camera-raw-settings/1.0/" xmlns:fujix="http://ns.fujix.app/1.0/"\n   fujix:Web="${own}"\n${Object.keys(k).sort().map(n => `   crs:${n}="${k[n]}"`).join("\n")}>\n${sparse ? alt("crs:Name", p.name) + alt("crs:Group", "Fujix") : alt("dc:title", p.name)}${seq("ToneCurvePV2012", [[0, 0], [255, 255]])}${seq("ToneCurvePV2012Red", m.curve[0])}${seq("ToneCurvePV2012Green", m.curve[1])}${seq("ToneCurvePV2012Blue", m.curve[2])}  </rdf:Description>\n</rdf:RDF></x:xmpmeta>`;
  return sparse ? x + "\n" : `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>\n${x}\n<?xpacket end="w"?>`;
}
/// Thẻ màu 900×600 tự vẽ: thang xám, tám màu và sắc da. Không dùng ảnh của người dùng.
function preCard() {
  const w = 900, h = 600, d = new Uint8ClampedArray(w * h * 4), skin = [[.95, .8, .7], [.86, .67, .55], [.74, .54, .42], [.5, .34, .26]], hu = [[.78, .22, .2], [.88, .52, .2], [.9, .8, .3], [.35, .6, .3], [.25, .65, .65], [.25, .42, .78], [.48, .33, .7], [.8, .35, .6]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, g = (x * 11 / w | 0) / 10, c = y < 200 ? [g, g, g] : y < 400 ? hu[x * 8 / w | 0].map(v => v * (1.08 - .35 * (y - 200) / 200)) : skin[x * 4 / w | 0].map(v => v * (1.02 - .3 * (y - 400) / 200)); for (let k = 0; k < 3; k++) d[i + k] = Math.round(c[k] * 255); d[i + 3] = 255; } return { w, h, d };
}
/// Tệp .dng nhẹ: thẻ màu tuyến tính 16 bit + ảnh xem trước đã áp preset + thông số kiểu Lightroom. Cùng cách ghi với PhotoDNG.swift.
async function preDng(p) {
  const { w, h, d } = preCard(), s = p.s, l = s.look && byId[s.look], a = l ? add(scaled(lookA(l, s.rx), s.str), s.u) : s.u, A = partA(a), B = partB(a), memo = new Map(), c = canvas(w, h), x = c.getContext("2d"), m = x.createImageData(w, h), lin16 = Array.from({ length: 256 }, (_, i) => Math.round(dec(i / 255) * 65535)), raw = new Uint8Array(w * h * 6);
  for (let i = 0; i < w * h; i++) { const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2], k = r << 16 | g << 8 | b; let o = memo.get(k); if (!o) { const q = A(r / 255, g / 255, b / 255); o = (B ? B(...q) : q).map(v => Math.round(clamp(v) * 255)); memo.set(k, o); } m.data[i * 4] = o[0]; m.data[i * 4 + 1] = o[1]; m.data[i * 4 + 2] = o[2]; m.data[i * 4 + 3] = 255; [r, g, b].forEach((v, j) => { const z = lin16[v]; raw[i * 6 + j * 2] = z & 255; raw[i * 6 + j * 2 + 1] = z >> 8; }); }
  x.putImageData(m, 0, 0); const jb = await new Promise(r => c.toBlob(r, "image/jpeg", .88)); if (!jb) throw new Error("toBlob"); const jpg = new Uint8Array(await jb.arrayBuffer()), tw = 256, th = 171, t = canvas(tw, th), tx = t.getContext("2d"); tx.imageSmoothingQuality = "high"; tx.drawImage(c, 0, 0, tw, th); const td = tx.getImageData(0, 0, tw, th).data, thumb = new Uint8Array(tw * th * 3); for (let i = 0; i < tw * th; i++) for (let k = 0; k < 3; k++) thumb[i * 3 + k] = td[i * 4 + k];
  return preTiff(raw, w, h, thumb, tw, th, jpg, w, h, bseq(preXmp(p)));
}
function preTiff(raw, w, h, thumb, tw, th, jpg, jw, jh, xmp) {
  let sub = [2, 2]; for (let i = 2; i + 12 < jpg.length && jpg[i] === 255; i += 2 + (jpg[i + 2] << 8 | jpg[i + 3])) if (jpg[i + 1] >= 0xC0 && jpg[i + 1] <= 0xC2) { sub = [jpg[i + 11] >> 4, jpg[i + 11] & 15]; break; }
  const mk = (sz, v, f) => { const b = new Uint8Array(v.length * sz), D = new DataView(b.buffer); v.forEach((q, i) => f(D, i * sz, q)); return b; }, s = (id, ...v) => [id, 3, v.length, mk(2, v, (D, o, q) => D.setUint16(o, q, true))], n = (id, ...v) => [id, 4, v.length, mk(4, v, (D, o, q) => D.setUint32(o, q, true))], a = (id, t) => { const b = bseq(t + "\0"); return [id, 2, b.length, b]; }, by = (id, b) => [id, 1, b.length, b];
  const q = (id, v, sign) => [id, sign ? 10 : 5, v.length, mk(8, v, (D, o, x) => { D.setInt32(o, Math.round(x * 1e4), true); D.setInt32(o + 4, 1e4, true); })], f = (id, v) => [id, 11, v.length, mk(4, v, (D, o, x) => D.setFloat32(o, x, true))], size = t => 6 + t.length * 12 + t.reduce((z, g) => z + (g[3].length > 4 ? g[3].length + 1 & ~1 : 0), 0);
  const tabs = (s1, s2, o0, o1, o2) => [[n(254, 1), n(256, tw), n(257, th), s(258, 8, 8, 8), s(259, 1), s(262, 2), a(271, "Fujix"), a(272, "Fujix Preset"), n(273, o0), s(274, 1), s(277, 3), n(278, th), n(279, thumb.length), s(284, 1), a(305, "Fujix"), n(330, s1, s2), by(700, xmp), by(50706, Uint8Array.of(1, 4, 0, 0)), by(50707, Uint8Array.of(1, 3, 0, 0)), a(50708, "Fujix"), q(50721, [3.2406, -1.5372, -.4986, -.9689, 1.8758, .0415, .0557, -.2040, 1.0570], true), q(50728, [1, 1, 1]), q(50730, [0], true), s(50778, 21), a(50936, "Fujix"), f(50940, [0, 0, 1, 1]), n(51110, 1)],
    [n(254, 0), n(256, w), n(257, h), s(258, 16, 16, 16), s(259, 1), s(262, 34892), n(273, o1), s(277, 3), n(278, h), n(279, raw.length), s(284, 1), s(50714, 0, 0, 0), n(50717, 65535, 65535, 65535), q(50718, [1, 1]), n(50719, 0, 0), n(50720, w, h)], [n(254, 1), n(256, jw), n(257, jh), s(258, 8, 8, 8), s(259, 7), s(262, 6), n(273, o2), s(277, 3), n(278, jh), n(279, jpg.length), s(284, 1), s(530, ...sub), s(531, 1)]];
  const t0 = tabs(0, 0, 0, 0, 0), a0 = 8, a1 = a0 + size(t0[0]), a2 = a1 + size(t0[1]), d0 = a2 + size(t0[2]), d1 = d0 + thumb.length + 3 & ~3, d2 = d1 + raw.length, t = tabs(a1, a2, d0, d1, d2), o = new Uint8Array(d2 + jpg.length), D = new DataView(o.buffer); o.set([73, 73, 42, 0, 8, 0, 0, 0]);
  t.forEach((g, i) => { const at = [a0, a1, a2][i]; g.sort((x, y) => x[0] - y[0]); D.setUint16(at, g.length, true); let e = at + 2, x = at + 6 + g.length * 12; for (const [id, ty, c, b] of g) { D.setUint16(e, id, true); D.setUint16(e + 2, ty, true); D.setUint32(e + 4, c, true); if (b.length <= 4) o.set(b, e + 8); else { D.setUint32(e + 8, x, true); o.set(b, x); x += b.length + 1 & ~1; } e += 12; } }); o.set(thumb, d0); o.set(raw, d1); o.set(jpg, d2); return o;
}
async function preOut(p, dng) {
  try {
    const q = { ...p, s: preClean(p.s) }, nm = p.name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ").trim() || "Fujix", f = new File([dng ? await preDng(q) : preXmp(q, true)], nm + (dng ? ".dng" : ".xmp"), { type: dng ? "image/x-adobe-dng" : "application/rdf+xml" });
    if (matchMedia("(pointer:coarse)").matches && navigator.canShare?.({ files: [f] })) { try { return await navigator.share({ files: [f] }); } catch (e) { if (e.name === "AbortError") return; } } const a = el("a"), u = URL.createObjectURL(f); a.href = u; a.download = f.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
  } catch (e) { console.error(e); toast("Chưa tạo được tệp, bạn thử lại"); }
}
let preBox = null; const preFile = $("#pfile");
function preList(first) {
  const u = preBox; if (!u || !first && !u.isConnected) return; u.innerHTML = ""; const all = preAll();
  if (S) { const f = el("form", "prs"), i = el("input"), b = el("button", "big", L("Lưu preset")), cur = byId[st.look]; i.type = "text"; i.maxLength = 60; i.placeholder = L("Tên preset"); i.setAttribute("aria-label", L("Tên preset")); i.value = u.dataset.nm ?? (cur && !st.nl ? lname(cur) : "Preset " + (all.length + 1)); i.oninput = () => { u.dataset.nm = i.value; }; f.append(i, b); f.onsubmit = e => { e.preventDefault(); const n = i.value.trim(); if (!n) return i.focus(); delete u.dataset.nm; i.blur(); if (prePut([{ id: crypto.randomUUID?.() || String(Date.now()), name: n, date: Date.now(), s: preNow() }, ...all])) toast("Đã lưu preset"); preList(); }; u.append(f); }
  const g = el("button", "big sec", L("Nhập .xmp, .dng")); g.onclick = () => preFile.click(); u.append(g); if (!all.length) u.append(el("p", "mut", L("Chưa có preset nào. Chỉnh ảnh xong, đặt tên rồi bấm Lưu preset để dùng lại cho ảnh khác.")));
  for (const p of all) { const r = el("div", "prr"), n = el("button", "prn"), acts = el("div", "pra"); n.textContent = p.name; n.onclick = () => { if (!S) return toast("Mở một ảnh để áp preset"); if (preApply(p)) u.closest(".dlg").remove(); }; const del = el("button", "", ic("x")); del.setAttribute("aria-label", L("Xoá") + ": " + p.name); del.onclick = () => { if (!del.classList.contains("sure")) { del.classList.add("sure"); del.textContent = L("Xoá"); setTimeout(() => { if (del.isConnected) { del.classList.remove("sure"); del.innerHTML = ic("x"); } }, 3000); return; } prePut(preAll().filter(q => q.id !== p.id)); preList(); };
    for (const [t, d] of [[".xmp", false], [".dng", true]]) { const q = el("button", "", t); q.setAttribute("aria-label", t + ": " + p.name); q.onclick = () => preOut(p, d); acts.append(q); } acts.append(del); r.append(n, acts); u.append(r); }
  if (all.length) u.append(el("p", "mut", L("Xuất ra .xmp cho Lightroom máy tính, .dng cho Lightroom điện thoại. Màu phim được quy ra đường cong và HSL nên gần giống.")));
}
function preOpen() { menu(false); pop("Preset", u => { preBox = u; u.classList.add("prb"); preList(true); }); }
preFile.onchange = async () => {
  const fs = [...preFile.files]; preFile.value = ""; const got = [], miss = new Set(); for (const f of fs.slice(0, 60)) { try { const p = await preRead(f); if (p) { p.miss.forEach(m => miss.add(m)); got.push({ id: crypto.randomUUID?.() || Date.now() + "-" + got.length, name: p.name, date: Date.now(), s: p.s }); } } catch (e) { console.error(e); } }
  if (!got.length) return fs.length && toast("Tệp này không có thông số chỉnh"); if (!prePut([...got, ...preAll()])) return; preList(); toast(L("Đã nhập") + ": " + (got.length > 1 ? got.length + " preset" : got[0].name) + (miss.size ? ". " + L("Không mang theo được") + ": " + [...miss].join(", ") : ""));
};
$("#mpre").onclick = preOpen;
