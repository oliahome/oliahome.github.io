"use strict";
// Ảnh từ máy ảnh. Chrome, Edge: cắm cáp là trang này tự nhận máy, tự biết máy đang để lấy ảnh hay chép màu, chọn sẵn ảnh chụp sau lần nối trước.
// iPhone, iPad: Safari không cho trang web dùng cổng USB, nên đi qua app Ảnh có sẵn, hoặc app Fujix đã cài. Chỉ đọc thẻ, không xoá, không đổi gì.
Object.assign(EN, {
  "Máy ảnh: CONNECTION MODE → USB CARD READER. Cắm cáp USB‑C, bật máy.": "Camera: CONNECTION MODE → USB CARD READER. Plug in the USB‑C cable and turn it on.",
  "App Ảnh: mở thẻ Nhập, bấm Nhập tất cả.": "Photos app: open the Import tab, tap Import All.", "Quay lại đây, bấm Chọn ảnh trong máy.": "Come back here and tap Choose photo.",
  "Mở app Ảnh": "Open Photos", "Cắm cáp USB‑C": "Plug in the USB‑C cable", "Mở bằng app Fujix": "Open in the Fujix app", "Chọn ảnh trong máy": "Choose photo",
  "Đầu đọc thẻ nhớ: bấm Chọn ảnh trong máy, chọn Tệp rồi mở thẻ.": "Card reader: tap Choose photo, then Files, then the card.", "Đầu đọc thẻ nhớ: bấm Chọn ảnh trong máy rồi mở thẻ.": "Card reader: tap Choose photo, then open the card.",
  "Nối máy ảnh qua cáp": "Connect by cable", "Lần đầu chọn máy trong bảng của trình duyệt. Từ lần sau cắm cáp là trang này tự nhận.": "The first time, pick the camera in the browser's list. After that, this page finds it when you plug it in.",
  "Nối thẳng bằng cáp cần Chrome hoặc Edge.": "Connecting by cable needs Chrome or Edge.", "Máy ảnh đang cắm": "Camera is plugged in", "Lấy ảnh": "Get photos", "ảnh mới": "new photos", "Không có ảnh mới": "No new photos",
  "Chạm ảnh để chọn": "Tap photos to select them", "Lưu về máy": "Save to this device", "Mở để chỉnh": "Open and edit", "Dừng": "Stop", "Đang lấy": "Getting", "Đã lưu": "Saved", "Mở bằng app Fujix trên Mac": "Open in the Fujix Mac app",
  "Máy ảnh đang để chép màu. Muốn lấy ảnh thì chọn USB CARD READER, rút cáp cắm lại, trang này tự nối tiếp.": "The camera is set for copying recipes. To get photos, choose USB CARD READER and replug the cable. This page carries on by itself.",
  "Máy ảnh đang ở chế độ khác. Chọn USB CARD READER, rút cáp cắm lại, trang này tự nối tiếp.": "The camera is in another mode. Choose USB CARD READER and replug the cable. This page carries on by itself.",
  "Thẻ nhớ trống hoặc chưa có thẻ trong máy.": "The card is empty, or there's no card in the camera.", "Đã rút cáp. Cắm lại là nối tiếp.": "Cable unplugged. Plug it back in to carry on.", "Chưa lưu được vào thư mục này. Chọn thư mục khác rồi thử lại.": "Couldn't save to this folder. Pick another one and try again.", "Máy ảnh không đưa được": "The camera couldn't send",
});
const UPH = /\.(jpe?g|raf|hif|hei[fc])$/i, UPT = { slots: "Máy ảnh đang để chép màu. Muốn lấy ảnh thì chọn USB CARD READER, rút cáp cắm lại, trang này tự nối tiếp.", mode: "Máy ảnh đang ở chế độ khác. Chọn USB CARD READER, rút cáp cắm lại, trang này tự nối tiếp.", empty: "Thẻ nhớ trống hoặc chưa có thẻ trong máy.", out: "Đã rút cáp. Cắm lại là nối tiếp." };
const ubo = e => { if (e.k !== "ptp") throw e; return null; };      // máy từ chối một tệp thì chỉ bỏ qua tệp đó

// ——— Đọc thẻ trong máy ảnh ———
Object.assign(UCam.prototype, {
  async ids(op, par) { const d = (await this.run(op, par)).data, n = d?.byteLength >= 4 ? Math.min(d.getUint32(0, true), d.byteLength - 4 >> 2) : 0; return Array.from({ length: n }, (_, i) => d.getUint32(4 + i * 4, true)); },
  async meta(h) { const d = (await this.run(0x1008, [h])).data; if (!d || d.byteLength < 53) return null; return { h, name: ustr(d, 52), at: ustr(d, 53 + d.getUint8(52) * 2).slice(0, 15), size: d.getUint32(8, true), dir: d.getUint16(4, true) === 0x3001 }; },
  /// Mã mọi tệp trên thẻ, mới nhất trước. D: từng thư mục { l: mã tệp, m: ảnh mới nhất }, vì ảnh mới có thể nằm ở bất kỳ thư mục nào.
  async shots() {
    const no = e => ubo(e) || [], xem = h => this.meta(h).catch(ubo), so = m => +(/(\d{4})\.\w+$/.exec(m.name)?.[1] || 0), D = [], da = new Set();
    const dau = async l => { for (const h of l.slice(0, 99)) { const m = await xem(h); if (m && !m.dir) return m; } };
    const xet = async (l, q) => {
      if (q && l.length && [await xem(l[0]), await xem(l[l.length - 1])].some(m => m?.dir !== false)) {
        if (l.length > 200) q = null; else { const t = []; for (const h of l) { const m = await xem(h); if (m?.dir) q.push(h); else if (m) t.push(h); } l = t; }      // máy gộp cả thẻ vào một danh sách thì để nguyên
      }
      const a = await dau(l), z = a && await dau([...l].reverse()); if (!a) return;
      const n = so(z) - so(a), g = z.at.localeCompare(a.at), cu = (q ? n || g : g || n) >= 0; D.push({ l: cu ? l.reverse() : l, m: cu ? z : a });      // trong một thư mục thì số ảnh đáng tin hơn giờ, vì đồng hồ máy có thể bị chỉnh lùi
    };
    for (const s of await this.ids(0x1004, []).catch(no)) { const q = [0xffffffff]; for (const p of q) await xet((await this.ids(0x1007, [s, 0, p]).catch(no)).filter(h => !da.has(h) && da.add(h)), q); }
    if (!D.length) await xet(await this.ids(0x1007, [0xffffffff, 0, 0]).catch(no));      // máy không cho đi từng thư mục thì lấy cả thẻ một lần
    D.sort((x, y) => y.m.at.localeCompare(x.m.at)); return Object.assign(D.flatMap(o => o.l), { D });
  },
  async thumb(h) { const d = (await this.run(0x100a, [h])).data; return d?.byteLength ? new Blob([d], { type: "image/jpeg" }) : null; },
  /// Cả tệp ảnh, khúc nào để nguyên khúc đó rồi mới ghép một lần, nên ảnh 50 MB cũng nhanh.
  async file(m, step = () => { }) {
    const p = (await this.run(0x1009, [m.h], null, [], step)).data || [], f = new File(p, m.name.split(/[\\/]/).pop(), { type: /\.jpe?g$/i.test(m.name) ? "image/jpeg" : "" }); if (m.size && m.size !== 0xffffffff && f.size !== m.size) throw new UErr("link"); return f;
  }
});
const uturn = f => { const p = UL.line.then(f); UL.line = p.catch(() => { }); return p; };      // cáp chỉ chạy một lệnh một lúc
/// Mốc ảnh đã lấy của máy này. t: giờ; k: vài trăm ảnh đã biết; g: ảnh mới đã lưu nhưng dưới nó còn ảnh chưa lưu; b: ảnh bị bỏ chọn một lần. Bản web trước chỉ ghi giờ.
const umoc = f => { const m = store.get("cam.last", {})[f.body || f.model]; return m ? { t: "", k: [], g: [], b: [], ...(typeof m === "string" ? { t: m } : m) } : null; };
const uda = m => UL.got.has(ukey(m)), uopen = () => !!UL.u?.isConnected, unew = n => `${n} ${n === 1 && en ? "new photo" : L("ảnh mới")}`, ukey = m => m.name + m.at, usayIn = (t, c) => { const p = el("p", c || ""); p.textContent = t; return p; };
/// Tìm ảnh mới: trong từng thư mục đi từ ảnh mới nhất tới ảnh đã biết. o.c: các ảnh mới, o.z: ảnh đã biết ngay dưới chúng. Trả về true khi gặp thẻ lạ nhiều ảnh, không chắc hết ảnh nào mới.
async function uscan(cam, D, moc, thoi, cap = 1 / 0) {
  const cu = new Set(moc?.k), biet = m => !moc || (cu.size ? cu.has(ukey(m)) : m.at === moc.t), quen = () => D.some(o => o.z);
  const di = async max => { for (const o of D) for (; !o.z && o.i < o.l.length && o.u < max && o.c.length < cap && !thoi(); o.i++) { const m = await cam.meta(o.l[o.i]).catch(ubo); if (!m || m.dir) continue; if (biet(m)) o.z = m; else if (UPH.test(m.name)) { o.c.push(m); if (m.at <= moc.t) o.u++; } } };      // u: số ảnh chưa chắc là mới
  for (const o of D) Object.assign(o, { i: 0, c: [], u: 0, z: null }); await di(5); if (!quen()) await di(1000 / D.length); const q = quen(); if (q && cu.size) { await di(1 / 0); return false; }
  if (!q && D.reduce((a, o) => a + o.l.length, 0) <= 60) return false; let la = false;      // thẻ lạ mà ít ảnh: coi là mới hết, giống app
  for (const o of D) { const i = o.c.findLastIndex(m => m.at > moc.t) + 1; if (!o.z && i < o.c.length) { la = !q; o.z = o.c[i]; o.c.length = i; } } return la;      // còn lại chỉ nhận ảnh chụp sau mốc
}

// ——— Bảng Ảnh từ máy ảnh ———
function shotsOpen() {
  menu(false); upill(); if (uopen()) return; pop("Ảnh từ máy ảnh", u => { u.classList.add("mcu"); UL.u = u; }); const d = UL.u.closest(".dlg"), out = d.remove.bind(d); d.remove = () => { out(); uclose(); }; d.onclick = e => { if (e.target === d && !UL.work) d.remove(); };      // đang chép thì chạm nhầm ra ngoài không đóng
  if (IOS) return uphone(); uidle(); if (navigator.usb) ujoin(false);
}
const upickBtn = c => { const b = el("button", "big" + c, L("Chọn ảnh trong máy")); b.onclick = () => { UL.u.closest(".dlg").remove(); typeof openPicker === "function" ? openPicker() : file.click(); }; return b; }, usteps = l => { const o = el("ol"); for (const t of l) o.append(el("li", "", L(t))); return o; };
const ulinkTo = (t, h, c = "") => { const a = el("a", "big" + c, L(t)); a.href = h; return a; }, urow = (...b) => { const f = el("div", "mcf"); f.append(...b); return f; };
function uphone() {
  const u = UL.u, k = upickBtn(" sec"), o = ulinkTo("Mở app Ảnh", "photos-redirect://"); o.onclick = () => k.classList.remove("sec");      // nhập xong quay lại thì nút kế tiếp sáng lên
  const a = ulinkTo("Mở bằng app Fujix", "fujix://card", " sec w"); a.onclick = () => setTimeout(() => a.closest(".dlg")?.remove(), 400);
  u.append(el("b", "", L("Cắm cáp USB‑C")), usteps(["Máy ảnh: CONNECTION MODE → USB CARD READER. Cắm cáp USB‑C, bật máy.", "App Ảnh: mở thẻ Nhập, bấm Nhập tất cả.", "Quay lại đây, bấm Chọn ảnh trong máy."]), urow(o, k, a), el("p", "mut", L("Đầu đọc thẻ nhớ: bấm Chọn ảnh trong máy, chọn Tệp rồi mở thẻ.")));
}
/// Chưa nối: nút nối, cách đặt máy, và lý do nếu vừa nối hỏng.
function uidle(t, e, wait) {
  if (!uopen()) return; const u = UL.u, mac = /Mac/.test(navigator.userAgent), b = el("button", "big", L("Nối máy ảnh qua cáp")); u.textContent = ""; u.closest("section").querySelector(".uf")?.remove(); if (t) { const p = usayIn(t, e ? "uaw" : ""); p.setAttribute("role", "status"); u.append(p); }
  b.disabled = !!wait; b.onclick = () => ujoin(true); u.append(navigator.usb ? urow(b, upickBtn(" sec")) : mac ? urow(ulinkTo("Mở bằng app Fujix trên Mac", "fujix://card"), upickBtn(" sec")) : upickBtn("")); if (e === "busy" && mac) { const c = el("code"); c.textContent = $("#ucmd code").textContent; u.append(urow(ulinkTo("Mở bằng app Fujix trên Mac", "fujix://card", " sec")), usayIn($("#ucmd span").textContent, "mut"), c); }
  u.append(navigator.usb ? usteps(["Máy ảnh: CONNECTION MODE → USB CARD READER. Cắm cáp USB‑C, bật máy.", "Lần đầu chọn máy trong bảng của trình duyệt. Từ lần sau cắm cáp là trang này tự nhận."]) : el("p", "", L("Nối thẳng bằng cáp cần Chrome hoặc Edge.")), el("p", "mut", L("Đầu đọc thẻ nhớ: bấm Chọn ảnh trong máy rồi mở thẻ.")));
}
async function ujoin(ask) {
  if (UL.on || US.busy || UC.busy) return; UL.on = true; let dev, cam;
  try {
    dev = await udevHas() || ask && await navigator.usb.requestDevice({ filters: [{ vendorId: 0x04cb }] }).catch(e => { if (e.name === "NotFoundError") return null; throw e; }); if (!dev) { UL.on = false; return; }
    uidle(L("Đang nối máy ảnh…"), "", true); let f, k;[cam, f, k] = await ulink(dev); if (k !== "photo") throw new UErr("say", UPT[k]);
    const moc = umoc(f), ids = uopen() ? await cam.shots() : [], D = ids.D || [], la = await uscan(cam, D, moc, () => !uopen()), moi = D.flatMap(o => o.c); if (!uopen()) throw new UErr("dong"); if (!ids.length) throw new UErr("say", UPT.empty);
    for (const x of moc?.g || []) UL.got.add(x); for (const m of moi) m.b = moc.b.includes(ukey(m)); const fresh = new Map(moi.map(m => [m.h, m]));
    Object.assign(UL, { cam, f, D, la, fresh, ids: [...fresh.keys(), ...ids.filter(h => !fresh.has(h))], at: 0, l: [], sel: new Set(moi.filter(m => !uda(m)).map(m => m.h)), last: moc || "-", work: false, xong: false, more: false, feed: false }); ugrid(); await umore();
    if (UL.cam !== cam) return; if (moc && !la && !moi.length) umark(); (UL.io = new IntersectionObserver(e => e.some(x => x.isIntersecting) && umore(), { root: UL.u, rootMargin: "600px" })).observe(UL.end);
  } catch (e) { UL.cam = null; await cam?.stop().catch(() => { }); UL.on = false; if (e.k === "dong") { if (uopen()) ujoin(false); return; } uidle(e.k === "say" ? L(e.message) : L(UMSG[e.k === "ptp" ? "link" : e.k] || UMSG.link), e.k || "link"); }
}
const UP_ED_SVG = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.2L16.4 4.6a2 2 0 012.8 2.8L8 18.6z"/><path d="M14.2 6.8l3 3"/></svg>';
const upStem = n => String(n || "").replace(/\.[^.]+$/, "").toLowerCase();
const upIsRaw = n => /\.raf$/i.test(n || "");
function upShowFmt() { return typeof TV !== "undefined" && typeof TV.showFmt === "boolean" ? TV.showFmt : store.get("showFmt", true) !== false; }
function upToggleFmt() { const next = !upShowFmt(); if (typeof TV !== "undefined" && TV.setShowFmt) TV.setShowFmt(next); else store.set("showFmt", next); upDrawBar(); upRefresh(); }
function upDrawRjBar() {
  if (!UL.rjbar) return;
  const pairs = upPairs();
  UL.rjbar.hidden = !pairs.length;
  UL.rjbar.innerHTML = "";
  if (!pairs.length) return;
  const lb = el("b"); lb.textContent = L("Cặp R+J:"); UL.rjbar.append(lb);
  const setAll = mode => {
    if (UL.work) return;
    for (const p of upPairs()) {
      UL.sel.delete(p.raw.h); UL.sel.delete(p.jpg.h);
      if (mode === "raw" || mode === "both") UL.sel.add(p.raw.h);
      if (mode === "jpg" || mode === "both") UL.sel.add(p.jpg.h);
    }
    upRefresh(); upick();
  };
  const allMode = mode => pairs.every(p => {
    const r = UL.sel.has(p.raw.h), j = UL.sel.has(p.jpg.h);
    return mode === "raw" ? (r && !j) : mode === "jpg" ? (j && !r) : (r && j);
  });
  for (const [mode, label] of [["raw", "RAW"], ["jpg", "JPG"], ["both", L("Cả 2")]]) {
    const b = el("button", "chip" + (allMode(mode) ? " on" : ""));
    b.type = "button"; b.textContent = label; b.onclick = () => setAll(mode);
    UL.rjbar.append(b);
  }
}
function upDrawBar() {
  if (!UL.bar) return;
  UL.bar.innerHTML = "";
  const FILTS = [["all", L("Tất cả")], ["raw", "RAW"], ["jpg", "JPG"], ["rj", "R+J"]];
  for (const [k, t] of FILTS) {
    const b = el("button", "chip" + (UL.filt === k ? " on" : ""));
    b.type = "button"; b.textContent = t; b.setAttribute("aria-pressed", String(UL.filt === k));
    b.onclick = () => { if (UL.filt === k) return; UL.filt = k; upDrawBar(); upRefresh(); };
    UL.bar.append(b);
  }
  const on = upShowFmt(), ft = el("button", "chip up-ftog" + (on ? " on" : ""));
  ft.type = "button"; ft.textContent = "R/J"; ft.setAttribute("aria-label", L("Hiện nhãn RAW / JPG / R+J")); ft.setAttribute("aria-pressed", String(on));
  ft.onclick = upToggleFmt;
  UL.bar.append(ft);
  upDrawRjBar();
}
function upPairs() {
  const byStem = new Map();
  for (const m of UL.l) {
    const k = upStem(m.name); if (!k) continue;
    let s = byStem.get(k); if (!s) byStem.set(k, s = { raw: null, jpg: null });
    if (upIsRaw(m.name) && !s.raw) s.raw = m;
    else if (!upIsRaw(m.name) && !s.jpg) s.jpg = m;
  }
  return [...byStem.values()].filter(s => s.raw && s.jpg);
}
function upRefresh() {
  const byStem = new Map();
  for (const m of UL.l) {
    const k = upStem(m.name); if (!k) continue;
    let s = byStem.get(k); if (!s) byStem.set(k, s = { raw: null, jpg: null });
    if (upIsRaw(m.name) && !s.raw) s.raw = m;
    else if (!upIsRaw(m.name) && !s.jpg) s.jpg = m;
  }
  const tvMap = new Map();
  if (typeof TV !== "undefined" && typeof TV.list === "function") {
    for (const x of TV.list()) {
      const k = String(x.name || "").toLowerCase();
      if (!tvMap.has(k) || x.ed) tvMap.set(k, x);
    }
  }
  const showFmt = upShowFmt();
  const groupPairs = UL.filt === "all" || UL.filt === "rj";
  for (const m of UL.l) {
    if (!m.el) continue;
    const raw = upIsRaw(m.name), s = byStem.get(upStem(m.name)), isPair = !!(s && s.raw && s.jpg);
    const fmt = isPair ? "rj" : raw ? "raw" : "jpg";
    const isPartnerHidden = groupPairs && isPair && m === s.raw;
    const isPairHost = groupPairs && isPair && m === s.jpg;
    const tvItem = tvMap.get(String(m.name || "").toLowerCase());
    const partnerTv = isPairHost ? tvMap.get(String(s.raw.name || "").toLowerCase()) : null;
    const added = uda(m) || !!tvItem || (isPairHost && (uda(s.raw) || !!partnerTv));
    const edited = !!tvItem?.ed || !!partnerTv?.ed;
    m.pair = isPairHost ? s : null;
    m.el.hidden = isPartnerHidden ? true : (UL.filt === "raw" ? !raw : UL.filt === "jpg" ? raw : UL.filt === "rj" ? !isPairHost : false);
    const hasR = isPairHost ? UL.sel.has(s.raw.h) : false, hasJ = isPairHost ? UL.sel.has(s.jpg.h) : false;
    const isSel = isPairHost ? (hasR || hasJ) : UL.sel.has(m.h);
    m.el.classList.toggle("on", isSel);
    m.el.classList.toggle("has-seg", isPairHost);
    if (m.hitEl) m.hitEl.setAttribute("aria-pressed", String(isSel));
    if (m.fmtEl) {
      m.fmtEl.hidden = !showFmt;
      m.fmtEl.textContent = fmt === "rj" ? "R+J" : fmt === "raw" ? "RAW" : "JPG";
      m.fmtEl.className = "up-fmt f-" + fmt;
    }
    if (m.addEl) m.addEl.hidden = !added;
    if (m.edEl) m.edEl.hidden = !edited;
    if (m.segEl) {
      m.segEl.hidden = !isPairHost;
      if (isPairHost) {
        m.bRaw.className = hasR && !hasJ ? "on-raw" : "";
        m.bJpg.className = hasJ && !hasR ? "on-jpg" : "";
        m.bBoth.className = hasR && hasJ ? "on-both" : "";
        m.bRaw.setAttribute("aria-pressed", String(hasR && !hasJ));
        m.bJpg.setAttribute("aria-pressed", String(hasJ && !hasR));
        m.bBoth.setAttribute("aria-pressed", String(hasR && hasJ));
      }
    }
  }
  upDrawRjBar();
}
function ugrid() {
  const u = UL.u, f = el("div", "uf"); u.textContent = ""; UL.filt = "all"; UL.head = el("p"); UL.bar = el("div", "up-bar"); UL.rjbar = el("div", "up-rjbar"); UL.rjbar.hidden = true; UL.g = el("div", "upg"); UL.end = el("i"); UL.g.append(UL.end); u.append(UL.head, UL.bar, UL.rjbar, UL.g); u.closest("section").querySelector(".uf")?.remove();
  UL.n = el("small"); UL.n.setAttribute("role", "status"); UL.sv = el("button", "big sec"); UL.op = el("button", "big", L("Mở để chỉnh")); UL.sv.onclick = () => utake(false); UL.op.onclick = () => utake(true); f.append(UL.n, UL.sv, UL.op); u.closest("section").append(f); uhead(); upDrawBar(); upick();
}
const uhead = () => { const n = [...UL.fresh.values()].filter(m => !uda(m)).length; UL.head.textContent = UL.f.model + (n ? " · " + unew(n) : UL.last === "-" || UL.la ? "" : " · " + L("Không có ảnh mới")); };
function ucell(m) {
  const b = el("div", "upc"), hit = el("button", "upc-hit"), i = el("img"), fmtEl = el("span", "up-fmt"), addEl = el("span", "up-added", "✓"), edEl = el("span", "up-ed", UP_ED_SVG);
  const seg = el("div", "rj-seg"), bRaw = el("button", "", "RAW"), bJpg = el("button", "", "JPG"), bBoth = el("button", "", "R+J");
  hit.type = bRaw.type = bJpg.type = bBoth.type = "button";
  seg.setAttribute("role", "group"); seg.setAttribute("aria-label", L("Chọn bản RAW hoặc JPG")); seg.hidden = true;
  seg.append(bRaw, bJpg, bBoth);
  i.alt = ""; addEl.hidden = true; edEl.hidden = true; fmtEl.hidden = true;
  m.img = i; m.el = b; m.hitEl = hit; m.fmtEl = fmtEl; m.addEl = addEl; m.edEl = edEl; m.segEl = seg; m.bRaw = bRaw; m.bJpg = bJpg; m.bBoth = bBoth;
  hit.append(i, fmtEl, addEl, edEl); hit.setAttribute("aria-label", m.name); hit.setAttribute("aria-pressed", String(UL.sel.has(m.h)));
  b.append(hit, seg);
  const pickPair = mode => {
    if (UL.work || !m.pair) return;
    const { raw, jpg } = m.pair, r = UL.sel.has(raw.h), j = UL.sel.has(jpg.h);
    const same = mode === "raw" ? (r && !j) : mode === "jpg" ? (j && !r) : (r && j);
    UL.sel.delete(raw.h); UL.sel.delete(jpg.h);
    if (!same) {
      if (mode === "raw" || mode === "both") UL.sel.add(raw.h);
      if (mode === "jpg" || mode === "both") UL.sel.add(jpg.h);
    }
    upRefresh(); upDrawBar(); upick();
  };
  bRaw.onclick = () => pickPair("raw");
  bJpg.onclick = () => pickPair("jpg");
  bBoth.onclick = () => pickPair("both");
  hit.onclick = () => {
    if (UL.work) return;
    if (m.pair) {
      const { raw, jpg } = m.pair, any = UL.sel.has(raw.h) || UL.sel.has(jpg.h);
      UL.sel.delete(raw.h); UL.sel.delete(jpg.h);
      if (!any) { UL.sel.add(raw.h); UL.sel.add(jpg.h); }
      upRefresh(); upDrawBar(); upick();
      return;
    }
    UL.sel.has(m.h) ? UL.sel.delete(m.h) : UL.sel.add(m.h);
    upRefresh(); upick();
  };
  return b;
}
function upick(t) { const n = UL.sel.size; UL.sv.textContent = L(UL.work ? "Dừng" : "Lưu về máy") + (n && !UL.work ? ` (${n})` : ""); UL.sv.disabled = !n && !UL.work; UL.op.disabled = n !== 1 || UL.work; UL.sv.classList.toggle("sec", n === 1 && !UL.work); UL.op.classList.toggle("sec", n !== 1 || UL.work);      // nút hợp với số ảnh đang chọn thì sáng
  UL.n.textContent = t || (n || UL.work ? "" : L("Chạm ảnh để chọn")); }
/// Đưa hết ảnh mới vào lưới, rồi mỗi lượt thêm 60 ảnh cũ.
async function umore() {
  const cam = UL.cam; if (UL.more || !cam) return; UL.more = true;
  try {
    for (let n = 0; n < 60 && UL.at < UL.ids.length;) { const h = UL.ids[UL.at++], m = UL.fresh.get(h) || await uturn(() => cam.meta(h).catch(ubo)); if (UL.cam !== cam) return; if (!m || m.dir || !UPH.test(m.name)) continue; if (!UL.fresh.has(h)) n++; UL.l.push(m); UL.g.insertBefore(ucell(m), UL.end); }
  } catch (e) { return ulost(e, cam); } finally { if (UL.cam === cam) UL.more = false; }
  uhead(); upRefresh(); if (!UL.work) upick(); ufeed(); if (UL.io && UL.at < UL.ids.length) { UL.io.unobserve(UL.end); UL.io.observe(UL.end); }      // cuối lưới vẫn còn trên màn thì trình duyệt chỉ báo lại khi canh lại từ đầu
}
/// Tải ảnh nhỏ lần lượt.
async function ufeed() {
  const cam = UL.cam; if (UL.feed || !cam) return; UL.feed = true;
  for (let i = 0; i < UL.l.length && UL.cam === cam; i++) { const m = UL.l[i]; if (m.url !== undefined) continue; try { const b = await uturn(() => cam.thumb(m.h)).catch(ubo); m.url = b ? URL.createObjectURL(b) : ""; if (b) m.img.src = m.url; } catch (e) { return ulost(e, cam); } }
  if (UL.cam === cam) UL.feed = false;
}
const usameFile = async (a, b) => { if (a.size !== b.size) return false; const [x, y] = await Promise.all([a, b].map(async f => new Uint8Array(await f.slice(0, 65536).arrayBuffer()))); return x.every((v, i) => v === y[i]); };
/// Ghi một ảnh ra thư mục đã chọn. Trùng tên mà khác ảnh thì thêm số, không đè lên ảnh cũ.
async function uput(f, dir) {
  if (!dir) { const a = el("a"), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 6e4); return uwait(300); }
  const i = f.name.lastIndexOf("."); for (let k = 1; ; k++) {
    const t = k > 1 ? `${f.name.slice(0, i)} (${k})${f.name.slice(i)}` : f.name, h = await dir.getFileHandle(t).catch(e => { if (e.name === "NotFoundError") return null; throw e; }), old = await h?.getFile(); if (old?.size) { if (await usameFile(old, f)) return; continue; }      // tệp 0 byte là dấu vết lần lưu hỏng: ghi lại vào đó
    let w; try { w = await (h || await dir.getFileHandle(t, { create: true })).createWritable(); await w.write(f); return await w.close(); } catch (e) { await w?.abort().catch(() => { }); if (!h) await dir.removeEntry(t).catch(() => { }); throw e; }
  }
}
async function utake(open) {
  if (UL.work) { UL.stop = true; UL.sv.disabled = true; return; } const cam = UL.cam, hong = "Chưa lưu được vào thư mục này. Chọn thư mục khác rồi thử lại.", tu = []; if (!cam || UL.hoi) return; let dir = null, n = 0, err = "";
  if (!open && window.showDirectoryPicker) { UL.hoi = true; try { dir = await showDirectoryPicker({ id: "fujix", mode: "readwrite", startIn: "pictures" }); } catch (e) { if (e.name !== "AbortError" && UL.cam === cam) upick(L(hong)); return; } finally { UL.hoi = false; } }
  const l = UL.l.filter(m => UL.sel.has(m.h)); if (UL.cam !== cam || !l.length) return; UL.work = true; UL.stop = false; upick(); const say = p => { UL.n.textContent = `${L("Đang lấy")} ${n + tu.length + 1}/${l.length} · ${Math.round(p * 100)}%`; };
  for (const m of l) {
    if (UL.stop || UL.cam !== cam) break; let f; say(0); try { f = await uturn(() => cam.file(m, say)); } catch (e) { if (e.k === "ptp") { tu.push(m.name); continue; } return ulost(e, cam); } if (UL.cam !== cam) return;
    if (open) { UL.work = false; UL.u.closest(".dlg").remove(); return openFile(f); }
    try { await uput(f, dir); } catch (e) { console.error(e); err = L(hong); break; } n++; UL.got.add(ukey(m)); UL.sel.delete(m.h); upRefresh(); upDrawBar(); umark();
  }
  if (UL.cam !== cam) return; UL.work = false; UL.xong ||= n > 0 && !err && !UL.stop; uhead(); upRefresh();
  upick(err || [n && `${L("Đã lưu")} ${n}/${l.length}`, tu.length && `${L("Máy ảnh không đưa được")}: ${tu.slice(0, 3).join(", ")}${tu.length > 3 ? "…" : ""}`].filter(Boolean).join(" · "));
}
/// Nhớ ảnh đã lấy. Trong mỗi thư mục, mốc chỉ lên tới ngay dưới ảnh mới cũ nhất còn chưa lưu, nên ảnh chưa lưu lần sau vẫn được mời.
function umark() {
  const a = [], g = [], b = [], cu = UL.last; for (const o of UL.D) { let i = o.c.length; while (i && uda(o.c[i - 1])) i--; a.push(...o.c.slice(i, i + 60)); if (o.z) a.push(o.z); for (const m of o.c.slice(0, i)) if (uda(m)) g.push(ukey(m)); else if (m.b) b.push(ukey(m)); }
  a.push(...UL.l.filter(m => !UL.fresh.has(m.h))); store.set("cam.last", { ...store.get("cam.last", {}), [UL.f.body || UL.f.model]: { t: a.reduce((t, m) => m.at > t ? m.at : t, cu.t || ""), k: [...new Set([...a.map(ukey), ...(cu.k || [])])].slice(0, 400), g, b } });
}
/// Lưu xong rồi đóng bảng hay rút cáp mà còn ảnh mới bị bỏ chọn: lần sau mời thêm một lần. Bỏ chọn lần thứ hai, hoặc đã lấy tệp kia của cùng tấm (RAF hay JPG), thì thôi.
function uskip() {
  if (!UL.xong) return; const t = m => m.name.replace(/\.\w+$/, ""); for (const { c } of UL.D) { const p = new Set(c.filter(uda).map(t)); for (const m of c) if (!UL.sel.has(m.h) && !uda(m)) { if (m.b || p.has(t(m))) UL.got.add(ukey(m)); else m.b = true; } }
  UL.xong = false; umark();
}
async function ulost(e, cam) { if (UL.cam !== cam) return; uskip(); UL.io?.disconnect(); UL.io = UL.cam = null; UL.work = false; await cam.stop().catch(() => { }); UL.on = false; uidle(L(e.k === "out" ? UPT.out : UMSG[e.k] || UMSG.link), "link"); }
async function uclose() {
  const cam = UL.cam; UL.io?.disconnect(); UL.io = UL.u = null; UL.stop = true; if (!cam) return; uskip(); if (UL.last === "-") umark(); UL.cam = null; UL.work = false; for (const m of UL.l) if (m.url) URL.revokeObjectURL(m.url); await UL.line; await cam.stop().catch(() => { }); UL.on = false; if (uopen()) ujoin(false);      // vừa đóng đã mở lại
}

// ——— Tự nhận máy khi cắm cáp ———
function upill(t, k) { $("#upl")?.remove(); if (!t) return; const b = el("button"); b.id = "upl"; b.textContent = t; b.onclick = () => { b.remove(); k === "slots" ? camOpen("cam") : shotsOpen(); }; document.body.append(b); setTimeout(() => b.remove(), 3e4); }
async function uplug() {
  if (UL.on || US.busy || UC.busy) return; if (uopen()) return ujoin(false);
  if (UC.again && !$("#ky").hidden) return urun(UC.again); if (US.err === "mode" && !$("#uc").hidden) return uget();      // vừa đổi chế độ rồi cắm lại: làm tiếp việc đang dở
  const dev = await udevHas(); if (!dev || UL.on || US.busy || UC.busy) return; UL.on = true; let t = L("Máy ảnh đang cắm"), k = "", cam, f;
  try {
    [cam, f, k] = await ulink(dev); t = f.model; if (k === "slots") t += " · C1–C7"; else if (k === "photo") { const moc = umoc(f), D = moc ? (await cam.shots()).D : []; await uscan(cam, D, moc, uopen, 500); const n = D.flatMap(o => o.c).filter(m => !moc.g.includes(ukey(m))).length; t += " · " + (n ? unew(n < 500 ? n : "500+") : L("Lấy ảnh")); } else t = "";
  } catch { t = L("Máy ảnh đang cắm"); k = ""; }
  await cam?.stop().catch(() => { }); UL.on = false; if (uopen()) return ujoin(false); if (await udevHas() && !document.querySelector(".dlg:not([hidden])")) upill(t, k);
}
function uwatch() {
  if (!navigator.usb) return; navigator.usb.addEventListener("connect", e => { if (e.device.vendorId === 0x04cb) setTimeout(uplug, 700); });
  navigator.usb.addEventListener("disconnect", e => { if (e.device.vendorId !== 0x04cb) return; upill(); if (UL.cam?.d === e.device) ulost(new UErr("out"), UL.cam); }); setTimeout(uplug, 900);
}
$("#mshots").onclick = shotsOpen; uwatch();
