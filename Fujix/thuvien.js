"use strict";
// Thư viện ảnh Fujix: lưu IndexedDB `fujix` bản 1 kho `f`, hàng đợi ghi một luồng, chuyển dữ liệu bản cũ, chống lẫn khi đổi ảnh nhanh.
const TV = (() => {
  const DB_NAME = "fujix", DB_VER = 1, STORE = "f", THUMB_MAX = 420, THUMB_Q = 0.8, DEBOUNCE_MS = 700;
  const FULL_MSG = "Bộ nhớ đầy, chưa lưu được vào thư viện";

  let lib = [];
  let curId = null, moId = null;      // moId: ảnh đang được mở dở
  let wq = Promise.resolve();
  let saveTimer = 0;
  let openTok = 0;
  let persisted = false;
  let openingFromTV = false;
  let bypassSave = false;
  let live = null, liveGen = -1, openSeq = 0;      // ảnh thật sự đang nằm trong màn chỉnh: chỉ lưu khi đúng ảnh này
  const isLive = () => !!live && live === curId && liveGen === getGen() && !openingFromTV && typeof S !== "undefined" && !!S;
  const listeners = new Set();

  const getGen = () => (typeof gen !== "undefined" ? gen : 0);
  const clone = o => (o == null ? o : JSON.parse(JSON.stringify(o)));
  const makeFresh = () => (typeof fresh === "function" ? fresh() : {
    look: "", str: 1, er: 0,
    u: { exposure: 0, contrast: 0, highlights: 0, shadows: 0, whites: 0, blacks: 0, temp: 0, tint: 0, vibrance: 0, saturation: 0, clarity: 0, texture: 0, dehaze: 0, fade: 0, glow: 0, grain: 0, vignette: 0, sharpen: 0, noise: 0, mono: 0, gradeBalance: 0, hsl: Array.from({ length: 8 }, () => [0, 0, 0]), gs: [0, 0], gm: [0, 0], gh: [0, 0] },
    c: { r: 0, rot: 0, flip: 0, ang: 0, x: 0, y: 0 },
  });
  const say = msg => { try { if (typeof toast === "function") toast(msg); } catch {} };

  function storeGet(k, d) {
    if (typeof store !== "undefined" && store && typeof store.get === "function") return store.get(k, d);
    try {
      if (typeof localStorage !== "undefined") {
        const v = localStorage.getItem("fujix." + k);
        return v == null ? d : JSON.parse(v);
      }
    } catch {}
    return d;
  }

  function storeSet(k, v) {
    if (typeof store !== "undefined" && store && typeof store.set === "function") { store.set(k, v); return; }
    try {
      if (typeof localStorage !== "undefined") localStorage.setItem("fujix." + k, JSON.stringify(v));
    } catch {}
  }

  // ——— Mã định danh, trạng thái chỉnh sửa, ngày chụp EXIF ———
  /// Mã ảnh theo nội dung: iPhone đổi ngày sửa mỗi lần chọn nên không dùng ngày, chọn lại cùng ảnh là mở đúng bản đang chỉnh.
  async function idOf(file) {
    const n = file?.size || 0, a = [...String(file?.name || "").toLowerCase()].map(c => c.charCodeAt(0)); let h1 = 0x811c9dc5, h2 = 0x9e3779b9;
    const mix = c => { h1 = Math.imul(h1 ^ c, 0x01000193); h2 = Math.imul(h2 ^ c, 0x85ebca6b) ^ (h2 >>> 13); }; a.forEach(mix); for (let k = n; k > 0; k = Math.floor(k / 256)) mix(k & 255);
    try { for (const p of [0, n >> 1, Math.max(0, n - 4096)]) for (const c of new Uint8Array(await file.slice(p, p + 4096).arrayBuffer())) mix(c); } catch { }
    return ((h1 >>> 0).toString(36) + (h2 >>> 0).toString(36)).padStart(10, "0");
  }

  function isEdited(s) {
    if (!s || typeof s !== "object") return false;
    if ((s.er || 0) > 0) return true;
    if (typeof fresh === "function") return JSON.stringify(s) !== JSON.stringify(fresh());
    if (s.look) return true;
    if (s.c && (s.c.r || s.c.rot || s.c.flip || s.c.ang || s.c.p || s.c.x || s.c.y)) return true;
    if (s.u) {
      for (const k in s.u) {
        const v = s.u[k];
        if (typeof v === "number" && v !== 0) return true;
        if (Array.isArray(v) && v.flat(2).some(x => x !== 0)) return true;
        if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) return true;
      }
    }
    return false;
  }

  function parseExifInfo(u8) {
    const out = { d: null, ori: 1 };
    if (!u8 || u8.byteLength < 12) return out;
    try {
      const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      let t = -1;
      if (v.getUint16(0) === 0xFFD8) {
        for (let p = 2; p + 4 < v.byteLength;) {
          const m = v.getUint16(p), n = v.getUint16(p + 2);
          if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) break;
          if (m === 0xFFE1 && p + 10 <= v.byteLength && v.getUint32(p + 4) === 0x45786966) { t = p + 10; break; }
          p += 2 + n;
        }
      } else if (v.getUint16(0) === 0xFFE1 && v.getUint32(4) === 0x45786966) {
        t = 10;
      } else if (v.getUint16(0) === 0x4949 || v.getUint16(0) === 0x4D4D) {
        t = 0;
      }
      if (t < 0 || t + 8 > v.byteLength) return out;
      const le = v.getUint16(t) === 0x4949;
      const u16 = p => (p + 2 <= v.byteLength ? v.getUint16(p, le) : 0);
      const u32 = p => (p + 4 <= v.byteLength ? v.getUint32(p, le) : 0);
      const sz = [0, 1, 1, 2, 4, 8, 1, 1, 2, 4, 8];
      const visited = new Set();
      const walk = ifd => {
        if (ifd < t || ifd + 2 > v.byteLength || visited.has(ifd)) return;
        visited.add(ifd);
        const cnt = u16(ifd);
        for (let i = 0; i < cnt; i++) {
          const e = ifd + 2 + i * 12;
          if (e + 12 > v.byteLength) break;
          const tag = u16(e), typ = u16(e + 2), n = u32(e + 4);
          const bytes = (sz[typ] || 1) * n;
          const q = bytes > 4 ? t + u32(e + 8) : e + 8;
          if (tag === 0x8769) {
            walk(t + u32(e + 8));
          } else if (tag === 0x0112 && out.ori === 1) {
            out.ori = u16(q) || 1;
          } else if (tag === 0x9003 && q >= 0 && q + n <= v.byteLength) {
            let s = "";
            for (let j = 0; j < n; j++) {
              const ch = v.getUint8(q + j);
              if (!ch) break;
              s += String.fromCharCode(ch);
            }
            const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s.trim());
            if (m) {
              const ms = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
              if (Number.isFinite(ms) && +m[1] >= 1970) out.d = ms;
            }
          }
        }
      };
      walk(t + u32(t + 4));
    } catch {}
    return out;
  }

  function parseExifDate(u8) {
    return parseExifInfo(u8).d;
  }

  async function readHeaderU8(blob, maxBytes = 262144) {
    try {
      if (!blob) return null;
      const part = typeof blob.slice === "function" ? blob.slice(0, maxBytes) : blob;
      if (typeof part.arrayBuffer === "function") return new Uint8Array(await part.arrayBuffer());
    } catch {}
    return null;
  }

  function jpegSize(u8) {
    if (!u8 || u8.length < 4 || u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
    for (let p = 2; p + 4 < u8.length;) {
      while (p < u8.length && u8[p] === 0xFF) p++;
      if (p >= u8.length) break;
      const m = u8[p++];
      if (m === 0xD9 || m === 0xDA) break;
      if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) continue;
      if (p + 2 > u8.length) break;
      const len = (u8[p] << 8) | u8[p + 1];
      if (len < 2 || p + len > u8.length) break;
      if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC && p + 7 < u8.length) {
        const h = (u8[p + 3] << 8) | u8[p + 4];
        const w = (u8[p + 5] << 8) | u8[p + 6];
        if (w > 0 && h > 0) return [w, h];
      }
      p += len;
    }
    return null;
  }

  // ——— IndexedDB (fujix v1, store f) + hàng đợi ghi một luồng ———
  const dbOp = (op, val, key) => db(op === "delete" ? "del" : op, val, key);

  function enqueue(fn) {
    const p = wq.then(() => fn());
    wq = p.catch(() => {});
    return p;
  }

  function sortLib(arr) {
    return arr.slice().sort((a, b) => ((b.d || 0) - (a.d || 0)) || ((b.t || 0) - (a.t || 0)));
  }

  function _emit() {
    for (const cb of [...listeners]) {
      try { cb(); } catch (e) { console.error(e); }
    }
  }

  function onChange(cb) {
    if (typeof cb === "function") listeners.add(cb);
    return () => listeners.delete(cb);
  }

  // ——— Tạo ảnh nhỏ (cạnh dài 420, JPEG 0.8) ———
  function makeCanvas(w, h) {
    if (typeof canvas === "function") return canvas(w, h);
    if (typeof document !== "undefined" && document.createElement) {
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      return c;
    }
    return null;
  }

  function canvasToJpeg(c, q = THUMB_Q) {
    return new Promise(resolve => {
      if (!c || typeof c.toBlob !== "function") return resolve(null);
      try { c.toBlob(b => resolve(b || null), "image/jpeg", q); } catch { resolve(null); }
    });
  }

  function fitThumb(w, h) {
    const m = Math.max(w || 1, h || 1);
    const k = Math.min(1, THUMB_MAX / m);
    return [Math.max(1, Math.round((w || 1) * k)), Math.max(1, Math.round((h || 1) * k))];
  }

  async function makeThumbFromBlob(blob, hintW, hintH) {
    let w = hintW || 0, h = hintH || 0, thumb = null;
    if (typeof createImageBitmap === "function") {
      let bm = null;
      try {
        let opts;
        if (w > 0 && h > 0) {
          const [tw, th] = fitThumb(w, h);
          opts = { resizeWidth: tw, resizeHeight: th };
        } else {
          opts = { resizeWidth: THUMB_MAX };
        }
        try { bm = await createImageBitmap(blob, opts); } catch { bm = await createImageBitmap(blob); }
        const bw = bm?.width || w || 1, bh = bm?.height || h || 1;
        if (!w || !h) { w = bw; h = bh; }
        const [tw, th] = fitThumb(bw, bh);
        const c = makeCanvas(tw, th);
        if (c) {
          const ctx = c.getContext?.("2d");
          if (ctx) {
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(bm, 0, 0, tw, th);
          }
          thumb = await canvasToJpeg(c, THUMB_Q);
          c.width = c.height = 0;
        }
      } catch {
        // rơi xuống nhánh Image nếu trình duyệt/mock không hỗ trợ createImageBitmap cho blob này
      } finally {
        try { bm?.close?.(); } catch {}
      }
      if (thumb) return { thumb, w: w || 1, h: h || 1 };
    }
    if (typeof Image !== "undefined" && typeof URL !== "undefined" && URL.createObjectURL) {
      let url = "";
      try {
        url = URL.createObjectURL(blob);
        const im = new Image();
        im.src = url;
        if (typeof im.decode === "function") await im.decode();
        const iw = im.naturalWidth || im.width || w || 1;
        const ih = im.naturalHeight || im.height || h || 1;
        if (!w || !h) { w = iw; h = ih; }
        const [tw, th] = fitThumb(iw, ih);
        const c = makeCanvas(tw, th);
        if (c) {
          const ctx = c.getContext?.("2d");
          if (ctx) {
            ctx.imageSmoothingQuality = "high";
            ctx.drawImage(im, 0, 0, tw, th);
          }
          thumb = await canvasToJpeg(c, THUMB_Q);
          c.width = c.height = 0;
        }
        im.src = "";
      } catch {} finally {
        if (url) try { URL.revokeObjectURL(url); } catch {}
      }
    }
    return { thumb, w: w || 1, h: h || 1 };
  }

  function snapshotEditorCanvas() {
    let src = null;
    const hasEng = typeof eng !== "undefined" && eng && eng.cv && eng.src && typeof final === "function";
    if (hasEng) {
      const needClean = (typeof cmp !== "undefined" && cmp) || (typeof hold !== "undefined" && hold) || (typeof raf !== "undefined" && raf);
      if (needClean) {
        try { eng.render(final(), { show: false, split: 0, n: 25 }); } catch {}
      }
      if (eng.cv.width > 0 && eng.cv.height > 0) src = eng.cv;
    }
    if (!src && typeof S !== "undefined" && S && S.width > 0 && S.height > 0) src = S;
    if (!src) return null;
    const [tw, th] = fitThumb(src.width, src.height);
    const c = makeCanvas(tw, th);
    if (!c) return null;
    const ctx = c.getContext?.("2d");
    if (ctx) {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(src, 0, 0, tw, th);
    }
    if (hasEng && ((typeof cmp !== "undefined" && cmp) || (typeof hold !== "undefined" && hold))) {
      try { if (typeof draw === "function") draw(); } catch {}
    }
    return c;
  }

  async function serializeCurrentPatches(id, g) {
    if (typeof patches === "undefined" || !Array.isArray(patches) || !patches.length) return [];
    const list = patches.map(q => q.o || q);
    const out = [];
    for (const p of list) {
      if (id !== curId || g !== getGen()) return null;
      if (p.blob && !p.cv) {
        out.push({ x: p.x, y: p.y, w: p.w, h: p.h, sw: p.sw, map: p.map, blob: p.blob });
        continue;
      }
      const blob = p.blob || p.cv && typeof p.cv.toBlob === "function"
        ? p.blob || await new Promise(r => p.cv.toBlob(r))
        : (p.blob || null);
      p.blob = blob;
      if (id !== curId || g !== getGen()) return null;
      out.push({ x: p.x, y: p.y, w: p.w, h: p.h, sw: p.sw, map: p.map, blob });
    }
    return out;
  }

  // ——— Khởi tạo & chuyển dữ liệu bản cũ ———
  let initPromise = null;
  async function toStableBlob(b) {
    if (!b) return b;
    // iOS Safari can throw UnknownError when storing raw <input type=file> File handles in IndexedDB
    if (typeof File !== "undefined" && b instanceof File && typeof b.arrayBuffer === "function") {
      try { return new Blob([await b.arrayBuffer()], { type: b.type || "image/jpeg" }); } catch {}
    }
    return b;
  }

  function init() {
    if (initPromise) return initPromise;
    initPromise = (async () => {
    if (!persisted) {
      persisted = true;
      try {
        if (typeof navigator !== "undefined" && navigator.storage && typeof navigator.storage.persist === "function") {
          navigator.storage.persist().catch(() => {});
        }
      } catch {}
    }
    let savedLib = null;
    try { savedLib = await dbOp("get", 0, "lib"); } catch {}
    const savedCurId = storeGet("curId", null);

    if (Array.isArray(savedLib) && savedLib.length > 0) {
      lib = sortLib(savedLib);
      curId = (savedCurId && lib.some(x => x.id === savedCurId)) ? savedCurId : (lib[0]?.id || null);
      _emit();
      return lib;
    }

    // Bản cũ: tự chuyển `cur` + `store.get("st")` + `er` thành mục đầu tiên, giữ nguyên khoá cũ
    let cur = null;
    try { cur = await dbOp("get", 0, "cur"); } catch {}
    if (cur && cur.blob) {
      const rawSt = storeGet("st", null);
      const stObj = (rawSt && rawSt.u && rawSt.c) ? clone(rawSt) : makeFresh();
      let er = [];
      try { er = (await dbOp("get", 0, "er")) || []; } catch {}
      const name = cur.name || "photo";
      const id = await idOf(Object.assign(new Blob([cur.blob]), { name }));
      const u8 = await readHeaderU8(cur.blob);
      const ex = parseExifInfo(u8);
      let dims = jpegSize(u8);
      if (dims && ex.ori >= 5 && ex.ori <= 8) dims = [dims[1], dims[0]];
      const { thumb, w, h } = await makeThumbFromBlob(cur.blob, dims?.[0], dims?.[1]);
      const now = Date.now();
      const item = {
        id,
        name,
        t: now,
        d: ex.d || cur.blob.lastModified || now,
        w,
        h,
        raw: !!cur.raw,
        ed: isEdited(stObj),
        hv: false,
        k: cur.blob.size || 0,
      };
      try {
        await enqueue(async () => {
          await dbOp("put", cur, "b:" + id);
          if (thumb) await dbOp("put", thumb, "t:" + id);
          await dbOp("put", { st: stObj, er }, "s:" + id);
          lib = [item];
          await dbOp("put", lib, "lib");
        });
        curId = id;
        storeSet("curId", id);
      } catch (e) {
        console.error(e);
        say(FULL_MSG);
      }
      _emit();
      return lib;
    }

    lib = [];
    curId = null;
    _emit();
    return lib;
    })();
    return initPromise;
  }

  // ——— Thêm 1 tệp / nhiều tệp ———
  async function addFile(file, opts = {}) {
    if (!file) return { item: null, existed: false };
    if (initPromise) await initPromise.catch(() => {});
    const id = await idOf(file);
    const existing = lib.find(x => x.id === id);
    if (existing) return { item: existing, existed: true };

    let rj = null;
    if (typeof rafJpeg === "function") {
      try { rj = await rafJpeg(file); } catch {}
    }
    const raw = /\.raf$/i.test(file.name || "") || !!rj;
    let b = rj || await toStableBlob(file);
    let wb = null;
    if (raw && typeof rafGains === "function") {
      try { wb = await rafGains(file); } catch {}
    }
    const u8 = await readHeaderU8(b);
    const ex = parseExifInfo(u8);
    let dims = jpegSize(u8);
    if (dims && ex.ori >= 5 && ex.ori <= 8) dims = [dims[1], dims[0]];
    const { thumb, w, h } = await makeThumbFromBlob(b, dims?.[0], dims?.[1]);
    if (!thumb && (!dims || w <= 1 && h <= 1)) {
      return { item: null, existed: false, unreadable: true };
    }
    const now = Date.now();
    const displayName = file.name || "photo";
    const baseName = displayName.replace(/\.[^.]+$/, "") || "photo";
    const item = {
      id,
      name: displayName,
      t: now,
      d: ex.d || file.lastModified || now,
      w,
      h,
      raw,
      ed: false,
      hv: false,
      k: b.size || file.size || 0,
    };
    const rec = { blob: b, name: baseName, raw: raw ? { wb } : false };
    const initSettings = { st: makeFresh(), er: [] };

    try {
      await enqueue(async () => {
        if (lib.some(x => x.id === id)) return;
        await dbOp("put", rec, "b:" + id);
        if (thumb) await dbOp("put", thumb, "t:" + id);
        await dbOp("put", initSettings, "s:" + id);
        const nextLib = sortLib([item, ...lib]);
        await dbOp("put", nextLib, "lib");
        lib = nextLib;
      });
    } catch (e) {
      console.error(e); don(id);
      if (!opts.silentToast) say(FULL_MSG);
      return { item: null, existed: false, error: e };
    }
    _emit();
    if (raw) drLater(file, id, b, w, h);
    return { item, existed: false };
  }

  /// Ghi dở vì hết chỗ: dọn phần đã ghi, khỏi chiếm kho.
  const don = id => { if (!lib.some(x => x.id === id)) for (const k of ["b:", "t:", "s:"]) dbOp("del", 0, k + id).catch(() => { }); };
  // Dải sáng: còn giữ tệp RAF gốc trong lượt này thì tính bản đồ từ cảm biến, từng tệp một, rồi cất theo mã ảnh
  const drFiles = new Map(); let drQ = Promise.resolve(), drCho = null;
  function drLater(file, id, jpeg, w, h) {
    if (typeof drRun !== "function") return; drFiles.set(id, file);
    drQ = drQ.then(async () => {
      if (!drFiles.has(id) || !lib.some(x => x.id === id)) return;
      const url = URL.createObjectURL(jpeg), im = new Image(); let img; try { im.src = url; await im.decode(); img = drImg(im, im.naturalWidth, im.naturalHeight); } finally { URL.revokeObjectURL(url); im.src = ""; }
      const M = await drRun(file, img); if (M && M.raw && lib.some(x => x.id === id)) { const z = await drPack(M); await enqueue(() => dbOp("put", z, "d:" + id)); }
    }).catch(() => { }).then(() => { drFiles.delete(id); });
  }
  function drPut(g, z) { if (!z) return; if (live && g === liveGen) { const id = live; drFiles.delete(id); enqueue(() => dbOp("put", z, "d:" + id)).catch(() => { }); } else drCho = [g, z]; }

  async function addMany(files, onProgress, signal) {
    if (initPromise) await initPromise.catch(() => {});
    const arr = Array.from(files || []);
    const total = arr.length;
    let added = 0, existed = 0, skipped = 0, unreadable = 0, failed = 0, cancelled = false, toasted = false, full = false;
    const items = [];
    for (let i = 0; i < total; i++) {
      if (signal?.aborted) { cancelled = true; break; }
      try { onProgress?.(i + 1, total); } catch {}
      const res = await addFile(arr[i], { silentToast: toasted });
      if (res.existed) {
        existed++;
        skipped++;
      } else if (res.item) {
        added++;
        items.push(res.item);
      } else {
        skipped++;
        if (res.unreadable) unreadable++;
        if (res.error) {
          failed++;
          toasted = true;
          if (res.error.name === "QuotaExceededError") { full = true; break; }
        }
      }
      if (signal?.aborted) { cancelled = true; break; }
    }
    return { added, existed, skipped, unreadable, failed, items, cancelled, full };
  }

  // ——— Lưu ảnh đang chỉnh (gom 700ms hoặc lưu ngay) ———
  function saveCurrent(immediate = false) {
    if (bypassSave || !isLive()) return Promise.resolve(false);
    if (!immediate) {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => { saveTimer = 0; saveCurrent(true); }, DEBOUNCE_MS);
      return Promise.resolve(true);
    }
    clearTimeout(saveTimer);
    saveTimer = 0;

    const id = curId;
    const g = getGen();
    if (typeof st === "undefined" || !st) return Promise.resolve(false);
    const stSnap = clone(st);
    const thumbCv = snapshotEditorCanvas();

    return (async () => {
      let thumbBlob = null;
      const erSnap = await serializeCurrentPatches(id, g);
      if (erSnap === null || id !== curId || g !== getGen()) return false;

      const edited = isEdited(stSnap);
      try {
        const con = () => id === curId && g === getGen(), co = await enqueue(async () => {      // chỉnh sửa và dấu "đã chỉnh" ghi trước, ảnh nhỏ ghi sau: thoát giữa chừng vẫn còn
          const k = lib.findIndex(x => x.id === id); if (!con() || k < 0) return false;
          await dbOp("put", { st: stSnap, er: erSnap }, "s:" + id);
          if (lib[k].ed !== edited) { const l = lib.slice(); l[k] = { ...l[k], ed: edited }; await dbOp("put", l, "lib"); lib = l; }
          return true;
        });
        if (!co) return false;
        if (thumbCv) {
          thumbBlob = await canvasToJpeg(thumbCv, THUMB_Q); thumbCv.width = thumbCv.height = 0;
          if (thumbBlob) await enqueue(async () => { if (con() && lib.some(x => x.id === id)) await dbOp("put", thumbBlob, "t:" + id); });
        }
        const ok = true;
        if (ok) _emit();
        return ok;
      } catch (e) {
        console.error(e);
        say(FULL_MSG);
        return false;
      }
    })();
  }

  function flush() {
    return saveCurrent(true);
  }

  // ——— Mở một mục từ thư viện vào màn chỉnh ———
  async function open(id) {
    if (!id) return false;
    const myTok = ++openTok; openSeq++; moId = id;
    clearTimeout(saveTimer);
    saveTimer = 0;
    if (initPromise) {
      await initPromise.catch(() => {});
      if (myTok !== openTok) return false;
    }

    if (!bypassSave && curId && curId !== id && typeof st !== "undefined" && st) {
      await saveCurrent(true);
      if (myTok !== openTok) return false;
    }

    let rec = null, saved = null;
    try {
      [rec, saved] = await Promise.all([dbOp("get", 0, "b:" + id), dbOp("get", 0, "s:" + id)]);
    } catch (e) {
      console.error(e);
      say("Không mở được ảnh này");
      return false;
    }
    if (myTok !== openTok) return false;
    if (!lib.some(x => x.id === id)) return false;
    if (!rec || !rec.blob) { say("Không mở được ảnh này"); return false; }

    const stObj = saved?.st ? clone(saved.st) : makeFresh();
    const erArr = Array.isArray(saved?.er) ? saved.er : [];

    try {
      await enqueue(async () => {
        if (myTok !== openTok) return;
        await dbOp("put", rec, "cur");
        await dbOp("put", erArr, "er");
      });
    } catch (e) {
      console.error(e);
      say(FULL_MSG);
    }
    if (myTok !== openTok) return false;

    bypassSave = false;
    curId = id;
    storeSet("curId", id);
    storeSet("st", stObj);

    const item = lib.find(x => x.id === id);
    const fName = (rec.name || item?.name || "photo").replace(/\.raf$/i, "") + ".jpg";      // trong kho là JPEG đã rút từ RAF, mở như JPEG thì mới dùng cân trắng đã nhớ
    const fileObj = typeof File !== "undefined"
      ? new File([rec.blob], fName, { type: rec.blob.type || "image/jpeg" })
      : Object.assign(rec.blob, { name: fName });

    const openFn = origOpenFile || (typeof openFile === "function" ? openFile : null);
    if (openFn) {
      openingFromTV = myTok; const g0 = getGen();
      try {
        const dr = rec.raw ? await dbOp("get", 0, "d:" + id).catch(() => null) : null; api.drSrc = !dr && rec.raw && drFiles.get(id) || null;
        await openFn(fileObj, stObj, dr ? { ...rec.raw, dr } : rec.raw);
      } finally {
        if (openingFromTV === myTok) { openingFromTV = false; api.drSrc = null; }
      }
      if (myTok !== openTok) return false;
      if (getGen() === g0) { curId = live; storeSet("curId", live); if (live && st) storeSet("st", st); return false; }      // tệp hỏng: ảnh cũ vẫn trên màn, vẫn lưu được
      live = id; liveGen = getGen();
    }

    if (typeof api.showGrid === "function") api.showGrid(false);
    _emit();
    return true;
  }

  // ——— Yêu thích & Xoá mục đã chọn ———
  async function toggleFav(ids, forceVal) {
    if (initPromise) await initPromise.catch(() => {});
    const set = new Set(Array.isArray(ids) || ids instanceof Set ? ids : [ids]);
    if (!set.size) return;
    const targets = lib.filter(x => set.has(x.id));
    if (!targets.length) return;
    const nextVal = typeof forceVal === "boolean" ? forceVal : !targets.every(x => x.hv);
    try {
      await enqueue(async () => {
        const nextLib = lib.map(x => (set.has(x.id) ? { ...x, hv: nextVal } : x));
        await dbOp("put", nextLib, "lib");
        lib = nextLib;
      });
      _emit();
    } catch (e) {
      console.error(e);
      say(FULL_MSG);
    }
  }

  async function remove(ids) {
    if (initPromise) await initPromise.catch(() => {});
    const set = new Set(Array.isArray(ids) || ids instanceof Set ? ids : [ids]);
    if (!set.size) return 0;
    let removed = 0, mat = false; if (set.has(moId)) openTok++;
    try {
      await enqueue(async () => {
        const kept = [];
        const gone = [];
        for (const x of lib) {
          if (set.has(x.id)) gone.push(x.id);
          else kept.push(x);
        }
        removed = gone.length;
        if (!removed) return;
        for (const id of gone) {
          await dbOp("del", 0, "b:" + id);
          await dbOp("del", 0, "t:" + id);
          await dbOp("del", 0, "s:" + id);
          await dbOp("del", 0, "d:" + id); drFiles.delete(id);
        }
        await dbOp("put", kept, "lib");
        lib = kept;
        if (!kept.length || (curId && set.has(curId))) {      // ảnh đang mở cũng xoá: bỏ cả bản nhớ, khỏi sống lại khi mở lại trang
          mat = true; curId = live = null; storeSet("curId", null); storeSet("st", null);
          await dbOp("del", 0, "cur"); await dbOp("del", 0, "er");
        }
      });
      if (mat && typeof S !== "undefined" && S) { S = null; gen++; st = fresh(); hist = [fresh()]; hi = 0; drReset(); home(true); btns(); }
      if (removed) _emit();
    } catch (e) {
      removed = 0; console.error(e);
      say(FULL_MSG);
    }
    return removed;
  }

  function getThumb(id) {
    if (!id) return Promise.resolve(null);
    return dbOp("get", 0, "t:" + id).then(b => b || null).catch(() => null);
  }

  // ——— Móc vào các hàm có sẵn của app.js / ui.js ———
  let origOpenFile = null;
  if (typeof openFile === "function") {
    origOpenFile = openFile;
    openFile = async function (file, saved, rawd, own) {
      if (openingFromTV) return origOpenFile.apply(this, arguments);
      if (own) {
        if (!bypassSave && isLive()) await saveCurrent(true);
        bypassSave = true; live = null;
        return origOpenFile.apply(this, arguments);
      }
      if (!file) return;
      say("Đang mở ảnh…");
      if (initPromise) await initPromise.catch(() => {});
      const my = ++openSeq, id = await idOf(file);
      if (my !== openSeq) return;
      if (!bypassSave && curId && typeof st !== "undefined" && st) await saveCurrent(true);
      if (my !== openSeq) return;
      bypassSave = false;
      if (lib.some(x => x.id === id)) {
        const hasBlob = await dbOp("get", 0, "b:" + id).then(r => !!(r && r.blob)).catch(() => false);
        if (my !== openSeq) return;
        if (hasBlob) return open(id);
      }
      const gBefore = getGen();
      await origOpenFile.apply(this, arguments);
      if (my !== openSeq || getGen() === gBefore) return;
      if (typeof api.showGrid === "function") api.showGrid(false);

      const gAfter = getGen();
      live = curId = id; liveGen = gAfter; if (drCho && drCho[0] === gAfter) drPut(...drCho); drCho = null;
      storeSet("curId", id);
      const rawSrc = (typeof srcBlob !== "undefined" && srcBlob) ? srcBlob : file;
      const b = await toStableBlob(rawSrc);
      const isRaw = /\.raf$/i.test(file.name || "") || !!rawd || !!(typeof P !== "undefined" && P?.cam);
      const w = (typeof nat !== "undefined" && nat?.[0]) || (typeof S !== "undefined" && S?.width) || 1;
      const h = (typeof nat !== "undefined" && nat?.[1]) || (typeof S !== "undefined" && S?.height) || 1;
      const exU8 = typeof exif !== "undefined" && exif ? exif : await readHeaderU8(b);
      const d = parseExifDate(exU8) || file.lastModified || Date.now();
      const now = Date.now();
      const stSnap = (typeof st !== "undefined" && st) ? clone(st) : makeFresh();
      const displayName = file.name || (typeof fname !== "undefined" ? fname : "photo");
      const baseName = displayName.replace(/\.[^.]+$/, "") || "photo";
      const item = {
        id,
        name: displayName,
        t: now,
        d,
        w,
        h,
        raw: isRaw,
        ed: isEdited(stSnap),
        hv: false,
        k: b.size || file.size || 0,
      };
      const wb = (typeof P !== "undefined" && P?.shot?.wb) || rawd?.wb || null;
      const rec = { blob: b, name: baseName, raw: isRaw ? { wb } : false };
      let thumbBlob = null;
      const thumbCv = snapshotEditorCanvas();
      if (thumbCv) {
        thumbBlob = await canvasToJpeg(thumbCv, THUMB_Q);
        thumbCv.width = thumbCv.height = 0;
      } else {
        thumbBlob = (await makeThumbFromBlob(b, w, h)).thumb;
      }
      if (id !== curId || gAfter !== getGen()) return;
      try {
        await enqueue(async () => {
          await dbOp("put", rec, "b:" + id);
          if (thumbBlob) await dbOp("put", thumbBlob, "t:" + id);
          if (!lib.some(x => x.id === id)) {
            await dbOp("put", { st: stSnap, er: [] }, "s:" + id);
            const nextLib = sortLib([item, ...lib]);
            await dbOp("put", nextLib, "lib");
            lib = nextLib;
          }
        });
        _emit();
      } catch (e) {
        console.error(e); don(id);
        say(FULL_MSG);
      }
    };
  }

  if (typeof keep === "function") {
    const keep0 = keep;
    keep = function () {
      const r = keep0.apply(this, arguments);
      if (!bypassSave && curId) saveCurrent(false);
      return r;
    };
  }

  if (typeof home === "function") {
    const home0 = home;
    home = function (o) {
      if (o && !bypassSave && curId) flush();
      const r = home0.apply(this, arguments);
      if (typeof api.showGrid === "function") api.showGrid(!!o);
      else if (o) _emit();
      return r;
    };
  }

  if (typeof savePatches === "function") {
    const savePatches0 = savePatches;
    savePatches = async function () {
      const r = await savePatches0.apply(this, arguments);
      if (!bypassSave && curId) await flush();
      return r;
    };
  }

  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && !bypassSave && curId && saveTimer) flush();
    });
  }
  if (typeof addEventListener === "function") {
    addEventListener("pagehide", () => {
      if (!bypassSave && curId && saveTimer) flush();
    });
  }

  const api = {
    idOf,
    isEdited,
    parseExifDate,
    dbOp,
    enqueue,
    list: () => sortLib(lib),
    get curId() { return curId; },
    set curId(v) { curId = v || null; },
    init,
    addFile,
    addMany,
    open,
    saveCurrent,
    flush,
    toggleFav,
    remove,
    getThumb,
    drSrc: null,
    drPut,
    onChange,
    _emit,
    _attachUI(fn) { if (typeof fn === "function") fn(api); },
  };
  return api;
})();

if (typeof module !== "undefined") module.exports = { TV };

// ——— Giao diện lưới ảnh ———
(function () {
  "use strict";
  if (typeof TV === "undefined") return;

  const q = s => (typeof document !== "undefined" ? document.querySelector(s) : null);
  const mk = (t, c, h) => {
    const e = document.createElement(t);
    if (c) e.className = c;
    if (h != null) e.innerHTML = h;
    return e;
  };
  const tr = s => (typeof L === "function" ? L(s) : s);
  const isEn = () => (typeof en !== "undefined" ? en : true);
  const say = s => { if (typeof toast === "function") toast(s); };

  const SVG = {
    sel: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.8-5.2"/></svg>',
    guide: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 014.9 1.1c0 1.7-2.4 2.1-2.4 3.7"/><circle cx="12" cy="17.2" r=".7" fill="currentColor" stroke="none"/></svg>',
    usb: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="12.5" rx="2.5"/><path d="M8 7l1.5-2.5h5L16 7"/><circle cx="12" cy="13" r="3.2"/></svg>',
    plus: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    ed: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.2-4.2L16.4 4.6a2 2 0 012.8 2.8L8 18.6z"/><path d="M14.2 6.8l3 3"/></svg>',
    fmt: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7.5 15V9h2.2a1.6 1.6 0 010 3.2H7.5m2.3 0L11.5 15m3-6h2.2v4.3a1.7 1.7 0 01-3.4 0"/></svg>',
    trash: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M7 7l1 12a1.5 1.5 0 001.5 1.5h5A1.5 1.5 0 0016 19l1-12"/></svg>',
    heart: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S4 15 4 9.2A4.2 4.2 0 0112 7.5a4.2 4.2 0 018 1.7C20 15 12 20 12 20z"/></svg>',
    dir: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 7.5a2 2 0 012-2h4.2l1.8 2h7a2 2 0 012 2v7.5a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/></svg>',
  };

  const MONTHS_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const ACCEPT_ALL = "image/*,.raf,video/*,.mov,.mp4,.m4v";
  const ACCEPT_IMG = "image/*,.raf";
  const ACCEPT_RAW = ".raf,.RAF";
  const PHOTO_EXT = /\.(jpe?g|png|webp|heic|heif|hif|avif|gif|bmp|raf)$/i;
  const readPref = (k, def) => {
    try {
      if (typeof store !== "undefined" && store && typeof store.get === "function") return store.get(k, def);
      if (typeof localStorage !== "undefined") {
        const v = localStorage.getItem("fujix." + k);
        return v == null ? def : JSON.parse(v);
      }
    } catch {}
    return def;
  };
  const writePref = (k, v) => {
    try {
      if (typeof store !== "undefined" && store && typeof store.set === "function") store.set(k, v);
      else if (typeof localStorage !== "undefined") localStorage.setItem("fujix." + k, JSON.stringify(v));
    } catch {}
  };

  let root = null;
  let scrollEl = null;
  let fileInput = null;
  let dirInput = null;
  let rawOnly = !!readPref("rawOnly", false);
  let showFmt = readPref("showFmt", true) !== false;
  let filter = rawOnly ? "raw" : "all"; // "all" | "raw" | "jpg" | "rj" | "ed" | "hv"
  let selectMode = false;
  const selected = new Set();
  let gridVisible = true;
  let rgen = 0;
  let thumbIO = null;
  const activeUrls = new Map(); // tileEl -> objectURL
  let importCtrl = null;
  let progState = null; // { done, total } | null

  function stemOf(name) {
    return String(name || "").replace(/\.[^.]+$/, "").toLowerCase();
  }

  function pairKeyOfFile(f) {
    const rel = String(f?.webkitRelativePath || "");
    const dir = rel.includes("/") ? rel.slice(0, rel.lastIndexOf("/")).toLowerCase() + "/" : "";
    return dir + stemOf(f?.name || "");
  }

  function isPhotoCandidate(f) {
    if (!f) return false;
    const n = String(f.name || "");
    if (!n || n.startsWith(".")) return false;
    if (typeof VD !== "undefined" && VD.is && VD.is(f)) return false;
    return PHOTO_EXT.test(n) || /^image\//i.test(f.type || "");
  }

  function buildFmtMap(all) {
    const byStem = new Map();
    for (const x of all) {
      const k = stemOf(x.name);
      if (!k) continue;
      let s = byStem.get(k);
      if (!s) byStem.set(k, s = { r: false, j: false });
      if (x.raw) s.r = true; else s.j = true;
    }
    const out = new Map();
    for (const x of all) {
      const s = byStem.get(stemOf(x.name));
      out.set(x.id, s && s.r && s.j ? "rj" : x.raw ? "raw" : "jpg");
    }
    return out;
  }

  async function isRafFile(f) {
    if (!f) return false;
    if (/\.raf$/i.test(f.name || "")) return true;
    if (/fuji.*raf/i.test(f.type || "")) return true;
    try {
      if (typeof f.slice === "function" && f.size >= 16) {
        const u = new Uint8Array(await f.slice(0, 8).arrayBuffer());
        let m = "";
        for (let i = 0; i < u.length; i++) m += String.fromCharCode(u[i]);
        if (m === "FUJIFILM") return true;
      }
    } catch {}
    return false;
  }

  function groupPickedFiles(files, rafFlags) {
    const byKey = new Map();
    const extras = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const raw = !!rafFlags[i];
      const k = pairKeyOfFile(f);
      if (!k) {
        extras.push({ key: "x:" + i, name: f.name || "photo", raw: raw ? f : null, jpg: raw ? null : f, fmt: raw ? "raw" : "jpg", mtime: f.lastModified || 0, mode: "" });
        continue;
      }
      let e = byKey.get(k);
      if (!e) {
        e = { key: k, name: f.name || "photo", raw: null, jpg: null, fmt: "jpg", mtime: f.lastModified || 0, mode: "" };
        byKey.set(k, e);
      }
      if (raw && !e.raw) e.raw = f;
      else if (!raw && !e.jpg) e.jpg = f;
      else {
        extras.push({ key: k + "#" + i, name: f.name || "photo", raw: raw ? f : null, jpg: raw ? null : f, fmt: raw ? "raw" : "jpg", mtime: f.lastModified || 0, mode: "" });
        continue;
      }
      if ((f.lastModified || 0) > e.mtime) e.mtime = f.lastModified || 0;
    }
    const list = [...byKey.values(), ...extras];
    for (const e of list) {
      e.fmt = e.raw && e.jpg ? "rj" : e.raw ? "raw" : "jpg";
      e.name = (e.raw || e.jpg)?.name || e.name;
    }
    list.sort((a, b) => (b.mtime - a.mtime) || b.name.localeCompare(a.name));
    return list;
  }

  function syncRawUI() {
    const f = q("#file"), tvf = q("#tvfile"), bf = q("#bfile");
    if (f) f.accept = rawOnly ? ACCEPT_RAW : ACCEPT_ALL;
    if (tvf) tvf.accept = rawOnly ? ACCEPT_RAW : ACCEPT_ALL;
    if (bf) bf.accept = rawOnly ? ACCEPT_RAW : ACCEPT_IMG;
    const sw1 = q("#rawsw"), sw2 = q("#mrawsw");
    if (sw1) sw1.checked = rawOnly;
    if (sw2) sw2.checked = rawOnly;
  }

  function setRawOnly(on, fromChip) {
    rawOnly = !!on;
    writePref("rawOnly", rawOnly);
    syncRawUI();
    if (!fromChip) {
      if (rawOnly) filter = "raw";
      else if (filter === "raw") filter = "all";
      if (gridVisible && TV.list().length) render();
    }
  }

  function setShowFmt(on) {
    showFmt = !!on;
    writePref("showFmt", showFmt);
    if (gridVisible && TV.list().length) render();
  }

  function dayKey(ms) {
    const dt = new Date(ms || 0);
    return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") + "-" + String(dt.getDate()).padStart(2, "0");
  }

  function dayLabel(ms) {
    const dt = new Date(ms || 0);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const target = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime();
    const diff = Math.round((today - target) / 86400000);
    if (diff === 0) return tr("Hôm nay");
    if (diff === 1) return tr("Hôm qua");
    const sameYear = dt.getFullYear() === now.getFullYear();
    if (isEn()) {
      return MONTHS_EN[dt.getMonth()] + " " + dt.getDate() + (sameYear ? "" : ", " + dt.getFullYear());
    }
    return dt.getDate() + " thg " + (dt.getMonth() + 1) + (sameYear ? "" : ", " + dt.getFullYear());
  }

  function revokeTile(tile) {
    const u = activeUrls.get(tile);
    if (u) {
      try { URL.revokeObjectURL(u); } catch { }
      activeUrls.delete(tile);
    }
    const img = tile && tile._tvImg;
    if (img) img.removeAttribute("src");
  }

  function revokeAll() {
    if (thumbIO) {
      try { thumbIO.disconnect(); } catch { }
      thumbIO = null;
    }
    for (const [tile, u] of activeUrls) {
      try { URL.revokeObjectURL(u); } catch { }
      if (tile && tile._tvImg) tile._tvImg.removeAttribute("src");
    }
    activeUrls.clear();
  }

  async function loadThumb(tile, id, g) {
    if (!gridVisible || g !== rgen || activeUrls.has(tile)) return;
    if (tile._tvLoading) return;
    tile._tvLoading = true;
    try {
      const blob = await TV.getThumb(id);
      if (!blob || !gridVisible || g !== rgen || !tile.isConnected) return;
      if (tile._tvVisible === false) return;
      const u = URL.createObjectURL(blob);
      activeUrls.set(tile, u);
      if (tile._tvImg) tile._tvImg.src = u;
    } catch {
      // ignore thumbnail load error
    } finally {
      tile._tvLoading = false;
    }
  }

  function ensureIO(g) {
    if (typeof IntersectionObserver === "undefined") return null;
    if (thumbIO) {
      try { thumbIO.disconnect(); } catch { }
    }
    thumbIO = new IntersectionObserver(entries => {
      if (!gridVisible || g !== rgen) return;
      for (const entry of entries) {
        const tile = entry.target;
        const id = tile.dataset ? tile.dataset.id : tile._tvId;
        if (entry.isIntersecting) {
          tile._tvVisible = true;
          loadThumb(tile, id, g);
        } else {
          tile._tvVisible = false;
          revokeTile(tile);
        }
      }
    }, { root: scrollEl, rootMargin: "300px 0px" });
    return thumbIO;
  }

  function ensureMount() {
    if (typeof document === "undefined") return null;
    const empty = q("#empty");
    if (!empty) return null;
    if (!root || !root.isConnected) {
      root = q("#tv");
      if (!root) {
        root = mk("div");
        root.id = "tv";
        root.hidden = true;
        empty.append(root);
      }
    }
    if (!fileInput || !fileInput.isConnected) {
      fileInput = q("#tvfile");
      if (!fileInput) {
        fileInput = document.createElement("input");
        fileInput.type = "file";
        fileInput.id = "tvfile";
        fileInput.accept = rawOnly ? ACCEPT_RAW : ACCEPT_ALL;
        fileInput.multiple = true;
        fileInput.hidden = true;
        document.body.append(fileInput);
      }
      fileInput.onchange = onPickFiles;
    }
    if (!dirInput || !dirInput.isConnected) {
      dirInput = q("#dirfile");
      if (!dirInput) {
        dirInput = document.createElement("input");
        dirInput.type = "file";
        dirInput.id = "dirfile";
        dirInput.multiple = true;
        dirInput.setAttribute("webkitdirectory", "");
        dirInput.setAttribute("directory", "");
        dirInput.hidden = true;
        document.body.append(dirInput);
      }
      dirInput.onchange = onPickDir;
    }
    return empty;
  }

  function openDirPicker() {
    ensureMount();
    if (typeof menu === "function") menu(false);
    if (dirInput) {
      if (typeof openPicker === "function") openPicker(dirInput);
      else dirInput.click();
    }
  }

  function openImportSheet(entries, opts = {}) {
    if (!entries || !entries.length) return;
    if (typeof pop !== "function") {
      const flat = [];
      for (const e of entries) {
        if (e.raw) flat.push(e.raw);
        if (e.jpg) flat.push(e.jpg);
      }
      return importFiles(flat, { skipChooser: true, bypassRawFilter: true });
    }

    const fromDir = !!opts.fromDir;
    const hasRJ = entries.some(e => e.fmt === "rj");
    let filt = fromDir && rawOnly ? "raw" : "all";
    let lastRjMode = rawOnly ? "raw" : "both";

    for (const e of entries) {
      if (fromDir) {
        e.mode = "";
      } else {
        if (e.fmt === "rj") e.mode = rawOnly ? "raw" : "both";
        else e.mode = e.fmt;
      }
    }

    const tvByName = new Map();
    for (const x of TV.list()) {
      const k = String(x.name || "").toLowerCase();
      if (!tvByName.has(k) || x.ed) tvByName.set(k, x);
    }
    const entryLibState = e => {
      const r = e.raw ? tvByName.get(String(e.raw.name || "").toLowerCase()) : null;
      const j = e.jpg ? tvByName.get(String(e.jpg.name || "").toLowerCase()) : null;
      return { added: !!(r || j), edited: !!(r?.ed || j?.ed) };
    };

    const previewUrls = new Map();
    let io = null;
    let alive = true;
    let rafActive = 0;
    const rafQueue = [];

    const revokeEntry = e => {
      const u = previewUrls.get(e);
      if (u) {
        try { URL.revokeObjectURL(u); } catch {}
        previewUrls.delete(e);
      }
      if (e._img) e._img.removeAttribute("src");
    };

    const pumpRaf = () => {
      while (alive && rafActive < 2 && rafQueue.length) {
        const job = rafQueue.shift();
        if (!job || !job.e._vis || previewUrls.has(job.e)) {
          if (job?.e) job.e._rafLoading = false;
          continue;
        }
        rafActive++;
        (async () => {
          try {
            const b = typeof rafJpeg === "function" ? await rafJpeg(job.e.raw) : null;
            if (!alive || !job.e._vis || !b || previewUrls.has(job.e)) return;
            const u = URL.createObjectURL(b);
            previewUrls.set(job.e, u);
            if (job.e._img) job.e._img.src = u;
          } catch {}
          finally {
            job.e._rafLoading = false;
            rafActive--;
            pumpRaf();
          }
        })();
      }
    };

    const loadPreview = e => {
      if (!alive || previewUrls.has(e)) return;
      if (e.jpg) {
        try {
          const u = URL.createObjectURL(e.jpg);
          previewUrls.set(e, u);
          if (e._img) e._img.src = u;
        } catch {}
      } else if (e.raw && !e._rafLoading) {
        e._rafLoading = true;
        rafQueue.push({ e });
        pumpRaf();
      }
    };

    const cleanup = () => {
      alive = false;
      rafQueue.length = 0;
      if (io) { try { io.disconnect(); } catch {} io = null; }
      for (const [, u] of previewUrls) { try { URL.revokeObjectURL(u); } catch {} }
      previewUrls.clear();
    };

    let sheetU = null;
    let dlg = null;
    const foot = mk("div", "uf tv-pick-foot");
    const statusEl = mk("small");
    statusEl.setAttribute("role", "status");
    const toggleAllBtn = mk("button", "big sec");
    toggleAllBtn.type = "button";
    const goBtn = mk("button", "big");
    goBtn.type = "button";
    foot.append(statusEl, toggleAllBtn, goBtn);

    pop(fromDir ? "Chọn thư mục / thẻ nhớ" : "Chọn ảnh RAW+JPG", u => {
      sheetU = u;
      u.classList.add("mcu");

      const bar = mk("div", "up-bar");
      const rjBar = hasRJ ? mk("div", "up-rjbar") : null;
      const grid = mk("div", "upg");
      u.append(bar);
      if (rjBar) u.append(rjBar);
      u.append(grid);

      const isVisible = e => {
        if (filt === "raw") return !!e.raw;
        if (filt === "jpg") return !!e.jpg;
        if (filt === "rj") return e.fmt === "rj";
        return true;
      };

      const selectedFiles = () => {
        const out = [];
        let nRaw = 0, nJpg = 0;
        for (const e of entries) {
          if (!e.mode) continue;
          if ((e.mode === "raw" || e.mode === "both") && e.raw) { out.push(e.raw); nRaw++; }
          if ((e.mode === "jpg" || e.mode === "both") && e.jpg) { out.push(e.jpg); nJpg++; }
        }
        return { files: out, nRaw, nJpg };
      };

      const updateFooter = () => {
        const { files: chosen, nRaw, nJpg } = selectedFiles();
        const vis = entries.filter(isVisible);
        const allVisOn = vis.length > 0 && vis.every(e => !!e.mode);
        toggleAllBtn.textContent = tr(allVisOn ? "Bỏ chọn hết" : "Chọn hết");
        toggleAllBtn.disabled = !vis.length;
        const n = chosen.length;
        goBtn.disabled = n === 0;
        goBtn.textContent = n === 1 ? `${tr("Mở")} (1)` : `${tr("Nhập")}${n ? " (" + n + ")" : ""}`;
        if (!n) statusEl.textContent = tr("Chạm ảnh để chọn");
        else {
          const parts = [];
          if (nRaw) parts.push(`${nRaw} RAW`);
          if (nJpg) parts.push(`${nJpg} JPG`);
          const unit = isEn() ? (n === 1 ? "photo" : "photos") : tr("ảnh");
          statusEl.textContent = `${n} ${unit}${parts.length ? " · " + parts.join(" · ") : ""}`;
        }
      };

      const syncCard = e => {
        if (!e._el) return;
        e._el.hidden = !isVisible(e);
        e._el.classList.toggle("on", !!e.mode);
        if (e._hit) e._hit.setAttribute("aria-pressed", String(!!e.mode));
        if (e._fmtEl) e._fmtEl.hidden = !showFmt;
        if (e._segs) {
          e._segs.raw.className = e.mode === "raw" ? "on-raw" : "";
          e._segs.jpg.className = e.mode === "jpg" ? "on-jpg" : "";
          e._segs.both.className = e.mode === "both" ? "on-both" : "";
          e._segs.raw.setAttribute("aria-pressed", String(e.mode === "raw"));
          e._segs.jpg.setAttribute("aria-pressed", String(e.mode === "jpg"));
          e._segs.both.setAttribute("aria-pressed", String(e.mode === "both"));
        }
      };

      const drawBars = () => {
        bar.innerHTML = "";
        const FILTS = [["all", tr("Tất cả")], ["raw", "RAW"], ["jpg", "JPG"], ["rj", "R+J"]];
        for (const [k, label] of FILTS) {
          const b = mk("button", "chip" + (filt === k ? " on" : ""));
          b.type = "button";
          b.textContent = label;
          b.setAttribute("aria-pressed", String(filt === k));
          b.onclick = () => {
            if (filt === k) return;
            filt = k;
            drawBars();
            for (const e of entries) syncCard(e);
            updateFooter();
          };
          bar.append(b);
        }
        const ft = mk("button", "chip up-ftog" + (showFmt ? " on" : ""));
        ft.type = "button";
        ft.textContent = "R/J";
        ft.setAttribute("aria-label", tr("Hiện nhãn RAW / JPG / R+J"));
        ft.setAttribute("aria-pressed", String(showFmt));
        ft.onclick = () => {
          setShowFmt(!showFmt);
          drawBars();
          for (const e of entries) syncCard(e);
        };
        bar.append(ft);

        if (rjBar) {
          rjBar.innerHTML = "";
          const lb = mk("b");
          lb.textContent = tr("Cặp R+J:");
          rjBar.append(lb);
          const visRj = entries.filter(e => e.fmt === "rj" && isVisible(e));
          const allMode = m => visRj.length > 0 && visRj.every(e => e.mode === m);
          for (const [m, label] of [["raw", "RAW"], ["jpg", "JPG"], ["both", tr("Cả 2")]]) {
            const b = mk("button", "chip" + (allMode(m) ? " on" : ""));
            b.type = "button";
            b.textContent = label;
            b.onclick = () => {
              lastRjMode = m;
              for (const e of entries) {
                if (e.fmt === "rj" && isVisible(e)) {
                  e.mode = m;
                  syncCard(e);
                }
              }
              drawBars();
              updateFooter();
            };
            rjBar.append(b);
          }
        }
      };

      if (typeof IntersectionObserver !== "undefined") {
        io = new IntersectionObserver(list => {
          for (const it of list) {
            const e = it.target._entry;
            if (!e) continue;
            if (it.isIntersecting) {
              e._vis = true;
              loadPreview(e);
            } else {
              e._vis = false;
              revokeEntry(e);
            }
          }
        }, { root: u, rootMargin: "300px 0px" });
      }

      for (const e of entries) {
        const card = mk("div", "upc" + (e.fmt === "rj" ? " has-seg" : ""));
        card._entry = e;
        const hit = mk("button", "upc-hit");
        hit.type = "button";
        hit.setAttribute("aria-label", e.name);
        const img = document.createElement("img");
        img.alt = "";
        img.decoding = "async";
        const fmtEl = mk("span", "up-fmt f-" + e.fmt, e.fmt === "rj" ? "R+J" : e.fmt === "raw" ? "RAW" : "JPG");
        const stLib = entryLibState(e);
        hit.append(img, fmtEl);
        if (stLib.added) {
          const addEl = mk("span", "up-added", "✓");
          addEl.setAttribute("aria-label", tr("Đã thêm vào Fujix"));
          hit.append(addEl);
        }
        if (stLib.edited) hit.append(mk("span", "up-ed", SVG.ed));
        hit.onclick = () => {
          if (e.fmt === "rj") e.mode = e.mode ? "" : (filt === "raw" ? "raw" : filt === "jpg" ? "jpg" : lastRjMode);
          else e.mode = e.mode ? "" : e.fmt;
          syncCard(e);
          if (rjBar) drawBars();
          updateFooter();
        };
        card.append(hit);

        if (e.fmt === "rj") {
          const seg = mk("div", "rj-seg");
          seg.setAttribute("role", "group");
          seg.setAttribute("aria-label", tr("Chọn bản RAW hoặc JPG"));
          const bRaw = mk("button", "", "RAW");
          const bJpg = mk("button", "", "JPG");
          const bBoth = mk("button", "", "R+J");
          bRaw.type = bJpg.type = bBoth.type = "button";
          bRaw.onclick = () => { e.mode = e.mode === "raw" ? "" : "raw"; syncCard(e); if (rjBar) drawBars(); updateFooter(); };
          bJpg.onclick = () => { e.mode = e.mode === "jpg" ? "" : "jpg"; syncCard(e); if (rjBar) drawBars(); updateFooter(); };
          bBoth.onclick = () => { e.mode = e.mode === "both" ? "" : "both"; syncCard(e); if (rjBar) drawBars(); updateFooter(); };
          seg.append(bRaw, bJpg, bBoth);
          card.append(seg);
          e._segs = { raw: bRaw, jpg: bJpg, both: bBoth };
        }

        e._el = card;
        e._hit = hit;
        e._img = img;
        e._fmtEl = fmtEl;
        syncCard(e);
        grid.append(card);
        if (io) io.observe(card);
        else { e._vis = true; loadPreview(e); }
      }

      toggleAllBtn.onclick = () => {
        const vis = entries.filter(isVisible);
        const allVisOn = vis.length > 0 && vis.every(e => !!e.mode);
        for (const e of vis) {
          if (allVisOn) e.mode = "";
          else if (e.fmt === "rj") e.mode = filt === "raw" ? "raw" : filt === "jpg" ? "jpg" : lastRjMode;
          else e.mode = e.fmt;
          syncCard(e);
        }
        if (rjBar) drawBars();
        updateFooter();
      };

      goBtn.onclick = () => {
        const { files: chosen } = selectedFiles();
        if (!chosen.length) return;
        dlg?.remove();
        importFiles(chosen, { skipChooser: true, bypassRawFilter: true });
      };

      drawBars();
      updateFooter();
    });

    if (sheetU) {
      sheetU.closest("section")?.append(foot);
      dlg = sheetU.closest(".dlg");
      if (dlg) {
        const origRemove = dlg.remove.bind(dlg);
        dlg.remove = () => { cleanup(); origRemove(); };
      }
    }
  }

  async function importFiles(rawFiles, opts = {}) {
    let files = Array.from(rawFiles || []);
    if (!files.length) return;
    if (typeof VD !== "undefined" && !rawOnly && !opts.bypassRawFilter && files.every(VD.is)) return VD.open(files);
    let rawFallback = false;
    if (rawOnly && !opts.bypassRawFilter) {
      const checks = await Promise.all(files.map(isRafFile));
      const rafs = files.filter((_, i) => checks[i]);
      if (rafs.length) {
        files = rafs;
      } else {
        // OS/iOS Photos often delivers a JPG/HEIC/DNG proxy even for RAW photos: open/import instead of bouncing back to home
        rawFallback = true;
        if (typeof VD !== "undefined") {
          const imgs = files.filter(f => !VD.is(f));
          if (imgs.length) files = imgs;
        }
      }
    } else if (typeof VD !== "undefined") {
      const imgs = files.filter(f => !VD.is(f));
      if (imgs.length) files = imgs;
    }

    if (!opts.skipChooser && !rawOnly && files.length >= 2) {
      const checks = await Promise.all(files.map(isRafFile));
      const grouped = groupPickedFiles(files, checks);
      if (grouped.some(e => e.fmt === "rj")) {
        openImportSheet(grouped, { fromDir: false });
        return;
      }
    }

    if (files.length === 1) {
      const isSingleRaf = filter === "raw" ? await isRafFile(files[0]) : true;
      if (typeof openFile === "function") await openFile(files[0]);
      else await TV.addFile(files[0]);
      if (rawFallback) {
        if (filter === "raw") filter = "all";
        if (typeof toast === "function") toast("Ảnh nhận được là bản thường (không phải .RAF) — đã mở; chọn từ Tệp để lấy .RAF gốc", 3800);
      } else if (opts.bypassRawFilter && filter === "raw" && !isSingleRaf) {
        filter = "all";
      }
      return;
    }
    if (typeof home === "function") {
      const empty = q("#empty");
      if (empty && empty.hidden) home(true);
    }
    if (importCtrl) {
      try { importCtrl.abort(); } catch { }
    }
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    importCtrl = ac;
    progState = { done: 0, total: files.length };
    updateProgUI();
    try {
      const res = await TV.addMany(files, (done, total) => {
        progState = { done, total };
        updateProgUI();
      }, ac ? ac.signal : undefined);
      if (res && res.cancelled) say("Đã huỷ");
      else if (res && res.added && !res.full) {
        if (filter !== "all") {
          const allNow = TV.list();
          const shown = filteredItems(res.items || [], buildFmtMap(allNow)).length;
          if (shown < res.added) filter = rawOnly && !rawFallback && !opts.bypassRawFilter ? "raw" : "all";
        }
        if (scrollEl) scrollEl.scrollTop = 0;
        if (rawFallback && typeof toast === "function") toast("Ảnh nhận được là bản thường (không phải .RAF) — đã mở; chọn từ Tệp để lấy .RAF gốc", 3800);
        else say(tr("Đã thêm") + " " + res.added);
      } else if (res && !res.added && !res.full && !res.failed) {
        if (res.unreadable) say("Không mở được ảnh này");
        else if (res.existed) say("Ảnh đã có trong thư viện");
      }
    } finally {
      if (importCtrl === ac) {
        importCtrl = null;
        progState = null;
        updateProgUI();
      }
      render();
    }
  }

  async function onPickFiles() {
    const files = Array.from(fileInput.files || []);
    try {
      return await importFiles(files);
    } finally {
      fileInput.value = "";
    }
  }

  async function onPickDir() {
    const rawFiles = Array.from(dirInput.files || []).filter(isPhotoCandidate);
    try {
      if (!rawFiles.length) {
        say("Không thấy ảnh nào trong thư mục này");
        return;
      }
      const checks = await Promise.all(rawFiles.map(isRafFile));
      const grouped = groupPickedFiles(rawFiles, checks);
      if (!grouped.length) {
        say("Không thấy ảnh nào trong thư mục này");
        return;
      }
      openImportSheet(grouped, { fromDir: true });
    } finally {
      dirInput.value = "";
    }
  }

  function updateProgUI() {
    const host = q("#stage") || root;
    if (!host) return;
    let pill = host.querySelector(".tv-prog") || root?.querySelector(".tv-prog");
    if (!progState) {
      if (pill) pill.remove();
      return;
    }
    if (!pill) {
      pill = mk("div", "tv-prog");
      const sp = mk("span");
      const btn = mk("button", "", tr("Huỷ"));
      btn.type = "button";
      btn.setAttribute("aria-label", tr("Huỷ"));
      btn.onclick = () => { if (importCtrl) importCtrl.abort(); };
      pill.append(sp, btn);
      host.append(pill);
    }
    const sp = pill.querySelector("span");
    if (sp) sp.textContent = tr("Đang thêm") + " " + progState.done + "/" + progState.total;
  }

  function updateSelectBar() {
    if (!root) return;
    const bar = root.querySelector(".tv-bar");
    if (!bar) return;
    const n = selected.size;
    const sp = bar.querySelector("span");
    if (sp) sp.textContent = n + " " + tr("đã chọn");
    const favBtn = bar.querySelector(".tv-fav");
    const delBtn = bar.querySelector(".tv-del");
    if (favBtn) favBtn.disabled = n === 0;
    if (delBtn) {
      delBtn.disabled = n === 0;
      delBtn.innerHTML = SVG.trash + `<span>${tr("Xoá")}${n ? " (" + n + ")" : ""}</span>`;
    }
  }

  function toggleSelect(id, tile) {
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    const on = selected.has(id);
    if (tile) {
      tile.classList.toggle("sel", on);
      const hit = tile.querySelector(".tv-tile-hit") || tile;
      hit.setAttribute("aria-pressed", String(on));
      const chk = tile.querySelector(".tv-chk");
      if (chk) chk.textContent = on ? "✓" : "";
    }
    updateSelectBar();
  }

  function confirmDelete() {
    const ids = [...selected];
    const n = ids.length;
    if (!n) return;
    const doDel = async () => {
      await TV.remove(ids);
      selected.clear();
      selectMode = false;
      render();
    };
    if (typeof pop !== "function") {
      doDel();
      return;
    }
    pop("Xoá khỏi Fujix", u => {
      const p = mk("p");
      const head = isEn()
        ? `Remove ${n} ${n === 1 ? "photo" : "photos"}? `
        : `Xoá ${n} ảnh đã chọn? `;
      p.textContent = head + tr("Chỉ xoá khỏi Fujix, ảnh gốc trong máy vẫn còn.");
      const row = mk("div", "tv-cfm");
      const cancel = mk("button", "sec", tr("Huỷ"));
      cancel.type = "button";
      cancel.setAttribute("aria-label", tr("Huỷ"));
      cancel.onclick = () => u.closest(".dlg")?.remove();
      const ok = mk("button", "tv-del", tr("Xoá") + " (" + n + ")");
      ok.type = "button";
      ok.setAttribute("aria-label", tr("Xoá"));
      ok.onclick = async () => {
        ok.disabled = true;
        await doDel();
        u.closest(".dlg")?.remove();
      };
      row.append(cancel, ok);
      u.append(p, row);
    });
  }

  function filteredItems(all, fmts) {
    if (filter === "ed") return all.filter(x => x.ed);
    if (filter === "raw") return all.filter(x => x.raw);
    if (filter === "jpg") return all.filter(x => !x.raw);
    if (filter === "rj") return all.filter(x => fmts.get(x.id) === "rj");
    if (filter === "hv") return all.filter(x => x.hv);
    return all;
  }

  function buildGridEntries(all, fmts) {
    if (filter === "raw" || filter === "jpg") {
      return filteredItems(all, fmts).map(item => ({
        kind: "single",
        item,
        primary: item,
        fmt: fmts.get(item.id) || (item.raw ? "raw" : "jpg"),
        d: item.d || 0,
        t: item.t || 0,
      }));
    }
    const byStem = new Map();
    for (const x of all) {
      const k = stemOf(x.name);
      if (!k) continue;
      let s = byStem.get(k);
      if (!s) byStem.set(k, s = { raw: null, jpg: null });
      if (x.raw && !s.raw) s.raw = x;
      else if (!x.raw && !s.jpg) s.jpg = x;
    }
    const seen = new Set();
    const out = [];
    for (const x of all) {
      const k = stemOf(x.name);
      const s = k ? byStem.get(k) : null;
      if (s && s.raw && s.jpg && (x.id === s.raw.id || x.id === s.jpg.id)) {
        if (seen.has(k)) continue;
        seen.add(k);
        if (filter === "ed" && !s.raw.ed && !s.jpg.ed) continue;
        if (filter === "hv" && !s.raw.hv && !s.jpg.hv) continue;
        out.push({
          kind: "rj",
          raw: s.raw,
          jpg: s.jpg,
          primary: s.raw,
          fmt: "rj",
          d: Math.max(s.raw.d || 0, s.jpg.d || 0),
          t: Math.max(s.raw.t || 0, s.jpg.t || 0),
        });
      } else {
        if (filter === "rj") continue;
        if (filter === "ed" && !x.ed) continue;
        if (filter === "hv" && !x.hv) continue;
        out.push({
          kind: "single",
          item: x,
          primary: x,
          fmt: fmts.get(x.id) || (x.raw ? "raw" : "jpg"),
          d: x.d || 0,
          t: x.t || 0,
        });
      }
    }
    return out;
  }

  function openRjChoice(rawItem, jpgItem) {
    if (typeof pop !== "function") { TV.open(rawItem.id); return; }
    pop("Chọn bản RAW hoặc JPG", u => {
      const box = mk("div", "tv-rj-open");
      const bRaw = mk("button", "big", tr("Mở bản RAW (.RAF)") + (rawItem.ed ? " ✎" : ""));
      bRaw.type = "button";
      bRaw.onclick = () => { u.closest(".dlg")?.remove(); TV.open(rawItem.id); };
      const bJpg = mk("button", "big sec", tr("Mở bản JPG") + (jpgItem.ed ? " ✎" : ""));
      bJpg.type = "button";
      bJpg.onclick = () => { u.closest(".dlg")?.remove(); TV.open(jpgItem.id); };
      box.append(bRaw, bJpg);
      u.append(box);
    });
  }

  function groupByDay(entries) {
    const groups = [];
    let lastKey = "";
    let cur = null;
    for (const entry of entries) {
      const ms = entry.d || entry.t || 0;
      const k = dayKey(ms);
      if (k !== lastKey) {
        lastKey = k;
        cur = { key: k, ms, items: [] };
        groups.push(cur);
      }
      cur.items.push(entry);
    }
    return groups;
  }

  function buildTile(entry, g, io) {
    const isRj = entry.kind === "rj";
    const item = entry.primary;
    const rawItem = isRj ? entry.raw : null;
    const jpgItem = isRj ? entry.jpg : null;

    const tile = mk("div", "tv-tile" + (isRj ? " has-seg" : ""));
    tile.dataset.id = item.id;
    tile._tvId = item.id;

    const isCur = isRj ? (TV.curId === rawItem.id || TV.curId === jpgItem.id) : (item.id === TV.curId);
    if (isCur) tile.classList.add("cur");

    const hit = mk("button", "tv-tile-hit");
    hit.type = "button";
    hit.setAttribute("aria-label", item.name || tr("Ảnh"));

    const img = document.createElement("img");
    img.className = "tv-img";
    img.alt = "";
    img.decoding = "async";
    tile._tvImg = img;
    hit.append(img);

    if (showFmt) {
      const f = entry.fmt || (item.raw ? "raw" : "jpg");
      hit.append(mk("span", "tv-fmt f-" + f, f === "rj" ? "R+J" : f === "raw" ? "RAW" : "JPG"));
    }
    const isEd = isRj ? (rawItem.ed || jpgItem.ed) : item.ed;
    const isHv = isRj ? (rawItem.hv || jpgItem.hv) : item.hv;
    if (isEd) hit.append(mk("span", "tv-ed", SVG.ed));
    if (isHv) hit.append(mk("span", "tv-hv", "♥"));

    let chk = null;
    if (selectMode) {
      chk = mk("span", "tv-chk", "");
      hit.append(chk);
    } else {
      const ok = mk("span", "tv-added", "✓");
      ok.setAttribute("aria-label", tr("Đã thêm vào Fujix"));
      hit.append(ok);
    }
    tile.append(hit);

    let segBtns = null;
    const syncSelState = () => {
      if (!selectMode) return;
      if (isRj) {
        const hasR = selected.has(rawItem.id), hasJ = selected.has(jpgItem.id), any = hasR || hasJ;
        tile.classList.toggle("sel", any);
        hit.setAttribute("aria-pressed", String(any));
        if (chk) chk.textContent = hasR && hasJ ? "2" : any ? "✓" : "";
        if (segBtns) {
          segBtns.raw.className = hasR && !hasJ ? "on-raw" : "";
          segBtns.jpg.className = hasJ && !hasR ? "on-jpg" : "";
          segBtns.both.className = hasR && hasJ ? "on-both" : "";
          segBtns.raw.setAttribute("aria-pressed", String(hasR && !hasJ));
          segBtns.jpg.setAttribute("aria-pressed", String(hasJ && !hasR));
          segBtns.both.setAttribute("aria-pressed", String(hasR && hasJ));
        }
      } else {
        const on = selected.has(item.id);
        tile.classList.toggle("sel", on);
        hit.setAttribute("aria-pressed", String(on));
        if (chk) chk.textContent = on ? "✓" : "";
      }
    };

    if (isRj) {
      const seg = mk("div", "rj-seg");
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", tr("Chọn bản RAW hoặc JPG"));
      if (selectMode) {
        const bRaw = mk("button", "", "RAW");
        const bJpg = mk("button", "", "JPG");
        const bBoth = mk("button", "", "R+J");
        bRaw.type = bJpg.type = bBoth.type = "button";
        bRaw.onclick = () => {
          const onlyR = selected.has(rawItem.id) && !selected.has(jpgItem.id);
          selected.delete(rawItem.id); selected.delete(jpgItem.id);
          if (!onlyR) selected.add(rawItem.id);
          syncSelState(); updateSelectBar();
        };
        bJpg.onclick = () => {
          const onlyJ = selected.has(jpgItem.id) && !selected.has(rawItem.id);
          selected.delete(rawItem.id); selected.delete(jpgItem.id);
          if (!onlyJ) selected.add(jpgItem.id);
          syncSelState(); updateSelectBar();
        };
        bBoth.onclick = () => {
          const both = selected.has(rawItem.id) && selected.has(jpgItem.id);
          selected.delete(rawItem.id); selected.delete(jpgItem.id);
          if (!both) { selected.add(rawItem.id); selected.add(jpgItem.id); }
          syncSelState(); updateSelectBar();
        };
        seg.append(bRaw, bJpg, bBoth);
        segBtns = { raw: bRaw, jpg: bJpg, both: bBoth };
      } else {
        const bRaw = mk("button", TV.curId === rawItem.id ? "on-raw" : "", "RAW");
        const bJpg = mk("button", TV.curId === jpgItem.id ? "on-jpg" : "", "JPG");
        bRaw.type = bJpg.type = "button";
        bRaw.onclick = () => { root.querySelectorAll(".cur").forEach(x => x.classList.remove("cur")); tile.classList.add("cur"); TV.open(rawItem.id); };
        bJpg.onclick = () => { root.querySelectorAll(".cur").forEach(x => x.classList.remove("cur")); tile.classList.add("cur"); TV.open(jpgItem.id); };
        seg.append(bRaw, bJpg);
      }
      tile.append(seg);
    }

    syncSelState();

    // Long-press 450ms to enter multi-select mode
    let lpTimer = 0;
    let lpFired = false;
    let sx = 0, sy = 0;
    const clearLP = () => { if (lpTimer) { clearTimeout(lpTimer); lpTimer = 0; } };
    hit.addEventListener("pointerdown", e => {
      if (selectMode) return;
      lpFired = false;
      sx = e.clientX || 0;
      sy = e.clientY || 0;
      clearLP();
      lpTimer = setTimeout(() => {
        lpTimer = 0;
        lpFired = true;
        selectMode = true;
        if (isRj) { selected.add(rawItem.id); selected.add(jpgItem.id); }
        else selected.add(item.id);
        render();
      }, 450);
    });
    hit.addEventListener("pointermove", e => {
      if (!lpTimer) return;
      if (Math.hypot((e.clientX || 0) - sx, (e.clientY || 0) - sy) > 8) clearLP();
    });
    hit.addEventListener("pointerup", clearLP);
    hit.addEventListener("pointercancel", clearLP);
    hit.addEventListener("pointerleave", clearLP);

    hit.onclick = () => {
      if (lpFired) { lpFired = false; return; }
      if (selectMode) {
        if (isRj) {
          const any = selected.has(rawItem.id) || selected.has(jpgItem.id);
          selected.delete(rawItem.id); selected.delete(jpgItem.id);
          if (!any) { selected.add(rawItem.id); selected.add(jpgItem.id); }
          syncSelState(); updateSelectBar();
        } else {
          toggleSelect(item.id, tile);
        }
        return;
      }
      if (isRj) {
        openRjChoice(rawItem, jpgItem);
        return;
      }
      root.querySelectorAll(".cur").forEach(x => x.classList.remove("cur")); tile.classList.add("cur"); TV.open(item.id);
    };

    if (io) io.observe(tile);
    else loadThumb(tile, item.id, g);
    return tile;
  }

  function render() {
    const empty = ensureMount();
    if (!empty || !root) return;

    const all = TV.list();
    // Prune any deleted ids from selection
    if (selected.size) {
      const valid = new Set(all.map(x => x.id));
      for (const id of [...selected]) if (!valid.has(id)) selected.delete(id);
    }

    const prevScroll = scrollEl ? scrollEl.scrollTop : 0;
    revokeAll();
    const g = ++rgen;

    if (!all.length) {
      selectMode = false;
      selected.clear();
      empty.classList.remove("has-lib"); document.body.classList.remove("lib");
      root.hidden = true;
      root.innerHTML = "";
      scrollEl = null;
      return;
    }

    empty.classList.add("has-lib"); document.body.classList.add("lib");
    root.hidden = false;
    root.innerHTML = "";

    const fmts = buildFmtMap(all);
    const items = filteredItems(all, fmts);
    const entries = buildGridEntries(all, fmts);

    // Top bar
    const top = mk("div", "tv-top");
    const title = mk("div", "tv-title");
    const h = mk("span");
    h.textContent = tr("Ảnh");
    const cnt = mk("span", "tv-cnt");
    cnt.textContent = filter === "all" ? String(all.length) : items.length + "/" + all.length;
    title.append(h, cnt);

    const acts = mk("div", "tv-acts");
    const fmtBtn = mk("button", "tv-fmtbtn" + (showFmt ? " on" : ""), SVG.fmt + "<span>R/J</span>");
    fmtBtn.type = "button";
    fmtBtn.setAttribute("aria-label", tr("Hiện nhãn RAW / JPG / R+J"));
    fmtBtn.setAttribute("aria-pressed", String(showFmt));
    fmtBtn.onclick = () => setShowFmt(!showFmt);
    acts.append(fmtBtn);

    const dirBtn = mk("button", "", SVG.dir);
    dirBtn.type = "button";
    dirBtn.setAttribute("aria-label", tr("Chọn thư mục / thẻ nhớ"));
    dirBtn.onclick = openDirPicker;
    acts.append(dirBtn);

    const selBtn = mk("button", selectMode ? "on" : "", selectMode ? tr("Xong") : SVG.sel);
    selBtn.type = "button";
    selBtn.setAttribute("aria-label", tr(selectMode ? "Xong" : "Chọn nhiều"));
    selBtn.setAttribute("aria-pressed", String(selectMode));
    selBtn.onclick = () => {
      selectMode = !selectMode;
      if (!selectMode) selected.clear();
      render();
    };
    acts.append(selBtn);

    const guideBtn = mk("button", "", SVG.guide);
    guideBtn.type = "button";
    guideBtn.setAttribute("aria-label", tr("Hướng dẫn"));
    guideBtn.onclick = () => q("#hguide")?.click();
    acts.append(guideBtn);

    top.append(title, acts);
    root.append(top);

    // Filter row
    const filt = mk("div", "tv-filt");
    const FILTERS = [
      ["all", tr("Tất cả"), tr("Tất cả")],
      ["raw", "RAW", "RAW"],
      ["jpg", "JPG", "JPG"],
      ["rj", "R+J", "R+J"],
      ["ed", tr("Đã chỉnh"), tr("Đã chỉnh")],
      ["hv", "♥", tr("Yêu thích")],
    ];
    for (const [k, label, aria] of FILTERS) {
      const b = mk("button", "chip" + (filter === k ? " on" : ""));
      b.type = "button";
      b.textContent = label;
      b.setAttribute("aria-label", aria);
      b.setAttribute("aria-pressed", String(filter === k));
      b.onclick = () => {
        if (filter === k) return;
        filter = k;
        if (k === "raw") setRawOnly(true, true);
        else setRawOnly(false, true);
        render();
      };
      filt.append(b);
    }
    root.append(filt);

    // Scrollable photo grid grouped by capture date
    scrollEl = mk("div", "tv-sc");
    root.append(scrollEl);

    if (!entries.length) {
      const p = mk("p", "tv-empty");
      p.textContent = tr("Không có ảnh nào trong mục này.");
      scrollEl.append(p);
    } else {
      const io = gridVisible ? ensureIO(g) : null;
      const groups = groupByDay(entries);
      for (const grp of groups) {
        const sec = mk("section", "tv-day");
        const estH = Math.ceil(grp.items.length / 3) * 130 + 28;
        sec.style.containIntrinsicSize = "auto " + estH + "px";
        const dh = mk("h2", "tv-dh");
        dh.textContent = dayLabel(grp.ms);
        const grid = mk("div", "tv-grid");
        for (const entry of grp.items) grid.append(buildTile(entry, g, io));
        sec.append(dh, grid);
        scrollEl.append(sec);
      }
      if (prevScroll) scrollEl.scrollTop = prevScroll;
    }

    // Bottom select action bar OR floating + button
    if (selectMode) {
      const bar = mk("div", "tv-bar");
      const info = mk("span");
      const favBtn = mk("button", "tv-fav", SVG.heart + `<span>${tr("Yêu thích")}</span>`);
      favBtn.type = "button";
      favBtn.setAttribute("aria-label", tr("Yêu thích"));
      favBtn.onclick = async () => {
        if (!selected.size) return;
        await TV.toggleFav([...selected]);
        render();
      };
      const delBtn = mk("button", "tv-del");
      delBtn.type = "button";
      delBtn.setAttribute("aria-label", tr("Xoá"));
      delBtn.onclick = confirmDelete;
      bar.append(info, favBtn, delBtn);
      root.append(bar);
      updateSelectBar();
    } else {
      const fab = mk("button", "tv-fab", SVG.plus);
      fab.type = "button";
      fab.setAttribute("aria-label", tr("Thêm ảnh"));
      fab.onclick = () => fileInput && (typeof openPicker === "function" ? openPicker(fileInput) : fileInput.click());
      root.append(fab);
      const vid = mk("button", "tv-fab tv-vid", ic("vfilm"));
      vid.type = "button";
      vid.setAttribute("aria-label", tr("Dựng video"));
      vid.onclick = () => VD.go();
      root.append(vid);
    }

    if (progState) updateProgUI();
  }

  function showGrid(show) {
    gridVisible = !!show;
    if (!gridVisible) {
      revokeAll();
    } else {
      render();
    }
  }

  TV.render = render;
  TV.showGrid = showGrid;
  TV.importFiles = importFiles;
  TV.openDirPicker = openDirPicker;
  TV.setRawOnly = setRawOnly;
  TV.setShowFmt = setShowFmt;
  Object.defineProperty(TV, "showFmt", { get: () => showFmt, configurable: true });
  TV.onChange(() => {
    const empty = q("#empty");
    if (!empty || !empty.hidden) {
      gridVisible = true;
      render();
    }
  });

  syncRawUI();
  for (const id of ["#rawsw", "#mrawsw"]) {
    const sw = q(id);
    if (sw) sw.onchange = e => setRawOnly(e.target.checked);
  }
  for (const id of ["#pickdir", "#mopendir"]) {
    const b = q(id);
    if (b) b.onclick = openDirPicker;
  }

  // Hook applyLang() so EN/VI switch updates all grid labels
  if (typeof applyLang === "function") {
    const applyLang0 = applyLang;
    applyLang = function () {
      const r = applyLang0.apply(this, arguments);
      render();
      return r;
    };
  }

})();

if (typeof module === "undefined" && typeof applyLang === "function" && typeof start === "function") {
  const boot = () => { applyLang(); start(); };
  if (typeof document !== "undefined" && document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
}
