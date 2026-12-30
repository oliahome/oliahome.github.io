// VGEM — tạo prompt và áp kết quả JSON của Gemini cho màn dựng video (giống VideoGemini.swift)
(function (root) {
  "use strict";

  var TRANS = [
    ["none", "cắt thẳng"],
    ["dissolve", "hoà tan"],
    ["black", "qua đen"],
    ["white", "loé trắng"],
    ["slideLeft", "trượt trái"],
    ["slideUp", "trượt lên"],
    ["wipe", "gạt ngang"],
    ["zoom", "phóng to"],
    ["blur", "mờ nhoè"],
    ["spin", "xoay"],
    ["whip", "quét nhanh"],
    ["flashZoom", "zoom chớp"],
    ["glitch", "nhiễu"],
    ["circle", "mở tròn"],
    ["bounce", "nảy"]
  ];

  var FX = [
    ["zoomIn", "zoom vào"],
    ["zoomOut", "zoom ra"],
    ["pan", "lia máy"],
    ["shake", "rung máy"],
    ["pulse", "nhịp đập"],
    ["flash", "chớp sáng"],
    ["rgb", "tách màu"],
    ["glitch", "nhiễu sóng"],
    ["vhs", "băng VHS"],
    ["film", "phim cũ"],
    ["leak", "loé nắng"],
    ["dream", "mơ màng"],
    ["blurIn", "rõ dần"],
    ["mirror", "soi gương"],
    ["trio", "ba khung"]
  ];

  var CURVE = [
    ["none", "đều"],
    ["montage", "nhanh chậm"],
    ["hero", "anh hùng"],
    ["bullet", "viên đạn"],
    ["jump", "nhảy cắt"],
    ["flashIn", "vào nhanh"],
    ["flashOut", "ra nhanh"]
  ];

  var ANIM = [
    ["none", "đứng yên"],
    ["fade", "mờ dần"],
    ["pop", "nảy ra"],
    ["rise", "trồi lên"],
    ["slide", "trượt vào"],
    ["beat", "theo nhịp"]
  ];

  var FONTS = [
    "system", "system-rounded", "system-serif", "system-mono",
    "AvenirNext-Regular", "HelveticaNeue", "Futura-Medium", "GillSans",
    "Georgia", "TimesNewRomanPSMT", "Palatino-Roman", "Baskerville",
    "Didot", "Optima-Regular", "AmericanTypewriter", "Noteworthy-Light",
    "SnellRoundhand", "ChalkboardSE-Regular", "Copperplate"
  ];

  var DO = [
    ["light", "cân sáng"],
    ["clear", "làm trong"],
    ["shots", "khớp màu các đoạn"],
    ["beats", "cắt theo nhịp nhạc"],
    ["split", "tách đoạn"],
    ["freeze", "đứng hình"],
    ["reverse", "đảo ngược"],
    ["duplicate", "nhân đôi"],
    ["play", "phát"],
    ["save", "lưu vào Ảnh"],
    ["tiktok", "xuất TikTok"],
    ["add_video", "thêm video"],
    ["add_music", "thêm nhạc"],
    ["undo", "hoàn tác"]
  ];

  var RATIOS = {
    original: 0,
    "gốc": 0,
    "9:16": 9 / 16,
    "4:5": 4 / 5,
    "1:1": 1,
    "16:9": 16 / 9
  };

  var TRANS_SET = toSet(TRANS);
  var FX_SET = toSet(FX);
  var CURVE_SET = toSet(CURVE);
  var ANIM_SET = toSet(ANIM);
  var DO_SET = toSet(DO);
  var FONT_SET = {};
  for (var fi = 0; fi < FONTS.length; fi++) FONT_SET[FONTS[fi]] = true;

  function toSet(pairs) {
    var s = {};
    for (var i = 0; i < pairs.length; i++) s[pairs[i][0]] = true;
    return s;
  }

  function isObj(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  // Đọc số an toàn (chấp nhận cả chuỗi số như "1.5"), loại NaN/Infinity/boolean/rỗng
  function num(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : null;
    if (typeof v === "string") {
      var t = v.trim();
      if (!t) return null;
      var n = Number(t);
      return Number.isFinite(n) ? n : null;
    }
    return null;
  }

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v));
  }

  function clampNum(v, lo, hi) {
    var n = num(v);
    return n === null ? null : clamp(n, lo, hi);
  }

  function fmt1(v) {
    var n = num(v);
    return (n === null ? 0 : n).toFixed(1);
  }

  function fmtPairs(pairs) {
    var out = [];
    for (var i = 0; i < pairs.length; i++) out.push(pairs[i][0] + "(" + pairs[i][1] + ")");
    return out.join("|");
  }

  function fmtKeys(keys) {
    var list = Array.isArray(keys) ? keys : [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var k = list[i];
      if (Array.isArray(k) && k.length >= 3) out.push(k[0] + " " + k[1] + ".." + k[2]);
    }
    return out.join(", ");
  }

  // Đọc độ dài clip (hỗ trợ cả dạng dur/s/e/sp và duration/start/end/speed)
  function clipDur(c) {
    return num(c.dur) !== null ? c.dur : (num(c.duration) !== null ? c.duration : 0);
  }
  function clipStart(c) {
    return num(c.start) !== null ? c.start : (num(c.s) !== null ? c.s : 0);
  }
  function clipEnd(c) {
    var e = num(c.end) !== null ? c.end : (num(c.e) !== null ? c.e : clipDur(c));
    return e;
  }
  function clipSpeed(c) {
    var sp = num(c.speed) !== null ? c.speed : (num(c.sp) !== null ? c.sp : 1);
    return sp > 0 ? sp : 1;
  }
  function clipVol(c) {
    return num(c.volume) !== null ? c.volume : (num(c.vol) !== null ? c.vol : 1);
  }
  function clipTrans(c) {
    if (typeof c.trans === "string") return c.trans;
    if (typeof c.tr === "string") return c.tr;
    return "none";
  }
  function clipFxNames(c) {
    if (!Array.isArray(c.fx)) return [];
    var out = [];
    for (var i = 0; i < c.fx.length; i++) {
      var it = c.fx[i];
      if (typeof it === "string") out.push(it);
      else if (isObj(it) && typeof it.kind === "string") out.push(it.kind);
      else if (isObj(it) && typeof it.k === "string") out.push(it.k);
    }
    return out;
  }

  function totalDuration(p) {
    if (num(p && p.total) !== null) return Math.max(0, p.total);
    var clips = (p && Array.isArray(p.clips)) ? p.clips : [];
    var sum = 0;
    for (var i = 0; i < clips.length; i++) {
      var c = clips[i];
      if (!isObj(c)) continue;
      var len = Math.max(0.05, (clipEnd(c) - clipStart(c)) / Math.max(0.01, clipSpeed(c)));
      sum += len;
    }
    return sum;
  }

  function selOneBased(clips, sel) {
    if (typeof sel === "number" && Number.isInteger(sel) && sel >= 0 && sel < clips.length) {
      return sel + 1;
    }
    if (sel != null) {
      for (var i = 0; i < clips.length; i++) {
        if (clips[i] && clips[i].id === sel) return i + 1;
      }
    }
    return 0;
  }

  // Tạo câu nhắc cho Gemini.
  // o = { ask, history, sel, time, looks:[tên], keys:[[khoá,thấp,cao]], taste, en }
  function prompt(p, o) {
    p = isObj(p) ? p : {};
    o = isObj(o) ? o : {};
    var clips = Array.isArray(p.clips) ? p.clips : [];
    var hist = Array.isArray(o.history) ? o.history.filter(function (x) { return typeof x === "string" && x.trim(); }) : [];
    var looks = Array.isArray(o.looks) ? o.looks : [];
    var keys = Array.isArray(o.keys) ? o.keys : [];
    var ask = typeof o.ask === "string" ? o.ask : "";
    var en = !!o.en;
    var selN = selOneBased(clips, o.sel);
    var curT = num(o.time) !== null ? o.time : 0;
    var total = totalDuration(p);

    var clipLines = [];
    for (var i = 0; i < clips.length; i++) {
      var c = clips[i] || {};
      var fx = clipFxNames(c);
      var line = (i + 1) + ": " +
        (en ? "src " : "gốc ") + fmt1(clipDur(c)) + "s, " +
        (en ? "use " : "dùng ") + fmt1(clipStart(c)) + "→" + fmt1(clipEnd(c)) + "s, " +
        (en ? "speed " : "tốc độ ") + fmt1(clipSpeed(c)) + ", " +
        (en ? "vol " : "tiếng ") + Math.round(clipVol(c) * 100) + "%, " +
        (en ? "trans " : "vào bằng ") + clipTrans(c) +
        (fx.length ? ", fx " + fx.join("+") : "");
      clipLines.push(line);
    }

    var music = p.music;
    var musicDesc;
    if (isObj(music)) {
      var mName = typeof music.name === "string" ? music.name : "music";
      var hasBeats = Array.isArray(music.beats) && music.beats.length > 0;
      musicDesc = mName + (hasBeats ? (en ? ", has beats" : ", có nhịp") : "");
    } else {
      musicDesc = en ? "none" : "chưa có";
    }

    var lookLines = [];
    for (var li = 0; li < looks.length; li++) lookLines.push(li + ":" + looks[li]);

    var taste = typeof o.taste === "string" ? o.taste.trim() : "";

    var transStr = en ? TRANS.map(function (x) { return x[0]; }).join("|") : fmtPairs(TRANS);
    var fxStr = en ? FX.map(function (x) { return x[0]; }).join("|") : fmtPairs(FX);
    var curveStr = en ? CURVE.map(function (x) { return x[0]; }).join("|") : fmtPairs(CURVE);
    var animStr = en ? ANIM.map(function (x) { return x[0]; }).join("|") : fmtPairs(ANIM);
    var doStr = en ? DO.map(function (x) { return x[0]; }).join("|") : fmtPairs(DO);

    var lines = [
      en
        ? "You are a short-video editor (CapCut, DaVinci) editing in an app. Attached images are mid frames of each clip in order."
        : "Bạn là thợ dựng video ngắn (CapCut, DaVinci) đang dựng video trong một app. Ảnh kèm theo là khung giữa của từng đoạn, theo thứ tự.",
      hist.length ? ((en ? "Previous requests: " : "Các yêu cầu trước: ") + hist.join(" | ")) : "",
      (en ? "REQUEST: " : "YÊU CẦU: ") + ask,
      (en ? "Clips: " : "Các đoạn: ") + clipLines.join("; ") + ". " +
        (en
          ? "Selected clip " + selN + ", playhead " + fmt1(curT) + "s / " + fmt1(total) + "s. Music: " + musicDesc + "."
          : "Đang chọn đoạn " + selN + ", đầu phát " + fmt1(curT) + "s trên tổng " + fmt1(total) + "s. Nhạc: " + musicDesc + "."),
      taste,
      en
        ? "Return JSON, include only fields to change:"
        : "Trả về JSON, chỉ ghi mục cần đổi:",
      '"clips": [{"n": ' + (en ? "clip index (1-based)" : "số đoạn") + ', "start","end": ' + (en ? "seconds in source" : "giây trong tệp gốc") + ', "speed": 0.1..8, "volume": 0..4, "trans": ' + transStr + ', "trans_dur": 0.2..2, "fx": [' + fxStr + '], "curve": ' + curveStr + '}]',
      '"order": [' + (en ? "new order of clip indices" : "thứ tự mới của các số đoạn") + '], "delete": [' + (en ? "clip indices to delete" : "số đoạn bỏ") + ']',
      '"look": ' + (en ? "look index (-1 = clear)" : "số màu mẫu (-1 = bỏ)") + ', "look_amount": 0..1.5',
      '"set": {' + fmtKeys(keys) + '}',
      '"title": {"text","size": 0.03..0.15,"y": 0..1 ' + (en ? "from bottom" : "từ dưới lên") + ',"font": ' + FONTS.join("|") + ',"color": ' + (en ? "0 white 1 black 2 cream 3 amber" : "0 trắng 1 đen 2 vàng kem 3 cam đất") + ',"box": bool,"anim": ' + animStr + '}',
      '"ratio": "original|9:16|4:5|1:1|16:9", "fill": bool, "fade_in","fade_out": bool',
      '"sound": 0..4, "music": {"volume": 0..1.5,"offset": ' + (en ? "seconds" : "giây") + ',"remove": bool}',
      '"at": ' + (en ? "timeline seconds for split / freeze" : "giây trên dòng thời gian cho lệnh split / freeze") + ', "select": ' + (en ? "clip index for reverse / duplicate" : "số đoạn cho lệnh reverse / duplicate"),
      '"do": [' + doStr + ']',
      '"reply": ' + (en ? "1 to 2 sentences in English summarizing what you did." : "1 đến 2 câu tiếng Việt nói đã làm gì."),
      (en ? "Looks: " : "Danh sách màu mẫu: ") + lookLines.join("; ")
    ];

    return lines.filter(function (s) { return s !== ""; }).join("\n");
  }

  function cloneClip(c) {
    var out = {};
    var ks = Object.keys(c);
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i];
      var v = c[k];
      if (k === "fx" && Array.isArray(v)) {
        out.fx = v.map(function (it) { return isObj(it) ? Object.assign({}, it) : it; });
      } else if (isObj(v)) {
        out[k] = Object.assign({}, v);
      } else if (Array.isArray(v)) {
        out[k] = v.slice();
      } else {
        out[k] = v;
      }
    }
    return out;
  }

  function cloneProject(p) {
    var q = {};
    var ks = Object.keys(p);
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i];
      var v = p[k];
      if (k === "clips" && Array.isArray(v)) {
        q.clips = v.map(function (c) { return isObj(c) ? cloneClip(c) : c; });
      } else if ((k === "title" || k === "user" || k === "music") && isObj(v)) {
        q[k] = Object.assign({}, v);
        if (k === "music" && Array.isArray(v.beats)) q.music.beats = v.beats.slice();
      } else if (Array.isArray(v)) {
        q[k] = v.slice();
      } else if (isObj(v)) {
        q[k] = Object.assign({}, v);
      } else {
        q[k] = v;
      }
    }
    if (!Array.isArray(q.clips)) q.clips = [];
    return q;
  }

  function parseReply(reply) {
    if (isObj(reply)) return reply;
    if (typeof reply === "string") {
      var t = reply.replace(/```(?:json)?/gi, "").trim();
      if (!t) return null;
      try {
        var parsed = JSON.parse(t);
        return isObj(parsed) ? parsed : null;
      } catch (e) {
        var s = t.indexOf("{"), l = t.lastIndexOf("}");
        if (s >= 0 && l > s) {
          try {
            var inner = JSON.parse(t.slice(s, l + 1));
            return isObj(inner) ? inner : null;
          } catch (e2) {
            return null;
          }
        }
        return null;
      }
    }
    return null;
  }

  // Áp câu trả lời Gemini lên bản sao p: kẹp giới hạn, bỏ thứ lạ, không xoá hết clip, không sửa p cũ.
  // Trả về { p, look, lookAmount, set, select, at, do:[...], say }
  function apply(p, reply, o) {
    p = isObj(p) ? p : {};
    o = isObj(o) ? o : {};
    var q = cloneProject(p);
    var res = {
      p: q,
      look: null,
      lookAmount: null,
      set: {},
      select: null,
      at: null,
      do: [],
      say: ""
    };

    var d = parseReply(reply);
    if (!d) return res;

    var origClips = q.clips.slice(); // tham chiếu chỉ số trước khi order/delete
    var i;

    // 1. Sửa từng đoạn
    if (Array.isArray(d.clips)) {
      for (i = 0; i < d.clips.length; i++) {
        var x = d.clips[i];
        if (!isObj(x)) continue;
        var ni = num(x.n);
        if (ni === null) continue;
        var idx = Math.trunc(ni) - 1;
        if (idx < 0 || idx >= q.clips.length) continue;
        var c = q.clips[idx];
        if (!isObj(c)) continue;

        var useShort = ("s" in c && !("start" in c));
        var dur = Math.max(0, clipDur(c));
        var curS = clipStart(c);
        var curE = clipEnd(c);
        var ns = clampNum(x.start, 0, dur);
        var ne = clampNum(x.end, 0, dur);
        var fs = ns !== null ? ns : curS;
        var fe = ne !== null ? ne : curE;
        if (fe - fs >= 0.2) {
          if (useShort) { c.s = fs; c.e = fe; }
          else { c.start = fs; c.end = fe; }
        }

        var sp = clampNum(x.speed, 0.1, 8);
        if (sp !== null) {
          if (useShort && "sp" in c && !("speed" in c)) c.sp = sp;
          else c.speed = sp;
        }

        var vol = clampNum(x.volume, 0, 4);
        if (vol !== null) {
          if (useShort && "vol" in c && !("volume" in c)) c.vol = vol;
          else c.volume = vol;
        }

        if (typeof x.trans === "string" && TRANS_SET[x.trans] && idx > 0) {
          if (useShort && "tr" in c && !("trans" in c)) c.tr = x.trans;
          else c.trans = x.trans;
        }

        var td = clampNum(x.trans_dur, 0.2, 2);
        if (td !== null) {
          if (useShort && "td" in c && !("transDur" in c)) c.td = td;
          else c.transDur = td;
        }

        if (Array.isArray(x.fx)) {
          var fxOut = [];
          var oldFx = Array.isArray(c.fx) ? c.fx : [];
          var objFx = oldFx.length === 0 || isObj(oldFx[0]);
          for (var fi2 = 0; fi2 < x.fx.length && fxOut.length < 3; fi2++) {
            var fn = x.fx[fi2];
            if (typeof fn === "string" && FX_SET[fn]) {
              fxOut.push(objFx ? { kind: fn, amount: 0.5, rate: 0.5 } : fn);
            }
          }
          c.fx = fxOut;
        }

        if (typeof x.curve === "string" && CURVE_SET[x.curve]) {
          if (useShort && "cv" in c && !("curve" in c)) c.cv = x.curve;
          else c.curve = x.curve;
        }
      }
    }

    // Helper: ánh xạ số đoạn 1-based sang phần tử clip ban đầu
    function clipAt(raw) {
      var n = num(raw);
      if (n === null) return null;
      var k = Math.trunc(n) - 1;
      return (k >= 0 && k < origClips.length) ? origClips[k] : null;
    }

    // 2. Sắp xếp lại thứ tự (order)
    if (Array.isArray(d.order)) {
      var picked = [];
      var seen = new Set();
      var unique = true;
      for (i = 0; i < d.order.length; i++) {
        var ref = clipAt(d.order[i]);
        if (!ref) continue;
        if (seen.has(ref)) { unique = false; break; }
        seen.add(ref);
        picked.push(ref);
      }
      if (unique && picked.length > 0) {
        var rest = [];
        for (i = 0; i < q.clips.length; i++) {
          if (!seen.has(q.clips[i])) rest.push(q.clips[i]);
        }
        q.clips = picked.concat(rest);
      }
    }

    // 3. Xoá đoạn (delete) — không bao giờ xoá sạch cả video
    if (Array.isArray(d.delete)) {
      var del = new Set();
      for (i = 0; i < d.delete.length; i++) {
        var dref = clipAt(d.delete[i]);
        if (dref) del.add(dref);
      }
      if (del.size > 0 && del.size < q.clips.length) {
        q.clips = q.clips.filter(function (c) { return !del.has(c); });
      }
    }

    // 4. Màu chung (set)
    if (isObj(d.set)) {
      var keys = Array.isArray(o.keys) ? o.keys : [];
      for (i = 0; i < keys.length; i++) {
        var def = keys[i];
        if (!Array.isArray(def) || def.length < 3) continue;
        var key = def[0], lo = num(def[1]), hi = num(def[2]);
        if (typeof key !== "string" || lo === null || hi === null) continue;
        var val = clampNum(d.set[key], Math.min(lo, hi), Math.max(lo, hi));
        if (val !== null) {
          res.set[key] = val;
          if (isObj(q.user)) {
            q.user[key] = val;
            q.userOn = true;
          }
        }
      }
    }

    // 5. Chữ tiêu đề (title)
    if (isObj(d.title)) {
      if (!isObj(q.title)) q.title = {};
      var tx = d.title;
      if (typeof tx.text === "string") q.title.text = tx.text.slice(0, 120);
      var tSize = clampNum(tx.size, 0.03, 0.15);
      if (tSize !== null) q.title.size = tSize;
      var tY = clampNum(tx.y, 0.03, 0.95);
      if (tY !== null) q.title.y = tY;
      if (typeof tx.font === "string" && FONT_SET[tx.font]) q.title.font = tx.font;
      var tCol = clampNum(tx.color, 0, 3);
      if (tCol !== null) q.title.color = Math.trunc(tCol);
      if (typeof tx.box === "boolean") q.title.box = tx.box;
      if (typeof tx.anim === "string" && ANIM_SET[tx.anim]) q.title.anim = tx.anim;
    }

    // 6. Tỷ lệ, khung, mờ đầu/cuối, âm lượng gốc, nhạc nền
    if (typeof d.ratio === "string" && Object.prototype.hasOwnProperty.call(RATIOS, d.ratio)) {
      q.ratio = RATIOS[d.ratio];
    }
    if (typeof d.fill === "boolean") q.fill = d.fill;
    if (typeof d.fade_in === "boolean") q.fadeIn = d.fade_in;
    if (typeof d.fade_out === "boolean") q.fadeOut = d.fade_out;

    var snd = clampNum(d.sound, 0, 4);
    if (snd !== null) {
      if ("vol" in q && !("originalVolume" in q)) q.vol = snd;
      else q.originalVolume = snd;
    }

    if (isObj(d.music) && isObj(q.music)) {
      if (d.music.remove === true) {
        q.music = null;
      } else {
        var mv = clampNum(d.music.volume, 0, 1.5);
        if (mv !== null) {
          if ("vol" in q.music && !("volume" in q.music)) q.music.vol = mv;
          else q.music.volume = mv;
        }
        var mdur = num(q.music.dur) !== null ? q.music.dur : (num(q.music.duration) !== null ? q.music.duration : 1);
        var mo = clampNum(d.music.offset, 0, Math.max(0, mdur - 0.5));
        if (mo !== null) {
          if ("off" in q.music && !("offset" in q.music)) q.music.off = mo;
          else q.music.offset = mo;
        }
      }
    }

    // 7. Màu mẫu (look, look_amount)
    var lk = num(d.look);
    if (lk !== null) {
      var li = Math.trunc(lk);
      var looks = Array.isArray(o.looks) ? o.looks : [];
      if (li < 0) res.look = -1;
      else if (li >= 0 && li < looks.length) res.look = li;
    }
    var la = clampNum(d.look_amount, 0, 1.5);
    if (la !== null) res.lookAmount = la;

    // 8. Vị trí chọn và đầu phát (select, at)
    var sel = num(d.select);
    if (sel !== null) {
      var si = Math.trunc(sel) - 1;
      if (si >= 0 && si < q.clips.length) res.select = si;
    }
    var atVal = clampNum(d.at, 0, totalDuration(q));
    if (atVal !== null) res.at = atVal;

    // 9. Lệnh thao tác (do), tối đa 8 lệnh, bỏ lệnh lạ
    if (Array.isArray(d.do)) {
      for (i = 0; i < d.do.length && res.do.length < 8; i++) {
        var raw = d.do[i];
        var cmd = typeof raw === "string" ? raw : (isObj(raw) && typeof raw.do === "string" ? raw.do : "");
        if (cmd && DO_SET[cmd]) res.do.push(cmd);
      }
    }

    // 10. Lời đáp
    if (typeof d.reply === "string") res.say = d.reply.trim();

    return res;
  }

  var VGEM = {
    prompt: prompt,
    apply: apply
  };

  root.VGEM = VGEM;
  if (typeof module !== "undefined") module.exports = VGEM;
})(typeof globalThis !== "undefined" ? globalThis : this);
