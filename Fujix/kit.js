// Kho công thức máy Fuji: lọc, thả tim, xem thông số, áp lên ảnh; gán vào C1–C7, FS1–FS3 và ghi lịch sử. Chép vào máy qua cáp nằm ở may.js.
const SLOTS = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "FS1", "FS2", "FS3"], RF = ["Classic Chrome", "Classic Neg.", "Nostalgic Neg.", "Provia", "Velvia"];
const K = { tab: "all", film: "", fav: false, q: "", sel: [], open: "", pick: null, plan: store.get("plan", {}), done: store.get("done", {}), log: store.get("log", []) };
for (const o of [K.plan, K.done]) for (const k in o) if (!RCP[o[k]] || !SLOTS.includes(k)) delete o[k]; K.log = K.log.filter(x => RCP[x[2]]).slice(0, 200);
const kname = id => en && byId[id]?.e || byId[id]?.n || id, ksave = () => { store.set("plan", K.plan); store.set("done", K.done); store.set("log", K.log); };
const fold = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d"), khay = Object.fromEntries(Object.keys(RCP).map(id => [id, fold([byId[id]?.n, byId[id]?.e, RCP[id][0], RCP[id][15], RCP[id][16]].join(" "))]));
const klist = () => { const q = fold(K.q).split(/\s+/).filter(Boolean); return Object.keys(RCP).filter(id => byId[id] && (!K.fav || fav.has(id)) && (!K.film || RCP[id][0] === K.film) && q.every(w => khay[id].includes(w))); };
function kparams(id) {
  const r = RCP[id], s = usgn, o = [["Film", r[0]], ["Dynamic range", r[1] ? "DR" + r[1] : "Auto"], ["White balance", r[12]], ["WB shift", `R ${s(r[13])} · B ${s(r[14])}`], ["Highlight", s(r[2])], ["Shadow", s(r[3])], ["Color", s(r[4])], ["Sharpness", s(r[5])], ["Noise reduction", s(r[6])], ["Clarity", s(r[7])], ["Grain", r[8]], ["Color Chrome", r[9]], ["Chrome FX Blue", r[10]], ["Smooth skin", r[11]]];
  const g = el("dl"); for (const [k, v] of o) { const q = el("div"), a = el("dt"), z = el("dd"); a.textContent = L(k); z.textContent = v; q.append(a, z); g.append(q); } return g;
}
let kio = null;
function kthumb(id) {
  const c = canvas(TH, TH); c.className = "kt"; c.l = byId[id];
  if (thumbBase) { const k = tc[id]; if (k && k.dataset.g == gen) c.getContext("2d").drawImage(k, 0, 0); else kio.observe(c); } else { const x = c.getContext("2d"), f = full(c.l.a), A = partA(f), B = partB(f), g = x.createImageData(TH, TH); for (let y = 0; y < TH; y++) for (let i = 0; i < TH; i++) { const h = hsl2rgb(200 - i * 1.25, .42, .86 - y / 190); let o = A(...h); if (B) o = B(...o); for (let j = 0; j < 3; j++) g.data[(y * TH + i) * 4 + j] = o[j] * 255; g.data[(y * TH + i) * 4 + 3] = 255; } x.putImageData(g, 0, 0); } return c;
}
function kheart(id, after) { const h = el("button", "kh" + (fav.has(id) ? " on" : ""), ic("heart")); h.setAttribute("aria-label", L("Yêu thích")); h.setAttribute("aria-pressed", fav.has(id)); h.onclick = () => { fav.has(id) ? fav.delete(id) : fav.add(id); store.set("fav", [...fav]); after(); if (S && tab === "look") panel(true); }; return h; }
function kdraw(keep) {
  const b = $("#kb"), sy = keep ? b.scrollTop : 0; b.innerHTML = ""; kio?.disconnect(); kio = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { kio.unobserve(e.target); queue.push([e.target, e.target.l, gen]); if (queue.length === 1) requestAnimationFrame(pump); } }, { root: b, rootMargin: "200px" });
  for (const t of $("#ktabs").children) { const on = t.dataset.t === K.tab; t.classList.toggle("on", on); t.setAttribute("aria-pressed", on); } $("#kfl").hidden = K.tab !== "all" || !!K.open;
  (K.open ? kdetail : K.tab === "all" ? kgrid : K.tab === "shots" ? kshots : kslots)(b); b.scrollTop = sy; kfoot();
}
function kgrid(b) {
  const f = $("#kch"), fx = f.scrollLeft; f.innerHTML = ""; const chip = (n, on, fn, h) => { const q = el("button", "chip" + (on ? " on" : ""), h || L(n)); q.setAttribute("aria-label", L(n)); q.setAttribute("aria-pressed", on); q.onclick = () => { fn(); kdraw(); }; f.append(q); };
  chip("Yêu thích", K.fav, () => K.fav = !K.fav, ic("heart")); chip("Tất cả", !K.film, () => K.film = ""); for (const n of RF) chip(n, K.film === n, () => K.film = n); f.scrollLeft = fx;
  const ls = klist(), g = el("div", "kg"); if (K.pick) b.append(el("p", "mut", L("Chọn màu cho ô") + " " + K.pick));
  for (const id of ls) {
    const c = el("div", "kc"), m = el("button", "km"), n = K.sel.indexOf(id), t = el("span"), u = el("small"); t.textContent = kname(id); u.textContent = RCP[id][0]; m.append(kthumb(id), t, u);
    m.onclick = () => { if (K.pick) { kput(K.pick, id); K.pick = null; K.tab = "cam"; } else { K.open = id; K.y = b.scrollTop; } kdraw(); }; c.append(m, kheart(id, () => kdraw(true)));
    if (!K.pick) { const s = el("button", "ks" + (n >= 0 ? " on" : ""), n >= 0 ? String(n + 1) : "+"); s.setAttribute("aria-label", L("Chọn để gán") + ": " + kname(id)); s.setAttribute("aria-pressed", n >= 0); s.onclick = () => { if (n >= 0) K.sel.splice(n, 1); else if (K.sel.length >= SLOTS.length) return; else K.sel.push(id); kdraw(true); }; c.append(s); } g.append(c);
  }
  b.append(g); if (!ls.length) b.append(el("p", "mut", L(K.fav && !fav.size ? "Chưa có màu nào. Bấm ♥ trên một màu để lưu vào đây." : "Không có màu nào khớp.")));
}
function kdetail(b) {
  const id = K.open, r = RCP[id], w = el("div", "kd"), c = el("div"), t = kthumb(id), n = el("b"), src = el("a"), by = el("p", "mut"); n.textContent = kname(id); by.textContent = [r[15], r[16] && "@" + r[16].replace(/^@/, "")].filter(Boolean).join(" · "); src.href = r[17]; src.target = "_blank"; src.rel = "noopener noreferrer"; src.textContent = L("Xem ảnh và bài gốc") + " · " + new URL(r[17]).hostname.replace("www.", "");
  if (S && pv) try { const k = Math.min(1, 760 / Math.max(pv.width, pv.height)), v = canvas(Math.round(pv.width * k), Math.round(pv.height * k)); v.getContext("2d").drawImage(pv, 0, 0, v.width, v.height); hdE ||= new Engine(canvas(8, 8)); const a = lookA(byId[id]); fixes[id] ||= smartFix(P, a, null, a); hdE.source(v); hdE.render(add(a, fixes[id])); t.width = v.width; t.height = v.height; t.style.aspectRatio = v.width + "/" + v.height; kio.unobserve(t); t.getContext("2d").drawImage(hdE.cv, 0, 0); } catch (e) { console.error(e); }
  const top = el("div", "kr"); top.append(n, kheart(id, () => kdraw(true))); c.append(top, by, kparams(id)); if (r[18]) c.append(el("p", "mut", L("Ảnh gốc còn chỉnh thêm ở") + " " + r[18])); c.append(src); w.append(t, c); b.append(w);
}
const kput = (s, id) => { for (const k in K.plan) if (K.plan[k] === id) { delete K.plan[k]; delete K.done[k]; } K.plan[s] = id; delete K.done[s]; ksave(); };      // mỗi màu chỉ ở một ô
function kassign(ids) {
  const free = SLOTS.filter(s => !K.plan[s]); let left = 0; for (const id of ids) if (!Object.values(K.plan).includes(id)) { const s = free.shift(); if (s) kput(s, id); else left++; }
  K.sel = left ? ids.filter(id => !Object.values(K.plan).includes(id)) : []; K.open = ""; K.tab = "cam"; kdraw(); if (left) toastK(L("Hết ô trống. Gỡ bớt một ô rồi gán tiếp."));
}
const toastK = t => { $("#kn").textContent = t; clearTimeout(toastK.t); toastK.t = setTimeout(() => $("#kn").textContent = "", 5000); };
function kslots(b) {
  const g = el("div", "kss"), col = [el("div", "col"), el("div", "col")], cam = US.data?.slots || [];
  SLOTS.forEach((s, i) => {
    const id = K.plan[s], r = el("div", "ksl"), m = el("button", "kn"), l = el("b"), t = el("span"), now = cam.find(x => "C" + x.slot === s); l.textContent = s; t.textContent = id ? kname(id) : L("Trống"); if (!id) t.className = "mut"; if (now) { const z = el("small"); z.textContent = L("Trong máy") + ": " + (now.name || "—"); t.append(z); } m.append(l, t);
    m.onclick = () => { if (id) K.open = id; else { K.pick = s; K.tab = "all"; } kdraw(); }; r.append(m);
    if (id) {
      const on = K.done[s] === id, d = el("button", "chip" + (on ? " on" : ""), (on ? "✓ " : "") + L("Đã cài")), x = el("button", "ic", svg('<path d="M7 7l10 10M17 7L7 17"/>')); d.setAttribute("aria-pressed", on);
      d.onclick = () => { if (on) { delete K.done[s]; const k = K.log.findIndex(v => v[1] === s && v[2] === id); if (k >= 0) K.log.splice(k, 1); } else { K.done[s] = id; K.log.unshift([Date.now(), s, id]); } ksave(); kdraw(true); };
      x.setAttribute("aria-label", L("Gỡ") + " " + s); x.onclick = () => { delete K.plan[s]; delete K.done[s]; ksave(); kdraw(true); }; r.append(d, x);
    } else r.append(el("span", "kp", "+")); col[i < 7 ? 0 : 1].append(r);
  });
  col[1].append(camHint()); col[1].append(el("p", "mut", L("Nhập tay vào máy ảnh, xong bấm Đã cài để ghi lại. FS1–FS3: MENU → IMAGE QUALITY SETTING → FILM SIMULATION DIAL SETTING.")));
  if (K.log.length) { const h = el("div", "khis"); h.append(el("b", "", L("Lịch sử cài"))); for (const [t, s, id] of K.log.slice(0, 40)) { const r = el("div"), a = el("b"), n = el("span"), d = el("small"); a.textContent = s; n.textContent = kname(id); d.textContent = new Date(t).toLocaleString(en ? "en-GB" : "vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }); r.append(a, n, d); h.append(r); } col[1].append(h); }
  g.append(...col); b.append(g);
}
function kfoot() {
  const f = $("#kf"); f.innerHTML = ""; const btn = (n, fn, sec) => { const q = el("button", "big" + (sec ? " sec" : "")); q.textContent = n; q.onclick = fn; f.append(q); };
  if (K.open) { const id = K.open; btn(L("Quay lại"), () => { K.open = ""; kdraw(); $("#kb").scrollTop = K.y || 0; }, true); if (S) btn(L("Áp lên ảnh"), () => { st.look = id; st.str = 1; ensureFix(); draw(); commit(); tab = "finn"; curveOn = rxOpen = gridOn = false; panel(); kclose(); }, true); const at = Object.keys(K.plan).find(s => K.plan[s] === id); btn(at ? L("Đang ở") + " " + at : L("Gán vào máy ảnh"), () => at ? (K.open = "", K.tab = "cam", kdraw()) : kassign([id])); }
  else if (K.tab === "all" && K.pick) btn(L("Huỷ"), () => { K.pick = null; K.tab = "cam"; kdraw(); }, true);
  else if (K.tab === "all" && K.sel.length) { btn(L("Bỏ chọn"), () => { K.sel = []; kdraw(true); }, true); btn(`${L("Gán vào máy ảnh")} (${K.sel.length})`, () => kassign([...K.sel])); } else if (K.tab === "cam") camFoot(btn); f.hidden = !f.children.length;
}
function kclose() { K.pick = null; K.open = ""; dlg("#ky", false); }
$("#mkit").onclick = () => { K.open = ""; K.pick = null; dlg("#ky", true); kdraw(); }; $("#kx").onclick = kclose; for (const t of $("#ktabs").children) t.onclick = () => { K.tab = t.dataset.t; K.open = ""; K.pick = null; kdraw(); };
$("#kq").oninput = e => { K.q = e.target.value; kdraw(); };
const klang = applyLang; applyLang = function () { klang(); $("#kq").placeholder = L("Tìm công thức"); if (!$("#ky").hidden) kdraw(true); if (!$("#an").hidden) anDraw(); };

