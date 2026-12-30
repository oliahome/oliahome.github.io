// Gemini bằng khoá của chính người dùng: khoá nằm trên máy này, gọi thẳng Google, không qua máy chủ nào khác.
const G = {
  url: "https://generativelanguage.googleapis.com/v1beta/", base: ["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-2.5-flash"],
  get key() { return store.get("gk", ""); }, set key(v) { v ? store.set("gk", v) : localStorage.removeItem("fujix.gk"); for (const k of ["gmodels", "glim", "gmodel"]) localStorage.removeItem("fujix." + k); },
  day() { return new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" }); },          // Google đặt lại lượt ngày lúc 0:00 giờ California
  reset() { const [h, m] = new Date().toLocaleTimeString("en-GB", { timeZone: "America/Los_Angeles" }).split(":"); return 1440 - h * 60 - +m; },
  count() { const u = store.get("guse", {}), d = G.day(), o = { [d]: (u[d] || 0) + 1 }; for (const k in u) if (k !== d && k.slice(0, 7) === d.slice(0, 7)) o[k] = u[k]; store.set("guse", o); },
  used() { const u = store.get("guse", {}); return [u[G.day()] || 0, Object.values(u).reduce((a, b) => a + b, 0)]; },
  limit(m, min) { const l = store.get("glim", {}); l[m] = Date.now() + min * 6e4; store.set("glim", l); }, limited(m) { return (store.get("glim", {})[m] || 0) > Date.now(); },
  handle429(j, m) {
    let day = false, zero = false, s = 60; for (const d of j?.error?.details || []) { for (const v of d.violations || []) { if (/PerDay/.test(v.quotaId || "")) day = true; if (+v.quotaValue === 0) zero = true; } if (d.retryDelay) s = parseFloat(d.retryDelay) || 60; }
    G.limit(m, zero ? 30 : day ? G.reset() : s / 60); return day;
  },
  async call(path, body, ms = 45000) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
    try { const r = await fetch(G.url + path, { method: body ? "POST" : "GET", headers: { "x-goog-api-key": G.key, ...(body ? { "content-type": "application/json" } : {}) }, body: body && JSON.stringify(body), signal: c.signal, referrerPolicy: "no-referrer" }); return [r.status, await r.json().catch(() => null)]; }
    catch (e) { return [c.signal.aborted ? 504 : 0, null]; } finally { clearTimeout(t); }
  },
  async models(force) {
    const c = store.get("gmodels"); if (!force && c && Date.now() - c.t < 864e5) return c.m; const [s, j] = await G.call("models?pageSize=200", null, 20000); if (s !== 200) return [];
    const bad = /tts|audio|live|embedding|aqa|learnlm|gemma|robotics|computer-use|veo|image/, ver = n => parseFloat(n.split("-")[1]) || 0, score = n => ver(n) * 100 - (/lite/.test(n) ? 30 : 0) - (/preview|exp/.test(n) ? 5 : 0);
    const m = (j?.models || []).filter(x => (x.supportedGenerationMethods || []).includes("generateContent")).map(x => x.name.replace("models/", "")).filter(n => /^gemini-/.test(n) && /flash/.test(n) && !bad.test(n)).sort((a, b) => score(b) - score(a)); if (m.length) store.set("gmodels", { t: Date.now(), m }); return m;
  },
  /// Hỏi Gemini, nhận JSON. Model hết lượt, quá tải hay bị ngừng thì tự sang model kế.
  async ask(text, jpgs) {
    if (!G.key) throw new Error(L("Chưa kết nối Gemini")); const tried = new Set(); let day = false, last = 0;
    let q = [store.get("gmodel"), ...G.base, ...await G.models()].filter(m => m && !G.limited(m)); if (!q.length) { const t = Math.min(...Object.values(store.get("glim", {}))) - Date.now(); throw new Error(G.wait(Math.max(1, Math.ceil(t / 6e4)))); }
    q = [...q.filter(m => !/lite/.test(m)), ...q.filter(m => /lite/.test(m))];
    while (q.length) {
      const m = q.shift(); if (tried.has(m)) continue; tried.add(m);
      const [s, j] = await G.call(`models/${m}:generateContent`, { contents: [{ parts: [{ text }, ...jpgs.map(d => ({ inline_data: { mime_type: "image/jpeg", data: d } }))] }], generationConfig: { responseMimeType: "application/json", temperature: .2 } }); last = s; const msg = j?.error?.message || "";
      if (s === 200) {
        G.count(); store.set("gmodel", m); const t = (j?.candidates || []).flatMap(c => c.content?.parts || []).filter(p => !p.thought).map(p => p.text || "").join("").replace(/```(json)?/g, "").trim();
        try { const o = JSON.parse(t); return Array.isArray(o) ? o.length === 1 && !o[0].label ? o[0] : { items: o } : o; } catch { throw new Error(L("Gemini trả lời không rõ, bạn thử lại")); }
      }
      if (s === 0) throw new Error(L("Không có mạng")); if (s === 401 || /API[ _]key/i.test(msg)) throw Object.assign(new Error(L("Khoá Gemini không hợp lệ")), { key: true });
      if (store.get("gmodel") === m) localStorage.removeItem("fujix.gmodel"); if (s === 429) day = G.handle429(j, m) || day; else if (s >= 500) G.limit(m, 5); else if (s === 403) G.limit(m, 360);
    }
    if (last === 429) throw new Error(G.wait(day ? G.reset() : 1)); throw new Error(last >= 500 ? L("Gemini đang quá tải, bạn thử lại sau ít phút") : `Gemini ${last}`);
  },
  wait: m => en ? `Out of Gemini requests. Try again in ${m >= 60 ? (m / 60 | 0) + " h " : ""}${m % 60} min.` : `Hết lượt Gemini, thử lại sau ${m >= 60 ? (m / 60 | 0) + " giờ " : ""}${m % 60} phút.`,
};

// ——— Gemini cầm thanh chỉnh: cùng tên thanh và khoảng an toàn với app ———
const GKEY = { exposure: [-1.5, 1.5, "phơi sáng EV"], contrast: [-50, 45, "tương phản"], highlights: [-80, 45, "vùng sáng"], shadows: [-50, 70, "vùng tối"], whites: [-50, 40, "trắng"], blacks: [-50, 40, "đen"], temp: [-60, 60, "+ấm/-lạnh"], tint: [-40, 40, "+hồng/-lục"], vibrance: [-60, 45, "tươi màu"], saturation: [-100, 30, "bão hoà"], mono: [0, 1, "đen trắng"], dehaze: [-25, 25, "khử mờ"], clarity: [-35, 25, "rõ nét"], texture: [-40, 30, "kết cấu; âm = da mịn"], sharpen: [0, 80, "làm nét"], noise: [0, 80, "giảm nhiễu"], glow: [0, 60, "toả sáng mềm"], vignette: [-60, 40, "âm = viền tối"], grain: [0, 70, "hạt phim"], fade: [0, 60, "nâng đen kiểu phim"], gradeBalance: [-100, 100, "cân bằng tách tông"], dr: [0, 100, "dải sáng (cứu vùng cháy từ cảm biến/bản đồ sáng)"] };
const GBAND = ["red", "orange", "yellow", "green", "aqua", "blue", "purple", "magenta"], GZONE = { shadowTone: "gs", midTone: "gm", highTone: "gh" }, r2 = v => Math.round(v * 100) / 100, num = v => { v = typeof v === "string" ? parseFloat(v) : v; return Number.isFinite(v) ? v : null; };
const gfinal = s => { let a = s.nu ? neutral() : s.u; const l = !s.nl && byId[s.look]; if (l) { const x = rxOf(l, s), b = lookA(l, x); a = add(scaled(b, s.str), a); const f = fixes[fkey(s)] ||= smartFix(P, b, x, lookA(l)); a = add(a, scaled(f, s.str)); } if (!s.nly && s.ly?.length) a = { ...a, ly: s.ly }; return a; };
function gnow(s) {
  const o = Object.keys(GKEY).filter(k => Math.abs(s.u[k]) > .004).map(k => `${k}=${r2(s.u[k])}`); s.u.hsl.forEach((h, i) => { if (h.some(v => v)) o.push(`hsl.${GBAND[i]}={hue:${r2(h[0])},sat:${r2(h[1])},lum:${r2(h[2])}}`); }); for (const k in GZONE) { const z = s.u[GZONE[k]]; if (z[1] > 0) o.push(`${k}={hue:${r2(z[0])},sat:${r2(z[1])}}`); }
  const l = byId[s.look]; const drTxt = typeof drMap !== "undefined" && drMap ? (s.dr == null ? `auto(${drAuto(drMap)})` : Math.round(s.dr)) : "off"; return `Dải sáng: ${drTxt}. Màu mẫu đang dùng: ${l ? l.n + (l.l ? " — " + l.l : "") : "không"}, mức ${r2(s.str)}. Thanh khác 0: ${o.join(", ") || "không có"}.`;
}
function gmeasure(s) {
  const o = smartRender(P, gfinal(s)), m = measure(o); let a = 0, b = 0, n = 0, k = 0, t = 0; for (let i = 0; i < o.length; i += 9) { const [l, x, y] = oklab(o[i], o[i + 1], o[i + 2]); t++; if (l > .3 && l < .96 && Math.hypot(x, y) < .06) { a += x; b += y; n++; } const h = Math.atan2(y, x) * 180 / Math.PI, c = Math.hypot(x, y); if (l > .35 && l < .92 && c > .03 && c < .16 && h > 25 && h < 85) k++; }
  return `sáng giữa ${m.mid.toFixed(2)}; sáng nhất (P99) ${m.p99.toFixed(2)}; cháy ${m.clipHi.toFixed(1)}%; đen chết ${m.clipLo.toFixed(1)}%; ám vùng xám a=${(n ? a / n : 0).toFixed(3)} (+hồng/-lục) b=${(n ? b / n : 0).toFixed(3)} (+vàng/-lam); độ đậm ${m.chroma.toFixed(3)}; điểm có sắc da ${(100 * k / t).toFixed(0)}%${typeof drStats === "function" ? (() => { const q = drStats(typeof drMap !== "undefined" ? drMap : null); return `; vùng cháy ${q.clipPct.toFixed(1)}%, cứu được ${q.recoverable.toFixed(1)}%, bản đồ cảm biến ${q.raw ? "có" : "không"}`; })() : ""}`;
}
const GRULE = `Cách chỉnh: ánh sáng trước (phơi sáng, tương phản, hạ highlights, nâng shadows, whites/blacks), rồi tới cân trắng, vibrance, từng dải màu, sau cùng mới clarity/dehaze và hạt.
- Không cháy: điểm sáng nhất dừng khoảng 0.94–0.96; muốn sáng hơn thì nâng shadows thay vì đẩy exposure khi đã có mảng trắng. Không nâng đen tới mức bệt.
- Màu sâu nhờ hạ độ sáng từng dải (hsl lum), không nhờ tăng saturation. Vibrance trước, saturation rất ít.
- Da người: trong, sắc cam đào, không hồng đỏ, không vàng xanh, không tái. Chỉnh da bằng hsl orange/red, không kéo nhiệt độ cả ảnh vì da.
- Trời xanh hơi ngả lơ, không tím; mây còn chi tiết; hoàng hôn giữ ấm nhưng không cam cháy; sương giữ lại chiều sâu.
- Ấm lạnh vừa đủ, vùng sáng gần trung tính, không phủ một lớp vàng hay xanh lên cả ảnh. Ánh đèn ấm thì giữ ấm. Ảnh đêm giữ đen chắc.`;
/// Cùng bài học màu Fuji với app (FujiLight.swift): số đo trên ảnh mẫu, quy luật đã đối chiếu chéo.
const GFUJI = `MÀU FUJI VÀ ÁNH SÁNG:
- Phim (độ đậm so với Provia): Classic Chrome 0.83, lam ngả ngọc, lá ngả vàng. Classic Neg 0.72, tối ngả lục, sáng hồng ấm, lá ngả ngọc. Nostalgic Neg 0.99, sáng vàng hổ phách. Reala Ace gần như Provia. Velvia 1.32, đen sâu, lam ngả tím, tránh da. Eterna 0.71, đen nâng, tương phản thấp. Astia 1.13, đỏ ngả cam, da mịn. Độ sáng giữa các phim gần như không khác nhau, đừng lấy tên phim làm lý do làm ảnh tối hay sáng.
- Trời xanh đậm, hoàng hôn, đèn vàng là ba cảnh mà cùng một màu mẫu cho kết quả lệch nhất: xem lại sau khi áp.
- Độ ấm còn lại = mired(ánh sáng) − mired(WB đặt) + Shift + màu phim, mired = 1000000/K. Đèn 3000K chụp WB 5500K rất ấm; bóng râm 7500K chụp 5500K lạnh. Shift R+ đỏ hồng, R− ngả ngọc, B+ lam, B− vàng. Cùng chiều thì cộng hưởng nên giảm một bên, ngược chiều thì triệt nhau.
- WB ghi trong tệp là số máy đặt, không phải màu của đèn: nhìn nguồn sáng và vật đáng lẽ trung tính.
- Trời mây, bóng râm làm tường và mây ngả lam rõ thì temp +8…+18, trừ khi ảnh cố ý lạnh. Đèn vàng chỉ khử một phần. Hoàng hôn giữ vàng, hạ highlights −45…−65 trước. Lá làm da ngả lục thì tint +5…+10.
- Ảnh tối có chủ ý: exposure +0.3…+0.6, shadows +30…+45, đen gần giữ nguyên. Trời sáng chiếm mảng lớn thì hạ highlights, whites trước rồi mới nâng phơi sáng.
- Không chồng nhiều bước cùng chiều: phim cá tính hoặc WB đã đổi nhiều thì temp, tint, vibrance thêm không quá 10.
- Công thức chỉ quyết định khoảng một nửa màu ảnh, nửa kia là cảnh và ánh sáng: áp xong phải nắn lại phơi sáng, WB và vùng sáng.
- Da thật: độ sáng Oklab 0.70–0.80, sắc 38–49°. Màu đậm nhất ở vùng giữa, hai đầu nhạt hơn thì ảnh trong.
THEO CHÍNH FUJIFILM (bài viết kỹ thuật trên fujifilm-x.com): tệp RAW chưa có màu phim, phim do chip trong máy áp; mỗi phim là một hệ màu riêng, từng màu chủ đạo được nắn riêng chứ không chỉ đậm hay nhạt đều. Velvia: màu theo trí nhớ, lam thêm chút magenta, lá đậm; cảnh vốn đã rực thì đổi sang Pro Neg Std hoặc Eterna. Astia: da mềm, vùng sáng không bay, vùng tối hơi cứng, màu vẫn tươi. Classic Chrome: ít đậm, rút magenta khỏi trời, nắn riêng đỏ và lục. Classic Neg (theo phim SUPERIA): mỗi màu một độ tương phản theo độ sáng, hợp ánh sáng phẳng, đẹp nhất khi dư sáng nhẹ. Pro Neg Std cho đèn studio, Pro Neg Hi cho người đang di chuyển. Eterna: dải rộng, lam ngả cyan. Color Chrome giữ chi tiết trong mảng đỏ, cam, vàng, lục rất đậm; FX Blue làm việc đó cho lam.
MỞ RAW FUJI (đo 34 cặp RAW + JPEG máy từ 12 đời máy, 15 cặp của X-E5): ảnh trong tệp đã đúng độ sáng và cân bằng trắng của máy; phim có sẵn đã được trừ ra khi áp màu khác. Khi áp màu vẫn tự cân trắng và canh sáng theo từng ảnh cho hợp màu phim (người dùng muốn vậy), nhưng không sửa công thức; phần DR, Highlight, Shift máy đã áp lúc chụp thì không cộng lần nữa.`;
const gschema = () => `Các mục (chỉ ghi mục cần đổi; số là giá trị ĐÍCH của thanh, không phải cộng thêm):
"set": {${Object.entries(GKEY).map(([k, v]) => `${k} ${v[0]}..${v[1]} (${v[2]})`).join(", ")}}
"hsl": {${GBAND.join("|")}: {"hue" -40..40, "sat" -70..40, "lum" -40..40}}
"shadowTone", "midTone", "highTone": {"hue" 0..360, "sat" 0..35} — tách tông kiểu phim`;
const glang = () => en ? "English" : "tiếng Việt";
const gprompt = (ask, s, past, ref) => `Bạn là chuyên gia hậu kỳ (Lightroom, giả lập phim Fujifilm) đang cầm các thanh chỉnh của một app ảnh. Ảnh 1 là ảnh đang hiện trên app.${ref ? " Ảnh 2 là ẢNH MẪU: khớp không khí màu và ánh sáng của nó (độ ấm lạnh, tương phản, độ đậm từng nhóm màu, tông vùng tối và vùng sáng) theo nguồn sáng của ảnh 1; không ép màu vật thể, được dùng hsl và tách tông mạnh tay hơn bình thường." : ""}
${past.length ? "Các yêu cầu trước: " + past.join(" | ") : ""}
YÊU CẦU: ${ask}
Đang có: ${gnow(s)}
Số đo: ${gmeasure(s)}.
Làm đủ tay để thấy rõ kết quả, nhưng ảnh phải trong trẻo: không cháy, không đục, không bệt. Chỉ đổi thứ liên quan đến yêu cầu.
${GRULE}
${GFUJI}
${LEARN.brief(ask)}
${store.get("gnote", []).length ? "Người dùng dặn nhớ: " + store.get("gnote", []).join("; ") : ""}
Trả về JSON:
"do": [lệnh app làm thay người dùng, theo thứ tự]; bỏ mục này nếu chỉ cần chỉnh màu. Yêu cầu chỉ là thao tác thì chỉ ghi "do" và "reply". Các lệnh: {"do":"crop","ratio":"original|1:1|4:5|3:4|2:3|9:16|3:2|4:3|16:9"}, {"do":"straighten","deg":-15..15}, {"do":"upright"} (nhà nghiêng, chân trời lệch, toà nhà chúm đầu, méo phối cảnh: app tự dò cạnh thẳng rồi nắn; dùng lệnh này thay vì đoán góc cho straighten), {"do":"rotate"}, {"do":"flip"}, {"do":"original"} (về ảnh gốc), {"do":"undo"}, {"do":"redo"}, {"do":"compare","on":true|false}, {"do":"favorite"} (lưu màu đang dùng vào Yêu thích), {"do":"save"} (mở màn lưu ảnh), {"do":"lang","to":"vi|en"}, {"do":"remember","text":"điều cần nhớ"}, {"do":"calm"} (màu quá rực, sặc sỡ, da đỏ gắt: app tự dịu màu gắt rồi cân lại sáng tối; đừng tự giảm bão hoà cả ảnh), {"do":"korean"} (kiểu Hàn Quốc: khử ám xanh lá, sáng thoáng, ấm nhẹ, đen mềm)
"remove": chỉ khi yêu cầu có XOÁ vật thì ghi lại riêng phần đó bằng lời, không thì "". App này không vẽ thêm vật, không thêm chữ, không chỉnh riêng từng vùng; nếu được yêu cầu thì nói thật trong "reply".
"look": số thứ tự màu mẫu trong danh sách dưới khi yêu cầu muốn một kiểu phim / phong cách (chọn giống nhất), -1 để bỏ màu mẫu, không có mục này = giữ nguyên
"look_strength": 0..1.3
${gschema()}
"reply": 1 đến 2 câu ${glang()} nói đã chỉnh gì và vì sao.
"hoc": (tuỳ chọn) 1 câu ${glang()} ≤160 ký tự rút ra từ ảnh này cho lần sau: cảnh nào, kéo thanh nào, bao nhiêu
Danh sách màu mẫu: ${LOOKS.map((l, i) => i + ":" + (l.e || l.n)).join("; ")}`;
const gcheck = (ask, s) => `Ảnh 1 là TRƯỚC, ảnh 2 là SAU khi bạn chỉnh theo yêu cầu: ${ask}
Thanh đang đặt: ${gnow(s)}
Số đo ảnh 2: ${gmeasure(s)}.
Nhìn kỹ ảnh 2: đã đúng yêu cầu chưa, da có tự nhiên không, có cháy / đục / bệt / ám / quá tay không?
${LEARN.sent?.text || ""}
Đạt rồi: trả {"ok": true}. Chưa đạt: trả {"ok": false, và chỉ những mục cần đổi, "reply": 1 câu ${glang()}}.
${gschema()}`;
/// Đổ câu trả lời của Gemini vào các thanh; mọi số đều kẹp trong khoảng.
function gapply(o, s0) {
  const s = copy(s0), put = (old, v, lo, hi) => Math.min(Math.max(hi, old), Math.max(Math.min(lo, old), v)), i = num(o.look);
  if (i != null) { if (i < 0) { s.look = ""; s.str = 1; } else if (LOOKS[i | 0] && LOOKS[i | 0].i !== s.look) { s.look = LOOKS[i | 0].i; s.str = 1; } } const t = num(o.look_strength); if (t != null) s.str = clamp(t, 0, 1.3);
  for (const k in GKEY) { if (k === "dr") { if (o.set?.dr === null || o.set?.dr === "auto") s.dr = null; else { const v = num(o.set?.dr); if (v != null) s.dr = clamp(v, 0, 100); } continue; } const v = num(o.set?.[k]); if (v != null) s.u[k] = put(s.u[k], v, GKEY[k][0], GKEY[k][1]); }
  GBAND.forEach((b, j) => { const h = o.hsl?.[b]; if (h) [["hue", -40, 40], ["sat", -70, 40], ["lum", -40, 40]].forEach(([k, lo, hi], c) => { const v = num(h[k]); if (v != null) s.u.hsl[j][c] = put(s.u.hsl[j][c], v, lo, hi); }); });
  for (const k in GZONE) { const z = o[k], u = s.u[GZONE[k]]; if (!z) continue; const h = num(z.hue), a = num(z.sat); if (h != null) u[0] = (h % 360 + 360) % 360; if (a != null) u[1] = put(u[1], a, 0, 35); } return s;
}
/// Chốt histogram: phần Gemini vừa thêm không được làm cháy hơn ảnh gốc.
function gguard(s, s0) {
  const same = ["exposure", "contrast", "highlights", "shadows", "whites", "blacks", "dehaze", "clarity"].every(k => Math.abs(s.u[k] - s0.u[k]) < .001) && s.look === s0.look && s.str === s0.str; if (same) return s;
  P.base ??= measure(P.src); const m0 = measure(smartRender(P, gfinal(s0))), top = Math.max(Math.max(P.base.clip, .3) + .3, m0.clip + .02), peak = Math.max(Math.max(P.base.p99, .93) + .01, m0.p99 + .002), hot = m0.hot + 1.5, o = copy(s);      // ảnh đang sáng hơn gốc thì không kéo tối lại
  for (let i = 0; i < 26; i++) { const m = measure(smartRender(P, gfinal(o))); if (m.clip <= top && m.p99 <= peak && m.hot <= hot) break; if (i < 3) o.u.whites -= 10; else if (i < 8) o.u.highlights -= 10; else o.u.exposure -= .12; } return o;
}
let ge = null; const b64 = c => c.toDataURL("image/jpeg", .9).split(",")[1];
function gsnap(s, long) {               // ảnh thu nhỏ đúng như đang hiện (đã cắt, đã chỉnh)
  const g = geo(), k = Math.min(1, long / Math.max(g.w, g.h)), c = canvas(Math.max(1, Math.round(g.w * k)), Math.max(1, Math.round(g.h * k))); paint(c.getContext("2d"), g, c.width / g.w, 0, 0); ge ??= new Engine(canvas(8, 8)); ge.drMap(typeof drMapUse !== "undefined" ? drMapUse : null); ge.source(c); ge.render(gfinal(s), { dr: typeof drAmtOf === "function" ? drAmtOf(s) : 0 }); const r = canvas(c.width, c.height); r.getContext("2d").drawImage(ge.cv, 0, 0); return b64(r);
}
function gchanges(a, b) {
  const o = [], N = Object.fromEntries(Object.values(SL).flat().map(x => [x[0], x[1]])); N.mono = "Đen trắng"; N.gradeBalance = "Tách tông"; if (a.look !== b.look) { const l = byId[b.look]; o.push(l ? (en && l.e || L(l.n)) : L("Gốc")); }
  if (a.dr !== b.dr) o.push(L("Dải sáng") + " " + (b.dr == null ? L("Tự động") : Math.round(b.dr))); for (const k in GKEY) if (k !== "dr" && Math.abs(a.u[k] - b.u[k]) > .009) o.push(L(N[k]) + " " + (b.u[k] > 0 ? "+" : "") + (k === "exposure" || k === "mono" ? r2(b.u[k]) : Math.round(b.u[k]))); b.u.hsl.forEach((h, i) => { if (String(h) !== String(a.u.hsl[i])) o.push(L(HN[i])); }); if (Object.values(GZONE).some(k => String(a.u[k]) !== String(b.u[k]))) o.push(L("Tách tông")); for (const k in KTS) if ((a.u.kt?.[k]?.v || 0) !== (b.u.kt?.[k]?.v || 0)) o.push(L(KTS[k][0])); return o.join(" · ");
}
/// Nhờ Gemini khoanh vật cần xoá trên ảnh gốc, rồi lấp ngay trên máy.
async function gerase(what, say) {
  say(L("Gemini đang tìm vật cần xoá…")); const k = Math.min(1, 1280 / Math.max(S.width, S.height)), c = canvas(Math.round(S.width * k), Math.round(S.height * k)), x = c.getContext("2d"), g = gen; x.imageSmoothingQuality = "high"; x.drawImage(S, 0, 0, c.width, c.height);
  const o = await G.ask(`Find everything in this photo that must be erased for this request: "${what}". Return JSON {"items":[...]} with at most 12 items. Coordinates are [y, x] integers 0-1000 relative to the full image.
For thin things (wires, cables, poles, cracks): {"label", "line": [[y,x], ...] following its centre from end to end with 2-12 points, "width": thickness 0-1000}. One item per wire.
For anything else: {"label", "box_2d": [ymin,xmin,ymax,xmax], "polygon": [[y,x], ...] a tight outline with 8-24 points that fully covers the object and its shadow or reflection}.
Only include what the request asks for. If nothing matches return {"items": []}.`, [b64(c)]); if (g !== gen) return 0;
  const pt = a => (Array.isArray(a) ? a : []).filter(p => Array.isArray(p) && num(p[0]) != null && num(p[1]) != null).map(p => [clamp(p[1] / 1000), clamp(p[0] / 1000)]), list = [];
  for (const i of (o.items || []).slice(0, 12)) { const l = pt(i.line), p = pt(i.polygon), b = i.box_2d; if (l.length > 1) list.push({ line: l, width: clamp((num(i.width) || 0) / 1000, 0, .05) }); else if (p.length > 2) list.push({ poly: p }); else if (Array.isArray(b) && b.length === 4) { const [y0, x0, y1, x1] = b.map(v => clamp(v / 1000)); list.push({ poly: Array.from({ length: 20 }, (_, n) => { const t = n * Math.PI / 10; return [(x0 + x1) / 2 + Math.cos(t) * (x1 - x0) / 2 * 1.08, (y0 + y1) / 2 + Math.sin(t) * (y1 - y0) / 2 * 1.08]; }) }); } }
  let cut = []; for (const it of list) {          // dây dài: chia đoạn ngắn để nét và nhẹ bộ nhớ
    if (!it.line) { cut.push(it); continue; } let cur = [it.line[0]]; for (let i = 1; i < it.line.length; i++) { const a = it.line[i - 1], b = it.line[i], N = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])) / .06)); for (let j = 1; j <= N; j++) { const p = [a[0] + (b[0] - a[0]) * j / N, a[1] + (b[1] - a[1]) * j / N]; cur.push(p); if (Math.abs(p[0] - cur[0][0]) > .22 || Math.abs(p[1] - cur[0][1]) > .22) { cut.push({ line: cur, width: it.width }); cur = [p]; } } } if (cur.length > 1) cut.push({ line: cur, width: it.width });
  }
  cut = cut.flatMap(q => cutWire(q, S)); let n = 0, done = 0; for (const it of cut) { say(L("Đang xoá") + ` ${++n}/${cut.length}…`); await new Promise(r => setTimeout(r, 30)); if (g !== gen) return 0; const q = await eraseAsync(S, it, cut).catch(e => (console.error(e), null)); if (g !== gen) return 0; if (q) { addPatch(q); done++; } }
  if (done) savePatches(); return done;
}
