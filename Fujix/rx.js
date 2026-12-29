"use strict";
// ——— RAW Fuji như trong máy: công thức → thông số, cân trắng + Shift trên kênh đỏ/lam, bảng RAW Conversion theo thứ tự menu X-E5 ———
// Số đo lấy từ thẻ 0xF00C–0xF00E của 43 tệp RAF: mỗi nấc Shift 0,045 khẩu; nhiệt độ K đi gần thẳng theo mired giữa 2856K và D65.
const RX = {
  sims: ["Provia", "Velvia", "Astia", "Classic Chrome", "Reala Ace", "Pro Neg. Hi", "Pro Neg. Std", "Classic Negative", "Nostalgic Neg.", "Eterna", "Eterna Bleach Bypass", "Acros", "Monochrome"],
  grains: ["Off", "Weak, Small", "Weak, Large", "Strong, Small", "Strong, Large"], lv: ["Off", "Weak", "Strong"], drs: ["DR100", "DR200", "DR400", "Auto"],
  wbs: ["Auto White Priority", "Auto", "Auto Ambience Priority", "Daylight", "Shade", "Fluorescent 1", "Fluorescent 2", "Fluorescent 3", "Incandescent"], step: .045, slope: 1.35,
};
function rxParse(t) {
  const g = (n, d = 0) => { const m = t.match(new RegExp(n + " ([+-]?[\\d.]+)")); return m ? +m[1] : d; }, w = t.match(/WB (.+?) R([+-]?\d+) B([+-]?\d+)/) || [0, "Auto", 0, 0], s = (n, d) => (t.match(new RegExp(n + " ([^·]+)")) || [0, d])[1].trim();
  return { sim: t.split(" · ")[0], dr: (d => /auto/i.test(d) ? "Auto" : d)(t.split(" · ")[1] || "DR100"), hl: g("Highlight"), sh: g("Shadow"), col: g("Color"), cl: g("Clarity"), wb: w[1], r: +w[2], b: +w[3], grain: s("Grain", "Off"), cce: s("CCE", "Off"), fx: s("FX Blue", "Off"), ev: 0 };
}
const rxN = v => v === 0 ? "0" : v % 1 ? (v > 0 ? "+" : "") + v.toFixed(1) : (v > 0 ? "+" : "") + v;
const rxLine = x => `${x.sim} · ${x.dr} · Highlight ${rxN(x.hl)} · Shadow ${rxN(x.sh)} · Color ${rxN(x.col)} · Clarity ${rxN(x.cl)} · WB ${x.wb} R${rxN(x.r)} B${rxN(x.b)} · Grain ${x.grain} · CCE ${x.cce} · FX Blue ${x.fx}`;
function rxSim(sim) {
  const a = neutral(), s = sim.toLowerCase(), H = a.hsl, h = (i, u, v, l) => { if (u) H[i][0] = u; if (v) H[i][1] = v; if (l) H[i][2] = l; };
  if (s.includes("velvia")) { a.contrast = 14; a.saturation = 18; a.vibrance = 10; a.blacks = -6; h(5, 0, 6); }
  else if (s.includes("pro neg")) { a.contrast = s.includes("hi") ? 4 : -6; a.saturation = -8; a.highlights = -6; h(1, 0, -6, 8); h(0, 0, -4); h(3, 0, -10); }
  else if (s.includes("astia")) { a.contrast = -4; a.highlights = -8; a.saturation = 6; h(1, 0, -4, 6); h(5, 0, 8); h(2, 0, 6); }
  else if (s.includes("classic chrome")) { a.contrast = 10; a.shadows = -4; a.saturation = -22; h(0, 0, -8); h(2, -6, -22); h(3, -5, -24); h(5, -5, -14, -8); a.gs = [210, 8]; }
  else if (s.includes("classic neg")) { a.contrast = 16; a.highlights = -8; a.saturation = -8; h(0, 8); h(2, -10); h(3, 12, -14); h(4, 10); h(5, -10, -6); a.gs = [190, 14]; a.gh = [50, 10]; }
  else if (s.includes("reala")) { a.contrast = 6; a.saturation = 2; h(3, 4); h(1, 0, 0, 3); }
  else if (s.includes("nostalgic")) { a.contrast = 4; a.shadows = 4; a.saturation = -8; h(3, -10, -14); h(5, 0, -10); a.gh = [42, 22]; a.gs = [30, 6]; }
  else if (s.includes("bleach")) { a.contrast = 24; a.saturation = -52; a.clarity = 8; }
  else if (s.includes("eterna")) { a.contrast = -18; a.highlights = -12; a.shadows = 12; a.saturation = -30; a.gs = [190, 12]; }
  else if (s.includes("acros") || s.includes("mono")) { a.mono = 1; a.contrast = s.includes("acros") ? 10 : 4; h(0, 0, 0, 6); h(5, 0, 0, -10); }
  else a.contrast = 5;
  return a;
}
function rxTemp(wb) {
  const s = wb.toLowerCase(), k = s.includes("k") ? +s.replace(/\D/g, "") : 0; if (k > 2000) return [clamp((k - 5600) / 60, -25, 25), 0];
  return s.includes("daylight") ? [5, 0] : s.includes("shade") ? [14, 2] : s.includes("fluorescent") ? [-10, 10] : s.includes("incandescent") ? [-30, 0] : s.includes("white priority") ? [-3, 0] : s.includes("ambience") ? [4, 0] : [0, 0];
}
const rxWb = x => { const [t, i] = rxTemp(x.wb); return [t + x.r * 2.2 - x.b * 2.2, i + x.r * 1.4 + x.b * 1.4]; };
const rxAmt = t => /strong/i.test(t) ? 1 : /weak/i.test(t) ? .5 : 0;
function rxChrome(a, c, f) { for (const b of [0, 1, 2, 3]) { a.hsl[b][2] -= 6 * c; a.hsl[b][1] += 3 * c; } a.hsl[5][2] -= 10 * f; a.hsl[5][1] += 6 * f; a.hsl[4][2] -= 4 * f; }
function rxAdjust(x) {                  // y hệt công thức của app (FujiRecipe.adjust)
  const a = rxSim(x.sim), d = x.dr.toUpperCase(); if (d.includes("400")) { a.highlights -= 20; a.shadows += 3; } else if (d.includes("200") || d.includes("AUTO")) { a.highlights -= 10; a.shadows += 3; }
  if (x.hl < 0) a.highlights += x.hl * 14; else { a.highlights += x.hl * 9; a.whites += x.hl * 2; a.contrast += x.hl * 3; }
  if (x.sh < 0) a.shadows -= x.sh * 8; else { a.shadows -= x.sh * 9; a.blacks -= x.sh * 4; a.contrast += x.sh * 3; }
  a.saturation += x.col * 6; a.clarity += x.cl * 7; const w = rxWb(x); a.temp += w[0]; a.tint += w[1]; rxChrome(a, rxAmt(x.cce), rxAmt(x.fx));
  const g = x.grain; a.grain = /off/i.test(g) ? 0 : ((/strong/i.test(g) ? 26 : 14) + (/large/i.test(g) ? 8 : 0)) * .7; return a;
}
/// Số cân trắng trên cảm biến: log2(R/G), log2(B/G) ở Auto, lúc chụp, đèn A, D65.
async function rafGains(f) {
  try {
    const h = new DataView(await f.slice(0, 108).arrayBuffer()); if (h.getUint32(0) !== 0x46554A49) return null;
    const o = h.getUint32(100), v = new DataView(await f.slice(o, o + 65536).arrayBuffer()); if (v.getUint16(0) !== 0x4949) return null;
    const at = {}, todo = [v.getUint32(4, true)], seen = new Set(); while (todo.length && seen.size < 8) { const q = todo.pop(); if (seen.has(q) || q + 2 > v.byteLength) continue; seen.add(q); for (let n = Math.min(200, v.getUint16(q, true)), i = 0; i < n; i++) { const e = q + 2 + i * 12; if (e + 12 > v.byteLength) break; const t = v.getUint16(e, true), p = v.getUint32(e + 8, true); if (t === 0xF000) todo.push(p); else if (t >= 0xF00C && t <= 0xF00E) at[t] = p; } }
    const lg = p => { const g = v.getUint32(p, true), r = v.getUint32(p + 4, true), b = v.getUint32(p + 8, true); return [Math.log2(r / g), Math.log2(b / g)]; }, s = at[0xF00C]; if (!s || v.getUint32(s + 12, true) !== 17 || v.getUint32(s + 28, true) !== 21) return null;
    const G = { auto: lg(at[0xF00D]), used: lg(at[0xF00E]), a: lg(s), d: lg(s + 16) }; return Object.values(G).flat().every(Number.isFinite) ? G : null;
  } catch { return null; }
}
const RXK = [[0, 0, 0], [.599, .514, .597], [.744, .708, .736], [.822, .82, .841], [.874, .879, .939], [1.023, 1.101, 1.216], [1.13, 1.241, 1.425]];
function rxGain(x, G, shot) {            // từ cân trắng lúc chụp sang cân trắng của công thức
  const q0 = shot.set; if (q0 && q0.wb === x.wb && q0.r === x.r && q0.b === x.b) return [0, 0];       // đúng cân trắng lúc chụp: ảnh đã mang sẵn
  const s = x.wb.toLowerCase(), mix = (r, b) => [G.a[0] + (G.d[0] - G.a[0]) * r, G.a[1] + (G.d[1] - G.a[1]) * b]; let t = G.auto;
  if (/as shot|custom|underwater/.test(s)) t = [G.used[0] - shot.r * RX.step, G.used[1] - shot.b * RX.step];
  else if (s.includes("daylight")) t = mix(.752, .77);
  else if (!s.includes("auto")) {
    const n = +s.replace(/\D/g, "") || 0, k = n >= 2000 ? n : s.includes("shade") ? 7500 : s.includes("incandescent") ? 3000 : s.includes("fluorescent") ? (n === 3 ? 4100 : n === 2 ? 5000 : 6500) : 0;
    if (k) { const m = (1e6 / 2856 - 1e6 / clamp(k, 2000, 12000)) / (1e6 / 2856 - 1e6 / 6504); let i = RXK.findIndex(q => q[0] >= m); i = Math.max(1, i < 0 ? RXK.length - 1 : i); const p = RXK[i - 1], q = RXK[i], u = (m - p[0]) / (q[0] - p[0]); t = mix(p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u); }
  }
  const v = [t[0] + x.r * RX.step - G.used[0], t[1] + x.b * RX.step - G.used[1]]; return Math.abs(v[0]) + Math.abs(v[1]) < .004 ? [0, 0] : v;
}
const RXM = [[1.256, -.042, -.214], [-.15, 1.55, -.4], [.005, -.362, 1.357]], RXW = (m => { const c = (a, b, d, e) => m[a][b] * m[d][e] - m[a][e] * m[d][b], k = m[0][0] * c(1, 1, 2, 2) - m[0][1] * c(1, 0, 2, 2) + m[0][2] * c(1, 0, 2, 1); return [[c(1, 1, 2, 2), -c(0, 1, 2, 2), c(0, 1, 1, 2)], [-c(1, 0, 2, 2), c(0, 0, 2, 2), -c(0, 0, 1, 2)], [c(1, 0, 2, 1), -c(0, 0, 2, 1), c(0, 0, 1, 1)]].map(r => r.map(v => v / k)); })(RXM);
function gainFn(g) {                     // trả về hàm đổi một điểm sRGB; chỗ đã cháy trắng thì vẫn trắng
  const d = [2 ** (RX.slope * g[0]), 1, 2 ** (RX.slope * g[1])], m = RXM.map(r => [0, 1, 2].map(j => r[0] * d[0] * RXW[0][j] + r[1] * RXW[1][j] + r[2] * d[2] * RXW[2][j])), y = [.2126, .7152, .0722].reduce((s, k, i) => s + k * (m[i][0] + m[i][1] + m[i][2]), 0);
  return (r, g, b) => { const t = clamp((Math.min(r, g, b) - .9) / .1), w = t * t * (3 - 2 * t), x = [dec(r), dec(g), dec(b)]; return m.map((q, i) => { const v = (q[0] * x[0] + q[1] * x[1] + q[2] * x[2]) / y; return clamp(enc(Math.max(0, v + (x[i] - v) * w))); }); };
}
/// Toàn bộ thông số máy dùng lúc chụp, đọc từ MakerNote.
function rxShot(v, o) {
  const F = { 0: "Provia", 0x120: "Astia", 0x200: "Velvia", 0x400: "Velvia", 0x500: "Pro Neg. Std", 0x501: "Pro Neg. Hi", 0x600: "Classic Chrome", 0x700: "Eterna", 0x800: "Classic Negative", 0x900: "Eterna Bleach Bypass", 0xa00: "Nostalgic Neg.", 0xb00: "Reala Ace" };
  const L3 = { 0: "Off", 32: "Weak", 64: "Strong" }, c = v[0x1003] || 0, w = v[0x1002] || 0, g = L3[v[0x1047] || 0] || "Off";
  return { sim: c >= 0x500 && c < 0x600 ? "Acros" : c >= 0x300 && c < 0x400 ? "Monochrome" : F[v[0x1401] || 0] || "Provia", dr: "DR" + (v[0x1403] || 100), hl: o.hl, sh: o.sh, col: o.col, cl: (v[0x100f] || 0) / 1000, r: o.r, b: o.b, ev: 0,
    wb: w === 0xff0 ? (v[0x1005] || 5500) + "K" : { 0: "Auto", 1: "Auto White Priority", 2: "Auto Ambience Priority", 0x100: "Daylight", 0x200: "Shade", 0x300: "Fluorescent 1", 0x301: "Fluorescent 2", 0x302: "Fluorescent 3", 0x400: "Incandescent", 0x600: "Underwater" }[w] || "Custom",
    grain: g === "Off" ? g : g + (v[0x104c] === 32 ? ", Large" : ", Small"), cce: L3[v[0x1048] || 0] || "Off", fx: L3[v[0x104e] || 0] || "Off" };
}
const RAWL = { i: "fuji-raw", n: "RAW Conversion", e: "RAW Conversion", k: "fuji", f: "Provia", g: "", l: "Provia · DR100 · Highlight 0 · Shadow 0 · Color 0 · Clarity 0 · WB As Shot R0 B0 · Grain Off · CCE Off · FX Blue Off", a: { contrast: 5 } };
/// Công thức đang chỉnh trong bảng, chỉ có hiệu lực với đúng màu đang chọn.
const rxOf = (l, s = st) => s && s.rx && s.rx.look === l.i ? s.rx : null;
const rxBare = x => { if (!x) return null; const y = JSON.parse(JSON.stringify(x)); delete y.as; return y; };
const fkey = s => s.look + (s.rx && s.rx.look === s.look ? JSON.stringify(s.rx) : "") + (s.dr === 0 ? "" : "|dr");

// ——— Bảng ———
const RXR = [["ev", "Push/Pull Processing"], ["dr", "Dynamic Range"], ["sim", "Film Simulation"], ["grain", "Grain Effect"], ["cce", "Color Chrome Effect"], ["fx", "Color Chrome FX Blue"], ["wb", "White Balance"], ["ws", "WB Shift"], ["tone", "Tone Curve"], ["col", "Color"], ["cl", "Clarity"]];
let rxOpen = false, rxRow = "sim";
const rxEv = v => { const t = Math.round(v * 3), a = Math.abs(t), w = a / 3 | 0, f = ["", "⅓", "⅔"][a % 3]; return t ? (t < 0 ? "−" : "+") + (w || !f ? w : "") + f : "0"; };
function rxPanel(b) {
  const l = byId[st.look], base = l && l.k === "fuji" ? rxParse(l.l) : P.shot?.set || rxParse(RAWL.l), x = l && rxOf(l) || base;
  const set = o => { if (!l || l.k !== "fuji") { st.look = RAWL.i; st.str = 1; } st.rx = { ...x, ...o, look: st.look }; ensureFix(); draw(); commit(); rxKeep(); };
  const rxKeep = () => { const a = b.querySelector(".rl"), c = b.querySelector(".rv"), s = [a?.scrollTop, c?.scrollTop]; panel(); const d = $("#body"); if (d.querySelector(".rl")) d.querySelector(".rl").scrollTop = s[0]; if (d.querySelector(".rv")) d.querySelector(".rv").scrollTop = s[1]; };
  const val = { ev: rxEv(x.ev || 0), dr: x.dr, sim: x.sim, grain: x.grain, cce: x.cce, fx: x.fx, wb: x.wb, ws: `R${rxN(x.r)} B${rxN(x.b)}`, tone: `H${rxN(x.hl)} S${rxN(x.sh)}`, col: rxN(x.col), cl: rxN(x.cl) };
  const box = el("div", "rx"), hd = el("div", "rh", "<b>RAW CONVERSION</b>"), bt = (i, n, f, off) => { const q = el("button", "ic", ic(i)); q.setAttribute("aria-label", L(n)); q.onclick = f; q.disabled = !!off; hd.append(q); };
  if (P.shot?.set) bt("shot", "Lúc chụp", () => set({ ...P.shot.set, ev: 0, as: 1 })); bt("reset", "Về công thức gốc", () => { delete st.rx; if (st.look === RAWL.i) st.look = ""; ensureFix(); draw(); commit(); rxKeep(); }, !(l && rxOf(l))); bt("ok", "Xong", () => { rxOpen = false; panel(); });
  const rl = el("div", "rl"), rv = el("div", "rv"); for (const [k, n] of RXR) { const q = el("button", k === rxRow ? "on" : "", `<span>${n}</span><em></em>`); q.lastChild.textContent = val[k]; q.onclick = () => { rxRow = k; const t = rl.scrollTop; panel(); $("#body .rl").scrollTop = t; }; rl.append(q); }
  const list = (vs, cur, f, off = () => false) => { for (const v of vs) { const q = el("button", v === cur ? "on" : ""); q.textContent = v; q.disabled = off(v); q.onclick = () => f(v); rv.append(q); } };
  const nums = (a, z, s, cur, f, show = rxN) => { const vs = []; for (let v = z; v >= a - 1e-6; v -= s) vs.push(Math.round(v * 1e4) / 1e4 || 0); list(vs.map(show), show(cur), t => f(vs[vs.map(show).indexOf(t)])); };
  const pm = (n, t, f) => { const w = el("div", "pm"), c = (s, d) => { const q = el("button", "", s); q.setAttribute("aria-label", n + " " + s); q.onclick = () => f(d); return q; }; w.append(c("−", -1), el("b", "", t), c("+", 1)); return w; };
  if (rxRow === "ev") nums(-1, 3, 1 / 3, x.ev || 0, v => set({ ev: v }), rxEv);
  else if (rxRow === "dr") { const top = P.shot?.dr || 400; list(RX.drs, x.dr, v => set({ dr: v }), v => (parseInt(v.slice(2)) || 0) > top); }      // như máy: chỉ chọn được tới DR lúc chụp
  else if (rxRow === "sim") list(RX.sims, x.sim.replace(/\/STD|\+.*/, ""), v => set({ sim: v })); else if (rxRow === "grain") list(RX.grains, x.grain, v => set({ grain: v }));
  else if (rxRow === "cce" || rxRow === "fx") list(RX.lv, x[rxRow], v => set({ [rxRow]: v })); else if (rxRow === "col") nums(-4, 4, 1, x.col, v => set({ col: v })); else if (rxRow === "cl") nums(-5, 5, 1, x.cl, v => set({ cl: v }));
  else if (rxRow === "wb") { const k = /^\d+K$/.test(x.wb) ? parseInt(x.wb) : 0, w = pm("K", k ? k + "K" : "K", d => set({ wb: clamp((k || 5500) + d * 100, 2500, 10000) + "K" })); if (k) w.classList.add("on"); rv.append(w); list(RX.wbs.concat(RX.wbs.includes(x.wb) || k ? [] : [x.wb]), x.wb, v => set({ wb: v })); }
  else if (rxRow === "tone") {
    const p = []; for (let i = 0; i <= 40; i++) { const t = i / 40, d = t - .5, y = t + (d > 0 ? x.hl : x.sh) * .035 * Math.sin(Math.abs(d) * 2 * Math.PI) * (d > 0 ? 1 : -1); p.push((t * 100).toFixed(1) + "," + (60 - clamp(y) * 60).toFixed(1)); }
    rv.append(el("div", "tc", `<svg viewBox="0 0 100 60" preserveAspectRatio="none"><path d="M25 0V60M50 0V60M75 0V60M0 15H100M0 30H100M0 45H100" stroke="#fff3" stroke-width=".4"/><polyline points="${p.join(" ")}" fill="none" stroke="#fff" stroke-width="1.4"/></svg>`));
    for (const [k, n] of [["hl", "Highlights"], ["sh", "Shadows"]]) rv.append(el("small", "", n), pm(n, rxN(x[k]), d => set({ [k]: clamp(x[k] + d * .5, -2, 4) })));
  } else {
    const g = el("div", "sg"), d = el("i"), at = (r, c) => { d.style.left = (r + 9.5) / 19 * 100 + "%"; d.style.top = (9.5 - c) / 19 * 100 + "%"; }; at(x.r, x.b); g.append(d); g.setAttribute("role", "img"); g.setAttribute("aria-label", `WB Shift R${x.r} B${x.b}`); let v = null;
    const mv = e => { const r = g.getBoundingClientRect(); v = [clamp(Math.floor((e.clientX - r.left) / r.width * 19) - 9, -9, 9), clamp(9 - Math.floor((e.clientY - r.top) / r.height * 19), -9, 9)]; at(...v); };
    g.onpointerdown = e => { try { g.setPointerCapture(e.pointerId); } catch { } mv(e); }; g.onpointermove = e => v && mv(e); g.onpointerup = () => { const q = v; v = null; if (q) set({ r: q[0], b: q[1] }); }; g.onpointercancel = () => { v = null; at(x.r, x.b); };
    rv.append(g, pm("R", "R " + rxN(x.r), d => set({ r: clamp(x.r + d, -9, 9) })), pm("B", "B " + rxN(x.b), d => set({ b: clamp(x.b + d, -9, 9) })));
  }
  const c = el("div", "rc"); c.append(rl, rv); box.append(hd, c); b.append(box);
}
