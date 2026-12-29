"use strict";
// Gemini học: sổ bài (chọn theo cảnh, đếm đúng sai), nhật ký dùng máy, gu rút ra, bài Gemini tự viết.
// Mọi thứ ở lại trên máy (localStorage "fujix.learn"); không lưu ảnh, tên tệp hay vị trí.

// ——— Số đo và thẻ cảnh (đo trên ảnh gốc) ———
function lfeat(o, w, h, sk) {
  const n = w * h, step = Math.max(1, n / 6000 | 0), L = [], C = []; let clip = 0, a = 0, b = 0, g = 0, sky = 0, leaf = 0, skin = 0, sl = 0, sx = 0, sy = 0, k = 0;
  for (let i = 0; i < n; i += step) {
    const r = o[i * 3], gr = o[i * 3 + 1], bl = o[i * 3 + 2], [l, x, y] = oklab(r, gr, bl), c = Math.hypot(x, y), hue = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; k++;
    L.push(.299 * r + .587 * gr + .114 * bl); C.push(c); if (Math.max(r, gr, bl) >= .9785) clip++;
    if (l > .3 && l < .96 && c < .06) { a += x; b += y; g++; }
    if ((i / w | 0) < h * .55 && l > .4 && hue > 200 && hue < 280 && c > .035) sky++; else if (hue > 100 && hue < 170 && c > .04) leaf++;
    else if (hue > 25 && hue < 75 && c > .035 && c < .14 && l > .45 && l < .88 && r > gr && gr > bl) { skin++; sl += l; sx += x; sy += y; }
  }
  L.sort((p, q) => p - q); C.sort((p, q) => p - q); const at = (v, t) => v[Math.min(v.length - 1, t * v.length | 0)] || 0, mean = C.reduce((p, q) => p + q, 0) / k, f3 = v => Math.round(v * 1000) / 1000;
  const m = { mid: f3(at(L, .5)), p1: f3(at(L, .01)), p99: f3(at(L, .99)), clip: f3(100 * clip / k), c: f3(mean), c95: f3(at(C, .95)), a: f3(g ? a / g : 0), b: f3(g ? b / g : 0), sky: f3(sky / k), leaf: f3(leaf / k), skin: f3(skin / k), skl: f3(skin ? sl / skin : 0), skh: skin ? Math.round(Math.atan2(sy, sx) * 180 / Math.PI) : 0, skc: f3(skin ? Math.hypot(sx, sy) / skin : 0) };
  if (sk !== undefined) Object.assign(m, sk ? { skin: Math.max(.03, m.skin), skl: f3(sk.l), skh: Math.round(sk.hue), skc: f3(sk.c) } : { skin: 0, skl: 0, skh: 0, skc: 0 });
  return m;
}
function ltags(m, raw, scene) {
  const t = [raw ? "raw" : "jpg"], s = String(scene || "").toLowerCase(), add = (c, k) => c && t.push(k);
  add(m.skin > .025, "da"); add(m.skin > .08, "chandung"); add(m.mid < .28 && m.p99 > .7 || /đêm/.test(s), "dem"); add(m.mid < .36, "toi"); add(m.mid > .66, "sang");
  add(m.sky > .07, "troi"); add(m.leaf > .15, "la"); add(m.b > .018 && m.mid < .5 && m.sky < .05, "denvang"); add(m.b > .018 && m.sky > .02 || /hoàng hôn|bình minh/.test(s), "hoanghon");
  add(m.p1 > .1 && m.p99 < .92 || /sương|mù/.test(s), "suong"); add(m.c95 > .15 || m.c > .09, "ruc"); add(m.a < -.01, "amluc"); add(m.b < -.015, "lanh"); add(m.b > .022, "am");
  add(m.clip > 1, "chay"); add(m.p99 - m.p1 < .65, "bet"); add(/biển/.test(s), "bien"); add(/phố|đường/.test(s), "pho");
  return t;
}
const LTAGVI = { raw: "ảnh RAW", jpg: "ảnh JPG", da: "ảnh có người", chandung: "chân dung", dem: "ảnh đêm", toi: "ảnh tối", sang: "ảnh sáng", troi: "ảnh có trời", la: "ảnh nhiều lá", denvang: "đèn vàng", hoanghon: "hoàng hôn", suong: "sương mù", ruc: "ảnh rực", amluc: "ảnh ám xanh lá", lanh: "ảnh lạnh", am: "ảnh ấm", chay: "ảnh cháy", bet: "ảnh bệt", bien: "ảnh biển", pho: "ảnh phố" };

// ——— Sổ bài: [mã, thẻ (khớp một thẻ là đủ; rỗng = ảnh nào cũng được), từ trong lời xin, bài, điều kiện thêm] ———
const LBOOK = [
  ["duc", "bet suong", "đục|trong|bệt|mù|hazy", "Đục là chưa dùng hết dải sáng: blacks −10…−20, whites +8…+18, rồi mới contrast; đừng chỉ tăng màu."],
  ["bet-trang", "bet", "bệt|phim|trong", "Đổi màu mà quên trắng thì ảnh bệt: whites +10 tới khi điểm sáng nhất khoảng 0.95."],
  ["khoi", "bet da", "khối|nổi|tương phản", "Cần khối thì highlights −10, shadows +10 rồi contrast +10; contrast lớn một mình làm cháy và bít."],
  ["bet-nguon", "chay bet", "bệt|tương phản", "Bệt do vùng sáng bị ép: nới highlights trước (+10), thiếu mới thêm contrast; đừng đẩy contrast +30 và whites +40."],
  ["buda", "am lanh amluc da", "sạch|bẩn|xỉn|clean", "Màu bẩn là lẫn màu bù (vàng–lam, lục–hồng): rút bớt màu bù bằng temp, tint ±5…10 hay hsl sat −15; tăng saturation chỉ làm đậm cái bẩn."],
  ["trang-da", "da", "da|trắng|hồng", "Trắng trung tính thì da ấm nhìn khoẻ: giữ tường, áo trắng không vàng, đừng nhuộm ấm cả ảnh vì da."],
  ["da-sac", "da chandung", "da|skin|mặt", "Đích da: sắc 42–49°, đậm 0.06–0.07; ngả vàng thì hsl orange hue −4…−8, đỏ gắt thì hue +5 và sat −10."],
  ["da-nang", "da toi", "da|sáng|mặt", "Nâng sáng mặt tối làm da vàng thêm 5–7°: kèm hsl orange hue −5, đừng chỉ kéo temp (da xám trước khi hết vàng)."],
  ["da-sang", "chandung", "da|sáng|mịn|trắng", "Da đẹp là cam NHẠT và sáng: hsl orange sat −5…−12, lum +6…+10; không tăng saturation cả ảnh."],
  ["da-do", "da denvang", "đỏ|da|red", "Da đỏ (sắc dưới 38°): hsl red hue +8, sat −12, orange hue +5; magenta sat −8 để khỏi loang.", m => m.skh > 0 && m.skh < 42],
  ["da-vang", "da", "vàng|da|yellow", "Da vàng (sắc trên 55°): hsl orange hue −6, sat −10, yellow sat −8; temp chỉ −4…−8.", m => m.skh > 53],
  ["da-tai", "da", "da|tái|xám|nhợt", "Da tái (đậm dưới 0.045): vibrance +8, hsl orange sat +6; tránh temp lạnh và nâng phơi quá tay.", m => m.skc > 0 && m.skc < .048],
  ["da-hong", "da chandung", "hồng|trắng hồng|pink", "Muốn da hồng đừng kéo tint cả ảnh; chỉ hsl orange hue −5, red sat −6, orange lum +8."],
  ["mat-du", "chandung", "sáng|da|đẹp", "Mặt đã sáng (L từ 0.70) thì đừng nâng nữa: mở shadows +15, giữ highlights −10…−20.", m => m.skl >= .7],
  ["mat-toi", "da", "tối|ngược sáng|mặt", "Mặt tối: shadows +25…+40, exposure +0.2…+0.4, highlights −30 để nền không cháy.", m => m.skl > 0 && m.skl < .6],
  ["troi-tim", "troi", "trời|tím|xanh|sky", "Trời ngả tím thì hsl blue hue −10…−15 (về lơ); trời đúng lam rồi thì đừng xoay."],
  ["troi-sau", "troi", "trời|xanh|sâu|sky", "Trời sâu nhờ hsl blue lum −10…−18, sat tối đa +10; đậm quá thành áp phích."],
  ["troi-trang", "troi chay", "trời|cháy|mây", "Trời, mây trắng: highlights −40…−65, whites −10 trước khi tăng exposure."],
  ["troi-kaki", "troi amluc", "trời|xám|vàng", "Trời ngả vàng xám: temp −6…−10 và tint +4; chỉ hạ temp thì trời hoá tím.", m => m.b > .01 && m.b < .035],
  ["troi-teal", "troi bien", "trời|biển|trong", "Trời, biển bẩn vì lẫn vàng: hsl aqua và blue lum +4, hue về lơ-lam; tăng sat thì chỗ vàng cũng đậm."],
  ["troi-that", "bien troi lanh", "ám|cân bằng|biển", "Trời, biển xanh chiếm mảng lớn là màu thật, không phải ám: đừng tăng temp, tint để khử."],
  ["la-tram", "la", "lá|cây|trầm|nổi", "Muốn chủ thể nổi trên lá: hsl green sat −30, lum −15; yellow sat −15, lum −8, nhẹ tay nếu có da."],
  ["la-sach", "la", "lá|cỏ|xanh|tươi", "Lá ngả nâu xỉn: hsl yellow hue +10, green sat +8; cỏ rực quá thì giảm sat chứ đừng cộng thêm lục."],
  ["la-da", "la da", "da|lá|ám", "Lá hắt làm da ngả lục: tint +5…+10, không kéo temp."],
  ["ruc-kho", "ruc", "rực|chói|dịu|gắt", "Ảnh rực: hạ sat −8 còn chói, −30 thì khô; dùng vibrance −20…−35, saturation −5, rồi mới chỉnh sáng tối."],
  ["ruc-dai", "ruc", "rực|chói|đỏ|dịu", "Dịu đúng dải đang gắt bằng hsl sat −20, lum −6; dải nhạt để yên."],
  ["ruc-do", "ruc da", "đỏ|rực", "Hạ đậm đỏ xong da ngả hồng tím: hsl red hue +5 (tối đa +7)."],
  ["ruc-don", "ruc bet", "rực|kodak|phim", "Đã chọn màu đậm thì vibrance, saturation thêm không quá 0; nhiều bước cùng chiều cộng dồn thành rực."],
  ["luc-khu", "amluc", "ám|xanh lá|lục|green", "Ám xanh lá: tint +10…+20, temp +5…+10, khử khoảng một phần ba tới hai phần ba, đừng khử sạch."],
  ["luc-han", "amluc", "hàn|korea|trong", "Màu Hàn từ ảnh ám lục: tint +15, clarity −20, shadows −15, hsl green sat −22, lum −10, da hồng cam."],
  ["han-am", "da sang", "hàn|korea|trong trẻo", "Hàn ấm: temp tối đa +6, sáng hơi lơ (highTone 200, sat 6), giữa ấm (midTone 50, sat 8), đen hơi nâng blacks +10.", m => m.mid > .4 && m.skin > .025],
  ["nhat", "da sang", "nhật|japan|trong|nhẹ", "Kiểu Nhật trong: exposure +0.2, contrast −12, highlights −25, shadows +25, saturation −6; giữ da ấm, đừng ngả lơ.", m => m.mid > .4 && m.skin > .025],
  ["nang-that", "hoanghon am", "nắng|hoàng hôn|ấm|vàng", "Nắng vàng, đèn ấm là không khí, không phải ám: temp giảm tối đa −8."],
  ["hh-kem", "hoanghon", "hoàng hôn|nắng|cam|sunset", "Hoàng hôn ngả cam gắt: highTone về kem bằng hsl orange sat −12, yellow lum +8; highlights −45."],
  ["dem-khong", "dem", "đêm|sáng|night", "Ảnh đêm giữ không khí, không làm thành ngày: highlights −45, shadows +30, blacks chỉ −5…+5."],
  ["dem-tim", "dem", "tím|đêm|ám|đèn", "Đêm đèn tím, lam: khử ám trước (tint −8 hoặc temp +8) rồi mới lên màu; da chỉnh riêng bằng orange."],
  ["dem-mem", "dem", "đèn|mềm|điện ảnh|mơ", "Đèn đêm nở mềm: glow +15…+25, clarity −8, highlights −30; không tăng exposure."],
  ["den-khu", "denvang", "vàng|đèn|ám", "Đèn vàng chỉ khử một phần: temp −10…−18, hsl yellow sat −12; giữ chút ấm."],
  ["raw-nen", "raw", "raw|sáng|chuẩn", "RAW chịu kéo: highlights −30…−60 lấy lại mảng sáng, shadows +20…+40; thêm sharpen 25, noise 20 nếu tối."],
  ["jpg-nen", "jpg", "jpg|cháy|sáng", "JPG đã nén vùng sáng trong máy: highlights không quá −40, đừng ép trắng thành xám; kéo cỡ một phần ba so với RAW."],
  ["jpg-bong", "jpg toi", "tối|nhiễu|bóng", "JPG tối: shadows tối đa +40, kèm noise 25; kéo hơn thì bóng vỡ."],
  ["trang-canh", "sang chay", "cháy|trắng|sáng", "Trắng của cảnh không phải cháy: chỉ đừng cháy THÊM, không kéo whites quá −20 làm trắng hoá xám."],
  ["toi-co-y", "toi", "tối|sáng|cứu", "Ảnh tối có chủ ý: exposure +0.3…+0.6, shadows +30…+45, đen gần giữ nguyên; đừng làm sáng phồng cả ảnh."],
  ["suong-sau", "suong", "sương|mù", "Sương là chiều sâu: dehaze tối đa +12, không khử hết; contrast +8 là đủ."],
  ["sau-mo", "la toi", "mờ|phim|hoài cổ|film|trầm", "Sâu mà mờ: whites −20, blacks +12, shadows −10; không dùng khi mặt thiếu sáng hay nền trắng nhiều."],
  ["dien-anh", "pho dem", "điện ảnh|cinema|teal", "Điện ảnh: shadowTone 200 sat 10, highTone 45 sat 8, vignette −12, saturation −8; chừa sắc da."],
  ["noi-bat", "chandung pho", "nổi|chủ thể|xoá phông|nền", "Muốn chủ thể nổi mà chỉ có thanh chung: vignette −15, highlights −15, shadows +10; nền lùi thì hạ cả tương phản."],
  ["mot-mau", "ruc pho", "phối|tông|một màu|nghệ", "Để một màu nổi: các dải khác hsl sat −20…−30 về cùng một họ, giữ dải chủ."],
  ["moc-goc", "", "hơn|thêm|nữa", "Xin thêm thì so với ảnh đang có; giới hạn cháy, rực, da so với ảnh gốc, đừng để cộng dồn."],
  ["nhe-tay", "", "", "Thanh chung chỉ cần nhỏ: exposure dưới ±0.6 (trừ đêm), saturation hơi âm, vibrance hơi dương; ảnh đã đẹp thì gần như giữ nguyên."],
  ["xem-bd", "", "biểu đồ|histogram", "Đọc biểu đồ: dồn phải thì hạ highlights, whites; dồn trái nâng shadows; giữa cao hai đầu trống thì thêm contrast."],
];
/// Bài về da, mặt: ảnh không thấy người thì chỉ gửi khi lời xin nhắc tới.
const LFACE = new Set(["trang-da", "da-sac", "da-nang", "da-sang", "da-do", "da-vang", "da-tai", "da-hong", "mat-du", "mat-toi", "la-da"]);
const LMAX = 8, LBASE = 2, LCHARS = 1100, LKEYS = ["exposure", "contrast", "highlights", "shadows", "whites", "blacks", "temp", "tint", "vibrance", "saturation", "clarity", "dehaze", "str"];
const LVI = { exposure: "Phơi sáng", contrast: "Tương phản", highlights: "Vùng sáng", shadows: "Vùng tối", whites: "Trắng", blacks: "Đen", temp: "Nhiệt độ", tint: "Sắc độ", vibrance: "Tươi màu", saturation: "Bão hoà", clarity: "Rõ nét", dehaze: "Khử mờ", str: "Mức áp" };
const LLIM = { exposure: [-1.5, 1.5], contrast: [-50, 45], highlights: [-80, 45], shadows: [-50, 70], whites: [-50, 40], blacks: [-50, 40], temp: [-60, 60], tint: [-40, 40], vibrance: [-60, 45], saturation: [-100, 30], clarity: [-35, 25], dehaze: [-25, 25] };
const lstep = k => k === "exposure" ? .05 : k === "str" ? .04 : 3, lcap = k => k === "exposure" ? .3 : k === "str" ? .2 : 15;

// ——— Sổ lưu trên máy ———
const LROWS = 300, LOWN = 30, LEAVE = 400, LOPEN = 60, LBYTES = 140000, LNEW = () => ({ v: 1, on: true, n: 0, log: [], stat: {}, own: [], off: [] });
const lbars = o => { const r = {}; if (o && typeof o === "object") for (const k of LKEYS) if (Number.isFinite(o[k])) r[k] = o[k]; return r; }, lstrs = v => v.filter(x => typeof x === "string");
function lload(raw) {      // tệp hỏng thì bắt đầu lại; thiếu mục (bản cũ) thì bù; dòng nào sai kiểu thì bỏ riêng dòng đó
  const d = LNEW(); let o = null; try { o = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { }
  if (!o || typeof o !== "object" || Array.isArray(o)) return d;
  if (o.on === false) d.on = false; if (Number.isFinite(o.n)) d.n = o.n;
  if (Array.isArray(o.log)) d.log = o.log.filter(r => r && Array.isArray(r.t) && typeof r.out === "string").slice(-LROWS).map(r => ({ ...r, k: String(r.k || ""), t: lstrs(r.t), o: lbars(r.o), d: lbars(r.d), q: Array.isArray(r.q) ? lstrs(r.q) : undefined }));
  if (o.stat && typeof o.stat === "object") for (const k in o.stat) { const s = o.stat[k]; if (Array.isArray(s) && s.length === 2 && s.every(Number.isFinite)) d.stat[k] = [s[0], s[1]]; }
  if (Array.isArray(o.own)) d.own = o.own.filter(x => x && typeof x.t === "string" && Array.isArray(x.tags)).map(x => ({ t: x.t.slice(0, 160), tags: lstrs(x.tags), ok: +x.ok || 0, bad: +x.bad || 0, d: +x.d || 0 })).slice(-LOWN);
  if (Array.isArray(o.off)) d.off = lstrs(o.off).slice(-LEAVE);
  return d;
}
function lpack(d) { d.log = d.log.slice(-LROWS); d.off = d.off.slice(-LEAVE); let s = JSON.stringify(d); while (s.length > LBYTES && d.log.length > 20) { d.log.splice(0, 20); s = JSON.stringify(d); } return s; }

// ——— Gu rút từ nhật ký (cùng cách tính với Practice.swift của app: sửa bên này thì sửa cả bên kia) ———
const lmed = v => { const s = v.slice().sort((a, b) => a - b), m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };
/// Trung vị có trọng số (phiếu); hai bên bằng nhau thì lấy giữa.
function lmedw(v) {
  const s = v.slice().sort((a, b) => a.v - b.v), half = s.reduce((p, x) => p + x.w, 0) / 2; let c = 0;
  for (let i = 0; i < s.length; i++) { c += s[i].w; if (Math.abs(c - half) < 1e-9 && i + 1 < s.length) return (s[i].v + s[i + 1].v) / 2; if (c > half) return s[i].v; }
  return s.length ? s[s.length - 1].v : 0;
}
const lval = (r, k) => (r.o?.[k] || 0) + (r.d?.[k] || 0), lscn = r => new Set(r.t.filter(c => c !== "jpg")), lboth = (a, b) => { let n = 0; for (const c of a) if (b.has(c)) n++; return n; };
/// Dòng nào nói được về thanh này. `q`: thanh đã có mức từ trước việc này, nên dòng này không phải "để yên".
const lsees = (l, k) => l.filter(r => !r.q?.includes(k));
const lkept = d => d.log.filter(r => r.out === "giu" && r.k !== "remove" && r.k !== "erase");
/// Dòng nói được về thanh này. Nút tự động và khớp màu chỉ nghe chính việc đó; bộ lọc chưa đủ bốn dòng thì nghe chung.
function lrows(l, k, kind, name = "") {
  const f = lsees(l, k); if (!kind) return f;
  const same = f.filter(r => r.k === kind && (kind !== "auto" || r.n === name));
  return same.length >= 4 || kind !== "look" ? same : f;
}
/// Đổi gu: ba tới sáu lần cuối đều lệch hẳn về một phía so với những lần trước CÙNG KIỂU ẢNH, và những lần trước đó đều tay, thì bỏ phần cũ.
function lfresh(rows, k) {
  const r = rows.slice(-12), st = lstep(k), n = r.length; if (n < 5) return r; const v = r.map(x => lval(x, k)); if (Math.max(...v) - Math.min(...v) < 2 * st) return r;
  const sc = r.map(lscn);
  for (let m = 3; m <= Math.min(6, n - 2); m++) {
    let up = 0, down = 0, seen = 0;
    for (let i = n - m; i < n; i++) {
      const t = sc[i], g = [], near = [];      // cùng hệt thẻ cảnh; không có thì lấy cảnh giống từ một nửa
      for (let j = 0; j < n - m; j++) { const u = sc[j], c = lboth(u, t); if (c === t.size && c === u.size) g.push(v[j]); else if (c * 2 >= Math.max(1, u.size + t.size - c)) near.push(v[j]); }
      const w = g.length ? g : near; if (!w.length || Math.max(...w) - Math.min(...w) > 3.5 * st) continue;
      const e = v[i] - lmed(w); seen++; if (e >= 2 * st) up++; else if (e <= -2 * st) down++;
    }
    if (seen >= Math.max(2, m - 1) && (up === seen || down === seen)) return r.slice(n - m);
  }
  return r;
}
/// Nói cho "mọi ảnh" thì phải thấy ở ít nhất hai kiểu cảnh không dính nhau, kiểu nào cũng cùng hướng.
function lwide(rows, k, v) {
  const g = [];
  for (const x of rows.slice(-9)) { const t = lscn(x), q = g.find(y => lboth(y.t, t)); if (q) { t.forEach(c => q.t.add(c)); q.v.push(lval(x, k)); } else g.push({ t, v: [lval(x, k)] }); }
  return g.length >= 2 && g.every(q => { const m = lmed(q.v); return m * v > 0 && Math.abs(m) >= lstep(k); });
}
/// Một thanh trong một ngữ cảnh: trung vị 9 lần gần nhất, chỉ nhận khi đủ ba phiếu cùng hướng và bỏ-từng-dòng đoán bớt sai.
/// Lần máy đặt mà người dùng để yên chỉ là nửa phiếu, và phải có ít nhất hai lần chính họ kéo. Mới hai lần mà gần nhau thì thử 0,6 mức nhỏ hơn.
function lctx(rows, k) {
  const f = lfresh(rows, k), r = f.slice(-9), st = lstep(k);
  const hasO = x => x.o != null && x.o[k] != null, hasD = x => x.d != null && x.d[k] != null;
  const v = r.map(x => ({ v: lval(x, k), w: hasO(x) && !hasD(x) ? .5 : 1 }));
  // chín lần gần nhất do chính người dùng quyết; không thấy đổi gu thì nhìn xa hơn, để mức họ đã nhận không bị quên khi họ để yên mãi
  const tay = (f.length < Math.min(12, rows.length) ? f : rows).filter(x => !hasO(x) || hasD(x)).slice(-9), own = tay.map(x => lval(x, k)), sum = v.reduce((p, x) => p + x.w, 0);
  if (own.length < 2) return null;
  const m = lmedw(v), good = v.filter(x => x.v * m > 0 && Math.abs(x.v) >= st / 2).reduce((p, x) => p + x.w, 0);
  const same = tay.filter(x => hasD(x) && lval(x, k) * m > 0 && Math.abs(lval(x, k)) >= st / 2).length;
  if (own.length === 2 && good < 3) {
    const lo = Math.min(Math.abs(own[0]), Math.abs(own[1])), hi = Math.max(Math.abs(own[0]), Math.abs(own[1]));
    if (!(own[0] * own[1] > 0 && lo >= st && lo >= hi * .7 && v.every(x => x.v * own[0] > 0))) return null;
    return { v: (own[0] > 0 ? 1 : -1) * Math.min(lcap(k), lo * .6), same: 2, n: 2, gain: .01, sure: false, quiet: false };
  }
  const none = { v: 0, same: 0, n: own.length, gain: 0, sure: false, quiet: sum >= 4 };
  if (Math.abs(m) < st || good < 3 || same < 2 || good < sum * .75) return none;
  let e0 = 0, e1 = 0;
  for (let i = 0; i < v.length; i++) { e0 += Math.abs(v[i].v) * v[i].w / sum; e1 += Math.abs(v[i].v - lmedw(v.filter((_, j) => j !== i))) * v[i].w / sum; }
  if (e1 > e0 * .55) return none;
  return { v: (m > 0 ? 1 : -1) * Math.min(lcap(k), Math.abs(m)), same, n: own.length, gain: (e0 - e1) / st, sure: true, quiet: false };
}
/// Gu cho ảnh có các thẻ này: {thanh: {v, ctx, same, n, gain, sure, quiet}}. Ngữ cảnh riêng thắng ngữ cảnh chung; cùng loại việc đủ dòng thì xét riêng loại đó.
function lprefs(d, tags, kind = null, name = "") {
  const out = {}; if (!d.on) return out; const giu = lkept(d);
  for (const k of LKEYS) {
    if (!giu.some(r => lval(r, k))) continue; let best = null, quiet = false;
    for (const c of tags) { if (c === "jpg" || d.off.includes("gu:" + c + ":" + k)) continue; const x = lctx(lrows(giu.filter(r => r.t.includes(c)), k, kind, name), k); if (!x) continue; if (!x.v) quiet ||= x.quiet; else if (!best || x.gain > best.gain) best = { ...x, ctx: c }; }
    if (!best && !quiet && !d.off.includes("gu:all:" + k)) { const l = lrows(giu, k, kind, name), x = lctx(l, k); if (x?.v && x.sure && lwide(lfresh(l, k), k, x.v)) best = { ...x, ctx: "all" }; }
    if (best) out[k] = best;
  }
  return out;
}
/// Các dòng thói quen cho màn "Gemini đã học": gộp các kiểu ảnh cùng một thói quen; xoá dòng là xoá hết các khoá. Mới hai lần thì chưa kể.
function lhabits(d) {
  if (!d.on) return []; const giu = lkept(d), tags = [...new Set(giu.flatMap(r => r.t))].filter(c => c !== "jpg").sort(), out = [];
  for (const k of LKEYS) {
    if (!giu.some(r => lval(r, k))) continue; let all = null; const part = [], every = lrows(giu, k, "look");      // đúng những dòng máy dùng khi áp bộ lọc
    const w = d.off.includes("gu:all:" + k) ? null : lctx(every, k); if (w?.v && w.sure && lwide(lfresh(every, k), k, w.v)) all = { keys: ["gu:all:" + k], ctx: ["all"], k, p: w };
    for (const c of tags) {
      const key = "gu:" + c + ":" + k, x = d.off.includes(key) ? null : lctx(lrows(giu.filter(r => r.t.includes(c)), k, "look"), k); if (!x?.v || !x.sure) continue;
      if (all && Math.abs(all.p.v - x.v) < lstep(k)) { all.keys.push(key); continue; }
      const q = part.find(y => y.p.n === x.n && Math.abs(y.p.v - x.v) < lstep(k) / 2); if (q) { q.keys.push(key); q.ctx.push(c); } else part.push({ keys: [key], ctx: [c], k, p: x });
    }
    if (all) out.push(all); out.push(...part);
  }
  return out.sort((a, b) => b.p.gain - a.p.gain);
}
const lint = v => Math.sign(v) * Math.round(Math.abs(v)), lnum = (k, v) => (v > 0 ? "+" : "") + (k === "exposure" || k === "str" ? v.toFixed(2) : lint(v)), lmin = s => s.replace("-", "−");
/// Câu cho Gemini (tiếng Việt, tên thanh như trong lời nhắc).
const lsay = (k, p) => `${LTAGVI[p.ctx] || "mọi ảnh"}: người dùng thường ${p.v > 0 ? "tăng" : "hạ"} ${k === "str" ? "mức màu" : k} ${lnum(k, p.v)} (đúng ${p.same}/${p.n})`;
/// Tên một dòng thói quen trên màn.
const ltitle = h => { const l = h.ctx.filter(c => c !== "raw"), t = (l.length ? l : h.ctx).slice(0, 2).map(c => L(LTAGVI[c] || "mọi ảnh")).join(", "); return t[0].toUpperCase() + t.slice(1) + ": " + L(LVI[h.k]) + " " + lmin(lnum(h.k, h.p.v)); };

// ——— Bài Gemini tự viết & chiều kéo từng thanh ———
const LSTOP = new Set("cho toi minh ban anh nay hon mot chut giup nhe nha di lam chinh the va voi cua thanh kieu hay please the make it more photo this a to".split(" "));
const LBAR = { exposure: "phơi sáng", contrast: "tương phản", highlights: "vùng sáng", shadows: "vùng tối", whites: "trắng", blacks: "đen", temp: "nhiệt độ", tint: "sắc độ", vibrance: "tươi màu", saturation: "bão hoà", clarity: "rõ nét", texture: "kết cấu", dehaze: "khử mờ", vignette: "viền tối", glow: "toả sáng", grain: "hạt", hsl: "hsl" };
const LBAR_VI = Object.fromEntries(Object.entries(LBAR).map(([k, v]) => [v, k]));
const lwords = s => new Set(lfold(s).split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 && !LSTOP.has(w))), llike = (a, b) => { const x = lwords(a), y = lwords(b); return lboth(x, y) / Math.max(1, Math.min(x.size, y.size)); };
const lnamed = s => { const t = s.toLowerCase(); return new Set(Object.keys(LBAR).filter(k => t.includes(k) || t.includes(LBAR[k]))); };
const LTOK = /([;:]|\.(?=\s|$))|(?<!\p{L})(đừng|không(?! quá)|tránh|don['’]t|do not|avoid|never)(?!\p{L})|(?<!\p{L})(increas\w*|rais\w*|boost\w*|lift\w*|add(?:s|ed|ing)?|more|tăng|nâng|thêm)(?!\p{L})|(?<!\p{L})(decreas\w*|lower\w*|reduc\w*|cut\w*|drop\w*|less|darken\w*|hạ|giảm|bớt)(?!\p{L})|(?<!\p{L})(red|orange|yellow|green|aqua|blue|purple|magenta)s?(?!\p{L})|(?<!\p{L})(hue|sat|lum(?:inance)?)(?!\p{L})|(?<!\p{L})(exposure|contrast|highlights|shadows|whites|blacks|temp|tint|vibrance|saturation|clarity|texture|dehaze|vignette|glow|grain|phơi sáng|tương phản|vùng sáng|vùng tối|nhiệt độ|sắc độ|tươi màu|bão hoà|rõ nét|kết cấu|khử mờ|viền tối|toả sáng)(?!\p{L})|((?<![\p{L}\p{N}])[+−-]\d)/gu;
/// Mỗi thanh trong câu kéo lên (+1) hay xuống (−1); nói cả hai chiều thì 0. HSL ghi theo dải: "orange.sat".
/// Bài có sẵn chỉ tính số có dấu, phần sau "đừng", "không" thì bỏ; bài Gemini tự viết (`own`) tính cả động từ, "đừng tăng" là xuống.
function lpulls(s, own = false) {
  const t = String(s || "").toLowerCase().normalize("NFC"), o = {};
  let colors = [], cur = [], last = 0, end = 0, verb = 0, no = false;
  for (const m of t.matchAll(LTOK)) {
    let g = 0; for (let i = 1; i <= 8; i++) if (m[i] !== undefined) { g = i; break; }
    if (!g) continue;
    const w = m[0], and = /^\s*(và|and|&|\/)\s*$/.test(t.slice(end, m.index));
    const hit = ks => { cur = and && last === g ? [...cur, ...ks] : ks; if (own && verb) for (const k of ks) o[k] = new Set([no ? -verb : verb]); };
    if (g === 1) { verb = 0; no = false; }
    else if (g === 2) { no = true; verb = 0; }
    else if (g === 3) verb = 1;
    else if (g === 4) verb = -1;
    else if (g === 5) colors = and && last === 5 ? [...colors, w] : [w];
    else if (g === 6) hit((colors.length ? colors : ["hsl"]).map(c => c + "." + w.slice(0, 3)));
    else if (g === 7) { if (w === "saturation" && last === 5) hit(colors.map(c => c + ".sat")); else { colors = []; hit([LBAR_VI[w] || w]); } }
    else if (!(no && !own)) {
      const v = (w.startsWith("+") ? 1 : -1) * (no ? -1 : 1);
      for (const k of cur) { if (own && last !== 8) o[k] = new Set([v]); else (o[k] ||= new Set()).add(v); }
    }
    last = g; end = m.index + w.length;
  }
  const r = {}; for (const k in o) r[k] = o[k].size === 1 ? [...o[k]][0] : 0; return r;
}
const lagainst = (a, b) => { for (const k in a) if (a[k] * (b[k] || 0) < 0) return true; return false; };
/// Hai câu kéo ngược nhau trên cùng một thanh.
const lclash = (a, b) => lagainst(lpulls(a, true), lpulls(b, true));
const ldir = s => { const p = Object.values(lpulls(s, true)).filter(Boolean); return p.length && p.every(v => v === p[0]) ? p[0] : 0; };
const LPULL = Object.fromEntries(LBOOK.map(x => [x[0], lpulls(x[3])]));
/// Câu `hoc` Gemini trả về: sai kiểu, quá ngắn, quá dài, có đường dẫn, không nói tới thanh nào thì bỏ.
function lclean(h) { if (typeof h !== "string") return ""; const t = h.normalize("NFC").replace(/\s+/g, " ").trim(); return t.length < 15 || t.length > 160 || /https?:|www\./i.test(t) || !lnamed(t).size ? "" : t; }
/// Ghi kết cục một bài tự viết. Trùng ý thì cộng dồn; trái hướng trên cùng thanh, cùng cảnh thì giữ bài đúng nhiều hơn, mới hơn.
function lown(d, text, tags, good, day) {
  const t = lclean(text); if (!t) return; const at = d.own.findIndex(x => llike(x.t, t) >= .6 && !lclash(x.t, t)), it = at < 0 ? { t, tags: tags.filter(c => c !== "jpg"), ok: 0, bad: 0, d: day } : d.own.splice(at, 1)[0];
  if (at >= 0) { it.tags = it.tags.filter(c => tags.includes(c)); it.d = day; } good ? it.ok++ : it.bad++;
  const sub = (a, b) => a.every(c => b.includes(c)); let keep = true;
  d.own = d.own.filter(x => {
    if (!lclash(x.t, it.t) || !sub(x.tags, it.tags) && !sub(it.tags, x.tags)) return true;
    if (it.ok > x.ok || it.ok === x.ok && it.ok > 0) return false; keep = false; return true;
  });
  if (keep && !(it.bad > 0 && it.bad >= it.ok)) d.own.push(it);
  if (d.own.length > LOWN) d.own = d.own.sort((a, b) => a.ok - a.bad - (b.ok - b.bad) || a.d - b.d).slice(-LOWN);
}

// ——— Chọn bài cho lời nhắc ———
/// Cận dưới Wilson (tin 90%) với bốn lần "giả" làm nền: 1/1 không thắng được 18/20, bài mới đứng ở giữa.
const llow = (p, n) => { const z = 1.28, q = z * z; return (p + q / (2 * n) - z * Math.sqrt((p * (1 - p) + q / (4 * n)) / n)) / (1 + q / n); };
const lweight = s => { const ok = s?.[0] || 0, bad = s?.[1] || 0; return llow((ok + 2) / (ok + bad + 4), ok + bad + 4) / llow(.5, 4); };
const ldropped = s => !!s && s[1] >= 4 && s[0] < s[1] * .6;
/// Số đo của ảnh có đúng ca của bài không: da đỏ không nhận bài đẩy cam về đỏ, da tái không nhận bài bớt đậm cam, mặt đã sáng không nâng thêm.
function lfits(x, m, tags) {
  const [id, , , , when] = x, pull = LPULL[id] || {};
  if (when && !when(m)) return false;
  if (m.skc > 0 && (LFACE.has(id) || tags.includes("da"))) {
    const hue = pull["orange.hue"] || 0;
    if (m.skc < .055 && (pull["orange.sat"] || 0) < 0) return false;
    if (m.skh < 44 && hue < 0 || m.skh > 53 && hue > 0 || m.skl >= .7 && (pull["orange.lum"] || 0) > 0) return false;
  }
  if (id === "da-sac") return m.skc === 0 || m.skh >= 42 && m.skh <= 53;      // lệch đỏ, lệch vàng đã có bài riêng
  if (id === "da-sang") return m.skc > 0;
  if (id === "da-nang") return m.skl > 0 && m.skl < .62;
  if (id === "la-da") return tags.includes("la");
  if (id === "la-sach" || id === "la-tram") return tags.includes("la") || m.leaf > .05;      // chữ "xanh" có thể là trời
  if (id === "sau-mo") return m.mid < .66 && !(m.skl > 0 && m.skl < .6 && tags.includes("da"));
  return true;
}
/// Tối đa 8 bài, 1100 ký tự: bài hợp cảnh hay hợp lời xin trước, chừa hai chỗ cho bài nền; bài ngược chiều với bài đã vào thì thôi.
function lpick(d, m, tags, ask) {
  const q = String(ask || "").toLowerCase().normalize("NFC"), scene = [], base = [], out = []; let len = 0;
  for (const x of LBOOK) {
    const [id, tg, kw, text, when] = x;
    if (d.off.includes(id) || ldropped(d.stat[id]) || !lfits(x, m, tags)) continue;
    const t = tg ? tg.split(" ") : [], hit = t.filter(c => tags.includes(c)), said = !!kw && new RegExp(`(^|[^\\p{L}])(${kw})($|[^\\p{L}])`, "u").test(q), w = lweight(d.stat[id]);
    if (LFACE.has(id) && !tags.includes("da") && !said) continue;
    if (!t.length) base.push({ id, text, pull: LPULL[id], s: w + (said ? 1 : 0) });
    else if (hit.length || said) { const c = hit.filter(z => z !== "jpg" && z !== "raw").length; scene.push({ id, text, pull: LPULL[id], s: ((c ? 2 + c : hit.length ? 1 : 0) + (said ? 4 : 0) + (when ? 1.5 : 0)) * w }); }      // thẻ JPG, RAW ảnh nào cũng có nên tính nhẹ hơn thẻ cảnh
  }
  const fill = (l, cap) => { for (const x of l.sort((a, b) => b.s - a.s)) if (out.length < cap && len + x.text.length <= LCHARS && !out.some(y => lagainst(y.pull, x.pull))) { out.push(x); len += x.text.length; } };
  fill(scene, LMAX - Math.min(LBASE, base.length)); fill(base, Math.min(LMAX, out.length + LBASE));
  return out;
}
/// Đoạn nhắc cho ảnh này: {text, ids, own, tags}. Gu mới hai lần thì máy tự thử chứ chưa kể với Gemini; bài tự viết đúng từ hai lần mới gửi.
function lbrief(d, m, tags, ask) {
  const l = lpick(d, m, tags, ask), mine = [], own = [];
  if (d.on) {
    for (const x of d.own.filter(x => x.ok >= 2 && x.tags.every(c => tags.includes(c) || c === "raw")).sort((a, b) => b.ok - a.ok || b.d - a.d).slice(0, 3)) { own.push(x.t); mine.push(`- ${x.t} (đúng ${Math.floor(x.ok)} lần)`); }
    for (const [k, p] of Object.entries(lprefs(d, tags)).filter(x => x[1].sure).sort((a, b) => b[1].gain - a[1].gain).slice(0, 3)) mine.push("- " + lsay(k, p));
  }
  const drInfo = typeof drStats === "function" && typeof drMap !== "undefined" ? (() => { const q = drStats(drMap); return q.clipPct > 0 ? `\nDẢI SÁNG: cháy ${q.clipPct.toFixed(1)}%, cứu được ${q.recoverable.toFixed(1)}%, bản đồ cảm biến ${q.raw ? "có" : "không"}. Có thể chỉnh "dr" 0..100.` : ""; })() : "";
  return { ids: l.map(x => x.id), own, tags: tags.slice(), text: (l.length ? "BÀI ĐÃ HỌC, chọn theo ảnh này:\n" + l.map(x => "- " + x.text).join("\n") : "") + (mine.length ? "\nHỌC TỪ NGƯỜI DÙNG NÀY (lời họ xin và lời dặn nhớ đứng trên):\n" + mine.join("\n") : "") + drInfo };
}
/// Máy tự chấm sau khi Gemini chỉnh: trả lý do hỏng, hoặc "".
function lfault(a, b) {
  if (b.clip > a.clip + .6) return "cháy thêm"; if (b.c95 > Math.max(.11, a.c95 * 1.18)) return "rực thêm";
  if (a.skin > .025 && b.skl > 0) { const off = h => Math.max(0, 38 - h, h - 55); if (off(b.skh) > off(a.skh) + 3) return "da lệch"; if (b.skl < a.skl - .06) return "da tối đi"; }
  if (b.p99 - b.p1 < a.p99 - a.p1 - .08) return "bệt";
  return "";
}

// ——— Móc vào app ———
const LEARN = {
  d: null, open: [], sent: null, cut: 0, day: () => Math.floor(Date.now() / 864e5),
  sids: new WeakMap(), hands: new Map(), _sid: 0, _mark: null, _drag: null,
  /// Bước lịch sử hiện tại, tính cả những bước đã bị đẩy khỏi danh sách 60 bước.
  get at() { return LEARN.cut + hi; },
  get data() { if (!LEARN.d) { let s = null; try { s = localStorage.getItem("fujix.learn"); } catch { } LEARN.d = lload(s); } return LEARN.d; },
  save() { try { localStorage.setItem("fujix.learn", lpack(LEARN.data)); } catch { } },
  forget() { const on = LEARN.data.on; LEARN.d = { ...LNEW(), on }; LEARN.open = []; LEARN.sent = null; LEARN._mark = null; LEARN._drag = null; LEARN.save(); },
  /// Tên duy nhất của một bước trong lịch sử (không thêm trường vào `st`).
  sid(h) { if (!h) return 0; let s = LEARN.sids.get(h); if (!s) { s = ++LEARN._sid; LEARN.sids.set(h, s); } return s; },
  keepSid(a, b) { const s = a && LEARN.sids.get(a); if (s && b) LEARN.sids.set(b, s); },
  /// Ghi dấu bước sắp lưu: người dùng kéo thanh, đặt lại hết, đổi cả bộ thanh (preset/dán/khớp màu), hay việc của máy.
  drag(k) { if (LKEYS.includes(k)) (LEARN._drag ||= new Set()).add(k); },
  wiped() { LEARN._mark = "=0"; },
  swapped() { LEARN._mark = "="; },
  skip() { if (!LEARN._mark) LEARN._mark = "~"; },
  /// Sau `commit()`: gắn tên bước cho các việc vừa mở và ghi dấu tay/máy lên bước đó.
  committed(changed) {
    const mark = LEARN._mark, drag = LEARN._drag; LEARN._mark = null; LEARN._drag = null;
    if (!changed || !hist[hi]) return;
    const s = LEARN.sid(hist[hi]);
    for (const x of LEARN.open) if (x.gen === gen && x.sid == null) x.sid = s;
    if (mark) LEARN.hands.set(s, new Set([mark])); else if (drag?.size) LEARN.hands.set(s, drag);
    if (LEARN.hands.size > 400) { const keep = new Set(hist.map(h => LEARN.sids.get(h)).filter(Boolean)); for (const k of LEARN.hands.keys()) if (!keep.has(k)) LEARN.hands.delete(k); }
  },
  bind() { for (const x of LEARN.open) if (x.gen === gen && x.sid == null && hist[x.h + 1 - LEARN.cut]) x.sid = LEARN.sid(hist[x.h + 1 - LEARN.cut]); },
  /// Các bước đang còn hiệu lực từ `sid` tới hiện tại (null = từ đầu lịch sử).
  after(sid) {
    const all = hist.slice(0, hi + 1); if (sid == null) return all;
    const i = all.findIndex(h => LEARN.sid(h) === sid); return all.slice(i < 0 ? 0 : i);
  },
  /// Phần người dùng TỰ KÉO sau bước `sid`. Preset, dán, Gemini, khớp màu, đặt lại, nhảy lịch sử không tính.
  hand(sid) {
    const l = LEARN.after(sid), o = {}, val = (q, k) => k === "str" ? q.str : q.nu ? 0 : q.u[k];
    for (let i = 1; i < l.length; i++) {
      const p = l[i - 1], s = l[i], h = LEARN.hands.get(LEARN.sid(s));
      if (h) {
        if (h.has("=0") || h.has("=")) { for (const k in o) delete o[k]; continue; }
        if (h.has("~")) continue;
        for (const k of h) { if (k === "str") { if (p.look === s.look) o[k] = (o[k] || 0) + (s.str - p.str); } else if (LKEYS.includes(k)) o[k] = (o[k] || 0) + (val(s, k) - val(p, k)); }
        continue;
      }
      if (p.look !== s.look || !p.nu !== !s.nu || !p.nl !== !s.nl || (p.er || 0) !== (s.er || 0)) continue;
      if (JSON.stringify(p.u.kt) !== JSON.stringify(s.u.kt) || JSON.stringify(p.bk) !== JSON.stringify(s.bk) || JSON.stringify(p.u.hsl) !== JSON.stringify(s.u.hsl) || JSON.stringify(p.c) !== JSON.stringify(s.c)) continue;
      const ch = []; for (const k of LKEYS) { const e = val(s, k) - val(p, k); if (Math.abs(e) >= 1e-9) ch.push([k, e]); }
      if (ch.length === 1) o[ch[0][0]] = (o[ch[0][0]] || 0) + ch[0][1];
    }
    return o;
  },
  /// Việc không còn trên ảnh: đã lùi qua mà không làm lại, hoặc sau nó đã đặt lại hết.
  gone(x) { if (x.back) return true; if (x.sid == null) return false; return LEARN.after(x.sid).slice(1).some(s => LEARN.hands.get(LEARN.sid(s))?.has("=0")); },
  /// Mức người dùng tự kéo đang còn trên ảnh (kèm mức máy đặt mà họ kéo tiếp từ đó): đổi bộ lọc thì mang theo, máy không đặt đè.
  held() {
    LEARN.bind();
    const x = [...LEARN.open].reverse().find(x => x.gen === gen && x.r.k === "look" && !LEARN.gone(x));
    const o = { ...(x?.tay || {}) };
    for (const [k, v] of Object.entries(LEARN.hand(x?.sid ?? null))) if (k !== "str") o[k] = (o[k] ?? x?.r.o[k] ?? 0) + v;
    return o;
  },
  /// Phần người dùng chỉnh thêm sau một việc, kể cả mức mang sang.
  extra(x) {
    LEARN.bind();
    const o = { ...(x.tay || {}) }, d = {};
    for (const [k, v] of Object.entries(LEARN.hand(x.sid))) o[k] = (o[k] || 0) + v;
    for (const k in o) if (Math.abs(o[k]) >= lstep(k) / 2) d[k] = Math.round(o[k] * 100) / 100;
    return d;
  },
  /// Số đo và thẻ của ảnh đang mở (tính một lần cho mỗi ảnh).
  img() {
    if (!P.lf) { let sk; try { sk = lskin(fresh()); } catch { } let sc = ""; try { sc = lscene()[0]; } catch { } const m = lfeat(P.src, P.w, P.h, sk); P.lf = { m, t: ltags(m, !!(P.cam && P.shot?.wb && !P.jpg), sc) }; }
    return P.lf;
  },
  now(s) { let sk; try { sk = lskin(s); } catch { } return lfeat(smartRender(P, gfinal(s)), P.w, P.h, sk); },
  brief(ask) { LEARN.sent = null; if (!S) return ""; try { const i = LEARN.img(), r = lbrief(LEARN.data, i.m, i.t, ask); LEARN.sent = r; return r.text; } catch (e) { console.warn(e); return ""; } },
  /// Cộng mức học được vào thanh, cùng bước hoàn tác với việc vừa làm. Trả phần đã cộng. `skip`: thanh đã có tay người dùng.
  nudge(kind, tags, name = "", skip = new Set()) {
    const o = {}, lo = {}, r2 = v => Math.round(v * 100) / 100; if (!["look", "match", "auto"].includes(kind) || st.nu) return o;
    if (kind !== "match") for (const k in st.lo) { if (skip.has(k)) continue; const x = st.lo[k]; if (Array.isArray(x) && Math.abs(st.u[k] - x[1]) < 1e-6) st.u[k] = x[0]; }
    delete st.lo;      // gỡ mức đặt lần trước nếu người dùng chưa đụng tới, để không cộng chồng
    if (kind === "look" && !st.look) return o;
    const pr = lprefs(LEARN.data, tags, kind, name);
    for (const k in pr) {
      if (skip.has(k)) continue;
      if (k === "str") { if (kind === "look" && Math.abs(st.str - 1) < .001) { const v = r2(clamp(1 + pr.str.v, .3, 1.3)); if (v !== st.str) { o.str = r2(v - st.str); st.str = v; } } continue; }
      if (kind !== "match" && Math.abs(st.u[k]) > 1e-6) continue;      // thanh đã có tay người dùng thì để yên; khớp màu cộng thẳng trong khoảng của thanh
      const lim = LLIM[k]; if (!lim) continue;
      const before = st.u[k], dv = k === "exposure" ? r2(pr[k].v) : lint(pr[k].v);
      const raw = dv > 0 ? Math.max(before, Math.min(lim[1], before + dv)) : Math.min(before, Math.max(lim[0], before + dv));
      const to = k === "exposure" ? r2(raw) : lint(raw);
      if (Math.abs(to - before) > 1e-9) { lo[k] = [before, to]; st.u[k] = to; o[k] = k === "exposure" ? r2(to - before) : lint(to - before); }
    }
    if (Object.keys(lo).length) st.lo = lo; return o;
  },
  /// Gọi sau khi một việc đã đổi `st`, trước khi ghi bước lịch sử: áp gu (bộ lọc, khớp màu, nút tự động) và mở một dòng nhật ký.
  use(kind, name = "", more) {
    try {
      if (!S) return;
      if (!LEARN.data.on) { if (kind === "look" && !st.look) { LEARN.nudge("look", [], "", new Set(Object.keys(LEARN.held()))); LEARN.skip(); } return; }
      const tay = LEARN.settle(kind), i = LEARN.img(), b = hist[hi], skip = new Set(Object.keys(tay));
      const o = LEARN.nudge(kind, i.t, name, skip), ks = Object.keys(o).filter(k => k === "str" || b?.u[k] !== st.u[k]);
      if (kind === "match") LEARN.swapped(); else LEARN.skip();
      if (kind === "look" && !st.look) return;
      if (ks.length) toast(L("Đã thêm gu của bạn") + ": " + ks.map(k => L(LVI[k]) + " " + lmin(lnum(k, o[k]))).join(", "));
      const r = { k: kind, n: String(name).slice(0, 40), t: i.t, m: ["mid", "p99", "clip", "c", "c95", "a", "b", "skin", "sky", "leaf"].map(k => i.m[k]), raw: i.t.includes("raw"), s: Math.round(st.str * 100) / 100, o, d: {}, out: "mo", day: LEARN.day() };
      if (kind !== "match") {
        const had = kind === "erase" ? LKEYS.slice() : b && !b.nu ? LKEYS.filter(k => k !== "str" && Math.abs(b.u[k]) > 1e-6 && !(k in tay) && !(k in o)) : [];
        if (had.length) r.q = had;
      }
      LEARN.open.push({ r, gen, h: LEARN.at, sid: null, back: false, tay, a: copy(st), ...more });
      while (LEARN.open.length > LOPEN) LEARN.close(LEARN.open[0], LEARN.open[0].back ? "hoantac" : "mo");      // "mo": chưa rõ giữ hay bỏ, không chấm bài
    } catch (e) { console.warn(e); }
  },
  /// Trước việc mới: chốt phần chỉnh thêm của việc trước; đổi sang bộ lọc khác hay khớp màu thì bộ cũ coi như đã thay; trả mức tay kéo còn giữ.
  settle(kind) {
    LEARN.bind();
    const tay = kind === "look" ? LEARN.held() : {}, curSid = LEARN.sid(hist[hi]);
    for (const x of [...LEARN.open]) {
      if (x.gen !== gen) { LEARN.close(x, x.back ? "hoantac" : "mo"); continue; }
      if (LEARN.gone(x)) { LEARN.close(x, "hoantac"); continue; }
      if ((kind === "look" || kind === "match") && x.r.k === "look") { LEARN.close(x, "doi"); continue; }
      if (!x.done && x.sid != null && (kind !== "erase" || curSid !== x.sid)) { x.r.d = LEARN.extra(x); x.done = true; }
    }
    return tay;
  },
  /// Ghi một dòng đã rõ kết cục và chấm các bài đã đi cùng.
  close(x, out) {
    const i = LEARN.open.indexOf(x); if (i < 0) return; LEARN.open.splice(i, 1);
    const d = LEARN.data, r = x.r, good = out === "giu" && !x.bad, soft = Object.keys(r.d).length ? .3 : 1, add = v => Math.round((v + soft) * 10) / 10; r.out = out; d.log.push(r); d.n++;      // giữ nguyên là đúng trọn, còn phải sửa thêm thì đúng ít
    if (x.sent && (out === "giu" || out === "hoantac" || out === "bo")) {      // "mo": chưa rõ hay dở, không chấm
      if (!x.bad) for (const id of x.sent.ids) { const c = d.stat[id] ||= [0, 0]; good ? c[0] = add(c[0]) : c[1]++; }
      for (const t of x.sent.own) { const y = d.own.find(y => y.t === t); if (y) good ? y.ok = add(y.ok) : y.bad++; }
      d.own = d.own.filter(y => !(y.bad > 0 && y.bad >= y.ok)); lown(d, x.hoc, r.t.length ? r.t : (x.sent.tags || []), good, LEARN.day());
    }
    LEARN.save();
  },
  /// Xuất hay lưu: việc còn hiệu lực là được giữ.
  kept() {
    try {
      LEARN.bind();
      for (const x of [...LEARN.open]) {
        if (x.gen !== gen) { LEARN.close(x, x.back ? "hoantac" : "mo"); continue; }
        if (LEARN.gone(x)) { LEARN.close(x, "hoantac"); continue; }
        if (x.r.k === "look" && st.look !== x.a.look) { LEARN.close(x, "doi"); continue; }
        const e = LEARN.extra(x);
        if (!x.done) x.r.d = e; else {      // kéo thanh này sau một việc khác nữa: dòng này không phải "để yên"
          const late = Object.keys(e).filter(k => x.r.d[k] == null && x.r.o[k] == null);
          if (late.length) x.r.q = [...new Set([...(x.r.q || []), ...late])].sort();
        }
        LEARN.close(x, "giu");
      }
    } catch (e) { console.warn(e); }
  },
  /// Sau khi hoàn tác, làm lại hay nhảy lịch sử: việc đang nằm bên "làm lại" thì tạm coi là bỏ, làm lại thì thôi.
  undone() {
    LEARN.bind();
    const now = new Set(hist.slice(0, hi + 1).map(LEARN.sid)), off = new Set(hist.slice(hi + 1).map(LEARN.sid));
    for (const x of LEARN.open) {
      if (x.gen !== gen || x.sid == null) continue;
      if (now.has(x.sid)) x.back = false; else if (off.has(x.sid)) x.back = true;
    }
  },
  /// Bỏ bản Gemini đang chờ (nếu có).
  rejected() {
    const s = LEARN.sent; LEARN.sent = null; if (!s || !LEARN.data.on) return;
    const x = { r: { k: "gemini", n: "", t: s.tags || [], m: [], raw: false, s: 1, o: {}, d: {}, out: "bo", day: LEARN.day() }, sent: s, hoc: "", bad: false };
    LEARN.open.push(x); LEARN.close(x, "bo");
  },
  /// Gemini chỉnh xong: máy chấm ngay, bài nào đi cùng bản hỏng thì ghi sai; câu `hoc` chờ kết cục.
  graded(p, before) {
    try {
      const d = LEARN.data, sent = LEARN.sent; LEARN.sent = null; if (!d.on || !sent) return;
      const bad = lfault(LEARN.now(before), LEARN.now(st)); if (bad) { for (const id of sent.ids) (d.stat[id] ||= [0, 0])[1]++; LEARN.save(); }
      LEARN.use("gemini", bad, { sent, hoc: lclean(p?.hoc), bad: !!bad });
    } catch (e) { console.warn(e); }
  },
  /// Khớp màu và nút tự động tự ghi bước lịch sử rồi mới tới đây: áp gu vào chính bước đó, để một lần lùi là về đủ.
  late(kind, name) {
    const s0 = JSON.stringify(st); hi--; try { LEARN.use(kind, name); } finally { hi++; }
    if (JSON.stringify(st) !== s0) { const h = hist[hi]; for (const k in h) delete h[k]; Object.assign(h, copy(st)); draw(); keep(); panel(true); }
    LEARN.committed(true);
  },
  /// Khớp màu: độ lệch đường sáng còn lại so với ảnh mẫu.
  gap(m) {
    try { const x = LEARN.open[LEARN.open.length - 1]; if (x?.r.k !== "match") return; const c = canvas(P.w, P.h); c.getContext("2d").putImageData(new ImageData(lpx(st), P.w, P.h), 0, 0); const n = ktRef(c); let s = 0; for (let j = 0; j < 9; j++) s += Math.abs(n["m" + j] - m["m" + j]); if (Number.isFinite(s)) x.r.gap = Math.round(s / 9 * 1000) / 1000; } catch (e) { console.warn(e); }
  },
  /// Màn "Gemini đã học": công tắc, thói quen, bài Gemini tự viết. Vuốt sang trái hay bấm × để xoá từng dòng.
  show() {
    menu(false);
    pop("Gemini đã học", u => {
      const draw = () => {
        const d = LEARN.data, top = el("label", "cpr"), b = el("b"), n = el("small"), c = el("input"), p = el("p", "hint"); u.innerHTML = "";
        b.textContent = L("Tự học theo thời gian"); n.textContent = d.n ? d.n + " " + L("lần") : ""; c.type = "checkbox"; c.checked = d.on; c.onchange = () => { d.on = c.checked; LEARN.open = []; LEARN.save(); draw(); u.querySelector("input").focus({ preventScroll: true }); }; top.append(b, n, c); u.append(top);
        const row = (text, note, ok, del) => {
          const r = el("div", "cpr lr1"), t = el("span"), s = el("small", "", ok ? ic("ok") : ""), x = el("button", "x", ic("x")), go = () => { del(); LEARN.save(); draw(); }; t.textContent = text; s.append(note); s.setAttribute("aria-label", (ok ? L("đúng") + " " : "") + note); x.setAttribute("aria-label", L("Xoá") + ": " + text); x.onclick = go;
          let x0 = null; const move = e => { const dx = x0 == null ? 0 : Math.min(0, e.clientX - x0); r.style.transform = dx < -4 ? `translateX(${dx}px)` : ""; return dx; }, stop = () => { x0 = null; r.style.transform = ""; };
          r.onpointerdown = e => { x0 = e.clientX; }; r.onpointermove = e => { if (move(e) < -8) r.setPointerCapture(e.pointerId); }; r.onpointerup = e => { const dx = move(e); stop(); if (dx < -90) go(); }; r.onpointercancel = stop;      // giữ ngón tay từ lúc đã kéo hẳn, để bấm × vẫn là bấm ×
          r.append(t, s, x); u.append(r);
        };
        if (d.on) {
          for (const h of lhabits(d).slice(0, 6)) row(ltitle(h), h.p.same + "/" + h.p.n, true, () => d.off.push(...h.keys));
          for (const x of d.own.slice().sort((a, b) => b.d - a.d).slice(0, 6)) row(x.t, x.ok >= 2 ? "" + Math.floor(x.ok) : L("đang thử"), x.ok >= 2, () => { d.own = d.own.filter(y => y !== x); });
        }
        p.textContent = L("Học từ việc bạn giữ, hoàn tác hay chỉnh thêm. Chỉ lưu số đo trong máy, không lưu ảnh. Vuốt để xoá từng dòng."); u.append(p);
        if (d.n || d.own.length || d.off.length) { const q = el("button", "cpr lrx"); q.textContent = L("Xoá hết"); q.onclick = () => { if (q.classList.contains("sure")) { LEARN.forget(); return draw(); } q.classList.add("sure"); q.textContent = L("Bấm lần nữa để xoá"); }; u.append(q); }
      };
      draw();
    });
  },
};

// Bọc các hàm sẵn có để khỏi sửa nhiều chỗ (learn.js nạp sau cùng).
if (typeof document !== "undefined" && typeof saveImage === "function") {
  const save1 = saveImage; saveImage = async function () { const r = await save1(); LEARN.kept(); return r; };
  const commit1 = commit; commit = function () { const h = hist[0], prev = hist[hi], full = hi === 59; commit1(); if (full && hist[0] !== h) LEARN.cut++; LEARN.committed(hist[hi] !== prev); };
  const go1 = go; go = function (n) { const h0 = hi; go1(n); if (hi !== h0) LEARN.undone(); };
  const patch1 = addPatch; addPatch = function (p) { patch1(p); if (!LEARN.open.some(x => x.r.k === "erase" && x.gen === gen && x.sid == null)) LEARN.use("erase"); };      // nhiều miếng vá trong một bước chỉ ghi một dòng
  document.querySelector("#bfile")?.addEventListener("change", e => { if (e.target.files.length && !busy) LEARN.kept(); }, true);      // xuất nhiều ảnh theo bản đang chỉnh cũng là giữ
  const match1 = ktMatchTo; ktMatchTo = function (m) { const a = LEARN.at, ok = match1(m); if (ok && LEARN.at > a) { LEARN.late("match"); LEARN.gap(m); } return ok; };
  const set1 = ktSet; ktSet = function (k, on) { const a = LEARN.at; set1(k, on); if (on && LEARN.at > a && st.u.kt?.[k]) LEARN.late("auto", k); };
  const b = document.querySelector("#mlearn"); if (b) b.onclick = () => LEARN.show();
}
if (typeof module !== "undefined") module.exports = { lfeat, ltags, lload, lpack, lprefs, lhabits, lbrief, lpick, lfits, lpulls, lagainst, lclash, lown, lclean, lfault, lweight, ldropped, LNEW, LBOOK, LEARN };
