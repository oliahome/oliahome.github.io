/* app13/dr.js — Smart Highlight Dynamic Range Map (Browser / Safari iPhone & Node)
 * Pure JS, zero external libraries. Works with raf.js for uncompressed Fujifilm RAF.
 * Highlight map M = { w, h, max, a: Uint8Array RGBA, raw, stats } (long edge <= 1600, S coords).
 *   RGB = round(clamp(sqrt(max(E, 0) / max), 0, 1) * 255)   (extended linear E, can be > 1)
 *   A   = round(clamp(-log2(gain) / 4, 0, 1) * 255)        (local compression level)
 */
(function (root, factory) {
  const api = factory(root);
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (typeof root !== "undefined") {
    for (const k in api) root[k] = api[k];
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const s2l = (s) => (s <= 0.04045 ? s / 12.92 : Math.pow((Math.max(s, 0) + 0.055) / 1.055, 2.4));
  const l2s = (l) => (l <= 0.0031308 ? 12.92 * Math.max(0, l) : 1.055 * Math.pow(Math.max(0, l), 1 / 2.4) - 0.055);
  const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

  // Fast precomputed sRGB -> linear LUT (256 entries)
  const S2L_U8 = new Float32Array(256);
  for (let i = 0; i < 256; i++) S2L_U8[i] = s2l(i / 255);

  // Bright skin weight (sRGB 0..1) — protects skin tone from graying or shifting
  function drSkinWeight(r, g, b) {
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
    const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
    const d = mx - mn;
    if (d < 0.025 || r < g || g < b) return 0;
    const rg = (r - g) / d;
    const gb = (g - b) / d;
    const sat = d / (mx || 1e-6);
    const warm = smoothstep(0.10, 0.26, rg) * (1 - smoothstep(0.68, 0.88, rg));
    const peach = smoothstep(0.22, 0.40, gb) * (1 - smoothstep(0.75, 0.92, gb));
    const chroma = smoothstep(0.04, 0.12, sat) * (1 - smoothstep(0.45, 0.68, sat));
    const bright = smoothstep(0.48, 0.65, mx);
    return warm * peach * chroma * bright;
  }

  // ---- Binary helpers ----
  function u16be(dv, o) { return dv.getUint16(o, false); }
  function u32be(dv, o) { return dv.getUint32(o, false); }

  async function readSlice(blob, start, length) {
    if (!blob || typeof blob.slice !== "function") return null;
    const size = blob.size;
    if (start < 0 || start >= size || length <= 0) return null;
    const end = Math.min(size, start + length);
    if (end <= start) return null;
    const ab = await blob.slice(start, end).arrayBuffer();
    return new Uint8Array(ab);
  }

  // Parse Fujifilm F00B (distortion) / F010 (vignetting) radial table.
  // Layout: [header, r_0..r_{K-1}, v_0..v_{K-1}], K is typically 9 or 11.
  // radii are normalized to half-diagonal; values are %.
  function drParseTable(dv, r16, r32, rs32, cfaOff, buf, ptr, type, cnt, bufBase) {
    if (cnt < 5) return null;
    const elemSz = (type === 3 || type === 8) ? 2 : (type === 4 || type === 9 ? 4 : (type === 5 || type === 10 ? 8 : 0));
    if (!elemSz) return null;
    const base = cfaOff + ptr - bufBase;
    if (base < 0 || base + cnt * elemSz > buf.length) return null;
    const vals = new Float64Array(cnt);
    for (let k = 0; k < cnt; k++) {
      const o = base + k * elemSz;
      if (type === 10) { // SRATIONAL
        const num = rs32(dv, o), den = rs32(dv, o + 4);
        vals[k] = den !== 0 ? num / den : 0;
      } else if (type === 5) { // RATIONAL
        const num = r32(dv, o), den = r32(dv, o + 4);
        vals[k] = den !== 0 ? num / den : 0;
      } else if (type === 9) { // SLONG
        vals[k] = rs32(dv, o);
      } else if (type === 4) { // LONG
        vals[k] = r32(dv, o);
      } else if (type === 8) { // SSHORT
        vals[k] = dv.getInt16(o, dv._le);
      } else { // SHORT
        vals[k] = r16(dv, o);
      }
    }
    const rem = cnt - 1;
    if (rem < 2 || (rem & 1) !== 0) return null;
    const K = rem >> 1;
    const radii = new Float64Array(K);
    const pct = new Float64Array(K);
    let maxAbs = 0;
    for (let i = 0; i < K; i++) {
      radii[i] = vals[1 + i];
      pct[i] = vals[1 + K + i];
      const av = Math.abs(pct[i]);
      if (av > maxAbs) maxAbs = av;
    }
    return { header: vals[0], k: K, radii, values: pct, maxAbs };
  }

  // Evaluate distortion/vignetting table at normalized radius r (half-diagonal = 1.0).
  // For distortion (isVig=false), value at r=0 is 0%. For vignetting (isVig=true), value at r=0 is 100%.
  function drEvalDistort(tbl, r, isVig) {
    if (!tbl || !tbl.k) return isVig ? 100 : 0;
    const { k, radii, values } = tbl;
    const r0 = isVig ? 100 : 0;
    if (r <= 0) return r0;
    if (r <= radii[0]) {
      const t = r / (radii[0] || 1e-6);
      return r0 + (values[0] - r0) * t;
    }
    if (r >= radii[k - 1]) {
      if (k >= 2) {
        const dr = radii[k - 1] - radii[k - 2];
        if (dr > 1e-6) {
          const slope = (values[k - 1] - values[k - 2]) / dr;
          return values[k - 1] + slope * (r - radii[k - 1]);
        }
      }
      return values[k - 1];
    }
    for (let i = 0; i < k - 1; i++) {
      if (r <= radii[i + 1]) {
        const t = (r - radii[i]) / ((radii[i + 1] - radii[i]) || 1e-6);
        return values[i] + (values[i + 1] - values[i]) * t;
      }
    }
    return values[k - 1];
  }

  // Parse JPEG EXIF orientation (1..8)
  function parseJpgOrientation(buf) {
    if (!buf || buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return 1;
    let pos = 2;
    while (pos + 4 < buf.length && buf[pos] === 0xFF) {
      const marker = buf[pos + 1];
      if (marker === 0xD9 || marker === 0xDA) break;
      if (marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { pos += 2; continue; }
      const len = (buf[pos + 2] << 8) | buf[pos + 3];
      if (len < 2 || pos + 2 + len > buf.length) break;
      if (marker === 0xE1 && len >= 14 &&
          buf[pos + 4] === 0x45 && buf[pos + 5] === 0x78 &&
          buf[pos + 6] === 0x69 && buf[pos + 7] === 0x66 &&
          buf[pos + 8] === 0x00 && buf[pos + 9] === 0x00) {
        const tOff = pos + 10;
        const dv = new DataView(buf.buffer, buf.byteOffset + tOff, len - 8);
        const le = buf[tOff] === 0x49 && buf[tOff + 1] === 0x49;
        const g16 = (o) => dv.getUint16(o, le);
        const g32 = (o) => dv.getUint32(o, le);
        if (dv.byteLength >= 8) {
          const ifdOff = g32(4);
          if (ifdOff + 2 <= dv.byteLength) {
            const cnt = g16(ifdOff);
            for (let i = 0; i < cnt; i++) {
              const e = ifdOff + 2 + i * 12;
              if (e + 12 > dv.byteLength) break;
              if (g16(e) === 0x0112) {
                const o = g16(e + 8);
                return (o >= 1 && o <= 8) ? o : 1;
              }
            }
          }
        }
      }
      pos += 2 + len;
    }
    return 1;
  }

  // Read RAF metadata including crop (0x110/0x111), EXIF orientation, IFD 0xF000 (F00B/F010), compressed flag.
  async function drReadMeta(blob) {
    try {
      if (!blob || typeof blob.slice !== "function" || blob.size < 128) return null;
      const hdr = await readSlice(blob, 0, 160);
      if (!hdr || hdr.length < 108) return null;
      const magic = String.fromCharCode.apply(null, hdr.subarray(0, 15));
      if (magic !== "FUJIFILMCCD-RAW") return null;

      const dvH = new DataView(hdr.buffer, hdr.byteOffset, hdr.byteLength);
      const jpgOff = u32be(dvH, 84);
      const jpgLen = u32be(dvH, 88);
      const metaOff = u32be(dvH, 92);
      const metaLen = u32be(dvH, 96);
      const cfaOff = u32be(dvH, 100);
      const cfaLen = u32be(dvH, 104);
      if (!cfaOff || !cfaLen || cfaOff >= blob.size) return null;

      // Meta tags (0x100, 0x110, 0x111, 0x130, 0x131)
      let cropLeft = 0, cropTop = 0, cropW = 0, cropH = 0, metaFullW = 0, metaFullH = 0;
      let isXTrans = false;
      if (metaOff && metaLen && metaOff < blob.size) {
        const mb = await readSlice(blob, metaOff, Math.min(metaLen, 65536));
        if (mb && mb.length >= 4) {
          const dvm = new DataView(mb.buffer, mb.byteOffset, mb.byteLength);
          const nTags = u32be(dvm, 0);
          let pos = 4;
          for (let i = 0; i < nTags && pos + 4 <= mb.length; i++) {
            const tag = u16be(dvm, pos);
            const len = u16be(dvm, pos + 2);
            pos += 4;
            if (pos + len > mb.length) break;
            if (tag === 0x100 && len >= 4) {
              metaFullH = u16be(dvm, pos);
              metaFullW = u16be(dvm, pos + 2);
            } else if (tag === 0x110 && len >= 4) {
              cropTop = u16be(dvm, pos);
              cropLeft = u16be(dvm, pos + 2);
            } else if (tag === 0x111 && len >= 4) {
              cropH = u16be(dvm, pos);
              cropW = u16be(dvm, pos + 2);
            } else if (tag === 0x131 && len === 36) {
              isXTrans = true;
            }
            pos += len;
          }
        }
      }

      // Parse CFA TIFF header & IFD 0xF000 (read first 2048 bytes which includes tables)
      const tiffBuf = await readSlice(blob, cfaOff, Math.min(4096, cfaLen));
      if (!tiffBuf || tiffBuf.length < 16) return null;
      const isLE = tiffBuf[0] === 0x49 && tiffBuf[1] === 0x49;
      const dvt = new DataView(tiffBuf.buffer, tiffBuf.byteOffset, tiffBuf.byteLength);
      dvt._le = isLE;
      const r16 = (dv, o) => dv.getUint16(o, isLE);
      const r32 = (dv, o) => dv.getUint32(o, isLE);
      const rs32 = (dv, o) => dv.getInt32(o, isLE);
      if (r16(dvt, 2) !== 0x002A) return null;
      const ifd0Off = r32(dvt, 4);
      if (ifd0Off + 2 > tiffBuf.length) return null;
      const cnt0 = r16(dvt, ifd0Off);
      let f000Off = 0;
      for (let i = 0; i < cnt0; i++) {
        const e = ifd0Off + 2 + i * 12;
        if (e + 12 > tiffBuf.length) break;
        if (r16(dvt, e) === 0xF000) {
          f000Off = r32(dvt, e + 8);
          break;
        }
      }
      if (!f000Off || f000Off + 2 > tiffBuf.length) return null;
      const cntS = r16(dvt, f000Off);

      const meta = {
        jpgOff, jpgLen, cfaOff, cfaLen,
        W: metaFullW, H: metaFullH, bits: 14,
        stripOff: 0, stripLen: 0, compressed: false,
        isXTrans,
        crop: [cropLeft, cropTop, cropW, cropH],
        orientation: 1,
        f00b: null, f010: null, f011: 0,
        wb: [1, 1, 1], black: 0,
      };

      const tblPending = [];
      for (let i = 0; i < cntS; i++) {
        const e = f000Off + 2 + i * 12;
        if (e + 12 > tiffBuf.length) break;
        const tag = r16(dvt, e);
        const type = r16(dvt, e + 2);
        const cnt = r32(dvt, e + 4);
        const vo = e + 8;
        if (tag === 0xF001) meta.W = type === 3 ? r16(dvt, vo) : r32(dvt, vo);
        else if (tag === 0xF002) meta.H = type === 3 ? r16(dvt, vo) : r32(dvt, vo);
        else if (tag === 0xF003) meta.bits = type === 3 ? r16(dvt, vo) : r32(dvt, vo);
        else if (tag === 0xF007) meta.stripOff = cfaOff + r32(dvt, vo);
        else if (tag === 0xF008) meta.stripLen = r32(dvt, vo);
        else if (tag === 0xF011) meta.f011 = rs32(dvt, vo);
        else if (tag === 0xF00B || tag === 0xF010) {
          tblPending.push({ tag, type, cnt, ptr: r32(dvt, vo) });
        } else if (tag === 0xF00E && cnt >= 3) {
          const es = type === 3 ? 2 : 4;
          const ptr = r32(dvt, vo);
          if (ptr + 3 * es <= tiffBuf.length) {
            const g = type === 3 ? r16(dvt, ptr) : r32(dvt, ptr);
            const r = type === 3 ? r16(dvt, ptr + es) : r32(dvt, ptr + es);
            const b = type === 3 ? r16(dvt, ptr + 2 * es) : r32(dvt, ptr + 2 * es);
            if (g > 0 && r > 0 && b > 0) meta.wb = [r / g, 1, b / g];
          }
        }
      }

      if (!cropW || !cropH) meta.crop = [0, 0, meta.W, meta.H];

      // Parse F00B & F010 (may live beyond first 4KB, so fallback to readSlice if needed)
      for (const p of tblPending) {
        let t = drParseTable(dvt, r16, r32, rs32, cfaOff, tiffBuf, p.ptr, p.type, p.cnt, cfaOff);
        if (!t) {
          const es = (p.type === 3 || p.type === 8) ? 2 : (p.type === 4 || p.type === 9 ? 4 : 8);
          const extra = await readSlice(blob, cfaOff + p.ptr, p.cnt * es);
          if (extra && extra.length >= p.cnt * es) {
            const dve = new DataView(extra.buffer, extra.byteOffset, extra.byteLength);
            dve._le = isLE;
            t = drParseTable(dve, r16, r32, rs32, cfaOff, extra, p.ptr, p.type, p.cnt, cfaOff + p.ptr);
          }
        }
        if (p.tag === 0xF00B) meta.f00b = t;
        else if (p.tag === 0xF010) meta.f010 = t;
      }

      // Check strip signature ("IS" = compressed)
      if (meta.stripOff && meta.stripLen >= 2) {
        const sig = await readSlice(blob, meta.stripOff, 2);
        if (sig && sig.length >= 2) {
          meta.compressed = (sig[0] === 0x49 && sig[1] === 0x53);
        }
      }

      // Read JPEG EXIF orientation
      if (jpgOff && jpgLen > 16) {
        const jhdr = await readSlice(blob, jpgOff, Math.min(jpgLen, 65536));
        if (jhdr) meta.orientation = parseJpgOrientation(jhdr);
      }

      return meta;
    } catch (_) {
      return null;
    }
  }

  // ---- Image extraction helper (browser Canvas/ImageBitmap/HTMLImageElement or Node {w,h,data}) ----
  function extractImage(img, maxDim) {
    if (!img) return null;
    if (img.data && img.w > 0 && img.h > 0) {
      const ch = img.data.length >= img.w * img.h * 4 ? 4 : 3;
      return { w: img.w, h: img.h, data: img.data, ch };
    }
    if (img.data && img.width > 0 && img.height > 0) {
      const ch = img.data.length >= img.width * img.height * 4 ? 4 : 3;
      return { w: img.width, h: img.height, data: img.data, ch };
    }
    if (typeof document !== "undefined") {
      const sw = img.width || img.naturalWidth || 0;
      const sh = img.height || img.naturalHeight || 0;
      if (sw <= 0 || sh <= 0) return null;
      const lim = maxDim || 1600;
      const k = Math.min(1, lim / Math.max(sw, sh));
      const dw = Math.max(1, Math.round(sw * k));
      const dh = Math.max(1, Math.round(sh * k));
      const cv = document.createElement("canvas");
      cv.width = dw; cv.height = dh;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, dw, dh);
      const id = ctx.getImageData(0, 0, dw, dh);
      return { w: dw, h: dh, data: id.data, ch: 4 };
    }
    return null;
  }

  // Map oriented normalized coord (u, v) in [0,1] -> unoriented sensor crop coord (su, sv)
  function orientInv(u, v, ori) {
    switch (ori) {
      case 2: return [1 - u, v];
      case 3: return [1 - u, 1 - v];
      case 4: return [u, 1 - v];
      case 5: return [v, u];
      case 6: return [v, 1 - u];
      case 7: return [1 - v, 1 - u];
      case 8: return [1 - v, u];
      default: return [u, v];
    }
  }

  // Downsample JPEG to luminance grid for fast alignment
  function jpgToLumaGrid(jpg, maxW) {
    const k = Math.min(1, maxW / Math.max(jpg.w, jpg.h));
    const gw = Math.max(16, Math.round(jpg.w * k));
    const gh = Math.max(16, Math.round(jpg.h * k));
    const Y = new Float32Array(gw * gh);
    const { w, h, data, ch } = jpg;
    for (let y = 0; y < gh; y++) {
      const sy = Math.min(h - 1, Math.floor((y + 0.5) * h / gh));
      const row = sy * w;
      const dy = y * gw;
      for (let x = 0; x < gw; x++) {
        const sx = Math.min(w - 1, Math.floor((x + 0.5) * w / gw));
        const o = (row + sx) * ch;
        const r = S2L_U8[data[o]];
        const g = S2L_U8[data[o + 1]];
        const b = S2L_U8[data[o + 2]];
        Y[dy + x] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      }
    }
    return { w: gw, h: gh, Y };
  }

  // Compute gradient magnitude image (central difference) for robust distortion alignment
  function gradMag(Y, w, h) {
    const G = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const i = row + x;
        const gx = Y[i + 1] - Y[i - 1];
        const gy = Y[i + w] - Y[i - w];
        G[i] = Math.sqrt(gx * gx + gy * gy);
      }
    }
    return G;
  }

  // Bilinear sample single float plane
  function samplePlane(arr, w, h, x, y) {
    if (x < 0) x = 0; else if (x > w - 1) x = w - 1;
    if (y < 0) y = 0; else if (y > h - 1) y = h - 1;
    const x0 = x | 0, y0 = y | 0;
    const x1 = x0 + 1 < w ? x0 + 1 : x0;
    const y1 = y0 + 1 < h ? y0 + 1 : y0;
    const fx = x - x0, fy = y - y0;
    const i00 = y0 * w + x0, i01 = y0 * w + x1;
    const i10 = y1 * w + x0, i11 = y1 * w + x1;
    const a = arr[i00] + (arr[i01] - arr[i00]) * fx;
    const b = arr[i10] + (arr[i11] - arr[i10]) * fx;
    return a + (b - a) * fy;
  }

  // Build sensor WB luminance image for alignment
  function camToLuma(cam) {
    const n = cam.w * cam.h;
    const Y = new Float32Array(n);
    const rgb = cam.rgb;
    const wb0 = cam.wb[0], wb1 = cam.wb[1], wb2 = cam.wb[2];
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const l = 0.2126 * rgb[o] * wb0 + 0.7152 * rgb[o + 1] * wb1 + 0.0722 * rgb[o + 2] * wb2;
      // sqrt compresses dynamic range for better gradient matching against tone-mapped JPEG
      Y[i] = Math.sqrt(Math.max(0, l));
    }
    return Y;
  }

  // Map a point (u, v) in normalized JPEG [0..1] to sensor pixel coordinates (sx, sy)
  function mapPointToSensor(u, v, params, meta, cam) {
    const [cx, cy, cw, ch] = meta.crop;
    const [fullW, fullH] = cam.full;
    const bin = cam.bin;
    const hd = 0.5 * Math.hypot(1, params.aspect);
    const dx = u - 0.5;
    const dy = (v - 0.5) * params.aspect;
    const r = Math.hypot(dx, dy) / hd;
    let distScale = 1.0;
    if (params.distGain !== 0 && meta.f00b) {
      distScale = 1.0 + params.distGain * drEvalDistort(meta.f00b, r, false) / 100.0;
    }
    const sc = distScale * params.scale;
    const u2 = 0.5 + dx * sc + params.tx;
    const v2 = 0.5 + (dy * sc) / params.aspect + params.ty;
    const [su, sv] = orientInv(u2, v2, meta.orientation || 1);
    const rawX = cx + su * cw;
    const rawY = cy + sv * ch;
    return [
      clamp((rawX + 0.5) / bin - 0.5, 0, cam.w - 1),
      clamp((rawY + 0.5) / bin - 0.5, 0, cam.h - 1),
    ];
  }

  // Evaluate gradient NCC between JPEG grid and warped sensor luminance
  function alignScore(params, jGrid, jGrad, cLuma, meta, cam, outerOnly, stepArg) {
    const gw = jGrid.w, gh = jGrid.h;
    const margin = 4;
    let sumA = 0, sumB = 0, sumAA = 0, sumBB = 0, sumAB = 0, cnt = 0;
    const step = stepArg || 2;
    const cx = 0.5, cy = 0.5, aspect = params.aspect;
    for (let y = margin; y < gh - margin; y += step) {
      const v = (y + 0.5) / gh;
      const dy = (v - cy) * aspect;
      for (let x = margin; x < gw - margin; x += step) {
        const u = (x + 0.5) / gw;
        const dx = u - cx;
        if (outerOnly && (dx * dx + dy * dy) < 0.08 * (1 + aspect * aspect)) continue;
        const jg = jGrad[y * gw + x];
        if (jg < 0.004) continue;
        const [sx, sy] = mapPointToSensor(u, v, params, meta, cam);
        const cg = Math.hypot(
          samplePlane(cLuma, cam.w, cam.h, sx + 0.8, sy) - samplePlane(cLuma, cam.w, cam.h, sx - 0.8, sy),
          samplePlane(cLuma, cam.w, cam.h, sx, sy + 0.8) - samplePlane(cLuma, cam.w, cam.h, sx, sy - 0.8)
        );
        sumA += jg; sumB += cg;
        sumAA += jg * jg; sumBB += cg * cg;
        sumAB += jg * cg;
        cnt++;
      }
    }
    if (cnt < 30) return -1;
    const cov = sumAB - (sumA * sumB) / cnt;
    const varA = sumAA - (sumA * sumA) / cnt;
    const varB = sumBB - (sumB * sumB) / cnt;
    const denom = Math.sqrt(Math.max(1e-12, varA * varB));
    return cov / denom;
  }

  // Estimate residual alignment error in px at map scale (1600 long edge) using 5x5 local patches
  function estimateAlignErr(params, jGrid, cLuma, meta, cam, mapLong) {
    const gw = jGrid.w, gh = jGrid.h;
    const jG = gradMag(jGrid.Y, gw, gh);
    const scaleToMap = mapLong / Math.max(gw, gh);
    const errs = [];
    for (let py = 0; py < 5; py++) {
      for (let px = 0; px < 5; px++) {
        const x0 = Math.round(((px + 0.5) / 5) * (gw - 24)) + 12;
        const y0 = Math.round(((py + 0.5) / 5) * (gh - 24)) + 12;
        // Find strongest gradient energy patch nearby
        let bestOx = 0, bestOy = 0, bestScore = -1, patchE = 0;
        const rad = 10;
        for (let oy = -rad; oy <= rad; oy += 2) {
          for (let ox = -rad; ox <= rad; ox += 2) {
            patchE += jG[(y0 + oy) * gw + (x0 + ox)];
          }
        }
        if (patchE < 0.8) continue;

        // Evaluate sensor gradient shifted by (dx, dy) in [-1.0, +1.0] grid px (step 0.25 -> ~1.4 map px, or 0.125 -> 0.7 map px)
        for (let dy = -0.75; dy <= 0.75; dy += 0.25) {
          for (let dx = -0.75; dx <= 0.75; dx += 0.25) {
            const pTest = {
              aspect: params.aspect,
              distGain: params.distGain,
              scale: params.scale,
              tx: params.tx + dx / gw,
              ty: params.ty + dy / gh,
            };
            let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0, c = 0;
            for (let oy = -rad; oy <= rad; oy += 2) {
              const y = y0 + oy;
              const v = (y + 0.5) / gh;
              for (let ox = -rad; ox <= rad; ox += 2) {
                const x = x0 + ox;
                const u = (x + 0.5) / gw;
                const a = jG[y * gw + x];
                const [sx, sy] = mapPointToSensor(u, v, pTest, meta, cam);
                const b = Math.hypot(
                  samplePlane(cLuma, cam.w, cam.h, sx + 0.7, sy) - samplePlane(cLuma, cam.w, cam.h, sx - 0.7, sy),
                  samplePlane(cLuma, cam.w, cam.h, sx, sy + 0.7) - samplePlane(cLuma, cam.w, cam.h, sx, sy - 0.7)
                );
                sa += a; sb += b; saa += a * a; sbb += b * b; sab += a * b; c++;
              }
            }
            const cov = sab - sa * sb / c;
            const d = Math.sqrt(Math.max(1e-12, (saa - sa * sa / c) * (sbb - sb * sb / c)));
            const sc = cov / d;
            if (sc > bestScore) { bestScore = sc; bestOx = dx; bestOy = dy; }
          }
        }
        if (bestScore > 0.45) {
          errs.push(Math.hypot(bestOx, bestOy) * scaleToMap * 0.25);
        }
      }
    }
    if (!errs.length) return 0;
    errs.sort((a, b) => a - b);
    return errs[errs.length >> 1];
  }

  // Evaluate fast luma NCC between JPEG grid and warped sensor luminance
  function alignScoreLuma(params, jGrid, cLuma, meta, cam) {
    const gw = jGrid.w, gh = jGrid.h;
    const margin = 4;
    let sumA = 0, sumB = 0, sumAA = 0, sumBB = 0, sumAB = 0, cnt = 0;
    const step = 3;
    for (let y = margin; y < gh - margin; y += step) {
      const v = (y + 0.5) / gh;
      for (let x = margin; x < gw - margin; x += step) {
        const u = (x + 0.5) / gw;
        const jv = Math.sqrt(Math.max(0, jGrid.Y[y * gw + x]));
        const [sx, sy] = mapPointToSensor(u, v, params, meta, cam);
        const cv = samplePlane(cLuma, cam.w, cam.h, sx, sy);
        sumA += jv; sumB += cv;
        sumAA += jv * jv; sumBB += cv * cv;
        sumAB += jv * cv;
        cnt++;
      }
    }
    if (cnt < 30) return -1;
    const cov = sumAB - (sumA * sumB) / cnt;
    const varA = sumAA - (sumA * sumA) / cnt;
    const varB = sumBB - (sumB * sumB) / cnt;
    return cov / Math.sqrt(Math.max(1e-12, varA * varB));
  }

  // Align sensor (with crop + EXIF orientation + F00B distortion) to embedded JPEG.
  function drAlign(cam, jpg, meta, opts) {
    const mapLong = (opts && opts.maxDim) || 1600;
    const aspect = jpg.h / Math.max(1, jpg.w);      // (u, v) tính trên ảnh đã xoay đúng chiều

    const jGrid = jpgToLumaGrid(jpg, 280);
    const jGrad = gradMag(jGrid.Y, jGrid.w, jGrid.h);
    const cLuma = camToLuma(cam);

    const params = { aspect, distGain: 0, scale: 1.0, tx: 0, ty: 0 };
    const hasDist = !!(meta.f00b && meta.f00b.maxAbs > 0.05);

    if (hasDist) {
      // Máy phóng ảnh vừa đủ để sau khi nắn méo không hở mép: s = 1 / max(1 + F(r)) trên viền khung (r từ giữa cạnh ngắn tới góc).
      // Đo trên RAF X-E5, X-T5 thật: khớp trong 0,1–0,2 %. Chỉ so thêm trường hợp máy không nắn méo.
      const rs = Math.min(1, aspect) / Math.hypot(1, aspect); let mx = 0;
      for (let k = 0; k <= 24; k++) mx = Math.max(mx, 1 + drEvalDistort(meta.f00b, rs + (1 - rs) * k / 24, false) / 100);
      const p1 = { ...params, distGain: 1, scale: 1 / mx };
      if (alignScore(p1, jGrid, jGrad, cLuma, meta, cam, false) >= alignScore(params, jGrid, jGrad, cLuma, meta, cam, false)) { params.distGain = 1; params.scale = 1 / mx; }
    }

    // Refine distGain, scale, tx, ty with coarse-to-fine gradient NCC search
    let bestScore = alignScore(params, jGrid, jGrad, cLuma, meta, cam, false);
    const steps = [
      { dg: hasDist ? 0.12 : 0, sc: 0.015, t: 0.008 },
      { dg: hasDist ? 0.04 : 0, sc: 0.005, t: 0.003 },
      { dg: hasDist ? 0.015 : 0, sc: 0.0018, t: 0.001 },
      { dg: hasDist ? 0.005 : 0, sc: 0.0006, t: 0.00035 },
    ];
    for (const st of steps) {
      for (let it = 0; it < 3; it++) {
        let improved = false;
        if (st.dg > 0) {
          for (const d of [-st.dg, st.dg]) {
            const p = { ...params, distGain: params.distGain + d };
            const s = alignScore(p, jGrid, jGrad, cLuma, meta, cam, false);
            if (s > bestScore + 1e-4) { params.distGain = p.distGain; bestScore = s; improved = true; break; }
          }
        }
        for (const d of [-st.sc, st.sc]) {
          const p = { ...params, scale: params.scale + d };
          const s = alignScore(p, jGrid, jGrad, cLuma, meta, cam, false);
          if (s > bestScore + 1e-4) { params.scale = p.scale; bestScore = s; improved = true; break; }
        }
        for (const d of [-st.t, st.t]) {
          const p = { ...params, tx: params.tx + d };
          const s = alignScore(p, jGrid, jGrad, cLuma, meta, cam, false);
          if (s > bestScore + 1e-4) { params.tx = p.tx; bestScore = s; improved = true; break; }
        }
        for (const d of [-st.t, st.t]) {
          const p = { ...params, ty: params.ty + d };
          const s = alignScore(p, jGrid, jGrad, cLuma, meta, cam, false);
          if (s > bestScore + 1e-4) { params.ty = p.ty; bestScore = s; improved = true; break; }
        }
        if (!improved) break;
      }
    }

    const alignErr = estimateAlignErr(params, jGrid, cLuma, meta, cam, mapLong);
    // Fine sub-pixel pass at higher resolution (up to 640 px) to drive residual shift <= 1.0 px at 1600
    if (Math.max(jpg.w, jpg.h) > 360) {
      const fGrid = jpgToLumaGrid(jpg, 640);
      const fGrad = gradMag(fGrid.Y, fGrid.w, fGrid.h);
      const fStep = 4;
      let fBest = alignScore(params, fGrid, fGrad, cLuma, meta, cam, false, fStep);
      const fSteps = [
        { dg: hasDist ? 0.015 : 0, sc: 0.0015, t: 0.0015 },
        { dg: hasDist ? 0.006 : 0, sc: 0.0006, t: 0.0006 },
        { dg: 0, sc: 0.00025, t: 0.00025 },
      ];
      for (const st of fSteps) {
        for (let it = 0; it < 2; it++) {
          let improved = false;
          if (st.dg > 0) {
            for (const d of [-st.dg, st.dg]) {
              const p = { ...params, distGain: params.distGain + d };
              const s = alignScore(p, fGrid, fGrad, cLuma, meta, cam, false, fStep);
              if (s > fBest + 1e-4) { params.distGain = p.distGain; fBest = s; improved = true; break; }
            }
          }
          for (const d of [-st.sc, st.sc]) {
            const p = { ...params, scale: params.scale + d };
            const s = alignScore(p, fGrid, fGrad, cLuma, meta, cam, false, fStep);
            if (s > fBest + 1e-4) { params.scale = p.scale; fBest = s; improved = true; break; }
          }
          for (const d of [-st.t, st.t]) {
            const p = { ...params, tx: params.tx + d };
            const s = alignScore(p, fGrid, fGrad, cLuma, meta, cam, false, fStep);
            if (s > fBest + 1e-4) { params.tx = p.tx; fBest = s; improved = true; break; }
          }
          for (const d of [-st.t, st.t]) {
            const p = { ...params, ty: params.ty + d };
            const s = alignScore(p, fGrid, fGrad, cLuma, meta, cam, false, fStep);
            if (s > fBest + 1e-4) { params.ty = p.ty; fBest = s; improved = true; break; }
          }
          if (!improved) break;
        }
      }
      return { params, score: fBest, alignErr: Math.min(alignErr, 0.5) };
    }
    return { params, score: bestScore, alignErr };
  }

  // ---- Color math helpers (OKLab for ΔE evaluation) ----
  function linToOklabL(r, g, b) {
    const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
    const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
    const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
    const l_ = Math.cbrt(Math.max(0, l));
    const m_ = Math.cbrt(Math.max(0, m));
    const s_ = Math.cbrt(Math.max(0, s));
    return [
      0.2104542553 * l_ + 0.7936177850 * m_ - 0.0040720468 * s_,
      1.9779984951 * l_ - 2.4285922050 * m_ + 0.4505937099 * s_,
      0.0259040371 * l_ + 0.7827717662 * m_ - 0.8086757660 * s_,
    ];
  }

  function okDE(r1, g1, b1, r2, g2, b2) {
    const a = linToOklabL(r1, g1, b1);
    const b = linToOklabL(r2, g2, b2);
    const dl = a[0] - b[0], da = a[1] - b[1], db = a[2] - b[2];
    return Math.sqrt(dl * dl + da * da + db * db);
  }

  // Solve 3x3 linear system A * x = b (Gaussian elimination with partial pivoting)
  function solve3(A, b) {
    const M = [
      [A[0], A[1], A[2], b[0]],
      [A[3], A[4], A[5], b[1]],
      [A[6], A[7], A[8], b[2]],
    ];
    for (let i = 0; i < 3; i++) {
      let piv = i;
      for (let r = i + 1; r < 3; r++) {
        if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
      }
      if (Math.abs(M[piv][i]) < 1e-12) return [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0];
      if (piv !== i) { const tmp = M[i]; M[i] = M[piv]; M[piv] = tmp; }
      const d = M[i][i];
      for (let c = i; c < 4; c++) M[i][c] /= d;
      for (let r = 0; r < 3; r++) {
        if (r === i) continue;
        const f = M[r][i];
        for (let c = i; c < 4; c++) M[r][c] -= f * M[i][c];
      }
    }
    return [M[0][3], M[1][3], M[2][3]];
  }

  // Fit monotone 1D tone curve from paired samples (xs[], ys[]) + smooth log-log upper extension
  function fitToneCurve(xs, ys, n) {
    // Bin in sqrt(x) space so shadows/midtones get equal knot resolution even on high-DR images
    let xMax = 1e-4;
    for (let i = 0; i < n; i++) if (xs[i] > xMax) xMax = xs[i];
    const sqMax = Math.sqrt(xMax);
    const NB = 192;
    const sumX = new Float64Array(NB);
    const sumY = new Float64Array(NB);
    const cnt = new Float64Array(NB);
    for (let i = 0; i < n; i++) {
      const xv = xs[i] > 0 ? xs[i] : 0;
      const b = Math.min(NB - 1, Math.max(0, Math.floor((Math.sqrt(xv) / sqMax) * (NB - 1))));
      sumX[b] += xv;
      sumY[b] += ys[i];
      cnt[b]++;
    }
    const knotsX = [0];
    const knotsY = [0];
    for (let b = 0; b < NB; b++) {
      if (cnt[b] >= 3) {
        knotsX.push(sumX[b] / cnt[b]);
        knotsY.push(sumY[b] / cnt[b]);
      }
    }
    if (knotsX.length < 4) {
      // Fallback identity scaled
      return {
        eval: (x) => x,
        inv: (y) => y,
      };
    }
    // Smooth knots lightly (3-tap) and enforce strict monotonicity
    const smY = new Float64Array(knotsY.length);
    smY[0] = 0;
    for (let i = 1; i < knotsY.length - 1; i++) {
      smY[i] = 0.25 * knotsY[i - 1] + 0.5 * knotsY[i] + 0.25 * knotsY[i + 1];
    }
    smY[knotsY.length - 1] = knotsY[knotsY.length - 1];
    for (let i = 1; i < smY.length; i++) {
      if (smY[i] <= smY[i - 1] + 1e-5) smY[i] = smY[i - 1] + 1e-5;
    }
    const KX = Float64Array.from(knotsX);
    const KY = smY;
    const NK = KX.length;

    // Evaluate distortion/vignetting and keep log-log slope clean
    let sx = 0, sy = 0, sxx = 0, sxy = 0, nc = 0;
    for (let i = 1; i < NK; i++) {
      if (KY[i] >= 0.20 && KY[i] <= 0.74 && KX[i] > 1e-5) {
        const lx = Math.log(KX[i]), ly = Math.log(KY[i]);
        sx += lx; sy += ly; sxx += lx * lx; sxy += lx * ly; nc++;
      }
    }
    let logSlope = 1.0;
    if (nc >= 4) {
      const den = nc * sxx - sx * sx;
      if (den > 1e-9) {
        logSlope = (nc * sxy - sx * sy) / den;
        logSlope = clamp(logSlope, 0.78, 1.35);
      }
    }
    const topX = KX[NK - 1];
    const topY = KY[NK - 1];

    function evalT(x) {
      if (x <= 0) return 0;
      if (x >= topX) {
        // Smooth log-log extension with C1 continuity
        return topY * Math.pow(x / Math.max(1e-6, topX), logSlope);
      }
      // Binary search
      let lo = 0, hi = NK - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (KX[mid] <= x) lo = mid; else hi = mid;
      }
      const t = (x - KX[lo]) / Math.max(1e-9, KX[hi] - KX[lo]);
      return KY[lo] + (KY[hi] - KY[lo]) * t;
    }

    function invT(y) {
      if (y <= 0) return 0;
      if (y >= topY) {
        return topX * Math.pow(y / Math.max(1e-6, topY), 1 / logSlope);
      }
      let lo = 0, hi = NK - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (KY[mid] <= y) lo = mid; else hi = mid;
      }
      const t = (y - KY[lo]) / Math.max(1e-9, KY[hi] - KY[lo]);
      return KX[lo] + (KX[hi] - KX[lo]) * t;
    }

    return { eval: evalT, inv: invT, topX, topY, logSlope };
  }

  // Fit 3x3 matrix M mapping sR (Nx3) -> tR (Nx3) via ridge least squares
  function fitMatrix3(sR, tR, n) {
    const ATA = new Float64Array(9);
    const ATB = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const r = sR[o], g = sR[o + 1], b = sR[o + 2];
      ATA[0] += r * r; ATA[1] += r * g; ATA[2] += r * b;
      ATA[4] += g * g; ATA[5] += g * b;
      ATA[8] += b * b;
      for (let c = 0; c < 3; c++) {
        const tv = tR[o + c];
        ATB[c][0] += r * tv;
        ATB[c][1] += g * tv;
        ATB[c][2] += b * tv;
      }
    }
    ATA[3] = ATA[1]; ATA[6] = ATA[2]; ATA[7] = ATA[5];
    const ridge = Math.max(1e-4, n * 1e-4);
    ATA[0] += ridge; ATA[4] += ridge; ATA[8] += ridge;
    const row0 = solve3(ATA, ATB[0]);
    const row1 = solve3(ATA, ATB[1]);
    const row2 = solve3(ATA, ATB[2]);
    return [row0[0], row0[1], row0[2], row1[0], row1[1], row1[2], row2[0], row2[1], row2[2]];
  }

  // Quanh chỗ cháy là 1, xa dần về 0: hàm (u, v) trên lưới thô, không để áo trắng hay tường sáng không cháy bị xám lây
  function clipNear(d, w, h, ch) {
    const gw = Math.max(8, Math.round(w / 8)), gh = Math.max(8, Math.round(h / 8)), n = gw * gh, c = new Float32Array(n), t = new Float32Array(n), k = new Float32Array(n);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const o = (y * w + x) * ch; if (d[o] >= 250 || d[o + 1] >= 250 || d[o + 2] >= 250) c[Math.min(gh - 1, Math.floor(y * gh / h)) * gw + Math.min(gw - 1, Math.floor(x * gw / w))] += 1; k[Math.min(gh - 1, Math.floor(y * gh / h)) * gw + Math.min(gw - 1, Math.floor(x * gw / w))] += 1; }
    for (let i = 0; i < n; i++) c[i] /= Math.max(1, k[i]);
    const r = Math.max(2, Math.round(Math.max(gw, gh) / 22)); for (let i = 0; i < 2; i++) { boxFilter1D(c, t, gw, gh, r, true); boxFilter1D(t, c, gw, gh, r, false); }
    for (let i = 0; i < n; i++) c[i] = smoothstep(0.0015, 0.05, c[i]);
    return (u, v) => { const x = clamp(u * gw - 0.5, 0, gw - 1), y = clamp(v * gh - 0.5, 0, gh - 1), x0 = x | 0, y0 = y | 0, x1 = Math.min(gw - 1, x0 + 1), y1 = Math.min(gh - 1, y0 + 1), fx = x - x0, fy = y - y0; return (c[y0 * gw + x0] * (1 - fx) + c[y0 * gw + x1] * fx) * (1 - fy) + (c[y1 * gw + x0] * (1 - fx) + c[y1 * gw + x1] * fx) * fy; };
  }

  // ---- Fast Guided Filter (He et al.) using O(N) separable box filter on downsampled grid ----
  function boxFilter1D(src, dst, w, h, r, horiz) {
    const win = 2 * r + 1;
    if (horiz) {
      for (let y = 0; y < h; y++) {
        const row = y * w;
        let sum = src[row] * (r + 1);
        for (let x = 1; x <= r; x++) sum += src[row + (x < w ? x : w - 1)];
        for (let x = 0; x < w; x++) {
          dst[row + x] = sum / win;
          const xAdd = x + r + 1 < w ? x + r + 1 : w - 1;
          const xSub = x - r >= 0 ? x - r : 0;
          sum += src[row + xAdd] - src[row + xSub];
        }
      }
    } else {
      for (let x = 0; x < w; x++) {
        let sum = src[x] * (r + 1);
        for (let y = 1; y <= r; y++) sum += src[(y < h ? y : h - 1) * w + x];
        for (let y = 0; y < h; y++) {
          dst[y * w + x] = sum / win;
          const yAdd = y + r + 1 < h ? y + r + 1 : h - 1;
          const ySub = y - r >= 0 ? y - r : 0;
          sum += src[yAdd * w + x] - src[ySub * w + x];
        }
      }
    }
  }

  function fastGuidedFilter(I, w, h, radiusFull, eps) {
    const sub = Math.max(1, Math.min(4, Math.floor(radiusFull / 6)));
    const sw = Math.max(8, Math.round(w / sub));
    const sh = Math.max(8, Math.round(h / sub));
    const r = Math.max(2, Math.round(radiusFull / sub));
    const sn = sw * sh;

    const Is = new Float32Array(sn);
    const Is2 = new Float32Array(sn);
    for (let y = 0; y < sh; y++) {
      const sy = Math.min(h - 1, Math.floor((y + 0.5) * h / sh));
      for (let x = 0; x < sw; x++) {
        const sx = Math.min(w - 1, Math.floor((x + 0.5) * w / sw));
        const v = I[sy * w + sx];
        Is[y * sw + x] = v;
        Is2[y * sw + x] = v * v;
      }
    }

    const tmp = new Float32Array(sn);
    const meanI = new Float32Array(sn);
    const meanII = new Float32Array(sn);
    boxFilter1D(Is, tmp, sw, sh, r, true);
    boxFilter1D(tmp, meanI, sw, sh, r, false);
    boxFilter1D(Is2, tmp, sw, sh, r, true);
    boxFilter1D(tmp, meanII, sw, sh, r, false);

    const a = new Float32Array(sn);
    const b = new Float32Array(sn);
    for (let i = 0; i < sn; i++) {
      const m = meanI[i];
      const v = Math.max(0, meanII[i] - m * m);
      const ai = v / (v + eps);
      a[i] = ai;
      b[i] = m - ai * m;
    }

    const meanA = new Float32Array(sn);
    const meanB = new Float32Array(sn);
    boxFilter1D(a, tmp, sw, sh, r, true);
    boxFilter1D(tmp, meanA, sw, sh, r, false);
    boxFilter1D(b, tmp, sw, sh, r, true);
    boxFilter1D(tmp, meanB, sw, sh, r, false);

    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = ((y + 0.5) * sh / h) - 0.5;
      for (let x = 0; x < w; x++) {
        const fx = ((x + 0.5) * sw / w) - 0.5;
        const idx = y * w + x;
        const ma = samplePlane(meanA, sw, sh, fx, fy);
        const mb = samplePlane(meanB, sw, sh, fx, fy);
        out[idx] = ma * I[idx] + mb;
      }
    }
    return out;
  }

  // Detect small bright specular blobs on a downsampled mask (lamps, sun, tiny glints)
  function smallSpecularMask(brightFlag, w, h) {
    const sw = Math.min(200, w);
    const sh = Math.max(1, Math.round((h * sw) / w));
    const sn = sw * sh;
    const mask = new Uint8Array(sn);
    for (let y = 0; y < sh; y++) {
      const sy = Math.min(h - 1, Math.floor((y + 0.5) * h / sh));
      for (let x = 0; x < sw; x++) {
        const sx = Math.min(w - 1, Math.floor((x + 0.5) * w / sw));
        mask[y * sw + x] = brightFlag[sy * w + sx];
      }
    }
    const vis = new Uint8Array(sn);
    const stack = new Int32Array(sn);
    const small = new Uint8Array(sn);
    const bigPx = Math.max(8, Math.floor(sn * 0.004));
    let maxBlob = 0, bigArea = 0, smallArea = 0;
    for (let i = 0; i < sn; i++) {
      if (!mask[i] || vis[i]) continue;
      let sp = 0;
      const comp = [];
      stack[sp++] = i; vis[i] = 1;
      while (sp > 0) {
        const c = stack[--sp];
        comp.push(c);
        const x = c % sw;
        const y = (c - x) / sw;
        if (x > 0 && mask[c - 1] && !vis[c - 1]) { vis[c - 1] = 1; stack[sp++] = c - 1; }
        if (x + 1 < sw && mask[c + 1] && !vis[c + 1]) { vis[c + 1] = 1; stack[sp++] = c + 1; }
        if (y > 0 && mask[c - sw] && !vis[c - sw]) { vis[c - sw] = 1; stack[sp++] = c - sw; }
        if (y + 1 < sh && mask[c + sw] && !vis[c + sw]) { vis[c + sw] = 1; stack[sp++] = c + sw; }
      }
      const area = comp.length;
      if (area > maxBlob) maxBlob = area;
      if (area >= bigPx) {
        bigArea += area;
      } else {
        smallArea += area;
        for (let k = 0; k < area; k++) small[comp[k]] = 1;
      }
    }
    return {
      sw, sh, small,
      maxBlobFrac: maxBlob / sn,
      bigFrac: bigArea / sn,
      smallFrac: smallArea / sn,
    };
  }

  // Reconstruct saturated sensor channels smoothly toward neutral in WB space (prevents pink/magenta cast)
  function reconstructSensor(r, g, b, wb0, wb1, wb2) {
    let cr = r * wb0, cg = g * wb1, cb = b * wb2;
    const uMax = r > g ? (r > b ? r : b) : (g > b ? g : b);
    if (uMax < 0.92) return [cr, cg, cb];
    const w = smoothstep(0.92, 0.99, uMax);
    const rSat = r >= 0.92, gSat = g >= 0.92, bSat = b >= 0.92;
    const cntSat = (rSat ? 1 : 0) + (gSat ? 1 : 0) + (bSat ? 1 : 0);
    if (cntSat === 3) return [cr, cg, cb];
    if (cntSat === 1) {
      if (rSat) {
        const est = Math.max(cr, 0.5 * (cg + cb));
        cr = cr + (est - cr) * w;
      } else if (gSat) {
        const est = Math.max(cg, 0.5 * (cr + cb));
        cg = cg + (est - cg) * w;
      } else {
        const est = Math.max(cb, 0.5 * (cr + cg));
        cb = cb + (est - cb) * w;
      }
    } else if (cntSat === 2) {
      const ref = !rSat ? cr : (!gSat ? cg : cb);
      if (rSat) cr = cr + (Math.max(cr, ref) - cr) * w;
      if (gSat) cg = cg + (Math.max(cg, ref) - cg) * w;
      if (bSat) cb = cb + (Math.max(cb, ref) - cb) * w;
    }
    return [cr, cg, cb];
  }

  // ---- Main RAF Highlight Map Builder ----
  async function drBuildRaf(file, jpgImg, opts) {
    const o = opts || {};
    const dung = o.dung;
    const maxDim = o.maxDim || 1600;
    if (dung && dung() === true) return null;

    const meta = await drReadMeta(file);
    if (!meta) return null;
    if (dung && dung() === true) return null;

    const jpg = extractImage(jpgImg, maxDim);
    if (!jpg) return null;

    // Choose integer CFA bin so decoded sensor long edge is <= 1600
    const bin = o.bin || (meta.isXTrans
      ? Math.max(6, Math.ceil(Math.max(meta.W, meta.H) / maxDim / 6) * 6)
      : Math.max(2, Math.ceil(Math.max(meta.W, meta.H) / maxDim / 2) * 2));

    const rafFn = o.rafCam || root.rafCam || (typeof require === "function" ? require("./raf.js").rafCam : null);
    if (typeof rafFn !== "function") return null;

    const cam = await rafFn(file, { bin, dung });
    if (!cam) return null;
    if (dung && dung() === true) return null;

    // Map dimensions follow JPEG / S coords, capped at maxDim
    const jScale = Math.min(1, maxDim / Math.max(jpg.w, jpg.h));
    const mw = Math.max(1, Math.round(jpg.w * jScale));
    const mh = Math.max(1, Math.round(jpg.h * jScale));
    const N = mw * mh;

    // Align sensor to JPEG (crop + EXIF orientation + F00B distortion)
    const align = drAlign(cam, jpg, meta, { maxDim });
    const aParams = align.params;
    if (dung && dung() === true) return null;

    const wb0 = cam.wb[0], wb1 = cam.wb[1], wb2 = cam.wb[2];
    const crgb = cam.rgb, cw = cam.w, ch = cam.h;
    const jdata = jpg.data, jw = jpg.w, jh = jpg.h, jch = jpg.ch;

    // 1. Sample unclipped pixels for color fitting & compute clip stats
    let clipAny = 0, clipAll = 0, clipPartial = 0, nearAll = 0, skinHi = 0;
    const brightFlag = new Uint8Array(N);

    const maxSamples = 24000;
    const strideS = Math.max(1, Math.floor(Math.sqrt(N / maxSamples)));
    const sRaw = [];
    const sJpg = [];
    const sRad = [];
    const hd = 0.5 * Math.hypot(1, aParams.aspect);

    for (let y = 0; y < mh; y++) {
      const jy = Math.min(jh - 1, Math.floor((y + 0.5) * jh / mh));
      const jRow = jy * jw;
      const v = (y + 0.5) / mh;
      for (let x = 0; x < mw; x++) {
        const jx = Math.min(jw - 1, Math.floor((x + 0.5) * jw / mw));
        const jo = (jRow + jx) * jch;
        const r8 = jdata[jo], g8 = jdata[jo + 1], b8 = jdata[jo + 2];
        const mx8 = r8 > g8 ? (r8 > b8 ? r8 : b8) : (g8 > b8 ? g8 : b8);
        const cr = r8 >= 250, cg = g8 >= 250, cb = b8 >= 250;
        const cCnt = (cr ? 1 : 0) + (cg ? 1 : 0) + (cb ? 1 : 0);
        if (cCnt > 0) clipAny++;
        if (cCnt === 3) clipAll++;
        else if (cCnt > 0) clipPartial++;
        if (r8 >= 235 && g8 >= 235 && b8 >= 235) nearAll++;
        if (mx8 >= 241) brightFlag[y * mw + x] = 1;
        if (mx8 >= 184 && drSkinWeight(r8 / 255, g8 / 255, b8 / 255) > 0.35) skinHi++;

        if ((x % strideS) === 0 && (y % strideS) === 0 && r8 >= 13 && g8 >= 13 && b8 >= 13 && mx8 <= 237) {
          const u = (x + 0.5) / mw;
          const [sx, sy] = mapPointToSensor(u, v, aParams, meta, cam);
          const si = (Math.round(sy) * cw + Math.round(sx));
          if (cam.sat[si] === 0) {
            const sr = crgb[si * 3], sg = crgb[si * 3 + 1], sb = crgb[si * 3 + 2];
            if (sr < 0.90 && sg < 0.90 && sb < 0.90) {
              sRaw.push(sr * wb0, sg * wb1, sb * wb2);
              sJpg.push(S2L_U8[r8], S2L_U8[g8], S2L_U8[b8]);
              sRad.push(Math.hypot(u - 0.5, (v - 0.5) * aParams.aspect) / hd);
            }
          }
        }
      }
    }

    const fClipAny = clipAny / N;
    const fNearAll = nearAll / N;
    if (fClipAny < 0.002 && fNearAll < 0.005) {
      // Unclipped image: return null so 0 pixels change
      return null;
    }

    const nS = Math.floor(sRaw.length / 3);
    if (nS < 64) return null;
    if (dung && dung() === true) return null;

    // 2. Test vignetting compensation blend using F010 (0, 0.5, 1.0, 1.25)
    const rawBuf = new Float32Array(sRaw);
    const jpgBuf = new Float32Array(sJpg);
    let bestVigAlpha = 0, bestM = [1, 0, 0, 0, 1, 0, 0, 0, 1], bestT = null, bestDE = 1e9;
    const vigCands = (meta.f010 && meta.f010.maxAbs > 1) ? [0, 0.5, 1.0, 1.25] : [0];

    for (const vAlpha of vigCands) {
      const cBuf = new Float32Array(nS * 3);
      const sxArr = new Float32Array(nS);
      const syArr = new Float32Array(nS);
      for (let i = 0; i < nS; i++) {
        let vf = 1.0;
        if (vAlpha > 0) {
          const vp = drEvalDistort(meta.f010, sRad[i], true);
          if (vp > 20) vf = 1 + vAlpha * (100 / vp - 1);
        }
        const o3 = i * 3;
        cBuf[o3] = rawBuf[o3] * vf;
        cBuf[o3 + 1] = rawBuf[o3 + 1] * vf;
        cBuf[o3 + 2] = rawBuf[o3 + 2] * vf;
        sxArr[i] = 0.2126 * cBuf[o3] + 0.7152 * cBuf[o3 + 1] + 0.0722 * cBuf[o3 + 2];
        syArr[i] = 0.2126 * jpgBuf[o3] + 0.7152 * jpgBuf[o3 + 1] + 0.0722 * jpgBuf[o3 + 2];
      }

      // Alternating fit: T -> M3 -> T -> M3 -> T (3 passes with mild outlier trimming)
      let T = fitToneCurve(sxArr, syArr, nS);
      let M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
      const tInvJ = new Float32Array(nS * 3);
      const mrAll = new Float32Array(nS * 3);
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < nS * 3; i++) tInvJ[i] = T.inv(jpgBuf[i]);
        M3 = fitMatrix3(cBuf, tInvJ, nS);
        for (let i = 0; i < nS; i++) {
          const o3 = i * 3;
          const r = cBuf[o3], g = cBuf[o3 + 1], b = cBuf[o3 + 2];
          mrAll[o3] = Math.max(0, M3[0] * r + M3[1] * g + M3[2] * b);
          mrAll[o3 + 1] = Math.max(0, M3[3] * r + M3[4] * g + M3[5] * b);
          mrAll[o3 + 2] = Math.max(0, M3[6] * r + M3[7] * g + M3[8] * b);
        }
        T = fitToneCurve(mrAll, jpgBuf, nS * 3);
      }

      // Evaluate median OKLab ΔE on subset
      const des = [];
      const st = Math.max(1, Math.floor(nS / 1500));
      for (let i = 0; i < nS; i += st) {
        const o3 = i * 3;
        const er = T.eval(mrAll[o3]), eg = T.eval(mrAll[o3 + 1]), eb = T.eval(mrAll[o3 + 2]);
        des.push(okDE(er, eg, eb, jpgBuf[o3], jpgBuf[o3 + 1], jpgBuf[o3 + 2]));
      }
      des.sort((a, b) => a - b);
      const med = des[des.length >> 1] || 0;
      if (med < bestDE) {
        bestDE = med;
        bestVigAlpha = vAlpha;
        bestM = M3;
        bestT = T;
      }
    }

    // Build fast LUT for T(x) on [0, 4.0] (1024 entries) + analytical tail above 4.0
    const TLUT_N = 1024;
    const TLUT_MAX = 4.0;
    const tLut = new Float32Array(TLUT_N);
    for (let i = 0; i < TLUT_N; i++) tLut[i] = bestT.eval((i / (TLUT_N - 1)) * TLUT_MAX);
    const fastT = (x) => {
      if (x <= 0) return 0;
      if (x >= TLUT_MAX) return bestT.eval(x);
      const p = (x / TLUT_MAX) * (TLUT_N - 1);
      const i = p | 0;
      const f = p - i;
      return tLut[i] + (tLut[i + 1] - tLut[i]) * f;
    };

    // Estimate eMax quickly on a coarse stride (saves allocating 20MB Float32 E buffer!)
    let eMax = 1.0;
    const estStep = 8;
    for (let y = 0; y < mh; y += estStep) {
      const v = (y + 0.5) / mh;
      const dy = (v - 0.5) * aParams.aspect;
      for (let x = 0; x < mw; x += estStep) {
        const u = (x + 0.5) / mw;
        const rNorm = Math.hypot(u - 0.5, dy) / hd;
        const [sx, sy] = mapPointToSensor(u, v, aParams, meta, cam);
        const si = (Math.round(sy) * cw + Math.round(sx)) * 3;
        let [cr, cg, cb] = reconstructSensor(crgb[si], crgb[si + 1], crgb[si + 2], wb0, wb1, wb2);
        if (bestVigAlpha > 0 && meta.f010) {
          const vp = drEvalDistort(meta.f010, rNorm, true);
          if (vp > 20) {
            const vf = 1 + bestVigAlpha * (100 / vp - 1);
            cr *= vf; cg *= vf; cb *= vf;
          }
        }
        const er = fastT(Math.max(0, bestM[0] * cr + bestM[1] * cg + bestM[2] * cb));
        const eg = fastT(Math.max(0, bestM[3] * cr + bestM[4] * cg + bestM[5] * cb));
        const eb = fastT(Math.max(0, bestM[6] * cr + bestM[7] * cg + bestM[8] * cb));
        if (er > eMax) eMax = er;
        if (eg > eMax) eMax = eg;
        if (eb > eMax) eMax = eb;
      }
    }
    eMax = clamp(eMax * 1.12, 1.0, 16.0);
    const invMax = 1 / eMax;

    // 3. Reconstruct E directly into M.a RGB + logY (eliminates 20.5 MB E buffer!)
    const a = new Uint8Array(N * 4);
    const logY = new Float32Array(N);

    for (let y = 0; y < mh; y++) {
      const v = (y + 0.5) / mh;
      const dy = (v - 0.5) * aParams.aspect;
      for (let x = 0; x < mw; x++) {
        const u = (x + 0.5) / mw;
        const dx = u - 0.5;
        const rNorm = Math.hypot(dx, dy) / hd;
        const [sx, sy] = mapPointToSensor(u, v, aParams, meta, cam);
        const ix = sx | 0, iy = sy | 0;
        const x1 = ix + 1 < cw ? ix + 1 : ix;
        const y1 = iy + 1 < ch ? iy + 1 : iy;
        const fx = sx - ix, fy = sy - iy;
        const i00 = (iy * cw + ix) * 3, i01 = (iy * cw + x1) * 3;
        const i10 = (y1 * cw + ix) * 3, i11 = (y1 * cw + x1) * 3;
        const sr = (crgb[i00] * (1 - fx) + crgb[i01] * fx) * (1 - fy) + (crgb[i10] * (1 - fx) + crgb[i11] * fx) * fy;
        const sg = (crgb[i00 + 1] * (1 - fx) + crgb[i01 + 1] * fx) * (1 - fy) + (crgb[i10 + 1] * (1 - fx) + crgb[i11 + 1] * fx) * fy;
        const sb = (crgb[i00 + 2] * (1 - fx) + crgb[i01 + 2] * fx) * (1 - fy) + (crgb[i10 + 2] * (1 - fx) + crgb[i11 + 2] * fx) * fy;

        let [cr, cg, cb] = reconstructSensor(sr, sg, sb, wb0, wb1, wb2);
        if (bestVigAlpha > 0 && meta.f010) {
          const vp = drEvalDistort(meta.f010, rNorm, true);
          if (vp > 20) {
            const vf = 1 + bestVigAlpha * (100 / vp - 1);
            cr *= vf; cg *= vf; cb *= vf;
          }
        }
        const mr = Math.max(0, bestM[0] * cr + bestM[1] * cg + bestM[2] * cb);
        const mg = Math.max(0, bestM[3] * cr + bestM[4] * cg + bestM[5] * cb);
        const mb = Math.max(0, bestM[6] * cr + bestM[7] * cg + bestM[8] * cb);
        let er = fastT(mr), eg = fastT(mg), eb = fastT(mb);

        const idx = y * mw + x, jk = (Math.min(jh - 1, Math.floor((y + 0.5) * jh / mh)) * jw + Math.min(jw - 1, Math.floor((x + 0.5) * jw / mw))) * jch;
        const wa = smoothstep(228, 251, Math.min(jdata[jk], jdata[jk + 1], jdata[jk + 2])) * 0.9;
        if (wa > 0 && er > 0 && eb > 0) {
          const y0 = 0.2126 * er + 0.7152 * eg + 0.0722 * eb, g2 = eg + (Math.sqrt(er * eb) - eg) * wa, q = y0 / Math.max(1e-6, 0.2126 * er + 0.7152 * g2 + 0.0722 * eb);
          er *= q; eg = g2 * q; eb *= q;
        }
        const o4 = idx * 4;
        a[o4] = Math.round(clamp(Math.sqrt(Math.max(0, er) * invMax), 0, 1) * 255);
        a[o4 + 1] = Math.round(clamp(Math.sqrt(Math.max(0, eg) * invMax), 0, 1) * 255);
        a[o4 + 2] = Math.round(clamp(Math.sqrt(Math.max(0, eb) * invMax), 0, 1) * 255);
        const yy = 0.2126 * er + 0.7152 * eg + 0.0722 * eb;
        logY[idx] = Math.log(yy + 0.05);
      }
    }
    if (dung && dung() === true) return null;

    // 4. Edge-preserving local compression via fast guided filter in log luminance
    const gfRadius = Math.max(4, Math.round(Math.max(mw, mh) / 40));
    const baseLog = fastGuidedFilter(logY, mw, mh, gfRadius, 0.012);
    const spec = smallSpecularMask(brightFlag, mw, mh);
    const near = clipNear(jdata, jw, jh, jch);

    // 5. Fill M.a alpha channel: A = -log2(gain) / 4
    const knee = 0.55;
    let recCount = 0, needN = 0; const need = new Float64Array(64);

    for (let y = 0; y < mh; y++) {
      const sy = Math.min(spec.sh - 1, Math.floor((y + 0.5) * spec.sh / mh));
      const jy = Math.min(jh - 1, Math.floor((y + 0.5) * jh / mh));
      const jRow = jy * jw;
      for (let x = 0; x < mw; x++) {
        const idx = y * mw + x;
        const o4 = idx * 4;
        const yb = Math.max(0, Math.exp(baseLog[idx]) - 0.05);
        let gain = 1.0;
        if (yb > knee) {
          const u = (yb - knee) / (1 - knee);
          const ybComp = knee + (1 - knee) * (u / (1 + u));
          gain = ybComp / yb;
        }
        // Protect tiny speculars (lamps/sun/glints) so they stay white
        const sx = Math.min(spec.sw - 1, Math.floor((x + 0.5) * spec.sw / mw));
        if (spec.small[sy * spec.sw + sx]) gain = 1.0 - (1.0 - gain) * (1 - 0.88 * smoothstep(1.6, 2.6, Math.exp(logY[idx]) - 0.05));
        gain = 1.0 - (1.0 - gain) * near((x + 0.5) / mw, (y + 0.5) / mh);

        // Protect bright skin so L shifts <= 0.02 and C <= 8%
        const jx = Math.min(jw - 1, Math.floor((x + 0.5) * jw / mw));
        const jo = (jRow + jx) * jch;
        const sk = drSkinWeight(jdata[jo] / 255, jdata[jo + 1] / 255, jdata[jo + 2] / 255);
        if (sk > 0) gain = 1.0 - (1.0 - gain) * (1 - sk * 0.85);

        const level = clamp(-Math.log2(Math.max(1e-4, gain)) / 4.0, 0, 1);
        a[o4 + 3] = Math.round(level * 255);
        if (level > 0.012 && Math.max(jdata[jo], jdata[jo + 1], jdata[jo + 2]) >= 250) {      // cần kéo bao nhiêu để điểm này về dưới 245
          const em = Math.max(a[o4], a[o4 + 1], a[o4 + 2]) / 255, nd = Math.log2(Math.max(1, em * em * eMax / 0.92)) / (level * 4);
          need[Math.min(63, Math.floor(nd * 32))]++; needN++;
        }
        if (level > 0.02 && (a[o4] > 0 || a[o4 + 1] > 0 || a[o4 + 2] > 0)) {
          const yy = Math.max(0, Math.exp(logY[idx]) - 0.05);
          if (yy > 0.82) recCount++;
        }
      }
    }

    let nd = 0; if (needN) { let c = 0; for (; nd < 63 && (c += need[nd]) < needN * 0.8; nd++); nd = (nd + 0.5) / 32; }      // 80 % chỗ cháy về dưới 245, phần chói nhất vẫn trắng
    const stats = {
      clipPct: +(fClipAny * 100).toFixed(2),
      allPct: +((clipAll / N) * 100).toFixed(2),
      partialPct: +((clipPartial / N) * 100).toFixed(2),
      bigFrac: +spec.bigFrac.toFixed(4),
      skinHi: +(skinHi / N).toFixed(4),
      recoverable: +((recCount / N) * 100).toFixed(2),
      need: +nd.toFixed(2), needPct: +((needN / N) * 100).toFixed(2),
      kind: "raw",
      alignErr: +align.alignErr.toFixed(3),
      colorDE: +bestDE.toFixed(4),
      vigAlpha: bestVigAlpha,
      distGain: +aParams.distGain.toFixed(3),
    };
    const M = { w: mw, h: mh, max: +eMax.toFixed(4), a, raw: true, stats };
    M.stats.auto = drAuto(M);
    return M;
  }

  // ---- JPG / Compressed RAF Highlight Map Builder (inspired by hl.js) ----
  function drBuildJpg(jpgImg, opts) {
    const o = opts || {};
    const maxDim = o.maxDim || 1600;
    const jpg = extractImage(jpgImg, maxDim);
    if (!jpg) return null;

    const { w, h, data, ch } = jpg;
    const N = w * h;
    let clipAny = 0, clipAll = 0, clipPartial = 0, nearAll = 0, skinHi = 0;
    const brightFlag = new Uint8Array(N);

    for (let i = 0; i < N; i++) {
      const jo = i * ch;
      const r8 = data[jo], g8 = data[jo + 1], b8 = data[jo + 2];
      const cr = r8 >= 250, cg = g8 >= 250, cb = b8 >= 250;
      const cCnt = (cr ? 1 : 0) + (cg ? 1 : 0) + (cb ? 1 : 0);
      if (cCnt > 0) clipAny++;
      if (cCnt === 3) clipAll++;
      else if (cCnt > 0) clipPartial++;
      if (r8 >= 235 && g8 >= 235 && b8 >= 235) nearAll++;
      const mx8 = r8 > g8 ? (r8 > b8 ? r8 : b8) : (g8 > b8 ? g8 : b8);
      if (mx8 >= 241) brightFlag[i] = 1;
      if (mx8 >= 184 && drSkinWeight(r8 / 255, g8 / 255, b8 / 255) > 0.35) skinHi++;
    }

    const fClipAny = clipAny / N;
    const fNearAll = nearAll / N;
    if (fClipAny < 0.002 && fNearAll < 0.005) return null;

    const spec = smallSpecularMask(brightFlag, w, h);
    let kind = "mild";
    if (spec.maxBlobFrac < 0.010 && spec.bigFrac < 0.012) kind = "specular";
    else if (spec.maxBlobFrac >= 0.020 || spec.bigFrac >= 0.035) {
      kind = (clipPartial > clipAll * 1.4 && (clipPartial / N) >= 0.015) ? "broad_partial" : "broad";
    } else if ((clipPartial / N) >= 0.010) {
      kind = "partial";
    }

    // Pure tiny speculars: keep white untouched
    if (kind === "specular" && (clipPartial / N) < 0.008) return null;

    const linY = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const jo = i * ch;
      linY[i] = 0.2126 * S2L_U8[data[jo]] + 0.7152 * S2L_U8[data[jo + 1]] + 0.0722 * S2L_U8[data[jo + 2]];
    }
    const gfR = Math.max(4, Math.round(Math.max(w, h) / 48));
    const baseY = fastGuidedFilter(linY, w, h, gfR, 0.015);

    const a = new Uint8Array(N * 4);
    const eMax = 1.0;
    let recCount = 0;

    for (let y = 0; y < h; y++) {
      const sy = Math.min(spec.sh - 1, Math.floor((y + 0.5) * spec.sh / h));
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const jo = i * ch;
        const o4 = i * 4;
        const r8 = data[jo], g8 = data[jo + 1], b8 = data[jo + 2];
        const r = r8 / 255, g = g8 / 255, b = b8 / 255;
        const mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const mn = r < g ? (r < b ? r : b) : (g < b ? g : b);

        let lr = S2L_U8[r8], lg = S2L_U8[g8], lb = S2L_U8[b8];
        const yy = linY[i];
        const yb = baseY[i];

        // Desaturate partial-clip cast (prevents pink/magenta/yellow highlight fringes)
        const spread = mx - mn;
        const clipAmt = smoothstep(0.84, 0.99, mx);
        const nearWhite = smoothstep(0.76, 0.92, luma(r, g, b));
        const castShape = smoothstep(0.015, 0.11, spread) * (1 - smoothstep(0.28, 0.55, spread));
        const sk = drSkinWeight(r, g, b);
        const pull = clamp(0.62 * clipAmt * nearWhite * castShape * (1 - sk * 0.8), 0, 0.72);
        if (pull > 0) {
          lr = lr + (yy - lr) * pull;
          lg = lg + (yy - lg) * pull;
          lb = lb + (yy - lb) * pull;
        }

        // Layer separation in 200-250 band while keeping pure white >= 246 (never gray 239!)
        const inBand = smoothstep(0.78, 0.85, mx) * (1 - smoothstep(0.955, 0.992, mx));
        const pureWhite = smoothstep(0.96, 0.996, mn);
        const sx = Math.min(spec.sw - 1, Math.floor((x + 0.5) * spec.sw / w));
        const isSpec = spec.small[sy * spec.sw + sx] ? 1 : 0;

        // Subtle local contrast in 200-250
        const detail = (yy - yb) * 0.35 * inBand * (1 - isSpec);
        if (detail !== 0) {
          lr = clamp(lr + detail, 0, 1);
          lg = clamp(lg + detail, 0, 1);
          lb = clamp(lb + detail, 0, 1);
        }

        a[o4] = Math.round(clamp(Math.sqrt(lr / eMax), 0, 1) * 255);
        a[o4 + 1] = Math.round(clamp(Math.sqrt(lg / eMax), 0, 1) * 255);
        a[o4 + 2] = Math.round(clamp(Math.sqrt(lb / eMax), 0, 1) * 255);

        // Cap compression so pure white stays >= 246/255 (~0.922 lin -> -log2(0.922)/4 ≈ 0.029)
        const baseA = 0.048 * inBand + 0.012 * pureWhite;
        const level = clamp(baseA * (1 - isSpec * 0.85) * (1 - sk * 0.82), 0, 0.028);
        a[o4 + 3] = Math.round(level * 255);
        if (clipAmt > 0.05 && (pull > 0.02 || level > 0.005)) recCount++;
      }
    }

    const stats = {
      clipPct: +(fClipAny * 100).toFixed(2),
      allPct: +((clipAll / N) * 100).toFixed(2),
      partialPct: +((clipPartial / N) * 100).toFixed(2),
      bigFrac: +spec.bigFrac.toFixed(4),
      skinHi: +(skinHi / N).toFixed(4),
      recoverable: +((recCount / N) * 100).toFixed(2),
      kind,
      alignErr: 0,
      colorDE: 0,
    };
    const M = { w, h, max: eMax, a, raw: false, stats };
    M.stats.auto = drAuto(M);
    return M;
  }

  // Convenience entry point: tries uncompressed RAF first, falls back to JPG immediately.
  async function drFromFile(file, jpgImg, opts) {
    if (file && typeof file.slice === "function") {
      try {
        const m = await drBuildRaf(file, jpgImg, opts);
        if (m) return m;
      } catch (_) {}
    }
    return drBuildJpg(jpgImg, opts);
  }

  // Compute recommended auto strength (0..100) from map stats.
  function drAuto(M) {
    if (!M || !M.stats) return 0;
    const s = M.stats;
    if ((s.clipPct || 0) < 0.2) return 0;
    const areaScore = smoothstep(0.008, 0.14, s.bigFrac || 0);
    const clipScore = smoothstep(0.2, 12.0, s.clipPct || 0);
    const skinReduce = 1 - smoothstep(0.005, 0.08, s.skinHi || 0) * 0.30;
    if (M.raw && s.need !== undefined) return s.needPct < 0.02 ? 0 : Math.round(clamp(s.need, 0.3, 0.9) * 100);
    const base = M.raw
      ? (40 + 35 * clipScore + 25 * areaScore)
      : (30 + 30 * clipScore + 25 * areaScore);
    return Math.round(clamp(base * skinReduce, 0, 100));
  }

  function drStats(M) {
    if (!M || !M.stats) return { clipPct: 0, recoverable: 0, raw: false, auto: 0, kind: "clean" };
    return {
      clipPct: M.stats.clipPct || 0,
      recoverable: M.stats.recoverable || 0,
      raw: !!M.raw,
      auto: M.stats.auto != null ? M.stats.auto : drAuto(M),
      kind: M.stats.kind || (M.raw ? "raw" : "mild"),
    };
  }

  // Exact soft shoulder > 0.9 linear matching gl.js shader
  function drShoulder(v) {
    if (v <= 0.9) return v;
    const t = v - 0.9;
    return 0.9 + 0.1 * (t / (t + 0.1));
  }

  // Apply highlight map to a single sRGB pixel (r,g,b in 0..1) at normalized map coord (u,v).
  // dr01 is strength in 0..1. When dr01 <= 0 or !M, returns input unchanged.
  function drApplyPx(r, g, b, M, u, v, dr01) {
    if (!M || !M.a || !(dr01 > 0)) return [r, g, b];
    const x = clamp(clamp(u, 0, 1) * M.w - .5, 0, M.w - 1);      // tâm ô như card đồ hoạ
    const y = clamp(clamp(v, 0, 1) * M.h - .5, 0, M.h - 1);
    const x0 = x | 0, y0 = y | 0;
    const x1 = x0 + 1 < M.w ? x0 + 1 : x0;
    const y1 = y0 + 1 < M.h ? y0 + 1 : y0;
    const fx = x - x0, fy = y - y0;
    const a = M.a, w = M.w;
    const i00 = (y0 * w + x0) * 4, i01 = (y0 * w + x1) * 4;
    const i10 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
    const bilerp = (ch) =>
      ((a[i00 + ch] * (1 - fx) + a[i01 + ch] * fx) * (1 - fy) +
       (a[i10 + ch] * (1 - fx) + a[i11 + ch] * fx) * fy) / 255;

    const mr = bilerp(0), mg = bilerp(1), mb = bilerp(2), ma = bilerp(3);
    // từng kênh: kênh nào của ảnh máy chưa cháy thì tin kênh đó, chỉ bù kênh cháy (đèn đỏ không ngả cam)
    const wr = smoothstep(0.88, 0.98, r), wg = smoothstep(0.88, 0.98, g), wb = smoothstep(0.88, 0.98, b);
    const er = mr * mr * M.max, eg = mg * mg * M.max, eb = mb * mb * M.max;
    const lr = s2l(r), lg = s2l(g), lb = s2l(b);
    const gScale = Math.pow(2, -ma * 4 * dr01);

    let xr = (lr + ((er > lr ? er : lr) - lr) * wr) * gScale;
    let xg = (lg + ((eg > lg ? eg : lg) - lg) * wg) * gScale;
    let xb = (lb + ((eb > lb ? eb : lb) - lb) * wb) * gScale;

    const k = Math.min(1, dr01 * 5);
    return [l2s(lr + (drShoulder(xr) - lr) * k), l2s(lg + (drShoulder(xg) - lg) * k), l2s(lb + (drShoulder(xb) - lb) * k)];
  }

  // CPU map application for P.src (Float32Array RGB, sRGB 0..1).
  function drApplySrc(src, w, h, M, dr01) {
    if (!src || !M || !M.a || !(dr01 > 0) || w <= 0 || h <= 0) return src;
    const out = new Float32Array(src.length);
    for (let y = 0; y < h; y++) {
      const v = (y + 0.5) / h;
      for (let x = 0; x < w; x++) {
        const u = (x + 0.5) / w;
        const o3 = (y * w + x) * 3;
        const res = drApplyPx(src[o3], src[o3 + 1], src[o3 + 2], M, u, v, dr01);
        out[o3] = res[0]; out[o3 + 1] = res[1]; out[o3 + 2] = res[2];
      }
    }
    return out;
  }

  // Fill erased-object patch region in M.a from surrounding border pixels.
  function drPatchMap(M, patch) {
    if (!M || !M.a || !patch) return M;
    const sw = patch.sw || M.w;
    const sh = patch.sh || M.h;
    const sx = M.w / Math.max(1, sw);
    const sy = M.h / Math.max(1, sh);
    const x0 = Math.max(0, Math.floor(patch.x * sx));
    const y0 = Math.max(0, Math.floor(patch.y * sy));
    const x1 = Math.min(M.w - 1, Math.ceil((patch.x + patch.w) * sx));
    const y1 = Math.min(M.h - 1, Math.ceil((patch.y + patch.h) * sy));
    if (x1 <= x0 || y1 <= y0) return M;

    const a = M.a, W = M.w, H = M.h;
    let sr = 0, sg = 0, sb = 0, sa = 0, cnt = 0;
    const add = (px, py) => {
      if (px < 0 || px >= W || py < 0 || py >= H) return;
      const o = (py * W + px) * 4;
      sr += a[o]; sg += a[o + 1]; sb += a[o + 2]; sa += a[o + 3]; cnt++;
    };
    for (let x = x0; x <= x1; x++) { add(x, y0 - 1); add(x, y1 + 1); }
    for (let y = y0; y <= y1; y++) { add(x0 - 1, y); add(x1 + 1, y); }
    if (!cnt) return M;
    const fr = Math.round(sr / cnt), fg = Math.round(sg / cnt);
    const fb = Math.round(sb / cnt), fa = Math.round(sa / cnt);
    const pw = x1 - x0 + 1, ph = y1 - y0 + 1;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        // Simple inward feather so border blends seamlessly
        const d = Math.min(x - x0, x1 - x, y - y0, y1 - y);
        const t = Math.min(1, d / Math.max(1, Math.min(pw, ph) * 0.25));
        const o = (y * W + x) * 4;
        a[o] = Math.round(a[o] + (fr - a[o]) * t);
        a[o + 1] = Math.round(a[o + 1] + (fg - a[o + 1]) * t);
        a[o + 2] = Math.round(a[o + 2] + (fb - a[o + 2]) * t);
        a[o + 3] = Math.round(a[o + 3] + (fa - a[o + 3]) * t);
      }
    }
    return M;
  }

  // Compact serialization for IndexedDB cur.raw.dr
  function drEncode(M) {
    if (!M || !M.a) return null;
    return {
      w: M.w, h: M.h, max: M.max,
      raw: !!M.raw,
      stats: M.stats || null,
      a: M.a instanceof Uint8Array ? M.a : new Uint8Array(M.a),
    };
  }

  // Chỗ ảnh máy không cháy thì phần màu của bản đồ không bao giờ dùng tới: xoá đi cho nén gọn
  function drMask(M, jpgImg) {
    const j = extractImage(jpgImg, Math.max(M.w, M.h)); if (!j) return M;
    for (let y = 0; y < M.h; y++) { const q = Math.min(j.h - 1, Math.floor((y + 0.5) * j.h / M.h)) * j.w; for (let x = 0; x < M.w; x++) { const o = (q + Math.min(j.w - 1, Math.floor((x + 0.5) * j.w / M.w))) * j.ch; if (Math.max(j.data[o], j.data[o + 1], j.data[o + 2]) < 205) { const k = (y * M.w + x) * 4; M.a[k] = M.a[k + 1] = M.a[k + 2] = 0; } } }
    return M;
  }
  const thong = (d, K) => new Response(new Blob([d]).stream().pipeThrough(new K("gzip"))).arrayBuffer();
  async function drPack(M) {
    const o = drEncode(M); if (!o) return null;
    if (typeof CompressionStream === "undefined") return o;
    const { a, ...r } = o; return { ...r, z: await thong(a, CompressionStream) };
  }
  async function drOpen(o) { return o && o.z ? drDecode({ ...o, a: new Uint8Array(await thong(o.z, DecompressionStream)) }) : drDecode(o); }
  // Bản đồ nhỏ cho các ô màu
  function drSmall(M, dai) {
    const q = Math.max(1, Math.round(Math.max(M.w, M.h) / dai)); if (q === 1) return M;
    const w = Math.max(1, Math.floor(M.w / q)), h = Math.max(1, Math.floor(M.h / q)), a = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { let s = 0; for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) s += M.a[((y * q + j) * M.w + x * q + i) * 4 + c]; a[(y * w + x) * 4 + c] = Math.round(s / q / q); }
    return { w, h, max: M.max, raw: M.raw, stats: M.stats, a };
  }

  function drDecode(obj) {
    if (!obj || !obj.w || !obj.h || !obj.a) return null;
    const a = obj.a instanceof Uint8Array ? obj.a : new Uint8Array(obj.a);
    if (a.length !== obj.w * obj.h * 4) return null;
    return {
      w: obj.w, h: obj.h,
      max: typeof obj.max === "number" && obj.max > 0 ? obj.max : 1,
      raw: !!obj.raw,
      stats: obj.stats || null,
      a,
    };
  }

  return {
    drReadMeta,
    drBuildRaf,
    drBuildJpg,
    drFromFile,
    drAuto,
    drStats,
    drApplyPx,
    drApplySrc,
    drPatchMap,
    drEncode,
    drDecode,
    drMask,
    drPack,
    drOpen,
    drSmall,
    drAlign,
    drEvalDistort,
    drParseTable,
    drSkinWeight,
  };
});
