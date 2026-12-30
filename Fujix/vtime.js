/* Bộ tính thời gian, đường cong tốc độ, chuyển cảnh, nhịp nhạc và thao tác dòng thời gian (Đề 20) */
(function () {
  "use strict";

  var STEPS = 64;

  var LIST = {
    tr: [
      ["none", "Cắt thẳng", "Cut"],
      ["dissolve", "Hoà tan", "Dissolve"],
      ["black", "Qua đen", "Fade black"],
      ["white", "Loé trắng", "Flash white"],
      ["slideLeft", "Trượt trái", "Slide left"],
      ["slideUp", "Trượt lên", "Slide up"],
      ["wipe", "Gạt ngang", "Wipe"],
      ["zoom", "Phóng to", "Zoom"],
      ["blur", "Mờ nhoè", "Blur"],
      ["spin", "Xoay", "Spin"],
      ["whip", "Quét nhanh", "Whip"],
      ["flashZoom", "Zoom chớp", "Flash zoom"],
      ["glitch", "Nhiễu", "Glitch"],
      ["circle", "Mở tròn", "Circle"],
      ["bounce", "Nảy", "Bounce"]
    ],
    fx: [
      ["zoomIn", "Zoom vào", "Zoom in", false],
      ["zoomOut", "Zoom ra", "Zoom out", false],
      ["pan", "Lia máy", "Pan", false],
      ["shake", "Rung máy", "Shake", true],
      ["pulse", "Nhịp đập", "Pulse", true],
      ["flash", "Chớp sáng", "Flash", true],
      ["rgb", "Tách màu", "RGB split", true],
      ["glitch", "Nhiễu sóng", "Glitch", true],
      ["vhs", "Băng VHS", "VHS", false],
      ["film", "Phim cũ", "Film", false],
      ["leak", "Loé nắng", "Light leak", false],
      ["dream", "Mơ màng", "Dream", false],
      ["blurIn", "Rõ dần", "Blur in", false],
      ["mirror", "Soi gương", "Mirror", false],
      ["trio", "Ba khung", "Trio", false]
    ],
    cv: [
      ["none", "Đều", "Even"],
      ["montage", "Nhanh chậm", "Montage"],
      ["hero", "Anh hùng", "Hero"],
      ["bullet", "Viên đạn", "Bullet"],
      ["jump", "Nhảy cắt", "Jump"],
      ["flashIn", "Vào nhanh", "Flash in"],
      ["flashOut", "Ra nhanh", "Flash out"]
    ],
    anim: [
      ["none", "Đứng yên", "Still"],
      ["fade", "Mờ dần", "Fade"],
      ["pop", "Nảy ra", "Pop"],
      ["rise", "Trồi lên", "Rise"],
      ["slide", "Trượt vào", "Slide"],
      ["beat", "Theo nhịp", "Beat"]
    ]
  };

  var TR_SET = makeSet(LIST.tr);
  var FX_SET = makeSet(LIST.fx);
  var CV_SET = makeSet(LIST.cv);
  var ANIM_SET = makeSet(LIST.anim);

  var CURVES = {
    montage: [1, 2.6, 0.45, 2.6, 0.45, 1],
    hero: [2.6, 2.2, 0.4, 0.4, 2.2, 2.6],
    bullet: [3.6, 3.6, 0.3, 0.3, 3.6, 3.6],
    jump: [0.6, 0.6, 3.6, 0.6, 0.6],
    flashIn: [3.6, 2.4, 1, 0.7, 0.7],
    flashOut: [0.7, 0.7, 1, 2.4, 3.6]
  };

  function makeSet(arr) {
    var s = Object.create(null);
    for (var i = 0; i < arr.length; i++) s[arr[i][0]] = true;
    return s;
  }

  function num(v, def, lo, hi) {
    var x = typeof v === "number" ? v : (typeof v === "string" && v.trim() !== "" ? Number(v) : NaN);
    if (!Number.isFinite(x)) x = def;
    if (lo !== undefined && x < lo) x = lo;
    if (hi !== undefined && x > hi) x = hi;
    return x;
  }

  function pace(c) {
    return c && typeof c.speed === "number" && Number.isFinite(c.speed) ? Math.max(0.01, c.speed) : 1;
  }

  function cloneVal(v) {
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) {
      var a = new Array(v.length);
      for (var i = 0; i < v.length; i++) a[i] = cloneVal(v[i]);
      return a;
    }
    var o = {};
    var ks = Object.keys(v);
    for (var j = 0; j < ks.length; j++) {
      var k = ks[j];
      o[k] = cloneVal(v[k]);
    }
    return o;
  }

  function cloneClip(c) {
    return cloneVal(c);
  }

  function cloneProject(p) {
    return cloneVal(p);
  }

  /* Hệ số tốc độ của đường cong tại u (0..1) */
  function rateAt(cv, u) {
    var pt = CURVES[cv];
    if (!pt) return 1;
    var uu = num(u, 0, 0, 0.9999);
    var x = uu * (pt.length - 1);
    var i = Math.floor(x);
    var f = x - i;
    var s = f * f * (3 - 2 * f);
    return pt[i] + (pt[i + 1] - pt[i]) * s;
  }

  function clipRate(c, u) {
    var lo = num(c.curveLo, 0, 0, 1);
    var hi = num(c.curveHi, 1, lo, 1);
    return pace(c) * rateAt(c.curve, lo + u * (hi - lo));
  }

  /* Các mốc thời gian (giây) ứng với từng khúc bằng nhau của tệp gốc */
  function marks(c) {
    if (!c) return [0, 0];
    var s0 = num(c.start, 0);
    var s1 = num(c.end, s0);
    var src = Math.max(0, s1 - s0);
    var p = pace(c);
    if (!c.curve || c.curve === "none" || !CURVES[c.curve]) {
      return [0, src / p];
    }
    var h = src / STEPS;
    var t = 0;
    var out = [0];
    for (var k = 0; k < STEPS; k++) {
      t += h / clipRate(c, (k + 0.5) / STEPS);
      out.push(t);
    }
    return out;
  }

  /* Thời lượng hiển thị của đoạn trên dòng thời gian */
  function len(c) {
    var m = marks(c);
    return Math.max(0.05, m[m.length - 1] || 0);
  }

  /* Vị trí trong tệp gốc (giây) ứng với giây t trong đoạn */
  function srcAt(c, t) {
    if (!c) return 0;
    var s0 = num(c.start, 0);
    var s1 = Math.max(s0, num(c.end, s0));
    var m = marks(c);
    var n = m.length - 1;
    if (n <= 0) return s0;
    var h = (s1 - s0) / n;
    var tt = num(t, 0);
    for (var k = 0; k < n; k++) {
      if (tt <= m[k + 1] || k === n - 1) {
        var frac = Math.min(1, Math.max(0, (tt - m[k]) / Math.max(1e-6, m[k + 1] - m[k])));
        return Math.min(s1, Math.max(s0, s0 + h * (k + frac)));
      }
    }
    return s1;
  }

  /* Ngược của srcAt: từ giây s trong tệp gốc suy ra giây t trong đoạn */
  function tlAt(c, s) {
    if (!c) return 0;
    var s0 = num(c.start, 0);
    var s1 = Math.max(s0, num(c.end, s0));
    if (s1 <= s0) return 0;
    var m = marks(c);
    var n = m.length - 1;
    var ss = Math.min(s1, Math.max(s0, num(s, s0)));
    var pos = ((ss - s0) / (s1 - s0)) * n;
    var k = Math.min(n - 1, Math.max(0, Math.floor(pos)));
    var frac = pos - k;
    return m[k] + frac * (m[k + 1] - m[k]);
  }

  /* Tốc độ tức thời tại giây t trong đoạn */
  function speedAt(c, t) {
    if (!c) return 1;
    var s0 = num(c.start, 0);
    var s1 = num(c.end, s0);
    var span = s1 - s0;
    if (span <= 0) return pace(c);
    var s = srcAt(c, t);
    var u = Math.min(1, Math.max(0, (s - s0) / span));
    return clipRate(c, u);
  }

  /* Cắt đôi một đoạn tại giây s của tệp gốc, giữ liền mạch đường cong tốc độ */
  function cut(c, s, id2) {
    var a = cloneClip(c);
    var b = cloneClip(c);
    var s0 = num(c.start, 0);
    var s1 = num(c.end, s0);
    var f = (s - s0) / Math.max(0.001, s1 - s0);
    var lo = num(c.curveLo, 0, 0, 1);
    var hi = num(c.curveHi, 1, lo, 1);
    var mid = lo + f * (hi - lo);
    a.end = s;
    a.curveHi = mid;
    b.id = id2 !== undefined ? id2 : String(c.id || "clip") + "_2";
    b.start = s;
    b.curveLo = mid;
    b.trans = "none";
    return [a, b];
  }

  /* Độ dài chuyển cảnh thực tế vào đoạn i (<= 45% mỗi đoạn kề) */
  function overlap(p, i) {
    if (!p || !Array.isArray(p.clips) || i <= 0 || i >= p.clips.length) return 0;
    var c = p.clips[i];
    if (!c || !c.trans || c.trans === "none") return 0;
    var td = num(c.transDur, 0.6, 0);
    return Math.min(td, len(c) * 0.45, len(p.clips[i - 1]) * 0.45);
  }

  /* Thời điểm bắt đầu từng đoạn trên dòng thời gian */
  function starts(p) {
    var out = [];
    if (!p || !Array.isArray(p.clips)) return out;
    var cur = 0;
    for (var i = 0; i < p.clips.length; i++) {
      cur -= overlap(p, i);
      out.push(Math.max(0, cur));
      cur += len(p.clips[i]);
    }
    return out;
  }

  /* Tổng thời lượng dự án */
  function total(p) {
    if (!p || !Array.isArray(p.clips) || p.clips.length === 0) return 0;
    var st = starts(p);
    return st[st.length - 1] + len(p.clips[p.clips.length - 1]);
  }

  /* Trạng thái hình tại giây T: [{i,t,s}] hoặc [{i,t,s},{i,t,s,q}] */
  function at(p, T) {
    if (!p || !Array.isArray(p.clips) || p.clips.length === 0) return [];
    var clips = p.clips;
    var n = clips.length;
    var st = starts(p);
    var tt = num(T, 0, 0);

    for (var i = 1; i < n; i++) {
      var ov = overlap(p, i);
      if (ov > 0) {
        var a0 = st[i];
        var a1 = a0 + ov;
        if (tt >= a0 && tt < a1) {
          var ca = clips[i - 1];
          var cb = clips[i];
          var ta = Math.max(0, tt - st[i - 1]);
          var tb = Math.max(0, tt - st[i]);
          var q = Math.min(1, Math.max(0, (tt - a0) / Math.max(0.001, ov)));
          return [
            { i: i - 1, t: ta, s: srcAt(ca, ta) },
            { i: i, t: tb, s: srcAt(cb, tb), q: q }
          ];
        }
      }
    }

    for (var j = 0; j < n; j++) {
      var cj = clips[j];
      var lj = len(cj);
      if (tt < st[j] + lj || j === n - 1) {
        var tj = Math.max(0, Math.min(lj, tt - st[j]));
        return [{ i: j, t: tj, s: srcAt(cj, tj) }];
      }
    }
    return [];
  }

  function clipAtLocal(p, T) {
    if (!p || !Array.isArray(p.clips) || p.clips.length === 0) return null;
    var st = starts(p);
    var tt = num(T, 0, 0);
    for (var i = 0; i < p.clips.length; i++) {
      var c = p.clips[i];
      if (tt < st[i] + len(c) || i === p.clips.length - 1) {
        return { i: i, local: srcAt(c, Math.max(0, tt - st[i])) };
      }
    }
    return null;
  }

  /* Nhịp nhạc quy ra giây trên dòng thời gian (nhạc lặp thì nhịp lặp theo) */
  function beatTimes(p) {
    if (!p || !p.music || !Array.isArray(p.music.beats) || p.music.beats.length === 0) return [];
    var m = p.music;
    var dur = num(m.duration, 0, 0);
    var off = Math.min(num(m.offset, 0, 0), Math.max(0, dur - 0.5));
    var T = total(p);
    var cur = 0;
    var out = [];
    while (cur < T - 0.01 && dur - off > 0.05) {
      for (var i = 0; i < m.beats.length; i++) {
        var b = m.beats[i];
        if (typeof b === "number" && Number.isFinite(b) && b >= off) {
          var v = b - off + cur;
          if (v < T) out.push(v);
        }
      }
      cur += dur - off;
      off = 0;
    }
    return out;
  }

  /* Độ mạnh của nhịp tại giây t: 1 lúc vào nhịp rồi tắt dần */
  function kick(t, rate, beats) {
    var tt = num(t, 0);
    var r = num(rate, 0.5);
    var dt;
    if (!beats || beats.length === 0) {
      var period = Math.max(0.05, 1.1 - r * 0.8);
      dt = tt % period;
    } else {
      var lo = 0;
      var hi = beats.length;
      while (lo < hi) {
        var mid = (lo + hi) >> 1;
        if (beats[mid] <= tt + 0.005) lo = mid + 1;
        else hi = mid;
      }
      dt = lo > 0 ? tt - beats[lo - 1] : 9;
    }
    dt = Math.max(0, dt);
    return Math.exp(-dt * 9);
  }

  /* Số giả ngẫu nhiên cố định theo khung n và khoá k */
  function rnd(n, k) {
    var x = Math.sin(num(n, 0) * 12.9898 + num(k, 0) * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  /* Lấy đỉnh nhịp từ đường bao năng lượng env cách nhau step giây */
  function peaks(env, step) {
    if (!Array.isArray(env) || env.length <= 20 || !Number.isFinite(step) || step <= 0) return [];
    var n = env.length;
    var fx = new Array(n);
    fx[0] = 0;
    fx[1] = 0;
    for (var i = 2; i < n; i++) {
      var d = env[i] - Math.min(env[i - 1], env[i - 2]);
      fx[i] = d > 0 ? d : 0;
    }
    var w = Math.floor(0.6 / step);
    var gap = Math.floor(0.28 / step);
    var pre = new Array(n + 1);
    pre[0] = 0;
    for (var j = 0; j < n; j++) pre[j + 1] = pre[j] + fx[j];
    var out = [];
    for (var k = 2; k < n - 2; k++) {
      var lo = Math.max(0, k - w);
      var hi = Math.min(n, k + w);
      var mean = (pre[hi] - pre[lo]) / Math.max(1, hi - lo);
      if (!(fx[k] > mean * 2.2 + 0.15 && fx[k] >= fx[k - 1] && fx[k] >= fx[k + 1])) continue;
      if (out.length > 0 && k - out[out.length - 1] < gap) {
        if (fx[k] > fx[out[out.length - 1]] * 1.3) out[out.length - 1] = k;
      } else {
        out.push(k);
      }
    }
    var res = new Array(out.length);
    for (var m = 0; m < out.length; m++) res[m] = out[m] * step;
    return res;
  }

  /* Dò nhịp từ mảng mẫu âm thanh mono (-1..1) và tần số lấy mẫu rate */
  function beats(mono, rate) {
    if (!mono || !mono.length) return [];
    var sr = Number.isFinite(rate) && rate > 0 ? rate : 11025;
    var hop = Math.max(1, Math.round(256 * sr / 11025));
    var alpha = 1 - Math.pow(1 - 0.08, 11025 / sr);
    var low = 0, eL = 0, eA = 0, c = 0;
    var env = [];
    for (var i = 0; i < mono.length; i++) {
      var x = mono[i];
      if (!Number.isFinite(x)) x = 0;
      low += alpha * (x - low);
      eL += low * low;
      eA += x * x;
      c++;
      if (c === hop) {
        env.push(Math.log(1e-5 + (eL / hop) * 4 + (eA / hop) * 0.5));
        eL = 0;
        eA = 0;
        c = 0;
      }
    }
    return peaks(env, hop / sr);
  }

  /* Biến đổi chữ động: trả null (ẩn) hoặc {s, dx, dy, a} (dy dương là lên) */
  function textAnim(anim, t, tot, bt) {
    if (!anim || anim === "none") return { s: 1, dx: 0, dy: 0, a: 1 };
    var tt = num(t, 0);
    var T = num(tot, 0);
    var i = Math.min(1, Math.max(0, tt / 0.5));
    var o = Math.min(1, Math.max(0, (T - tt) / 0.4));
    var q = Math.min(i, o);
    var e = 1 - Math.pow(1 - q, 3);
    if (q <= 0.001 && anim !== "beat") return null;
    switch (anim) {
      case "fade":
        return { s: 1, dx: 0, dy: 0, a: e };
      case "pop":
        return {
          s: Math.max(0.01, o < 1 ? e : 1 + 2.2 * Math.pow(i - 1, 3) + 1.2 * Math.pow(i - 1, 2)),
          dx: 0,
          dy: 0,
          a: Math.min(1, q * 2)
        };
      case "rise":
        return { s: 1, dx: 0, dy: -(1 - e) * 0.06, a: e };
      case "slide":
        return { s: 1, dx: (o < 1 ? 1 : -1) * (1 - e), dy: 0, a: 1 };
      case "beat":
        return { s: 1 + 0.22 * kick(tt, 0.6, bt), dx: 0, dy: 0, a: 1 };
      default:
        return { s: 1, dx: 0, dy: 0, a: 1 };
    }
  }

  /* Rút ngắn các đoạn để chỗ cắt rơi đúng nhịp nhạc */
  function cutToBeats(p) {
    if (!p || !Array.isArray(p.clips) || p.clips.length <= 1) return null;
    var bt = beatTimes(p);
    if (bt.length <= 2) return null;
    var q = cloneProject(p);
    for (var i = 0; i < q.clips.length - 1; i++) {
      var st = starts(q);
      var t0 = st[i];
      var cutT = st[i + 1];
      var b = null;
      for (var j = bt.length - 1; j >= 0; j--) {
        if (bt[j] <= cutT + 0.02 && bt[j] > t0 + 0.4) {
          b = bt[j];
          break;
        }
      }
      if (b === null) continue;
      var c = q.clips[i];
      var cl = len(c);
      var want = cl - Math.max(0, cutT - b);
      if (want > 0.35 && want < cl - 0.005) {
        q.clips[i] = cut(c, srcAt(c, want), String(c.id || "clip") + "_b")[0];
      }
    }
    return q;
  }

  /* Tách đoạn tại giây T trên dòng thời gian */
  function split(p, T, newId) {
    var hit = clipAtLocal(p, T);
    if (!hit) return null;
    var c = p.clips[hit.i];
    if (!(hit.local - c.start > 0.15 && c.end - hit.local > 0.15)) return null;
    var q = cloneProject(p);
    var parts = cut(q.clips[hit.i], hit.local, newId);
    q.clips.splice(hit.i, 1, parts[0], parts[1]);
    return q;
  }

  /* Nhân đôi đoạn có mã id, đặt ngay sau đoạn gốc */
  function duplicate(p, id, newId) {
    if (!p || !Array.isArray(p.clips)) return null;
    var i = -1;
    for (var k = 0; k < p.clips.length; k++) {
      if (p.clips[k] && p.clips[k].id === id) { i = k; break; }
    }
    if (i < 0) return null;
    var q = cloneProject(p);
    var d = cloneClip(q.clips[i]);
    d.id = newId !== undefined ? newId : String(id) + "_copy";
    d.trans = "none";
    q.clips.splice(i + 1, 0, d);
    return q;
  }

  /* Đứng hình 1.5 giây tại giây T trên dòng thời gian */
  function freeze(p, T, ids) {
    var hit = clipAtLocal(p, T);
    if (!hit) return null;
    var q = cloneProject(p);
    var c = q.clips[hit.i];
    var s0 = num(c.start, 0);
    var s1 = num(c.end, s0);
    var pos = Math.min(Math.max(s0, hit.local), s1 - 0.04);
    var idFreeze = Array.isArray(ids) && ids[0] !== undefined ? ids[0]
      : (ids && typeof ids === "object" && ids.freeze !== undefined ? ids.freeze : String(c.id || "clip") + "_frz");
    var idAfter = Array.isArray(ids) && ids[1] !== undefined ? ids[1]
      : (ids && typeof ids === "object" && ids.after !== undefined ? ids.after : String(c.id || "clip") + "_aft");

    var f = cloneClip(c);
    f.id = idFreeze;
    f.start = pos;
    f.end = pos + 0.034;
    f.speed = 0.034 / 1.5;
    f.curve = "none";
    f.volume = 0;
    f.trans = "none";
    f.fx = [];

    if (pos - s0 > 0.15 && s1 - pos > 0.15) {
      var parts = cut(c, pos, idAfter);
      q.clips.splice(hit.i, 1, parts[0], f, parts[1]);
    } else {
      q.clips.splice(pos - s0 > 0.15 ? hit.i + 1 : hit.i, 0, f);
    }
    return q;
  }

  /* Chữa dự án hỏng hay thiếu trường, đảm bảo không có NaN/Infinity */
  function cleanClip(raw, idx) {
    if (!raw || typeof raw !== "object") return null;
    var c = cloneVal(raw);
    c.id = (typeof c.id === "string" && c.id.length > 0) || typeof c.id === "number" ? c.id : "c" + idx;
    var rawEnd = typeof c.end === "number" && Number.isFinite(c.end) ? c.end : 0;
    var dur = num(c.duration, Math.max(0.05, rawEnd > 0 ? rawEnd : 1), 0.05);
    c.duration = dur;
    c.start = num(c.start, 0, 0, Math.max(0, dur - 0.01));
    c.end = num(c.end, dur, c.start + 0.01, Math.max(c.start + 0.01, dur));
    if (c.end > c.duration) c.duration = c.end;
    c.speed = num(c.speed, 1, 0.01, 16);
    c.volume = num(c.volume, 1, 0, 4);
    c.trans = TR_SET[c.trans] ? c.trans : "none";
    c.transDur = num(c.transDur, 0.6, 0.05, 5);
    c.curve = CV_SET[c.curve] ? c.curve : "none";
    c.curveLo = num(c.curveLo, 0, 0, 1);
    c.curveHi = num(c.curveHi, 1, 0, 1);
    if (c.curveHi <= c.curveLo) {
      c.curveLo = 0;
      c.curveHi = 1;
    }
    var fxOut = [];
    if (Array.isArray(c.fx)) {
      for (var i = 0; i < c.fx.length; i++) {
        var it = c.fx[i];
        if (!it || typeof it !== "object" || !FX_SET[it.kind]) continue;
        fxOut.push({
          kind: it.kind,
          amount: num(it.amount, 0.5, 0, 1),
          rate: num(it.rate, 0.5, 0, 1)
        });
      }
    }
    c.fx = fxOut;
    if (!Array.isArray(c.layers)) c.layers = [];
    return c;
  }

  function cleanTitle(raw) {
    var t = raw && typeof raw === "object" ? raw : {};
    return {
      text: typeof t.text === "string" ? t.text : "",
      size: num(t.size, 0.06, 0.01, 0.3),
      y: num(t.y, 0.18, 0, 1),
      font: typeof t.font === "string" && t.font ? t.font : "system",
      color: Math.round(num(t.color, 0, 0, 3)),
      box: !!t.box,
      bold: t.bold === undefined ? true : !!t.bold,
      anim: ANIM_SET[t.anim] ? t.anim : "none"
    };
  }

  function cleanMusic(raw) {
    if (!raw || typeof raw !== "object") return null;
    var dur = num(raw.duration, 0, 0);
    var bt = [];
    if (Array.isArray(raw.beats)) {
      for (var i = 0; i < raw.beats.length; i++) {
        var b = raw.beats[i];
        if (typeof b === "number" && Number.isFinite(b) && b >= 0) bt.push(b);
      }
      bt.sort(function (a, b) { return a - b; });
    }
    return {
      url: typeof raw.url === "string" ? raw.url : "",
      name: typeof raw.name === "string" ? raw.name : "",
      duration: dur,
      offset: num(raw.offset, 0, 0, Math.max(0, dur)),
      volume: num(raw.volume, 0.8, 0, 4),
      fadeIn: raw.fadeIn === undefined ? true : !!raw.fadeIn,
      fadeOut: raw.fadeOut === undefined ? true : !!raw.fadeOut,
      beats: bt
    };
  }

  function clean(p) {
    var src = p && typeof p === "object" ? p : {};
    var out = cloneVal(src);
    var clips = [];
    if (Array.isArray(src.clips)) {
      for (var i = 0; i < src.clips.length; i++) {
        var c = cleanClip(src.clips[i], clips.length);
        if (c) clips.push(c);
      }
    }
    out.clips = clips;
    out.ratio = num(src.ratio, 0, 0);
    out.fill = src.fill === undefined ? true : !!src.fill;
    out.lookID = typeof src.lookID === "string" ? src.lookID : null;
    out.lookAmount = num(src.lookAmount, 1, 0, 1);
    out.lookOn = src.lookOn === undefined ? true : !!src.lookOn;
    out.userOn = src.userOn === undefined ? true : !!src.userOn;
    out.title = cleanTitle(src.title);
    out.fadeIn = !!src.fadeIn;
    out.fadeOut = !!src.fadeOut;
    out.music = cleanMusic(src.music);
    out.originalVolume = num(src.originalVolume, 1, 0, 4);
    out.limiter = src.limiter === undefined ? true : !!src.limiter;
    return out;
  }

  var VTIME = {
    LIST: LIST,
    rateAt: rateAt,
    marks: marks,
    len: len,
    srcAt: srcAt,
    tlAt: tlAt,
    speedAt: speedAt,
    cut: cut,
    overlap: overlap,
    starts: starts,
    total: total,
    at: at,
    beatTimes: beatTimes,
    kick: kick,
    rnd: rnd,
    peaks: peaks,
    beats: beats,
    textAnim: textAnim,
    cutToBeats: cutToBeats,
    split: split,
    duplicate: duplicate,
    freeze: freeze,
    clean: clean
  };

  if (typeof globalThis !== "undefined") globalThis.VTIME = VTIME;
  else if (typeof window !== "undefined") window.VTIME = VTIME;
  if (typeof module !== "undefined") module.exports = VTIME;
})();
