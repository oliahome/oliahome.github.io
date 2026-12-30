// Dòng thời gian video kiểu CapCut (thuần JS, tối ưu Safari iPhone 26+)
// Chỉ xuất duy nhất biến toàn cục VDai
var VDai = (function () {
  "use strict";

  var CLIP_H = 44;        // chiều cao dải phim (px) — tổng 2+13+2+44+2+15+2+14+2 = 96px vừa khít max-height
  var RUL_H = 13;         // chiều cao thước giờ (px)
  var MUS_H = 15;         // chiều cao dải nhạc (px)
  var TXT_H = 14;         // chiều cao dải chữ (px)
  var GAP = 2;            // khe giữa các đoạn (px)
  var MIN_W = 24;         // bề rộng tối thiểu mỗi đoạn (px)
  var MIN_PPS = 12;       // thu nhỏ tối đa (px/giây)
  var MAX_PPS = 220;      // phóng to tối đa (px/giây)
  var TILE_W = 512;       // bề rộng tối đa mỗi ô canvas thước giờ (luôn ≤ 4096 px kể cả retina)
  var MAX_CV = 4096;      // giới hạn cứng cạnh canvas

  // Chuỗi CSS chuẩn, mọi lớp đều bắt đầu bằng "vd-"
  var CSS = [
    ".vd-root{position:relative;width:100%;max-height:96px;overflow:hidden;background:var(--bg,#121212);color:var(--t,#f2f2f4);font:10px/1.2 -apple-system,system-ui,sans-serif;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;box-sizing:border-box}",
    ".vd-root *{box-sizing:border-box}",
    ".vd-root [hidden]{display:none!important}",
    ".vd-band{position:relative;left:0;top:0;will-change:transform;padding:2px 0;display:flex;flex-direction:column;gap:2px}",
    ".vd-rul{position:relative;height:" + RUL_H + "px;flex:none;pointer-events:none}",
    ".vd-rul-cv{position:absolute;top:0;height:" + RUL_H + "px;display:block;pointer-events:none}",
    ".vd-trk{position:relative;height:" + CLIP_H + "px;flex:none}",
    ".vd-clip{position:absolute;top:0;height:" + CLIP_H + "px;border-radius:5px;background:var(--c,#2b2b2b);overflow:visible;cursor:pointer;will-change:transform}",
    ".vd-clip-in{position:relative;width:100%;height:100%;border-radius:5px;overflow:hidden;background:var(--c,#2b2b2b);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.14)}",
    ".vd-sel>.vd-clip-in{box-shadow:inset 0 0 0 2px #fff}",
    ".vd-drag{z-index:10;opacity:.92;box-shadow:0 6px 18px rgba(0,0,0,.65)}",
    ".vd-drag>.vd-clip-in{box-shadow:inset 0 0 0 2px #fff}",
    ".vd-th{position:absolute;inset:0;display:flex;overflow:hidden;pointer-events:none}",
    ".vd-cell{flex:1 1 0;min-width:0;height:100%;overflow:hidden;background:var(--c,#2b2b2b)}",
    ".vd-img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}",
    ".vd-lbl{position:absolute;left:3px;bottom:2px;display:flex;gap:2px;align-items:center;pointer-events:none;z-index:2}",
    ".vd-sel .vd-lbl{left:12px}",
    ".vd-tag{padding:1px 3px;border-radius:3px;background:rgba(0,0,0,.58);color:#fff;font-size:8.5px;font-weight:600;font-variant-numeric:tabular-nums;line-height:1.1}",
    ".vd-hd{position:absolute;top:-2px;width:26px;height:" + (CLIP_H + 4) + "px;display:flex;align-items:center;z-index:6;cursor:ew-resize;touch-action:none}",
    ".vd-hd-a{left:-12px;justify-content:flex-start;padding-left:2px}",
    ".vd-hd-b{right:-12px;justify-content:flex-end;padding-right:2px}",
    ".vd-hd-bar{width:11px;height:" + CLIP_H + "px;border-radius:4px;background:#fff;color:#111;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;line-height:1;box-shadow:0 1px 4px rgba(0,0,0,.55)}",
    ".vd-cut{position:absolute;top:50%;width:20px;height:22px;margin:-11px 0 0 -10px;border-radius:11px;border:0;background:transparent;color:#121212;display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;padding:0;cursor:pointer;z-index:5;isolation:isolate}",
    ".vd-cut::before{content:\"\";position:absolute;left:0;top:1px;width:20px;height:20px;border-radius:50%;border:1.5px solid var(--bg,#121212);background:#f2f2f4;box-shadow:0 1px 3px rgba(0,0,0,.5);z-index:-1;pointer-events:none}",
    ".vd-cut-on{color:#fff}",
    ".vd-cut-on::before{background:var(--a,#878f9c)}",
    ".vd-cut-up{transform:translateY(-16px)}",
    ".vd-mus{position:relative;height:" + MUS_H + "px;flex:none;border-radius:3px;background:#219e73;color:#fff;overflow:hidden;cursor:pointer;display:flex;align-items:center;padding:0 5px;font-size:9px;font-weight:600;white-space:nowrap}",
    ".vd-mus-bt{position:absolute;top:0;bottom:0;width:1.5px;background:rgba(255,214,10,.8);pointer-events:none}",
    ".vd-mus-lbl{position:relative;z-index:1;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 2px rgba(0,0,0,.45)}",
    ".vd-txt{position:relative;height:" + TXT_H + "px;flex:none;border-radius:3px;background:#8c54d9;color:#fff;overflow:hidden;cursor:pointer;display:flex;align-items:center;padding:0 5px;font-size:9px;font-weight:600;white-space:nowrap}",
    ".vd-txt-lbl{overflow:hidden;text-overflow:ellipsis}",
    ".vd-ph{position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;background:#fff;box-shadow:0 0 3px rgba(0,0,0,.7);pointer-events:none;z-index:20}",
    ".vd-ph::before{content:\"\";position:absolute;top:0;left:-3px;width:8px;height:4px;border-radius:0 0 2px 2px;background:#fff}",
    ".vd-gap{position:absolute;top:-2px;width:3px;height:" + (CLIP_H + 4) + "px;margin-left:-1.5px;border-radius:2px;background:#ffd60a;pointer-events:none;z-index:12;box-shadow:0 0 6px rgba(255,214,10,.8)}"
  ].join("\n");

  // Hàm kẹp giá trị
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  // Định dạng giây m:ss
  function fmtRuler(t) {
    var s = Math.max(0, Math.round(t * 10) / 10);
    var m = Math.floor(s / 60);
    var r = Math.floor(s % 60);
    return m + ":" + (r < 10 ? "0" + r : r);
  }

  // Định dạng thời lượng đoạn
  function fmtDur(t) {
    return (Math.max(0, t)).toFixed(1) + "s";
  }

  // Đọc các trường của đoạn (tương thích cả tên Swift và tên ngắn của JS)
  function clipDur(c) {
    var d = c && (c.duration != null ? c.duration : (c.dur != null ? c.dur : 0));
    return isFinite(d) && d > 0 ? d : 0;
  }
  function clipStartSrc(c) {
    var a = c && (c.start != null ? c.start : (c.a != null ? c.a : 0));
    return isFinite(a) && a >= 0 ? a : 0;
  }
  function clipEndSrc(c) {
    var d = clipDur(c);
    var b = c && (c.end != null ? c.end : (c.b != null ? c.b : d));
    return isFinite(b) && b > 0 ? Math.min(d || b, b) : d;
  }
  function clipSpeed(c) {
    var sp = c && (c.speed != null ? c.speed : (c.sp != null ? c.sp : 1));
    return isFinite(sp) && sp > 0 ? sp : 1;
  }
  function clipTrans(c) {
    if (!c) return "none";
    var tr = c.trans != null ? c.trans : (c.tr != null ? c.tr : "none");
    return tr || "none";
  }
  function clipTransDur(c) {
    var td = c && (c.transDur != null ? c.transDur : (c.trd != null ? c.trd : 0.6));
    return isFinite(td) && td >= 0 ? td : 0.6;
  }
  function clipLen(c) {
    var vt = typeof window !== "undefined" ? window.VTIME : null;
    if (vt && typeof vt.len === "function") {
      var vl = vt.len(c);
      if (isFinite(vl) && vl > 0) return vl;
    }
    var a = clipStartSrc(c), b = clipEndSrc(c), sp = clipSpeed(c);
    return Math.max(0.05, (b - a) / sp);
  }
  function calcOverlap(p, i, lens) {
    var vt = typeof window !== "undefined" ? window.VTIME : null;
    if (vt && typeof vt.overlap === "function") {
      var vo = vt.overlap(p, i);
      if (isFinite(vo) && vo >= 0) return vo;
    }
    var cs = p && p.clips;
    if (!cs || i <= 0 || i >= cs.length) return 0;
    if (clipTrans(cs[i]) === "none") return 0;
    return Math.min(clipTransDur(cs[i]), lens[i] * 0.45, lens[i - 1] * 0.45);
  }
  function calcStarts(p, lens) {
    var vt = typeof window !== "undefined" ? window.VTIME : null;
    if (vt && typeof vt.starts === "function") {
      var vs = vt.starts(p);
      if (vs && vs.length === (p.clips ? p.clips.length : 0)) return vs;
    }
    var cs = (p && p.clips) || [];
    var out = [], cur = 0;
    for (var i = 0; i < cs.length; i++) {
      cur -= calcOverlap(p, i, lens);
      out.push(Math.max(0, cur));
      cur += lens[i];
    }
    return out;
  }
  function calcTotal(p, starts, lens) {
    var vt = typeof window !== "undefined" ? window.VTIME : null;
    if (vt && typeof vt.total === "function") {
      var tot = vt.total(p);
      if (isFinite(tot) && tot >= 0) return tot;
    }
    var n = lens.length;
    return n ? starts[n - 1] + lens[n - 1] : 0;
  }
  function calcBeats(p, total) {
    if (!p) return [];
    var vt = typeof window !== "undefined" ? window.VTIME : null;
    if (vt && typeof vt.beatTimes === "function") {
      var vb = vt.beatTimes(p);
      if (Array.isArray(vb)) return vb;
    }
    if (Array.isArray(p.beats) && p.beats.length) return p.beats;
    var m = p.music;
    if (!m || !Array.isArray(m.beats) || !m.beats.length) return [];
    var dur = m.duration != null ? m.duration : (m.dur != null ? m.dur : 0);
    var off = m.offset != null ? m.offset : (m.off != null ? m.off : 0);
    if (!dur || dur <= 0.05) return m.beats.slice();
    var out = [], cur = 0;
    off = Math.min(Math.max(0, off), Math.max(0, dur - 0.5));
    while (cur < total - 0.01 && dur - off > 0.05 && out.length < 2000) {
      for (var i = 0; i < m.beats.length; i++) {
        var b = m.beats[i];
        if (b >= off) {
          var t = b - off + cur;
          if (t < total) out.push(t);
        }
      }
      cur += dur - off;
      off = 0;
    }
    return out;
  }
  function getTitleText(p) {
    if (!p) return "";
    if (p.title && typeof p.title.text === "string") return p.title.text;
    if (p.title && typeof p.title.t === "string") return p.title.t;
    if (typeof p.text === "string") return p.text;
    return "";
  }
  function getMusicName(p) {
    var m = p && p.music;
    if (!m) return "";
    return m.name || m.n || (typeof L === "function" ? L("Nhạc") : "Nhạc");
  }

  // Biểu tượng nhỏ cho nút chuyển cảnh
  var TR_ICON = {
    none: "┼",
    dissolve: "◐",
    black: "●",
    white: "○",
    slideLeft: "←",
    slideUp: "↑",
    wipe: "◧",
    zoom: "+",
    blur: "◌",
    spin: "↻",
    whip: "»",
    flashZoom: "⚡",
    glitch: "≈",
    circle: "◎",
    bounce: "↕"
  };

  // Bơm CSS một lần duy nhất khi khởi tạo
  function injectCSS() {
    if (typeof document === "undefined") return;
    if (document.getElementById("vd-style")) return;
    var st = document.createElement("style");
    st.id = "vd-style";
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function VDai(host, cb) {
    this.host = host;
    this.cb = cb || {};
    this.p = { clips: [] };
    this.selId = null;
    this.curT = 0;
    this.pps = 50;
    this.w = 375;
    this.lens = [];
    this.starts = [];
    this.widths = [];
    this.pos = [];
    this.total = 0;
    this.totalW = 0;
    this.beats = [];

    // Bộ đệm phần tử DOM để không nháy khi set()
    this.clipEls = new Map();   // id -> { el, inEl, thEl, lblEl, hdA, hdB, durTag, spTag, imgKey, n }
    this.cutEls = [];
    this.thumbCache = new Map(); // key -> src/node
    this.rulTiles = new Map();   // tileIndex -> canvas

    // Trạng thái tương tác
    this.ptrs = new Map();
    this.mode = null;           // null | "scrub" | "pinch" | "trim" | "move"
    this.scrubStart = null;
    this.pinch = null;
    this.trimSt = null;
    this.moveSt = null;
    this.holdTimer = 0;
    this.samples = [];
    this.inertiaRaf = 0;
    this.inertVx = 0;
    this.inertLast = 0;
    this.rafSeek = 0;
    this.pendingT = null;
    this.rulRaf = 0;
    this.gen = 0;

    injectCSS();
    this._build();
    this._bind();
    this.lay();
  }

  VDai.CSS = CSS;

  // Dựng khung DOM cơ bản
  VDai.prototype._build = function () {
    var root = document.createElement("div");
    root.className = "vd-root";

    var band = document.createElement("div");
    band.className = "vd-band";

    var rul = document.createElement("div");
    rul.className = "vd-rul";

    var trk = document.createElement("div");
    trk.className = "vd-trk";

    var gapEl = document.createElement("div");
    gapEl.className = "vd-gap";
    gapEl.hidden = true;
    trk.appendChild(gapEl);

    var mus = document.createElement("div");
    mus.className = "vd-mus";
    mus.hidden = true;
    var musLbl = document.createElement("span");
    musLbl.className = "vd-mus-lbl";
    mus.appendChild(musLbl);

    var txt = document.createElement("div");
    txt.className = "vd-txt";
    txt.hidden = true;
    var txtLbl = document.createElement("span");
    txtLbl.className = "vd-txt-lbl";
    txt.appendChild(txtLbl);

    band.appendChild(rul);
    band.appendChild(trk);
    band.appendChild(mus);
    band.appendChild(txt);

    var ph = document.createElement("div");
    ph.className = "vd-ph";

    root.appendChild(band);
    root.appendChild(ph);

    this.host.innerHTML = "";
    this.host.appendChild(root);

    this.root = root;
    this.band = band;
    this.rul = rul;
    this.trk = trk;
    this.gapEl = gapEl;
    this.mus = mus;
    this.musLbl = musLbl;
    this.txt = txt;
    this.txtLbl = txtLbl;
    this.ph = ph;
  };

  // Tính lại kích thước và toạ độ mọi đoạn
  VDai.prototype._calc = function () {
    var cs = (this.p && this.p.clips) || [];
    var n = cs.length;
    var lens = new Array(n);
    for (var i = 0; i < n; i++) lens[i] = clipLen(cs[i]);
    var starts = calcStarts(this.p, lens);
    var widths = new Array(n);
    var pos = new Array(n);
    var x = 0;
    for (var j = 0; j < n; j++) {
      var w = Math.max(MIN_W, lens[j] * this.pps);
      widths[j] = w;
      pos[j] = x;
      x += w + GAP;
    }
    this.lens = lens;
    this.starts = starts;
    this.widths = widths;
    this.pos = pos;
    this.totalW = n ? x - GAP : 0;
    this.total = calcTotal(this.p, starts, lens);
    this.beats = calcBeats(this.p, this.total);
  };

  // Chuyển giây → px trên band
  VDai.prototype.xOf = function (t) {
    var cs = (this.p && this.p.clips) || [];
    var n = cs.length;
    if (!n) return 0;
    var st = this.starts, w = this.widths, l = this.lens, pos = this.pos;
    if (t <= 0) return 0;
    for (var i = 0; i < n; i++) {
      var next = i + 1 < n ? st[i + 1] : Infinity;
      if (t < next || i === n - 1) {
        var spanX = i + 1 < n ? Math.max(0.01, st[i + 1] - st[i]) : Math.max(0.01, l[i]);
        var frac = clamp((t - st[i]) / spanX, 0, 1);
        return pos[i] + frac * w[i];
      }
    }
    return this.totalW;
  };

  // Chuyển px trên band → giây
  VDai.prototype.tOf = function (px) {
    var cs = (this.p && this.p.clips) || [];
    var n = cs.length;
    if (!n) return 0;
    var st = this.starts, w = this.widths, l = this.lens, pos = this.pos;
    if (px <= 0) return 0;
    for (var i = 0; i < n; i++) {
      var end = pos[i] + w[i] + GAP;
      if (px < end || i === n - 1) {
        var frac = clamp((px - pos[i]) / Math.max(1, w[i]), 0, 1);
        var spanT = i + 1 < n ? Math.max(0.01, st[i + 1] - st[i]) : Math.max(0.01, l[i]);
        var maxT = i + 1 < n ? Math.max(st[i], st[i + 1] - 1e-4) : this.total;
        return clamp(st[i] + frac * spanT, 0, maxT);
      }
    }
    return this.total;
  };

  // Cập nhật dữ liệu dự án & đoạn đang chọn (chỉ vẽ phần đổi, không nháy)
  VDai.prototype.set = function (p, selId) {
    this.p = p && Array.isArray(p.clips) ? p : { clips: [] };
    this.selId = selId != null ? selId : null;
    this.curT = clamp(this.curT, 0, Math.max(0, this.total));
    this._calc();
    this.curT = clamp(this.curT, 0, this.total);
    this._renderClips();
    this._renderExtras();
    this._applyTime();
    this._schedRuler(true);
    return this;
  };

  // Chỉ trượt transform — cực nhẹ cho 60 fps
  VDai.prototype.time = function (T) {
    if (this.mode === "trim") return this;
    this.curT = clamp(isFinite(T) ? T : 0, 0, this.total);
    this._applyTime();
    return this;
  };

  // Cập nhật khi đổi cỡ màn hình
  VDai.prototype.lay = function () {
    var r = this.root.getBoundingClientRect();
    this.w = Math.max(1, r.width || this.host.clientWidth || 375);
    this._calc();
    this._renderClips();
    this._renderExtras();
    this._applyTime();
    this._schedRuler(true);
    return this;
  };

  VDai.prototype._applyTime = function () {
    var half = this.w * 0.5;
    var tx = half - this.xOf(this.curT);
    this.band.style.transform = "translate3d(" + tx.toFixed(2) + "px,0,0)";
    this._schedRuler(false);
  };

  // Tạo phần tử DOM cho một đoạn mới
  VDai.prototype._makeClipEl = function (c) {
    var el = document.createElement("div");
    el.className = "vd-clip";
    el.dataset.id = String(c.id);

    var inEl = document.createElement("div");
    inEl.className = "vd-clip-in";

    var thEl = document.createElement("div");
    thEl.className = "vd-th";

    var lblEl = document.createElement("div");
    lblEl.className = "vd-lbl";
    var durTag = document.createElement("span");
    durTag.className = "vd-tag";
    var spTag = document.createElement("span");
    spTag.className = "vd-tag";
    spTag.hidden = true;
    lblEl.appendChild(durTag);
    lblEl.appendChild(spTag);

    inEl.appendChild(thEl);
    inEl.appendChild(lblEl);

    var hdA = document.createElement("div");
    hdA.className = "vd-hd vd-hd-a";
    hdA.dataset.side = "a";
    hdA.innerHTML = "<div class=\"vd-hd-bar\">‹</div>";

    var hdB = document.createElement("div");
    hdB.className = "vd-hd vd-hd-b";
    hdB.dataset.side = "b";
    hdB.innerHTML = "<div class=\"vd-hd-bar\">›</div>";

    el.appendChild(inEl);
    el.appendChild(hdA);
    el.appendChild(hdB);

    return { el: el, inEl: inEl, thEl: thEl, lblEl: lblEl, hdA: hdA, hdB: hdB, durTag: durTag, spTag: spTag, imgKey: "", n: 0 };
  };

  // Vẽ/cập nhật danh sách đoạn & nút chuyển cảnh (tái sử dụng DOM, tránh nháy)
  VDai.prototype._renderClips = function () {
    var cs = this.p.clips || [];
    var seen = new Set();
    var self = this;

    this.trk.style.width = Math.max(this.w, this.totalW + 40) + "px";

    for (var i = 0; i < cs.length; i++) {
      var c = cs[i];
      var id = String(c.id);
      seen.add(id);
      var rec = this.clipEls.get(id);
      if (!rec) {
        rec = this._makeClipEl(c);
        this.clipEls.set(id, rec);
        this.trk.appendChild(rec.el);
      }

      var w = this.widths[i];
      var isSel = this.selId != null && String(this.selId) === id;
      rec.el.dataset.idx = String(i);
      rec.el.style.left = this.pos[i].toFixed(2) + "px";
      rec.el.style.width = w.toFixed(2) + "px";
      rec.el.classList.toggle("vd-sel", isSel);
      rec.el.style.zIndex = isSel ? "3" : "1";
      rec.hdA.hidden = !isSel;
      rec.hdB.hidden = !isSel;
      rec.durTag.textContent = fmtDur(this.lens[i]);
      var sp = clipSpeed(c);
      if (Math.abs(sp - 1) > 0.02) {
        rec.spTag.hidden = false;
        rec.spTag.textContent = sp.toFixed(1) + "x";
      } else {
        rec.spTag.hidden = true;
      }

      // Cập nhật ảnh xem trước theo độ rộng hiện tại
      var s0 = clipStartSrc(c), s1 = clipEndSrc(c);
      var n = Math.max(1, Math.min(24, Math.ceil(w / Math.round(CLIP_H * 1.15))));
      var key = id + "|" + n + "|" + Math.round(s0 * 2) + "|" + Math.round(s1 * 2);
      if (rec.imgKey !== key) {
        rec.imgKey = key;
        this._fillThumbs(rec, c, s0, s1, n);
      }
    }

    // Xoá các đoạn đã bị gỡ khỏi dự án
    this.clipEls.forEach(function (rec, id) {
      if (!seen.has(id)) {
        if (rec.el.parentNode) rec.el.parentNode.removeChild(rec.el);
        self.clipEls.delete(id);
      }
    });

    // Cập nhật nút tròn chuyển cảnh ở các mối nối
    var needCuts = Math.max(0, cs.length - 1);
    while (this.cutEls.length < needCuts) {
      var bt = document.createElement("button");
      bt.type = "button";
      bt.className = "vd-cut";
      this.trk.appendChild(bt);
      this.cutEls.push(bt);
    }
    while (this.cutEls.length > needCuts) {
      var rm = this.cutEls.pop();
      if (rm.parentNode) rm.parentNode.removeChild(rm);
    }
    for (var j = 1; j < cs.length; j++) {
      var btn = this.cutEls[j - 1];
      var tr = clipTrans(cs[j]);
      var on = tr !== "none";
      var nearSel = this.selId != null && (String(this.selId) === String(cs[j].id) || String(this.selId) === String(cs[j - 1].id));
      btn.dataset.cut = String(j);
      btn.style.left = (this.pos[j] - GAP * 0.5).toFixed(2) + "px";
      btn.textContent = TR_ICON[tr] || "◆";
      btn.setAttribute("aria-label", (typeof L === "function" ? L("Chuyển cảnh") : "Chuyển cảnh") + " " + j);
      btn.classList.toggle("vd-cut-on", on);
      btn.classList.toggle("vd-cut-up", nearSel);
    }
  };

  // Nạp ảnh đại diện vào các ô của đoạn (dùng cache, không nháy)
  VDai.prototype._fillThumbs = function (rec, c, s0, s1, n) {
    var thEl = rec.thEl;
    var span = Math.max(0.01, s1 - s0);
    var gen = ++this.gen;
    rec._gen = gen;

    // Điều chỉnh số ô DOM mà không xoá ảnh cũ đang hiện nếu không cần
    while (thEl.children.length < n) {
      var cell = document.createElement("div");
      cell.className = "vd-cell";
      thEl.appendChild(cell);
    }
    while (thEl.children.length > n) {
      thEl.removeChild(thEl.lastChild);
    }

    if (typeof this.cb.thumb !== "function") return;
    var self = this;

    for (var k = 0; k < n; k++) {
      (function (idx, cell) {
        var s = s0 + span * ((idx + 0.5) / n);
        var ck = String(c.id) + "|" + Math.round(s * 2) + "|" + CLIP_H;
        if (self.thumbCache.has(ck)) {
          self._mountThumb(cell, self.thumbCache.get(ck));
          return;
        }
        Promise.resolve(self.cb.thumb(c, s, CLIP_H)).then(function (res) {
          if (!res) return;
          if (self.thumbCache.size > 240) {
            var firstKey = self.thumbCache.keys().next().value;
            self.thumbCache.delete(firstKey);
          }
          self.thumbCache.set(ck, res);
          if (rec._gen !== gen || !cell.parentNode) return;
          self._mountThumb(cell, res);
        }).catch(function () {});
      })(k, thEl.children[k]);
    }
  };

  VDai.prototype._mountThumb = function (cell, src) {
    if (!src) return;
    if (typeof src === "string") {
      var img = cell.firstChild;
      if (!img || img.tagName !== "IMG") {
        cell.innerHTML = "";
        img = document.createElement("img");
        img.className = "vd-img";
        img.decoding = "async";
        cell.appendChild(img);
      }
      if (img.src !== src) img.src = src;
    } else if (src.nodeType === 1) {
      if (cell.firstChild !== src) {
        cell.innerHTML = "";
        var cl = src;
        if (src.tagName === "CANVAS") { cl = document.createElement("canvas"); cl.width = src.width; cl.height = src.height; cl.getContext("2d").drawImage(src, 0, 0); }      // nhân bản thẻ canvas thì mất hình: phải vẽ lại
        else if (src.cloneNode) cl = src.cloneNode(true);
        if (cl.classList) cl.classList.add("vd-img");
        cell.appendChild(cl);
      }
    }
  };

  // Vẽ dải nhạc & dải chữ
  VDai.prototype._renderExtras = function () {
    var totalW = Math.max(40, this.totalW);
    var hasMusic = !!(this.p && this.p.music);
    var txtStr = getTitleText(this.p);

    this.mus.hidden = !hasMusic;
    if (hasMusic) {
      this.mus.style.width = totalW.toFixed(2) + "px";
      this.musLbl.textContent = "♪ " + getMusicName(this.p);
      // Xoá vạch nhịp cũ trên dải nhạc rồi vẽ lại
      var old = this.mus.querySelectorAll(".vd-mus-bt");
      for (var i = 0; i < old.length; i++) old[i].remove();
      var frag = document.createDocumentFragment();
      var bLen = Math.min(this.beats.length, 400);
      for (var b = 0; b < bLen; b++) {
        var bx = this.xOf(this.beats[b]);
        if (bx < 0 || bx > totalW) continue;
        var tick = document.createElement("div");
        tick.className = "vd-mus-bt";
        tick.style.left = bx.toFixed(1) + "px";
        frag.appendChild(tick);
      }
      this.mus.appendChild(frag);
    }

    this.txt.hidden = !txtStr;
    if (txtStr) {
      this.txt.style.width = totalW.toFixed(2) + "px";
      this.txtLbl.textContent = "T  " + txtStr;
    }
  };

  // Lập lịch vẽ lại thước giờ theo ô canvas ≤ 4096 px (chỉ vẽ ô đang nhìn thấy)
  VDai.prototype._schedRuler = function (force) {
    if (force) {
      this.rulTiles.forEach(function (cv) { if (cv.parentNode) cv.parentNode.removeChild(cv); });
      this.rulTiles.clear();
    }
    if (this.rulRaf) return;
    var self = this;
    this.rulRaf = requestAnimationFrame(function () {
      self.rulRaf = 0;
      self._drawRuler();
    });
  };

  VDai.prototype._drawRuler = function () {
    var dpr = Math.min(2, (typeof window !== "undefined" && window.devicePixelRatio) || 1);
    var tileCss = Math.min(TILE_W, Math.floor(MAX_CV / dpr));
    var half = this.w * 0.5;
    var viewL = Math.max(0, this.xOf(this.curT) - half - tileCss * 0.5);
    var viewR = Math.min(Math.max(this.w, this.totalW + 40), this.xOf(this.curT) + half + tileCss * 0.5);
    var i0 = Math.max(0, Math.floor(viewL / tileCss));
    var i1 = Math.max(i0, Math.floor(viewR / tileCss));
    var step = this.pps > 95 ? 0.5 : (this.pps > 42 ? 1 : (this.pps > 20 ? 2 : 5));
    var self = this;

    // Xoá các ô xa ngoài màn hình
    this.rulTiles.forEach(function (cv, idx) {
      if (idx < i0 - 1 || idx > i1 + 1) {
        if (cv.parentNode) cv.parentNode.removeChild(cv);
        self.rulTiles.delete(idx);
      }
    });

    this.rul.style.width = Math.max(this.w, this.totalW + 40) + "px";

    for (var ti = i0; ti <= i1; ti++) {
      if (this.rulTiles.has(ti)) continue;
      var x0 = ti * tileCss;
      var cv = document.createElement("canvas");
      cv.className = "vd-rul-cv";
      cv.style.left = x0 + "px";
      cv.style.width = tileCss + "px";
      cv.width = Math.min(MAX_CV, Math.round(tileCss * dpr));
      cv.height = Math.round(RUL_H * dpr);
      var ctx = cv.getContext("2d");
      if (ctx) {
        ctx.scale(dpr, dpr);
        var tMin = Math.max(0, this.tOf(x0) - step);
        var tMax = Math.min(this.total + 0.01, this.tOf(x0 + tileCss) + step);
        var t = Math.floor(tMin / step) * step;
        ctx.font = "600 8px -apple-system,system-ui,sans-serif";
        ctx.textBaseline = "top";
        for (; t <= tMax; t += step) {
          var gx = this.xOf(t);
          var lx = gx - x0;
          if (lx < -20 || lx > tileCss + 20) continue;
          var major = Math.abs((t / (step * 2)) - Math.round(t / (step * 2))) < 0.01;
          ctx.fillStyle = major ? "rgba(242,242,244,0.55)" : "rgba(152,152,158,0.45)";
          ctx.fillRect(lx, major ? 7 : 9, 1, major ? 6 : 4);
          if (major) {
            ctx.fillStyle = "rgba(152,152,158,0.9)";
            ctx.fillText(fmtRuler(t), lx + 2, 0);
          }
        }
        // Vẽ vạch nhịp (beats) trên thước
        if (this.beats.length) {
          ctx.fillStyle = "#ffd60a";
          for (var b = 0; b < this.beats.length; b++) {
            var bt = this.beats[b];
            if (bt < tMin - 0.1) continue;
            if (bt > tMax + 0.1) break;
            var bx = this.xOf(bt) - x0;
            if (bx < -2 || bx > tileCss + 2) continue;
            ctx.beginPath();
            ctx.arc(bx, RUL_H - 3, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      this.rul.appendChild(cv);
      this.rulTiles.set(ti, cv);
    }
  };

  // Gửi yêu cầu seek gom theo rAF
  VDai.prototype._emitSeek = function (T, done) {
    if (typeof this.cb.seek !== "function") return;
    if (done) {
      if (this.rafSeek) { cancelAnimationFrame(this.rafSeek); this.rafSeek = 0; }
      this.pendingT = null;
      this.cb.seek(T, true);
      return;
    }
    this.pendingT = T;
    if (this.rafSeek) return;
    var self = this;
    this.rafSeek = requestAnimationFrame(function () {
      self.rafSeek = 0;
      if (self.pendingT != null) {
        var val = self.pendingT;
        self.pendingT = null;
        self.cb.seek(val, false);
      }
    });
  };

  // Dừng quán tính
  VDai.prototype._stopInertia = function () {
    if (this.inertiaRaf) {
      cancelAnimationFrame(this.inertiaRaf);
      this.inertiaRaf = 0;
    }
    this.inertVx = 0;
  };

  // Bắt đầu trượt có quán tính sau khi nhấc tay
  VDai.prototype._startInertia = function (vx) {
    this._stopInertia();
    if (Math.abs(vx) < 0.08) {
      this._emitSeek(this.curT, true);
      return;
    }
    this.inertVx = clamp(vx, -2.5, 2.5);
    this.inertLast = performance.now();
    var self = this;
    function step(now) {
      var dt = Math.min(48, Math.max(1, now - self.inertLast));
      self.inertLast = now;
      var dx = self.inertVx * dt;
      self.inertVx *= Math.pow(0.92, dt / 16.67);
      var nx = self.xOf(self.curT) - dx;
      var clampedX = clamp(nx, 0, self.totalW);
      var nt = self.tOf(clampedX);
      self.curT = nt;
      self._applyTime();
      self._emitSeek(nt, false);
      if (Math.abs(self.inertVx) < 0.04 || nx !== clampedX) {
        self.inertiaRaf = 0;
        self._emitSeek(self.curT, true);
        return;
      }
      self.inertiaRaf = requestAnimationFrame(step);
    }
    this.inertiaRaf = requestAnimationFrame(step);
  };

  // Gắn Pointer Events & Wheel
  VDai.prototype._bind = function () {
    var root = this.root;
    var self = this;

    root.addEventListener("pointerdown", function (e) { self._onDown(e); }, { passive: false });
    root.addEventListener("pointermove", function (e) { self._onMove(e); }, { passive: false });
    root.addEventListener("pointerup", function (e) { self._onUp(e); });
    root.addEventListener("pointercancel", function (e) { self._onUp(e); });
    root.addEventListener("wheel", function (e) { self._onWheel(e); }, { passive: false });
  };

  VDai.prototype._clearHold = function () {
    if (this.holdTimer) {
      clearTimeout(this.holdTimer);
      this.holdTimer = 0;
    }
  };

  VDai.prototype._onDown = function (e) {
    if (e.button && e.button !== 0) return;
    this._stopInertia();
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Nếu 2 ngón chạm → chuyển sang chế độ chụm (pinch) phóng to/thu nhỏ
    if (this.ptrs.size === 2) {
      this._clearHold();
      this._cancelActive();
      var vals = Array.from(this.ptrs.values());
      var d = Math.hypot(vals[1].x - vals[0].x, vals[1].y - vals[0].y);
      var rectP = this.root.getBoundingClientRect();
      var midX = (vals[0].x + vals[1].x) * 0.5 - rectP.left;
      var bandX = this.xOf(this.curT) + (midX - this.w * 0.5);
      this.mode = "pinch";
      this.pinch = { dist: Math.max(10, d), pps: this.pps, anchorT: this.tOf(bandX), midX: midX };
      try { this.root.setPointerCapture(e.pointerId); } catch (_) {}
      e.preventDefault();
      return;
    }
    if (this.ptrs.size > 2) return;

    var tgt = e.target;
    // 1. Nút tròn chuyển cảnh
    var cutBtn = tgt.closest ? tgt.closest(".vd-cut") : null;
    if (cutBtn) {
      e.stopPropagation();
      var ci = parseInt(cutBtn.dataset.cut, 10);
      if (isFinite(ci) && typeof this.cb.cut === "function") this.cb.cut(ci);
      return;
    }

    // 2. Mép kéo cắt (trim handle)
    var hd = tgt.closest ? tgt.closest(".vd-hd") : null;
    if (hd) {
      var clipElH = hd.closest(".vd-clip");
      if (clipElH) {
        var idxH = parseInt(clipElH.dataset.idx, 10);
        var cH = this.p.clips[idxH];
        if (cH) {
          this.mode = "trim";
          this.trimSt = {
            id: cH.id,
            idx: idxH,
            side: hd.dataset.side === "a" ? "a" : "b",
            startX: e.clientX,
            origA: clipStartSrc(cH),
            origB: clipEndSrc(cH),
            dur: clipDur(cH),
            sp: clipSpeed(cH),
            origW: this.widths[idxH],
            origLeft: this.pos[idxH],
            lastS: hd.dataset.side === "a" ? clipStartSrc(cH) : clipEndSrc(cH)
          };
          try { this.root.setPointerCapture(e.pointerId); } catch (_) {}
          if (typeof this.cb.trim === "function") {
            this.cb.trim(cH.id, this.trimSt.side, this.trimSt.lastS, "bắt đầu");
          }
          e.preventDefault();
          return;
        }
      }
    }

    // 3. Chạm nền / đoạn / nhạc / chữ → bắt đầu scrub + kiểm tra nhấn giữ đổi chỗ
    var clipEl = tgt.closest ? tgt.closest(".vd-clip") : null;
    var musEl = tgt.closest ? tgt.closest(".vd-mus") : null;
    var txtEl = tgt.closest ? tgt.closest(".vd-txt") : null;

    this.mode = "scrub";
    this.scrubStart = {
      x: e.clientX,
      y: e.clientY,
      t0: performance.now(),
      xBand: this.xOf(this.curT),
      moved: false,
      clipId: clipEl ? clipEl.dataset.id : null,
      clipIdx: clipEl ? parseInt(clipEl.dataset.idx, 10) : -1,
      hitMus: !!musEl,
      hitTxt: !!txtEl,
      pid: e.pointerId
    };
    this.samples = [{ t: performance.now(), x: e.clientX }];
    try { this.root.setPointerCapture(e.pointerId); } catch (_) {}

    // Nhấn giữ trên đoạn để đổi thứ tự
    if (clipEl && this.p.clips.length > 1) {
      var self = this;
      var holdId = clipEl.dataset.id;
      var holdIdx = parseInt(clipEl.dataset.idx, 10);
      this.holdTimer = setTimeout(function () {
        self.holdTimer = 0;
        if (self.mode !== "scrub" || !self.scrubStart || self.scrubStart.moved) return;
        self._beginMove(holdId, holdIdx, self.scrubStart.x);
      }, 340);
    }
  };

  VDai.prototype._beginMove = function (id, idx, startX) {
    var rec = this.clipEls.get(String(id));
    if (!rec || !this.p.clips[idx]) return;
    this.mode = "move";
    var centers = [];
    for (var i = 0; i < this.widths.length; i++) centers.push(this.pos[i] + this.widths[i] * 0.5);
    this.moveSt = {
      id: this.p.clips[idx].id,
      from: idx,
      to: idx,
      startX: startX,
      dx: 0,
      rec: rec,
      centers: centers
    };
    this.selId = this.p.clips[idx].id;
    if (typeof this.cb.sel === "function") this.cb.sel(this.p.clips[idx].id);
    rec = this.clipEls.get(String(id)) || rec;
    this.moveSt.rec = rec;
    rec.el.classList.add("vd-drag");
    rec.el.style.zIndex = "15";
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      try { navigator.vibrate(15); } catch (_) {}
    }
    this._updateGap();
  };

  VDai.prototype._updateGap = function () {
    var ms = this.moveSt;
    if (!ms) { this.gapEl.hidden = true; return; }
    var slot = ms.to;
    var x = 0;
    if (slot <= 0) x = 0;
    else if (slot >= this.widths.length) x = this.totalW;
    else if (slot > ms.from) x = this.pos[slot] + this.widths[slot] + GAP * 0.5;
    else x = this.pos[slot] - GAP * 0.5;
    this.gapEl.style.left = x.toFixed(1) + "px";
    this.gapEl.hidden = false;
  };

  VDai.prototype._onMove = function (e) {
    if (!this.ptrs.has(e.pointerId)) return;
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Chụm hai ngón để phóng to/thu nhỏ
    if (this.mode === "pinch" && this.ptrs.size >= 2 && this.pinch) {
      var vals = Array.from(this.ptrs.values());
      var d = Math.hypot(vals[1].x - vals[0].x, vals[1].y - vals[0].y);
      var nextPps = clamp(this.pinch.pps * (d / this.pinch.dist), MIN_PPS, MAX_PPS);
      if (Math.abs(nextPps - this.pps) > 0.25) {
        var rectM = this.root.getBoundingClientRect();
        var curMidX = (vals[0].x + vals[1].x) * 0.5 - rectM.left;
        this.pps = nextPps;
        this._calc();
        var anchorX = this.xOf(this.pinch.anchorT);
        var targetCenterX = clamp(anchorX + (this.w * 0.5 - curMidX), 0, this.totalW);
        this.curT = this.tOf(targetCenterX);
        this._renderClips();
        this._renderExtras();
        this._applyTime();
        this._schedRuler(true);
      }
      e.preventDefault();
      return;
    }

    // Kéo mép cắt
    if (this.mode === "trim" && this.trimSt) {
      var ts = this.trimSt;
      var dxT = e.clientX - ts.startX;
      var dtSrc = (dxT / this.pps) * ts.sp;
      var minSrc = Math.min(ts.dur, 0.2 * ts.sp);
      var s;
      if (ts.side === "a") {
        s = clamp(ts.origA + dtSrc, 0, Math.max(0, ts.origB - minSrc));
      } else {
        s = clamp(ts.origB + dtSrc, Math.min(ts.dur, ts.origA + minSrc), ts.dur);
      }
      ts.lastS = s;
      var recT = this.clipEls.get(String(ts.id));
      if (recT) {
        var newLen = Math.max(0.05, (ts.side === "a" ? ts.origB - s : s - ts.origA) / ts.sp);
        var newW = Math.max(MIN_W, newLen * this.pps);
        recT.el.style.width = newW.toFixed(2) + "px";
        if (ts.side === "a") {
          recT.el.style.left = (ts.origLeft + ts.origW - newW).toFixed(2) + "px";
        }
        recT.durTag.textContent = fmtDur(newLen);
      }
      if (typeof this.cb.trim === "function") {
        this.cb.trim(ts.id, ts.side, s, "đang");
      }
      e.preventDefault();
      return;
    }

    // Nhấn giữ rồi kéo đổi chỗ đoạn
    if (this.mode === "move" && this.moveSt) {
      var ms = this.moveSt;
      ms.dx = e.clientX - ms.startX;
      ms.rec.el.style.transform = "translate3d(" + ms.dx.toFixed(1) + "px,0,0) scale(1.05)";
      var cx = ms.centers[ms.from] + ms.dx;
      var to = 0;
      for (var i = 0; i < ms.centers.length; i++) {
        if (ms.centers[i] < cx) to++;
      }
      if (to > ms.from) to -= 1;
      ms.to = clamp(to, 0, this.widths.length - 1);
      this._updateGap();
      e.preventDefault();
      return;
    }

    // Trượt ngang (scrub)
    if (this.mode === "scrub" && this.scrubStart) {
      var dx = e.clientX - this.scrubStart.x;
      if (!this.scrubStart.moved && Math.abs(dx) > 5) {
        this.scrubStart.moved = true;
        this._clearHold();
      }
      if (this.scrubStart.moved) {
        var now = performance.now();
        this.samples.push({ t: now, x: e.clientX });
        while (this.samples.length > 6) this.samples.shift();
        var nx = clamp(this.scrubStart.xBand - dx, 0, this.totalW);
        var nt = this.tOf(nx);
        this.curT = nt;
        this._applyTime();
        this._emitSeek(nt, false);
        e.preventDefault();
      }
    }
  };

  VDai.prototype._cancelActive = function () {
    if (this.mode === "trim" && this.trimSt) {
      if (typeof this.cb.trim === "function") {
        this.cb.trim(this.trimSt.id, this.trimSt.side, this.trimSt.lastS, "xong");
      }
      this.trimSt = null;
    }
    if (this.mode === "move" && this.moveSt) {
      this.moveSt.rec.el.classList.remove("vd-drag");
      this.moveSt.rec.el.style.transform = "";
      this.gapEl.hidden = true;
      this.moveSt = null;
    }
    this.scrubStart = null;
    this.mode = null;
  };

  VDai.prototype._onUp = function (e) {
    this.ptrs.delete(e.pointerId);
    this._clearHold();

    if (this.mode === "pinch") {
      if (this.ptrs.size < 2) {
        this.pinch = null;
        this.mode = null;
      }
      return;
    }

    if (this.mode === "trim" && this.trimSt) {
      var ts = this.trimSt;
      this.trimSt = null;
      this.mode = null;
      if (ts.origA !== ts.lastS && ts.side === "a" || ts.origB !== ts.lastS && ts.side === "b") {
        var oldLenT = Math.max(0.05, (ts.origB - ts.origA) / ts.sp);
        var newLenT = Math.max(0.05, (ts.side === "a" ? ts.origB - ts.lastS : ts.lastS - ts.origA) / ts.sp);
        var dLenT = oldLenT - newLenT;
        var stClip = this.starts[ts.idx] != null ? this.starts[ts.idx] : 0;
        var nextSt = ts.idx + 1 < this.starts.length ? this.starts[ts.idx + 1] : Infinity;
        if (this.curT >= stClip && this.curT < nextSt) {
          var oldSpan = isFinite(nextSt) ? Math.max(0.01, nextSt - stClip) : oldLenT;
          var newSpan = Math.max(0.01, oldSpan - dLenT);
          var oldFrac = clamp((this.curT - stClip) / oldSpan, 0, 1);
          var newFrac = ts.side === "a"
            ? clamp((oldFrac * oldLenT - dLenT) / newLenT, 0, 1)
            : clamp((oldFrac * oldLenT) / newLenT, 0, 1);
          this.curT = clamp(stClip + newFrac * newSpan, 0, Math.max(0, this.total - dLenT));
        } else if (ts.side === "a" && this.curT >= nextSt) {
          this.curT = clamp(this.curT - dLenT, 0, Math.max(0, this.total - dLenT));
        }
      }
      if (typeof this.cb.trim === "function") {
        this.cb.trim(ts.id, ts.side, ts.lastS, "xong");
      }
      this._renderClips();
      this._applyTime();
      return;
    }

    if (this.mode === "move" && this.moveSt) {
      var ms = this.moveSt;
      ms.rec.el.classList.remove("vd-drag");
      ms.rec.el.style.transform = "";
      this.gapEl.hidden = true;
      this.moveSt = null;
      this.mode = null;
      if (ms.to !== ms.from && typeof this.cb.move === "function") {
        this.cb.move(ms.id, ms.to);
      } else {
        this._renderClips();
      }
      return;
    }

    if (this.mode === "scrub" && this.scrubStart) {
      var st = this.scrubStart;
      this.scrubStart = null;
      this.mode = null;

      if (!st.moved) {
        // Nhấn ngắn (tap)
        if (st.hitMus) {
          if (typeof this.cb.music === "function") this.cb.music();
        } else if (st.hitTxt) {
          if (typeof this.cb.text === "function") this.cb.text();
        } else if (st.clipId != null) {
          var cTap = this.p.clips[st.clipIdx];
          if (cTap) {
            this.selId = cTap.id;
            this._renderClips();
            if (typeof this.cb.sel === "function") this.cb.sel(cTap.id);
          }
        } else {
          this.selId = null;
          this._renderClips();
          if (typeof this.cb.sel === "function") this.cb.sel(null);
        }
        return;
      }

      // Tính vận tốc cho quán tính
      var vx = 0;
      if (this.samples.length >= 2) {
        var last = this.samples[this.samples.length - 1];
        var first = this.samples[0];
        var dt = last.t - first.t;
        if (dt > 8 && dt < 220) vx = (last.x - first.x) / dt;
      }
      this.samples = [];
      this._startInertia(vx);
    }
  };

  // Cuộn / phóng to bằng con lăn chuột (tiện thử trên máy tính)
  VDai.prototype._onWheel = function (e) {
    e.preventDefault();
    this._stopInertia();
    if (e.ctrlKey || e.metaKey) {
      var rectW = this.root.getBoundingClientRect();
      var wx = e.clientX - rectW.left;
      var wAnchorT = this.tOf(this.xOf(this.curT) + (wx - this.w * 0.5));
      var factor = Math.exp(-e.deltaY * 0.008);
      this.pps = clamp(this.pps * factor, MIN_PPS, MAX_PPS);
      this._calc();
      var wTargetX = clamp(this.xOf(wAnchorT) + (this.w * 0.5 - wx), 0, this.totalW);
      this.curT = this.tOf(wTargetX);
      this._renderClips();
      this._renderExtras();
      this._applyTime();
      this._schedRuler(true);
    } else {
      var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      var nx = clamp(this.xOf(this.curT) + dx, 0, this.totalW);
      this.curT = this.tOf(nx);
      this._applyTime();
      this._emitSeek(this.curT, true);
    }
  };

  return VDai;
})();
