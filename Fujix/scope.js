// Biểu đồ ở góc ảnh (bật/tắt từng cái, bấm vào để phân tích). Nút con mắt ẩn hết để chỉ còn ảnh.
let bare = store.get("bare", false), scT = 0, scOn = store.get("scope", ["hist", "vec"]); if (!Array.isArray(scOn)) scOn = ["hist", "vec"];
const scA = canvas(256, 256), scB = canvas(120, 120), scX = scB.getContext("2d", { willReadFrequently: true }), scW = canvas(1, 1);
const EYE = '<path d="M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.800"/>';
const SCOPES = [["hist", "Histogram", '<path d="M3 20h18M4 20v-5l4-7 4 5 3-8 5 9v6"/>'], ["wave", "Waveform", '<path d="M3 13c2-6 4-6 6 0s4 6 6 0 4-6 6 0"/>'], ["rgb", "RGB Parade", '<path d="M5 19V9M8 19v-6M11.500 19V6M14.500 19v-8M18 19V8M21 19v-5"/>'], ["vec", "Vectorscope", '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17M3.500 12h17"/>']];
const svg = p => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
function scopeUI() {
  const on = !!S; $("#eye").hidden = !on || gopen && bare; $("#scb").hidden = !on || bare || !scOn.length; document.body.classList.toggle("bare", bare);
  $("#eye").innerHTML = svg(EYE + (bare ? "" : '<path d="M4.500 3.500l15 17"/>')); const t = bare ? "Hiện biểu đồ trên ảnh" : "Chỉ hiện ảnh"; $("#eye").dataset.la = t; $("#eye").setAttribute("aria-label", L(t));
}
// Gộp nhiều lần kéo thanh. Nhấn giữ xem ảnh gốc thì biểu đồ đổi ngay theo ảnh gốc, thả tay thì về ngay ảnh đã chỉnh; đang chia đôi so sánh thì giữ số liệu của ảnh đã chỉnh.
let scEd = null, scHeld = false, scKey = "";
const scNow = () => gen + "|" + JSON.stringify(st);
/// Đang chia đôi so sánh mà chỉnh tiếp: vẽ riêng ảnh đã chỉnh để đo rồi trả lại khung chia đôi ngay trong cùng một nhịp nên không thấy nháy.
function scSplit() { eng.render(final(), { n: 33 }); const d = grab(); eng.render(final(), { show: true, split, n: 33 }); scEd = d; scKey = scNow(); scRun(d); }
function scRun(d = grab()) { if (!d) return; if (!hold && !cmp) { scEd = d; scKey = scNow(); } if (!bare) scopeDraw(d); if (!$("#an").hidden) anDraw(d); }
function scope() {
  if (!S || bare && $("#an").hidden) return;
  if (hold !== scHeld) { scHeld = hold; clearTimeout(scT); scT = 0; if (hold || !cmp) scRun(); else if (scEd && scKey === scNow()) scRun(scEd); else scSplit(); return; }
  if (!hold && !scT && (!cmp || scKey !== scNow())) scT = setTimeout(() => { scT = 0; if (!S || hold || busy) return; if (!cmp) scRun(); else if (scKey !== scNow()) scSplit(); }, 140);
}
function grab(src = $("#view")) {
  if (!src.width) return null; const A = scA.getContext("2d"); A.imageSmoothingQuality = "high"; A.drawImage(src, 0, 0, 256, 256); scX.imageSmoothingQuality = "high"; scX.drawImage(scA, 0, 0, 120, 120); return scX.getImageData(0, 0, 120, 120).data;
}
function drawVec(x, X, Y, R, d) {
  const g = R / 20.5; x.lineWidth = 1.3 * g; x.fillStyle = "#0008"; x.beginPath(); x.arc(X, Y, R, 0, 7); x.fill();
  for (let i = 0; i < 36; i++) { x.strokeStyle = `hsl(${i * 10 + 29} 60% 55% / .6)`; x.beginPath(); x.arc(X, Y, R, -(i + 1) * Math.PI / 18, -i * Math.PI / 18); x.stroke(); }
  x.lineWidth = .5; x.strokeStyle = "#ffffff24"; x.beginPath(); x.moveTo(X - R, Y); x.lineTo(X + R, Y); x.moveTo(X, Y - R); x.lineTo(X, Y + R); x.stroke();
  x.strokeStyle = "#ffffff55"; x.setLineDash([2, 2]); x.beginPath(); x.moveTo(X, Y); x.lineTo(X + R * Math.cos(.95), Y - R * Math.sin(.95)); x.stroke(); x.setLineDash([]);
  const H = new Float32Array(64), s = 1.2 * Math.sqrt(g);
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    const r = d[i], gg = d[i + 1], b = d[i + 2]; H[Math.min(255, .2126 * r + .7152 * gg + .0722 * b) >> 2]++; if (n % (g > 2 ? 2 : 7)) continue;
    const q = lab(r, gg, b), u = q[0] * 110 * g, w = q[1] * 110 * g; if (u * u + w * w < (R - 1) ** 2) { x.fillStyle = `rgb(${r} ${gg} ${b} / .85)`; x.fillRect(X + u - s / 2, Y - w - s / 2, s, s); }
  }
  // vòng ngoài: dải sáng tối của ảnh, chấm vàng = sáng giữa
  const O = R + 3 * Math.min(g, 1.6), at = p => { let s = 0; for (let i = 0; i < 64; i++) if ((s += H[i]) >= p * 14400) return i / 63; return 1; }, a = t => (.75 + 1.5 * t) * Math.PI, arc = (p, q, col) => { x.strokeStyle = col; x.beginPath(); x.arc(X, Y, O, a(p), a(q)); x.stroke(); };
  x.lineWidth = 1.8; x.lineCap = "round"; arc(0, 1, "#ffffff26"); arc(at(.02), Math.max(at(.98), at(.02) + .01), "#ffffffd9"); const m = a(at(.5)); x.fillStyle = "#ffd60a"; x.beginPath(); x.arc(X + O * Math.cos(m), Y + O * Math.sin(m), 2, 0, 7); x.fill();
}
function drawHist(x, X, Y, W, T, d) {       // lấy căn để thấy cả phần thấp
  const H = [0, 1, 2, 3].map(() => new Float32Array(64)); for (let i = 0; i < d.length; i += 4) { H[0][d[i] >> 2]++; H[1][d[i + 1] >> 2]++; H[2][d[i + 2] >> 2]++; H[3][Math.min(255, .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) >> 2]++; }
  x.fillStyle = "#0007"; x.fillRect(X, Y, W, T);
  for (const [i, col] of [[3, "#ffffff4d"], [0, "#ff3b3088"], [1, "#34c75988"], [2, "#0a84ff88"]]) { const mx = Math.max(...H[i]) || 1; x.fillStyle = col; x.beginPath(); x.moveTo(X, Y + T); H[i].forEach((v, j) => x.lineTo(X + W * j / 63, Y + T - T * .95 * Math.sqrt(v / mx))); x.lineTo(X + W, Y + T); x.fill(); }
}
function drawWave(x, X, Y, W, T, d, parade) {
  const w = parade ? 360 : 120, h = 96, c = new Float32Array(w * h * 3); for (let y = 0; y < 120; y++) for (let i = 0; i < 120; i++) for (let k = 0; k < 3; k++) c[((h - 1 - (d[(y * 120 + i) * 4 + k] * h >> 8)) * w + (parade ? i + k * 120 : i)) * 3 + k]++;
  scW.width = w; scW.height = h; const t = scW.getContext("2d"), o = t.createImageData(w, h); for (let i = 0; i < w * h; i++) { const r = Math.sqrt(c[i * 3]) * 62, g = Math.sqrt(c[i * 3 + 1]) * 62, b = Math.sqrt(c[i * 3 + 2]) * 62; o.data[i * 4] = r + b * .15; o.data[i * 4 + 1] = g + b * .35; o.data[i * 4 + 2] = b; o.data[i * 4 + 3] = 255; }
  t.putImageData(o, 0, 0); x.fillStyle = "#000"; x.fillRect(X, Y, W, T); x.imageSmoothingQuality = "high"; x.drawImage(scW, X, Y + 1, W, T - 2); x.strokeStyle = "#ffffff1f"; x.lineWidth = .5; for (const f of [.25, .5, .75]) { x.beginPath(); x.moveTo(X, Y + T * f); x.lineTo(X + W, Y + T * f); x.stroke(); }
}
const chart = (k, x, X, Y, W, T, d) => k === "hist" ? drawHist(x, X, Y, W, T, d) : k === "vec" ? drawVec(x, X + W / 2, Y + T / 2, Math.min(W, T) / 2 - 5, d) : drawWave(x, X, Y, W, T, d, k === "rgb");
function scopeDraw(d = grab()) {
  if (!d || !scOn.length) return; const c = $("#sc"), k = 3, x = c.getContext("2d"), bw = scOn.length > 2 ? 62 : 82, ls = ["vec", "hist", "wave", "rgb"].filter(s => scOn.includes(s)), W = ls.reduce((a, s) => a + (s === "vec" ? 50 : bw) + 4, -4);
  c.width = W * k; c.height = 50 * k; c.style.width = W + "px"; x.setTransform(k, 0, 0, k, 0, 0); let X = 0;
  for (const s of ls) { if (s === "vec") { drawVec(x, X + 25, 25, 20.5, d); X += 54; } else { x.save(); x.beginPath(); x.roundRect(X, 7, bw, 40, 6); x.clip(); chart(s, x, X, 7, bw, 40, d); x.restore(); X += bw + 4; } }
}
const lin = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
function lab(r, g, b) { r = lin[r]; g = lin[g]; b = lin[b]; const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [1.978 * l - 2.4286 * m + .4506 * s, .026 * l + .7828 * m - .8087 * s]; }

// ——— Đường cong tự động ———
function setCurve(kind) {
  delete st.u.cv; delete st.u.cvk; if (!kind) delete st.u.cv3;
  if (kind === "mono") { const v = monoCurve(); if (v) { st.u.cv = v; st.u.cvk = kind; } else toast("Hai đầu biểu đồ đã đủ"); }
  else if (kind) { const o = smartRender(P, final()), d = new Uint8ClampedArray(P.n * 4); for (let i = 0; i < P.n; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = o[i * 3 + c] * 255; const v = toneCurve(toneRead(d), kind === "deep"); if (v) { st.u.cv = v; st.u.cvk = kind; } else toast("Ảnh quá phẳng, chưa đặt được đường cong"); }
  draw(); commit(); if (tab === "light") panel(true); if (!$("#an").hidden) scope();
}
function curveRow() {
  const r = el("div", "row cvr"); r.append(el("span", "", L("Đường cong"))); for (const [k, n] of [["", "Tắt"], ["airy", "Trong trẻo"], ["deep", "Đậm khối"]]) { const b = el("button", "chip" + ((st.u.cvk || "") === k ? " on" : ""), L(n)); b.setAttribute("aria-pressed", (st.u.cvk || "") === k); b.onclick = () => setCurve(k); r.append(b); } return r;
}
const panel0 = panel; panel = function (k) { panel0(k); if (tab === "light" && S) { $("#body").prepend(curveRow()); fit(); } };

// ——— Phân tích ———
let anRef = null;
function dlg(id, o) { const e = $(id); e.hidden = !o; if (o) { menu(false); e.querySelector(".x").focus({ preventScroll: true }); } else $("#menu").focus({ preventScroll: true }); }
for (const e of document.querySelectorAll(".dlg")) { e.addEventListener("click", v => { if (v.target === e) e.querySelector(".x").click(); }); }
addEventListener("keydown", e => { if (e.key === "Escape") { const d = [...document.querySelectorAll(".dlg:not([hidden])")].pop(); d?.querySelector(".x").click(); } });
const palBar = p => { const b = el("div", "pal"); for (const t of p.tones) { const s = el("span"); s.style.cssText = `flex:${t.s * 100};background:${t.c};color:${t.L > .62 ? "#111" : "#fff"}`; s.textContent = `${L(hname(t.h))} ${Math.round(t.s * 100)}%`; b.append(s); } if (!p.tones.length) b.append(el("span", "no", L("Gần như không màu"))); return b; };
function anDraw(d = S && grab()) {
  const b = $("#anb"), sy = b.scrollTop; b.innerHTML = ""; if (!d) { b.append(el("p", "mut", L("Chọn một ảnh trước đã."))); return; }
  const tg = el("div", "tgs"); for (const [k, n, p] of SCOPES) { const on = scOn.includes(k), q = el("button", on ? "on" : "", svg(p)); q.append(el("span", "", n)); q.setAttribute("aria-pressed", on); q.onclick = () => { scOn = on ? scOn.filter(x => x !== k) : [...scOn, k]; store.set("scope", scOn); scopeUI(); if (!bare) scopeDraw(); anDraw(); $("#anb .tgs").children[SCOPES.findIndex(s => s[0] === k)].focus({ preventScroll: true }); }; tg.append(q); } b.append(tg);
  const g = el("div", "chs"); for (const [k, n] of SCOPES) if (scOn.includes(k)) { const f = el("figure"), c = canvas(k === "vec" ? 480 : 900, 480), x = c.getContext("2d"); x.scale(3, 3); chart(k, x, 0, 0, c.width / 3, 160, d); c.setAttribute("role", "img"); c.setAttribute("aria-label", n); f.append(c); g.append(f); } b.append(g);
  const t = toneRead(d), p = palette(d), cols = [["Ảnh này", [t.p1, t.p50, t.p99]], ...(anRef ? [["Ảnh mẫu", [anRef.t.p1, anRef.t.p50, anRef.t.p99]]] : []), ["Trong trẻo", [.06, .5, .94]], ["Đậm khối", [.03, .33, .89]]], T = el("table"), h = T.insertRow(); h.append(el("th"), ...["Đen", "Giữa", "Trắng"].map(n => el("th", "", L(n))));
  for (const [n, v] of cols) { const r = T.insertRow(); r.append(el("th", "", L(n)), ...v.map(x => el("td", "", String(Math.round(x * 100))))); }
  const L1 = el("div", "col"), R1 = el("div", "col"); L1.append(T); for (const s of toneTips(t)) L1.append(el("p", "mut", L(s))); L1.append(curveRow());
  R1.append(el("b", "", L(pkind(p))), palBar(p));
  if (anRef) { R1.append(el("b", "", L("Ảnh mẫu") + ": " + L(pkind(anRef.p))), palBar(anRef.p)); for (const m of pmatch(p, anRef.p)) { const q = el("p", "mt"), s = el("i"); s.style.background = m.t.c; q.append(s, (m.o.length ? "" : "✓ ") + L(hname(m.t.h)) + ": " + (m.o.length ? m.o.join(", ") : L("khớp"))); R1.append(q); } }
  const w = el("div", "two2"); w.append(L1, R1); b.append(w); b.scrollTop = sy; $("#anr").textContent = L(anRef ? "Đổi ảnh mẫu" : "So với ảnh mẫu"); $("#anc").hidden = $("#anm").hidden = !anRef; $("#anr").classList.toggle("sec", !!anRef);
}
$("#scb").onclick = $("#manl").onclick = () => { dlg("#an", true); anDraw(); }; $("#anx").onclick = () => dlg("#an", false); $("#anr").onclick = () => $("#afile").click(); $("#anc").onclick = () => { anRef = null; anDraw(); }; $("#anm").onclick = () => { if (ktMatchTo(anRef?.m)) anDraw(); };
$("#afile").onchange = async () => { const f = $("#afile").files[0]; $("#afile").value = ""; if (!f) return; try { const b = /\.raf$/i.test(f.name) ? (await rafJpeg(f)) || f : f, i = new Image(), u = URL.createObjectURL(b); i.src = u; await i.decode(); const c = canvas(512, 512); c.getContext("2d").drawImage(i, 0, 0, 512, 512); URL.revokeObjectURL(u); const d = grab(c); anRef = { t: toneRead(d), p: palette(d), m: ktRef(i) }; anDraw(); } catch { toast("Không mở được ảnh này"); } };
$("#eye").onclick = () => { bare = !bare; store.set("bare", bare); scopeUI(); scope(); };
