// vdao.js: đảo ngược một đoạn video bằng WebCodecs, giữ nguyên cỡ và màu, không tiếng. Tự viết, không thư viện ngoài.
const VDAO = (() => {
  const US = 1e6;
  const zz = ms => new Promise(r => setTimeout(r, ms));
  const bad = (code, m) => (typeof VDOC !== "undefined" && VDOC.bad ? VDOC.bad(code, m) : Object.assign(Error(m || code), { code }));

  // Bảng mức H.264 lấy giống VDOC.xuat
  const lv = (w, h, f) => {
    const m = Math.ceil(w / 16) * Math.ceil(h / 16), r = m * f;
    return m <= 8192 && r <= 245760 ? "28" : m <= 8704 && r <= 522240 ? "2a" : m <= 36864 && r <= 983040 ? "33" : "34";
  };

  function keyBefore(keyArr, i) {
    while (i > 0 && !keyArr[i]) i--;
    return i;
  }

  function frameAt(tp, s) {
    let a = 0, b = tp.length - 1;
    s += Math.min(0.002, 0.2 * (tp[1] - tp[0] || 1 / 30));
    while (a < b) {
      const m = (a + b + 1) >> 1;
      if (tp[m] <= s) a = m;
      else b = m - 1;
    }
    return a;
  }

  // Ghi lại ma trận quay vào hộp tkhd của MP4 đầu ra để giữ hướng khung đứng thẳng
  async function patchRot(blob, rot) {
    const r = ((Math.round(rot / 90) * 90) % 360 + 360) % 360;
    if (!r) return blob;
    const mat = r === 90
      ? [0, 0x00010000, 0, 0xffff0000, 0, 0, 0, 0, 0x40000000]
      : r === 180
        ? [0xffff0000, 0, 0, 0, 0xffff0000, 0, 0, 0, 0x40000000]
        : [0, 0xffff0000, 0, 0x00010000, 0, 0, 0, 0, 0x40000000];
    const headLen = Math.min(blob.size, 65536);
    const buf = new Uint8Array(await blob.slice(0, headLen).arrayBuffer());
    const dv = new DataView(buf.buffer);
    let pos = 0;
    const fcc = o => String.fromCharCode(buf[o], buf[o + 1], buf[o + 2], buf[o + 3]);
    while (pos + 8 <= buf.length) {
      const sz = dv.getUint32(pos, false);
      const t = fcc(pos + 4);
      if (sz < 8 || pos + sz > buf.length) break;
      if (t === "moov") {
        let p = pos + 8, end = pos + sz;
        while (p + 8 <= end) {
          const ts = dv.getUint32(p, false);
          if (ts < 8 || p + ts > end) break;
          if (fcc(p + 4) === "trak") {
            let q = p + 8, qEnd = p + ts;
            while (q + 8 <= qEnd) {
              const qs = dv.getUint32(q, false);
              if (qs < 8 || q + qs > qEnd) break;
              if (fcc(q + 4) === "tkhd") {
                const ver = buf[q + 8];
                const mo = q + 8 + (ver === 1 ? 52 : 40);
                if (mo + 36 <= q + qs) {
                  for (let i = 0; i < 9; i++) dv.setUint32(mo + i * 4, mat[i] >>> 0, false);
                  return new Blob([buf, blob.slice(headLen)], { type: blob.type || "video/mp4" });
                }
              }
              q += qs;
            }
          }
          p += ts;
        }
        break;
      }
      pos += sz;
    }
    return blob;
  }

  /**
   * Đảo ngược đoạn [start, end] của video M (kết quả VDOC.open).
   * Tệp ra không tiếng, giữ nguyên cỡ nguồn (kể cả > 1920), fps tối đa 60, khung đầu là khung cuối của đoạn.
   * @param {object} M
   * @param {{ start?: number, end?: number, stop?: () => boolean, on?: (p: number) => void }} [opts]
   * @returns {Promise<Blob>}
   */
  async function dao(M, opts = {}) {
    if (!self.VideoEncoder || !self.VideoDecoder) throw bad("old");
    if (!M || !M.v || !M.v.n) throw bad("novideo");

    const { stop, on } = opts;
    const v = M.v, ord = M.ord, tp = M.tp, nAll = tp.length;
    const w = v.w, h = v.h;
    const srcFps = M.fps || 30;
    const fps = srcFps > 60 ? 60 : srcFps;
    const cap = w * h > 1920 * 1080 ? 4 : 12;

    const t0 = opts.start != null ? Math.max(0, Math.min(M.dur, opts.start)) : 0;
    const t1 = opts.end != null ? Math.max(t0, Math.min(M.dur, opts.end)) : M.dur;

    let d0 = 0;
    if (t0 > 1e-4) {
      while (d0 < nAll && tp[d0] < t0 - 0.002) d0++;
    }
    let d1 = nAll - 1;
    if (opts.end != null && t1 < M.dur - 1e-4) {
      while (d1 > d0 && tp[d1] >= t1 - 0.002) d1--;      // khung bắt đầu đúng điểm cuối thì không thuộc đoạn
    }
    if (d0 >= nAll || d1 < d0) throw bad("range");

    // Xây danh sách khung đầu ra (từ cuối về đầu)
    const plan = []; // { d, outTs, outDur }
    if (srcFps > 60) {
      const sStart = tp[d0];
      const sEnd = tp[d1] + (v.len[ord[d1]] || 1 / srcFps);
      const count = Math.max(1, Math.round((sEnd - sStart) * fps));
      for (let i = 0; i < count; i++) {
        const s = tp[d1] - i / fps;
        let d = frameAt(tp, Math.max(tp[d0], s));
        if (d < d0) d = d0;
        if (d > d1) d = d1;
        const ts = Math.round(i * US / fps);
        const dur = Math.round((i + 1) * US / fps) - ts;
        plan.push({ d, outTs: ts, outDur: Math.max(1, dur) });
      }
    } else {
      let accS = 0;
      const defLen = 1 / fps;
      for (let d = d1; d >= d0; d--) {
        const lenS = v.len[ord[d]] > 0 ? v.len[ord[d]] : defLen;
        const ts = Math.round(accS * US);
        accS += lenS;
        const dur = Math.max(1, Math.round(accS * US) - ts);
        plan.push({ d, outTs: ts, outDur: dur });
      }
    }

    const total = plan.length;
    const keyInt = Math.max(1, Math.round(fps));
    const bitrate = Math.round(Math.min(9e7, Math.max(6e6, w * h * Math.min(fps, 60) * 0.26)));
    const vc = {
      codec: "avc1.6400" + lv(w, h, fps),
      width: w,
      height: h,
      framerate: fps,
      bitrate,
      avc: { format: "avc" },
      latencyMode: "quality"
    };

    const sup = await VideoEncoder.isConfigSupported(vc).catch(() => ({}));
    if (!sup.supported) throw bad("enc", vc.codec);

    let encErr = null, decErr = null;
    let dead = false;
    let gen = 0, fed = 0, got = 0;
    let wantTs = new Set();
    let held = new Map(); // ts(us) -> VideoFrame (cloned)
    let waiters = [];

    const wake = () => {
      if (!waiters.length) return;
      const ws = waiters;
      waiters = [];
      for (const fn of ws) fn();
    };
    const waitMs = ms => new Promise(r => {
      const id = setTimeout(r, ms);
      waiters.push(() => { clearTimeout(id); r(); });
    });
    const clearHeld = () => {
      for (const f of held.values()) {
        try { f.close(); } catch {}
      }
      held.clear();
    };
    const chk = () => {
      if (stop && stop()) throw bad("stop");
      if (encErr) throw bad("enc", String(encErr));
      if (decErr) throw bad("dec", String(decErr));
    };

    const mux = new VMP4.Mux({ w, h, fps, audio: null });
    const ra = { t: 0 }, cg = VDOC.canh(ra, chk);
    const E = new VideoEncoder({
      output: (chunk, meta) => { ra.t = performance.now(); mux.v(chunk, meta); },
      error: e => { encErr = e || Error("enc"); wake(); }
    });
    let D = null;

    const resetDecoder = () => {
      gen++;
      decErr = null;
      fed = got = 0;
      if (!D || D.state === "closed") {
        const me = D = new VideoDecoder({      // bộ cũ báo muộn thì bỏ qua, không làm hỏng lần làm lại
          output: f => {
            if (D !== me) return f.close();
            got++;
            const t = f.timestamp;
            if (!dead && wantTs.has(t) && !held.has(t)) {
              held.set(t, f.clone());
              f.close();
            } else {
              f.close();
            }
            wake();
          },
          error: e => { if (D !== me) return; decErr = e || Error("dec"); wake(); }
        });
      } else {
        D.reset();
      }
      D.configure(M.cfg);
    };

    try {
      E.configure(vc);
      if (on) on(0);

      let pIdx = 0;
      while (pIdx < total) {
        chk();

        // Chọn một nhóm khung sao cho số khung giữ cùng lúc <= cap
        const batch = [];
        const batchTs = new Set();
        let iMin = nAll, iMax = -1, tpMin = Infinity;
        while (pIdx < total) {
          const item = plan[pIdx];
          const ts = Math.round(tp[item.d] * US);
          const isNew = !batchTs.has(ts);
          if (isNew && batchTs.size >= cap) break;
          batch.push({ item, ts, outIdx: pIdx });
          if (isNew) {
            batchTs.add(ts);
            const idx = ord[item.d];
            if (idx < iMin) iMin = idx;
            if (idx > iMax) iMax = idx;
            if (tp[item.d] < tpMin) tpMin = tp[item.d];
          }
          pIdx++;
        }

        // Tìm khung chính (keyframe) bắt đầu giải mã cho nhóm này
        // Dùng tpMin (giờ hiện nhỏ nhất của nhóm) để không bỏ sót B-frame hiện trước keyframe
        let k0 = keyBefore(v.key, iMin);
        while (k0 > 0 && v.pts[k0] > tpMin + 1e-6) {
          k0 = keyBefore(v.key, k0 - 1);
        }

        wantTs = batchTs;
        const targetCount = batchTs.size;
        const limit = Math.min(nAll, iMax + 24);
        // Máy bận hay bộ giải mã hụt thì làm lại nhóm này, tối đa ba lần
        for (let lan = 0; lan < 3; lan++) {
          clearHeld();
          resetDecoder();

          const myGen = gen;
          let nx = k0;
          let flushed = false;
          let idle = 0;

          // Giải mã tiến từ k0 tới khi thu đủ targetCount khung của nhóm
          while (!dead && held.size < targetCount) {
            if (decErr && lan < 2) break;
            chk();
            if (nx < limit && D.decodeQueueSize < 8 && fed - got < 30) {
              while (nx > k0 && nx < nAll && v.pts[nx] < v.pts[k0] - 1e-6) nx++;
              if (nx < limit) {
                const i = nx++;
                const data = await M.rd.get(v.off[i], v.size[i]);
                if (decErr && lan < 2) break;
                chk();
                if (myGen !== gen || dead || D.state !== "configured") break;
                D.decode(new EncodedVideoChunk({
                  type: v.key[i] ? "key" : "delta",
                  timestamp: Math.round(v.pts[i] * US),
                  data
                }));
                fed++;
                idle = 0;
                continue;
              }
            }
            if (nx >= limit) {
              if (!flushed) {
                flushed = true;
                await D.flush().catch(e => { decErr ||= e; });
                continue;
              }
              break;
            }
            const prevGot = got;
            await waitMs(20);
            if (got === prevGot && ++idle > 150) break;
          }
          if (dead || held.size >= targetCount) break;
        }

        chk();

        // Đếm số lần dùng của mỗi timestamp trong nhóm để đóng khung ngay khi dùng xong
        const rem = new Map();
        for (const b of batch) rem.set(b.ts, (rem.get(b.ts) || 0) + 1);

        // Đưa thẳng VideoFrame vào VideoEncoder để giữ nguyên màu
        for (const b of batch) {
          chk();
          const src = held.get(b.ts);
          if (!src) throw bad("dec", "missing frame " + b.item.d);

          const outFrame = new VideoFrame(src, {
            timestamp: b.item.outTs,
            duration: b.item.outDur
          });
          E.encode(outFrame, { keyFrame: b.outIdx % keyInt === 0 });
          outFrame.close();

          const left = rem.get(b.ts) - 1;
          if (left <= 0) {
            rem.delete(b.ts);
            held.delete(b.ts);
            src.close();
          } else {
            rem.set(b.ts, left);
          }

          await cg.het(E, 4);
          if (on) on((b.outIdx + 1) / total);
        }

        clearHeld();
      }

      await cg.xong(E);
      chk();
      if (on) on(1);
      const out = mux.end({});
      return v.rot ? await patchRot(out, v.rot) : out;
    } finally {
      dead = true;
      wake();
      clearHeld();
      try { D && D.state !== "closed" && D.close(); } catch {}
      try { E && E.state !== "closed" && E.close(); } catch {}
    }
  }

  return { dao };
})();
if (typeof module !== "undefined") module.exports = VDAO;
