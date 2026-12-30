/* vmp4.js — Đọc & ghi MP4/MOV thuần JS (Safari iPhone 26+ & Node) */
var VMP4 = (function () {
  "use strict";

  var READ_CHUNK = 4 * 1024 * 1024;  // đọc trước 4 MB
  var MAX_CACHE  = 16 * 1024 * 1024; // giữ tối đa 16 MB
  var MUX_BLOB   = 8 * 1024 * 1024;  // gom dữ liệu ghi mỗi 8 MB
  var V_TS       = 90000;            // timescale hình mặc định khi mux
  var FOUR_GB    = 0xFFFFFFFF;

  var decLatin = new TextDecoder("latin1");
  var encAscii = new TextEncoder();

  function u32(d, o) { return d.getUint32(o, false); }
  function i32(d, o) { return d.getInt32(o, false); }
  function u16(d, o) { return d.getUint16(o, false); }
  function u64(d, o) { return d.getUint32(o, false) * 4294967296 + d.getUint32(o + 4, false); }
  function i64(d, o) { return d.getInt32(o, false) * 4294967296 + d.getUint32(o + 4, false); }
  function fcc(b, o) {
    return String.fromCharCode(b[o], b[o + 1], b[o + 2], b[o + 3]);
  }
  function hex2(n) { return (n < 16 ? "0" : "") + (n & 255).toString(16); }
  function rev32(v) {
    var r = 0, i;
    for (i = 0; i < 32; i++) {
      r = (r * 2) + (v & 1);
      v >>>= 1;
    }
    return r >>> 0;
  }

  function errMp4() { return new Error("mp4"); }

  async function sliceBytes(blob, off, size) {
    if (off < 0) off = 0;
    var end = Math.min(blob.size, off + size);
    if (end <= off) return new Uint8Array(0);
    var ab = await blob.slice(off, end).arrayBuffer();
    return new Uint8Array(ab);
  }

  // Reader có gộp đọc trước 4 MB và cache LRU tối đa 16 MB
  function reader(blob) {
    var total = blob.size;
    var cache = new Map(); // chunkIdx -> { data, size, tick }
    var inflight = new Map(); // chunkIdx -> Promise<Uint8Array>
    var cacheBytes = 0;
    var tick = 0;

    function evict() {
      while (cacheBytes > MAX_CACHE && cache.size > 0) {
        var oldKey = null, oldTick = Infinity;
        cache.forEach(function (v, k) {
          if (v.tick < oldTick) { oldTick = v.tick; oldKey = k; }
        });
        if (oldKey === null) break;
        cacheBytes -= cache.get(oldKey).size;
        cache.delete(oldKey);
      }
    }

    function getChunk(idx) {
      var hit = cache.get(idx);
      if (hit) {
        hit.tick = ++tick;
        return Promise.resolve(hit.data);
      }
      var pen = inflight.get(idx);
      if (pen) return pen;
      var start = idx * READ_CHUNK;
      var p = sliceBytes(blob, start, READ_CHUNK).then(function (data) {
        inflight.delete(idx);
        if (!cache.has(idx)) {
          cache.set(idx, { data: data, size: data.byteLength, tick: ++tick });
          cacheBytes += data.byteLength;
          evict();
        }
        return data;
      }, function (e) {
        inflight.delete(idx);
        throw e;
      });
      inflight.set(idx, p);
      return p;
    }

    async function get(off, size) {
      if (size <= 0 || off >= total) return new Uint8Array(0);
      if (off < 0) { size += off; off = 0; if (size <= 0) return new Uint8Array(0); }
      if (off + size > total) size = total - off;

      var c0 = Math.floor(off / READ_CHUNK);
      var c1 = Math.floor((off + size - 1) / READ_CHUNK);
      if (c0 === c1) {
        var chunk = await getChunk(c0);
        var s = off - c0 * READ_CHUNK;
        return chunk.subarray(s, s + size);
      }
      var parts = [];
      for (var i = c0; i <= c1; i++) parts.push(getChunk(i));
      var bufs = await Promise.all(parts);
      var out = new Uint8Array(size);
      var dst = 0;
      for (var j = 0; j < bufs.length; j++) {
        var ci = c0 + j;
        var base = ci * READ_CHUNK;
        var from = Math.max(0, off - base);
        var to = Math.min(bufs[j].byteLength, off + size - base);
        if (to > from) {
          out.set(bufs[j].subarray(from, to), dst);
          dst += to - from;
        }
      }
      return out;
    }

    return { get: get };
  }

  // Duyệt các hộp con trong bộ nhớ [start, end)
  function iterBoxes(bytes, start, end, fn) {
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var p = start;
    while (p + 8 <= end) {
      var sz = u32(d, p);
      var type = fcc(bytes, p + 4);
      var hdr = 8;
      if (sz === 1) {
        if (p + 16 > end) break;
        sz = u64(d, p + 8);
        hdr = 16;
      } else if (sz === 0) {
        sz = end - p;
      }
      if (sz < hdr || p + sz > end) break;
      fn(type, p + hdr, p + sz, p);
      p += sz;
    }
  }

  function findBox(bytes, start, end, want) {
    var found = null;
    iterBoxes(bytes, start, end, function (t, s, e) {
      if (!found && t === want) found = [s, e];
    });
    return found;
  }

  // Đọc Descriptor MPEG-4 (cho esds -> AudioSpecificConfig)
  function parseEsds(bytes, s, e) {
    if (s + 4 > e) return { oti: 0, asc: null };
    var p = s + 4; // bỏ version + flags
    function readLen() {
      var len = 0, i = 0, b;
      while (p < e && i < 4) {
        b = bytes[p++];
        len = (len << 7) | (b & 0x7f);
        if ((b & 0x80) === 0) break;
        i++;
      }
      return len;
    }
    var oti = 0, asc = null;
    while (p < e) {
      var tag = bytes[p++];
      var len = readLen();
      if (tag === 0x03) { // ES_Descriptor
        if (p + 3 > e) break;
        p += 2; // ES_ID
        var flags = bytes[p++];
        if (flags & 0x80) p += 2; // streamDependence
        if (flags & 0x40 && p < e) p += 1 + bytes[p]; // URL
        if (flags & 0x20) p += 2; // OCR
      } else if (tag === 0x04) { // DecoderConfigDescriptor
        if (p + 13 > e) break;
        oti = bytes[p];
        p += 13;
      } else if (tag === 0x05) { // DecoderSpecificInfo
        if (p + len <= e) asc = bytes.slice(p, p + len);
        p += len;
        break;
      } else {
        p += len;
      }
    }
    return { oti: oti, asc: asc };
  }

  function aacCodecFromAsc(asc, oti) {
    if (asc && asc.byteLength >= 1) {
      var aot = asc[0] >> 3;
      if (aot === 31 && asc.byteLength >= 2) {
        aot = 32 + (((asc[0] & 7) << 3) | (asc[1] >> 5));
      }
      if (aot > 0) return "mp4a.40." + aot;
    }
    if (oti === 0x40) return "mp4a.40.2";
    return oti ? "mp4a." + hex2(oti) : "mp4a";
  }

  // Tạo chuỗi WebCodecs cho HEVC từ phần thân hvcC
  function hevcCodecString(hvcc) {
    if (!hvcc || hvcc.byteLength < 13) return "hvc1";
    var b1 = hvcc[1];
    var space = (b1 >> 6) & 3;
    var tier = (b1 >> 5) & 1;
    var profile = b1 & 31;
    var compat = ((hvcc[2] << 24) | (hvcc[3] << 16) | (hvcc[4] << 8) | hvcc[5]) >>> 0;
    var compatRev = rev32(compat).toString(16).toUpperCase();
    var level = hvcc[12];
    var spaceStr = space === 1 ? "A" : space === 2 ? "B" : space === 3 ? "C" : "";
    var cBytes = [];
    for (var i = 6; i < 12; i++) cBytes.push(hvcc[i]);
    while (cBytes.length > 0 && cBytes[cBytes.length - 1] === 0) cBytes.pop();
    var s = "hvc1." + spaceStr + profile + "." + compatRev + "." + (tier ? "H" : "L") + level;
    for (var j = 0; j < cBytes.length; j++) s += "." + cBytes[j].toString(16).toUpperCase();
    return s;
  }

  // Suy góc quay (0/90/180/270 chiều kim đồng hồ) & lật từ ma trận tkhd
  function parseMatrix(d, o) {
    var a = i32(d, o) / 65536;
    var b = i32(d, o + 4) / 65536;
    var c = i32(d, o + 12) / 65536;
    var dd = i32(d, o + 16) / 65536;
    var det = a * dd - b * c;
    var flip = det < -0.001;
    var deg = Math.round(Math.atan2(b, a) * 180 / Math.PI);
    deg = ((deg % 360) + 360) % 360;
    var rot = (Math.round(deg / 90) * 90) % 360;
    return { rot: rot, flip: flip };
  }

  function parseColr(bytes, s, e) {
    if (s + 4 > e) return null;
    var ct = fcc(bytes, s);
    if (ct !== "nclx" && ct !== "nclc") return null;
    if (s + 10 > e) return null;
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var p = u16(d, s + 4);
    var t = u16(d, s + 6);
    var m = u16(d, s + 8);
    var full = ct === "nclx" && s + 11 <= e ? ((bytes[s + 10] & 0x80) !== 0) : false;
    return { p: p, t: t, m: m, full: full };
  }

  var VIDEO_KNOWN = {
    avc1: 1, avc3: 1, hvc1: 1, hev1: 1, dvh1: 1, dvhe: 1,
    mp4v: 1, vp09: 1, av01: 1, jpeg: 1, mjpg: 1
  };
  var PCM_MAP = {
    lpcm: 1, sowt: 1, twos: 1, in24: 1, in32: 1,
    fl32: 1, fl64: 1, ipcm: 1, fpcm: 1
  };

  function parseVideoEntry(bytes, type, s, e) {
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (s + 78 > e) return null;
    var w = u16(d, s + 24);
    var h = u16(d, s + 26);
    var desc = null, color = null, codec = type;
    iterBoxes(bytes, s + 78, e, function (ct, cs, ce) {
      if (ct === "avcC" && (type === "avc1" || type === "avc3")) {
        desc = bytes.slice(cs, ce);
        if (desc.byteLength >= 4) {
          codec = "avc1." + hex2(desc[1]) + hex2(desc[2]) + hex2(desc[3]);
        }
      } else if (ct === "hvcC" && (type === "hvc1" || type === "hev1" || type === "dvh1" || type === "dvhe")) {
        desc = bytes.slice(cs, ce);
        codec = hevcCodecString(desc);
      } else if (ct === "vpcC" && type === "vp09" && !desc) {
        desc = bytes.slice(cs, ce);
      } else if (ct === "av1C" && type === "av01" && !desc) {
        desc = bytes.slice(cs, ce);
      } else if (ct === "colr" && !color) {
        color = parseColr(bytes, cs, ce);
      }
    });
    return { fourcc: type, codec: codec, w: w, h: h, desc: desc, color: color };
  }

  function parseAudioEntry(bytes, type, s, e) {
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (s + 28 > e) return null;
    var ver = u16(d, s + 8);
    var ch = u16(d, s + 16);
    var bits = u16(d, s + 18);
    var rate = u32(d, s + 24) / 65536;
    var childStart = s + 28;
    var isFloat = false;
    var isBe = false;

    if (ver === 1) {
      childStart = s + 44;
    } else if (ver === 2 && s + 64 <= e) {
      rate = d.getFloat64(s + 32, false);
      ch = u32(d, s + 40);
      bits = u32(d, s + 48);
      var lpcmFlags = u32(d, s + 52);
      isFloat = (lpcmFlags & 1) !== 0;
      isBe = (lpcmFlags & 2) !== 0;
      childStart = s + 64;
    }

    // Thiết lập mặc định cho từng mã PCM
    if (PCM_MAP[type]) {
      if (type === "sowt") { bits = bits || 16; isBe = false; isFloat = false; }
      else if (type === "twos") { bits = bits || 16; isBe = true; isFloat = false; }
      else if (type === "in24") { bits = 24; isBe = ver === 2 ? isBe : false; isFloat = false; }
      else if (type === "in32") { bits = 32; isBe = ver === 2 ? isBe : false; isFloat = false; }
      else if (type === "fl32") { bits = 32; isBe = ver === 2 ? isBe : false; isFloat = true; }
      else if (type === "fl64") { bits = 64; isBe = ver === 2 ? isBe : false; isFloat = true; }
      else if (type === "fpcm") { isFloat = true; }
    }

    var esds = null, pcmC = null;
    function scanAudioChildren(cs0, ce0) {
      iterBoxes(bytes, cs0, ce0, function (ct, cs, ce) {
        if (ct === "esds" && !esds) esds = parseEsds(bytes, cs, ce);
        else if (ct === "wave") scanAudioChildren(cs, ce);
        else if (ct === "pcmC" && cs + 6 <= ce) {
          var fmtFlags = bytes[cs + 4];
          isBe = (fmtFlags & 1) === 0;
          bits = bytes[cs + 5];
          pcmC = true;
        }
      });
    }
    if (childStart < e) scanAudioChildren(childStart, e);

    var codec = type;
    var desc = null;
    if (type === "mp4a") {
      desc = esds ? esds.asc : null;
      codec = aacCodecFromAsc(desc, esds ? esds.oti : 0x40);
    } else if (PCM_MAP[type]) {
      codec = "pcm";
    }
    return {
      fourcc: type, codec: codec, rate: rate, ch: ch,
      desc: desc, bits: bits || 16, float: isFloat, be: isBe
    };
  }

  // Đọc bảng mẫu stbl của một track
  function parseStbl(bytes, s, e, handler, ts) {
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var stsd = null, stts = null, ctts = null, stss = null;
    var stsc = null, stsz = null, stz2 = null, stco = null, co64 = null;

    iterBoxes(bytes, s, e, function (t, bs, be) {
      if (t === "stsd") stsd = [bs, be];
      else if (t === "stts") stts = [bs, be];
      else if (t === "ctts") ctts = [bs, be];
      else if (t === "stss") stss = [bs, be];
      else if (t === "stsc") stsc = [bs, be];
      else if (t === "stsz") stsz = [bs, be];
      else if (t === "stz2") stz2 = [bs, be];
      else if (t === "stco") stco = [bs, be];
      else if (t === "co64") co64 = [bs, be];
    });

    var entry = null;
    if (stsd && stsd[0] + 8 <= stsd[1]) {
      var count = u32(d, stsd[0] + 4);
      var idx = 0;
      iterBoxes(bytes, stsd[0] + 8, stsd[1], function (t, es, ee) {
        if (idx >= count || entry) { idx++; return; }
        idx++;
        if (handler === "vide") entry = parseVideoEntry(bytes, t, es, ee);
        else if (handler === "soun") entry = parseAudioEntry(bytes, t, es, ee);
      });
    }
    if (!entry) return null;

    // Số lượng và kích thước mẫu
    var n = 0;
    var sizes = null;
    var uniformSize = 0;
    if (stsz && stsz[0] + 12 <= stsz[1]) {
      uniformSize = u32(d, stsz[0] + 4);
      n = u32(d, stsz[0] + 8);
      if (uniformSize === 0) {
        sizes = new Uint32Array(n);
        for (var i = 0; i < n && stsz[0] + 12 + i * 4 + 4 <= stsz[1]; i++) {
          sizes[i] = u32(d, stsz[0] + 12 + i * 4);
        }
      }
    } else if (stz2 && stz2[0] + 12 <= stz2[1]) {
      var fieldSize = bytes[stz2[0] + 7];
      n = u32(d, stz2[0] + 8);
      sizes = new Uint32Array(n);
      var p2 = stz2[0] + 12;
      for (var z = 0; z < n; z++) {
        if (fieldSize === 4) {
          var b = bytes[p2 + (z >> 1)] || 0;
          sizes[z] = (z & 1) === 0 ? (b >> 4) : (b & 0x0f);
        } else if (fieldSize === 8) {
          sizes[z] = bytes[p2 + z] || 0;
        } else if (fieldSize === 16) {
          sizes[z] = p2 + z * 2 + 2 <= stz2[1] ? u16(d, p2 + z * 2) : 0;
        }
      }
    }

    var out = {
      entry: entry, n: n,
      pts: new Float64Array(n),
      dts: new Float64Array(n),
      len: new Float64Array(n),
      off: new Float64Array(n),
      size: new Uint32Array(n),
      key: new Uint8Array(n),
      frames: handler === "soun" ? new Uint32Array(n) : null
    };
    if (n === 0) return out;

    if (uniformSize > 0) out.size.fill(uniformSize);
    else if (sizes) out.size.set(sizes);

    // Chunk offsets
    var chunkOffs = [];
    if (stco && stco[0] + 8 <= stco[1]) {
      var nc = u32(d, stco[0] + 4);
      chunkOffs = new Float64Array(nc);
      for (var c = 0; c < nc && stco[0] + 8 + c * 4 + 4 <= stco[1]; c++) {
        chunkOffs[c] = u32(d, stco[0] + 8 + c * 4);
      }
    } else if (co64 && co64[0] + 8 <= co64[1]) {
      var nc64 = u32(d, co64[0] + 4);
      chunkOffs = new Float64Array(nc64);
      for (var c64 = 0; c64 < nc64 && co64[0] + 8 + c64 * 8 + 8 <= co64[1]; c64++) {
        chunkOffs[c64] = u64(d, co64[0] + 8 + c64 * 8);
      }
    }

    // stsc -> gán byte offset cho từng mẫu
    if (stsc && stsc[0] + 8 <= stsc[1] && chunkOffs.length > 0) {
      var scCount = u32(d, stsc[0] + 4);
      var sc = [];
      for (var k = 0; k < scCount && stsc[0] + 8 + k * 12 + 12 <= stsc[1]; k++) {
        sc.push([u32(d, stsc[0] + 8 + k * 12), u32(d, stsc[0] + 12 + k * 12)]);
      }
      var si = 0, sci = 0;
      for (var ci = 0; ci < chunkOffs.length && si < n; ci++) {
        while (sci + 1 < sc.length && ci + 1 >= sc[sci + 1][0]) sci++;
        var spc = sc[sci] ? sc[sci][1] : 1;
        var curOff = chunkOffs[ci];
        for (var j = 0; j < spc && si < n; j++) {
          out.off[si] = curOff;
          curOff += out.size[si];
          si++;
        }
      }
    }

    // stts -> dts & len
    var curDts = 0;
    if (stts && stts[0] + 8 <= stts[1]) {
      var tc = u32(d, stts[0] + 4);
      var ti = 0;
      for (var r = 0; r < tc && stts[0] + 8 + r * 8 + 8 <= stts[1]; r++) {
        var cnt = u32(d, stts[0] + 8 + r * 8);
        var delta = u32(d, stts[0] + 12 + r * 8);
        for (var q = 0; q < cnt && ti < n; q++) {
          out.dts[ti] = curDts;
          out.len[ti] = delta;
          if (out.frames) out.frames[ti] = Math.round(delta * (entry.rate || ts) / ts) || delta;
          curDts += delta;
          ti++;
        }
      }
    }

    // ctts v0/v1 -> pts
    out.pts.set(out.dts);
    if (ctts && ctts[0] + 8 <= ctts[1]) {
      var cver = bytes[ctts[0]];
      var cc = u32(d, ctts[0] + 4);
      var ci2 = 0;
      for (var cr = 0; cr < cc && ctts[0] + 8 + cr * 8 + 8 <= ctts[1]; cr++) {
        var ccnt = u32(d, ctts[0] + 8 + cr * 8);
        var coff = i32(d, ctts[0] + 12 + cr * 8); // v1 có dấu; QuickTime/AVFoundation cũng ghi bù âm bù hai trong v0
        for (var cq = 0; cq < ccnt && ci2 < n; cq++) {
          out.pts[ci2] = out.dts[ci2] + coff;
          ci2++;
        }
      }
    }

    // stss -> keyframe (vắng stss thì mọi khung là keyframe)
    if (stss && stss[0] + 8 <= stss[1]) {
      var kc = u32(d, stss[0] + 4);
      for (var ki = 0; ki < kc && stss[0] + 8 + ki * 4 + 4 <= stss[1]; ki++) {
        var sn = u32(d, stss[0] + 8 + ki * 4) - 1;
        if (sn >= 0 && sn < n) out.key[sn] = 1;
      }
    } else {
      out.key.fill(1);
    }

    return out;
  }

  // Đọc edit list & quy đổi pts/dts/len sang giây
  function applyEditList(track, movieTs, mediaTs, elst) {
    var emptyLead = 0; // giây edit rỗng ở đầu
    var mediaStart = 0; // đơn vị mediaTs
    var hasElst = false;
    if (elst && elst.length > 0) {
      hasElst = true;
      var i = 0;
      while (i < elst.length && elst[i].mediaTime === -1) {
        emptyLead += elst[i].segDur / movieTs;
        i++;
      }
      if (i < elst.length && elst[i].mediaTime >= 0) {
        mediaStart = elst[i].mediaTime;
      }
    }

    var n = track.n;
    var pts = track.pts, dts = track.dts, len = track.len;
    for (var j = 0; j < n; j++) {
      pts[j] = (pts[j] - mediaStart) / mediaTs + emptyLead;
      dts[j] = (dts[j] - mediaStart) / mediaTs + emptyLead;
      len[j] = len[j] / mediaTs;
    }

    // Nếu không có edit list làm dịch, đưa khung hiện đầu tiên về 0
    if (n > 0 && !hasElst && emptyLead === 0) {
      var minPts = pts[0];
      for (var k = 1; k < n; k++) if (pts[k] < minPts) minPts = pts[k];
      if (minPts > 0) {
        for (var m = 0; m < n; m++) {
          pts[m] -= minPts;
          dts[m] -= minPts;
        }
      }
    }
  }

  // Gộp mẫu PCM liền kề thành gói ~1024 khung cho gọn
  function groupPcm(a) {
    if (a.codec !== "pcm" || a.n === 0) return a;
    var target = 1024;
    var pts = [], len = [], off = [], size = [], frames = [];
    var i = 0;
    while (i < a.n) {
      var gOff = a.off[i], gSize = a.size[i], gFrames = a.frames[i] || 1;
      var gPts = a.pts[i], gLen = a.len[i];
      var j = i + 1;
      while (j < a.n && gFrames < target) {
        var f = a.frames[j] || 1;
        if (a.off[j] !== gOff + gSize) break;
        gSize += a.size[j];
        gFrames += f;
        gLen += a.len[j];
        j++;
      }
      pts.push(gPts); len.push(gLen); off.push(gOff); size.push(gSize); frames.push(gFrames);
      i = j;
    }
    a.n = pts.length;
    a.pts = new Float64Array(pts);
    a.len = new Float64Array(len);
    a.off = new Float64Array(off);
    a.size = new Uint32Array(size);
    a.frames = new Uint32Array(frames);
    return a;
  }

  // Giải nén PCM bytes (theo audio metadata) thành mảng Float32Array mỗi kênh
  function pcm(audio, bytes) {
    if (!audio || audio.codec !== "pcm") throw new Error("pcm");
    var ch = audio.ch || 1;
    var bits = audio.bits || 16;
    var bps = bits >> 3;
    var step = ch * bps;
    var nFrames = Math.floor(bytes.byteLength / step);
    var out = [];
    for (var c = 0; c < ch; c++) out.push(new Float32Array(nFrames));
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var be = !!audio.be;
    var isFloat = !!audio.float;

    for (var i = 0; i < nFrames; i++) {
      var base = i * step;
      for (var k = 0; k < ch; k++) {
        var p = base + k * bps;
        var v = 0;
        if (isFloat) {
          v = bits === 64 ? d.getFloat64(p, !be) : d.getFloat32(p, !be);
        } else if (bits === 16) {
          v = d.getInt16(p, !be) / 32768;
        } else if (bits === 24) {
          var b0 = bytes[p], b1 = bytes[p + 1], b2 = bytes[p + 2];
          var val = be ? ((b0 << 16) | (b1 << 8) | b2) : ((b2 << 16) | (b1 << 8) | b0);
          if (val & 0x800000) val -= 0x1000000;
          v = val / 8388608;
        } else if (bits === 32) {
          v = d.getInt32(p, !be) / 2147483648;
        } else if (bits === 8) {
          v = (d.getInt8(p)) / 128;
        }
        out[k][i] = v;
      }
    }
    return out;
  }

  // Đọc các mảnh moof/trun/tfdt cho fMP4
  function parseFragment(bytes, moofPos, tracksById, trexMap) {
    var d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    iterBoxes(bytes, 8, bytes.byteLength, function (t, ts, te) {
      if (t !== "traf") return;
      var trackId = 0, baseOff = moofPos, defDur = 0, defSize = 0, defFlags = 0;
      var hasBaseOff = false, defaultBaseIsMoof = false;
      var tfdtVal = 0;
      var truns = [];

      iterBoxes(bytes, ts, te, function (ct, cs, ce) {
        if (ct === "tfhd" && cs + 8 <= ce) {
          var flags = (bytes[cs + 1] << 16) | (bytes[cs + 2] << 8) | bytes[cs + 3];
          trackId = u32(d, cs + 4);
          var p = cs + 8;
          if (flags & 0x01 && p + 8 <= ce) { baseOff = u64(d, p); hasBaseOff = true; p += 8; }
          if (flags & 0x02 && p + 4 <= ce) p += 4;
          if (flags & 0x08 && p + 4 <= ce) { defDur = u32(d, p); p += 4; }
          if (flags & 0x10 && p + 4 <= ce) { defSize = u32(d, p); p += 4; }
          if (flags & 0x20 && p + 4 <= ce) { defFlags = u32(d, p); p += 4; }
          if (flags & 0x020000) defaultBaseIsMoof = true;
        } else if (ct === "tfdt" && cs + 8 <= ce) {
          var v = bytes[cs];
          tfdtVal = v === 1 && cs + 12 <= ce ? u64(d, cs + 4) : u32(d, cs + 4);
        } else if (ct === "trun") {
          truns.push([cs, ce]);
        }
      });

      var tr = tracksById[trackId];
      if (!tr) return;
      var trex = trexMap[trackId] || { dur: 0, size: 0, flags: 0 };
      if (!defDur) defDur = trex.dur;
      if (!defSize) defSize = trex.size;
      if (!defFlags) defFlags = trex.flags;
      if (!hasBaseOff && !defaultBaseIsMoof) baseOff = moofPos;

      var curOff = baseOff;
      var curDts = tfdtVal;
      for (var i = 0; i < truns.length; i++) {
        var rs = truns[i][0], re = truns[i][1];
        if (rs + 8 > re) continue;
        var rflags = (bytes[rs + 1] << 16) | (bytes[rs + 2] << 8) | bytes[rs + 3];
        var scount = u32(d, rs + 4);
        var rp = rs + 8;
        if (rflags & 0x01 && rp + 4 <= re) { curOff = baseOff + i32(d, rp); rp += 4; }
        var firstFlags = null;
        if (rflags & 0x04 && rp + 4 <= re) { firstFlags = u32(d, rp); rp += 4; }

        for (var j = 0; j < scount; j++) {
          var sdur = defDur, ssz = defSize, sfl = defFlags, scto = 0;
          if (rflags & 0x100 && rp + 4 <= re) { sdur = u32(d, rp); rp += 4; }
          if (rflags & 0x200 && rp + 4 <= re) { ssz = u32(d, rp); rp += 4; }
          if (rflags & 0x400 && rp + 4 <= re) { sfl = u32(d, rp); rp += 4; }
          if (rflags & 0x800 && rp + 4 <= re) {
            scto = bytes[rs] === 1 ? i32(d, rp) : u32(d, rp);
            rp += 4;
          }
          if (j === 0 && firstFlags !== null) sfl = firstFlags;
          tr.fragPts.push(curDts + scto);
          tr.fragDts.push(curDts);
          tr.fragLen.push(sdur);
          tr.fragOff.push(curOff);
          tr.fragSize.push(ssz);
          tr.fragKey.push((sfl & 0x10000) ? 0 : 1);
          curOff += ssz;
          curDts += sdur;
        }
      }
    });
  }

  async function open(blob) {
    if (!blob || typeof blob.slice !== "function" || blob.size < 8) throw errMp4();

    // Quét các hộp mức cao nhất (chỉ đọc header 8–16 byte)
    var pos = 0, total = blob.size;
    var moovInfo = null;
    var moofList = [];
    var sawFtyp = false, sawMdat = false;
    while (pos + 8 <= total) {
      var hdrBytes = await sliceBytes(blob, pos, 16);
      if (hdrBytes.byteLength < 8) break;
      var hd = new DataView(hdrBytes.buffer, hdrBytes.byteOffset, hdrBytes.byteLength);
      var sz = u32(hd, 0);
      var type = fcc(hdrBytes, 4);
      var hlen = 8;
      if (sz === 1) {
        if (hdrBytes.byteLength < 16) throw errMp4();
        sz = u64(hd, 8);
        hlen = 16;
      } else if (sz === 0) {
        sz = total - pos;
      }
      if (sz < hlen || pos + sz > total) throw errMp4();
      if (type === "ftyp") sawFtyp = true;
      else if (type === "mdat") sawMdat = true;
      else if (type === "moov" && !moovInfo) moovInfo = { off: pos, size: sz, hlen: hlen };
      else if (type === "moof") moofList.push({ off: pos, size: sz });
      pos += sz;
    }

    if (!moovInfo || (!sawFtyp && !sawMdat && moovInfo.size < 16)) throw errMp4();
    if (moovInfo.size > 256 * 1024 * 1024) throw errMp4();

    var moov = await sliceBytes(blob, moovInfo.off, moovInfo.size);
    var md = new DataView(moov.buffer, moov.byteOffset, moov.byteLength);

    var movieTs = 1000, movieDur = 0;
    var mvhd = findBox(moov, moovInfo.hlen, moov.byteLength, "mvhd");
    if (mvhd && mvhd[0] + 20 <= mvhd[1]) {
      var mv = moov[mvhd[0]];
      if (mv === 1 && mvhd[0] + 32 <= mvhd[1]) {
        movieTs = u32(md, mvhd[0] + 20);
        movieDur = u64(md, mvhd[0] + 24);
      } else {
        movieTs = u32(md, mvhd[0] + 12);
        movieDur = u32(md, mvhd[0] + 16);
      }
    }

    var trexMap = {};
    var mvex = findBox(moov, moovInfo.hlen, moov.byteLength, "mvex");
    if (mvex) {
      iterBoxes(moov, mvex[0], mvex[1], function (t, s, e) {
        if (t === "trex" && s + 24 <= e) {
          trexMap[u32(md, s + 4)] = {
            dur: u32(md, s + 12), size: u32(md, s + 16), flags: u32(md, s + 20)
          };
        }
      });
    }

    var itunPriming = 0;
    var udta = findBox(moov, moovInfo.hlen, moov.byteLength, "udta");
    if (udta) {
      var meta = findBox(moov, udta[0], udta[1], "meta");
      if (meta && meta[0] + 4 <= meta[1]) {
        var ilst = findBox(moov, meta[0] + 4, meta[1], "ilst");
        if (ilst) {
          iterBoxes(moov, ilst[0], ilst[1], function (it, is, ie) {
            if (it !== "----" || itunPriming > 0) return;
            var nm = findBox(moov, is, ie, "name");
            var dt = findBox(moov, is, ie, "data");
            if (!nm || !dt || nm[0] + 4 > nm[1] || dt[0] + 8 > dt[1]) return;
            var key = decLatin.decode(moov.subarray(nm[0] + 4, nm[1]));
            if (key !== "iTunSMPB") return;
            var txt = decLatin.decode(moov.subarray(dt[0] + 8, dt[1])).trim();
            var parts = txt.split(/\s+/);
            if (parts.length >= 2) {
              var pr = parseInt(parts[1], 16);
              if (pr > 0 && pr <= 65536) itunPriming = pr;
            }
          });
        }
      }
    }

    var tracks = [];
    var tracksById = {};
    iterBoxes(moov, moovInfo.hlen, moov.byteLength, function (t, s, e) {
      if (t !== "trak") return;
      var tkhd = findBox(moov, s, e, "tkhd");
      var mdia = findBox(moov, s, e, "mdia");
      if (!tkhd || !mdia) return;

      var tv = moov[tkhd[0]];
      var trackId = u32(md, tkhd[0] + (tv === 1 ? 20 : 12));
      var matOff = tkhd[0] + (tv === 1 ? 52 : 40);
      var xf = matOff + 36 <= tkhd[1] ? parseMatrix(md, matOff) : { rot: 0, flip: false };

      var elst = [];
      var edts = findBox(moov, s, e, "edts");
      if (edts) {
        var elstBox = findBox(moov, edts[0], edts[1], "elst");
        if (elstBox && elstBox[0] + 8 <= elstBox[1]) {
          var ev = moov[elstBox[0]];
          var ec = u32(md, elstBox[0] + 4);
          var ep = elstBox[0] + 8;
          for (var ei = 0; ei < ec; ei++) {
            if (ev === 1 && ep + 20 <= elstBox[1]) {
              elst.push({ segDur: u64(md, ep), mediaTime: i64(md, ep + 8) });
              ep += 20;
            } else if (ev === 0 && ep + 12 <= elstBox[1]) {
              elst.push({ segDur: u32(md, ep), mediaTime: i32(md, ep + 4) });
              ep += 12;
            }
          }
        }
      }

      var hdlr = findBox(moov, mdia[0], mdia[1], "hdlr");
      var mdhd = findBox(moov, mdia[0], mdia[1], "mdhd");
      var minf = findBox(moov, mdia[0], mdia[1], "minf");
      if (!hdlr || !mdhd || !minf || hdlr[0] + 12 > hdlr[1]) return;
      var handler = fcc(moov, hdlr[0] + 8);
      if (handler !== "vide" && handler !== "soun") return;

      var hv = moov[mdhd[0]];
      var mediaTs = u32(md, mdhd[0] + (hv === 1 ? 20 : 12)) || 1;
      var stbl = findBox(moov, minf[0], minf[1], "stbl");
      if (!stbl) return;
      var parsed = parseStbl(moov, stbl[0], stbl[1], handler, mediaTs);
      if (!parsed) return;

      var tr = {
        id: trackId, handler: handler, mediaTs: mediaTs,
        elst: elst, rot: xf.rot, flip: xf.flip,
        parsed: parsed,
        fragPts: [], fragDts: [], fragLen: [], fragOff: [], fragSize: [], fragKey: []
      };
      tracks.push(tr);
      tracksById[trackId] = tr;
    });

    // Đọc các moof nếu là tệp phân mảnh
    for (var mi = 0; mi < moofList.length; mi++) {
      var m = moofList[mi];
      var mb = await sliceBytes(blob, m.off, m.size);
      parseFragment(mb, m.off, tracksById, trexMap);
    }

    // Hợp nhất mẫu từ fragment vào bảng mẫu nếu có
    for (var ti = 0; ti < tracks.length; ti++) {
      var tr = tracks[ti];
      if (tr.fragOff.length > 0) {
        var fn = tr.fragOff.length;
        tr.parsed.n = fn;
        tr.parsed.pts = new Float64Array(tr.fragPts);
        tr.parsed.dts = new Float64Array(tr.fragDts);
        tr.parsed.len = new Float64Array(tr.fragLen);
        tr.parsed.off = new Float64Array(tr.fragOff);
        tr.parsed.size = new Uint32Array(tr.fragSize);
        tr.parsed.key = new Uint8Array(tr.fragKey);
        if (tr.handler === "soun") {
          tr.parsed.frames = new Uint32Array(fn);
          var r = tr.parsed.entry.rate || tr.mediaTs;
          for (var fi = 0; fi < fn; fi++) {
            tr.parsed.frames[fi] = Math.round(tr.fragLen[fi] * r / tr.mediaTs) || tr.fragLen[fi];
          }
        }
      }
      var elst = tr.elst;
      if (!elst.length && itunPriming > 0 && tr.handler === "soun" && tr.parsed.entry.codec !== "pcm") {
        var pRate = tr.parsed.entry.rate || tr.mediaTs;
        elst = [{ segDur: 0, mediaTime: Math.round(itunPriming * tr.mediaTs / pRate) }];
      }
      applyEditList(tr.parsed, movieTs, tr.mediaTs, elst);
    }

    // Chọn rãnh hình đầu tiên giải được và rãnh tiếng mp4a/pcm đầu tiên
    var vTrack = null, aTrack = null;
    var vFallback = null;
    for (var i = 0; i < tracks.length; i++) {
      var tk = tracks[i];
      var fc = tk.parsed.entry.fourcc;
      if (tk.handler === "vide" && tk.parsed.n > 0) {
        if (!vFallback) vFallback = tk;
        if (!vTrack && VIDEO_KNOWN[fc]) vTrack = tk;
      } else if (tk.handler === "soun" && tk.parsed.n > 0) {
        if (!aTrack && (fc === "mp4a" || PCM_MAP[fc])) aTrack = tk;
      }
    }
    if (!vTrack) vTrack = vFallback;
    if (!vTrack && !aTrack) throw errMp4();

    var video = null;
    if (vTrack) {
      var vp = vTrack.parsed, ve = vp.entry;
      var vDur = 0;
      for (var vi = 0; vi < vp.n; vi++) vDur += vp.len[vi];
      var fps = vDur > 0 ? vp.n / vDur : 0;
      video = {
        fourcc: ve.fourcc, codec: ve.codec,
        w: ve.w, h: ve.h, rot: vTrack.rot, flip: vTrack.flip,
        fps: fps, desc: ve.desc, color: ve.color,
        n: vp.n, pts: vp.pts, dts: vp.dts, len: vp.len,
        off: vp.off, size: vp.size, key: vp.key
      };
    }

    var audio = null;
    if (aTrack) {
      var ap = aTrack.parsed, ae = ap.entry;
      audio = {
        fourcc: ae.fourcc, codec: ae.codec,
        rate: ae.rate, ch: ae.ch, desc: ae.desc,
        bits: ae.bits, float: ae.float, be: ae.be,
        n: ap.n, pts: ap.pts, len: ap.len,
        off: ap.off, size: ap.size, frames: ap.frames
      };
      if (audio.codec === "pcm") groupPcm(audio);
    }

    var dur = movieTs > 0 ? movieDur / movieTs : 0;
    if (dur <= 0) {
      if (video && video.n > 0) {
        var veMax = 0;
        for (var x = 0; x < video.n; x++) {
          var ex = video.pts[x] + video.len[x];
          if (ex > veMax) veMax = ex;
        }
        dur = veMax;
      }
      if (audio && audio.n > 0) {
        var aeEnd = audio.pts[audio.n - 1] + audio.len[audio.n - 1];
        if (aeEnd > dur) dur = aeEnd;
      }
    }

    return { dur: dur, video: video, audio: audio };
  }

  // ===== MUXER: ghi MP4 với moov đứng trước mdat =====
  function concatU8(list) {
    var total = 0, i;
    for (i = 0; i < list.length; i++) total += list[i].byteLength;
    var out = new Uint8Array(total);
    var p = 0;
    for (i = 0; i < list.length; i++) {
      out.set(list[i], p);
      p += list[i].byteLength;
    }
    return out;
  }

  function box(type) {
    var parts = [];
    for (var i = 1; i < arguments.length; i++) {
      if (arguments[i]) parts.push(arguments[i]);
    }
    var body = parts.length === 1 ? parts[0] : concatU8(parts);
    var out = new Uint8Array(8 + body.byteLength);
    var d = new DataView(out.buffer);
    d.setUint32(0, out.byteLength, false);
    for (var k = 0; k < 4; k++) out[4 + k] = type.charCodeAt(k);
    out.set(body, 8);
    return out;
  }

  function fullBox(type, ver, flags) {
    var hdr = new Uint8Array(4);
    hdr[0] = ver & 255;
    hdr[1] = (flags >> 16) & 255;
    hdr[2] = (flags >> 8) & 255;
    hdr[3] = flags & 255;
    var args = [type, hdr];
    for (var i = 3; i < arguments.length; i++) args.push(arguments[i]);
    return box.apply(null, args);
  }

  function u32Buf(arr) {
    var out = new Uint8Array(arr.length * 4);
    var d = new DataView(out.buffer);
    for (var i = 0; i < arr.length; i++) d.setUint32(i * 4, arr[i] >>> 0, false);
    return out;
  }

  function u64Buf(arr) {
    var out = new Uint8Array(arr.length * 8);
    var d = new DataView(out.buffer);
    for (var i = 0; i < arr.length; i++) {
      var hi = Math.floor(arr[i] / 4294967296);
      var lo = arr[i] - hi * 4294967296;
      d.setUint32(i * 8, hi >>> 0, false);
      d.setUint32(i * 8 + 4, lo >>> 0, false);
    }
    return out;
  }

  function descLen(len) {
    var bytes = [len & 0x7f];
    len >>>= 7;
    while (len > 0) {
      bytes.unshift((len & 0x7f) | 0x80);
      len >>>= 7;
    }
    return new Uint8Array(bytes);
  }

  function buildEsds(asc) {
    var dsi = concatU8([new Uint8Array([0x05]), descLen(asc.byteLength), asc]);
    var dcdBody = concatU8([
      new Uint8Array([0x40, 0x15, 0x00, 0x00, 0x00, 0x00, 0x01, 0xf4, 0x00, 0x00, 0x01, 0xf4, 0x00]),
      dsi
    ]);
    var dcd = concatU8([new Uint8Array([0x04]), descLen(dcdBody.byteLength), dcdBody]);
    var sl = new Uint8Array([0x06, 0x01, 0x02]);
    var esBody = concatU8([new Uint8Array([0x00, 0x02, 0x00]), dcd, sl]);
    var es = concatU8([new Uint8Array([0x03]), descLen(esBody.byteLength), esBody]);
    return fullBox("esds", 0, 0, es);
  }

  function defaultAsc(rate, ch) {
    var rates = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
    var ri = rates.indexOf(rate);
    if (ri < 0) ri = 3;
    var aot = 2; // AAC-LC
    return new Uint8Array([((aot << 3) | (ri >> 1)) & 255, (((ri & 1) << 7) | ((ch & 15) << 3)) & 255]);
  }

  function toU8(v) {
    if (!v) return null;
    if (v instanceof Uint8Array) return v;
    if (v instanceof ArrayBuffer) return new Uint8Array(v);
    if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
    return null;
  }

  function makeStts(deltas) {
    var runs = [];
    for (var i = 0; i < deltas.length; i++) {
      var val = Math.max(0, Math.round(deltas[i]));
      if (runs.length && runs[runs.length - 1][1] === val) runs[runs.length - 1][0]++;
      else runs.push([1, val]);
    }
    var arr = [runs.length];
    for (var j = 0; j < runs.length; j++) { arr.push(runs[j][0], runs[j][1]); }
    return fullBox("stts", 0, 0, u32Buf(arr));
  }

  function makeCtts(offsets) {
    var runs = [];
    for (var i = 0; i < offsets.length; i++) {
      var val = Math.round(offsets[i]);
      if (runs.length && runs[runs.length - 1][1] === val) runs[runs.length - 1][0]++;
      else runs.push([1, val]);
    }
    var arr = [runs.length];
    for (var j = 0; j < runs.length; j++) { arr.push(runs[j][0], runs[j][1]); }
    return fullBox("ctts", 0, 0, u32Buf(arr));
  }

  function makeStsc(stscEntries) {
    var arr = [stscEntries.length];
    for (var i = 0; i < stscEntries.length; i++) {
      arr.push(stscEntries[i][0], stscEntries[i][1], 1);
    }
    return fullBox("stsc", 0, 0, u32Buf(arr));
  }

  function makeStsz(sizes) {
    var arr = [0, sizes.length];
    for (var i = 0; i < sizes.length; i++) arr.push(sizes[i]);
    return fullBox("stsz", 0, 0, u32Buf(arr));
  }

  function makeElst(segDur, mediaTime) {
    var buf = new Uint8Array(16);
    var d = new DataView(buf.buffer);
    d.setUint32(0, 1, false);
    d.setUint32(4, Math.max(0, Math.round(segDur)), false);
    d.setInt32(8, Math.round(mediaTime), false);
    d.setUint16(12, 1, false);
    d.setUint16(14, 0, false);
    return box("edts", fullBox("elst", 0, 0, buf));
  }

  function makeHdlr(type, name) {
    var nameBytes = encAscii.encode(name + "\0");
    var body = new Uint8Array(20 + nameBytes.byteLength);
    for (var i = 0; i < 4; i++) body[4 + i] = type.charCodeAt(i);
    body.set(nameBytes, 20);
    return fullBox("hdlr", 0, 0, body);
  }

  function makeTkhd(id, dur, w, h, isAudio) {
    var b = new Uint8Array(80);
    var d = new DataView(b.buffer);
    d.setUint32(8, id, false);
    d.setUint32(16, Math.round(dur), false);
    if (isAudio) d.setUint16(32, 0x0100, false);
    // Ma trận đơn vị
    d.setUint32(36, 0x00010000, false);
    d.setUint32(52, 0x00010000, false);
    d.setUint32(68, 0x40000000, false);
    d.setUint32(72, (w << 16) >>> 0, false);
    d.setUint32(76, (h << 16) >>> 0, false);
    return fullBox("tkhd", 0, 3, b);
  }

  function makeMdhd(ts, dur) {
    var b = new Uint8Array(20);
    var d = new DataView(b.buffer);
    d.setUint32(8, ts >>> 0, false);
    d.setUint32(12, Math.round(dur) >>> 0, false);
    d.setUint16(16, 0x55c4, false); // und
    return fullBox("mdhd", 0, 0, b);
  }

  function makeMvhd(ts, dur, nextId) {
    var b = new Uint8Array(96);
    var d = new DataView(b.buffer);
    d.setUint32(8, ts >>> 0, false);
    d.setUint32(12, Math.round(dur) >>> 0, false);
    d.setUint32(16, 0x00010000, false);
    d.setUint16(20, 0x0100, false);
    d.setUint32(32, 0x00010000, false);
    d.setUint32(48, 0x00010000, false);
    d.setUint32(64, 0x40000000, false);
    d.setUint32(92, nextId, false);
    return fullBox("mvhd", 0, 0, b);
  }

  function Mux(cfg) {
    this.w = cfg.w | 0;
    this.h = cfg.h | 0;
    this.fps = cfg.fps || 30;
    this.hevc = !!cfg.hevc;
    this.acfg = cfg.audio || null;
    this.vDesc = null;
    this.aDesc = null;
    this.vSamps = []; // { data, ts, dur, key }
    this.aSamps = [];
    this.blobs = [];
    this.curBuf = [];
    this.curLen = 0;
    this.mdatLen = 0;
  }

  Mux.prototype._store = function (bytes) {
    var off = this.mdatLen;
    this.mdatLen += bytes.byteLength;
    this.curBuf.push(bytes);
    this.curLen += bytes.byteLength;
    if (this.curLen >= MUX_BLOB) {
      this.blobs.push(new Blob(this.curBuf));
      this.curBuf = [];
      this.curLen = 0;
    }
    return off;
  };

  Mux.prototype.v = function (chunk, meta) {
    if (meta && meta.decoderConfig && meta.decoderConfig.description && !this.vDesc) {
      this.vDesc = toU8(meta.decoderConfig.description).slice();
    }
    var buf = new Uint8Array(chunk.byteLength);
    chunk.copyTo(buf);
    var rel = this._store(buf);
    this.vSamps.push({
      rel: rel,
      size: buf.byteLength,
      ts: chunk.timestamp || 0,   // micro giây
      dur: chunk.duration || 0,
      key: chunk.type === "key" ? 1 : 0
    });
  };

  Mux.prototype.a = function (chunk, meta) {
    if (!this.acfg) return;
    if (meta && meta.decoderConfig && meta.decoderConfig.description && !this.aDesc) {
      var ds = toU8(meta.decoderConfig.description).slice();
      if (ds[0] === 0x03) { // Safari đưa cả ES_Descriptor, chỉ lấy AudioSpecificConfig bên trong (nhãn 0x05)
        for (var q = 5; q < ds.length - 2; q++) if (ds[q] === 0x05) { var e = q + 1; while (ds[e] & 0x80) e++; var L5 = ds[e]; if (L5 >= 2 && e + 1 + L5 <= ds.length) { ds = ds.slice(e + 1, e + 1 + L5); break; } }
      }
      this.aDesc = ds;
    }
    var buf = new Uint8Array(chunk.byteLength);
    chunk.copyTo(buf);
    var rel = this._store(buf);
    this.aSamps.push({
      rel: rel,
      size: buf.byteLength,
      ts: chunk.timestamp || 0,
      dur: chunk.duration || 0,
      key: 1
    });
  };

  Mux.prototype.end = function (opts) {
    var hasV = this.vSamps.length > 0;
    var hasA = this.aSamps.length > 0 && !!this.acfg;
    var aRate = hasA ? (this.acfg.rate || 48000) : 48000;
    var aCh = hasA ? (this.acfg.ch || 2) : 2;

    // 1. Xây bảng thời gian hình (hỗ trợ B-frame: dts, ctts, elst)
    var vPts = [], vDts = [], vDeltas = [], vCtts = [], vKey = [], vSizes = [], vRels = [];
    var vMediaDur = 0, vElstDelay = 0, needCtts = false;
    if (hasV) {
      var vn = this.vSamps.length;
      var defVDur = Math.max(1, Math.round(V_TS / this.fps));
      var minTs = this.vSamps[0].ts;
      for (var i = 1; i < vn; i++) if (this.vSamps[i].ts < minTs) minTs = this.vSamps[i].ts;
      var sortedPts = [];
      for (i = 0; i < vn; i++) sortedPts.push(Math.round((this.vSamps[i].ts - minTs) * V_TS / 1e6));
      sortedPts.sort(function (a, b) { return a - b; });
      var curD = 0;
      for (i = 0; i < vn; i++) {
        var sv = this.vSamps[i];
        var d = sv.dur > 0 ? Math.max(1, Math.round(sv.dur * V_TS / 1e6)) : defVDur;
        var p = Math.round((sv.ts - minTs) * V_TS / 1e6);
        vPts.push(p);
        vDts.push(curD);
        vDeltas.push(d);
        vKey.push(sv.key);
        vSizes.push(sv.size);
        vRels.push(sv.rel);
        curD += d;
      }
      vMediaDur = curD;
      var minRawCts = 0;
      for (i = 0; i < vn; i++) {
        var raw = vPts[i] - vDts[i];
        if (raw < minRawCts) minRawCts = raw;
        if (raw !== 0) needCtts = true;
      }
      vElstDelay = minRawCts < 0 ? -minRawCts : 0;
      for (i = 0; i < vn; i++) vCtts.push((vPts[i] - vDts[i]) + vElstDelay);
    }

    // 2. Xây bảng thời gian tiếng & priming
    var aDeltas = [], aSizes = [], aRels = [], aMediaDur = 0, aPriming = 0;
    if (hasA) {
      var an = this.aSamps.length;
      var defADur = 1024;
      var minATs = this.aSamps[0].ts;
      if (opts && typeof opts.priming === "number" && opts.priming > 0) {
        // Nếu >= 1 coi là số mẫu, ngược lại coi là giây
        aPriming = opts.priming >= 1 ? Math.round(opts.priming) : Math.round(opts.priming * aRate);
      } else if (minATs < 0) {
        aPriming = Math.round(-minATs * aRate / 1e6);
      }
      for (var j = 0; j < an; j++) {
        var sa = this.aSamps[j];
        var ad = sa.dur > 0 ? Math.max(1, Math.round(sa.dur * aRate / 1e6)) : defADur;
        aDeltas.push(ad);
        aSizes.push(sa.size);
        aRels.push(sa.rel);
        aMediaDur += ad;
      }
    }

    // 3. Xen kẽ các chunk hình/tiếng mỗi ~0.5 giây để dựng stsc/stco
    function buildChunks(samps, deltas, ts) {
      var chunks = []; // { rel, count, startIdx, time }
      if (samps.length === 0) return chunks;
      var limit = ts * 0.5;
      var curTime = 0, start = 0, acc = 0;
      for (var i = 0; i < samps.length; i++) {
        acc += deltas[i];
        var isLast = i === samps.length - 1;
        var nextContig = !isLast && (samps[i + 1].rel === samps[i].rel + samps[i].size);
        if (isLast || acc >= limit || !nextContig) {
          chunks.push({ rel: samps[start].rel, count: i - start + 1, time: curTime });
          curTime += acc;
          start = i + 1;
          acc = 0;
        }
      }
      return chunks;
    }

    var vChunks = hasV ? buildChunks(this.vSamps, vDeltas, V_TS) : [];
    var aChunks = hasA ? buildChunks(this.aSamps, aDeltas, aRate) : [];
    var vStsc = [], aStsc = [];
    var prev = -1;
    for (var vi = 0; vi < vChunks.length; vi++) {
      if (vChunks[vi].count !== prev) { vStsc.push([vi + 1, vChunks[vi].count]); prev = vChunks[vi].count; }
    }
    prev = -1;
    for (var ai = 0; ai < aChunks.length; ai++) {
      if (aChunks[ai].count !== prev) { aStsc.push([ai + 1, aChunks[ai].count]); prev = aChunks[ai].count; }
    }

    var vMovieDur = hasV ? Math.round(vMediaDur * 1000 / V_TS) : 0;
    var aMovieDur = hasA ? Math.round(Math.max(0, aMediaDur - aPriming) * 1000 / aRate) : 0;
    var movieDur = Math.max(vMovieDur, aMovieDur);

    var ftyp = box("ftyp",
      encAscii.encode("isom"), u32Buf([0x200]),
      encAscii.encode("isomiso2avc1mp41")
    );

    function buildMoov(baseOff, use64) {
      var traks = [];
      if (hasV) {
        var vEntryType = this.hevc ? "hvc1" : "avc1";
        var vEntryHdr = new Uint8Array(78);
        var vd = new DataView(vEntryHdr.buffer);
        vd.setUint16(6, 1, false);
        vd.setUint16(24, this.w, false);
        vd.setUint16(26, this.h, false);
        vd.setUint32(28, 0x00480000, false);
        vd.setUint32(32, 0x00480000, false);
        vd.setUint16(40, 1, false);
        vd.setUint16(74, 0x0018, false);
        vd.setInt16(76, -1, false);
        var vDescBox = this.vDesc ? box(this.hevc ? "hvcC" : "avcC", this.vDesc) : null;
        // BT.709 nclx
        var colr = box("colr", new Uint8Array([
          0x6e, 0x63, 0x6c, 0x78, 0x00, 0x01, 0x00, 0x01, 0x00, 0x01, 0x00
        ]));
        var vSampleEntry = box(vEntryType, vEntryHdr, vDescBox, colr);
        var vStsd = fullBox("stsd", 0, 0, u32Buf([1]), vSampleEntry);
        var vStssArr = [];
        for (var k = 0; k < vKey.length; k++) if (vKey[k]) vStssArr.push(k + 1);
        var vStss = fullBox("stss", 0, 0, u32Buf([vStssArr.length].concat(vStssArr)));
        var vOffs = vChunks.map(function (c) { return baseOff + c.rel; });
        var vCo = use64
          ? fullBox("co64", 0, 0, u32Buf([vOffs.length]), u64Buf(vOffs))
          : fullBox("stco", 0, 0, u32Buf([vOffs.length].concat(vOffs)));
        var vStbl = box("stbl",
          vStsd,
          makeStts(vDeltas),
          needCtts ? makeCtts(vCtts) : null,
          vStss,
          makeStsc(vStsc),
          makeStsz(vSizes),
          vCo
        );
        var vmhd = fullBox("vmhd", 0, 1, new Uint8Array(8));
        var dinf = box("dinf", fullBox("dref", 0, 0, u32Buf([1]), fullBox("url ", 0, 1)));
        var vMinf = box("minf", vmhd, dinf, vStbl);
        var vMdia = box("mdia", makeMdhd(V_TS, vMediaDur), makeHdlr("vide", "VideoHandler"), vMinf);
        var vEdts = vElstDelay > 0 ? makeElst(vMovieDur, vElstDelay) : null;
        traks.push(box("trak", makeTkhd(1, vMovieDur, this.w, this.h, false), vEdts, vMdia));
      }
      if (hasA) {
        var aEntryHdr = new Uint8Array(28);
        var ad = new DataView(aEntryHdr.buffer);
        ad.setUint16(6, 1, false);
        ad.setUint16(16, aCh, false);
        ad.setUint16(18, 16, false);
        ad.setUint32(24, (aRate << 16) >>> 0, false);
        var asc = this.aDesc || defaultAsc(aRate, aCh);
        var aSampleEntry = box("mp4a", aEntryHdr, buildEsds(asc));
        var aStsd = fullBox("stsd", 0, 0, u32Buf([1]), aSampleEntry);
        var aOffs = aChunks.map(function (c) { return baseOff + c.rel; });
        var aCo = use64
          ? fullBox("co64", 0, 0, u32Buf([aOffs.length]), u64Buf(aOffs))
          : fullBox("stco", 0, 0, u32Buf([aOffs.length].concat(aOffs)));
        var aStbl = box("stbl",
          aStsd,
          // nhãn "roll": báo phần đệm đầu của AAC đã tính trong edts, thiếu nó trình phát của Apple lùi tiếng thêm 44 ms
          fullBox("sgpd", 1, 0, new Uint8Array([0x72, 0x6f, 0x6c, 0x6c, 0, 0, 0, 2, 0, 0, 0, 1, 0xff, 0xff])),
          fullBox("sbgp", 0, 0, new Uint8Array([0x72, 0x6f, 0x6c, 0x6c, 0, 0, 0, 1, an >>> 24, an >>> 16 & 255, an >>> 8 & 255, an & 255, 0, 0, 0, 1])),
          makeStts(aDeltas),
          makeStsc(aStsc),
          makeStsz(aSizes),
          aCo
        );
        var smhd = fullBox("smhd", 0, 0, new Uint8Array(4));
        var adinf = box("dinf", fullBox("dref", 0, 0, u32Buf([1]), fullBox("url ", 0, 1)));
        var aMinf = box("minf", smhd, adinf, aStbl);
        var aMdia = box("mdia", makeMdhd(aRate, aMediaDur), makeHdlr("soun", "SoundHandler"), aMinf);
        var aEdts = aPriming > 0 ? makeElst(aMovieDur, aPriming) : null;
        traks.push(box("trak", makeTkhd(hasV ? 2 : 1, aMovieDur, 0, 0, true), aEdts, aMdia));
      }
      return box.apply(null, ["moov", makeMvhd(1000, movieDur, traks.length + 1)].concat(traks));
    }

    // Dựng moov hai lần để biết chính xác độ lệch dữ liệu mdat
    var use64 = this.mdatLen + 65536 > FOUR_GB;
    var mdatHdrLen = use64 ? 16 : 8;
    var moov = buildMoov.call(this, 0, use64);
    var dataStart = ftyp.byteLength + moov.byteLength + mdatHdrLen;
    if (!use64 && dataStart + this.mdatLen > FOUR_GB) {
      use64 = true;
      mdatHdrLen = 16;
      moov = buildMoov.call(this, 0, true);
      dataStart = ftyp.byteLength + moov.byteLength + mdatHdrLen;
    }
    moov = buildMoov.call(this, dataStart, use64);

    var mdatHdr = new Uint8Array(mdatHdrLen);
    var mh = new DataView(mdatHdr.buffer);
    if (use64) {
      mh.setUint32(0, 1, false);
      mdatHdr[4] = 109; mdatHdr[5] = 100; mdatHdr[6] = 97; mdatHdr[7] = 116; // mdat
      var mTotal = 16 + this.mdatLen;
      var mHi = Math.floor(mTotal / 4294967296);
      mh.setUint32(8, mHi >>> 0, false);
      mh.setUint32(12, (mTotal - mHi * 4294967296) >>> 0, false);
    } else {
      mh.setUint32(0, (8 + this.mdatLen) >>> 0, false);
      mdatHdr[4] = 109; mdatHdr[5] = 100; mdatHdr[6] = 97; mdatHdr[7] = 116;
    }

    var outParts = [ftyp, moov, mdatHdr].concat(this.blobs);
    if (this.curLen > 0) outParts = outParts.concat(this.curBuf);
    return new Blob(outParts, { type: "video/mp4" });
  };

  return { open: open, reader: reader, pcm: pcm, Mux: Mux };
})();

if (typeof module !== "undefined") module.exports = VMP4;
