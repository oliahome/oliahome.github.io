// Đọc C1–C7 của máy ảnh Fujifilm qua cáp USB (WebUSB, chạy trong Chrome/Edge). Bình thường chỉ đọc, đọc xong trả về ô cũ; chỉ khi người dùng bấm chép (may.js) mới mở khoá ghi các mục công thức.
// Bảng mã, thứ tự ghi và cách trả về theo FujiKit (github.com/maam00/fujikit, giấy phép MIT).
// Mã thuộc tính và cách giải mã theo z4go/darkroom và FilmKit (giấy phép MIT).
const U = { sel: 0xd18c, name: 0xd18d, a: 0xd18e, b: 0xd1a5, mode: 0xd16e,
  ok: new Set([0x1001, 0x1002, 0x1003, 0x1004, 0x1007, 0x1008, 0x1009, 0x100a, 0x1015]), need: new Set([0xd190, 0xd191, 0xd192, 0xd195, 0xd196, 0xd197, 0xd198, 0xd199, 0xd19a, 0xd19b, 0xd19d, 0xd19e, 0xd19f, 0xd1a0, 0xd1a1, 0xd1a2]),
  film: ["", "Provia", "Velvia", "Astia", "Pro Neg. Hi", "Pro Neg. Std", "Monochrome", "Monochrome + Ye", "Monochrome + R", "Monochrome + G", "Sepia", "Classic Chrome", "Acros", "Acros + Ye", "Acros + R", "Acros + G", "Eterna", "Classic Neg.", "Eterna Bleach Bypass", "Nostalgic Neg.", "Reala Ace"],
  grain: { 1: "Off", 2: "Weak, Small", 3: "Strong, Small", 4: "Weak, Large", 5: "Strong, Large", 6: "Off", 7: "Off" }, lv: { 1: "Off", 2: "Weak", 3: "Strong" },
  wb: { 0: "As shot", 2: "Auto", 4: "Daylight", 6: "Incandescent", 8: "Underwater", 0x8001: "Fluorescent 1", 0x8002: "Fluorescent 2", 0x8003: "Fluorescent 3", 0x8006: "Shade", 0x8007: "K", 0x8020: "Auto (white)", 0x8021: "Auto (ambience)" },
  nr: { 0x8000: -4, 0x7000: -3, 0x4000: -2, 0x3000: -1, 0x2000: 0, 0x1000: 1, 0: 2, 0x6000: 3, 0x5000: 4 } };
class UErr extends Error { constructor(k, m) { super(m || k); this.k = k; } }
/// Mã rút gọn của số máy, để phân biệt hai máy cùng loại mà không giữ số thật.
const uhash = s => { if (!s) return ""; let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36); };
const uwait = ms => new Promise(r => setTimeout(r, ms));
const ulimit = (p, ms = 5000) => { let t; return Promise.race([p, new Promise((_, n) => t = setTimeout(() => n(new UErr("slow")), ms))]).finally(() => clearTimeout(t)); };
const ustr = (d, o = 0) => { let s = ""; const n = d.byteLength > o ? d.getUint8(o) : 0; for (let i = 0; i < n && o + 2 + i * 2 < d.byteLength; i++) { const c = d.getUint16(o + 1 + i * 2, true); if (c) s += String.fromCharCode(c); } return s; };
const ucat = l => { const o = new Uint8Array(l.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of l) { o.set(x, i); i += x.length; } return o; };

class UCam {
  constructor(dev) { this.d = dev; this.tx = 0; this.rest = null; }
  async claim() {
    const d = this.d; try { await d.open(); } catch (e) { throw new UErr(!["SecurityError", "NetworkError"].includes(e.name) ? "link" : /Windows/.test(navigator.userAgent) ? "win" : "busy", e.message); } if (!d.configuration) await d.selectConfiguration(1);
    for (const i of d.configuration.interfaces) for (const a of i.alternates) {
      const f = x => a.endpoints.find(e => e.type === "bulk" && e.direction === x);
      if (a.interfaceClass === 6 && f("in") && f("out")) {
        this.i = i.interfaceNumber; this.in = f("in").endpointNumber; this.out = f("out").endpointNumber;
        try { await d.claimInterface(this.i); } catch (e) { throw new UErr("busy", e.message); }
        if (a.alternateSetting) await d.selectAlternateInterface(this.i, a.alternateSetting);
        return;
      }
    }
    throw new UErr("mode");
  }
  async start() {
    await this.claim(); let r = await this.run(0x1002, [1], null, [0x201e]);
    if (r.code === 0x201e) {              // chương trình khác để lại phiên cũ: đóng, mở lại từ đầu
      await this.run(0x1003, []).catch(() => { }); await this.drop(); await this.claim(); await this.run(0x1002, [1]);
    }
    this.on = true;
  }
  async drop() { this.rest = null; await this.d.releaseInterface(this.i).catch(() => { }); await this.d.close().catch(() => { }); }
  /// Nối lại từ đầu: đóng máy để bỏ câu trả lời còn treo, rồi mở phiên mới
  async again() { this.on = false; await this.drop(); await this.start(); }
  async stop() { if (this.on) { this.on = false; await this.run(0x1003, []).catch(() => { }); } await this.drop(); }
  async send(type, op, body) {
    const b = new Uint8Array(12 + body.length), v = new DataView(b.buffer); v.setUint32(0, b.length, true); v.setUint16(4, type, true); v.setUint16(6, op, true); v.setUint32(8, this.tx, true); b.set(body, 12);
    await this.io("out", this.d.transferOut(this.out, b));
  }
  /// Một lượt truyền. Cổng báo kẹt thì gỡ kẹt rồi mới báo mất kết nối.
  async io(way, p, ms) { const r = await ulimit(p, ms); if (r.status === "stall") await this.d.clearHalt(way, this[way]).catch(() => { }); if (r.status !== "ok") throw new UErr("link"); return r.data; }
  /// Nhận trọn một gói, dữ liệu để nguyên từng khúc. step: đang lấy cả tệp ảnh, nhận từng khúc 1 MB và báo phần đã nhận.
  async recv(ms, step) {
    let z = 0, got = 0, b = this.rest || new Uint8Array(0); this.rest = null; const parts = [];
    const more = async () => { for (;;) { const d = await this.io("in", this.d.transferIn(this.in, step ? 1 << 20 : 65536), ms); if (d?.byteLength) return new Uint8Array(d.buffer, d.byteOffset, d.byteLength); if (!d || ++z > 3) throw new UErr("link"); } };
    while (b.length < 12) b = ucat([b, await more()]);
    const v = new DataView(b.buffer, b.byteOffset), n = v.getUint32(0, true), t = v.getUint16(4, true); if (n < 12 || !step && n > 1 << 20) throw new UErr("link");
    for (;; b = await more()) { const d = n - got; parts.push(b.subarray(got ? 0 : 12, d)); if (b.length > d) this.rest = b.slice(d); got += Math.min(d, b.length); if (t === 2) step?.(got / n); if (got >= n) break; }
    return { t, code: v.getUint16(6, true), tx: v.getUint32(8, true), parts };
  }
  async run(op, par, data, allow = [], step) {
    // Khoá an toàn: ngoài các lệnh đọc, chỉ cho chọn ô C1–C7; các mục công thức chỉ ghi được khi đang chép (wr)
    const slot = par[0] === U.sel && data?.length === 2 && data[0] >= 1 && data[0] <= 7 && !data[1], item = this.wr && (par[0] === U.name ? data?.length >= 3 && data.length <= 53 : (U.need.has(par[0]) || par[0] === 0xd19c) && data?.length === 2);
    if (data ? !(op === 0x1016 && par.length === 1 && (slot || item)) : !U.ok.has(op)) throw new UErr("blocked");
    const p = new Uint8Array(new Uint32Array(par).buffer), ms = { 0x1004: 3e4, 0x1007: 3e4, 0x1009: 15e3 }[op];      // thẻ nhiều ảnh thì máy soạn danh sách lâu
    for (const w of [80, 160, 320, 0]) {      // 0x2019: máy đang bận, chờ một chút rồi gửi lại
      this.tx = op === 0x1002 ? 0 : this.tx + 1; await this.send(1, op, p); if (data) await this.send(2, op, data); let got = null, r;
      do { r = await this.recv(ms, step); if (r.t === 2 && (r.tx === this.tx || !got && r.code === op)) got = r.parts; } while (r.t !== 3 || r.tx !== this.tx);      // gói của lệnh trước còn sót thì bỏ qua
      if (r.code === 0x2019 && w) { await uwait(w); continue; } if (r.code !== 0x2001 && allow !== true && !allow.includes(r.code)) throw new UErr("ptp", "0x" + r.code.toString(16));
      return { code: r.code, data: got && (step ? got : new DataView(ucat(got).buffer)) };
    }
  }
  async get(p) { const r = await this.run(0x1015, [p]); if (!r.data) throw new UErr("ptp", "0x" + p.toString(16)); return r.data; }
  async num(p) { const d = await this.get(p); if (d.byteLength < 2) throw new UErr("link"); return d.getUint16(0, true); }
  pick(n) { return this.run(0x1016, [U.sel], Uint8Array.of(n, 0)); }
  async info() {
    const d = (await this.run(0x1001, [])).data; if (!d) throw new UErr("link");
    let o = 8; const str = () => { if (o >= d.byteLength) return ""; const s = ustr(d, o); o += 1 + d.getUint8(o) * 2; return s; }, arr = () => { const n = d.getUint32(o, true), a = []; o += 4; for (let i = 0; i < n; i++, o += 2) a.push(d.getUint16(o, true)); return a; };
    str(); o += 2; const ops = arr(); arr(); const props = arr(); arr(); arr(); str(); return { model: str(), fw: str(), body: uhash(str()), props, ops };
  }
  async block(n) {
    await this.pick(n); await uwait(100); if (await this.num(U.sel) !== n) throw new UErr("slot"); const raw = {}, name = ustr(await this.get(U.name));
    for (let p = U.a; p <= U.b; p++) try { raw[p.toString(16).toUpperCase()] = await this.num(p); } catch (e) { if (e.k !== "ptp" || U.need.has(p)) throw e; }      // mục phụ máy không có thì bỏ qua
    return { slot: n, name, raw };
  }
  async slots(step) {
    const old = await this.num(U.sel), out = []; let bad;
    try {
      for (let n = 1; n <= 7; n++) {
        out.push(await this.block(n)); step(n);
      }
    } catch (e) { bad = e; }
    if (old >= 1 && old <= 7) try { await this.pick(old); } catch (e) { bad ||= new UErr("back"); }
    if (bad) throw bad; return out;
  }
}

/// Máy Fuji đang cắm. dev: máy đang dùng dở, còn đó thì vẫn là nó; rút ra cắm lại thì trình duyệt đưa một máy khác, máy cũ chết hẳn.
const udevHas = async dev => { const l = (await navigator.usb.getDevices()).filter(d => d.vendorId === 0x04cb); return l.includes(dev) ? dev : l[0]; };
/// Nối máy, rồi biết máy đang để làm gì: slots (chép màu), photo (lấy ảnh), mode (chế độ khác). Vừa cắm thì hệ điều hành còn giữ máy một lát, nên thử lại hai lần rồi mới báo.
async function ulink(dev) {
  for (let i = 0; ; i++) {
    const cam = new UCam(dev);
    try { await cam.start(); const f = await cam.info(); return [cam, f, f.props.includes(U.sel) ? "slots" : f.ops.includes(0x1007) && f.ops.includes(0x1009) ? "photo" : "mode"]; }
    catch (e) { await cam.stop().catch(() => { }); if (i > 1 || e.k === "win" || e.k === "mode") throw e; await uwait(700 * (i + 1)); dev = await udevHas(dev).catch(() => null) || dev; }
  }
}
/// Chờ tới lượt dùng cáp. Bảng ảnh đang nối thì đóng lại, đang lưu thì chờ lưu xong.
async function ufree() { while (UL.on) { if (UL.cam && !UL.work) UL.u?.closest(".dlg").remove(); await uwait(100); } }

const usgn = v => v > 0 ? "+" + v : v < 0 ? "−" + -v : "0";
function uread(s) {
  const g = c => s.raw[c] ?? 0, i = v => v & 0x8000 ? v - 65536 : v, t = c => i(g(c)) / 10, f = g("D192"), mono = f >= 6 && f <= 15 && f !== 11, un = (m, v) => m[v] ?? "? " + v, wb = g("D199"), dr = g("D190");
  const r = [["Film", un(U.film, f)], ["Dynamic range", !dr || dr === 65535 ? "Auto" : "DR" + dr], ["White balance", wb === 0x8007 ? g("D19C") + " K" : un(U.wb, wb)], ["WB shift", `R ${usgn(i(g("D19A")))} · B ${usgn(i(g("D19B")))}`], ["Highlight", usgn(t("D19D"))], ["Shadow", usgn(t("D19E"))]];
  if (mono) r.push(["Warm / Cool", usgn(t("D193"))], ["Magenta / Green", usgn(t("D194"))]); else r.push(["Color", usgn(t("D19F"))]);
  const nr = U.nr[g("D1A1")];
  return r.concat([["Sharpness", usgn(t("D1A0"))], ["Noise reduction", nr === undefined ? "? " + g("D1A1") : usgn(nr)], ["Clarity", usgn(t("D1A2"))], ["Grain", un(U.grain, g("D195"))], ["Color Chrome", un(U.lv, g("D196"))], ["Chrome FX Blue", un(U.lv, g("D197"))], ["Smooth skin", un(U.lv, g("D198"))]]);
}

// ——— Màn "Máy ảnh qua cáp" ———
const UMSG = {
  busy: /Mac/.test(navigator.userAgent) ? "Chương trình khác đang giữ máy ảnh. Thoát Photos, Image Capture, X RAW Studio rồi rút cáp cắm lại." : "Ứng dụng khác đang giữ máy ảnh. Đóng ứng dụng đó rồi rút cáp cắm lại.",
  mode: "Máy ảnh chưa ở đúng chế độ. Chọn USB RAW CONV./BACKUP RESTORE, rút cáp cắm lại, trang này tự làm tiếp.",
  win: "Windows đang giữ máy ảnh nên trình duyệt không mở được. Chép ảnh bằng File Explorer rồi bấm Chọn ảnh trong máy.",
  slot: "Máy ảnh không chuyển đúng ô. Rút cáp cắm lại rồi đọc lại.", slow: "Máy ảnh không trả lời. Tắt bật máy ảnh, cắm lại cáp.", link: "Mất kết nối với máy ảnh. Cắm lại cáp rồi thử lại.",
  back: "Đã đọc xong nhưng chưa trả được ô đang chọn về như cũ. Tắt bật lại máy ảnh.", none: "Trình duyệt này không đọc được cáp USB. Mở trang bằng Chrome hoặc Edge trên máy tính, hoặc Chrome trên Android." };
const US = { data: null, busy: false, open: -1, err: "" };
// Đang nối để lấy ảnh (day.js). on: cáp đang có người dùng; cam: máy đang mở; fresh: ảnh mới; got: ảnh đã lưu; last: mốc lần trước; la: thẻ lạ, không chắc ảnh nào mới
const UL = { u: null, cam: null, f: null, D: [], ids: [], at: 0, l: [], sel: new Set(), fresh: new Map(), got: new Set(), last: "", la: false, line: Promise.resolve(), on: false, work: false, xong: false, hoi: false, stop: false, more: false, feed: false, io: null };
try { US.data = JSON.parse(localStorage.getItem("fujix.c17")); if (!Array.isArray(US.data?.slots)) US.data = null; } catch { }
function ushow(o) { if (!o && US.busy) return; $("#uc").hidden = !o; if (o) { menu(false); US.err = navigator.usb ? "" : "none"; udraw(); $("#ux").focus({ preventScroll: true }); } else $("#menu").focus({ preventScroll: true }); }
function udraw(n = 0) {
  const b = $("#ub"), d = US.data; $("#ugo").textContent = US.busy ? `C${Math.min(7, n + 1)} / 7…` : L(d ? "Đọc lại" : "Đọc C1–C7"); $("#ugo").disabled = US.busy || !navigator.usb; $("#uget").hidden = !d || US.busy; $("#ux").disabled = US.busy;
  const m = US.err && L(UMSG[US.err] || UMSG.link) + (US.code ? ` (${US.code})` : ""); $("#uerr").textContent = m || ""; $("#uerr").hidden = !m;
  $("#ucmd").hidden = !(US.err === "busy" && /Mac/.test(navigator.userAgent));
  $("#uinfo").textContent = d ? `${d.model} · ${d.fw} · ${new Date(d.at).toLocaleString(en ? "en-GB" : "vi-VN", { dateStyle: "short", timeStyle: "short" })}` : ""; $("#ust").open = !d || !!US.err;
  b.innerHTML = ""; if (!d) return;
  d.slots.forEach((s, i) => {
    const r = uread(s), o = US.open === i, c = el("div", "uc" + (o ? " on" : "")), h = el("button"), t = el("b"), w = el("span"), f = el("small"); t.textContent = "C" + s.slot; w.textContent = s.name || "—"; f.textContent = r[0][1];
    h.append(t, w, f); h.setAttribute("aria-expanded", o); h.onclick = () => { US.open = o ? -1 : i; udraw(); b.children[i].firstChild.focus({ preventScroll: true }); }; c.append(h);
    if (o) { const g = el("dl"); for (const [k, v] of r.slice(1)) { const q = el("div"), a = el("dt"), z = el("dd"); a.textContent = L(k); z.textContent = v; q.append(a, z); g.append(q); } c.append(g); }
    b.append(c);
  });
}
async function uget(ask) {
  if (US.busy || UC.busy) return; let dev, cam; US.err = US.code = "";
  try { dev = await udevHas() || ask && await navigator.usb.requestDevice({ filters: [{ vendorId: 0x04cb }] }); if (!dev || US.busy || UC.busy) return; } catch (e) { if (e.name !== "NotFoundError") { US.err = "link"; udraw(); } return; }
  US.busy = true; udraw();
  try {
    await ufree(); let f, k;[cam, f, k] = await ulink(dev); if (k !== "slots") throw new UErr("mode");
    const slots = await cam.slots(udraw); US.data = { app: "Fujix", source: "USB · C1–C7", at: new Date().toISOString(), model: f.model, fw: f.fw, slots }; US.open = -1;
    try { localStorage.setItem("fujix.c17", JSON.stringify(US.data)); } catch { }
  } catch (e) { US.err = e.k || "link"; US.code = e.k === "ptp" ? e.message : ""; }
  await cam?.stop().catch(() => { }); US.busy = false; udraw();
}
function usave() {
  const a = el("a"), u = URL.createObjectURL(new Blob([JSON.stringify(US.data, null, 1)], { type: "application/json" })); a.href = u; a.download = `Fujix_C1-C7_${US.data.model.replace(/[^\w-]/g, "")}_${US.data.at.slice(0, 16).replace(/[T:]/g, "-")}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5e3);
}
// Điện thoại không có WebUSB (iPhone) thì không hiện mục này
$("#musb").hidden = !navigator.usb && (matchMedia("(pointer:coarse)").matches || /iPhone|iPad|Android/.test(navigator.userAgent));
$("#musb").onclick = () => ushow(true); $("#ux").onclick = () => ushow(false); $("#ugo").onclick = uget; $("#uget").onclick = usave;

const ulang = applyLang; applyLang = function () { ulang(); if (!$("#uc").hidden) udraw(); };
