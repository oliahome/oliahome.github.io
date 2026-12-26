"use strict";
// Màn Máy ảnh: thẻ Ảnh, và chép màu vào C1–C7 qua cáp. iPhone không cho trang web nối máy ảnh, nên ảnh qua Wi‑Fi và chụp từ xa nhờ app XApp của Fujifilm.
Object.assign(EN, {
  "Máy ảnh": "Camera", "Ảnh": "Photos", "Công thức": "Recipes",
  "Tải ảnh và điều khiển máy qua Wi‑Fi": "Get photos and control the camera over Wi‑Fi",
  "App XApp của Fujifilm lo phần này: miễn phí, không phải ký lại.": "Fujifilm's XApp handles this. It's free and never needs re-signing.",
  "Bật máy ảnh rồi mở XApp, lần đầu thì ghép đôi theo hướng dẫn trong đó": "Turn the camera on and open XApp; the first time, pair it as XApp shows",
  "Muốn ảnh tự sang điện thoại sau khi chụp: trên máy ảnh bật AUTO IMAGE TRANSFER ORDER, tắt mục thu nhỏ ảnh 3M để nhận đủ cỡ.": "To send photos automatically after shooting, turn on AUTO IMAGE TRANSFER ORDER on the camera, and turn off the 3M resize to get full size.",
  "Tải ảnh về điện thoại, hoặc bấm chụp từ xa": "Save photos to your phone, or shoot remotely",
  "Quay lại đây, bấm Chọn ảnh vừa tải": "Come back here and tap Choose the new photo",
  "Mở XApp": "Open XApp", "Chọn ảnh vừa tải": "Choose the new photo",
  "Cáp hoặc thẻ nhớ": "Cable or SD card", "Đầu đọc thẻ: chọn thẳng tệp RAF hay JPG. Cáp USB‑C: vào app Ảnh, bấm Nhập, rồi quay lại đây.": "Card reader: pick a RAF or JPG directly. USB‑C cable: import in the Photos app, then come back here.", "Cắm thẻ nhớ vào máy tính rồi chọn tệp RAF hay JPG.": "Put the card in your computer, then pick a RAF or JPG.", "Chọn tệp": "Choose file",
  "Chép vào máy": "Copy to camera", "Trả về như cũ": "Undo copy", "Màu trong máy": "In the camera", "Gửi sang máy tính": "Send to computer", "Chép vào máy ảnh": "Copy to camera",
  "Đang nối máy ảnh…": "Connecting to the camera…", "Đang đọc": "Reading", "Đang chép": "Copying", "Đang kiểm lại": "Checking", "Đang trả về như cũ": "Restoring",
  "Đã chép và kiểm khớp": "Copied and checked", "Đã trả về như cũ": "Restored", "chưa đặt tên": "unnamed", "Chép và thay": "Copy and replace",
  "Màu cũ trong các ô này sẽ bị thay. App đã cất bản sao, bấm Trả về như cũ là lấy lại được.": "The recipes now in these slots will be replaced. A copy is saved, so Undo copy brings them back.",
  "Các ô này sẽ về lại như trước lần chép": "These slots will go back to how they were before the copy made on", "Trả về": "Restore",
  "Chưa ai thử chép với bản phần mềm này của máy": "No one has tested copying with this camera firmware yet", "App đọc lại từng mục, sai là tự trả về như cũ.": "The app reads every setting back and restores the slot if anything differs.",
  "Chép bằng cáp cần Chrome hoặc Edge trên máy tính, hay Chrome trên Android. Bấm Gửi sang máy tính để mở đúng danh sách này ở đó.": "Copying by cable needs Chrome or Edge on a computer, or Chrome on Android. Tap Send to computer to open this list there.",
  "Đặt máy ảnh ở USB RAW CONV./BACKUP RESTORE, cắm cáp rồi bấm Chép vào máy.": "Set the camera to USB RAW CONV./BACKUP RESTORE, plug in the cable, then tap Copy to camera.",
  "Đã chép đường dẫn. Mở nó bằng Chrome trên máy tính.": "Link copied. Open it in Chrome on your computer.", "Màu cho máy ảnh": "Camera recipes",
  "Mới chép được với X‑E5 và X100VI. Máy đang cắm:": "Copying works with the X‑E5 and X100VI only. Connected:", "Màu này có thông số máy không nhận:": "This recipe has a setting the camera can't take:",
  "Trình duyệt hết chỗ cất bản sao nên chưa ghi gì vào máy.": "The browser has no room for a backup, so nothing was written to the camera.", "Ô này vừa đổi trên máy. Bấm chép lại lần nữa.": "This slot just changed on the camera. Copy again.", "Máy không nhận hết màu này nên đã trả ô về như cũ:": "The camera didn't take this recipe, so the slot was restored:",
  "Chưa trả được ô về như cũ. Cắm lại cáp rồi bấm Trả về như cũ:": "The slot isn't restored yet. Reconnect the cable, then tap Undo copy:", "Bản sao này của máy khác:": "This copy is from another camera:",
});
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1, XAPP = IOS ? "https://apps.apple.com/app/id1586089681" : "https://fujifilm-x.com/en-gb/products/software/xapp";
const UOK = { "X-E5": ["1.12"], X100VI: ["1.10", "1.31", "1.32"] }, UC = { busy: false, t: "", err: false }, UKEY = "fujix.c17u";      // máy và bản phần mềm đã có người thử ghi, đọc lại, trả về
const MI = { wifi: '<path d="M3 9.500a13 13 0 0118 0M6 13a8.500 8.500 0 0112 0M9 16.300a4.200 4.200 0 016 0"/><circle cx="12" cy="19.300" r=".8" fill="currentColor"/>', sd: '<path d="M7 3h7l4 4v14H7z"/><path d="M10 6.500v3M13 6.500v3"/>' };

// ——— Thẻ Ảnh ———
function kshots(b) {
  const g = el("div", "kss"), card = (i, t, s, steps, acts) => { const c = el("div", "mcd"), h = el("div", "mch", svg(MI[i])), n = el("div"), x = el("b"), y = el("small"), f = el("div", "mcf"); x.textContent = L(t); y.textContent = L(s); n.append(x, y); h.append(n); c.append(h); if (steps.length) { const o = el("ol"); for (const q of steps) o.append(Object.assign(el("li"), { textContent: L(q) })); c.append(o); } f.append(...acts); c.append(f); return c; };
  const pick = (t, cls) => { const q = el("button", "big " + cls, ""); q.textContent = L(t); q.onclick = () => { kclose(); file.click(); }; return q; }, go = Object.assign(el("a", "big sec"), { href: XAPP, target: "_blank", rel: "noopener noreferrer", textContent: L("Mở XApp") });
  const wifi = card("wifi", "Tải ảnh và điều khiển máy qua Wi‑Fi", "App XApp của Fujifilm lo phần này: miễn phí, không phải ký lại.", ["Bật máy ảnh rồi mở XApp, lần đầu thì ghép đôi theo hướng dẫn trong đó", "Tải ảnh về điện thoại, hoặc bấm chụp từ xa", "Quay lại đây, bấm Chọn ảnh vừa tải"], [go, pick("Chọn ảnh vừa tải", "")]);
  const sd = card("sd", "Cáp hoặc thẻ nhớ", IOS ? "Đầu đọc thẻ: chọn thẳng tệp RAF hay JPG. Cáp USB‑C: vào app Ảnh, bấm Nhập, rồi quay lại đây." : "Cắm thẻ nhớ vào máy tính rồi chọn tệp RAF hay JPG.", [], [pick("Chọn tệp", "sec")]);
  wifi.insertBefore(el("p", "mut", L("Muốn ảnh tự sang điện thoại sau khi chụp: trên máy ảnh bật AUTO IMAGE TRANSFER ORDER, tắt mục thu nhỏ ảnh 3M để nhận đủ cỡ.")), wifi.lastChild); g.append(wifi, sd); b.append(g);
}

// ——— Màu nào thành lệnh nào ———
const uhex = p => p.toString(16).toUpperCase(), umono = f => f >= 6 && f <= 15 && f !== 11, u16 = v => v & 0xffff, USET = { lv: { Off: 1, Weak: 2, Strong: 3 }, grain: { Off: 1, "Weak, Small": 2, "Strong, Small": 3, "Weak, Large": 4, "Strong, Large": 5 }, wb: { Auto: 2, "Auto (white)": 0x8020, "Auto (ambience)": 0x8021, Daylight: 4, Shade: 0x8006, Incandescent: 6, Underwater: 8, "Fluorescent 1": 0x8001, "Fluorescent 2": 0x8002, "Fluorescent 3": 0x8003 } };
const UNAME = { [U.name]: "tên", 0xd190: "Dynamic range", 0xd191: "D-Range Priority", 0xd192: "Film", 0xd195: "Grain", 0xd196: "Color Chrome", 0xd197: "Chrome FX Blue", 0xd198: "Smooth skin", 0xd199: "White balance", 0xd19a: "WB R", 0xd19b: "WB B", 0xd19c: "Kelvin", 0xd19d: "Highlight", 0xd19e: "Shadow", 0xd19f: "Color", 0xd1a0: "Sharpness", 0xd1a1: "Noise reduction", 0xd1a2: "Clarity" };
/// Lệnh ghi theo đúng thứ tự máy nhận; null nếu có thông số không đổi được. DR Auto: giữ DR đang có trong ô.
function uplan(id, name, old) {
  const r = RCP[id]; if (!r) return null; const f = U.film.indexOf(r[0]), m = umono(f), k = /^(\d+) K$/.exec(r[12]), ten = v => u16(Math.round(v * 10)), nr = Object.keys(U.nr).find(x => U.nr[x] === r[6]), ok = (v, a, z, s) => v >= a && v <= z && Number.isInteger(v / s);
  if (f < 1 || nr === undefined || ![0, 100, 200, 400].includes(r[1]) || !ok(r[2], -2, 4, .5) || !ok(r[3], -2, 4, .5) || !ok(r[4], -4, 4, 1) || !ok(r[5], -4, 4, 1) || !ok(r[7], -5, 5, 1) || !ok(r[13], -9, 9, 1) || !ok(r[14], -9, 9, 1) || k && !ok(+k[1], 2500, 10000, 10)) return null;
  const o = [[U.name, name], [0xd192, f], [0xd191, 0], [0xd190, r[1] || (old.raw.D190 === 0xffff ? 100 : old.raw.D190)], [0xd195, USET.grain[r[8]]]];
  if (!m) o.push([0xd196, USET.lv[r[9]]], [0xd197, USET.lv[r[10]]]); o.push([0xd198, USET.lv[r[11]]], [0xd199, k ? 0x8007 : USET.wb[r[12]]]); if (k) o.push([0xd19c, +k[1]]);
  if (!m) o.push([0xd19a, u16(r[13])], [0xd19b, u16(r[14])]); o.push([0xd19d, ten(r[2])], [0xd19e, ten(r[3])]); if (!m) o.push([0xd19f, ten(r[4])]);
  o.push([0xd1a0, ten(r[5])], [0xd1a1, +nr], [0xd1a2, ten(r[7])]); return o.every(([p, v]) => p === U.name ? v : Number.isInteger(v)) ? o : null;
}
/// Tên ô: chữ thường của máy, tối đa 14 ký tự, bỏ tên hãng, tên máy, tên phim cho đỡ tốn chỗ.
const uslot = id => {
  const asc = s => s.replace(/đ/g, "d").replace(/Đ/g, "D").normalize("NFD").replace(/[^ -~]/g, ""), drop = ["công thức màu", "công thức", "fujifilm", "fuji", RCP[id][0], "classic neg", "nostalgic neg", ...new Set(Object.values(RCP).map(r => r[15]))].filter(Boolean).sort((a, b) => b.length - a.length); let t = kname(id), o = "";
  for (const w of drop) t = t.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), " "); const ws = asc(t).split(/[\s,.·|:+()[\]/]+/).filter(w => w && w !== "-"); for (const w of ws) { const n = o ? o + " " + w : w; if (n.length > 14) break; o = n; }
  o ||= (ws[0] || asc(RCP[id][0])).slice(0, 14).trim(); return o[0].toUpperCase() + o.slice(1);
};
const uoff = new Set([1, 6, 7]), usame = (p, a, b) => a === b || p === 0xd195 && uoff.has(a) && uoff.has(b);      // hạt tắt: ghi 1, máy đọc lại 6 hoặc 7
const udiff = (a, b, skip) => { const l = []; if (a.name !== b.name && !skip?.has(U.name)) l.push(U.name); for (const k of new Set([...Object.keys(a.raw), ...Object.keys(b.raw)])) { const p = parseInt(k, 16); if (!skip?.has(p) && !usame(p, a.raw[k], b.raw[k])) l.push(p); } return l; }, ulist = l => l.slice(0, 4).map(p => L(UNAME[p] || uhex(p))).join(", ");

// ——— Ghi · đọc lại · trả về ———
Object.assign(UCam.prototype, {
  async put(p, v) {
    const d = p === U.name ? Uint8Array.of(v.length + 1, ...Array.from({ length: v.length }, (_, i) => v.charCodeAt(i)).flatMap(c => [c & 255, c >> 8]), 0, 0) : Uint8Array.of(v & 255, v >> 8);
    const r = await this.run(0x1016, [p], d, true); await uwait(20); return r.code === 0x2001;
  },
  async at(p) { return p === U.name ? ustr(await this.get(p)) : this.num(p).catch(e => { if (e.k === "ptp") return undefined; throw e; }); },
  /// Ghi một ô rồi đọc lại cả bảy ô. Lệch chỗ nào thì trả ô về như cũ rồi báo lỗi.
  async write(n, ops, bank) {
    const old = bank.find(s => s.slot === n); if (bank.length !== 7 || !old) throw new UErr("bank"); if (udiff(old, await this.block(n)).length) throw new UErr("moved");
    try {
      this.wr = true; for (const [p, v] of ops) if (!await this.put(p, v)) throw new UErr("no", ulist([p])); this.wr = false;
      const all = [], bad = []; for (let i = 1; i <= 7; i++) { const s = await this.block(i); all.push(s); if (i === n) { bad.push(...ops.filter(([p, v]) => !usame(p, v, p === U.name ? s.name : s.raw[uhex(p)])).map(o => o[0]), ...udiff(old, s, new Set(ops.map(o => o[0])))); } else bad.push(...udiff(bank.find(x => x.slot === i), s)); }
      if (bad.length) throw new UErr("no", ulist(bad)); return all;
    } catch (e) { this.wr = false; try { if (!["no", "ptp"].includes(e.k)) await this.again(); await this.back(old); } catch (x) { throw new UErr("stuck", "C" + n + " · " + (x.message || x.k)); } throw new UErr("undone", "C" + n + " · " + (e.message || e.k)); }
  },
  /// Trả một ô về đúng bản sao, kể cả giá trị máy giấu khi ở phim đen trắng hay không dùng Kelvin.
  async back(s) {
    const g = p => p === U.name ? s.name : s.raw[uhex(p)], f = g(0xd192), set = async (p, v = g(p)) => { if (v !== undefined && !usame(p, v, await this.at(p))) await this.put(p, v); };
    if (!f || f === 0xffff) throw new UErr("bank"); await this.pick(s.slot); await uwait(100); if (await this.num(U.sel) !== s.slot) throw new UErr("slot");
    try {
      this.wr = true; await set(U.name); await set(0xd192, umono(f) ? 1 : f); await set(0xd191, 0); if (g(0xd190) !== 0xffff) await set(0xd190); await set(0xd195, [6, 7].includes(g(0xd195)) ? 1 : undefined); for (const p of [0xd196, 0xd197, 0xd198]) await set(p);
      const k = g(0xd19c); if (k !== undefined && await this.at(0xd19c) !== k) { await set(0xd199, 0x8007); await set(0xd19c); } for (const p of [0xd199, 0xd19a, 0xd19b, 0xd19d, 0xd19e, 0xd19f, 0xd1a0, 0xd1a1, 0xd1a2, 0xd191, 0xd192]) await set(p);
    } finally { this.wr = false; }
    const bad = udiff(s, await this.block(s.slot)); if (bad.length) throw new UErr("bank", ulist(bad));
  }
});
const usay = t => { UC.t = t; const n = $("#kn"); if (n) n.textContent = t; }, uhis = () => { try { const a = JSON.parse(localStorage.getItem(UKEY)); return Array.isArray(a) ? a.filter(d => d?.slots?.length === 7 && d.n?.length) : []; } catch { return []; } }, ucopyOf = () => uhis().pop() || null;
/// Cất bản sao của từng lần chép; đầy thì bỏ lần ở giữa, luôn giữ bản đầu tiên.
const uhisSave = a => a.length ? localStorage.setItem(UKEY, JSON.stringify(a.length > 12 ? [a[0], ...a.slice(-11)] : a)) : localStorage.removeItem(UKEY);
const ukeep = (slots, f) => { US.data = { app: "Fujix", source: "USB · C1–C7", at: new Date().toISOString(), model: f.model, fw: f.fw, slots }; try { localStorage.setItem("fujix.c17", JSON.stringify(US.data)); } catch { } };
const UTXT = { full: "Trình duyệt hết chỗ cất bản sao nên chưa ghi gì vào máy.", model: "Mới chép được với X‑E5 và X100VI. Máy đang cắm:", plan: "Màu này có thông số máy không nhận:", moved: "Ô này vừa đổi trên máy. Bấm chép lại lần nữa.", undone: "Máy không nhận hết màu này nên đã trả ô về như cũ:", stuck: "Chưa trả được ô về như cũ. Cắm lại cáp rồi bấm Trả về như cũ:", other: "Bản sao này của máy khác:" };
/// Mở máy ảnh (đã cho phép một lần thì không hỏi lại), làm việc, rồi luôn trả ô đang chọn về như cũ và đóng.
async function urun(job) {
  if (UC.busy) return; let cam; UC.busy = true; UC.err = false; usay(L("Đang nối máy ảnh…")); kdraw(true);
  try {
    const dev = (await navigator.usb.getDevices()).find(d => d.vendorId === 0x04cb) || await navigator.usb.requestDevice({ filters: [{ vendorId: 0x04cb }] }).catch(e => { throw e.name === "NotFoundError" ? new UErr("cancel") : e; }); cam = new UCam(dev); await cam.start();
    const f = await cam.info(); if (!UOK[f.model]) throw new UErr("model", f.model); if (!f.props.includes(U.sel)) throw new UErr("mode"); cam.old = await cam.num(U.sel); usay(await job(cam, f) || "");
  } catch (e) { if (e.k === "cancel") usay(""); else { UC.err = true; if (e.k === "busy" && /Mac/.test(navigator.userAgent)) { ushow(true); US.err = "busy"; udraw(); } usay(UTXT[e.k] ? L(UTXT[e.k]) + (["moved", "full"].includes(e.k) ? "" : " " + e.message) : L(UMSG[e.k] || UMSG.link)); } }
  if (cam) { if (cam.old >= 1 && cam.old <= 7) await cam.pick(cam.old).catch(() => { }); await cam.stop().catch(() => { }); } UC.busy = false; if (!$("#ky").hidden) kdraw(true);
}
const ujobs = () => SLOTS.slice(0, 7).filter(s => K.plan[s]).map(s => [+s[1], K.plan[s]]);
/// Hỏi lại trước khi ghi vào máy. rows: [ô, tên, dòng nhỏ]; notes: [chữ, là lời nhắc].
const uask = (title, rows, notes, act) => new Promise(ok => {
  pop(title, u => {
    u.classList.add("uas"); for (const [n, t, d] of rows) { const r = el("div", "uar"), a = el("b"), c = el("span"), s = el("small"); a.textContent = "C" + n; c.textContent = t; s.textContent = d; c.append(s); r.append(a, c); u.append(r); }
    for (const [t, w] of notes) { const p = el("p", w ? "uaw" : "mut"); p.textContent = t; u.append(p); } const go = el("button", "big"); go.textContent = L(act) + " " + rows.map(r => "C" + r[0]).join(", "); u.append(go);
  });
  const d = [...document.querySelectorAll(".dlg")].pop(), end = v => { d.remove(); ok(v); }; d.querySelector(".x").onclick = () => end(false); d.onclick = e => { if (e.target === d) end(false); }; d.querySelector(".us .big").onclick = () => end(true);
});
const uwarn = f => UOK[f.model].includes(f.fw) ? [] : [[`${L("Chưa ai thử chép với bản phần mềm này của máy")} (${f.model} ${f.fw}). ${L("App đọc lại từng mục, sai là tự trả về như cũ.")}`, true]];
const ucopy = () => urun(async (cam, f) => {
  const jobs = ujobs(); let bank = await cam.slots(n => usay(`${L("Đang đọc")} C${n}`)); ukeep(bank, f); for (const [n, id] of jobs) if (!uplan(id, uslot(id), bank[n - 1])) throw new UErr("plan", `C${n} · ${kname(id)}`);
  if (!await uask("Chép vào máy ảnh", jobs.map(([n, id]) => [n, kname(id), (bank[n - 1].name || L("chưa đặt tên")) + " → " + uslot(id)]), [[L("Màu cũ trong các ô này sẽ bị thay. App đã cất bản sao, bấm Trả về như cũ là lấy lại được.")], ...uwarn(f)], "Chép và thay")) return ""; const his = uhis(), keep = { at: new Date().toISOString(), model: f.model, fw: f.fw, slots: bank, n: [] };
  for (const [n, id] of jobs) {
    keep.n.push(n); try { uhisSave([...his, keep]); } catch { throw new UErr("full"); } usay(`${L("Đang chép")} C${n}: ${kname(id)}`);      // cất bản sao trước, không cất được thì không ghi
    try { bank = await cam.write(n, uplan(id, uslot(id), bank[n - 1]), bank); } catch (e) { if (["undone", "moved"].includes(e.k)) { keep.n.pop(); uhisSave(keep.n.length ? [...his, keep] : his); } throw e; }      // ô này còn nguyên thì khỏi giữ bản sao
    ukeep(bank, f); const s = "C" + n; K.done[s] = id; K.log.unshift([Date.now(), s, id]); ksave();
  }
  return `${L("Đã chép và kiểm khớp")}: ${jobs.map(j => "C" + j[0]).join(", ")}`;
});
const uundo = () => urun(async (cam, f) => {
  const a = uhis(), k = a[a.length - 1]; if (!k) return ""; if (k.model !== f.model) throw new UErr("other", k.model);
  if (!await uask("Trả về như cũ", k.n.map(n => [n, k.slots[n - 1].name || L("chưa đặt tên"), uread(k.slots[n - 1])[0][1]]), [[`${L("Các ô này sẽ về lại như trước lần chép")} ${new Date(k.at).toLocaleString(en ? "en-GB" : "vi-VN", { dateStyle: "short", timeStyle: "short" })}.`]], "Trả về")) return "";
  while (k.n.length) { const n = k.n[k.n.length - 1]; usay(`${L("Đang trả về như cũ")}: C${n}`); await cam.back(k.slots[n - 1]); k.n.pop(); uhisSave(k.n.length ? a : a.slice(0, -1)); delete K.done["C" + n]; ksave(); }
  ukeep(await cam.slots(() => { }), f); return L("Đã trả về như cũ");
});
/// Danh sách ô đi theo đường dẫn, để chọn trên điện thoại rồi mở ở máy tính có Chrome mà chép.
async function usend() {
  const u = location.origin + location.pathname + "#c=" + SLOTS.filter(s => K.plan[s]).map(s => s + "~" + K.plan[s]).join(",");
  try { if (navigator.share && matchMedia("(pointer:coarse)").matches) await navigator.share({ title: "Fujix · " + L("Màu cho máy ảnh"), url: u }); else { await navigator.clipboard.writeText(u); toastK(L("Đã chép đường dẫn. Mở nó bằng Chrome trên máy tính.")); } } catch (e) { if (e.name !== "AbortError") prompt("Fujix", u); }
}
function urecv() {
  if (!location.hash.startsWith("#c=")) return false; let n = 0; let t = ""; try { t = decodeURIComponent(location.hash.slice(3)); } catch { } for (const x of t.split(",")) { const [s, id] = x.split("~"); if (SLOTS.includes(s) && Object.hasOwn(RCP, id) && Object.hasOwn(byId, id)) { if (!n++) { K.plan = {}; K.done = {}; } kput(s, id); } }
  history.replaceState(null, "", location.pathname + location.search); if (n) camOpen("cam"); return n > 0;
}
function camOpen(t) { K.open = ""; K.pick = null; K.tab = t; dlg("#ky", true); kdraw(); }
function camFoot(btn) {
  const n = ujobs().length; if (UC.t) $("#kn").textContent = UC.t; $("#kn").classList.toggle("bad", UC.err); if (UC.busy) return;
  if (!navigator.usb) { if (n) btn(L("Gửi sang máy tính"), usend, true); return; }
  if (ucopyOf()) btn(L("Trả về như cũ"), uundo, true); btn(L("Màu trong máy"), () => ushow(true), true); if (n) btn(`${L("Chép vào máy")} (${n})`, ucopy);
}
const camHint = () => el("p", "mut", L(navigator.usb ? "Đặt máy ảnh ở USB RAW CONV./BACKUP RESTORE, cắm cáp rồi bấm Chép vào máy." : "Chép bằng cáp cần Chrome hoặc Edge trên máy tính, hay Chrome trên Android. Bấm Gửi sang máy tính để mở đúng danh sách này ở đó."));
K.tab = "shots"; addEventListener("beforeunload", e => { if (UC.busy) e.preventDefault(); }); addEventListener("hashchange", urecv); setTimeout(urecv, 0);
