// vdoc.js: đọc hình và tiếng của video bằng WebCodecs, đọc nhạc, rồi ghi MP4. Tự viết, không thư viện ngoài.
const VDOC = (() => {
  const RATE = 48000, US = 1e6, zz = ms => new Promise(r => setTimeout(r, ms)), bad = (code, m) => Object.assign(Error(m || code), { code });

  // Mở một tệp: bảng khung hình xếp theo giờ hiện, cỡ đứng thẳng, loại HDR (1 HLG, 2 PQ)
  async function open(blob) {
    if (!self.VideoDecoder) throw bad("old");
    let m; try { m = await VMP4.open(blob); } catch (e) { throw bad("file", String(e && e.message || e)); }
    const v = m.video, a = m.audio; if (!v || !v.n) throw bad("novideo");
    const n = v.n, ord = Uint32Array.from({ length: n }, (_, i) => i).sort((x, y) => v.pts[x] - v.pts[y]), tp = Float64Array.from(ord, i => v.pts[i]);
    const cfg = { codec: v.codec, codedWidth: v.w, codedHeight: v.h }; if (v.desc) cfg.description = v.desc;
    let ok = false; try { ok = (await VideoDecoder.isConfigSupported(cfg)).supported; } catch {} if (!ok) throw bad("codec", v.codec);
    const t = v.color && v.color.t, q = v.rot % 180 ? [v.h, v.w] : [v.w, v.h];
    return { blob, rd: VMP4.reader(blob), v, a, ord, tp, cfg, W: q[0], H: q[1], dur: tp[n - 1] + (v.len[ord[n - 1]] || 1 / (v.fps || 30)), fps: v.fps || 30, hdr: t === 18 ? 1 : t === 16 ? 2 : 0 };
  }

  // Đọc hình của một đoạn: exact() cho lúc dừng và lúc xuất, pull() cho lúc phát
  class Hinh {
    constructor(M, hold = 6) { this.M = M; this.hold = hold; this.fr = []; this.nx = -1; this.now = this.lo = this.last = -1e18; this.wk = []; this.g = this.fed = this.got = this.k0 = 0; this.ex = 3; this.D = this.err = null; this.eos = this.busy = this.dead = false; }
    ts(d) { return Math.round(this.M.tp[d] * US); }
    at(s) { const t = this.M.tp; let a = 0, b = t.length - 1; s += Math.min(.002, .2 / (this.M.fps || 30)); while (a < b) { const m = a + b + 1 >> 1; if (t[m] <= s) a = m; else b = m - 1; } return a; }
    key(i) { const k = this.M.v.key; while (i > 0 && !k[i]) i--; return i; }
    from(d) { const i = this.M.ord[d], p = this.M.v.pts; let k = this.key(i); if (k && p[k] > p[i] + 1e-6) k = this.key(k - 1); return k; }
    wake() { const w = this.wk; this.wk = []; for (const f of w) f(); }
    wait(ms) { return new Promise(r => { const t = setTimeout(r, ms); this.wk.push(() => { clearTimeout(t); r(); }); }); }
    clear() { for (const f of this.fr) f.close(); this.fr = []; }
    reset(k) {
      this.g++; this.clear(); this.err = null; this.eos = false; this.fed = this.got = 0; this.last = -1e18;
      if (!this.D || this.D.state === "closed") this.D = new VideoDecoder({ output: f => this.out(f), error: e => { this.err = e || Error("dec"); this.wake(); } }); else this.D.reset();
      this.D.configure(this.M.cfg); this.nx = this.k0 = k;
    }
    out(f) {
      const t = f.timestamp; this.got++; if (t > this.last) this.last = t;
      if (this.dead || t < this.lo) f.close(); else { let i = this.fr.length; while (i && this.fr[i - 1].timestamp > t) i--; this.fr.splice(i, 0, f); this.trim(); }
      this.wake(); if (this.live) this.pump();
    }
    trim() { while (this.fr.length > 1 && this.fr[1].timestamp <= this.now) this.fr.shift().close(); }
    async feed() {
      const v = this.M.v; while (this.nx > this.k0 && this.nx < v.n && v.pts[this.nx] < v.pts[this.k0] - 1e-6) this.nx++; if (this.nx >= v.n) return true; // khung hiện trước khung chính vừa vào thì thiếu gốc, bỏ qua
      const i = this.nx++, g = this.g, data = await this.M.rd.get(v.off[i], v.size[i]);
      if (g !== this.g || this.dead || this.D.state !== "configured") return false;
      this.D.decode(new EncodedVideoChunk({ type: v.key[i] ? "key" : "delta", timestamp: Math.round(v.pts[i] * US), data })); this.fed++; return true;
    }
    on() { return this.D && this.D.state === "configured" && !this.err && this.nx >= 0; }
    // Đúng khung ở giờ s (khung còn thuộc về bộ đọc, dùng ngay). quick: đang kéo, ở xa quá thì lấy khung chính gần nhất
    async exact(s, quick) {
      this.live = false; let d = this.at(s), t = this.ts(d); const n = this.M.v.n, hit = () => { const i = this.fr.findIndex(f => f.timestamp === t); if (i < 0) return null; while (this.fr[0].timestamp < t) this.fr.shift().close(); return this.fr[0]; };
      for (let go = 0; go < 3 && !this.dead; go++) {
        this.now = this.lo = t; let f = hit(); if (f) return f;
        const i = this.M.ord[d], k = this.from(d), far = !this.on() || this.busy || this.eos || this.last >= t || k > this.nx + 6;
        if (quick && i - (far ? k : this.nx) > 40) { d = this.M.ord.indexOf(k); t = this.ts(d); quick = false; go--; continue; }
        try {
          if (far) this.reset(k); let idle = 0;
          while (!this.dead && !this.err) {
            if (f = hit()) return f; if (this.last > t) { if (this.fr.length) return this.fr[0]; break; }
            if (this.nx < n && this.nx <= i + this.ex && this.D.decodeQueueSize < 8 && this.fed - this.got < 30) { await this.feed(); idle = 0; continue; }
            if (this.nx >= n) { if (this.eos) return this.fr[0] || null; this.eos = true; await this.D.flush(); continue; }
            const g = this.got; await this.wait(40); if (g === this.got) { if (++idle > 1 && this.ex < 24) this.ex += 4; if (idle > 60) break; }
          }
        } catch (e) { this.err ||= e; }
        this.why = this.err; this.nx = -1; if (this.err) await zz(60);
      }
      return null;
    }
    // Khi phát: khung mới nhất không muộn hơn s, chưa có thì null; đồng thời nạp trước
    pull(s) {
      const d = this.at(s), t = this.ts(d), back = t < this.now; this.live = true; this.now = t; this.trim();
      const k = this.from(d), far = !this.on() || t < this.lo || back && (!this.fr.length || this.fr[0].timestamp > t) || this.eos && this.last < t && this.nx < this.M.v.n || k > this.nx + 6 && this.last < t - 6e5 || this.fr.length && this.fr[0].timestamp > t + 5e5;
      if (far) try { this.reset(k); this.lo = t; } catch (e) { this.err = e; return null; }
      this.pump(); const f = this.fr[0]; return f && f.timestamp <= t ? f : null;
    }
    async pump() {
      if (this.busy) return; this.busy = true;
      try {
        while (!this.dead && this.on() && this.nx < this.M.v.n && this.fr.length < this.hold && this.fed - this.got < (this.fr.length ? 10 : 30) && this.D.decodeQueueSize < 8) await this.feed();
        if (!this.dead && this.on() && this.nx >= this.M.v.n && !this.eos) { this.eos = true; this.D.flush().catch(() => {}); }
      } catch (e) { this.err ||= e; } finally { this.busy = false; }
    }
    close() { this.dead = true; this.g++; this.clear(); this.wake(); try { this.D && this.D.state !== "closed" && this.D.close(); } catch {} this.D = null; }
  }

  // Đọc tiếng theo khối chừng một giây, đổi về 48 kHz hai kênh
  const KT = 48, HW = 16, PH = 256; let sinc = {};
  function tab(cut) {
    const key = cut.toFixed(3); if (sinc[key]) return sinc[key]; const n = 2 * HW, o = new Float32Array((PH + 1) * n);
    for (let p = 0; p <= PH; p++) { let sum = 0; for (let j = 0; j < n; j++) { const x = j - HW + 1 - p / PH, w = .42 + .5 * Math.cos(Math.PI * x / HW) + .08 * Math.cos(2 * Math.PI * x / HW), y = Math.abs(x) < 1e-9 ? cut : Math.sin(Math.PI * cut * x) / (Math.PI * x); sum += o[p * n + j] = Math.abs(x) >= HW ? 0 : y * w; } for (let j = 0; j < n; j++) o[p * n + j] /= sum; }
    return sinc[key] = o;
  }
  class Tieng {
    constructor(rd, a) { this.rd = rd; this.a = a; this.r = a.rate; this.c = new Map(); this.nb = Math.ceil(a.n / KT); this.dur = a.n ? a.pts[a.n - 1] + a.len[a.n - 1] : 0; }
    init() { return this.ok ||= (async () => { if (this.a.codec !== "pcm" && this.a.n > 0) { const g = await this.raw(0, Math.min(6, this.a.n)); if (g.length) this.r = g[0].sampleRate; for (const d of g) d.close(); } this.b0 = this.a.n ? Float64Array.from({ length: this.nb + 1 }, (_, b) => { const i = Math.min(this.a.n - 1, b * KT); return Math.round((this.a.pts[i] + (b * KT > i ? this.a.len[i] : 0)) * this.r); }) : new Float64Array(1); })(); }
    async raw(i0, i1) {
      const a = this.a, got = []; let er = null; const D = new AudioDecoder({ output: d => got.push(d), error: e => er = e }), c = { codec: a.codec, sampleRate: a.rate, numberOfChannels: a.ch }; if (a.desc) c.description = a.desc; D.configure(c);
      for (let i = i0; i < i1; i++) D.decode(new EncodedAudioChunk({ type: "key", timestamp: Math.round(a.pts[i] * US), data: await this.rd.get(a.off[i], a.size[i]) }));
      try { await D.flush(); } catch (e) { er ||= e; } if (D.state !== "closed") D.close(); if (er && !got.length) throw bad("audio", String(er)); return got;
    }
    block(b) {
      let p = this.c.get(b); if (p) { this.c.delete(b); this.c.set(b, p); return p; }
      p = this.dec(b).catch(() => null); this.c.set(b, p); while (this.c.size > 14) this.c.delete(this.c.keys().next().value); return p;
    }
    async dec(b) {
      const a = this.a, i0 = b * KT, i1 = Math.min(a.n, i0 + KT), s0 = this.b0[b], n = Math.max(0, this.b0[b + 1] - s0), o = [new Float32Array(n), new Float32Array(n)];
      const put = (x, y, at) => { for (const [d, s] of [[o[0], x], [o[1], y]]) { const f = Math.max(0, -at), l = Math.min(s.length, n - at); if (l > f) d.set(s.subarray(f, l), at + f); } };
      if (a.codec === "pcm") { for (let i = i0; i < i1; i++) { const c = VMP4.pcm(a, await this.rd.get(a.off[i], a.size[i])); put(c[0], c[1] || c[0], Math.round(a.pts[i] * this.r) - s0); } return o; }
      for (const d of await this.raw(Math.max(0, i0 - 2), i1)) { const m = d.numberOfFrames, x = new Float32Array(m); d.copyTo(x, { planeIndex: 0, format: "f32-planar" }); let y = x; if (d.numberOfChannels > 1) { y = new Float32Array(m); d.copyTo(y, { planeIndex: 1, format: "f32-planar" }); } put(x, y, Math.round(d.timestamp / US * this.r) - s0); d.close(); }
      return o;
    }
    async gather(a, b) { // mẫu nguồn từ a tới b, ngoài tệp thì im lặng
      const n = b - a, o = [new Float32Array(n), new Float32Array(n)], B = this.b0; let k = 0, h = this.nb; while (k < h) { const m = k + h >> 1; if (B[m + 1] <= a) k = m + 1; else h = m; }
      const js = []; for (; k < this.nb && B[k] < b; k++) js.push(k);
      for (const [i, q] of (await Promise.all(js.map(k => this.block(k)))).entries()) { if (!q) continue; const s = B[js[i]], f = Math.max(a, s), l = Math.min(b, s + q[0].length); if (l > f) for (const c of [0, 1]) o[c].set(q[c].subarray(f - s, l - s), f - a); }
      return o;
    }
    async read(s0, s1) { // hai kênh 48 kHz, nhịp cho VTIENG
      await this.init(); const n = Math.max(0, Math.round((s1 - s0) * RATE)), r = this.r, p0 = s0 * r; if (!n) return [new Float32Array(0), new Float32Array(0)];
      if (r === RATE) { const a = Math.round(p0); return this.gather(a, a + n); }
      const k = r / RATE, a = Math.floor(p0) - HW, g = await this.gather(a, Math.ceil(p0 + n * k) + HW + 2), T = tab(Math.min(1, RATE / r) * .97), N = 2 * HW, o = [new Float32Array(n), new Float32Array(n)];
      for (let j = 0; j < n; j++) { const p = p0 + j * k, i = Math.floor(p), h = Math.round((p - i) * PH) * N, q = i - HW + 1 - a; let x = 0, y = 0; for (let m = 0; m < N; m++) { const w = T[h + m]; x += g[0][q + m] * w; y += g[1][q + m] * w; } o[0][j] = x; o[1][j] = y; }
      return o;
    }
  }

  // Nhạc: m4a và video đọc theo khối; mp3, wav để hệ thống giải một lượt
  async function nhac(blob) {
    try { const m = await VMP4.open(blob); if (m.audio) { const A = new Tieng(VMP4.reader(blob), m.audio); await A.init(); await A.read(0, .1); return A; } } catch {}
    let b; try { b = await new OfflineAudioContext(2, RATE, RATE).decodeAudioData(await blob.arrayBuffer()); } catch { throw bad("audio"); }
    const c = [0, 1].map(i => { const x = b.getChannelData(Math.min(i, b.numberOfChannels - 1)), o = new Int16Array(x.length); for (let j = 0; j < o.length; j++) o[j] = Math.max(-1, Math.min(1, x[j])) * 32767; return o; });
    return { dur: b.duration, async read(s0, s1) { const n = Math.max(0, Math.round((s1 - s0) * RATE)), a = Math.round(s0 * RATE); return c.map(x => { const o = new Float32Array(n); for (let j = Math.max(0, -a), e = Math.min(n, x.length - a); j < e; j++) o[j] = x[a + j] / 32767; return o; }); } };
  }
  async function mono(A, rate = 11025) { // tiếng gộp một kênh, tần số thấp, để dò nhịp
    const n = Math.floor(A.dur * rate), o = new Float32Array(n), k = RATE / rate; for (let i = 0; i < n;) { const s = i / rate, [L, R] = await A.read(s, Math.min(A.dur, s + 8) + .01), e = Math.min(n, i + 8 * rate); for (let j = 0; i < e; i++, j++) { const a = Math.floor(j * k), b = Math.min(L.length, Math.floor((j + 1) * k)); let x = 0; for (let q = a; q < b; q++) x += L[q] + R[q]; o[i] = b > a ? x / (b - a) / 2 : 0; } }
    return o;
  }

  // Bộ nén đứng thì không chờ mãi: bấm Huỷ lúc nào cũng dừng được, quá 20 giây không ra hình thì báo lỗi
  function canh(q, chk) { // q.t = lúc ra hình gần nhất
    const lau = t0 => { chk(); if (performance.now() - Math.max(q.t, t0) > 2e4) throw bad("enc", "stall"); };
    return { async het(E, k) { const t0 = performance.now(); while (E.encodeQueueSize > k) { lau(t0); await zz(2); } }, async xong(E) { const t0 = performance.now(); let ok = 0, e1 = null; E.flush().then(() => { ok = 1; }, e => { e1 = e || Error("flush"); }); while (!ok) { lau(t0); if (e1) throw bad("enc", String(e1.message || e1)); await zz(8); } } };
  }

  // Ghi MP4: hình lấy từ canvas o.frame(i), tiếng từ o.mix.read(số mẫu)
  const lv = (w, h, f) => { const m = Math.ceil(w / 16) * Math.ceil(h / 16), r = m * f; return m <= 8192 && r <= 245760 ? "28" : m <= 8704 && r <= 522240 ? "2a" : m <= 36864 && r <= 983040 ? "33" : "34"; };
  async function xuat(o) {
    const { w, h, fps, n } = o, vc = { codec: "avc1.6400" + lv(w, h, fps), width: w, height: h, framerate: fps, bitrate: o.rate || Math.round(Math.min(9e7, Math.max(6e6, w * h * Math.min(fps, 60) * .26))), avc: { format: "avc" }, latencyMode: "quality" };
    if (!self.VideoEncoder || !(await VideoEncoder.isConfigSupported(vc).catch(() => ({}))).supported) throw bad("enc", vc.codec);
    let er = null, mix = o.mix; const ac = { codec: "mp4a.40.2", sampleRate: RATE, numberOfChannels: 2, bitrate: 192000 }; if (mix && (!self.AudioEncoder || !(await AudioEncoder.isConfigSupported(ac).catch(() => ({}))).supported)) mix = null;
    const M = new VMP4.Mux({ w, h, fps, audio: mix ? { rate: RATE, ch: 2 } : null }), q = { t: 0 }, E = new VideoEncoder({ output: (c, m) => { q.t = performance.now(); M.v(c, m); }, error: e => er = e }), A = mix && new AudioEncoder({ output: (c, m) => { q.t = performance.now(); if (A.t0 == null) A.t0 = c.timestamp; M.a(c, m); }, error: e => er = e });
    const end = Math.round(n / fps * RATE); let as = 0; const chk = () => { if (er) throw bad("enc", String(er)); if (o.stop && o.stop()) throw bad("stop"); }, cg = canh(q, chk);
    try {
      E.configure(vc); if (A) A.configure(ac);
      for (let i = 0; i < n; i++) {
        const c = await o.frame(i); chk(); const f = new VideoFrame(c, { timestamp: Math.round(i * US / fps), duration: Math.round(US / fps) }); E.encode(f, { keyFrame: i % Math.round(fps) === 0 }); f.close();
        if (A) while (as < end && as < (i + 1) / fps * RATE + 9600) { const m = Math.min(4800, end - as), [L, R] = await mix.read(m), d = new Float32Array(m * 2); d.set(L.subarray(0, m)); d.set(R.subarray(0, m), m); const a = new AudioData({ format: "f32-planar", sampleRate: RATE, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(as / RATE * US), data: d }); A.encode(a); a.close(); as += m; }
        await cg.het(E, 4); if (o.on && !(i & 3)) o.on(i / n);
      }
      await cg.xong(E); if (A) await cg.xong(A); chk(); return M.end(mix ? { priming: o.prime == null ? 2112 : o.prime } : {});
    } finally { for (const x of [E, A]) try { x && x.state !== "closed" && x.close(); } catch {} }
  }
  return { RATE, open, Hinh, Tieng, nhac, mono, xuat, bad, canh };
})();
if (typeof module !== "undefined") module.exports = VDOC;
