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
  [["cân sáng", "auto light", "balance light", "balance the light", "balance exposure", "balance the exposure"], { shadows: 1 }, "cân sáng tối", 1],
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
function Ask(s, bare) {
  let t = s.toLowerCase().normalize("NFC").replace(/[\u2018\u2019]/g, "'"); for (const [a, b] of [["òa", "oà"], ["óa", "oá"], ["ỏa", "oả"], ["ọa", "oạ"], ["õa", "oã"], ["òe", "oè"], ["óe", "oé"], ["úy", "uý"], ["ùy", "uỳ"], ["ủy", "uỷ"]]) t = t.split(a).join(b);
  const plain = bare ?? lfold(t) === t, f = w => plain ? lfold(w) : w;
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
  // vùng da chọn một lần trên ảnh gốc, thuộc nửa sáng hơn
  if (P.sk === undefined) { const d = daMap(P), l = i => oklab(P.src[i * 3], P.src[i * 3 + 1], P.src[i * 3 + 2])[0]; P.sk = d ? d.at.map(i => [l(i), i]).filter(x => x[0] < .95).sort((m, n) => n[0] - m[0]).slice(0, Math.max(12, d.at.length >> 1)).map(x => x[1]) : null; }
  if (!P.sk?.length) return null; const o = smartRender(P, gfinal(s)), y = []; let a = 0, b = 0;
  for (const i of P.sk) { const [l, p, q] = oklab(o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); y.push(l); a += p; b += q; }
  y.sort((m, n) => m - n); return { hue: Math.atan2(b, a) * 180 / Math.PI, c: Math.hypot(a, b) / y.length, l: y[y.length >> 1] };
}
/// Ảnh ra có phải đen trắng không: tính cả màu mẫu và ảnh khớp màu, không chỉ thanh kéo.
const lgray = s => { const f = gfinal(s); return f.mono > .5 || f.saturation <= -90 || !!f.kt?.match?.bw; };
/// Đưa dải da về chuẩn. `top`: sắc vàng nhất được phép. Đã đạt thì không đổi gì, nên bấm lại bao nhiêu lần cũng như nhau.
function ltoskin(s0, top, light, keep = 0) {           // keep: độ đậm da trước khi chỉnh, sáng lên thì không được nhạt đi
  const s = copy(s0), u = s.u, u0 = s0.u, h = u.hsl[1], lim = (v, a, d) => Math.max(a - d, Math.min(a + d, v));
  if (lgray(s)) return s;      // ảnh đen trắng thì không có sắc da để chỉnh
  const lo = Math.min(.056, Math.max(light ? .047 : 0, keep * .92)), l0 = light ? lskin({ ...copy(s0), u: neutral() })?.l ?? .7 : 0, aim = Math.min(.73, l0 + .14);      // da ngăm sáng lên vừa phải, không ép về một mốc
  for (let i = 0; i < 9; i++) {
    const g = lskin(s); if (!g) return s; let ch = false;
    if (g.hue > top + .7) { h[0] = clamp(h[0] - (g.hue - top) * 1.2, -30, 30); ch = true; }
    if (light && g.c > .068) { h[1] = Math.max(-30, h[1] - (g.c - .064) * 500); ch = true; } else if (g.c < lo - .003 && (h[1] < 24 || u.saturation < u0.saturation + 16)) { if (h[1] < 24) h[1] = Math.min(24, h[1] + (lo - g.c) * 600); u.saturation = Math.min(u0.saturation + 16, u.saturation + (lo - g.c) * 350); ch = true; }
    if (light && g.l < aim - .03) { const d = (aim - g.l); u.exposure = lim(u.exposure + d * 1.4, u0.exposure, .3); u.shadows = Math.min(55, lim(u.shadows + d * 60, u0.shadows, 15)); ch = true; }
    else if (light && g.l > Math.max(.79, l0 + .01)) { u.exposure = lim(u.exposure - (g.l - Math.max(.76, l0 - .02)) * 1.4, u0.exposure, .3); ch = true; }      // sáng quá là da bệch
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
  if (lgray(o)) return o;             // đen trắng thì không còn da hay màu gắt để giữ
  const top = Math.max(vivid ? .13 : .1, see(raw) * (vivid ? 1.25 : 1.1), see(s0)); for (let i = 0; i < 14 && see(o) > top; i++) { if (u.vibrance > 0) u.vibrance = Math.max(0, u.vibrance - 6); u.saturation = Math.max(-45, u.saturation - 4); }
  // da giữ ít nhất bốn phần năm độ đậm của ảnh chưa chỉnh (tới mức đẹp .056), không đậm hơn trước lệnh
  const pale = x => { const f = face(x); return Math.hypot(f.a, f.b); }, c0 = S1 ? pale(s0) : 0, fair = S1 ? Math.min(c0 - .0005, Math.max(.044, Math.min(.056, pale(raw) * .8))) : 0;
  if (S1) for (let i = 0; i < 9 && u.hsl[1][1] < 24 && pale(o) < fair; i++) u.hsl[1][1] = Math.min(24, u.hsl[1][1] + 4);
  // da vẫn nhạt hơn mức đẹp thì đi ngắn lại, không đi tiếp cho tới khi tái
  if (!S1 || vivid) return o; const need = Math.min(.044, c0 - .0005); if (c0 < .02 || pale(o) >= need) return o;
  let best = o, bc = pale(o); for (let t = .8; t > .1; t -= .2) { const x = lmix(s0, o, t), c = pale(x); if (c > bc) { best = x; bc = c; } if (c >= need) break; } return best;
}
/// Cân sáng như app: đo chỗ cháy, chỗ tối bí và độ sáng giữa ảnh rồi chỉ chỉnh đúng phần đó. Trả phần cộng thêm cho các thanh; {} là ảnh vốn đã cân.
function lbal(s0, amt) {
  const n = P.n, d = {}, S1 = skinRef(P), at = () => { const s = copy(s0); for (const k in d) s.u[k] = k === "exposure" ? s.u[k] + d[k] : clamp(s.u[k] + d[k], -100, 100); return s; }, face = s => ktSee(smartRender(S1, gfinal(s))).mean, see = s => {
    const o = smartRender(P, gfinal(s)), y = new Float32Array(n); let hi = 0, lo = 0;
    for (let i = 0; i < n; i++) { const r = o[i * 3], g = o[i * 3 + 1], b = o[i * 3 + 2], v = y[i] = .2126 * r + .7152 * g + .0722 * b; if (v > .8 && (r > .98) + (g > .98) + (b > .98) > 1) hi++; if (v < .025) lo++; }
    y.sort(); const H = new Uint32Array(256); for (const v of y) H[Math.min(255, v * 255.999 | 0)]++; const q = t => y[Math.min(n - 1, n * t | 0)]; return { u: histRead(H).u, hi: hi / n * 100, lo: lo / n * 100, mid: q(.5), q90: q(.9), q97: q(.97), split: q(.8) - q(.2) };
  };
  const m = see(s0), dark = clamp((.3 - m.mid) / .2);
  if (m.hi >= .4) { if (typeof drMap !== "undefined" && drMap && s0.dr !== undefined && (s0.dr == null ? drAuto(drMap) : s0.dr) < 85) { const t = Math.min(90, Math.round(50 + m.hi * 8)); s0.dr = Math.max(s0.dr == null ? drAuto(drMap) : s0.dr, t); } d.highlights = -Math.min(60, 18 + m.hi * 9); d.whites = -Math.min(30, m.hi * 4); } else if (m.q90 < .72) d.whites = Math.min(20, (.8 - m.q90) * 120);
  if (m.lo > 1.5) { d.shadows = 12 + m.lo * 2.5; if (m.lo > 8) d.blacks = m.lo * .6; }
  if (m.hi >= .4 && m.lo > 1.5) d.contrast = -6;
  if (m.hi >= .4 && m.mid < .32) d.exposure = Math.min(.35, (.4 - m.mid) * 1.5);
  if (m.u > .05) { d.shadows = Math.max(d.shadows || 0, 16 * m.u); d.highlights = Math.min(d.highlights || 0, -18 * m.u); }      // hai đầu dồn, giữa lõm: mở Vùng tối và hạ Vùng sáng đúng phần đang dồn
  if (m.mid < .2) {                      // ảnh thiếu sáng: nâng phơi sáng tới khi vùng sáng hết chỗ, phần còn lại mở vùng tối
    d.exposure = Math.max(d.exposure || 0, Math.min(.8, Math.max(.1, Math.log2(.9 / Math.max(.05, m.q97)) * 1.6), Math.log2(.24 / Math.max(.03, m.mid)) * .6));
    d.shadows = Math.max(d.shadows || 0, 38); d.blacks = Math.max(d.blacks || 0, 8); d.highlights = Math.min(d.highlights || 0, -30); d.contrast = -8; d.vibrance = -6;
  }
  if (d.shadows) d.shadows = Math.min(d.shadows, 18 + 24 * dark); if (d.blacks) d.blacks = Math.min(d.blacks, 5 * dark);
  for (const k in d) if (Math.abs(d[k] *= amt) < .02) delete d[k];
  if (!Object.keys(d).length) return d;
  // mặt (không có mặt thì giữa ảnh) đủ sáng là dừng
  const key = s => S1 ? face(s) : ktSee(smartRender(P, gfinal(s))).q(.5), k0 = key(s0), lit = k0 + clamp((.78 - k0) * .62, .005, .18);
  if (S1) for (let i = 0; i < 24 && key(at()) > lit; i++) { if (d.exposure > 0) d.exposure = Math.max(0, d.exposure - .08); else if (d.whites > 4) d.whites -= 5; else if (d.shadows > 4) d.shadows -= 5; else break; }
  // cứu vùng cháy không được làm mặt hay giữa ảnh tối đi: bù chút phơi sáng, chưa đủ thì bớt cứu
  if (d.highlights < 0) {
    const h = d.highlights, w = Math.min(0, d.whites || 0), e = d.exposure || 0, cap = Math.max(1, m.hi);
    find: for (const t of [1, .8, .6, .45, .3, .15, 0]) for (let i = 0; i < 6; i++) {
      d.highlights = h * t; if (w) d.whites = w * t; d.exposure = e + i * .05; const s = at(), r = see(s);
      if (r.hi > cap) break; if (key(s) >= k0 - .004 && r.split >= m.split * .95) break find; if (!t && i > 4) d.exposure = e;
    }
  }
  // vẫn cháy thì kéo đỉnh xuống từng nấc; ảnh không được bệt: độ tách sáng tối còn ít nhất 95%
  for (let i = 0; i < 5 && see(at()).hi > 1; i++) d.whites = (d.whites || 0) - 9;
  const top = Math.max(1, see(at()).hi); let now = see(at()).split;
  if (dark < 1) for (const [k, back] of [["contrast", 1], ["whites", 1], ["shadows", .7 * (1 - dark)]]) {
    const all = d[k]; if (now >= m.split * .95 || !(k === "shadows" ? all > 0 : all < 0)) continue;
    for (let i = 1; i < 5; i++) { const was = d[k]; d[k] = all * (1 - back * i / 4); const r = see(at()); if (r.hi > top || r.split <= now) { d[k] = was; break; } now = r.split; if (now >= m.split * .95) break; }
  }
  for (const k in d) if (Math.abs(d[k]) < .02) delete d[k]; return d;
}
/// Đi t phần đường từ s0 tới s (chỉ các thanh, không đụng bộ lọc hay kỹ thuật).
function lmix(s0, s, t) {
  const o = copy(s), m = (a, b) => a + (b - a) * t; for (const k of SCALARS) o.u[k] = m(s0.u[k], s.u[k]); for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) o.u.hsl[i][j] = m(s0.u.hsl[i][j], s.u.hsl[i][j]);
  for (const k of ["gs", "gm", "gh"]) o.u[k] = [s.u[k][0], m(s0.u[k][1], s.u[k][1])]; return o;
}
/// Trả về [bản chỉnh, lời đáp, việc cần làm]. Không hiểu thì nói rõ làm được gì, không đoán bừa.
const LKT = {
  sach: ["màu sạch", "sạch màu", "làm sạch màu", "hết bẩn màu", "màu bị bẩn", "trời xám vàng", "cỏ ngả nâu", "clean color", "clean colour", "clean sky", "muddy color", "muddy colour"],
  ruc: ["dịu màu", "bớt rực rỡ", "bớt rực", "giảm rực", "giảm màu rực", "đỡ rực", "hết rực", "trị rực", "trị màu rực", "khử rực", "khử màu rực", "quá rực", "rực rỡ quá", "rực quá", "bị rực", "sặc sỡ", "calm color", "calm colour", "calmer color", "calmer colour", "less vivid", "too vivid"],
  han: ["hàn ấm", "hàn quốc", "kiểu hàn", "phong cách hàn", "style hàn", "korean warm", "korean style", "korean"],
  hong: ["trắng hồng", "da hồng", "kiểu ảnh cưới", "ảnh cưới", "bright rosy", "rosy skin", "wedding style"],
};
const LBAD = ["quá rực", "rực rỡ quá", "rực quá", "bị rực", "sặc sỡ", "too vivid"], LSOFT = ["nhẹ nhàng", "nhẹ", "hơi", "một chút", "chút xíu", "chút", "một tí", "một ít", "vừa phải", "vừa thôi", "vừa vừa", "tí xíu", "xíu", "tí", "slightly", "a bit", "a little"], lsoft = q => q.plain ? LSOFT.filter(w => w !== "nhẹ" && w !== "tí") : LSOFT;      // LBAD tả lỗi: "đừng quá rực" cũng là muốn dịu xuống
// lời đứng sát trước tên kỹ thuật: tắt, phủ định, bớt, tăng; LDO là động từ (nói rõ là muốn dùng), LFILL là lời đệm bỏ qua được
const LOFF = ["bỏ", "tắt", "gỡ", "xoá", "huỷ", "ngừng", "thôi", "remove", "turn off", "disable", "stop", "delete", "hoàn tác", "undo", "ngưng", "dừng", "dẹp", "ẩn", "cancel", "hide", "thay vì", "thay cho", "instead of", "rather than", "no more", "no longer", "trước khi", "before"], loff = q => q.plain ? LOFF.filter(w => !["dừng", "dẹp", "ẩn"].includes(w)) : LOFF, LNOT = ["chưa cần", "chưa nên", "chưa muốn", "không", "đừng", "khỏi", "chớ", "ko", "hông", "k", "not", "don't", "dont", "without", "never", "no"], lnot = q => q.plain ? LNOT.filter(w => w !== "chớ" && w !== "hông") : LNOT;      // không dấu thì "cho" là "cho", "hong" là "hồng"
const LLESS = ["bớt", "giảm", "hạ", "less", "reduce", "turn down", "tone down", "too much", "not too", "not so", "too"], LMORE = ["tăng", "thêm", "chưa đủ", "không đủ", "more", "increase", "turn up"], LDO = ["chuyển sang", "đổi sang", "chuyển qua", "đổi qua", "chuyển thành", "đổi thành", "switch to", "change to", "turn into", "làm", "dùng", "áp", "áp dụng", "sử dụng", "bật", "chọn", "lấy", "cho", "để", "giữ", "use", "using", "apply", "make", "add", "enable", "turn on", "keep", "want"];
const LFILL = [...LDO, "kỹ thuật", "kĩ thuật", "phong cách", "phải", "cần", "muốn", "nên", "thích", "có", "lại", "theo", "kiểu", "cái", "nút", "lớp", "phần", "chế độ", "hiệu ứng", "bộ lọc", "màu", "tông", "hết", "luôn", "giúp", "giùm", "dùm", "hộ", "của", "mức", "độ đậm", "độ mạnh", "độ", "mình", "cả", "the", "any", "need", "like", "it", "a", "this", "that"];
const LNO = "không|ko|chẳng|don't|dont|do not|never", LAUX = "(?:bao giờ|được|có|cần|phải|nên|tự|ever)", lmid = more => "(?:\\s+(?:ảnh|hình|tấm|bức|cái|nó|cả|hết|của|tôi|mình|em|cho|màu|tông|da|trông|nhìn|sang|qua|thành|theo|về|kiểu|giống|phong cách|the|my|photo|picture|image|look|into|to" + more + "))*", LMID = lmid("|này|đó|this|that|it");
// tên phần sáng, màu: con số hay "một chút" đứng cạnh là của nó, không phải của kỹ thuật; không dấu thì "toi", "sang" thường là "tôi", "sang"
const ltone = q => "(?:" + (q.plain ? "sáng|tối(?=\\s+(?:quá|lại|hơn|đi|xuống|bớt))" : "sáng|tối|đỏ|mờ") + "|tương phản|ấm|lạnh|nét|mịn|hạt|bão hoà|bóng|tươi|vàng|hồng|xanh|bright(?:er|ness)?|dark(?:er)?|warm(?:er|th)?|cool(?:er)?|sharp(?:er)?|exposure|contrast|shadows?|highlights?|saturation)", lto = (q, s) => q.plain ? s.replace(/(^|\s)(doi|chuyen) sang(?=\s|$)/g, "$1$2 -") : s;      // không dùng lookbehind: Safari trước 16.4 không đọc được
/// Lời còn lại chỉ là tiếng đệm ("giúp mình nhé") thì coi như không còn ý nào khác.
const LPART = new Set("va roi nhung ma thi and then but or nhe nha di giup gium dum ho minh cho toi em ban please the this that photo picture image anh nay lam nua luon thoi len xuong lai a i it to style effect with in of on voi theo kieu nhi oi duoc khong ko no can the co dau xau qua ky ghe do turn make could you want just hay hoac cung ca go".split(" "));
// chữ có dấu thì phải đúng dấu ("tối quá" không phải tiếng đệm "tôi"); gõ không dấu thì "toi qua", "do qua", "it lai" là tối, đỏ, ít
const LMARK = new Set("và rồi nhưng mà thì nhé nhẹ đi giúp giùm dùm hộ mình tôi tới bạn ảnh này làm nữa luôn thôi lên xuống lại với kiểu nhỉ ơi ạ à á được không nó cần thể thế có đâu xấu quá kỳ kì ghê đó hoặc cũng cùng cả".split(" ")), LDARK = { test: x => { const r = /(^|[^\p{L}])(?:toi|do|it) (?:qua|lai|di|xuong|hon|bot)(?!\p{L})/gu; for (let m; (m = r.exec(x));) { const a = x.slice(0, m.index + m[1].length); if (!/(?:giup|gium) $/.test(a) && !(/cho $/.test(a) && !/lam cho $/.test(a))) return true; } return false; } };
const lbare = s => { const x = s.toLowerCase().normalize("NFC"); return !LDARK.test(x) && x.split(/[^\p{L}\p{N}]+/u).every(w => !w || (lfold(w) === w ? LPART : LMARK).has(w)); };
/// Phần lời chưa hiểu, để nói lại cho người dùng; chỉ lẻ một tiếng lạ thì bỏ qua.
const lodd = s => { const x = s.replace(/[\s,;.!?]+/g, " ").trim(), j = "(?:và|va|rồi|roi|nhưng|nhung|and|then|but)"; if (x.split(" ").filter(w => !lbare(w)).length < 2) return ""; const y = x.replace(new RegExp("^(?:" + j + " )+|(?: " + j + ")+$", "g"), ""); return y.length > 60 ? y.slice(0, 58).trimEnd() + "…" : y; };
/// Câu hỏi thì trả lời, không chỉnh ảnh: "vì sao…", "có nên… không?", "is it too vivid?". "Làm ảnh có khối được không" là câu nhờ.
const lwhy = q => q.any(["vì sao", "tại sao", "là gì", "giải thích", "thế nào", "phân tích", "why", "explain", "what is"]) || /^(is|are|does|should|was) (it|this|that|the|there|these|those|my|i|we)\s/.test(q.t)
  || !/(^|\s)(được|duoc|đc|dc)\s+(không|khong|ko|k)[\s?.!]*$|(^|\s)(có thể|co the)\s/.test(q.t) && (q.plain ? /(^|\s)co\s[^,.;!]*\skhong\s*\??\s*$/ : /(^|\s)có\s[^,.;!]*\skhông\s*\??\s*$/).test(q.t);
/// Bỏ các cụm trong `l` ra khỏi lời.
const lwipe = (s, l, q) => { for (const y of l) for (let n; (n = Ask(s, q.plain).first([y])) >= 0;) s = s.slice(0, n) + " " + s.slice(n + q.f(y).length); return s; };
/// Tách hai kỹ thuật từ clip ra khỏi câu: { on: { tên: độ mạnh, 0 là tắt }, rest: phần lời còn lại, less: xin "bớt rực", kept: có câu dặn giữ nguyên }. `cur`: kỹ thuật đang bật.
function lkt(ask, cur = {}) {
  const q = Ask(ask), on = {}, seen = {}, hits = [], cuts = [], R = s => new RegExp(q.f(s), "u"), ends = (w, l) => l.find(v => (" " + w).endsWith(" " + q.f(v))), drop = (w, v) => w.slice(0, w.length - q.f(v).length).trimEnd();
  let u = q.t, less = false, kept = false, prev = null; const keep = [];
  for (const k in LKT) for (const x of LKT[k]) for (let i; (i = Ask(u, q.plain).first([x])) >= 0;) { const j = i + q.f(x).length; hits.push({ k, x, i, j }); u = u.slice(0, i) + "\u0001".repeat(j - i) + u.slice(j); }
  const seps = [...u.matchAll(/[,;.!?\n]|(?:^|\s)(?:và|va|rồi|roi|nhưng|nhung|and|then|but)(?=\s)/gu)].map(m => [m.index, m.index + m[0].length]);
  for (const h of hits.sort((x, y) => x.i - y.i)) {
    let a = 0, b = u.length; for (const [p, e] of seps) if (e <= h.i) a = e; else if (p >= h.j) { b = p; const c = (seps.find(s => s[0] >= e) || [u.length])[0], z = lwipe(u.slice(e, c), lsoft(q), q); if (z !== u.slice(e, c) && lbare(z)) b = c; break; }      // "hàn ấm, nhẹ thôi"
    const { k, x } = h, bad = LBAD.includes(x), eng = /^[a-z ]+$/.test(x), had = cur[k], v0 = had?.v ?? 1, not = lnot(q), fill = [...(q.plain && had ? [] : ["tất cả"]), ...LFILL].filter(w => !q.plain || w !== "độ"), TONE = ltone(q), softs = []; let w = u.slice(a, h.i).trimEnd(), to = h.j, sign = "", verb = false;
    for (let c = u.slice(a, b), l = lsoft(q), k = 0; k < l.length; k++) for (let n; (n = Ask(c, q.plain).first([l[k]])) >= 0;) {      // "hàn ấm sáng hơn chút", "hàn ấm hơi tối": lời nhẹ của phần sáng
      const p = a + n, e = p + q.f(l[k]).length; c = c.slice(0, n) + "\u0001".repeat(e - p) + c.slice(e - a);
      if (!R("(?:^|\\s)" + TONE + "(?=\\s|$)").test(lto(q, p < h.i ? u.slice(e, h.i) : u.slice(h.j, p))) && !R("(?:^|\\s)" + TONE + "(?:\\s+(?:hơn|lên|lại|đi|xuống|thêm|nữa))*\\s*$").test(lto(q, u.slice(a, p))) && !(["hơi", "slightly", "a bit", "a little"].includes(l[k]) && R("^\\s+" + TONE + "(?=\\s|$|[,;.!?])").test(u.slice(e)))) softs.push([p, e]);
    }
    const soft = softs.length > 0;
    const half = q.plain ? "một\\s+nửa|half" : "(?:một\\s+)?nửa|half"; let pc = R("^\\s*((?:(?:giảm|bớt|hạ|tăng|nâng|thêm|đi|ở|mức|khoảng|tầm|cỡ|chừng|còn|xuống|lên|tới|đến|về|sang|thành|at|to)\\s+)*)(?:(\\d{1,3})\\s*(?:%|phần trăm|percent)|(\\d{2,3})(?=\\s*(?:$|[,;.!?\n]))|" + half + ")").exec(u.slice(h.j)), pre = pc && ((pc[2] = pc[2] || pc[3]), pc[1]), way = pre && R("(?:ở|mức|còn|xuống|lên|tới|đến|về|sang|thành|at|to)\\s").test(pre), pn = pc && h.j + pc[0].length, pv = !pre ? "" : R("(?:^|\\s)(?:giảm|bớt|hạ)\\s").test(pre) ? "less" : R("(?:^|\\s)(?:tăng|nâng)\\s").test(pre) ? "more" : "";      // "hàn ấm 50%", "giảm hàn ấm xuống 30%", "50% hàn ấm"
    if (!pc && (pc = R("(?:^|\\s)()(?:(\\d{1,3})\\s*(?:%|phần trăm|percent)|" + half + ")$").exec(w))) { const z = w.slice(0, pc.index).trimEnd(); if (R("(?:^|\\s)" + TONE + "$").test(lto(q, z))) pc = null; else w = z; }
    if (!bad) {      // "đổi hàn ấm sang dịu màu", "dùng dịu màu thay hàn ấm": cái bị thay thì tắt; "đừng đổi hàn ấm", "đừng làm mất hàn ấm": giữ nguyên
      const sw = R("^\\s+(?:bằng|sang|qua|thành|with|by|to|into)\\s+(?:[^\\s,;.!?\u0001]+\\s+){0,2}(?=\u0001)").exec(u.slice(h.j)), cut = m => { w = w.slice(0, m.index).trimEnd(); if (sw) { to = h.j + sw[0].length; h.swap = true; h.far = sign === "keep" ? to : 0; } }; let m;
      if (prev && prev.far && prev.far === h.i) sign = "keep";
      else if ((had || sw) && (m = R("(?:^|\\s)(?:đừng|không|ko|khỏi|chớ|don't|dont|do not|never)(?:\\s+(?:" + LAUX + "|làm|cho|để))*\\s+(?:mất|đổi|thay|thay đổi|chuyển|động|đụng|chạm|touch|change|switch|replace|lose)(?:\\s+(?:vào|tới|đến|từ|cái|lớp|phần|màu|kiểu|the|my|from))*$").exec(w))) { sign = "keep"; cut(m); }
      else if ((m = R(sw ? "(?:^|\\s)(?:thay|(?:đổi|chuyển|replace|change|switch)(?:\\s+(?:từ|from))?)(?:\\s+(?:cái|lớp|phần|màu|kiểu|tông|the|my))*$" : "\u0001\\s+thay$").exec(w))) { sign = "off"; if (!sw) m.index++; cut(m); }
    }
    for (let n = 0; n < 7 && !sign; n++) {
      const o = [[loff(q), "off"], [LLESS, "less"], [LMORE, "more"]].map(([l, s]) => [ends(w, l), s]).find(o => o[0] && !(o[0] === "gỡ" && q.plain && eng) && !(o[0] === "thôi" && (!had || ends(drop(w, o[0]), lsoft(q)))) && !(["trước khi", "before"].includes(o[0]) && !(had && (!drop(w, o[0]) || ends(drop(w, o[0]), ["về", "lại", "như", "lúc", "hồi", "ảnh", "to"])))));      // "go korean" không phải "gỡ"
      if (o) {      // "đừng tắt", "không cần bỏ": giữ nguyên
        let z = drop(w, o[0]), no; for (let g = 0, y; g < 4 && !(no = ends(z, not)) && (y = ends(z, fill)); g++) z = drop(z, y);
        sign = !no ? o[1] : o[0].startsWith("too") ? "less" : "keep"; w = no ? drop(z, no) : drop(w, o[0]); break;
      }
      const no = ends(w, not); if (no && !(no === "no" && !eng) && !(no === "đừng" && q.plain && !verb && !(had && R("^\\s+nữa(?=\\s|$|[,;.!?])").test(u.slice(h.j))))) { sign = "off"; w = drop(w, no); break; }      // không dấu thì "dung" đứng một mình là "dùng", "lam cho no" là "nó"
      const y = ends(w, fill); if (y) { if (LDO.includes(y)) verb = true; w = drop(w, y); continue; }
      const m = ends(w, lsoft(q)), z = m && drop(w, m); if (!m || !ends(z, LLESS) && !ends(z, LMORE)) break; w = z;      // "tăng nhẹ", "giảm một chút"
    }
    // lời phủ định đứng xa tên: "đừng chỉnh kiểu hàn", "không được dùng hàn ấm", "don't make the photo korean"
    if (!sign && !bad) { const m = R("(?:^|\\s)(?:" + (q.plain ? "" : "đừng|chớ|") + LNO + ")(?:\\s+" + LAUX + ")*$" + (verb ? "" : "|(?:^|\\s)(?:đừng|" + LNO + ")\\s+(?:" + LAUX + "\\s+)*(?:(?:(?:thích|muốn|want|like)\\s+(?:to\\s+)?)?(?:(?:chỉnh|làm|xài|áp|bật|cho|để|biến|make|go|turn|use|apply)" + LMID + "|(?:đổi|chuyển|change|switch)" + LMID + "\\s+(?:sang|qua|thành|theo|về|to|into)" + LMID + ")|(?:thích|muốn|want|like)" + lmid("") + ")$")).exec(w); if (m) { sign = "off"; w = w.slice(0, m.index).trimEnd(); } }
    if (bad || /^(bớt|giảm|đỡ|hết|khử|trị|less)/.test(x)) sign = sign && !bad ? sign : had ? "more" : "";      // cụm tả lỗi: "đừng quá rực" cũng là muốn dịu xuống; đang dịu mà vẫn rực thì dịu thêm
    else if (!sign) {
      const s = u.slice(h.j), HOI = had ? "hơi\\s+" : "(?!)", END = "(?=\\s*(?:$|[,;.!?\n])|\\s+(?:và|rồi|nhưng|and|then|but)\\s)", PART = "(?:\\s+(?:nó|đi|nhé|nha|luôn|giúp|giùm|dùm|hộ|hết|mình|em|tôi|cho|đâu|nữa|please))*", OFF = "(?:tắt|bỏ|gỡ|xoá|huỷ|off)", hit = r => { const m = R(r).exec(s); if (m) to = h.j + m[0].length; return !!m; };
      if (hit("^\\s*[,;]?\\s*(?:thì\\s+)?(?:đừng|không|ko|khỏi)\\s+(?:cần\\s+|phải\\s+|có\\s+)*" + OFF + PART + END)) sign = "keep";
      else if (hit("^\\s*[,;]?\\s*(?:thì\\s+)?" + OFF + PART + END) || hit("^(?:\\s+(?!(?:và|rồi|nhưng|mà|and|then|but)\\s)[^\\s,;.!?\u0001]+){1,5}\\s*[,;]?\\s*(?:(?:thì|nên|thôi)\\s+)?(?:(?:tắt|bỏ|gỡ|xoá|huỷ)\\s+(?:nó\\s+)?(?:đi|luôn)|(?:remove|undo)\\s+it|turn\\s+it\\s+off)" + PART + END) || hit("^\\s*(?:thì\\s+(?:không|khỏi|đừng)|(?:thì\\s+)?(?:không|khỏi|đừng|ko)(?:\\s+(?:cần|muốn|dùng|làm|thích))+)" + PART + END)) sign = "off";
      else if (hit("^\\s*(?:(?:bớt|giảm|nhẹ|ít|yếu)\\s+(?:lại|đi|xuống|hơn|bớt)|(?:bớt|giảm)" + END + "|(?:hơi\\s+|bị\\s+)?(?:quá\\s+(?:mạnh|đậm|gắt|nhiều|lố|tay)|(?:mạnh|đậm|gắt|nhiều|lố)\\s+quá|quá" + END + ")|" + HOI + "(?:mạnh|đậm|gắt|nhiều|lố)|[,;]?\\s*(?:(?:nhưng|mà|but)\\s+)?(?:đừng|không|ko|not|don't|dont)\\s+(?:(?:có|cần|làm|để|be)\\s+)*(?:quá\\s+(?:tay|đà|mức|trớn)|(?:(?:quá|too|so)\\s+)?(?:mạnh|đậm|gắt|nhiều|lố|strong|much|heavy)(?:\\s+(?:quá|lắm))?)" + END + "|(?:is\\s+)?too\\s+(?:strong|much|heavy)|(?:a\\s+(?:bit|little)\\s+|slightly\\s+)?less" + END + ")" + PART)) sign = "less";
      else if (had && (q.plain || !ends(w, ["ít"])) && hit("^\\s*(?:hơn|lên|thêm)(?:\\s+(?:nữa|thêm|(?:một\\s+)?(?:chút|tí|xíu|ít)))*" + PART + END) || had && !(prev && prev.sign) && hit("^\\s*nữa" + PART + END) || hit("^\\s*(?:(?:hơi\\s+)?(?:nhẹ|yếu|nhạt|ít)\\s+quá|" + HOI + "(?:nhẹ|yếu|nhạt|ít)|(?:(?:thật|rất)\\s+)?(?:mạnh|đậm|rõ|nhiều)" + END + "|(?:chưa\\s+(?:mạnh|đậm|nhiều)|(?:chưa|không|ko)\\s+(?:đủ|rõ)(?:\\s+(?:mạnh|đậm|rõ))?)(?:\\s+lắm)?" + END + "|not\\s+(?:strong\\s+)?enough|(?:is\\s+)?too\\s+(?:weak|subtle|faint)|(?:mạnh|đậm|rõ|nhiều|tăng|thêm)(?:\\s+(?:hơn|lên|nữa|thêm))?\\s+(?:một\\s+)?(?:chút|tí|xíu)|(?:mạnh|đậm|rõ|nhiều)\\s+(?:hơn|lên|nữa)|(?:a\\s+(?:bit|little)\\s+|slightly\\s+)?(?:more|stronger)" + END + "|(?:tăng|thêm)" + END + ")" + PART)) sign = "more";
      else if (prev && prev.sign && !soft && !verb && R("^" + PART + END).test(s)) {      // "bỏ dịu màu và hàn ấm": lời tắt tính cho cả hai
        const gap = u.slice(prev.j, h.i), join = R("(?:^|\\s)(?:và|với|cùng|cả|lẫn|hay|hoặc|and|or|nor|with|plus)(?=\\s)|[&+/]").test(gap);
        if (R("^(?:[\\s,&+/]|và|với|cùng|cả|lẫn|hay|hoặc|and|or|nor|with|plus|kỹ thuật|phong cách|kiểu|cái|nút|lớp|phần|chế độ|hiệu ứng|the)*$").test(gap) && (had || join && k !== "ruc")) sign = prev.sign;      // "dịu màu" cũng là lời nhờ: chưa bật thì hiểu là làm dịu màu
      }
    }
    // "đừng làm hàn ấm quá đậm": bớt chứ không tắt
    if (sign === "off" && !bad && !Ask(u.slice(a, h.i), q.plain).any(loff(q))) { const m = R("^\\s*(?:quá\\s+(?:mạnh|đậm|gắt|nhiều|lố|tay|mức|đà)|(?:mạnh|đậm|gắt|nhiều|lố)\\s+quá|too\\s+(?:strong|much|heavy)|(?:(?:mạnh|đậm|gắt|nhiều|lố|rõ)(?:\\s+lắm)?|quá)(?:\\s+(?:nó|nhé|nha|luôn|giúp|giùm|mình|em|tôi|cho|nữa|đấy|please))*(?=\\s*(?:$|[,;.!?\n])|\\s+(?:và|rồi|nhưng|and|then|but)\\s))").exec(u.slice(h.j)); if (m) { sign = "less"; to = h.j + m[0].length; } }
    if (pc && pv && !sign) sign = pv; if (pc && sign !== "off" && sign !== "keep") { if (pn) to = Math.max(to, pn); pc = pc[2] ? pc[2] / 100 : .5; if (!pc) sign = "off"; } else pc = null;
    h.sign = !h.swap && (sign === "off" || sign === "keep") ? sign : ""; prev = h; cuts.push([a + w.length, to]); if (/^(bớt|giảm|đỡ|less)/.test(x) && sign !== "off") less = true;
    cuts.push(...softs);
    if (!(sign || soft || verb) && seen[k]) continue; seen[k] = true;      // nhắc tên trống ("hàn ấm xấu quá, bỏ hàn ấm đi") không lấn câu nói rõ
    if (sign === "keep") { kept = true; keep.push(k); delete on[k]; } else on[k] = sign === "off" ? 0 : pc ? clamp(had && !way && sign === "less" ? v0 * (1 - pc) : had && !way && sign === "more" ? v0 * (1 + pc) : pc, .05, 1.5) : sign === "less" ? had ? Math.max(.15, v0 * (soft ? .8 : .6)) : .6 : sign === "more" ? had ? Math.min(1.5, v0 * (soft ? 1.2 : 1.4)) : 1 : soft ? had && on[k] !== 0 ? Math.max(.15, Math.min(.6, v0 * .6)) : .6 : had ? v0 : 1;
  }
  let rest = "", at = 0; for (const [p, e] of cuts.sort((x, y) => x[0] - y[0])) { if (p > at) rest += q.t.slice(at, p); if (e > at) { rest += " , "; at = e; } } rest += q.t.slice(at); return { on, rest, less, kept, keep, any: hits.length > 0 };
}
/// Bật, tắt, đổi độ mạnh hai kỹ thuật rồi đo lại. Trả về [bản chỉnh, lời đáp, ảnh vốn không rực].
function lktDo(s0, r) {
  const s = copy(s0), w = { ...s.u.kt }, ks = Object.keys(r.on); if (r.keep?.includes("sach") && w.sach?.auto) { w.sach = { ...w.sach }; delete w.sach.auto; }      // dặn giữ Màu sạch thì từ nay là của người dùng, bật tắt thứ khác không cuốn theo
  for (const k of ks) if (r.on[k]) { ktOne(w, k)[k] = { ...w[k], v: r.on[k] }; if (k === "sach") delete w.sach.auto; } else { delete w[k]; if (k === "match" && w.sach?.auto) delete w.sach; if (k === "sach" && w.match?.c) { w.match = { ...w.match }; delete w.match.c; } }
  const m = ks.length ? ktAgain(s, w) : s.u.kt || {}, mild = r.less && r.on.ruc && !m.ruc; return [s, ks.filter(k => !mild || k !== "ruc").map(k => r.on[k] ? L(KTS[k][m[k] ? 0 : 1]) + (m[k] && r.on[k] !== 1 ? " " + Math.round(r.on[k] * 100) + "%" : "") : L(KTS[k][0]) + ": " + L("Tắt")).join(" · "), mild, w];
}
function lrun(ask, s0, inner) {
  // hai kỹ thuật từ clip: làm xong mà lời còn ý khác ("dịu màu và sáng hơn") thì làm tiếp phần còn lại, rồi đo lại kỹ thuật trên ảnh đã chỉnh
  if (!inner && !lwhy(Ask(ask))) {
    const r = lkt(ask, s0.u.kt); if (r.any) {
      const [s, say, mild, w] = lktDo(s0, r), more = r.rest + (mild ? ", bớt màu" : ""), n = lbare(more) ? [s, "", [], false] : lrun(more, s, true); if (n[3] === false) { const x = lodd(more); return [s, (say ? say + "." : L("Đã giữ nguyên.")) + (x ? " " + L("Chưa hiểu") + ": “" + x + "”." : ""), []]; }
      if (n[0].u.kt && JSON.stringify(n[0].u) !== JSON.stringify(s.u)) ktAgain(n[0], w); return [n[0], (say ? say + " · " : "") + n[1], n[2]];      // xin "bớt rực" mà ảnh vốn không rực thì bớt màu nhẹ như lời
    }
  }
  const q = Ask(ask), said = [], notes = [], T = L; let s = copy(s0), did = false;
  if (q.any(["xoá", "xóa", "erase", "remove"]) && !q.any(["xoá hết chỉnh"])) return [s0, T("Xoá vật theo lời nói cần Gemini. Các phần chỉnh màu và ánh sáng vẫn làm được ngay."), []];
  for (const [w, d] of [[["hoàn tác", "undo"], { do: "undo" }], [["làm lại bước", "redo"], { do: "redo" }], [["về gốc", "reset", "xoá hết chỉnh"], { do: "original" }], [["lưu ảnh", "save photo"], { do: "save" }], [["so sánh", "compare"], { do: "compare" }], [["cắt vuông", "1:1"], { do: "crop", ratio: "1:1" }], [["4:5"], { do: "crop", ratio: "4:5" }], [["cắt dọc", "9:16"], { do: "crop", ratio: "9:16" }], [["chỉnh thẳng", "nắn thẳng", "làm thẳng", "xoay thẳng", "cho thẳng", "nắn phối cảnh", "phối cảnh", "bị nghiêng", "nghiêng", "chân trời lệch", "straighten", "upright", "perspective", "level the horizon"], { do: "upright" }]]) { const i = q.first(w); if (i >= 0 && !q.neg(i)) return [s0, T(d.do === "upright" ? "Đang tìm đường thẳng…" : "Xong"), [d]]; }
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
  for (const [w, o0, say, flaw, h] of LRULE) {
    let o = o0; const i = q.first(w); if (i < 0 || used.has(say) || say === "cân sáng tối" && q.neg(i)) continue; if (aimed && ["nâng sáng", "ấm hơn", "mát hơn", "trời xanh sâu hơn"].includes(say)) continue; if (used.has("nâng sáng, giữ vùng sáng") && ["nâng sáng", "lấy lại vùng sáng"].includes(say)) continue;
    if (say === "trời xanh sâu hơn" && sky < .08) { if (!used.has(say)) { used.add(say); did = true; said.push(T("không thấy trời xanh trong ảnh, giữ nguyên")); } continue; }
    if (say === "cân sáng tối") { o = lbal(s, amt); for (const k in o) o[k] /= amt; if (!Object.keys(o).length) { used.add(say); did = true; said.push(T("sáng tối đã cân, giữ nguyên")); continue; } }      // đo trên ảnh đang có, không cộng mức cố định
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
