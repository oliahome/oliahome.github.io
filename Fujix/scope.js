// Biểu đồ nhỏ ở góc ảnh: vòng màu (hướng = sắc, xa tâm = đậm) và histogram. Nút con mắt ẩn hết để chỉ còn ảnh.
let bare = store.get("bare", false), scT = 0;
const scA = canvas(256, 256), scB = canvas(120, 120), scX = scB.getContext("2d", { willReadFrequently: true });
const EYE = '<path d="M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12Z"/><circle cx="12" cy="12" r="2.800"/>';
function scopeUI() {
  const on = !!S; $("#eye").hidden = !on || gopen && bare; $("#sc").hidden = !on || bare; document.body.classList.toggle("bare", bare);
  $("#eye").innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${EYE}${bare ? "" : '<path d="M4.500 3.500l15 17"/>'}</svg>`;
  const t = bare ? "Hiện biểu đồ trên ảnh" : "Chỉ hiện ảnh"; $("#eye").dataset.la = t; $("#eye").setAttribute("aria-label", L(t));
}
// Gộp nhiều lần kéo thanh; đang so sánh hoặc xem ảnh gốc thì giữ số liệu của ảnh đã chỉnh
function scope() { if (bare || !S || cmp || hold || scT) return; scT = setTimeout(() => { scT = 0; if (!bare && S && !cmp && !hold && !busy) scopeDraw(); }, 140); }
function scopeDraw() {
  const v = $("#view"), A = scA.getContext("2d"); if (!v.width) return;
  A.imageSmoothingQuality = "high"; A.drawImage(v, 0, 0, 256, 256); scX.imageSmoothingQuality = "high"; scX.drawImage(scA, 0, 0, 120, 120);
  const d = scX.getImageData(0, 0, 120, 120).data, H = [0, 1, 2, 3].map(() => new Float32Array(64)), c = $("#sc"), k = 3, x = c.getContext("2d");
  if (c.width !== 136 * k) { c.width = 136 * k; c.height = 50 * k; } x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, 136, 50);
  const X = 25, R = 20.5; x.lineWidth = 1.3; x.fillStyle = "#0008"; x.beginPath(); x.arc(X, X, R, 0, 7); x.fill();
  for (let i = 0; i < 36; i++) { x.strokeStyle = `hsl(${i * 10 + 29} 60% 55% / .6)`; x.beginPath(); x.arc(X, X, R, -(i + 1) * Math.PI / 18, -i * Math.PI / 18); x.stroke(); }
  x.lineWidth = .5; x.strokeStyle = "#ffffff24"; x.beginPath(); x.moveTo(X - R, X); x.lineTo(X + R, X); x.moveTo(X, X - R); x.lineTo(X, X + R); x.stroke();
  x.strokeStyle = "#ffffff55"; x.setLineDash([2, 2]); x.beginPath(); x.moveTo(X, X); x.lineTo(X + R * Math.cos(.95), X - R * Math.sin(.95)); x.stroke(); x.setLineDash([]);
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    const r = d[i], g = d[i + 1], b = d[i + 2], y = .2126 * r + .7152 * g + .0722 * b; H[0][r >> 2]++; H[1][g >> 2]++; H[2][b >> 2]++; H[3][Math.min(255, y) >> 2]++;
    if (n % 7) continue; const q = lab(r, g, b), u = q[0] * 110, w = q[1] * 110; if (u * u + w * w < (R - 1) ** 2) { x.fillStyle = `rgb(${r} ${g} ${b} / .85)`; x.fillRect(X + u - .6, X - w - .6, 1.2, 1.2); }
  }
  // vòng ngoài: dải sáng tối của ảnh, chấm vàng = sáng giữa
  const at = p => { let s = 0; for (let i = 0; i < 64; i++) if ((s += H[3][i]) >= p * 14400) return i / 63; return 1; }, a = t => (.75 + 1.5 * t) * Math.PI, arc = (p, q, col) => { x.strokeStyle = col; x.beginPath(); x.arc(X, X, 23.500, a(p), a(q)); x.stroke(); };
  x.lineWidth = 1.8; x.lineCap = "round"; arc(0, 1, "#ffffff26"); arc(at(.02), Math.max(at(.98), at(.02) + .01), "#ffffffd9"); const m = a(at(.5)); x.fillStyle = "#ffd60a"; x.beginPath(); x.arc(X + 23.500 * Math.cos(m), X + 23.500 * Math.sin(m), 1.5 + .5, 0, 7); x.fill();
  // histogram: lấy căn để thấy cả phần thấp
  x.save(); x.beginPath(); x.roundRect(54, 7, 82, 40, 6); x.clip(); x.fillStyle = "#0007"; x.fillRect(54, 7, 82, 40);
  for (const [i, col] of [[3, "#ffffff4d"], [0, "#ff3b3088"], [1, "#34c75988"], [2, "#0a84ff88"]]) { const mx = Math.max(...H[i]) || 1; x.fillStyle = col; x.beginPath(); x.moveTo(54, 47); H[i].forEach((v, j) => x.lineTo(54 + 82 * j / 63, 47 - 38 * Math.sqrt(v / mx))); x.lineTo(136, 47); x.fill(); } x.restore();
}
const lin = Float32Array.from({ length: 256 }, (_, i) => (i /= 255) <= .04045 ? i / 12.92 : ((i + .055) / 1.055) ** 2.4);
function lab(r, g, b) { r = lin[r]; g = lin[g]; b = lin[b]; const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b); return [1.978 * l - 2.4286 * m + .4506 * s, .026 * l + .7828 * m - .8087 * s]; }
$("#eye").onclick = () => { bare = !bare; store.set("bare", bare); scopeUI(); scope(); };
build(); applyLang(); start();
