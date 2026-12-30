/* vtieng.js — Bộ trộn tiếng, đổi tốc độ giữ cao độ (WSOLA) và chống bể cho trình dựng video.
 * Dùng ngoài trình duyệt bằng <script> hoặc Node (module.exports). Chỉ tạo duy nhất tên VTIENG.
 */
var VTIENG = (function () {
  "use strict";

  var CEILING = 0.89;     // ~ -1 dBFS (theo AudioBoost.swift)
  var ATTACK = 0.6;
  var RELEASE = 0.9995;
  var SOFT_KNEE = 0.8;
  var SOFT_SPAN = 0.2;
  var CHUNK_SEC = 0.5;    // cỡ khối đọc trước từ nguồn clip/nhạc (giây)

  function num(v, d) {
    return typeof v === "number" && isFinite(v) ? v : d;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function tanh(x) {
    if (Math.tanh) return Math.tanh(x);
    if (x > 20) return 1;
    if (x < -20) return -1;
    var e = Math.exp(2 * x);
    return (e - 1) / (e + 1);
  }

  // Đọc trường tương thích tên ngắn (đề JS) và tên đầy đủ (Swift)
  function pVol(p) { return clamp(num(p && (p.vol != null ? p.vol : p.originalVolume), 1), 0, 4); }
  function pLim(p) { return p && p.lim !== undefined ? !!p.lim : (p && p.limiter !== undefined ? !!p.limiter : true); }
  function cVol(c) { return Math.max(0, num(c && (c.vol != null ? c.vol : c.volume), 1)); }
  function cSpeed(c) { var s = num(c && c.speed, 1); return s > 0.01 ? s : 0.01; }
  function cCurve(c) { return c && typeof c.curve === "string" ? c.curve : "none"; }
  function mDur(m) { return Math.max(0, num(m && (m.dur != null ? m.dur : m.duration), 0)); }
  function mOff(m) { return Math.max(0, num(m && (m.off != null ? m.off : m.offset), 0)); }
  function mVol(m) { return Math.max(0, num(m && (m.vol != null ? m.vol : m.volume), 0.8)); }

  // Cần WSOLA nếu có đường cong tốc độ hoặc tốc độ khác 1
  function needsStretch(c) {
    if (cCurve(c) !== "none") return true;
    return Math.abs(cSpeed(c) - 1) > 0.001;
  }

  // Bộ khuếch đại + chống bể cho 1 rãnh (khớp AudioBoost.tap)
  function Booster(gain, limit) {
    this.gain = gain;
    this.limit = !!limit;
    this.env = 0;
  }
  Booster.prototype.reset = function () { this.env = 0; };
  Booster.prototype.process = function (L, R, len) {
    var g = this.gain;
    var limOn = this.limit;
    var e = this.env;
    for (var i = 0; i < len; i++) {
      var l = L[i] * g;
      var r = R[i] * g;
      var peak = Math.abs(l);
      var ar0 = Math.abs(r);
      if (ar0 > peak) peak = ar0;
      e = peak > e ? e + (peak - e) * ATTACK : e * RELEASE;
      var lim = (limOn && e > CEILING) ? CEILING / e : 1;
      var yl = l * lim;
      var yr = r * lim;
      if (limOn) {
        var al = Math.abs(yl);
        if (al > SOFT_KNEE) yl = (yl < 0 ? -1 : 1) * (SOFT_KNEE + SOFT_SPAN * tanh((al - SOFT_KNEE) / SOFT_SPAN));
        var ar = Math.abs(yr);
        if (ar > SOFT_KNEE) yr = (yr < 0 ? -1 : 1) * (SOFT_KNEE + SOFT_SPAN * tanh((ar - SOFT_KNEE) / SOFT_SPAN));
        // Kẹp cứng ở mức trần CEILING (0.89 ≤ 0.891) để không mẫu nào vượt ngưỡng
        if (yl > CEILING) yl = CEILING;
        else if (yl < -CEILING) yl = -CEILING;
        if (yr > CEILING) yr = CEILING;
        else if (yr < -CEILING) yr = -CEILING;
      }
      L[i] = yl;
      R[i] = yr;
    }
    this.env = e;
  };

  // Bộ đệm cửa sổ trượt đọc nguồn bất đồng bộ (tái sử dụng mảng, mono -> chép L=R)
  function SourceCache(rate, fetchFn) {
    this.rate = rate;
    this.fetchFn = fetchFn;
    this.startSample = 0;
    this.len = 0;
    this.L = new Float32Array(0);
    this.R = new Float32Array(0);
    this.blockSamples = Math.max(1024, Math.round(rate * CHUNK_SEC));
  }
  SourceCache.prototype.reset = function () {
    this.startSample = 0;
    this.len = 0;
  };
  // Đảm bảo dữ liệu mẫu [req0, req1) có trong bộ đệm (req0, req1 tính theo mẫu nguyên, >= 0)
  SourceCache.prototype.ensure = async function (req0, req1) {
    if (req1 <= req0) return;
    if (req0 >= this.startSample && req1 <= this.startSample + this.len) return;
    var span = Math.max(this.blockSamples, req1 - req0);
    var fetch0 = Math.max(0, req0);
    var fetch1 = fetch0 + span;
    var s0 = fetch0 / this.rate;
    var s1 = fetch1 / this.rate;
    var chs = await this.fetchFn(s0, s1);
    var srcL = (chs && chs.length > 0 && chs[0]) ? chs[0] : null;
    // Nguồn mono thì chép sang cả hai kênh (L = R) giống cách phát chuẩn của AVFoundation
    var srcR = (chs && chs.length > 1 && chs[1]) ? chs[1] : srcL;
    var got = srcL ? srcL.length : 0;
    if (this.L.length < span) {
      this.L = new Float32Array(span);
      this.R = new Float32Array(span);
    }
    if (got > 0) {
      var n = Math.min(got, span);
      this.L.set(srcL.subarray(0, n), 0);
      this.R.set(srcR.subarray(0, n), 0);
      if (n < span) {
        this.L.fill(0, n, span);
        this.R.fill(0, n, span);
      }
    } else {
      this.L.fill(0, 0, span);
      this.R.fill(0, 0, span);
    }
    this.startSample = fetch0;
    this.len = span;
  };
  // Chép đoạn [idx, idx+len) ra dstL/dstR (nếu ngoài vùng nhớ thì điền 0)
  SourceCache.prototype.copyOut = function (idx, len, dstL, dstR, dstOff) {
    var base = this.startSample;
    var end = base + this.len;
    for (var k = 0; k < len; k++) {
      var p = idx + k;
      if (p >= base && p < end) {
        var j = p - base;
        dstL[dstOff + k] = this.L[j];
        dstR[dstOff + k] = this.R[j];
      } else {
        dstL[dstOff + k] = 0;
        dstR[dstOff + k] = 0;
      }
    }
  };

  // Bộ WSOLA giữ nguyên cao độ cho một đoạn (hỗ trợ tốc độ cố định và đường cong tốc độ)
  function Wsola(rate, clip, timeApi, fetchFn) {
    this.rate = rate;
    this.clip = clip;
    this.time = timeApi;
    this.cache = new SourceCache(rate, fetchFn);
    // Bước nhảy ~10 ms, vùng nối chéo ~4 ms (giảm độ lệch giờ tít ở tốc độ chậm < 10 ms và không nhảy qua tít ở tốc độ nhanh)
    var Ha = Math.max(128, Math.round(rate * 0.016) & ~1);
    var ov = Math.max(64, Math.round(rate * 0.005) & ~1);
    this.Ha = Ha;
    this.ov = ov;
    this.W = Ha + ov;
    this.S = Math.max(32, Math.round(rate * 0.012));
    // Bước lấy mẫu khi tính tương quan để nhanh nhưng vẫn chính xác pha
    this.corrStep = Math.max(1, Math.round(rate / 24000));
    // Cửa sổ cos nâng cho vùng nối chéo 0 -> 1 (tổng hai nửa luôn đúng bằng 1)
    this.fade = new Float32Array(ov);
    for (var i = 0; i < ov; i++) {
      this.fade[i] = 0.5 * (1 - Math.cos(Math.PI * i / ov));
    }
    this.tailL = new Float32Array(ov);
    this.tailR = new Float32Array(ov);
    this.candL = new Float32Array(this.W);
    this.candR = new Float32Array(this.W);
    // Vòng đệm đầu ra để đọc nhiều khúc nhỏ cho kết quả y hệt đọc một khúc lớn
    this.fifoCap = Ha * 4;
    this.fifoL = new Float32Array(this.fifoCap);
    this.fifoR = new Float32Array(this.fifoCap);
    this.fifoHead = 0;
    this.fifoCount = 0;
    this.started = false;
    this.startLocalT = 0;
    this.hopIdx = 0;
    this.prevSrcPos = 0;
    this.srcMin = Math.max(0, Math.round(num(clip.start, 0) * rate));
    this.srcMax = Math.max(this.srcMin, Math.round(num(clip.end, 0) * rate));
  }
  Wsola.prototype.reset = function (localT) {
    this.started = false;
    this.startLocalT = Math.max(0, localT);
    this.hopIdx = 0;
    this.prevSrcPos = 0;
    this.fifoHead = 0;
    this.fifoCount = 0;
    this.cache.reset();
  };
  Wsola.prototype.pushFifo = function (L, R, len) {
    var cap = this.fifoCap;
    if (this.fifoCount + len > cap) {
      var newCap = Math.max(cap * 2, this.fifoCount + len);
      var nL = new Float32Array(newCap);
      var nR = new Float32Array(newCap);
      for (var m = 0; m < this.fifoCount; m++) {
        var idx = (this.fifoHead + m) % cap;
        nL[m] = this.fifoL[idx];
        nR[m] = this.fifoR[idx];
      }
      this.fifoL = nL;
      this.fifoR = nR;
      this.fifoHead = 0;
      this.fifoCap = newCap;
      cap = newCap;
    }
    var tail = (this.fifoHead + this.fifoCount) % cap;
    for (var i = 0; i < len; i++) {
      var p = (tail + i) % cap;
      this.fifoL[p] = L[i];
      this.fifoR[p] = R[i];
    }
    this.fifoCount += len;
  };
  Wsola.prototype.popFifo = function (dstL, dstR, dstOff, len) {
    var cap = this.fifoCap;
    for (var i = 0; i < len; i++) {
      var p = (this.fifoHead + i) % cap;
      dstL[dstOff + i] = this.fifoL[p];
      dstR[dstOff + i] = this.fifoR[p];
    }
    this.fifoHead = (this.fifoHead + len) % cap;
    this.fifoCount -= len;
  };
  Wsola.prototype.srcSampleAt = function (localT) {
    var s = this.time.srcAt(this.clip, localT);
    return Math.round(s * this.rate);
  };
  // Sinh thêm 1 bước nhảy (Ha mẫu) theo tiến độ srcAt
  Wsola.prototype.nextHop = async function () {
    var Ha = this.Ha;
    var ov = this.ov;
    var W = this.W;
    if (!this.started) {
      // Khung đầu tiên xuất thẳng từ đúng vị trí seek để độ lệch bằng 0
      var p0 = clamp(this.srcSampleAt(this.startLocalT), this.srcMin, this.srcMax);
      await this.cache.ensure(p0, p0 + W);
      this.cache.copyOut(p0, W, this.candL, this.candR, 0);
      this.clipZero(this.candL, this.candR, p0, W);
      this.pushFifo(this.candL, this.candR, Ha);
      for (var j = 0; j < ov; j++) {
        this.tailL[j] = this.candL[Ha + j];
        this.tailR[j] = this.candR[Ha + j];
      }
      this.prevSrcPos = p0;
      this.hopIdx = 1;
      this.started = true;
      return;
    }

    var tHop = this.startLocalT + (this.hopIdx * Ha) / this.rate;
    var target = this.srcSampleAt(tHop);
    var lo = Math.max(this.srcMin, target - this.S);
    var hi = Math.min(Math.max(this.srcMin, this.srcMax - Ha), target + this.S);
    if (hi < lo) { lo = target; hi = target; }

    // Tải trước cả vùng tìm kiếm + độ dài cửa sổ W trong một lần gọi
    await this.cache.ensure(Math.max(0, lo), Math.max(0, hi) + W);

    // Tìm vị trí tối ưu sao cho đoạn ov đầu khung ứng viên trùng pha với tail trước đó
    var bestPos = clamp(target, lo, hi);
    var bestScore = -1e30;
    var step = this.corrStep;
    var base = this.cache.startSample;
    var end = base + this.cache.len;
    var cL = this.cache.L;
    var cR = this.cache.R;
    var tL = this.tailL;
    var tR = this.tailR;
    var tailEng = 0;
    for (var te = 0; te < ov; te += step) {
      var ta = tL[te] + tR[te];
      tailEng += ta * ta;
    }

    for (var pos = lo; pos <= hi; pos++) {
      var dot = 0;
      var eng = 0;
      for (var k = 0; k < ov; k += step) {
        var sp = pos + k;
        var a = tL[k] + tR[k];
        var b = 0;
        if (sp >= base && sp < end && sp >= this.srcMin && sp < this.srcMax) {
          var ci = sp - base;
          b = cL[ci] + cR[ci];
        }
        dot += a * b;
        eng += b * b;
      }
      // Ưu tiên nhẹ vị trí gần target để không trôi trong vùng im lặng
      var pen = Math.abs(pos - target) * 1e-7;
      var score = (tailEng > 1e-9 && eng > 1e-9) ? dot / Math.sqrt(eng) - pen : -pen;
      if (score > bestScore) {
        bestScore = score;
        bestPos = pos;
      }
    }

    // Nếu tail gần như im lặng, căn giữa vùng nối chéo quanh target để không mất tiếng gõ ở ranh giới
    if (tailEng <= 1e-9) {
      bestPos = clamp(target - (ov >> 1), lo, hi);
    }

    this.cache.copyOut(bestPos, W, this.candL, this.candR, 0);
    this.clipZero(this.candL, this.candR, bestPos, W);

    // Nối chéo đoạn ov đầu với tail cũ rồi cất đoạn ov cuối làm tail mới
    var fade = this.fade;
    for (var m = 0; m < ov; m++) {
      var w = fade[m];
      var iw = 1 - w;
      this.candL[m] = tL[m] * iw + this.candL[m] * w;
      this.candR[m] = tR[m] * iw + this.candR[m] * w;
      tL[m] = this.candL[Ha + m];
      tR[m] = this.candR[Ha + m];
    }
    this.pushFifo(this.candL, this.candR, Ha);
    this.prevSrcPos = bestPos;
    this.hopIdx++;
  };
  Wsola.prototype.clipZero = function (L, R, startPos, len) {
    for (var i = 0; i < len; i++) {
      var p = startPos + i;
      if (p < this.srcMin || p >= this.srcMax) {
        L[i] = 0;
        R[i] = 0;
      }
    }
  };
  Wsola.prototype.readInto = async function (dstL, dstR, dstOff, n) {
    while (this.fifoCount < n) {
      await this.nextHop();
    }
    this.popFifo(dstL, dstR, dstOff, n);
  };

  // Trình đọc thẳng từng mẫu cho đoạn có tốc độ 1 (không đường cong)
  function DirectReader(rate, clip, fetchFn) {
    this.rate = rate;
    this.cache = new SourceCache(rate, fetchFn);
    this.srcMin = Math.max(0, Math.round(num(clip.start, 0) * rate));
    this.srcMax = Math.max(this.srcMin, Math.round(num(clip.end, 0) * rate));
  }
  DirectReader.prototype.reset = function () { this.cache.reset(); };
  DirectReader.prototype.readInto = async function (srcIdx, n, dstL, dstR, dstOff) {
    var s0 = Math.max(this.srcMin, srcIdx);
    var s1 = Math.min(this.srcMax, srcIdx + n);
    if (s1 <= s0) {
      for (var z = 0; z < n; z++) { dstL[dstOff + z] = 0; dstR[dstOff + z] = 0; }
      return;
    }
    await this.cache.ensure(s0, s1);
    var base = this.cache.startSample;
    var end = base + this.cache.len;
    var cL = this.cache.L;
    var cR = this.cache.R;
    for (var k = 0; k < n; k++) {
      var p = srcIdx + k;
      if (p >= s0 && p < s1 && p >= base && p < end) {
        var j = p - base;
        dstL[dstOff + k] = cL[j];
        dstR[dstOff + k] = cR[j];
      } else {
        dstL[dstOff + k] = 0;
        dstR[dstOff + k] = 0;
      }
    }
  };

  // Bộ trộn chính
  function Mix(p, opts) {
    opts = opts || {};
    this.p = p || { clips: [] };
    this.rate = Math.max(1000, num(opts.rate, 48000));
    this.clipFn = typeof opts.clip === "function" ? opts.clip : null;
    this.musicFn = typeof opts.music === "function" ? opts.music : null;
    this.time = opts.time;
    this.clips = Array.isArray(this.p.clips) ? this.p.clips : [];

    this.starts = this.clips.length && this.time ? this.time.starts(this.p) : [];
    this.total = this.clips.length && this.time ? this.time.total(this.p) : 0;
    this.totalFrames = Math.max(0, Math.round(this.total * this.rate));

    var pv = pVol(this.p);
    var lim = pLim(this.p);

    // Tính hệ số khuếch đại từng rãnh A/B giống VideoEngine.build
    var gainA = 1;
    var gainB = 1;
    this.clipMeta = [];
    for (var i = 0; i < this.clips.length; i++) {
      var c = this.clips[i];
      var want = cVol(c) * pv;
      if (i % 2 === 0) { if (want > gainA) gainA = want; }
      else { if (want > gainB) gainB = want; }
    }
    this.gainA = gainA;
    this.gainB = gainB;
    this.boostA = (lim || gainA > 1) ? new Booster(gainA, lim) : null;
    this.boostB = (lim || gainB > 1) ? new Booster(gainB, lim) : null;
    this.boostOut = lim ? new Booster(1, true) : null;

    for (var j = 0; j < this.clips.length; j++) {
      var cl = this.clips[j];
      var useB = (j % 2 === 1);
      var trGain = useB ? gainB : gainA;
      var s0 = this.starts[j];
      var len = this.time.len(cl);
      var s1 = s0 + len;
      var ovIn = this.time.overlap(this.p, j);
      var ovOut = (j + 1 < this.clips.length) ? this.time.overlap(this.p, j + 1) : 0;
      var startFrame = Math.round(s0 * this.rate);
      var endFrame = Math.round(s1 * this.rate);
      var stretch = needsStretch(cl);
      var idx = j;
      var self = this;
      var fetcher = function (ii) {
        return function (a, b) { return self.clipFn ? self.clipFn(ii, a, b) : Promise.resolve([]); };
      }(idx);
      this.clipMeta.push({
        i: j,
        clip: cl,
        useB: useB,
        vol: (cVol(cl) * pv) / trGain,
        s0: s0,
        s1: s1,
        len: len,
        ovIn: ovIn,
        ovOut: ovOut,
        startFrame: startFrame,
        endFrame: endFrame,
        srcBase: Math.max(0, Math.round(num(cl.start, 0) * this.rate)),
        stretch: stretch,
        direct: stretch ? null : new DirectReader(this.rate, cl, fetcher),
        wsola: stretch ? new Wsola(this.rate, cl, this.time, fetcher) : null,
        activeAtPrev: false
      });
    }

    // Nhạc nền: lặp có off, mờ đầu/cuối min(1.5, total/3) giống VideoEngine.build
    this.music = this.p.music && this.musicFn && mDur(this.p.music) > 0.05 ? this.p.music : null;
    this.musicSegs = [];
    this.boostM = null;
    this.musicVol = 0;
    this.musicFd = 0;
    this.musicCache = null;
    if (this.music && this.total > 0.01) {
      var m = this.music;
      var dur = mDur(m);
      var off = Math.min(mOff(m), Math.max(0, dur - 0.5));
      var cur = 0;
      while (cur < this.total - 0.01) {
        var segLen = Math.min(dur - off, this.total - cur);
        if (segLen <= 0.05) break;
        this.musicSegs.push({
          t0: cur,
          t1: cur + segLen,
          f0: Math.round(cur * this.rate),
          f1: Math.round((cur + segLen) * this.rate),
          srcOff: Math.round(off * this.rate)
        });
        cur += segLen;
        off = 0;
      }
      var mv = mVol(m);
      var mg = Math.max(1, mv);
      this.musicVol = mv / mg;
      this.musicFd = Math.min(1.5, this.total / 3);
      this.boostM = (lim || mg > 1) ? new Booster(mg, lim) : null;
      this.musicCache = new SourceCache(this.rate, function (a, b) { return self.musicFn(a, b); });
    }

    this.fadeIn = !!this.p.fadeIn;
    this.fadeInFrames = Math.round(0.8 * this.rate);

    // Bộ đệm nội bộ tái sử dụng giữa các lần read()
    this.cap = 0;
    this.aL = new Float32Array(0); this.aR = new Float32Array(0);
    this.bL = new Float32Array(0); this.bR = new Float32Array(0);
    this.mL = new Float32Array(0); this.mR = new Float32Array(0);
    this.tL = new Float32Array(0); this.tR = new Float32Array(0);

    this.framePos = 0;
  }

  Mix.prototype.ensureBuf = function (n) {
    if (this.cap >= n) return;
    this.cap = n;
    this.aL = new Float32Array(n); this.aR = new Float32Array(n);
    this.bL = new Float32Array(n); this.bR = new Float32Array(n);
    this.mL = new Float32Array(n); this.mR = new Float32Array(n);
    this.tL = new Float32Array(n); this.tR = new Float32Array(n);
  };

  Mix.prototype.seek = function (T) {
    var f = Math.round(clamp(num(T, 0), 0, this.total) * this.rate);
    this.framePos = f;
    if (this.boostA) this.boostA.reset();
    if (this.boostB) this.boostB.reset();
    if (this.boostM) this.boostM.reset();
    if (this.boostOut) this.boostOut.reset();
    if (this.musicCache) this.musicCache.reset();
    for (var i = 0; i < this.clipMeta.length; i++) {
      var cm = this.clipMeta[i];
      cm.activeAtPrev = false;
      if (cm.stretch && cm.wsola) {
        var localT = (f - cm.startFrame) / this.rate;
        cm.wsola.reset(localT > 0 ? localT : 0);
      } else if (cm.direct) {
        cm.direct.reset();
      }
    }
    return this;
  };

  // Âm lượng của đoạn tại thời điểm cục bộ t (giây trong đoạn)
  Mix.prototype.clipGainAt = function (cm, t) {
    var g = cm.vol;
    if (cm.ovIn > 0 && t < cm.ovIn) {
      g = cm.vol * clamp(t / cm.ovIn, 0, 1);
    } else if (cm.ovOut > 0 && t > cm.len - cm.ovOut) {
      g = cm.vol * clamp((cm.len - t) / cm.ovOut, 0, 1);
    }
    return g;
  };

  // Âm lượng nhạc nền tại thời điểm T (giây trên dòng thời gian)
  Mix.prototype.musicGainAt = function (T) {
    var v = this.musicVol;
    var fd = this.musicFd;
    if (this.music.fadeIn && fd > 0 && T < fd) {
      v *= clamp(T / fd, 0, 1);
    }
    if (this.music.fadeOut && fd > 0 && T > this.total - fd) {
      v *= clamp((this.total - T) / fd, 0, 1);
    }
    return v;
  };

  Mix.prototype.read = async function (n) {
    n = Math.max(0, Math.floor(num(n, 0)));
    var outL = new Float32Array(n);
    var outR = new Float32Array(n);
    if (n === 0 || this.framePos >= this.totalFrames) {
      this.framePos += n;
      return [outL, outR];
    }

    this.ensureBuf(n);
    var f0 = this.framePos;
    var f1 = Math.min(this.totalFrames, f0 + n);
    var activeLen = f1 - f0;
    var aL = this.aL, aR = this.aR;
    var bL = this.bL, bR = this.bR;
    var mL = this.mL, mR = this.mR;
    var tL = this.tL, tR = this.tR;
    aL.fill(0, 0, activeLen); aR.fill(0, 0, activeLen);
    bL.fill(0, 0, activeLen); bR.fill(0, 0, activeLen);
    mL.fill(0, 0, activeLen); mR.fill(0, 0, activeLen);

    var rate = this.rate;
    var fadeInOn = this.fadeIn;
    var fadeInF = this.fadeInFrames;

    // 1) Trộn các đoạn giao với [f0, f1) vào rãnh A hoặc B
    for (var i = 0; i < this.clipMeta.length; i++) {
      var cm = this.clipMeta[i];
      var s = Math.max(f0, cm.startFrame);
      var e = Math.min(f1, cm.endFrame);
      if (e <= s) {
        cm.activeAtPrev = false;
        continue;
      }
      var dstOff = s - f0;
      var cnt = e - s;
      if (cm.stretch) {
        if (!cm.activeAtPrev && !cm.wsola.started) {
          cm.wsola.reset((s - cm.startFrame) / rate);
        }
        await cm.wsola.readInto(tL, tR, 0, cnt);
      } else {
        var srcIdx = cm.srcBase + (s - cm.startFrame);
        await cm.direct.readInto(srcIdx, cnt, tL, tR, 0);
      }
      cm.activeAtPrev = true;

      var dstL = cm.useB ? bL : aL;
      var dstR = cm.useB ? bR : aR;
      for (var k = 0; k < cnt; k++) {
        var gf = s + k;
        var lt = (gf - cm.startFrame) / rate;
        var g = this.clipGainAt(cm, lt);
        if (fadeInOn && fadeInF > 0 && gf < fadeInF) {
          g *= gf / fadeInF;
        }
        dstL[dstOff + k] += tL[k] * g;
        dstR[dstOff + k] += tR[k] * g;
      }
    }

    // 2) Đọc và lặp nhạc nền vào rãnh M
    if (this.music && this.musicSegs.length > 0) {
      for (var si = 0; si < this.musicSegs.length; si++) {
        var seg = this.musicSegs[si];
        var ms = Math.max(f0, seg.f0);
        var me = Math.min(f1, seg.f1);
        if (me <= ms) continue;
        var mcnt = me - ms;
        var mDstOff = ms - f0;
        var mSrc0 = seg.srcOff + (ms - seg.f0);
        await this.musicCache.ensure(mSrc0, mSrc0 + mcnt);
        this.musicCache.copyOut(mSrc0, mcnt, tL, tR, 0);
        for (var mk = 0; mk < mcnt; mk++) {
          var mt = (ms + mk) / rate;
          var mg = this.musicGainAt(mt);
          mL[mDstOff + mk] += tL[mk] * mg;
          mR[mDstOff + mk] += tR[mk] * mg;
        }
      }
    }

    // 3) Khuếch đại và chống bể riêng từng rãnh (giống AudioBoost.tap trên từng track)
    if (this.boostA) this.boostA.process(aL, aR, activeLen);
    if (this.boostB) this.boostB.process(bL, bR, activeLen);
    if (this.boostM) this.boostM.process(mL, mR, activeLen);

    // 4) Cộng 3 rãnh ra stereo đầu ra rồi chống bể tổng thể để không vượt 0.891
    for (var o = 0; o < activeLen; o++) {
      outL[o] = aL[o] + bL[o] + mL[o];
      outR[o] = aR[o] + bR[o] + mR[o];
    }
    if (this.boostOut) this.boostOut.process(outL, outR, activeLen);

    this.framePos += n;
    return [outL, outR];
  };

  return { Mix: Mix };
})();

if (typeof module !== "undefined") module.exports = VTIENG;
