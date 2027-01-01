// video.js: dựng video ngay trên màn sửa ảnh. Nạp sau cùng: bọc các hàm vẽ, lịch sử, lưu của trang ảnh; tắt đi thì trang ảnh y như cũ.
Object.assign(I, {
  vplay: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>', vpause: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3.200"/>',
  vcut: '<path d="M12 3v18"/><path d="M8 7H5.500A2.500 2.500 0 003 9.500v5A2.500 2.500 0 005.500 17H8M16 7h2.500A2.500 2.500 0 0121 9.500v5a2.500 2.500 0 01-2.500 2.500H16"/>',
  vdel: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7M10.500 10.500v5.500M13.500 10.500v5.500"/>', vadd: '<path d="M12 5v14M5 12h14"/>',
  vclip: '<circle cx="6.500" cy="6.500" r="2.500"/><circle cx="6.500" cy="17.500" r="2.500"/><path d="M8.600 8L20 18M8.600 16L20 6"/>', vspd: '<path d="M4.500 17.500a8.500 8.500 0 1115 0"/><path d="M12 14.500l4-5"/>',
  vfx: '<path d="M12 3.500l2.300 5.700 6.200.4-4.800 3.900 1.600 6-5.300-3.300-5.300 3.300 1.600-6-4.800-3.900 6.200-.4z"/>', vsnd: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 010 6M18 6.500a8 8 0 010 11"/>',
  vtxt: '<path d="M5 7.500V5h14v2.500M12 5v14M9 19h6"/>', vfrm: '<path d="M8 4H5.500A1.500 1.500 0 004 5.500V8M16 4h2.500A1.500 1.500 0 0120 5.500V8M8 20H5.500A1.500 1.500 0 014 18.500V16M16 20h2.500a1.500 1.500 0 001.500-1.500V16"/><rect x="8" y="8.500" width="8" height="7" rx="1"/>',
  vfilm: '<rect x="3.500" y="5" width="17" height="14" rx="2.500"/><path d="M8 5v14M16 5v14M3.500 9.700H8M3.500 14.300H8M16 9.700h4.500M16 14.300h4.500"/>', vdup: '<rect x="8" y="8" width="12" height="12" rx="2.500"/><path d="M16 5.500A1.500 1.500 0 0014.500 4h-9A1.500 1.500 0 004 5.500v9A1.500 1.500 0 005.500 16"/>',
  vrev: '<path d="M11 6l-7 6 7 6zM20 6l-7 6 7 6z"/>', vfrz: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9"/>', vbeat: '<path d="M3 12h3.500l2-6 4 12 3-9 1.500 3H21"/>', vin: '<path d="M6 4v16M20 12H10M13.500 8L10 12l3.500 4"/>', vout: '<path d="M18 4v16M4 12h10M10.500 8l3.500 4-3.500 4"/>',
  vleft: '<path d="M14.500 5.500L8 12l6.500 6.500"/>', vright: '<path d="M9.500 5.500L16 12l-6.500 6.500"/>', vmute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>', vall: '<rect x="3" y="8" width="5" height="8" rx="1.200"/><path d="M11 12h9M17 9l3 3-3 3"/>',
  vmat: '<circle cx="8.500" cy="12" r="4.500"/><circle cx="15.500" cy="12" r="4.500"/>', vsun: '<circle cx="12" cy="12" r="3.500"/><path d="M12 4.500v2M12 17.500v2M4.500 12h2M17.500 12h2M6.700 6.700l1.400 1.400M15.900 15.900l1.400 1.400M6.700 17.300l1.400-1.400M15.900 8.100l1.400-1.400"/>', vmus: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
});
Object.assign(EN, {
  "Phát": "Play", "Tạm dừng": "Pause", "Tách": "Split", "Thêm video": "Add video", "Đoạn": "Clip", "Tốc độ": "Speed", "Âm thanh": "Sound", "Chữ": "Text", "Khung": "Frame", "Video": "Video", "Video mới": "New video", "Dựng video": "Edit video",
  "Cả video": "Whole video", "Đoạn này": "This clip", "Cân sáng các đoạn": "Balance all clips", "Khớp màu các đoạn": "Match all clips", "Chép màu cho mọi đoạn": "Use this color everywhere", "Bỏ màu riêng": "Drop clip color",
  "Cắt đầu": "Trim start", "Cắt đuôi": "Trim end", "Nhân đôi": "Duplicate", "Chữ trắng": "White text", "Chữ đen": "Black text", "Chữ vàng kem": "Cream text", "Chữ cam đất": "Amber text", "Mặc định": "Default", "Bo tròn": "Rounded", "Có chân": "Serif", "Máy chữ": "Monospace", "Viết tay": "Handwritten", "Phát ngược": "Reverse", "Đứng hình": "Freeze", "Lên trước": "Move left", "Ra sau": "Move right", "Theo nhịp": "To beats", "Tắt tiếng": "Mute", "Bật tiếng": "Unmute", "Tiếng đoạn": "Clip volume", "Tiếng gốc": "Original", "Điểm đầu": "Start", "Điểm cuối": "End",
  "Kiểu nhanh chậm": "Speed curve", "Vùng từ": "Range from", "Vùng đến": "Range to", "Chuyển cảnh": "Transitions", "Mức": "Amount", "Nhịp": "Rate", "Thời gian": "Duration", "Cho mọi chỗ nối": "Use at every cut", "Đoạn đầu không có chỗ nối. Chọn đoạn sau để đặt chuyển cảnh.": "The first clip has no cut before it. Pick a later clip to set a transition.",
  "Thêm nhạc": "Add music", "Đổi nhạc": "Change music", "Bỏ nhạc": "Remove music", "Nhạc": "Music", "Bắt đầu từ": "Start at", "Chống bể tiếng": "Limiter", "Nhạc vào êm": "Fade in", "Nhạc ra êm": "Fade out", "Đang dò nhịp nhạc…": "Finding the beat…", "Chưa đọc được tệp nhạc này": "Couldn't read this music file",
  "Nhập chữ": "Enter text", "Chữ trên video": "Text on video", "Đậm": "Bold", "Nền chữ": "Box", "Cỡ chữ": "Size", "Vị trí": "Position", "Bỏ chữ": "Remove text", "Vàng kem": "Cream", "Cam đất": "Amber",
  "Vừa khung hình": "Fit", "Lấp đầy": "Fill", "Mờ đầu": "Fade in", "Mờ cuối": "Fade out", "Gốc": "Original", "Lưu video": "Save video", "Số hình mỗi giây": "Frames per second", "Cỡ video": "Video size", "Đang lưu video…": "Saving video…", "Đang đảo ngược…": "Reversing…", "Giữ màn hình mở tới khi xong.": "Keep the screen on until it finishes.", "Khoảng": "About", "hình/giây": "fps",
  "Đang mở video…": "Opening video…", "Không đọc được tệp này": "Couldn't read this file", "Trình duyệt này chưa mở được video. Bạn cập nhật Safari rồi thử lại nhé.": "This browser can't open video yet. Update Safari and try again.", "Máy này không giải được kiểu nén": "This device can't decode", "Tiếng của video này chưa đọc được trong web": "The sound of this video can't be read on the web yet",
  "Tiếp tục video đang làm": "Continue current video", "Chọn video mới": "Choose new videos", "Chưa lưu được video": "Couldn't save the video", "Đã dừng": "Stopped", "Thêm nhạc trước đã": "Add music first", "Chưa tách được ở đây": "Can't split here", "Chưa cắt theo nhịp được": "Couldn't cut to the beat", "Đã cân sáng": "Balanced", "Đã khớp màu": "Matched", "Cần ít nhất hai đoạn": "Needs at least two clips", "Đoạn quá ngắn": "The clip is too short",
  ". Bấm nút rồi chọn “Lưu video”.": ". Tap the button, then “Save Video”.", "Tải video về": "Download video", "Thông tin video": "Video info", "Độ dài": "Length", "Kiểu nén": "Format", "Tệp video": "File", "Cắt theo nhịp nhạc": "Cut to the beat", "Chuyển cảnh mượt": "Smooth transitions", "Tách ở đây": "Split here", "Gemini đang xem video…": "Gemini is looking at the video…", "Mở bảng chọn tệp bằng nút dấu cộng nhé.": "Use the plus button to pick the file.", "Dung lượng": "File size",
});
const VD = (() => {
  const RATE = 48000, zz = ms => new Promise(r => setTimeout(r, ms)), even = v => Math.max(2, Math.round(v / 2) * 2), uid = () => Date.now().toString(36).slice(-6) + (uid.n = (uid.n || 0) + 1).toString(36), J = o => JSON.parse(JSON.stringify(o)), cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const isVid = f => /^video\//.test(f.type || "") || /\.(mov|mp4|m4v)$/i.test(f.name || ""), tc = s => { s = Math.max(0, s); const m = Math.floor(s / 60 + 1e-6); return m + ":" + (s - m * 60).toFixed(1).padStart(4, "0"); };
  const LV = [1600, 1200, 900, 640]; let lvl = 0;
  let on = false, p = null, sel = "", own = false, T = 0, playing = false, name = "video", cz = null, BT = null, PV = null, GV = null, bar = null, saved = null, busyV = false;
  const med = new Map(), ctxs = new Map(), mm = new Map();      // tệp nguồn, số đo màu từng cảnh, nhạc

  // ——— Vẽ ———
  const VIN = `uniform sampler2D t; uniform vec2 px; uniform float rot,flip,mode,tap;
vec2 mp(vec2 p){ if(flip>.5) p.x=1.-p.x; if(rot>2.5) return vec2(1.-p.y,p.x); if(rot>1.5) return vec2(1.-p.x,1.-p.y); if(rot>.5) return vec2(p.y,1.-p.x); return p; }
vec3 tm(vec3 c){ c=max(c,0.); float m=max(max(c.r,c.g),max(c.b,1e-5)),f=m<=.5?m:1.-.5*exp(1.-2.*m); vec3 d=mix(c,1.-.5*exp(1.-2.*c),step(.5,c)); return mix(c*f/m,d,.5); }
vec3 cv(vec3 c){ if(mode>2.5) return c; if(mode<.5) return enc(pow(c,vec3(1.961)));
 float Y=dot(c,vec3(.2126,.7152,.0722)),r=Y+1.4746*(c.r-Y)/1.5748,b=Y+1.8814*(c.b-Y)/1.8556; c=clamp(vec3(r,(Y-.2627*r-.0593*b)/.678,b),0.,1.);
 if(mode<1.5){ c=mix(c*c/3.,(exp((c-.55991073)/.17883277)+.28466892)/12.,step(.5,c)); c*=4.926*pow(max(dot(c,vec3(.2627,.678,.0593)),1e-6),.2); }
 else { vec3 q=pow(c,vec3(1./78.84375)); c=pow(max(q-.8359375,0.)/(18.8515625-18.6875*q),vec3(1./.1593017578125))*49.26; }
 return enc(tm(mat3(1.6605,-.1246,-.0182,-.5876,1.1329,-.1006,-.0728,-.0083,1.1187)*c)); }
void main(){ vec2 p=mp(vec2(uv.x,1.-uv.y)); vec3 s=vec3(0.); float n=max(1.,tap); for(float j=0.;j<n;j++) for(float i=0.;i<n;i++) s+=texture(t,p+(vec2(i,j)+.5-n*.5)/n*px).rgb; o=vec4(cv(s/(n*n)),1); }`;
  class Ve {      // một bộ vẽ: khung xem (out = false) hoặc lúc xuất (out = true, đổi về mã 709)
    constructor(e, out) { this.e = e; this.out = out; this.v = new VFX(e); this.sl = [{ n: 0 }, { n: 1 }]; this.sets = []; this.rds = new Map(); this.W = this.H = 2; this.tk = ""; Object.assign(e.lyP, { vd_in: VIN, vd_c: "uniform sampler2D t; void main(){ o=vec4(texture(t,uv).rgb,1); }", vd_x: "uniform sampler2D t; uniform float fade; void main(){ o=vec4(pow(clamp(texture(t,uv).rgb*fade,0.,1.),vec3(1./1.961)),1); }" }); }
    rd(c, act) {      // bộ đọc hình của một đoạn; hai đoạn cùng tệp nối tiếp nhau thì chuyền tay bộ đọc
      let r = this.rds.get(c.id); if (r && r.src === c.src) return r; if (r) { r.close(); this.rds.delete(c.id); }
      for (const [id, q] of this.rds) if (q.src === c.src && !act.includes(id)) { this.rds.delete(id); this.rds.set(c.id, q); return q; }
      while (this.rds.size >= 3) { const id = [...this.rds.keys()].find(i => !act.includes(i)); if (id == null) break; this.rds.get(id).close(); this.rds.delete(id); }
      r = new VDOC.Hinh(med.get(c.src).M); r.src = c.src; this.rds.set(c.id, r); return r;
    }
    shut() { for (const r of this.rds.values()) r.close(); this.rds.clear(); }
    up(M, f, s, w, h) {      // khung vừa giải mã → texture đứng thẳng, sRGB, đúng cỡ cần
      const e = this.e, g = e.gl, r = (M.v.rot / 90 | 0) % 4, odd = r % 2, tf = f.colorSpace && f.colorSpace.transfer, q = Math.max(M.W / w, M.H / h);
      if (!s.t) { s.t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, s.t); for (const k of ["TEXTURE_MIN_FILTER", "TEXTURE_MAG_FILTER"]) g.texParameteri(g.TEXTURE_2D, g[k], g.LINEAR); for (const k of ["TEXTURE_WRAP_S", "TEXTURE_WRAP_T"]) g.texParameteri(g.TEXTURE_2D, g[k], g.CLAMP_TO_EDGE); } else g.bindTexture(g.TEXTURE_2D, s.t);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, f); const d = e.tex("vi" + s.n, w, h);
      e.draw("vd_in", d, { t: { t: s.t } }, { px: [1 / (odd ? h : w), 1 / (odd ? w : h)], rot: r, flip: M.v.flip ? 1 : 0, mode: M.hdr && (tf === "hlg" || tf === "pq") ? 3 : M.hdr, tap: q > 2.6 ? 4 : q > 1.3 ? 2 : 1 }); return d;
    }
    tex(l, act) {
      const M = med.get(l.c.src).M, e = this.e; let s = this.sl.find(s => s.id === l.c.id); if (!s) { s = this.sl.find(s => !act.includes(s.id)) || this.sl[0]; s.id = l.c.id; s.key = ""; }
      if (!l.f) return s.key && e.pool["vi" + s.n] || null;
      const a = this.W / M.W, b = this.H / M.H, k = Math.min(1, p.fill ? Math.max(a, b) : Math.min(a, b)), z = (x, y) => Math.abs(x - y) < 2.5 ? y : even(x), w = z(M.W * k, this.W), h = z(M.H * k, this.H), key = [l.c.src, l.f.timestamp, w, h].join("|");
      if (key !== s.key) { this.up(M, l.f, s, w, h); s.key = key; } return e.pool["vi" + s.n];
    }
    col(c, src, dst, o) {      // màu của một đoạn; giữ sẵn vài bảng màu để đổi đoạn không khựng
      const e = this.e, y = this.sets.find(q => q.luts === e.luts); if (y && y.key !== e.key) { y.key = e.key; y.B = e.B; }      // chỗ khác vừa vẽ nhờ bằng bảng màu này
      const a = finalOf(c), n = o.n || 33, key = JSON.stringify(a) + n, i = this.sets.findIndex(z => z.key === key), z = i >= 0 ? this.sets.splice(i, 1)[0] : this.sets.length >= 6 ? this.sets.pop() : { luts: {}, key: "", B: null };
      this.sets.unshift(z); e.luts = z.luts; e.key = z.key; e.B = z.B; e.dm = null; if (!src) { e.key = z.key = key; e.lut("A", partA(a), n); e.B = z.B = partB(a); if (e.B) e.lut("B", e.B, n); return; }
      e.src = src; e.render(a, { n, dst, show: o.show, split: o.split, sd: o.sd }); z.key = e.key; z.B = e.B;
    }
    title() {
      const t = p.title, k = JSON.stringify([t.text, t.size, t.y, t.font, t.color, t.box, t.bold, this.W, this.H]); if (k === this.tk) return this.tt; this.tk = k; this.tt = null; const d = VCHU.draw(t, this.W, this.H); if (!d) return null;
      const g = this.e.gl; this.tT ||= g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tT); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, d.cv); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
      for (const k of ["TEXTURE_MIN_FILTER", "TEXTURE_MAG_FILTER"]) g.texParameteri(g.TEXTURE_2D, g[k], g.LINEAR); for (const k of ["TEXTURE_WRAP_S", "TEXTURE_WRAP_T"]) g.texParameteri(g.TEXTURE_2D, g[k], g.CLAMP_TO_EDGE); return this.tt = { t: this.tT, w: d.w, h: d.h, x: d.x, y: d.y };
    }
    frame(t, L, o = {}) {      // dựng một khung hình ở giờ t; false khi chưa có hình
      const e = this.e, { W, H } = this, act = L.map(l => l.c.id), S1 = []; for (const l of L) { const s = this.tex(l, act); if (!s) return false; S1.push(s); }
      const D = tt(), fd = o.bare ? 1 : cl(Math.min(p.fadeIn ? t / .8 : 1, p.fadeOut ? (D - t) / .8 : 1), 0, 1), an = !o.bare && p.title.text.trim() ? VTIME.textAnim(p.title.anim, t, D, bt()) : null, F = o.bare ? [] : L[0].c.fx;
      if ((L.length < 2 || o.bare) && !F.length && !an && fd >= 1 && !this.out && S1[0].w === W && S1[0].h === H) { this.col(L[0].c, S1[0], null, o); return true; }
      if (e.cv.width !== W || e.cv.height !== H) { e.cv.width = W; e.cv.height = H; }
      const X = (o.bare ? L.slice(0, 1) : L).map((l, i) => {
        const s = S1[i], g = e.tex("vg" + i, s.w, s.h); let q = o; if (o.show && o.split < 1) { const kx = (p.fill ? Math.max(W / s.w, H / s.h) : Math.min(W / s.w, H / s.h)) * s.w / W; q = { ...o, split: (o.split - .5) / kx + .5 }; }
        this.col(l.c, s, g, q); const y = this.v.fit(g, W, H, !!p.fill, 0, 0, i); return l.c.fx.length && !o.bare ? this.v.fx(y, l.c.fx, { t: l.t, len: VTIME.len(l.c), T: t, beats: bt() }, i) : y;
      });
      let y = X[1] ? this.v.trans(L[1].c.trans, X[0], X[1], L[1].q) : X[0]; if (an) { const m = this.title(); if (m) y = this.v.put(y, m, an); }
      if (this.out) e.draw("vd_x", null, { t: y }, { fade: fd }); else this.v.out(y, fd); return true;
    }
    free() { this.shut(); const g = this.e.gl; for (const z of this.sets) for (const k in z.luts) g.deleteTexture(z.luts[k].t); for (const s of this.sl) { if (s.t) g.deleteTexture(s.t); s.t = s.id = null; s.key = ""; } if (this.tT) { g.deleteTexture(this.tT); this.tT = null; } this.tk = ""; this.tt = null; this.sets = []; Object.assign(this.e, { luts: {}, key: null, B: null, src: null, dm: null }); this.e.free(); }
  }
  const bt = () => BT ||= VTIME.beatTimes(p), tt = () => p && p.clips.length ? VTIME.total(p) : 0, gOf = c => c.g || p.g, ix = id => p.clips.findIndex(c => c.id === id), C = () => p.clips[Math.max(0, ix(sel))];
  const at = t => VTIME.at(p, cl(t, 0, Math.max(0, tt() - 1e-4))).map(x => ({ ...x, c: p.clips[x.i] }));
  function withClip(c, fn) { const z = ctxs.get(c.k) || cz, k = [st, P, fixes]; st = gOf(c); P = z.P; fixes = z.fixes; try { return fn(z); } finally { [st, P, fixes] = k; } }
  function finalOf(c) { return withClip(c, () => { const f = fkey(st), l = !st.nl && byId[st.look]; if (l && !fixes[f]) fixes[f] = smartFix(P, lookA(l, rxOf(l)), rxOf(l), lookA(l)); return final(); }); }

  // ——— Mở tệp ———
  function khung(M, f, L) {      // khung hình ra canvas 2D, đúng màu hệ thống hiện
    GV ||= new Ve(te); const k = Math.min(1, L / Math.max(M.W, M.H)), w = even(M.W * k), h = even(M.H * k), d = GV.up(M, f, GV.sl[0], w, h), c = canvas(w, h); GV.sl[0].key = ""; te.cv.width = w; te.cv.height = h; te.draw("vd_c", null, { t: d }, {}); c.getContext("2d").drawImage(te.cv, 0, 0); return c;
  }
  async function measure(k, src, s) {
    if (ctxs.has(k)) return ctxs.get(k); const M = med.get(src).M, R = new VDOC.Hinh(M, 2);
    try {
      const f = await R.exact(s); if (!f) throw VDOC.bad("codec", M.v.codec); const c = khung(M, f, 640), q = 130 / Math.max(c.width, c.height), a = canvas(Math.max(1, Math.round(c.width * q)), Math.max(1, Math.round(c.height * q))), x = a.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(c, 0, 0, a.width, a.height);
      const m = Math.min(c.width, c.height), tb = canvas(TH, TH), y = tb.getContext("2d"); y.imageSmoothingQuality = "high"; y.drawImage(c, (c.width - m) / 2, (c.height - m) / 2, m, m, 0, 0, TH, TH); tb.gm = new DOMMatrix().scale(TH / m, TH / m).translate(m / 2, m / 2); tb.sw = c.width; tb.sh = c.height;
      const z = { P: Object.assign(smartPrep(x.getImageData(0, 0, a.width, a.height).data, a.width, a.height), { shot: jpgShot() }), fixes: {}, tb, sn: c }; ctxs.set(k, z); return z;
    } finally { R.close(); }
  }
  const blank = () => ({ clips: [], ratio: 0, fill: true, fadeIn: false, fadeOut: false, originalVolume: 1, limiter: true, title: { text: "", size: .06, y: .18, font: "system", color: 0, box: false, bold: true, anim: "none" }, music: null, g: { ...fresh(), dr: 0 }, size: 0, fps: 0 });
  const nen = c => { const x = /^avc/.test(c) ? "H.264" : /^(h[ev][vc]|dvh)/.test(c) ? "HEVC" : /^ap[a-z0-9]{2}$/.test(c) ? "ProRes" : /^av01/.test(c) ? "AV1" : /^vp0/.test(c) ? "VP9" : /^mp4v/.test(c) ? "MPEG‑4" : c || ""; return x; };
  const why = e => { const c = e && e.code; return c === "old" ? L("Trình duyệt này chưa mở được video. Bạn cập nhật Safari rồi thử lại nhé.") : c === "codec" ? L("Máy này không giải được kiểu nén") + " " + nen(e.message) : L("Không đọc được tệp này"); };
  async function load(f, id = "s" + uid(), n) { const M = await VDOC.open(f), z = { M, name: n || f.name || "video", blob: f, tc: new Map() }; if (M.a && self.AudioDecoder) z.A = new VDOC.Tieng(M.rd, M.a); else if (M.a && M.a.codec === "pcm") z.A = new VDOC.Tieng(M.rd, M.a); else if (M.a) setTimeout(() => toast("Tiếng của video này chưa đọc được trong web"), 2200); med.set(id, z); return id; }
  async function clipOf(f) { const id = await load(f), M = med.get(id).M, k = id + "@" + (M.dur / 2).toFixed(3); try { await measure(k, id, M.dur / 2); } catch (e) { med.delete(id); throw e; } return { id: uid(), src: id, k, duration: M.dur, start: 0, end: M.dur, speed: 1, volume: 1, trans: "none", transDur: .6, fx: [], curve: "none", curveLo: 0, curveHi: 1 }; }
  async function open(files, add) {
    files = [...files].filter(isVid).slice(0, 20); if (!files.length || busyV) return; busyV = true; add = add && on; if (playing) pause(); const e0 = $("#toast"); toast("Đang mở video…"); clearTimeout(toast.t);
    try {
      if (!on) { try { if (S && typeof TV !== "undefined") await TV.flush(); } catch { } } let er = null; const L0 = [];
      if (!add) { if (on) { PV.shut(); bar?.set({ clips: [] }, null); } }
      for (const f of files) try { L0.push(await clipOf(f)); } catch (e) { console.error(e); er = e; }
      e0.classList.remove("on"); if (!L0.length) return toast(why(er)); if (er) toast(why(er));
      if (add) { sync(); const i = ix(sel) + 1 || p.clips.length; p.clips.splice(i, 0, ...L0); sel = L0[0].id; T = VTIME.starts(p)[i]; }
      else { const old = new Set(L0.map(c => c.src)); for (const id of [...med.keys()]) if (!old.has(id)) { med.get(id).tr?.close(); med.delete(id); } for (const k of [...ctxs.keys()]) if (!L0.some(c => c.k === k)) ctxs.delete(k); mm.clear(); last = []; want = lkW = null; sig = ""; p = blank(); p.clips = L0; name = (files[0].name || "video").replace(/\.[^.]+$/, ""); sel = L0[0].id; own = false; T = 0; drop(); }
      for (const c of L0) stash(c.src); if (on && add) after(); else enter();
    } finally { busyV = false; }
  }
  const pickV = el("input"); pickV.type = "file"; pickV.id = "vfile"; pickV.accept = "video/*,.mov,.mp4,.m4v"; pickV.multiple = true; pickV.hidden = true; document.body.append(pickV); let pickAdd = false; pickV.onchange = () => { const f = [...pickV.files]; pickV.value = ""; open(f, pickAdd); };
  const pick = add => { pickAdd = !!add; pickV.click(); };

  // ——— Vào, ra ———
  const ovOff = () => { const v = $("#ovid"); if (v.hidden) return; v.pause(); v.removeAttribute("src"); v.load(); v.hidden = true; $("#oimg").hidden = false; }, rhOff = () => { const s = $("#body").style; s.removeProperty("--rh"); s.removeProperty("--bh"); };
  function full() { const M = med.get(p.clips[0].src).M, r = p.ratio || M.W / M.H, m = Math.min(M.W, M.H, 3840 / Math.max(r, 1 / r)); return r >= 1 ? [even(m * r), even(m)] : [even(m), even(m / r)]; }
  function size(k = playing ? lvl : 0) { const [w, h] = full(), z = Math.min(1, LV[k] / Math.max(w, h)), a = even(w * z), b = even(h * z), ch = PV.W * b !== PV.H * a; PV.W = a; PV.H = b; if (ch || !pv || pv !== S) { S = pv = canvas(Math.min(a, 1600), Math.min(b, 1600)); zoom = { s: 1, x: 0, y: 0 }; return true; } }
  function enter() {
    if (!p?.clips.length) return; if (!on) { try { thBo(true); } catch { } if (gopen) gshow(false); if (curveOn) { curveOn = false; } if (eng.src) { eng.gl.deleteTexture(eng.src.t); eng.src = null; } eng.free(); eng.drMap(null); te.drMap(null); drReset(); patches = []; drawn = 0; }
    on = true; cmp = hold = false; body("vid", true); $("#nav").append(...vn); PV ||= new Ve(eng); ui(); size(); st = p.g; tab = ["finn", "lr"].includes(tab) || tab in VD.tabs ? tab : "finn"; rxOpen = false; $("#view").hidden = $("#panel").hidden = $("#vt").hidden = false; cz = null; gchatReset(); gchatLang(); follow(true); hist = []; hi = 0; snapIn(); homeGen = -1; home(false); panel(); bar.set(p, sel); bar.lay(); bar.time(T); clk1(); seek(T); btns(); keep(); try { guideVid(); } catch { }
  }
  function leave() {
    if (!on) return; if (playing) pause(); sync(); on = false; want = lkW = null; last = []; sig = ""; clearTimeout(stillT); body("vid", false); for (const q of vn) q.remove(); PV.free(); for (const z of med.values()) { z.tr?.close(); z.tr = null; } S = pv = st = P = thumbBase = null; hist = []; hi = 0; fixes = {}; cz = null; gen++; teGen = -1; cmp = false; zoom = { s: 1, x: 0, y: 0 }; if (gopen) gshow(false); gchatReset(); gchatLang(); tab = "finn"; ovOff(); rhOff(); $("#vt").hidden = $("#view").hidden = $("#panel").hidden = true; btns();
  }
  let pn = "";
  function follow(force) {      // màn chỉnh theo đoạn đang xem: số đo, ô màu nhỏ, bảng
    const L = at(T), c = (L[1] && L[1].q > .5 ? L[1] : L[0]).c, z = ctxs.get(c.k) || cz, ch = c.id !== sel; if (ch) { sync(); sel = c.id; bar?.set(p, sel); }
    const nz = z !== cz; if (nz || force) { cz = z; P = z.P; fixes = z.fixes; thumbBase = z.tb; gen++; te.source(thumbBase); teGen = gen; }
    link(); if ((nz || pn !== sel) && !force && on) panel(true);
  }
  function link() { const c = C(); st = own ? c.g || J({ ...p.g }) : p.g; }      // st = phần màu đang chỉnh
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function sync() { if (!on || !st || !p) return; delete st.vd; if (own) { const c = C(); if (c.g || !same(st, p.g)) c.g = st; } else p.g = st; st.dr = 0; }

  // ——— Xem: dừng, tua, phát ———
  let want = null, run = false, last = [], rq = 0, sig = "", dirty = false, lp0 = 0, stillT = 0;
  const opt = () => ({ show: cmp || hold, split: hold ? 1 : cmp ? split : 0, n: dragging ? 25 : 33, sd: Math.round(T * 30) % 997 });
  function paint() { if (!on || !last.length) return; sync(); PV.frame(T, last.map(l => ({ ...l, c: p.clips[ix(l.c.id)] || l.c, f: null })), opt()); overlay(); if (!dragging) scope(); }
  const draw0 = draw; draw = function () { if (!on) return draw0(); if (playing) { dirty = true; return overlay(); } if (!rq) rq = requestAnimationFrame(() => { rq = 0; if (!playing) paint(); }); };
  async function seek(t, quick, own) {
    T = cl(t, 0, tt()); clk1(); if (!own) bar?.time(T); if (playing) pause(true); want = { t: T, quick }; if (run) return; run = true;
    try { while (want && on && !playing) { const w = want; want = null; const L = at(w.t), act = L.map(l => l.c.id); let ok = true; for (const l of L) { l.f = await PV.rd(l.c, act).exact(l.s, w.quick); if (!l.f) ok = false; } if (!on || playing) break; if (!ok && want) continue; sync(); if (PV.frame(w.t, L, opt())) { last = L; overlay(); } else if (!want && !document.hidden) toast("Không đọc được tệp này"); if (!want && !w.quick) { follow(); still(); } } }
    catch (e) { console.error(e); } finally { run = false; }
  }
  function still() { clearTimeout(stillT); stillT = setTimeout(() => { if (on && !playing && !want) { orig(); tbNow(); scKey = ""; scope(); } }, 160); }
  function tbNow() {      // ô bộ lọc theo đúng hình đang dừng; gần giống hình cũ thì thôi, khỏi vẽ lại
    if (!cz || !thumbBase || !pv || p.ratio && !p.fill) return; const w = pv.width, h = pv.height, m = Math.min(w, h), b = canvas(TH, TH), y = b.getContext("2d", { willReadFrequently: true }); y.imageSmoothingQuality = "high"; y.drawImage(pv, (w - m) / 2, (h - m) / 2, m, m, 0, 0, TH, TH);
    const a = y.getImageData(0, 0, TH, TH).data, o = thumbBase.getContext("2d").getImageData(0, 0, TH, TH).data; let s = 0, n = 0; for (let i = 0; i < a.length; i += 28) { s += Math.abs(a[i] - o[i]) + Math.abs(a[i + 1] - o[i + 1]) + Math.abs(a[i + 2] - o[i + 2]); n += 3; } if (s / n < 6) return;
    b.gm = new DOMMatrix().scale(TH / m, TH / m).translate(m / 2, m / 2); b.sw = w; b.sh = h; thumbBase = cz.tb = b; te.source(b); teGen = gen; for (const k in tc) if (!tc[k].isConnected) delete tc[k].dataset.g; thumbsAgain();
  }
  function orig() {      // khung gốc đang dừng ra canvas pv: cho bút cân trắng, biểu đồ, Gemini
    if (!last.length) return; const L = last.map(l => ({ ...l, c: p.clips[ix(l.c.id)] || l.c, f: null })); if (!PV.frame(T, L, { show: 1, split: 1, bare: 1 })) return; const x = pv.getContext("2d"); x.drawImage(eng.cv, 0, 0, pv.width, pv.height); pv.v = (pv.v || 0) + 1; PV.frame(T, L, opt());
  }
  let AC = null, tok = 0, from = 0, t0 = 0, srcs = [], clk = null, nraf = 0, traf = 0;
  const loud = () => p.originalVolume > 0 && p.clips.some(c => c.volume > 0 && med.get(c.src).A) || p.music && p.music.volume > 0 && mm.has(p.music.id), zero = n => [new Float32Array(n), new Float32Array(n)];
  function mixer(q) { return new VTIENG.Mix(q, { rate: RATE, time: VTIME, clip: (i, a, b) => { const A = med.get(q.clips[i].src)?.A; return A ? A.read(a, b).catch(() => zero(Math.round((b - a) * RATE))) : Promise.resolve(zero(Math.round((b - a) * RATE))); }, music: (a, b) => mm.get(q.music.id).A.read(a, b) }); }
  function put(b, t) { const n = b[0].length, a = AC.createBuffer(2, n, RATE), s = AC.createBufferSource(); a.copyToChannel(b[0], 0); a.copyToChannel(b[1], 1); s.buffer = a; s.connect(AC.destination); s.start(t); srcs.push(s); s.onended = () => { const i = srcs.indexOf(s); if (i >= 0) srcs.splice(i, 1); }; }
  async function play() {
    if (!on || playing || !p.clips.length) return; const D = tt(); if (T >= D - .06) T = 0; want = null; playing = true; const me = ++tok; clk1(); bnV.hidden = true; sync(); size(lvl); from = T; sig = ""; let mx = null, b0 = null;
    const au = loud() ? (async () => { try { if (navigator.audioSession) navigator.audioSession.type = "playback"; AC ||= new (self.AudioContext || self.webkitAudioContext)({ sampleRate: RATE, latencyHint: "playback" }); await Promise.race([AC.resume(), zz(500)]); if (AC.state !== "running" || me !== tok) return; mx = mixer(J(p)); mx.seek(from); b0 = await mx.read(9600); } catch (e) { console.error(e); b0 = null; } })() : null;
    for (let i = 0; i < 60 && me === tok; i++) { const L = at(T), act = L.map(l => l.c.id); let ok = true; for (const l of L) if (!PV.rd(l.c, act).pull(l.s)) ok = false; if (ok) break; await zz(10); }
    await au; if (me !== tok || !on) return;
    if (b0) { t0 = AC.currentTime + .06; put(b0, t0); clk = () => from + AC.currentTime - t0 - (AC.outputLatency || AC.baseLatency || 0); feedA(me, mx, t0 + 9600 / RATE, D); } else { t0 = performance.now(); clk = () => from + (performance.now() - t0) / 1000; }
    nraf = 0; traf = performance.now(); loop();
  }
  async function feedA(me, mx, nx, D) {
    let left = Math.round((D - from) * RATE) - 9600; try { while (me === tok && left > 0) { if (nx - AC.currentTime > 1.2) { await zz(100); continue; } const n = Math.min(9600, left), b = await mx.read(n); if (me !== tok) return; const late = AC.currentTime + .02 - nx; if (late > 0) { nx += late; t0 += late; } put(b, nx); nx += n / RATE; left -= n; } } catch (e) { console.error(e); }
  }
  function pause(quiet) { if (!playing) return; playing = false; tok++; for (const s of srcs) try { s.stop(); } catch { } srcs = []; clk1(); if (on && !quiet) { size(); seek(T); } else if (on) size(); }
  let lpf = 0;
  function loop() {
    if (!playing || !on) return; lpf = requestAnimationFrame(loop); const t = clk(), D = tt(); if (t >= D) { T = D; pause(true); return seek(D); } T = Math.max(from, Math.min(t, D)); step();
    const now = performance.now(); if (++nraf >= 60) { const d = (now - traf) / nraf; nraf = 0; traf = now; if (d > 26 && lvl < LV.length - 1) { lvl++; size(lvl); } }
  }
  function step() {      // một nhịp phát: lấy hình tới giờ, vẽ khi có gì đổi, mở sẵn đoạn kế
    const L = at(T), act = L.map(l => l.c.id), e = L[L.length - 1], nxt = p.clips[e.i + 1], rest = VTIME.len(e.c) - e.t, w = nxt && rest < 1.2 ? nxt : null, keepR = w ? [...act, w.id] : act; for (const l of L) l.f = PV.rd(l.c, keepR).pull(l.s);
    const D = tt(), s1 = L.map(l => l.c.id + (l.f ? l.f.timestamp : "")).join(), live = L.length > 1 || L[0].c.fx.length || p.title.text.trim() && p.title.anim !== "none" || p.fadeIn && T < .9 || p.fadeOut && T > D - .9;
    if (live || dirty || s1 !== sig) { if (dirty) sync(); if (PV.frame(T, L, opt())) { sig = s1; dirty = false; last = L; } }
    if (w && !(w.src === e.c.src && Math.abs(w.start - e.c.end) < .1 && L.length < 2)) { PV.rd(w, keepR).pull(VTIME.srcAt(w, 0)); if (rest < .6 && w.k !== e.c.k) PV.col(w, null, null, { n: 33 }); }
    const id = (e.q > .5 || L.length < 2 ? e : L[0]).c.id; if (id !== sel) { sync(); sel = id; link(); bar.set(p, sel); } bar.time(T); clk1();
  }
  document.addEventListener("visibilitychange", () => { if (!on) return; if (document.hidden) { want = null; clearTimeout(stillT); if (playing) pause(true); if (!busyV) PV.shut(); } else if (!busyV) seek(T); });

  // ——— Lịch sử, lưu tạm ———
  const snap = () => ({ p: J({ ...p, g: undefined, clips: p.clips.map(c => ({ ...c })) }), own, sel, T }), snapIn = () => { sync(); hist = [{ ...J(p.g), vd: { ...snap(), g: J(p.g) } }]; hi = 0; };
  const commit0 = commit; commit = function () {
    if (!on) return commit0(); sync(); try { LEARN.skip(); } catch { } const h = hist[hi]?.vd, cu = h && (own && h.p.clips.find(c => c.id === sel)?.g || h.g); if (st.u.kt && cu && fkey(cu) !== fkey(st) && ktSig(st) !== ktDone) { ktAgain(st); draw(); } const s0 = st; st = { ...J(p.g), vd: { ...snap(), g: J(p.g) } }; const a = J(hist[hi]?.vd || {}), b = J(st.vd); a.T = b.T = a.sel = b.sel = a.own = b.own = 0; if (same(a, b)) { st = s0; stepName = ""; return; } hist = hist.slice(0, hi + 1); hist.push(st); if (hist.length > 60) hist.shift(); hi = hist.length - 1; st = s0; stepName = ""; btns(); keep();
  };
  const go0 = go; go = function (d) {
    if (!on) return go0(d); const n = hi + d; if (busy || n < 0 || n >= hist.length) return; if (playing) pause(true); hi = n; const v = J(hist[n].vd); p = v.p; p.g = v.g; if (ix(sel) < 0) sel = v.sel; own = own && !!C()?.g; BT = null; after(true); };
  const keep0 = keep; let kt0 = 0; keep = function () { if (!on) return keep0(); clearTimeout(kt0); kt0 = setTimeout(() => { if (p?.clips.length) { saved = { p: J(p), name, T, src: [...new Set(p.clips.map(c => c.src))].map(id => ({ id, name: med.get(id)?.name, fix: med.get(id)?.fix, ok: kept.has(id) })) }; for (const c of saved.p.clips) c.ks = c.k; db("put", saved, "vid").catch(() => { }); } }, 900); };
  const CAP = 4e8, kept = new Set(); let held = 0;
  async function cat(id, b, n) { const k = "vs:" + id; await db("put", { blob: b, name: n }, k); if (dbM.has(k) && b.size < 12e7) { const ab = await b.arrayBuffer(); if (!med.has(id) && !mm.has(id)) return dbM.delete(k); await db("put", { ab, type: b.type, name: n }, k); } if (dbM.has(k)) { dbM.delete(k); throw Error("ram"); } kept.add(id); }
  const lay = async id => { const b = await db("get", null, "vs:" + id).catch(() => null); return b && { name: b.name, blob: b.blob || new Blob([b.ab], { type: b.type || "" }) }; };
  function stash(id) { const z = med.get(id); if (!z || held + z.blob.size > CAP) return; held += z.blob.size; cat(id, z.blob, z.name).then(keep).catch(() => { held -= z.blob.size; }); }
  function drop() { const o = saved; saved = null; held = 0; if (!o) return; db("del", null, "vid").catch(() => { }).then(() => sweep()); }
  function sweep(cho) {      // dọn tệp gốc không còn dự án nào dùng; lúc mở trang (cho) thì chờ 9 giây rồi xem lại, kẻo xoá tệp mà thẻ khác đang cất dở
    const dung = o => o ? [...o.src.map(x => x.id), o.p.music?.id] : [], lam = cu => { try { const r = indexedDB.open("fujix", 1); r.onupgradeneeded = () => r.result.createObjectStore("f"); r.onsuccess = () => { const d = r.result; try { const s = d.transaction("f", "readwrite").objectStore("f"), v = s.get("vid"), q = s.getAllKeys(); q.onsuccess = () => { const u = new Set([...dung(v.result), ...dung(saved), ...med.keys(), ...mm.keys()].map(i => "vs:" + i)), m = q.result.filter(k => /^vs:/.test(k) && !u.has(k) && (!cu || cu.includes(k))); if (!cho || cu) for (const k of m) s.delete(k); else if (m.length) setTimeout(lam, 9000, m); }; } catch { } d.close(); }; } catch { } };
    lam();
  }
  async function resume() {      // mở lại video đang làm dở
    if (p?.clips.length) return enter(); const o = saved || await db("get", null, "vid").catch(() => null); if (!o) return pick(); busyV = true; toast("Đang mở video…"); clearTimeout(toast.t);
    try {
      if (S && typeof TV !== "undefined") try { await TV.flush(); } catch { }
      for (const s of o.src) { const b = await lay(s.id); if (b) try { await load(b.blob, s.id, b.name); held += b.blob.size; kept.add(s.id); if (s.fix) fixM(med.get(s.id), s.fix); } catch (e) { console.error(e); } }
      const q = J(o.p); q.clips = q.clips.filter(c => med.has(c.src)); if (!q.clips.length) { drop(); $("#toast").classList.remove("on"); toast("Không đọc được tệp này"); return; } for (const c of q.clips) { const [a, b] = c.k.split("@"); await (med.has(a) ? measure(c.k, a, +b) : measure(c.k, c.src, (c.start + c.end) / 2)).catch(() => null); if (!ctxs.has(c.k)) { c.k = c.src + "@0"; await measure(c.k, c.src, 0); } }
      if (q.music) { const b = await lay(q.music.id); try { mm.set(q.music.id, { A: await VDOC.nhac(b.blob), name: b.name, blob: b.blob }); } catch { q.music = null; } }
      p = q; name = o.name; T = o.T || 0; own = false; sel = p.clips[0].id; $("#toast").classList.remove("on"); enter();
    } finally { busyV = false; }
  }
  const fixM = (z, h) => { const M = z.M; z.fix = h; M.v.rot = h.rot; M.v.flip = h.flip; M.hdr = h.hdr; const q = h.rot % 180 ? [M.v.h, M.v.w] : [M.v.w, M.v.h]; M.W = q[0]; M.H = q[1]; };

  // ——— Sửa dựng ———
  function after(quiet) { p = J(p); BT = null; sig = ""; if (ix(sel) < 0) sel = p.clips[0].id; T = cl(T, 0, tt()); if (size()) fit(); link(); bar.set(p, sel); bar.time(T); clk1(); seek(T); panel(true); btns(); if (!quiet) commit(); else keep(); }
  function ed(q, msg) { if (!q) return toast(msg || "Chưa tách được ở đây"); if (playing) pause(true); p = q; after(); }
  const src = () => { const l = at(T).find(l => l.c.id === sel); return l ? l.s : C().start; };
  function keepAt(fn) { const c = C(), s = src(); fn(c); BT = null; sig = ""; T = cl(VTIME.starts(p)[ix(c.id)] + VTIME.tlAt(c, cl(s, c.start, c.end)), 0, tt()); bar.set(p, sel); clk1(); seek(T, dragging); }
  const DO = {
    split() { sync(); const l = at(T)[0], q = VTIME.split(p, T, uid()); if (!q) return toast("Chưa tách được ở đây"); if (playing) pause(true); p = q; sel = p.clips[Math.min(p.clips.length - 1, l.i + 1)].id; T += .001; after(); },
    del() { if (p.clips.length < 2) return toast("Cần ít nhất hai đoạn"); const i = ix(sel); if (playing) pause(true); sync(); p.clips.splice(i, 1); sel = p.clips[Math.min(i, p.clips.length - 1)].id; T = VTIME.starts(p)[ix(sel)]; after(); },
    dup() { sync(); const id = uid(); ed(VTIME.duplicate(p, sel, id)); }, frz() { sync(); ed(VTIME.freeze(p, T, [uid(), uid()]), "Chưa tách được ở đây"); },
    left() { move(sel, ix(sel) - 1); }, right() { move(sel, ix(sel) + 1); }, add() { pick(true); },
    head() { const c = C(), s = src(); if (c.end - s < .1) return toast("Đoạn quá ngắn"); if (playing) pause(true); c.start = s; T = VTIME.starts(p)[ix(c.id)]; after(); }, tail() { const c = C(), s = src(); if (s - c.start < .1) return toast("Đoạn quá ngắn"); if (playing) pause(true); c.end = s; T = Math.min(tt(), VTIME.starts(p)[ix(c.id)] + VTIME.len(c) - .02); after(); },
    mute() { const c = C(); c.volume = c.volume > 0 ? 0 : 1; if (playing) pause(true); after(); },
    beats() { if (!p.music) return toast("Thêm nhạc trước đã"); sync(); ed(VTIME.cutToBeats(p), "Chưa cắt theo nhịp được"); },
    async rev() {
      const c = C(), M = med.get(c.src).M; if (busyV) return; if (playing) pause(true); busyV = true; PV.shut(); const w = wait("Đang đảo ngược…");
      try { const b = await VDAO.dao(M, { start: c.start, end: c.end, stop: () => w.stop, on: w.on }), f = new File([b], "rev.mp4", { type: "video/mp4" }), id = await load(f, undefined, med.get(c.src).name); fixM(med.get(id), { rot: M.v.rot, flip: M.v.flip, hdr: M.hdr }); const N = med.get(id).M; Object.assign(c, { src: id, duration: N.dur, start: 0, end: N.dur }); stash(id); T = VTIME.starts(p)[ix(c.id)]; after(); }
      catch (e) { if (e.code !== "stop") { console.error(e); toast("Chưa lưu được video"); } seek(T); } finally { busyV = false; w.done(); }
    },
    async light(quiet) { sync(); let n = 0; for (const c of p.clips) { const s = J(gOf(c)), r = withClip(c, () => { const k = st; st = s; try { return lrun("cân sáng", J(s)); } finally { st = k; } }); if (JSON.stringify(r[0].u) !== JSON.stringify(s.u)) { c.g = { ...r[0], dr: 0 }; n++; } } own = true; link(); after(); if (!quiet) toast("Đã cân sáng"); },
    match(quiet) {      // các đoạn khác theo màu đang thấy của đoạn này
      if (p.clips.length < 2) return toast("Cần ít nhất hai đoạn"); sync(); const c0 = C(), z0 = ctxs.get(c0.k), k = [te.src]; te.source(z0.tb); te.render(finalOf(c0), { n: 33 }); const im = canvas(TH, TH); im.getContext("2d").drawImage(te.cv, 0, 0, TH, TH); const m = ktRef(im), g0 = J(gOf(c0)); c0.g = g0;
      const d0 = draw, c1 = commit, p1 = panel; draw = commit = panel = () => { }; try { for (const c of p.clips) { if (c === c0 || c.k === c0.k) { if (c !== c0) c.g = J(g0); continue; } const o = gOf(c), n = { ...fresh(), dr: 0 }; for (const q of ["grain", "vignette", "glow", "sharpen", "noise"]) n.u[q] = o.u[q]; const z = ctxs.get(c.k), s = [st, P, fixes]; st = n; P = z.P; fixes = z.fixes; try { ktMatchTo(m); c.g = st; } finally { [st, P, fixes] = s; } } } finally { draw = d0; commit = c1; panel = p1; stepName = ""; }
      te.source(thumbBase); own = true; link(); after(); if (!quiet) toast("Đã khớp màu");
    },
    all() { sync(); p.g = J(gOf(C())); for (const c of p.clips) delete c.g; own = false; after(); }, off() { delete C().g; own = false; after(); },
  };
  function move(id, to) { const i = ix(id); to = cl(to, 0, p.clips.length - 1); if (i < 0 || to === i) return bar.set(p, sel); if (playing) pause(true); sync(); const [c] = p.clips.splice(i, 1); p.clips.splice(to, 0, c); sel = id; T = VTIME.starts(p)[to]; after(); }
  async function music(f) {
    if (!f) return; if (playing) pause(); toast("Đang dò nhịp nhạc…"); clearTimeout(toast.t); try { const A = await VDOC.nhac(f), id = "m" + uid(), b = VTIME.beats(await VDOC.mono(A), 11025); mm.set(id, { A, name: f.name, blob: f }); p.music = { id, name: (f.name || "").replace(/\.[^.]+$/, ""), duration: A.dur, offset: 0, volume: .8, fadeIn: true, fadeOut: true, beats: Array.from(b, x => +x.toFixed(3)) }; if (f.size < 6e7) cat(id, f, f.name).catch(() => { }); $("#toast").classList.remove("on"); after(); } catch (e) { console.error(e); toast("Chưa đọc được tệp nhạc này"); }
  }
  const pickM = el("input"); pickM.type = "file"; pickM.id = "vmus"; pickM.accept = "audio/*,.mp3,.m4a,.wav,.aac,video/*"; pickM.hidden = true; document.body.append(pickM); pickM.onchange = () => { const f = pickM.files[0]; pickM.value = ""; music(f); };

  // ——— Thanh phát và dải phim ———
  let clkS = "";
  function clk1() { if (!bar) return; const s = tc(T) + " / " + tc(tt()); if (s !== clkS) { clkS = s; $("#vtc").textContent = s; } const b = $("#vpl"); if (b.on !== playing) { b.on = playing; b.innerHTML = ic(playing ? "vpause" : "vplay"); b.setAttribute("aria-label", L(playing ? "Tạm dừng" : "Phát")); } }
  const thq = []; let thb = false;
  function thumb(c, s, h) { return new Promise(r => { thq.push([c.src, s, h, r]); if (!thb) thRun(); }); }
  async function thRun() {
    thb = true; while (thq.length) {
      const [id, s, h, r] = thq.shift(), z = med.get(id); if (!z || !on) { r(null); continue; }
      try { const M = z.M, R = z.tr ||= new VDOC.Hinh(M, 2), k = R.from(R.at(s)), ks = M.v.pts[k]; let c = z.tc.get(k); if (!c) { const f = await R.exact(ks), q = Math.min(2, devicePixelRatio || 1) * h / M.H; if (!f || !on) { r(null); continue; } c = canvas(Math.max(2, Math.round(M.W * q)), Math.round(M.H * q)); c.getContext("2d").drawImage(khung(M, f, Math.max(c.width, c.height)), 0, 0, c.width, c.height); te.key = null; if (z.tc.size > 160) z.tc.clear(); z.tc.set(k, c); } const o = canvas(c.width, c.height); o.getContext("2d").drawImage(c, 0, 0); r(o); } catch (e) { r(null); }
      if (playing) await zz(80);
    } thb = false; for (const z of med.values()) if (z.tr) { z.tr.close(); z.tr = null; }
  }
  let trimT = 0;
  function ui() {
    if (bar) return; const s = el("style"); s.textContent = VDai.CSS || ""; document.head.append(s); const r = $("#vt"); r.innerHTML = `<div class="vb"><button id="vpl"></button><span id="vtc"></span><button data-d="split" data-i="vcut" data-la="Tách"></button><button data-d="del" data-i="vdel" data-la="Xoá"></button><button data-d="add" data-i="vadd" data-la="Thêm video"></button></div><div id="vdh"></div>`;
    for (const b of r.querySelectorAll("[data-d]")) { b.innerHTML = ic(b.dataset.i); b.setAttribute("aria-label", L(b.dataset.la)); b.onclick = () => DO[b.dataset.d](); } $("#vpl").onclick = () => playing ? pause() : play();
    bar = new VDai($("#vdh"), {
      thumb, seek: (t, done) => { if (playing) pause(true); seek(t, !done, true); }, sel: id => { if (id == null || id === sel && at(T).some(l => l.c.id === id)) return; if (playing) pause(true); const i = ix(id); if (i < 0) return; sync(); sel = id; link(); T = VTIME.starts(p)[i] + (VTIME.overlap(p, i) || 0) + .001; bar.set(p, sel); bar.time(T); seek(T); },
      trim: (id, side, s, ph) => { const c = p.clips[ix(id)]; if (!c) return; if (ph === "bắt đầu") { if (playing) pause(true); sync(); sel = id; trimT = T; return; } if (ph === "đang") return look(c, side === "a" ? s : s - .02); if (side === "a") c.start = cl(s, 0, c.end - .05); else c.end = cl(s, c.start + .05, c.duration); const t = VTIME.starts(p)[ix(id)]; T = side === "a" ? t + .001 : t + VTIME.len(c) - .03; after(); },
      move, cut: i => { sel = p.clips[cl(i, 1, p.clips.length - 1)]?.id || sel; T = VTIME.starts(p)[ix(sel)] + .01; fxk = 1; tab = "vfx"; bar.set(p, sel); seek(T); panel(); }, music: () => { tab = "vsnd"; panel(); }, text: () => { tab = "vtxt"; panel(); },
    });
  }
  let lkW = null, lkR = false;
  async function look(c, s) { lkW = [c, s]; if (lkR) return; lkR = true; try { while (lkW) { const [c, s] = lkW; lkW = null; const f = await PV.rd(c, [c.id]).exact(s, true); if (f && on) { last = [{ i: ix(c.id), t: 0, s, c, f }]; PV.frame(T, last, { ...opt(), bare: 1 }); } } } finally { lkR = false; } }

  // ——— Bảng công cụ ———
  const act = (i, n, fn, o) => { const q = el("button", o ? "on" : "", ic(i) + `<span>${L(n)}</span>`); q.setAttribute("aria-label", L(n)); q.onclick = fn; return q; }, grid = (b, R) => { const w = el("div", "bl"); for (const r of R) { const d = el("div", "br"); for (const x of r) d.append(act(...x)); w.append(d); } b.append(w); };
  const chips = (b, A, onk, fn) => { const r = el("div", "row"); for (const [k, n, sty] of A) { const q = el("button", "chip" + (onk(k) ? " on" : "")); q.textContent = n; if (sty) q.style.fontFamily = sty; q.setAttribute("aria-pressed", !!onk(k)); q.onclick = () => fn(k); r.append(q); } b.append(r); setTimeout(() => { const o = r.querySelector(".on"); if (o && r.scrollWidth > r.clientWidth) r.scrollLeft = o.offsetLeft - r.clientWidth / 2 + o.offsetWidth / 2; }); return r; };
  const list = k => VTIME.LIST[k].map(x => [x[0], en ? x[2] : x[1]]), pc = v => Math.round(v * 100) + "%", sec = v => (en ? v.toFixed(1) : v.toFixed(1).replace(".", ",")) + "s", wrap = b => { const w = el("div", "ls"); b.append(w); return w; }, live = () => { sig = ""; draw(); };
  const sl = (w, n, get, set, a, z, stp, lab, goc) => { const r = slider(n, get, set, a, z, stp, null, lab); if (goc != null) r.goc = goc; w.append(r); return r; }, tog = (b, A) => { const r = el("div", "row vtg"); for (const [n, v, fn] of A) { const q = el("button", "chip" + (v ? " on" : "")); q.textContent = L(n); q.setAttribute("aria-pressed", !!v); q.onclick = fn; r.append(q); } b.append(r); };
  let fxk = 0, fxs = "";
  // Chiều cao: bảng chỉ lấy đủ chỗ cho nút và thanh, phần còn lại dành cho hình
  const dat = (r, b) => { const s = $("#body").style; s.setProperty("--rh", r + "px"); s.setProperty("--bh", b + "px"); }, nd = () => { let n = 6; for (const c of $("#body").children) n += c.offsetHeight + 3; return n; };
  function cao(H, A) { for (const w of $("#body").querySelectorAll(".ls")) w.style.removeProperty("--rh"); dat(30, 36); const a = nd(); dat(46, 50); const z = nd(), q = H - A; return Math.max(130, q >= z ? H - z : q >= a ? A : H - a); }
  function gian() { const b = $("#body"); for (const w of b.querySelectorAll(".ls")) w.style.removeProperty("--rh"); dat(30, 36); const n = b.querySelectorAll(".sl,.br").length, k = n ? Math.max(0, b.clientHeight - nd()) / n : 0; dat(Math.min(46, 30 + k), Math.min(50, 36 + k)); }
  const tabs = {
    vclip(b) {
      const c = C(), i = ix(sel), w0 = p.clips.length; grid(b, [[["vcut", "Tách", DO.split], ["vin", "Cắt đầu", DO.head], ["vout", "Cắt đuôi", DO.tail], ["vdup", "Nhân đôi", DO.dup], ["vrev", "Phát ngược", DO.rev], ["vfrz", "Đứng hình", DO.frz]], [["vleft", "Lên trước", DO.left], ["vright", "Ra sau", DO.right], ["vbeat", "Theo nhịp", DO.beats], [c.volume > 0 ? "vsnd" : "vmute", c.volume > 0 ? "Tắt tiếng" : "Bật tiếng", DO.mute], ["vadd", "Thêm", DO.add], ["vdel", "Xoá", DO.del]]]);
      const w = wrap(b); sl(w, "Điểm đầu", () => c.start, v => { c.start = cl(v, 0, c.end - .1); BT = null; bar.set(p, sel); T = VTIME.starts(p)[i] + .001; seek(T, true); }, 0, c.duration, .02, sec, 0); sl(w, "Điểm cuối", () => c.end, v => { c.end = cl(v, c.start + .1, c.duration); BT = null; bar.set(p, sel); T = VTIME.starts(p)[i] + VTIME.len(c) - .03; seek(T, true); }, 0, c.duration, .02, sec, c.duration); sl(w, "Tiếng đoạn", () => c.volume, v => { c.volume = v; }, 0, 4, .01, pc, 1);
    },
    vspd(b) {
      const c = C(), V = [.25, .5, 1, 1.5, 2, 4]; chips(b, V.map(v => [v, (en ? String(v) : String(v).replace(".", ",")) + "×"]), v => Math.abs(c.speed - v) < .01, v => { keepAt(c => { c.speed = v; }); commit(); panel(true); });
      const w = wrap(b); sl(w, "Tốc độ", () => Math.log2(c.speed), v => { const x = 2 ** v, n = [.25, .5, .75, 1, 1.5, 2, 3, 4, 6, 8].find(q => Math.abs(Math.log2(q) - v) < .035); keepAt(c => { c.speed = n || +cl(x, .1, 8).toFixed(3); }); }, Math.log2(.1), 3, .01, v => (2 ** v).toFixed(2).replace(/\.?0+$/, "").replace(".", en ? "." : ",") + "×", 0);
      b.append(el("p", "vh", L("Kiểu nhanh chậm"))); chips(b, list("cv"), k => c.curve === k, k => { keepAt(c => { c.curve = k; }); commit(); panel(true); }); if (c.curve !== "none") { const q = wrap(b); sl(q, "Vùng từ", () => c.curveLo, v => keepAt(c => { c.curveLo = cl(v, 0, c.curveHi - .1); }), 0, 1, .01, pc, 0); sl(q, "Vùng đến", () => c.curveHi, v => keepAt(c => { c.curveHi = cl(v, c.curveLo + .1, 1); }), 0, 1, .01, pc, 1); }
    },
    vfx(b) {
      const c = C(), i = ix(sel), f = el("div", "fr"); f.append(seg([["Hiệu ứng"], ["Chuyển cảnh"]], fxk, k => { fxk = k; panel(); }, [c.fx.length > 0, i > 0 && c.trans !== "none"])); b.append(f);
      if (!fxk) { if (!c.fx.some(x => x.kind === fxs)) fxs = c.fx[c.fx.length - 1]?.kind || ""; const r = chips(b, list("fx"), k => c.fx.some(x => x.kind === k), k => { const j = c.fx.findIndex(x => x.kind === k); if (j >= 0 && fxs === k) c.fx.splice(j, 1); else if (j < 0) { c.fx.push({ kind: k, amount: .5, rate: .5 }); if (c.fx.length > 3) c.fx.shift(); } fxs = k; live(); commit(); panel(true); }); r.classList.add("vw"); const x = c.fx.find(x => x.kind === fxs); if (x) { const w = wrap(b); sl(w, "Mức", () => x.amount, v => { x.amount = v; live(); }, 0, 1, .01, pc, .5); sl(w, "Nhịp", () => x.rate, v => { x.rate = v; live(); }, 0, 1, .01, pc, .5); } return; }
      if (!i) return b.append(el("p", "vh", L("Đoạn đầu không có chỗ nối. Chọn đoạn sau để đặt chuyển cảnh."))); const r = chips(b, list("tr"), k => c.trans === k, k => { sync(); c.trans = k; BT = null; bar.set(p, sel); T = VTIME.starts(p)[i] + (k === "none" ? .01 : c.transDur / 2); seek(T); commit(); panel(true); }); r.classList.add("vw");
      if (c.trans !== "none") { const w = wrap(b); sl(w, "Thời gian", () => c.transDur, v => { c.transDur = v; BT = null; bar.set(p, sel); T = VTIME.starts(p)[i] + v / 2; seek(T, true); }, .2, 2, .05, sec, .6); tog(b, [["Cho mọi chỗ nối", false, () => { p.clips.forEach((q, j) => { if (j) { q.trans = c.trans; q.transDur = c.transDur; } }); after(); }]]); }
    },
    vsnd(b) {
      const m = p.music, f = el("div", "row"), q = el("button", "chip", ic("vmus")); q.append(m ? m.name || L("Nhạc") : L("Thêm nhạc")); q.onclick = () => pickM.click(); f.append(q); const add = (n, fn) => { const x = el("button", "chip"); x.textContent = L(n); x.onclick = fn; f.append(x); }; if (m) { add("Theo nhịp", DO.beats); add("Bỏ nhạc", () => { p.music = null; after(); }); } b.append(f);
      const w = wrap(b); if (m) { sl(w, "Nhạc", () => m.volume, v => { m.volume = v; }, 0, 1.5, .01, pc, .8); sl(w, "Bắt đầu từ", () => m.offset, v => { m.offset = v; BT = null; bar.set(p, sel); }, 0, Math.max(.1, m.duration - .5), .1, tc, 0); } sl(w, "Tiếng gốc", () => p.originalVolume, v => { p.originalVolume = v; }, 0, 4, .01, pc, 1); sl(w, "Tiếng đoạn", () => C().volume, v => { C().volume = v; }, 0, 4, .01, pc, 1);
      tog(b, [...m ? [["Nhạc vào êm", m.fadeIn, () => { m.fadeIn = !m.fadeIn; after(); }], ["Nhạc ra êm", m.fadeOut, () => { m.fadeOut = !m.fadeOut; after(); }]] : [], ["Chống bể tiếng", p.limiter, () => { p.limiter = !p.limiter; after(); }]]);
    },
    vtxt(b) {
      const t = p.title, ch = () => { live(); bar.set(p, sel); commit(); panel(true); }, f = el("div", "row"), q = el("button", "chip vtx"); q.textContent = t.text.trim() || L("Nhập chữ"); q.onclick = () => type(); f.append(q); ["#fff", "#000", "#fdf1d6", "#e07a35"].forEach((c, i) => { const x = el("button", "vco" + (t.color === i ? " on" : "")); x.style.background = c; x.setAttribute("aria-label", L(["Chữ trắng", "Chữ đen", "Chữ vàng kem", "Chữ cam đất"][i])); x.onclick = () => { t.color = i; ch(); }; f.append(x); }); b.append(f); if (!t.text.trim()) return;
      chips(b, VCHU.FONTS.map(x => [x[1], L(x[0]), x[2]]), k => t.font === k, k => { t.font = k; ch(); }); chips(b, list("anim"), k => t.anim === k, k => { t.anim = k; ch(); }); const w = wrap(b); sl(w, "Cỡ chữ", () => t.size, v => { t.size = v; live(); }, .03, .15, .002, v => pc(v / .06), .06); sl(w, "Vị trí", () => t.y, v => { t.y = v; live(); }, .03, .95, .01, pc, .18);
      tog(b, [["Đậm", t.bold, () => { t.bold = !t.bold; ch(); }], ["Nền chữ", t.box, () => { t.box = !t.box; ch(); }], ["Bỏ chữ", false, () => { t.text = ""; ch(); }]]);
    },
    vfrm(b) {
      const R = [[0, "Gốc"], [9 / 16, "9:16"], [4 / 5, "4:5"], [1, "1:1"], [16 / 9, "16:9"]], f = el("div", "fr"), g = el("div", "fr"); f.append(seg(R.map(r => [r[1]]), Math.max(0, R.findIndex(r => Math.abs(r[0] - p.ratio) < .001)), k => { p.ratio = R[k][0]; after(); })); g.append(seg([["Lấp đầy"], ["Vừa khung hình"]], p.fill ? 0 : 1, k => { p.fill = !k; after(); })); b.append(f, g); tog(b, [["Mờ đầu", p.fadeIn, () => { p.fadeIn = !p.fadeIn; T = 0; after(); }], ["Mờ cuối", p.fadeOut, () => { p.fadeOut = !p.fadeOut; after(); }]]);
    },
  };
  function type() { const d = el("div", "dlg vty"), s = el("section"), t = el("textarea"), r = el("div", "row"), a = el("button", "big sec", L("Đóng")), k = el("button", "big", L("Xong")); t.value = p.title.text; t.maxLength = 160; t.rows = 3; t.placeholder = L("Chữ trên video"); t.oninput = () => { p.title.text = t.value; live(); }; const o = p.title.text, end = ok => { d.remove(); if (!ok) { p.title.text = o; } live(); bar.set(p, sel); commit(); panel(true); }; a.onclick = () => end(false); k.onclick = () => end(true); r.append(a, k); s.append(t, r); d.append(s); document.body.append(d); t.focus(); }
  const finn0 = finn; finn = function (b) { if (on) colorRow(b); finn0(b); }; const lr0 = lr; lr = function (b) { if (on) colorRow(b); lr0(b); };
  function colorRow(b) { if (p.clips.length < 2) return; const f = el("div", "fr"), c = C(); f.append(seg([["Cả video"], ["Đoạn này"]], own ? 1 : 0, k => { sync(); own = !!k; link(); draw(); panel(true); }, [false, !!c.g]), ibtn("vsun", "Cân sáng các đoạn", () => DO.light()), ibtn("vmat", "Khớp màu các đoạn", () => DO.match()), ibtn(c.g ? "x" : "vall", c.g ? "Bỏ màu riêng" : "Chép màu cho mọi đoạn", c.g ? DO.off : DO.all)); b.append(f); }

  // ——— Lưu video ———
  function wait(t) { const d = el("div", "dlg vwt"), s = el("section"), h = el("b", "", L(t)), g = el("progress"), n = el("p", "", L("Giữ màn hình mở tới khi xong.")), x = el("button", "big sec", L("Huỷ")), w = { stop: false, on(v) { g.value = v; h.textContent = L(t) + " " + Math.round(v * 100) + "%"; }, done() { d.remove(); end = true; lock?.release?.().catch(() => { }); } }; let lock = null, end = false; navigator.wakeLock?.request("screen").then(l => { if (end) l.release(); else lock = l; }).catch(() => { }); g.max = 1; g.value = 0; x.onclick = () => { w.stop = true; x.disabled = true; }; s.append(h, g, n, x); d.append(s); document.body.append(d); return w; }
  const near = f => [24, 25, 30, 50, 60].reduce((a, b) => Math.abs(b - f) < Math.abs(a - f) ? b : a), rate = (w, h, f) => Math.round(cl(w * h * Math.min(f, 60) * .26, 6e6, 9e7));
  function outOf() { const [w, h] = full(), k = p.size ? Math.min(1, p.size / Math.min(w, h)) : 1, f = p.fps || near(Math.min(60, med.get(p.clips[0].src).M.fps)); return [even(w * k), even(h * k), f]; }
  function saveUI() {
    if (busyV) return; if (playing) pause(); pop("Lưu video", u => { const draw1 = () => { u.innerHTML = ""; const [w, h, f] = outOf(), m = Math.min(...full()), Z = [[0, m >= 2000 ? "4K" : m + "p"], ...[1080, 720].filter(v => v < m - 8).map(v => [v, v + "p"])], a = el("div", "fr"), b = el("div", "fr"), i = el("p", "vh"), g = el("button", "big", L("Lưu video")); a.append(seg(Z.map(z => [z[1]]), Math.max(0, Z.findIndex(z => z[0] === p.size)), k => { p.size = Z[k][0]; keep(); draw1(); })); const Q = [0, 24, 30, 60]; b.append(seg(Q.map(q => [q ? String(q) : L("Gốc") + " " + near(Math.min(60, med.get(p.clips[0].src).M.fps))]), Math.max(0, Q.indexOf(p.fps)), k => { p.fps = Q[k]; keep(); draw1(); })); i.textContent = `${w} × ${h} · ${f} ${L("hình/giây")} · ${tc(tt())} · ${L("Khoảng").toLowerCase()} ${Math.max(1, Math.round((rate(w, h, f) + 192e3) * tt() / 8e6))} MB`; g.onclick = () => { u.closest(".dlg").remove(); save(); }; u.append(a, b, i, g); }; draw1(); });
  }
  async function make(o = {}) {      // dựng cả video ra tệp MP4
    const [w, h, fps] = o.size || outOf(), D = tt(), n = Math.max(1, Math.round(D * fps)), c = canvas(w, h), E = new Ve(new Engine(c), true); E.W = w; E.H = h; sync(); const q = J(p), mix = loud() ? mixer(q) : null; mix?.seek(0);
    try { return await VDOC.xuat({ w, h, fps, n, mix, rate: rate(w, h, fps), stop: o.stop, on: o.on, frame: async i => { const t = Math.min(i / fps, D - 1e-4), L = at(t), a = L.map(l => l.c.id); for (const l of L) { l.f = await E.rd(l.c, a).exact(l.s); if (!l.f) throw VDOC.bad("codec"); } E.frame(t, L, { sd: i % 997 }); return c; } }); } finally { const g = E.e.gl; E.free(); g.getExtension("WEBGL_lose_context")?.loseContext(); c.width = c.height = 1; }
  }
  async function save() {
    if (busyV) return; busyV = true; if (playing) pause(true); PV.shut(); const w = wait("Đang lưu video…");
    try {
      const z = outOf(), b = await make({ size: z, stop: () => w.stop, on: w.on }); outFile = new File([b], name + "_Fujix.mp4", { type: "video/mp4" }); URL.revokeObjectURL(outUrl); outUrl = URL.createObjectURL(b); const v = $("#ovid"); $("#oimg").hidden = true; v.hidden = false; v.src = outUrl; const can = navigator.canShare?.({ files: [outFile] }); $("#oshare").textContent = L(can ? "Lưu vào Ảnh" : "Tải video về"); $("#otx").textContent = `${z[0]} × ${z[1]} · ${z[2]} ${L("hình/giây")} · ${(b.size / 1e6).toFixed(1)} MB` + (can ? L(". Bấm nút rồi chọn “Lưu video”.") : ""); $("#out").hidden = false;
    } catch (e) { if (e.code === "stop") toast("Đã dừng"); else { console.error(e); toast("Chưa lưu được video"); } } finally { busyV = false; w.done(); if (on) seek(T); }
  }
  const sv0 = $("#save").onclick; $("#save").onclick = function (e) { if (on) return saveUI(); $("#oimg").hidden = false; $("#ovid").hidden = true; return sv0.call(this, e); }; const oc0 = $("#oclose").onclick; $("#oclose").onclick = function (e) { ovOff(); return oc0.call(this, e); };

  // ——— Gemini dựng video ———
  const VQ = ["Cắt theo nhịp nhạc", "Khớp màu các đoạn", "Cân sáng các đoạn", "Màu điện ảnh", "Hàn ấm", "Chuyển cảnh mượt", "Tách ở đây", "Đứng hình"];
  const LOC = [[/theo nh[iị]p|to the beat/i, () => DO.beats()], [/khớp màu các|match all/i, () => DO.match()], [/cân sáng các|balance all/i, () => DO.light()], [/^tách|^split/i, () => DO.split()], [/(đảo|phát) ngược|reverse/i, () => DO.rev()], [/đứng hình|freeze/i, () => DO.frz()], [/nhân đôi|duplicate/i, () => DO.dup()], [/chuyển cảnh mượt|smooth transition/i, () => { p.clips.forEach((c, i) => { if (i && c.trans === "none") { c.trans = "dissolve"; c.transDur = .6; } }); after(); }]];
  const gl0 = gchatLang; gchatLang = function () { gl0(); if (!on) return; $("#gq").innerHTML = ""; for (const q of VQ) { const b = el("button", "chip"); b.textContent = L(q); b.onclick = () => gsend(L(q)); $("#gq").append(b); } };
  const gs0 = gsend; gsend = function (ask) {
    if (!on) return gs0(ask); if (gbusy || busyV) return false; const h = LOC.find(x => x[0].test(ask)); if (h && ask.length < 40) { gsay("me", ask); h[1](); gsay("ai", L("Xong")); return true; } if (gref || !G.key || !navigator.onLine) return gs0(ask);
    if (playing) pause(true); sync(); gsay("me", ask); const w = gsay("ai wait", L("Gemini đang xem video…")); gbusy = true; $("#gs").disabled = true; $("#gb").classList.add("work"); const p0 = p, keys = Object.entries(GKEY).map(([k, v]) => [k, v[0], v[1], v[2]]), looks = LOOKS.map(l => lname(l));
    (async () => {
      const im = p.clips.slice(0, 10).map(c => { const s = ctxs.get(c.k).sn, k = Math.min(1, 512 / Math.max(s.width, s.height)), o = canvas(Math.round(s.width * k), Math.round(s.height * k)); o.getContext("2d").drawImage(s, 0, 0, o.width, o.height); return b64(o); });
      const r = VGEM.apply(p, await G.ask(VGEM.prompt(p, { ask, history: gpast.slice(-4), sel: ix(sel), time: T, looks, keys, taste: "", en }), im), { looks, keys, sel: ix(sel) }); if (!on || p !== p0) return w.remove(); w.remove(); p = r.p; if (ix(sel) < 0) sel = p.clips[0].id; if (r.select != null && p.clips[r.select]) { sel = p.clips[r.select].id; T = VTIME.starts(p)[r.select] + .01; } if (r.at != null) T = r.at; own = own && !!C().g; link();
      if (r.look != null) { st.look = r.look < 0 ? "" : LOOKS[r.look].i; st.str = 1; delete st.nl; } if (r.lookAmount != null) st.str = r.lookAmount; if (Object.keys(r.set).length) { Object.assign(st.u, r.set); delete st.nu; } after();
      const map = { light: () => DO.light(1), clear: () => { const q = lrun("làm trong", J(st)); Object.assign(st, q[0], { dr: 0 }); after(); }, shots: () => DO.match(1), beats: DO.beats, split: DO.split, freeze: DO.frz, reverse: DO.rev, duplicate: DO.dup, play, save: saveUI, tiktok: () => { p.ratio = 9 / 16; p.fill = true; after(); saveUI(); }, undo: () => go(-1) }; let ask2 = false; for (const d of r.do) { if (d === "add_video" || d === "add_music") ask2 = true; else await map[d]?.(); }
      gsay("ai", (r.say || L("Xong")) + (ask2 ? " " + L("Mở bảng chọn tệp bằng nút dấu cộng nhé.") : "")); gpast.push(ask);
    })().catch(e => { w.remove(); const m = gsay("ai err", e.message || L("Chưa làm được, bạn thử lại")); if (e.key) m.onclick = () => gkey(true); }).finally(() => { gbusy = false; $("#gs").disabled = false; $("#gb").classList.remove("work"); }); return true;
  };

  // ——— Nối với trang ảnh ———
  const ss0 = scSplit; scSplit = function () { if (!on) return ss0(); if (playing || !last.length) return; const F = last.map(l => ({ ...l, c: p.clips[ix(l.c.id)] || l.c, f: null })); PV.frame(T, F, { n: 33 }); const d = grab(); PV.frame(T, F, opt()); scEd = d; scKey = scNow(); scRun(d); };
  const rb0 = rebase; rebase = function () { return on ? draw() : rb0.apply(this, arguments); }; const hd0 = hdDraw; hdDraw = function () { if (!on) return hd0.apply(this, arguments); }; const ef0 = ensureFix; ensureFix = function () { return on ? draw() : ef0.apply(this, arguments); };
  const of0 = openFile; openFile = async function (f, ...a) { if (f && !a.length && isVid(f)) return open([f], on); const was = on; if (on) leave(); try { return await of0.call(this, f, ...a); } finally { if (was && !S && !on) home(true); } }; const hm0 = home; home = function (o) { if (on && o) leave(); return hm0.call(this, o); }; const ft0 = fit; let ftW = 0; fit = function () { const r = ft0.apply(this, arguments); if (on && tab in tabs) gian(); else if (on) rhOff(); if (on && bar) { const w = $("#vdh").clientWidth; if (w && w !== ftW) { ftW = w; bar.lay(); } } return r; };
  const pn0 = panel; panel = function () { const r = pn0.apply(this, arguments); pn = sel; return r; };
  const al0 = applyLang; applyLang = function () { const r = al0.apply(this, arguments); for (const b of [...document.querySelectorAll("#vt [data-la]"), ...vn]) { b.setAttribute("aria-label", L(b.dataset.la)); const s = b.querySelector("small"); if (s) s.textContent = L(b.dataset.la); } if (on) { gchatLang(); clkS = ""; clk1(); } return r; };
  const inf0 = $("#inf").onclick; $("#inf").onclick = function (e) { if (!on) return inf0.call(this, e); pop("Thông tin video", u => { const z = med.get(C().src), M = z.M; for (const [n, v] of [["Tệp video", z.name], ["Cỡ video", `${M.W} × ${M.H}`], ["Số hình mỗi giây", +M.fps.toFixed(2)], ["Độ dài", tc(M.dur)], ["Kiểu nén", nen(M.v.codec) + (M.hdr ? " · HDR" : "")], ["Dung lượng", (z.blob.size / 1e6).toFixed(1) + " MB"]]) { const r = el("div", "cpr"), a = el("span"), b = el("b"); a.textContent = L(n); b.textContent = v; r.append(a, b); u.append(r); } }); };
  let dn = null, tp = [0, 0]; const stg = $("#stage"); stg.addEventListener("pointerdown", e => { dn = on && e.isPrimary && !e.target.closest("button,input") && !cmp ? [e.clientX, e.clientY, performance.now()] : null; }); stg.addEventListener("pointerup", e => { if (!dn || !on || wbOn || curveOn) return; const [x, y, t] = dn; dn = null; if (Math.hypot(e.clientX - x, e.clientY - y) < 7 && performance.now() - t < 210) { const n = performance.now(), dbl = n - tp[0] < 320; if (playing) { pause(dbl); if (dbl) { tp[0] = 0; return seek(tp[1]); } } else { tp = [n, T]; if (dbl) tp[0] = 0; play(); } } });
  addEventListener("keydown", e => { if (!on || e.target.closest?.("input,textarea,select") || document.querySelector(".dlg:not([hidden]),#out:not([hidden]),#gk:not([hidden])") || e.metaKey || e.ctrlKey) return; const f = 1 / near(med.get(C().src).M.fps), k = { " ": () => playing ? pause() : play(), s: DO.split, S: DO.split, Backspace: DO.del, Delete: DO.del, ArrowLeft: () => seek(T - f), ArrowRight: () => seek(T + f) }[e.key]; if (k) { e.preventDefault(); e.stopImmediatePropagation(); k(); } }, true);
  const vn = []; for (const [k, n, i] of [["vclip", "Đoạn", "vclip"], ["vspd", "Tốc độ", "vspd"], ["vfx", "Hiệu ứng", "vfx"], ["vsnd", "Âm thanh", "vsnd"], ["vtxt", "Chữ", "vtxt"], ["vfrm", "Khung", "vfrm"]]) { const q = el("button", "v n-" + k, ic(i) + `<small>${L(n)}</small>`); q.dataset.la = n; q.setAttribute("aria-label", L(n)); q.onclick = () => navGo(k); vn.push(q); }
  function goV() { if (on) return; if (p?.clips.length) return enter(); if (!saved?.src.some(s => s.ok !== false)) return pick(); pop("Dựng video", u => { const a = el("button", "big", L("Tiếp tục video đang làm")), b = el("button", "big sec", L("Chọn video mới")); a.onclick = () => { u.closest(".dlg").remove(); resume(); }; b.onclick = () => { u.closest(".dlg").remove(); pick(); }; u.append(a, b); }); }
  db("get", null, "vid").then(o => { if (o && !saved) saved = o; sweep(true); }).catch(() => { }); $("#mvid").onclick = () => { menu(false); goV(); }; $("#mvnew").onclick = () => { menu(false); pick(); };
  return { get on() { return on; }, get p() { return p; }, get T() { return T; }, get playing() { return playing; }, get sel() { return sel; }, get busy() { return busyV; }, get PV() { return PV; }, get tag() { const M = med.get(C().src).M, m = Math.min(M.W, M.H); return M.hdr ? "HDR" : m >= 2000 ? "4K" : m + "p"; }, med, ctxs, mm, tabs, cao, is: isVid, open, go: goV, leave, enter, resume, play, pause, seek, make, save, saveUI, DO, music, at, step, load, full, outOf };
})();
