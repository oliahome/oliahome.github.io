// Kỹ năng chỉnh có sẵn trong máy: dùng khi chưa nối Gemini, mất mạng hoặc hết lượt. Cùng cách làm với LocalSkill.swift của app.
// [tên, từ khoá, đen, giữa, trắng, đậm, ám tối, ám sáng]; sáng và ám đo trên trục Oklab từ ảnh Fuji đã chọn.
const MOODS = {
  clear: ["trong sáng", ["trong trẻo", "trong sáng", "trong veo", "clean", "airy", "nhật bản", "kiểu nhật", "tươi sáng", "làm trong", "cho trong", "japanese"], .31, .74, .94, .034, [-.004, .004], [.001, .003]],
  cool: ["mát dịu", ["mát dịu", "mát mẻ", "thanh mát", "xanh mát", "dịu nhẹ", "du lịch", "cool tone"], .22, .57, .88, .037, [-.005, .009], [-.008, -.007]],
  sunny: ["nắng ấm", ["nắng ấm", "nắng vàng", "nắng chiều", "ấm áp", "mùa thu", "golden", "warm", "sunny", "hoàng hôn", "sunset"], .27, .66, .91, .047, [.004, .021], [.005, .016]],
  filmwarm: ["phim ấm trầm", ["hoài cổ", "cổ điển", "phim cũ", "vintage", "retro", "nostalgic", "xưa", "ấm trầm", "chất phim", "film look"], .17, .44, .84, .037, [-.001, .013], [.004, .02]],
  cinema: ["tối điện ảnh", ["điện ảnh", "cinematic", "cinema", "moody", "u tối", "tâm trạng", "bí ẩn"], .13, .31, .86, .023, [-.001, .005], [.003, 0]],
  vivid: ["rực đậm", ["rực rỡ", "đậm màu", "nổi bật", "vivid", "punchy", "màu mạnh"], .23, .55, .85, .063, [-.013, .007], [0, .007]],
  mist: ["mờ sương", ["mờ sương", "sương mù", "sương", "mơ màng", "matte", "nhạt nhoà", "dreamy", "mềm mại", "bay bổng"], .45, .78, .91, .035, [0, 0], [0, .008]],
  sea: ["trời biển xanh", ["biển xanh", "xanh biển", "ảnh biển", "đi biển", "mùa hè", "summer", "ocean"], .32, .7, .91, .044, [-.004, 0], [-.006, -.013]],
};
// [từ khoá, thanh cộng thêm, lời đáp, 1 = từ khoá đã tả sẵn một lỗi, dải màu]
const LRULE = [
  [["sáng mà không cháy", "brighten without clipping"], { exposure: .3, shadows: 18, highlights: -30 }, "nâng sáng, giữ vùng sáng", 1],
  [["tối quá", "bị tối", "thiếu sáng", "ảnh tối", "quá tối", "too dark", "dark photo"], { exposure: .5, shadows: 30, highlights: -12 }, "nâng sáng", 1],
  [["sáng hơn", "sáng lên", "làm sáng", "tăng sáng", "brighter", "brighten"], { exposure: .35, shadows: 22 }, "nâng sáng"],
  [["sáng quá", "quá sáng", "chói sáng", "sáng chói", "bị chói", "too bright"], { exposure: -.3, highlights: -18 }, "hạ sáng", 1],
  [["tối hơn", "tối xuống", "giảm sáng", "làm tối", "darker"], { exposure: -.3, highlights: -14 }, "hạ sáng"],
  [["cháy sáng", "bị cháy", "không cháy", "cứu sáng", "vùng sáng", "highlight", "highlights", "mất chi tiết mây"], { highlights: -38, whites: -8 }, "lấy lại vùng sáng", 1],
  [["vùng tối", "bóng đổ", "ngược sáng", "shadow", "shadows", "backlit"], { shadows: 34, blacks: 4, highlights: -14 }, "mở vùng tối", 1],
  [["ấm hơn", "ấm lên", "thêm ấm", "ấm vàng", "warmer"], { temp: 16 }, "ấm hơn"],
  [["lạnh hơn", "mát hơn", "bớt vàng", "bớt ấm", "cooler", "ám vàng", "bị vàng"], { temp: -14 }, "mát hơn", 1],
  [["bớt hồng", "ám hồng", "ám tím", "bị hồng"], { tint: -10 }, "bớt hồng", 1],
  [["bớt xanh lá", "ám xanh lá", "ám lục", "ám xanh"], { tint: 10 }, "bớt lục", 1],
  [["tương phản", "contrast", "có khối", "nổi khối"], { contrast: 14, blacks: -8, whites: 6 }, "rõ khối"],
  [["bị bệt", "bệt", "xỉn màu", "mờ đục", "bị đục", "bị phẳng", "flat", "hazy", "haze", "khử mờ", "khử sương"], { dehaze: 9, whites: 10, blacks: -9, contrast: 8 }, "hết đục", 1],
  [["tươi màu", "màu tươi", "tươi hơn", "thêm màu", "nhạt màu", "colorful", "colourful"], { vibrance: 20, saturation: 3 }, "màu tươi hơn"],
  [["bớt màu", "màu gắt", "gắt quá", "quá đậm", "màu chói", "chói màu", "muted"], { vibrance: -22, saturation: -4, highlights: -8 }, "màu dịu lại", 1],
  [["mịn da", "da mịn", "làm mịn", "smooth skin"], { texture: -14, clarity: -5 }, "ảnh mịn hơn", 1],
  [["lá cây", "cây", "cỏ xanh", "rừng", "greens", "leaves"], {}, "lá dịu, ngả ngọc kiểu phim", 1, { 3: [8, -12, -4], 2: [5, -8, 0] }],
  [["trời xanh", "bầu trời", "trời", "mây", "sky", "bluer sky"], { highlights: -10 }, "trời xanh sâu hơn", 1, { 5: [0, 18, -10], 4: [4, 10, -5] }],
  [["nét hơn", "sắc nét", "làm nét", "sharper", "rõ nét"], { sharpen: 30, texture: 8 }, "nét hơn"],
  [["nhiễu hạt", "khử nhiễu", "giảm nhiễu", "bị nhiễu", "noise", "denoise"], { noise: 32 }, "giảm nhiễu", 1],
  [["hạt phim", "thêm hạt", "grain"], { grain: 24 }, "thêm hạt phim"],
  [["toả sáng", "glow", "lung linh", "mờ ảo"], { glow: 24, clarity: -8 }, "toả sáng mềm"],
  [["viền tối", "tối góc", "vignette"], { vignette: -22 }, "tối bốn góc"],
  [["đen trắng", "trắng đen", "black and white", "monochrome", "b&w"], { mono: 1, contrast: 10 }, "đen trắng"],
];
const lfold = s => s.toLowerCase().replace(/đ/g, "d").normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
/// Câu có dấu thì so đúng dấu ("ấm" khác "ám"); câu gõ không dấu thì so không dấu.
function Ask(s) {
  let t = s.toLowerCase().normalize("NFC"); for (const [a, b] of [["òa", "oà"], ["óa", "oá"], ["ỏa", "oả"], ["ọa", "oạ"], ["õa", "oã"], ["òe", "oè"], ["óe", "oé"], ["úy", "uý"], ["ùy", "uỳ"], ["ủy", "uỷ"]]) t = t.split(a).join(b);
  const plain = lfold(t) === t, f = w => plain ? lfold(w) : w;
  const at = w => { const m = new RegExp("(^|[^\\p{L}\\p{N}])" + f(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![\\p{L}\\p{N}])", "u").exec(t); return m ? m.index + m[1].length : -1; };
  const first = l => { for (const w of l) { const i = at(w); if (i >= 0) return i; } return -1; };
  return { t, plain, f, first, any: l => first(l) >= 0, neg: i => { const p = t.slice(Math.max(0, i - 22), i); return ["bớt", "giảm", "đừng", "không", "đừng làm kiểu", "không phải kiểu", "đừng làm", "less", "no", "not"].some(w => p.endsWith(f(w) + " ")); } };
}
/// Số đo của ảnh: ba mốc sáng, độ đậm, ám vùng tối và vùng sáng.
function gauge(o) {
  const n = o.length / 3, V = new Array(n); let C = 0; for (let i = 0; i < n; i++) { const k = V[i] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); C += Math.hypot(k[1], k[2]); }
  const l = Float32Array.from(V, v => v[0]).sort(), md = v => v.sort((a, b) => a - b)[v.length >> 1], cast = f => { const z = V.filter(v => f(v[0]) && Math.hypot(v[1], v[2]) < .05); return z.length > n / 100 ? [md(z.map(v => v[1])), md(z.map(v => v[2]))] : null; };
  const a = l[n >> 2], b = l[n * 3 >> 2]; return { lo: l[n / 20 | 0], mid: l[n >> 1], hi: l[n * 19 / 20 | 0], c: C / n, sh: cast(v => v <= a), li: cast(v => v >= b) };
}
function wheel(a, b) {
  const p = [[-32, -60], [29, 0], [70, 35], [110, 60], [142, 120], [195, 180], [264, 240], [328, 300], [389, 360]]; let h = Math.atan2(b, a) * 180 / Math.PI; if (h < -32) h += 360;
  for (let i = 1; i < p.length; i++) if (h <= p[i][0]) return (p[i - 1][1] + (h - p[i - 1][0]) / (p[i][0] - p[i - 1][0]) * (p[i][1] - p[i - 1][1]) + 360) % 360; return 0;
}
const lgauge = s => gauge(smartRender(P, gfinal(s)));
/// Kéo thanh đưa ảnh về đích `m`; đi một phần quãng đường để giữ nội dung của ảnh.
function laim(s0, id, m, amt) {
  const s = copy(s0), u = s.u, u0 = s0.u, g0 = lgauge(s0), k = Math.min(.85, .6 * amt), lim = (v, a, lo, hi) => Math.max(a + lo, Math.min(a + hi, v)), to = (a, b, c) => a + clamp((b - a) * k, -c, c);
  const moody = ["cinema", "filmwarm", "scene"].includes(id), glow = g0.c > .055 && (!g0.li || g0.li[1] > .01), dark = g0.mid < .25;
  const lo = to(g0.lo, m[2], .1), mid = m[3] < g0.mid ? to(g0.mid, m[3], glow ? .08 : .15) : to(g0.mid, m[3], dark ? .28 : .15), hi = to(g0.hi, m[4], .08), goal = id === "sunny" ? Math.max(g0.c, m[5]) : m[5], c = g0.c < .006 ? g0.c : g0.c * Math.max(glow ? .92 : .72, Math.min(1.4, Math.pow(goal / g0.c, k)));
  if (id === "sunny") u.temp += (glow ? 5 : 14) * Math.min(1.2, amt); else if (id === "filmwarm") u.temp += (glow ? 3 : 8) * Math.min(1.2, amt);
  const a = [0, 0], b = [0, 0];
  for (let i = 0; i < 6; i++) {
    const g = lgauge(s);
    u.exposure = lim(u.exposure + (mid - g.mid) * 2.4, u0.exposure, glow ? -.5 : -1, dark ? (moody ? .6 : 1.7) : .9);
    u.shadows = lim(u.shadows + (lo - g.lo) * 130, u0.shadows, -40, 45); u.blacks = lim(u.blacks + (lo - g.lo) * 90, u0.blacks, -25, 25);
    u.highlights = lim(u.highlights + (hi - g.hi) * 130, u0.highlights, -45, 15); u.whites = lim(u.whites + (hi - g.hi) * 110, u0.whites, -20, 25);
    if (g.c > .004) u.vibrance = lim(u.vibrance + Math.log(c / g.c) * 70, u0.vibrance, glow ? -10 : -25, id === "scene" && m[0] === "chân dung" ? 8 : 30);
    for (const [k2, lo2, hi2] of [["exposure", -1.5, 1.7], ["shadows", -40, 55], ["blacks", -30, 25], ["highlights", -70, 25], ["whites", -40, 35], ["vibrance", -30, 35]]) u[k2] = clamp(u[k2], Math.min(lo2, u0[k2]), Math.max(hi2, u0[k2]));
    for (const [z, v, w, key, cap, gain] of [[g.sh, m[6], a, "gs", 16, 700], [g.li, m[7], b, "gh", 14, 600]]) {
      if (z && v) { w[0] += (v[0] - z[0]) * k; w[1] += (v[1] - z[1]) * k; } if (u0[key][1] < 1) u[key] = [wheel(w[0], w[1]), Math.min(cap, Math.hypot(w[0], w[1]) * gain)];
    }
  }
  return s;
}
/// Da trong ảnh: sắc, độ đậm, độ sáng. Chuẩn "da trong hồng" đo từ 428 khuôn mặt mẫu: sắc 34–46°, đậm .045–.066, sáng .70–.82.
function lskin(s) {
  // vùng da chọn một lần trên ảnh gốc: sắc da và thuộc nửa sáng hơn, để gỗ nâu, tường cam không bị tính là da
  if (P.sk === undefined) {
    const c0 = []; for (let i = 0; i < P.n; i++) { const [l, p, q] = oklab(P.src[i * 3], P.src[i * 3 + 1], P.src[i * 3 + 2]), c = Math.hypot(p, q), h = Math.atan2(q, p) * 180 / Math.PI; if (l > .3 && l < .95 && h > 15 && h < 78 && c / l > .04 && c / l < .2) c0.push([l, i]); }
    c0.sort((m, n) => n[0] - m[0]); P.sk = c0.length < P.n * .03 ? null : c0.slice(0, Math.max(40, c0.length >> 1)).map(x => x[1]);
  }
  if (!P.sk) return null; const o = smartRender(P, gfinal(s)), y = []; let a = 0, b = 0;
  for (const i of P.sk) { const [l, p, q] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); y.push(l); a += p; b += q; }
  y.sort((m, n) => m - n); return { hue: Math.atan2(b, a) * 180 / Math.PI, c: Math.hypot(a, b) / y.length, l: y[y.length >> 1] };
}
/// Đưa dải da về chuẩn. `top`: sắc vàng nhất được phép. Đã đạt thì không đổi gì, nên bấm lại bao nhiêu lần cũng như nhau.
function ltoskin(s0, top, light, keep = 0) {           // keep: độ đậm da trước khi chỉnh, sáng lên thì không được nhạt đi
  const s = copy(s0), u = s.u, u0 = s0.u, h = u.hsl[1], lim = (v, a, d) => Math.max(a - d, Math.min(a + d, v));
  const lo = Math.min(.056, Math.max(light ? .047 : 0, keep * .92));
  for (let i = 0; i < 9; i++) {
    const g = lskin(s); if (!g) return s; let ch = false;
    if (g.hue > top + .7) { h[0] = clamp(h[0] - (g.hue - top) * 1.2, -30, 30); ch = true; }
    if (light && g.c > .068) { h[1] = Math.max(-30, h[1] - (g.c - .064) * 500); ch = true; } else if (g.c < lo - .003 && (h[1] < 24 || u.saturation < u0.saturation + 16)) { if (h[1] < 24) h[1] = Math.min(24, h[1] + (lo - g.c) * 600); u.saturation = Math.min(u0.saturation + 16, u.saturation + (lo - g.c) * 350); ch = true; }
    if (light && g.l < .70) { const d = (.73 - g.l); u.exposure = lim(u.exposure + d * 1.4, u0.exposure, .3); u.shadows = Math.min(55, lim(u.shadows + d * 60, u0.shadows, 15)); ch = true; }
    else if (light && g.l > .79) { u.exposure = lim(u.exposure - (g.l - .76) * 1.4, u0.exposure, .3); ch = true; }      // sáng quá là da bệch
    if (!ch) break;
  } return s;
}
/// Chốt cuối cho mọi lệnh tự chỉnh: mặt không sáng quá đà, màu gắt nhất không gắt thêm, da không nhạt đi. Mốc là ảnh chưa kéo thanh nào nên bấm bao nhiêu lần cũng dừng ở cùng một mức.
function lkeep(s0, s, vivid) {
  const S1 = skinRef(P), o = copy(s), u = o.u, u0 = s0.u, raw = { ...copy(s0), u: neutral() }, see = x => ktSee(smartRender(P, gfinal(x))).loud, face = x => ktSee(smartRender(S1, gfinal(x)));
  if (S1) {
    const L0 = face(raw).mean, lit = Math.max(face(s0).mean + .003, L0 + clamp((.78 - L0) * .62, .005, .18));
    for (let i = 0; i < 30 && face(o).mean > lit; i++) { if (u.exposure > Math.min(0, u0.exposure)) u.exposure = Math.max(Math.min(0, u0.exposure), u.exposure - .08); else if (u.whites > Math.min(0, u0.whites)) u.whites -= 5; else if (u.shadows > Math.min(0, u0.shadows)) u.shadows -= 5; else break; }
  }
  if (u.mono > .5) return o;             // đen trắng thì không còn da hay màu gắt để giữ
  const top = Math.max(vivid ? .13 : .1, see(raw) * (vivid ? 1.25 : 1.1), see(s0)); for (let i = 0; i < 14 && see(o) > top; i++) { if (u.vibrance > 0) u.vibrance = Math.max(0, u.vibrance - 6); u.saturation = Math.max(-45, u.saturation - 4); }
  if (S1) for (let i = 0; i < 6 && u.hsl[1][1] < 24; i++) { const f = face(o); if (Math.hypot(f.a, f.b) > .044) break; u.hsl[1][1] = Math.min(24, u.hsl[1][1] + 5); }
  // da vẫn nhạt hơn mức đẹp thì đi ngắn lại, không đi tiếp cho tới khi tái
  if (!S1 || vivid) return o; const pale = x => { const f = face(x); return Math.hypot(f.a, f.b); }, c0 = pale(s0), need = Math.min(.044, c0 - .0005); if (c0 < .02 || pale(o) >= need) return o;
  let best = o, bc = pale(o); for (let t = .8; t > .1; t -= .2) { const x = lmix(s0, o, t), c = pale(x); if (c > bc) { best = x; bc = c; } if (c >= need) break; } return best;
}
/// Đi t phần đường từ s0 tới s (chỉ các thanh, không đụng bộ lọc hay kỹ thuật).
function lmix(s0, s, t) {
  const o = copy(s), m = (a, b) => a + (b - a) * t; for (const k of SCALARS) o.u[k] = m(s0.u[k], s.u[k]); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) o.u.hsl[i][j] = m(s0.u.hsl[i][j], s.u.hsl[i][j]);
  for (const k of ["gs", "gm", "gh"]) o.u[k] = [s.u[k][0], m(s0.u[k][1], s.u[k][1])]; return o;
}
/// Trả về [bản chỉnh, lời đáp, việc cần làm]. Không hiểu thì nói rõ làm được gì, không đoán bừa.
const LKT = {
  ruc: ["dịu màu", "bớt rực rỡ", "bớt rực", "giảm rực", "giảm màu rực", "đỡ rực", "hết rực", "trị rực", "trị màu rực", "khử rực", "khử màu rực", "quá rực", "rực rỡ quá", "rực quá", "bị rực", "sặc sỡ", "calm color", "calm colour", "calmer color", "calmer colour", "less vivid", "too vivid"],
  han: ["hàn ấm", "hàn quốc", "kiểu hàn", "phong cách hàn", "style hàn", "korean warm", "korean style", "korean"],
};
const LBAD = ["quá rực", "rực rỡ quá", "rực quá", "bị rực", "sặc sỡ", "too vivid"], LSOFT = ["nhẹ", "nhẹ nhàng", "hơi", "chút", "một tí", "slightly", "a bit"], lsoft = q => q.plain ? LSOFT.slice(1) : LSOFT;      // LBAD tả lỗi: "đừng quá rực" cũng là muốn dịu xuống
const LOFF = ["không", "đừng", "bỏ", "tắt", "gỡ", "xoá", "huỷ", "khỏi", "thôi", "not", "no", "don't", "dont", "without", "remove", "turn off", "disable", "stop"];
const LFILL = ["kỹ thuật", "kĩ thuật", "phong cách", "phải", "cần", "muốn", "nên", "làm", "dùng", "áp", "theo", "kiểu", "cái", "nút", "lớp", "phần", "the", "any", "use", "using", "apply", "make", "want", "need", "it", "a", "this", "that"];
/// Câu hỏi thì trả lời, không chỉnh ảnh: "vì sao…", "có nên… không?", "is it too vivid?".
const lwhy = q => q.any(["vì sao", "tại sao", "là gì", "giải thích", "thế nào", "phân tích", "why", "explain", "what is"]) || (q.plain ? /(^|\s)co\s(?!the\s)[^,.;!]*\skhong\s*\??\s*$|^(is|are|does|should|was)\s/ : /(^|\s)có\s(?!thể\s)[^,.;!]*\skhông\s*\??\s*$/).test(q.t);
/// Tách hai kỹ thuật từ clip ra khỏi câu: [{ tên: độ mạnh, 0 là tắt }, phần lời còn lại]. Phủ định chỉ tính khi đứng sát tên kỹ thuật, trong cùng một vế.
function lkt(ask) {
  const on = {}, SEP = /[,;.!?\n]|(?:^|\s)(?:và|va|rồi|roi|nhưng|nhung|and|then|but)(?=\s)/gu; let t = Ask(ask).t;
  for (const k in LKT) for (const x of LKT[k]) for (let q = Ask(t), i; (i = q.first([x])) >= 0; q = Ask(t)) {
    let a = 0, b = t.length; const j = i + x.length; for (const m of t.matchAll(SEP)) { const e = m.index + m[0].length; if (e <= i) a = e; else if (m.index >= j) { b = m.index; break; } }
    const pre = t.slice(a, i), post = t.slice(j, b), ends = (w, l) => l.find(v => (" " + w).endsWith(" " + q.f(v))); let w = pre.trimEnd(); for (let n = 0, y; n < 4 && (y = ends(w, LFILL)); n++) w = w.slice(0, w.length - y.length).trimEnd();
    const no = ends(w, LOFF), off = !LBAD.includes(x) && (no && !(no === "gỡ" && q.plain && /^[a-z ]+$/.test(x)) || /^\s*(thi\s+)?(tat|bo|go|xoa|off)(\s+(di|nhe|nha|luon|giup|gium))*\s*$/.test(lfold(post)));
    let c = pre + " , " + post; const S0 = lsoft(q), soft = Ask(c).any(S0); for (const y of S0) for (let n; (n = Ask(c).first([y])) >= 0;) c = c.slice(0, n) + c.slice(n + y.length);
    on[k] = off ? on[k] || 0 : soft ? .6 : 1; t = t.slice(0, a) + c + t.slice(b);
  }
  return [on, t];
}
function lrun(ask, s0, inner) {
  // hai kỹ thuật từ clip: làm xong mà lời còn ý khác ("dịu màu và sáng hơn") thì làm tiếp phần còn lại
  if (!inner && !lwhy(Ask(ask))) {
    const [on, rest] = lkt(ask), ks = Object.keys(on); if (ks.length) {
      const s = copy(s0), w = { ...s.u.kt }; for (const k of ks) if (on[k]) w[k] = { v: on[k] }; else delete w[k];
      const r = ktAgain(s, w), say = ks.map(k => on[k] ? L(KTS[k][r[k] ? 0 : 1]) : L(KTS[k][0]) + ": " + L("Tắt")).join(" · "), n = lrun(rest, s, true); return n[3] === false ? [s, say + ".", []] : [n[0], say + " · " + n[1], n[2]];
    }
  }
  const q = Ask(ask), said = [], notes = [], T = L; let s = copy(s0), did = false;
  if (q.any(["xoá", "xóa", "erase", "remove"]) && !q.any(["xoá hết chỉnh"])) return [s0, T("Xoá vật theo lời nói cần Gemini. Các phần chỉnh màu và ánh sáng vẫn làm được ngay."), []];
  for (const [w, d] of [[["hoàn tác", "undo"], { do: "undo" }], [["làm lại bước", "redo"], { do: "redo" }], [["về gốc", "reset", "xoá hết chỉnh"], { do: "original" }], [["lưu ảnh", "save photo"], { do: "save" }], [["so sánh", "compare"], { do: "compare" }], [["cắt vuông", "1:1"], { do: "crop", ratio: "1:1" }], [["4:5"], { do: "crop", ratio: "4:5" }], [["cắt dọc", "9:16"], { do: "crop", ratio: "9:16" }]]) if (q.any(w)) return [s0, T("Xong"), [d]];
  if (lwhy(q)) { const c = lscene(); return [s0, [c[0] ? T("Cảnh") + ": " + T(c[0]) : "", ...toneTips(toneRead(lpx(s0))).map(x => T(x))].filter(Boolean).join(". ") + ".", []]; }
  const amt = q.any(lsoft(q)) ? .6 : q.any(["mạnh", "nhiều", "thật", "rất", "very", "strong"]) ? 1.4 : 1;
  // phim, hãng phim: chọn trong kho màu bản hợp ánh sáng của ảnh nhất
  const fk = ["kodachrome", "kodak", "portra", "gold 200", "ektar", "cinestill", "tri-x", "ilford", "superia", "pro 400h", "ektachrome", "ricoh", "dazz", "vsco", "classic chrome", "classic neg", "nostalgic neg", "reala", "velvia", "astia", "provia", "pro neg", "eterna"].find(b => q.first([b]) >= 0);
  if (fk) {
    const isFilm = l => FILMS[l.f]?.toLowerCase().includes(fk), name = l => ((l.n || "") + " " + (l.l || "") + " " + (l.e || "")).toLowerCase().includes(fk), bw = q.any(["đen trắng", "black and white", "monochrome"]) || ["ilford", "tri-x"].includes(fk), odd = /redscale|infrared|hồng ngoại|cross/i, pool = LOOKS.filter(l => (name(l) || isFilm(l)) && (bw || !(l.a.mono > .5 || l.a.saturation <= -90 || l.f === 9)) && !odd.test(l.n + (l.e || ""))).slice(0, 80);
    const g = lgauge({ ...s0, look: "", str: 1 }), mid = clamp(g.mid, .45, .72); let best = null, bv = 1e9;
    for (const l of pool) { const m = gauge(smartRender(P, full(l.a))), v = Math.abs(m.mid - mid) * 2 + Math.max(0, m.c - .075) * 8 + (m.li ? Math.hypot(...m.li) : .06) * 6 + (m.sh ? Math.hypot(...m.sh) : .03) * 3 + (name(l) ? 0 : .15); if (v < bv) { bv = v; best = l; } }
    if (best) { s.look = best.i; s.str = 1; ktFit(s, s0); did = true; said.push(T(best.n)); }
  }
  const hit = Object.entries(MOODS).map(([id, m]) => [id, m, q.first(m[1])]).find(x => x[2] >= 0), off = hit && q.neg(hit[2]);
  const aim = !fk && !hit && q.any(["đẹp hơn", "làm đẹp", "đẹp theo cảnh", "cho đẹp", "tự động", "tự chỉnh", "cân chỉnh", "tối ưu", "chỉnh giúp", "auto", "enhance", "better", "improve"]);
  if (aim) {
    did = true; const c = lscene(); s = laim(s, "scene", c, amt * (c[0] ? .8 : .6)); said.push(c[0] ? T("chỉnh theo chuẩn ảnh đẹp cùng cảnh") + ": " + T(c[0]) : T("chưa chắc là cảnh gì nên chỉ chỉnh nhẹ theo chuẩn chung"));
  }
  let fault = false; const set = {}, hs = {}, put = (o, n) => { for (const k in o) set[k] = (set[k] || 0) + o[k] * n; };
  if (!fk && hit) {
    did = true; const [id, m] = hit; if (off) { said.push(T("bớt") + " " + T(m[0])); put({ vivid: { vibrance: -20, saturation: -4 }, mist: { dehaze: 12, blacks: -8 }, cinema: { exposure: .2, shadows: 18 }, sunny: { temp: -12 }, filmwarm: { temp: -10 }, cool: { temp: 10 } }[id] || { vibrance: -8 }, amt); }
    else { s = laim(s, id, m, amt); said.push(T("đưa ảnh về lối") + " " + T(m[0])); }
  }
  const used = new Set(), aimed = hit && !off;
  const sky = (() => { const o = smartRender(P, gfinal(s0)), m = P.w * Math.max(1, P.h * .55 | 0); let k = 0; for (let i = 0; i < m; i++) { const [l, a, b] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); if (l > .4 && b < -.018 && a < .02) k++; } return k / m; })();
  for (const [w, o, say, flaw, h] of LRULE) {
    const i = q.first(w); if (i < 0 || used.has(say)) continue; if (aimed && ["nâng sáng", "ấm hơn", "mát hơn", "trời xanh sâu hơn"].includes(say)) continue; if (used.has("nâng sáng, giữ vùng sáng") && ["nâng sáng", "lấy lại vùng sáng"].includes(say)) continue;
    if (say === "trời xanh sâu hơn" && sky < .08) { if (!used.has(say)) { used.add(say); did = true; said.push(T("không thấy trời xanh trong ảnh, giữ nguyên")); } continue; }
    const no = !flaw && q.neg(i) ? -.7 : 1; fault ||= !!flaw && (o.exposure > 0 || o.shadows > 0); used.add(say); did = true; said.push((no < 0 ? T("bớt") + ": " : "") + T(say)); for (const k in o) set[k] = (set[k] || 0) + o[k] * (k === "mono" ? 1 : amt) * no; for (const b in h || {}) hs[b] = h[b].map((v, j) => v * amt * no + (hs[b]?.[j] || 0));
  }
  // khử ám: đo vùng xám rồi trả đúng phần lệch
  if (q.any(["khử ám", "bị ám", "bớt ám màu", "ám màu", "cân bằng trắng", "white balance", "colour cast", "color cast", "sai màu", "lệch màu"])) {
    did = true; const o = smartRender(P, gfinal(s0)), w = wbComp({ n: P.n, src: o });
    if (Math.abs(w[0]) < 2 && Math.abs(w[1]) < 2) said.push(T("vùng xám đã trung tính, giữ nguyên"));
    else { const b0 = gauge(o).li, x = copy(s0); let t = clamp(w[0] * 1.2, -15, 15); x.u.temp += t; const b1 = lgauge(x).li; if (b0 && b1 && Math.hypot(...b1) > Math.hypot(...b0) + .002) t *= .5; put({ temp: t, tint: clamp(w[1] * 1.2, -10, 10) }, 1); said.push(T("trả vùng xám về trung tính")); }
  }
  const face = q.first(["da", "skin", "khuôn mặt", "mặt người", "face"]) >= 0 && !q.any(["mịn da", "da mịn", "smooth skin"]), tone = did && !fk;
  if (!did && !face) return [s0, T("Chưa có Gemini nên tôi dùng kỹ năng sẵn trong máy. Thử nói: trong trẻo, nắng ấm, điện ảnh, hoài cổ, da sáng, trời xanh, khử ám, Classic Neg…"), [], false];
  const o = { set: {}, hsl: {} }; for (const k in set) o.set[k] = s.u[k] + set[k]; for (const b in hs) { const h = s.u.hsl[b]; o.hsl[GBAND[b]] = { hue: h[0] + hs[b][0], sat: h[1] + hs[b][1], lum: h[2] + hs[b][2] }; }
  s = gguard(gapply(o, s), s0);
  if (face) { did = true; const k = lskin(s); if (k) { s = lkeep(s0, ltoskin(s, 43, true, (lskin(s0) || k).c)); said.push(T("da trong và hồng")); } else said.push(T("không thấy da người trong ảnh")); }
  else if (tone && !said.includes(T("ấm hơn"))) { const k0 = lskin(s0); if (k0) s = ltoskin(s, Math.max(44, k0.hue + 1), false, k0.c); }      // chỉnh sáng không được làm da ngả vàng
  if (hit || aim || fault) s = lkeep(s0, s, hit && hit[0] === "vivid" && !off || set.vibrance > 0);
  if (!fk) { const top = Math.max(.3, measure(smartRender(P, gfinal(s0))).clipHi) + .5; for (let i = 0; i < 8 && measure(smartRender(P, gfinal(s))).clipHi > top; i++) { s.u.whites = Math.max(-45, s.u.whites - 6); s.u.highlights = Math.max(-75, s.u.highlights - 6); } }   // đổi màu cũng không được làm cháy thêm
  const r = said.join(" · "); return [s, r[0].toUpperCase() + r.slice(1) + ".", []];
}
function lpx(s) { const o = smartRender(P, gfinal(s)), d = new Uint8ClampedArray(P.n * 4); for (let i = 0; i < P.n; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = o[i * 3 + c] * 255; d[i * 4 + 3] = 255; } return d; }
/// Lỗi nào thì chuyển sang tự làm: mất mạng, quá giờ, hết lượt, máy chủ bận.
const lcovers = e => e && !e.key;
/// Câu xin "đưa về một kiểu": "tone" (tự động, trong trẻo…) hoặc "skin" (da đẹp). Câu xin thêm (sáng hơn, ấm hơn) trả về "".
function ltarget(ask) {
  const q = Ask(ask); if (lwhy(q) || Object.values(LKT).some(w => q.any(w))) return ""; if (Object.values(MOODS).some(m => q.first(m[1]) >= 0) || q.any(["đẹp hơn", "làm đẹp", "đẹp theo cảnh", "cho đẹp", "tự động", "tự chỉnh", "cân chỉnh", "tối ưu", "chỉnh giúp", "auto", "enhance", "better", "improve"])) return "tone";
  return q.any(["da", "skin", "khuôn mặt", "mặt người", "face"]) && !LRULE.some(r => q.first(r[0]) >= 0) ? "skin" : "";
}
