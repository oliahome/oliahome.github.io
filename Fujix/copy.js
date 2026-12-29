// ——— Sao chép / Dán chỉnh sửa như Lightroom, và Xuất nhiều ảnh ———
// Không chép cắt ảnh và xoá vật (chỉ đúng cho riêng một ảnh). Cân màu tự động của màu mẫu tính lại theo từng ảnh nhận.
const CPARTS = [            // icon lấy từ thanh dưới cho đồng bộ trang
  ["look", "Bộ lọc", I.look],
  ["light", "Ánh sáng", I.light],
  ["wb", "Nhiệt độ, sắc độ", '<path d="M10 13.5V5a2 2 0 014 0v8.5a4 4 0 11-4 0z"/><path d="M12 9v7"/>'],
  ["color", "Màu sắc, dải màu", I.hsl],
  ["fx", "Hiệu ứng", I.fx],
  ["detail", "Làm nét, giảm nhiễu", '<path d="M12 4l8 15H4z"/>'],
  ["curve", "Đường cong", '<path d="M4 20C10 20 14 4 20 4"/><path d="M4 4v16h16" opacity=".5"/>'],
  ["ly", "Lớp (PTs)", '<path d="M12 4l8.5 4.5L12 13 3.5 8.5z"/><path d="M4 12.5l8 4.2 8-4.2M4 16.3l8 4.2 8-4.2"/>'],
];
const CKEYS = {
  light: ["exposure", "contrast", "highlights", "shadows", "whites", "blacks"], wb: ["temp", "tint", "gain"],
  color: ["vibrance", "saturation", "mono", "gradeBalance", "hsl", "gs", "gm", "gh", "cal", "kt"],
  fx: ["clarity", "texture", "dehaze", "fade", "vignette", "grain", "glow"], detail: ["sharpen", "noise"], curve: ["cv", "cvk", "cv3"],
};
let cOn = new Set(store.get("cparts", CPARTS.map(p => p[0])));

/** Lấy các nhóm `on` từ bản chép `c` đặt vào trạng thái `s` (trả về bản mới). */
function cpApply(s, c, on) {
  const o = copy(s);
  if (on.has("light") && c.dr !== undefined) o.dr = c.dr; if (on.has("look")) { o.look = c.look && byId[c.look] ? c.look : ""; o.str = c.str; if (c.rx) o.rx = copy(c.rx); else delete o.rx; }
  for (const g in CKEYS) if (on.has(g)) for (const k of CKEYS[g]) { if (c.u[k] === undefined) delete o.u[k]; else o.u[k] = copy(c.u[k]); }
  if (on.has("ly")) { if (c.ly?.length) o.ly = typeof ptsCleanLayers === "function" ? ptsCleanLayers(c.ly) : copy(c.ly); else delete o.ly; delete o.nly; }
  return o;
}
function cpDraw() {
  const b = $("#cpl"); b.textContent = "";
  for (const [k, t, ic] of CPARTS) {
    const r = el("label", "cpr"), i = el("input"); i.type = "checkbox"; i.checked = cOn.has(k);
    i.onchange = () => { i.checked ? cOn.add(k) : cOn.delete(k); cpHead(); };
    r.append(el("span", "cpi", `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ic}</svg>`), el("b", "", L(t)), i); b.append(r);
  }
  cpHead();
}
function cpHead() { const all = cOn.size === CPARTS.length; $("#cpall").textContent = L(all ? "Bỏ chọn hết" : "Chọn hết"); $("#cpn").textContent = cOn.size + "/" + CPARTS.length; $("#cpgo").disabled = !cOn.size; }
function cpShow(o) { $("#cp").hidden = !o; if (o) { menu(false); cpDraw(); $("#cpgo").focus({ preventScroll: true }); } }
$("#mcopy").onclick = () => { if (!S) return toast("Mở một ảnh trước"); cpShow(true); };
$("#cpx").onclick = () => cpShow(false);
$("#cp").onclick = e => { if (e.target.id === "cp") cpShow(false); };
$("#cpall").onclick = () => { cOn = cOn.size === CPARTS.length ? new Set() : new Set(CPARTS.map(p => p[0])); cpDraw(); };
$("#cpgo").onclick = () => {
  store.set("cparts", [...cOn]); store.set("clip", { look: st.look, str: st.str, dr: st.dr, rx: rxBare(st.rx), u: copy(st.u), ly: !st.nly && st.ly?.length ? copy(st.ly) : undefined, on: [...cOn] });
  cpShow(false); cpMenu(); toast(L("Đã sao chép") + " " + cOn.size + " " + L("nhóm chỉnh sửa"));
};
$("#mpaste").onclick = () => {
  menu(false); const c = store.get("clip", null); if (!c) return toast("Chưa sao chép chỉnh sửa nào"); if (!S) return toast("Mở một ảnh trước");
  const n = cpApply(st, c, new Set(c.on)); if (JSON.stringify(n) === JSON.stringify(st)) return toast("Ảnh này đã giống bản chép");
  st = n; if (st.u.kt) ktAgain(st); ensureFix(); draw(); LEARN.swapped(); commit(); panel(); toast("Đã dán chỉnh sửa");
};
function cpMenu() { $("#mpaste").disabled = !store.get("clip", null); }
cpMenu();

// ——— Xuất nhiều ảnh: chọn nhiều tệp, áp chỉnh sửa của ảnh đang mở (trừ cắt, xoá vật), lưu cả loạt ———
let bFiles = [];
$("#mbatch").onclick = () => { menu(false); if (!S) return toast("Mở và chỉnh một ảnh trước, rồi xuất nhiều ảnh theo chỉnh sửa đó"); $("#bfile").click(); };
$("#bfile").onchange = async () => {
  const fs = [...$("#bfile").files]; $("#bfile").value = ""; if (!fs.length || busy || opening) return;
  const src = { look: st.look, str: st.str, dr: st.dr, rx: rxBare(st.rx), u: copy(st.u), ly: !st.nly && st.ly?.length ? copy(st.ly) : undefined }, all = new Set(CPARTS.map(p => p[0])), out = [];
  opening++; $("#app").inert = true; hdFree(); try { for (let i = 0; i < fs.length; i++) {
    $("#bprog").hidden = false; $("#bprog").textContent = L("Đang xuất") + ` ${i + 1}/${fs.length}…`;
    try {
      const s0 = S; await openFile(fs[i], 0, 0, 1); if (S === s0) continue;
      st = cpApply(fresh(), src, all); const l = byId[st.look];
      if (l && !fixes[fkey(st)]) fixes[fkey(st)] = smartFix(P, lookA(l, rxOf(l)), rxOf(l), lookA(l));
      if (st.u.kt) ktAgain(st);      // đo lại cho riêng từng ảnh
      hist = [copy(st)]; hi = 0; keep(); draw(); panel(); btns();
      busy = true; await new Promise(r => setTimeout(r, 30)); const [b] = await saveImage(); busy = false;
      out.push(new File([b], fname + "_Fujix.jpg", { type: "image/jpeg" }));
    } catch (e) { console.error(e); busy = false; }
    rebase();
  } } finally { opening--; $("#app").inert = false; setMP(store.get("mp", 0)); }
  $("#bprog").hidden = true; bFiles = out; if (TV.curId) await TV.open(TV.curId).catch(() => { });
  if (!out.length) return toast("Chưa lưu được, bạn thử lại");
  const can = navigator.canShare?.({ files: out });
  URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(out[out.length - 1]); $("#oimg").src = outUrl; outFile = null;
  $("#oshare").textContent = L(can ? "Lưu vào Ảnh" : "Tải ảnh về"); $("#otx").textContent = out.length + " " + L("ảnh") + (can ? L(". Bấm nút rồi chọn “Lưu hình ảnh”.") : ""); $("#out").hidden = false;
};
// nút Lưu của hộp kết quả: xuất nhiều ảnh thì lưu cả loạt
$("#oshare").addEventListener("click", async e => {
  if (outFile || !bFiles.length) return; e.stopImmediatePropagation();
  if (navigator.canShare?.({ files: bFiles })) { try { await navigator.share({ files: bFiles }); $("#out").hidden = true; } catch (er) { if (er.name !== "AbortError") toast("Chưa lưu được, bạn thử lại"); } }
  else { for (const f of bFiles) { const a = el("a"), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); await new Promise(r => setTimeout(r, 300)); } $("#out").hidden = true; }
}, true);
$("#save").addEventListener("click", () => { bFiles = []; }, true);
