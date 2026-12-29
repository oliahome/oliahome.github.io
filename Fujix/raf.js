/* app11/raf.js — Pure JS Fujifilm RAF sensor decoder (Browser / Safari iPhone & Node)
 * API: async function rafCam(blob, { bin, dung } = {})
 * Returns: { w, h, bin, rgb: Float32Array(w*h*3), sat: Uint8Array(w*h), full: [W,H], crop: [x,y,w,h], wb: [r,g,b] } | null
 * Never throws; cancellable via dung() === true; reads blob.slice in chunks.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
    module.exports.rafCam = api.rafCam;
  }
  if (typeof root !== 'undefined') {
    root.rafCam = api.rafCam;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Default Fujifilm X-Trans 6x6 pattern (0=R, 1=G, 2=B)
  const XTRANS_DEFAULT = new Uint8Array([
    1, 0, 2, 1, 2, 0,
    2, 1, 1, 0, 1, 1,
    0, 1, 1, 2, 1, 1,
    1, 2, 0, 1, 0, 2,
    0, 1, 1, 2, 1, 1,
    2, 1, 1, 0, 1, 1,
  ]);
  const BAYER_DEFAULT = new Uint8Array([0, 1, 1, 2]);

  function u16be(dv, o) { return dv.getUint16(o, false); }
  function u32be(dv, o) { return dv.getUint32(o, false); }
  function u16le(dv, o) { return dv.getUint16(o, true); }
  function u32le(dv, o) { return dv.getUint32(o, true); }

  async function readSlice(blob, start, length) {
    const size = blob.size;
    if (start < 0 || start >= size || length <= 0) return null;
    const end = Math.min(size, start + length);
    if (end <= start) return null;
    const ab = await blob.slice(start, end).arrayBuffer();
    return new Uint8Array(ab);
  }

  function parseTagBlock(buf) {
    const res = { cropTop: 0, cropLeft: 0, cropW: 0, cropH: 0, xtrans: null, bayer: null };
    if (!buf || buf.length < 4) return res;
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const nTags = u32be(dv, 0);
    let pos = 4;
    for (let i = 0; i < nTags && pos + 4 <= buf.length; i++) {
      const tag = u16be(dv, pos);
      const len = u16be(dv, pos + 2);
      pos += 4;
      if (pos + len > buf.length) break;
      if (tag === 0x110 && len >= 4) {
        res.cropTop = u16be(dv, pos);
        res.cropLeft = u16be(dv, pos + 2);
      } else if (tag === 0x111 && len >= 4) {
        res.cropH = u16be(dv, pos);
        res.cropW = u16be(dv, pos + 2);
      } else if (tag === 0x131 && len === 36) {
        // RAF tag 0x131 is stored in reversed order
        const pat = new Uint8Array(36);
        for (let k = 0; k < 36; k++) pat[k] = buf[pos + 35 - k];
        res.xtrans = pat;
      } else if (tag === 0x130 && len >= 4) {
        res.bayer = new Uint8Array(buf.subarray(pos, pos + 4));
      }
      pos += len;
    }
    return res;
  }

  async function parseCfaTiff(blob, cfaOff, cfaLen) {
    const hdr = await readSlice(blob, cfaOff, Math.min(256, cfaLen));
    if (!hdr || hdr.length < 8) return null;
    const isLE = hdr[0] === 0x49 && hdr[1] === 0x49;
    const dvH = new DataView(hdr.buffer, hdr.byteOffset, hdr.byteLength);
    const r16 = (dv, o) => dv.getUint16(o, isLE);
    const r32 = (dv, o) => dv.getUint32(o, isLE);
    if (r16(dvH, 2) !== 0x002A) return null;
    const ifd0Off = r32(dvH, 4);
    const ifd0 = await readSlice(blob, cfaOff + ifd0Off, Math.min(1024, cfaLen - ifd0Off));
    if (!ifd0 || ifd0.length < 2) return null;
    const dv0 = new DataView(ifd0.buffer, ifd0.byteOffset, ifd0.byteLength);
    const cnt0 = r16(dv0, 0);
    let f000Off = 0;
    for (let i = 0; i < cnt0; i++) {
      const e = 2 + i * 12;
      if (e + 12 > ifd0.length) break;
      if (r16(dv0, e) === 0xF000) {
        f000Off = r32(dv0, e + 8);
        break;
      }
    }
    if (!f000Off || f000Off >= cfaLen) return null;
    const sub = await readSlice(blob, cfaOff + f000Off, Math.min(1024, cfaLen - f000Off));
    if (!sub || sub.length < 2) return null;
    const dvS = new DataView(sub.buffer, sub.byteOffset, sub.byteLength);
    const cntS = r16(dvS, 0);

    const out = {
      W: 0, H: 0, bits: 14,
      stripOff: 0, stripLen: 0,
      black: 0, wb: [1, 1, 1],
      blackArr: null,
    };

    for (let i = 0; i < cntS; i++) {
      const e = 2 + i * 12;
      if (e + 12 > sub.length) break;
      const tag = r16(dvS, e);
      const type = r16(dvS, e + 2);
      const count = r32(dvS, e + 4);
      const valOff = e + 8;
      if (tag === 0xF001) out.W = type === 3 ? r16(dvS, valOff) : r32(dvS, valOff);
      else if (tag === 0xF002) out.H = type === 3 ? r16(dvS, valOff) : r32(dvS, valOff);
      else if (tag === 0xF003) out.bits = type === 3 ? r16(dvS, valOff) : r32(dvS, valOff);
      else if (tag === 0xF007) out.stripOff = cfaOff + r32(dvS, valOff);
      else if (tag === 0xF008) out.stripLen = r32(dvS, valOff);
      else if (tag === 0xF00A && count > 0) {
        const elemSz = type === 3 ? 2 : 4;
        if (count * elemSz <= 4) {
          out.black = type === 3 ? r16(dvS, valOff) : r32(dvS, valOff);
        } else {
          const ptr = r32(dvS, valOff);
          const ab = await readSlice(blob, cfaOff + ptr, count * elemSz);
          if (ab && ab.length >= elemSz) {
            const dva = new DataView(ab.buffer, ab.byteOffset, ab.byteLength);
            let sum = 0;
            const n = Math.min(count, Math.floor(ab.length / elemSz));
            const arr = new Float32Array(n);
            for (let k = 0; k < n; k++) {
              const v = type === 3 ? r16(dva, k * 2) : r32(dva, k * 4);
              arr[k] = v;
              sum += v;
            }
            out.black = sum / n;
            out.blackArr = arr;
          }
        }
      } else if (tag === 0xF00E && count >= 3) {
        const elemSz = type === 3 ? 2 : 4;
        const ptr = r32(dvS, valOff);
        const ab = await readSlice(blob, cfaOff + ptr, count * elemSz);
        if (ab && ab.length >= 3 * elemSz) {
          const dva = new DataView(ab.buffer, ab.byteOffset, ab.byteLength);
          const g = type === 3 ? r16(dva, 0) : r32(dva, 0);
          const r = type === 3 ? r16(dva, elemSz) : r32(dva, elemSz);
          const b = type === 3 ? r16(dva, elemSz * 2) : r32(dva, elemSz * 2);
          if (g > 0 && r > 0 && b > 0) {
            out.wb = [r / g, 1, b / g];
          }
        }
      }
    }
    if (!out.W || !out.H || !out.stripOff || !out.stripLen) return null;
    return out;
  }

  // ---- Giải nén một dải RAF nén (không mất dữ liệu và có mất), chạy ở luồng chính hay luồng riêng đều được ----
  function makeBlockWorkerFn() {
    return function decodeCompressedBlock(args) {
      const { data, blkIdx, blkWidth, fullW, fullH, rawBits, isXTrans, isLossless, totalLines, qTable, pat, bin, outW, outH, black } = args;
      const maxVal = (1 << rawBits) - 1, invSpan = 1 / Math.max(1, maxVal - black), satT = black + 0.99 * (maxVal - black), len = data.length;
      const xStart = blkIdx * 768, ox0 = Math.floor(xStart / bin), ox1 = Math.min(outW, Math.ceil((xStart + blkWidth) / bin)), bw = Math.max(1, ox1 - ox0);
      const sumRGB = new Float32Array(bw * outH * 3), cntRGB = new Uint16Array(bw * outH * 3), sat = new Uint8Array(bw * outH);

      // Đọc bit, bit cao trước
      let at = 0, acc = 0, cnt = 0, het = false;
      const bits = n => { if (n === 0) return 0; while (cnt < n) { acc = (acc << 8) | (at < len ? data[at++] : 0); cnt += 8; } cnt -= n; return (acc >>> cnt) & ((1 << n) - 1); };
      const zeros = () => {
        let z = 0;
        for (;;) {
          if (cnt === 0) { if (at >= len) { het = true; return 99; } acc = data[at++]; cnt = 8; }
          const v = acc & ((1 << cnt) - 1); if (v === 0) { z += cnt; cnt = 0; continue; }
          const l = Math.clz32(v) - 32 + cnt; cnt -= l + 1; return z + l;
        }
      };

      // Bảng chia mức chênh lệch theo độ thô q (0 = không mất dữ liệu)
      const maxBits = 4 * rawBits, nho = [], log2c = v => { let r = 0; v--; while (v > 0) { r++; v >>= 1; } return r; };
      const bang = q => {
        if (nho[q]) return nho[q]; const m = maxVal + 1, p = [q, 3 * q + 0x12, 5 * q + 0x43, 7 * q + 0x114];
        if (p[1] >= m || p[1] < q + 1) p[1] = q + 1; if (p[2] < p[1] || p[2] >= m) p[2] = p[1]; if (p[3] < p[2] || p[3] >= m) p[3] = p[2];
        const t = new Int8Array(2 * maxVal + 1); for (let v = 1; v <= maxVal; v++) { const k = v <= p[0] ? 0 : v < p[1] ? 1 : v < p[2] ? 2 : v < p[3] ? 3 : 4; t[maxVal + v] = k; t[maxVal - v] = -k; }
        const total = Math.floor((maxVal + 2 * q) / (2 * q + 1)) + 1, rb = log2c(total);
        return nho[q] = { q, t, total, rb, lim: maxBits - rb - 1, step: 2 * q + 1, d0: Math.max(2, (total + 0x20) >> 6) };
      };
      // Ngữ cảnh: 3 bộ × 41, riêng cột chẵn và lẻ; thêm ba bộ nhỏ × 5 cho vùng phẳng của kiểu nén có mất
      const mk = n => [new Int32Array(n), new Int32Array(n)], E = mk(123), O = mk(123), EL = mk(45), OL = mk(45);
      let M = bang(0); const dat = () => { for (const c of [E, O]) { c[0].fill(M.d0); c[1].fill(1); } }; dat();
      if (!isLossless) for (let k = 0; k < 3; k++) { const d = bang(k).d0; for (const c of [EL, OL]) for (let s = 0; s < 3; s++) for (let i = 0; i < 5; i++) { c[0][k * 15 + s * 5 + i] = d; c[1][k * 15 + s * 5 + i] = 1; } }

      const lw = isXTrans ? 512 : 384, sd = lw + 2, L = new Int32Array(18 * sd), R0 = 0, G0 = 5, B0 = 13;
      const doc = (c, i, T, neg, pred) => {      // đọc một hiệu số rồi cộng vào giá trị đoán
        const A = c[0], N = c[1]; let z = zeros(), code;
        if (z < T.lim) { const a = A[i], n = N[i]; let k = 0; if (n < a) { do k++; while (k <= 14 && (n << k) < a); } code = bits(k) + (z << k); } else code = bits(T.rb) + 1;
        code = code & 1 ? -1 - (code >> 1) : code >> 1; A[i] += code < 0 ? -code : code; if (N[i] === 64) { A[i] >>= 1; N[i] >>= 1; } N[i]++;
        let v = neg ? pred - code * T.step : pred + code * T.step; if (v < -T.q) v += T.total * T.step; else if (v > T.q + maxVal) v -= T.total * T.step;
        return v < 0 ? 0 : v > maxVal ? maxVal : v;
      };
      const abs = v => v < 0 ? -v : v;
      const doanChan = p => { const b = L[p - sd], c = L[p - sd - 1], d = L[p - sd + 1], f = L[p - 2 * sd], x = abs(c - b), y = abs(f - b), z = abs(d - b); return ((x > y && x > z ? f + d : z > x && z > y ? f + c : d + c) + 2 * b) >> 2; };
      const noi = (l, x) => { const p = l * sd + 1 + x; L[p] = doanChan(p); };
      const chan = (l, x, s) => {
        const p = l * sd + 1 + x, b = L[p - sd], c = L[p - sd - 1], f = L[p - 2 * sd]; let T = M, C = E, i0 = s * 41, mul = 9;
        if (M.q > 0) { const h = abs(f - b) + abs(c - b); for (let i = 1; i <= M.q && i < 4; i++) if (h <= 4 + i) { T = bang(i - 1); C = EL; i0 = (i - 1) * 15 + s * 5; mul = 3; break; } }
        const g = mul * T.t[maxVal + b - f] + T.t[maxVal + c - b]; L[p] = doc(C, i0 + abs(g), T, g < 0, doanChan(p));
      };
      const le = (l, x, s) => {
        const p = l * sd + 1 + x, a = L[p - 1], b = L[p - sd], c = L[p - sd - 1], d = L[p - sd + 1], e = L[p + 1]; let T = M, C = O, i0 = s * 41, mul = 9;
        if (M.q > 0) { const h = abs(b - c) + abs(c - a); for (let i = 1; i <= M.q && i < 4; i++) if (h <= 4 + i) { T = bang(i - 1); C = OL; i0 = (i - 1) * 15 + s * 5; mul = 3; break; } }
        const g = mul * T.t[maxVal + b - c] + T.t[maxVal + c - a]; L[p] = doc(C, i0 + abs(g), T, g < 0, (b > c && b > d) || (b < c && b < d) ? (e + a + 2 * b) >> 2 : (a + e) >> 1);
      };
      const vien = (tu, den) => { for (let l = tu; l <= den; l++) { L[l * sd] = L[(l - 1) * sd + 1]; L[l * sd + lw + 1] = L[(l - 1) * sd + lw]; } };
      // Mỗi lượt giải hai hàng đan nhau; cột chẵn đi trước cột lẻ năm nhịp. kieu: 0 = đoán hết, 1 = đọc hết, 2 = đọc khi x%4≠0, 3 = đoán khi x%4=2
      const cot = (l, x, s, k) => { if (k === 0 || (k === 2 && !(x & 3)) || (k === 3 && (x & 3) === 2)) noi(l, x); else chan(l, x, s); };
      const luot = (l1, k1, l2, k2, s) => {
        let c = 0, o = 1; while (c < lw || o < lw) { if (het) return; if (c < lw) { cot(l1, c, s, k1); cot(l2, c, s, k2); c += 2; } if (c > 8 && o < lw) { le(l1, o, s); le(l2, o, s); o += 2; } }
        for (const l of [l1, l2]) l < G0 ? vien(R0 + 2, R0 + 4) : l < B0 ? vien(G0 + 2, G0 + 7) : vien(B0 + 2, B0 + 4);
      };
      const R = R0 + 2, G = G0 + 2, B = B0 + 2, buoc = isXTrans ? [[R, 0, G, 1, 0], [G + 1, 1, B, 0, 1], [R + 1, 2, G + 2, 0, 2], [G + 3, 1, B + 1, 3, 0], [R + 2, 3, G + 4, 1, 1], [G + 5, 0, B + 2, 2, 2]] : [[R, 1, G, 1, 0], [G + 1, 1, B, 1, 1], [R + 1, 1, G + 2, 1, 2], [G + 3, 1, B + 1, 1, 0], [R + 2, 1, G + 4, 1, 1], [G + 5, 1, B + 2, 1, 2]];

      const ps = isXTrans ? 6 : 2, cx = new Int32Array(blkWidth), ob = new Int32Array(blkWidth);
      for (let x = 0; x < blkWidth; x++) { const m = x % 3; cx[x] = 1 + (isXTrans ? ((Math.floor(x * 2 / 3) & ~1) | (m & 1)) + (m >> 1) : x >> 1); const o = Math.floor((xStart + x) / bin); ob[x] = xStart + x < fullW && o >= ox0 && o < ox1 ? o - ox0 : -1; }
      for (let s = 0; s < totalLines; s++) {
        if (!isLossless) { const q = qTable ? qTable[s] : 0; if (!s || q !== M.q) { M = bang(q); dat(); } }
        for (const b of buoc) luot(b[0], b[1], b[2], b[3], b[4]); if (het) break;
        for (let r = 0; r < 6; r++) {
          const y = s * 6 + r, oy = Math.floor(y / bin); if (y >= fullH || oy >= outH) break; const pr = (y % ps) * ps, dong = oy * bw;
          for (let x = 0; x < blkWidth; x++) {
            const o = ob[x]; if (o < 0) continue; const ch = pat[pr + (xStart + x) % ps], v = L[(ch === 1 ? G + r : ch === 0 ? R + (r >> 1) : B + (r >> 1)) * sd + cx[x]], i = dong + o; let n = (v - black) * invSpan; if (n < 0) n = 0; else if (n > 1) n = 1;
            sumRGB[i * 3 + ch] += n; cntRGB[i * 3 + ch]++; if (v >= satT) sat[i] |= 1 << ch;
          }
        }
        // Hai hàng cuối của mỗi màu thành hai hàng đầu của lượt sau
        for (const [a, b] of [[R0, R0 + 3], [R0 + 1, R0 + 4], [G0, G0 + 6], [G0 + 1, G0 + 7], [B0, B0 + 3], [B0 + 1, B0 + 4]]) L.copyWithin(a * sd, b * sd, (b + 1) * sd);
        for (const [a, n] of [[R, 3], [G, 6], [B, 3]]) { L.fill(0, a * sd, (a + n) * sd); L[a * sd] = L[(a - 1) * sd + 1]; L[a * sd + lw + 1] = L[(a - 1) * sd + lw]; }
      }
      return { ox0, ox1, bw, sumRGB, cntRGB, sat };
    };
  }

  const decodeCompressedBlock = makeBlockWorkerFn();

  async function runBlocksWithWorkers(jobs, dung) {
    const canWorker =
      typeof Worker !== 'undefined' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function' &&
      typeof Blob !== 'undefined' &&
      jobs.length > 1;

    if (!canWorker) {
      const results = [];
      for (let i = 0; i < jobs.length; i++) {
        if (dung && dung() === true) return null;
        results.push(decodeCompressedBlock(jobs[i]));
        // Yield periodically on main thread
        if ((i & 1) === 1) await new Promise((r) => setTimeout(r, 0));
      }
      return results;
    }

    const nWorkers = Math.min(4, Math.max(2, (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) ? Math.min(4, navigator.hardwareConcurrency) : 2), jobs.length);
    const workerSrc = `
      const decode = ${makeBlockWorkerFn().toString()};
      self.onmessage = function(e) {
        const res = decode(e.data);
        self.postMessage(res, [res.sumRGB.buffer, res.cntRGB.buffer, res.sat.buffer]);
      };
    `;
    let url = null;
    const workers = [];
    try {
      url = URL.createObjectURL(new Blob([workerSrc], { type: 'application/javascript' }));
      for (let i = 0; i < nWorkers; i++) workers.push(new Worker(url));
    } catch (_) {
      if (url) { try { URL.revokeObjectURL(url); } catch (__) {} }
      const results = [];
      for (let i = 0; i < jobs.length; i++) {
        if (dung && dung() === true) return null;
        results.push(decodeCompressedBlock(jobs[i]));
      }
      return results;
    }

    try {
      const results = new Array(jobs.length);
      let next = 0;
      let done = 0;
      let cancelled = false;
      await new Promise((resolve) => {
        function dispatch(w) {
          if (dung && dung() === true) {
            cancelled = true;
            resolve();
            return;
          }
          if (next >= jobs.length) return;
          const idx = next++;
          const job = jobs[idx];
          w.onmessage = function (e) {
            results[idx] = e.data;
            done++;
            if (done === jobs.length) resolve();
            else dispatch(w);
          };
          w.onerror = function () {
            results[idx] = null;
            done++;
            if (done === jobs.length) resolve();
            else dispatch(w);
          };
          w.postMessage(job, [job.data.buffer]);
        }
        for (const w of workers) dispatch(w);
      });
      return cancelled ? null : results;
    } finally {
      for (const w of workers) { try { w.terminate(); } catch (_) {} }
      if (url) { try { URL.revokeObjectURL(url); } catch (_) {} }
    }
  }

  async function decodeUncompressed(blob, info, pat, isXTrans, bin, dung) {
    const W = info.W;
    const H = info.H;
    const outW = Math.floor(W / bin);
    const outH = Math.floor(H / bin);
    const maxVal = (1 << info.bits) - 1;
    const black = info.black;
    const invSpan = 1 / Math.max(1, maxVal - black);
    const satThresh = black + 0.99 * (maxVal - black);
    const patSize = isXTrans ? 6 : 2;

    const sumRGB = new Float32Array(outW * outH * 3);
    const cntRGB = new Uint16Array(outW * outH * 3);
    const sat = new Uint8Array(outW * outH);

    // Read in row chunks to keep peak memory well under 120 MB (e.g. 64 rows ~ 1 MB)
    const rowsPerChunk = Math.max(bin, Math.floor((64 / bin)) * bin);
    const rowBytes = W * 2;
    const maxAvailRows = Math.min(H, Math.floor(info.stripLen / rowBytes));

    for (let y0 = 0; y0 < maxAvailRows; y0 += rowsPerChunk) {
      if (dung && dung() === true) return null;
      const nRows = Math.min(rowsPerChunk, maxAvailRows - y0);
      const chunk = await readSlice(blob, info.stripOff + y0 * rowBytes, nRows * rowBytes);
      if (!chunk || chunk.length < rowBytes) break;
      const actualRows = Math.min(nRows, Math.floor(chunk.length / rowBytes));
      const u16 = new Uint16Array(chunk.buffer, chunk.byteOffset, Math.floor(chunk.byteLength / 2));

      for (let ry = 0; ry < actualRows; ry++) {
        const y = y0 + ry;
        const oy = (y / bin) | 0;
        if (oy >= outH) break;
        const pRow = (y % patSize) * patSize;
        const srcRow = ry * W;
        const dstRow = oy * outW;
        for (let x = 0; x < W; x++) {
          const ox = (x / bin) | 0;
          if (ox >= outW) break;
          const v = u16[srcRow + x];
          const ch = pat[pRow + (x % patSize)];
          const localIdx = dstRow + ox;
          const ci = localIdx * 3 + ch;
          let norm = (v - black) * invSpan;
          if (norm < 0) norm = 0;
          else if (norm > 1) norm = 1;
          sumRGB[ci] += norm;
          cntRGB[ci]++;
          if (v >= satThresh) sat[localIdx] |= (1 << ch);
        }
      }
    }

    const rgb = new Float32Array(outW * outH * 3);
    for (let i = 0; i < rgb.length; i++) {
      const c = cntRGB[i];
      if (c > 0) rgb[i] = sumRGB[i] / c;
    }
    return { w: outW, h: outH, bin, rgb, sat };
  }

  async function decodeCompressed(blob, info, pat, isXTrans, bin, dung) {
    const sh = await readSlice(blob, info.stripOff, 256);
    if (!sh || sh.length < 16 || sh[0] !== 0x49 || sh[1] !== 0x53) return null;
    const dv = new DataView(sh.buffer, sh.byteOffset, sh.byteLength);
    const isLossless = sh[2] === 1;
    const rawType = sh[3];
    const rawBits = sh[4] || info.bits || 14;
    const compH = u16be(dv, 5);
    const compW = u16be(dv, 9);
    const blkSize = u16be(dv, 11) || 768;
    const nBlk = sh[13];
    const totalLines = u16be(dv, 14);
    if (!nBlk || !totalLines || 16 + nBlk * 4 > sh.length) return null;
    { const w = compW || info.W, h = compH || info.H; if (rawBits < 8 || rawBits > 16 || blkSize !== 768 || !(w > 63 && h > 63 && w < 2e4 && h < 2e4) || (nBlk - 1) * 768 >= w || nBlk * 768 < w || totalLines * 6 > h + 12) return null; }

    const blkSizes = new Uint32Array(nBlk);
    for (let i = 0; i < nBlk; i++) blkSizes[i] = u32be(dv, 16 + i * 4);
    const hdrPad = 16 + ((nBlk * 4 + 15) & ~15);
    let dataOff = info.stripOff + hdrPad;

    // Optional lossy q-table
    let qTables = null;
    if (!isLossless) {
      const qStride = (totalLines + 15) & ~15;
      const qBuf = await readSlice(blob, dataOff, qStride * nBlk);
      if (!qBuf || qBuf.length < qStride * nBlk) return null;
      qTables = [];
      for (let b = 0; b < nBlk; b++) {
        qTables.push(qBuf.subarray(b * qStride, b * qStride + totalLines));
      }
      dataOff += qStride * nBlk;
    }

    const W = compW || info.W;
    const H = compH || info.H;
    const outW = Math.floor(W / bin);
    const outH = Math.floor(H / bin);
    const useXTrans = rawType === 16 ? true : (rawType === 0 ? false : isXTrans);

    const canWorker =
      typeof Worker !== 'undefined' &&
      typeof URL !== 'undefined' &&
      typeof URL.createObjectURL === 'function' &&
      typeof Blob !== 'undefined' &&
      nBlk > 1;

    const sumRGB = new Float32Array(outW * outH * 3);
    const cntRGB = new Uint16Array(outW * outH * 3);
    const sat = new Uint8Array(outW * outH);

    function mergePartial(p) {
      if (!p) return;
      const bw = p.bw;
      const ox0 = p.ox0;
      for (let y = 0; y < outH; y++) {
        const srcRow = y * bw;
        const dstRow = y * outW + ox0;
        for (let lx = 0; lx < bw; lx++) {
          const si = srcRow + lx;
          const di = dstRow + lx;
          sat[di] |= p.sat[si];
          const si3 = si * 3;
          const di3 = di * 3;
          sumRGB[di3] += p.sumRGB[si3];
          sumRGB[di3 + 1] += p.sumRGB[si3 + 1];
          sumRGB[di3 + 2] += p.sumRGB[si3 + 2];
          cntRGB[di3] += p.cntRGB[si3];
          cntRGB[di3 + 1] += p.cntRGB[si3 + 1];
          cntRGB[di3 + 2] += p.cntRGB[si3 + 2];
        }
      }
    }

    let anyBlock = false;
    if (!canWorker) {
      // Stream one block at a time to keep peak memory minimal
      for (let b = 0; b < nBlk; b++) {
        if (dung && dung() === true) return null;
        const bLen = blkSizes[b];
        if (!bLen || dataOff >= blob.size) {
          dataOff += bLen;
          continue;
        }
        const blkData = await readSlice(blob, dataOff, bLen);
        dataOff += bLen;
        if (!blkData) continue;
        anyBlock = true;
        const blkWidth = (b === nBlk - 1) ? (W - b * blkSize) : blkSize;
        const p = decodeCompressedBlock({
          data: blkData,
          blkIdx: b,
          blkWidth,
          fullW: W,
          fullH: H,
          rawBits,
          isXTrans: useXTrans,
          isLossless,
          totalLines,
          qTable: qTables ? qTables[b] : null,
          pat,
          bin,
          outW,
          outH,
          black: info.black,
        });
        mergePartial(p);
        if ((b & 1) === 1) await new Promise((r) => setTimeout(r, 0));
      }
      if (!anyBlock) return null;
    } else {
      // Build per-block jobs reading each block via blob.slice and dispatch to 2-4 Workers
      const jobs = [];
      for (let b = 0; b < nBlk; b++) {
        if (dung && dung() === true) return null;
        const bLen = blkSizes[b];
        if (!bLen || dataOff >= blob.size) {
          dataOff += bLen;
          continue;
        }
        const blkData = await readSlice(blob, dataOff, bLen);
        dataOff += bLen;
        if (!blkData) continue;
        const blkWidth = (b === nBlk - 1) ? (W - b * blkSize) : blkSize;
        jobs.push({
          off: dataOff - bLen, len: bLen,
          data: blkData,
          blkIdx: b,
          blkWidth,
          fullW: W,
          fullH: H,
          rawBits,
          isXTrans: useXTrans,
          isLossless,
          totalLines,
          qTable: qTables ? qTables[b] : null,
          pat,
          bin,
          outW,
          outH,
          black: info.black,
        });
      }
      if (!jobs.length) return null;
      const partials = await runBlocksWithWorkers(jobs, dung);
      if (!partials) return null;
      for (let i = 0; i < jobs.length; i++) {      // dải nào luồng riêng làm hỏng thì đọc lại và giải ngay tại đây
        let p = partials[i]; if (!p) { if (dung && dung() === true) return null; const d = await readSlice(blob, jobs[i].off, jobs[i].len); p = d && decodeCompressedBlock({ ...jobs[i], data: d }); }
        mergePartial(p);
      }
    }

    const rgb = new Float32Array(outW * outH * 3);
    for (let i = 0; i < rgb.length; i++) {
      const c = cntRGB[i];
      if (c > 0) rgb[i] = sumRGB[i] / c;
    }
    return { w: outW, h: outH, bin, rgb, sat };
  }

  async function rafCam(blob, opts) {
    try {
      const { bin: userBin, dung } = opts || {};
      if (!blob || typeof blob.slice !== 'function' || blob.size < 128) return null;
      if (dung && dung() === true) return null;

      // Read RAF container header
      const hdr = await readSlice(blob, 0, 160);
      if (!hdr || hdr.length < 108) return null;
      // Check "FUJIFILMCCD-RAW "
      const magic = String.fromCharCode.apply(null, hdr.subarray(0, 15));
      if (magic !== 'FUJIFILMCCD-RAW') return null;

      const dv = new DataView(hdr.buffer, hdr.byteOffset, hdr.byteLength);
      const metaOff = u32be(dv, 92);
      const metaLen = u32be(dv, 96);
      const cfaOff = u32be(dv, 100);
      const cfaLen = u32be(dv, 104);
      if (!cfaOff || !cfaLen || cfaOff >= blob.size) return null;

      // Parse tag block (crop, X-Trans 0x131 / Bayer 0x130)
      let tags = { cropTop: 0, cropLeft: 0, cropW: 0, cropH: 0, xtrans: null, bayer: null };
      if (metaOff && metaLen && metaOff < blob.size) {
        const metaBuf = await readSlice(blob, metaOff, Math.min(metaLen, 65536));
        tags = parseTagBlock(metaBuf);
      }
      if (dung && dung() === true) return null;

      // Parse CFA TIFF sub-IFD 0xF000
      const info = await parseCfaTiff(blob, cfaOff, cfaLen);
      if (!info || !(info.W > 63 && info.H > 63 && info.W < 2e4 && info.H < 2e4)) return null;
      if (dung && dung() === true) return null;

      const isXTrans = tags.xtrans !== null;
      const pat = isXTrans ? tags.xtrans : (tags.bayer || BAYER_DEFAULT);
      const bin = userBin > 0 ? (userBin | 0) : (isXTrans ? 3 : 2);

      // Peek first 2 bytes of strip to detect compressed ("IS") vs uncompressed
      const sig = await readSlice(blob, info.stripOff, 2);
      if (!sig || sig.length < 2) return null;
      const isCompressed = sig[0] === 0x49 && sig[1] === 0x53;

      const decoded = isCompressed
        ? await decodeCompressed(blob, info, pat, isXTrans, bin, dung)
        : await decodeUncompressed(blob, info, pat, isXTrans, bin, dung);

      if (!decoded) return null;

      const crop = (tags.cropW > 0 && tags.cropH > 0)
        ? [tags.cropLeft, tags.cropTop, tags.cropW, tags.cropH]
        : [0, 0, info.W, info.H];

      return {
        w: decoded.w,
        h: decoded.h,
        bin: decoded.bin,
        rgb: decoded.rgb,
        sat: decoded.sat,
        full: [info.W, info.H],
        crop,
        wb: info.wb,
      };
    } catch (_) {
      return null;
    }
  }

  return { rafCam };
});
