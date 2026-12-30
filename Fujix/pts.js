"use strict";
// Giao diện & điều khiển mục PTs (lớp kiểu Photoshop) — thuần JS, chạy trên Safari iPhone.
// Dùng lại tiện ích sẵn có: $, el, ic, pop, toast, L, store, canvas, clamp, LKINDS, BLENDS, lopMoi, matNa.

(() => {
  const MAX_LAYERS = 20;
  const EXCLUDED = new Set(["image", "text", "copy", "clone"]);
  const GROUPS = [
    ["fill", "Fill"],
    ["color", "Color"],
    ["light", "Light"],
    ["blur", "Blur"],
    ["other", "Other"],
  ];
  const BLEND_GROUPS = [
    ["Thường", ["normal"]],
    ["Làm tối", ["darken", "multiply", "colorBurn", "linearBurn"]],
    ["Làm sáng", ["lighten", "screen", "colorDodge", "linearDodge"]],
    ["Tương phản", ["overlay", "softLight", "hardLight", "vividLight", "linearLight", "pinLight"]],
    ["So sánh", ["difference", "exclusion", "subtract", "divide"]],
    ["Màu sắc", ["hue", "saturation", "color", "luminosity"]],
  ];
  const BLEND_NAMES = {
    normal: "Normal", darken: "Darken", multiply: "Multiply", colorBurn: "Color Burn", linearBurn: "Linear Burn",
    lighten: "Lighten", screen: "Screen", colorDodge: "Color Dodge", linearDodge: "Linear Dodge",
    overlay: "Overlay", softLight: "Soft Light", hardLight: "Hard Light", vividLight: "Vivid Light",
    linearLight: "Linear Light", pinLight: "Pin Light", difference: "Difference", exclusion: "Exclusion",
    subtract: "Subtract", divide: "Divide", hue: "Hue", saturation: "Saturation", color: "Color", luminosity: "Luminosity",
  };
  const SOLID_SWATCHES = [
    0xFFB366, 0xF2C14E, 0xE8836B, 0xD9688A, 0x9B6BB3, 0x4F6FB5, 0x3E8FA3, 0x5E9466,
    0xFFFFFF, 0xE9DCC3, 0xB59B7A, 0x7A5A43, 0x9AA3AD, 0x55606B, 0x1F2B3A, 0x000000,
  ];
  const BW_PRESETS = [
    ["Không lọc", { reds: 40, yellows: 60, greens: 40, cyans: 60, blues: 20, magentas: 80 }],
    ["Lọc vàng", { reds: 48, yellows: 68, greens: 40, cyans: 36, blues: -30, magentas: 60 }],
    ["Lọc đỏ", { reds: 100, yellows: 85, greens: 12, cyans: 10, blues: -60, magentas: 90 }],
    ["Lọc lục", { reds: 15, yellows: 62, greens: 72, cyans: 60, blues: 15, magentas: 25 }],
  ];
  const PF_PRESETS = [
    ["Ấm 85", 0.93, 0.54, 0.1],
    ["Ấm LBA", 0.98, 0.6, 0.2],
    ["Lạnh 80", 0.18, 0.43, 0.98],
    ["Lạnh LBB", 0.0, 0.36, 0.67],
  ];
  const PATTERNS = ["Giấy", "Vải", "Sọc", "Chấm", "Ô cờ", "Lưới"];
  const HSL_BANDS = [
    ["Tổng", "#8e8e93"], ["Đỏ", "#e5484d"], ["Vàng", "#e6c73c"],
    ["Lục", "#4cb05a"], ["Lơ", "#3fb8b0"], ["Lam", "#4a86e0"], ["Tím", "#9b6bb3"],
  ];
  const SEL_BANDS = ["Đỏ", "Vàng", "Lục", "Lơ", "Lam", "Tím", "Trắng", "Trung tính", "Đen"];
  const RAINBOW = "linear-gradient(90deg,#f33,#ff0,#0c0,#0cc,#36f,#c0c,#f33)";

  // Biểu tượng SVG gọn cho từng loại lớp & nút điều khiển
  const PIC = {
    eye: '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/>',
    eyeOff: '<path d="M3 3l18 18M10.6 10.6a2.5 2.5 0 003.4 3.4M6.5 6.8C4.1 8.4 2.5 12 2.5 12s3.5 6 9.5 6c1.8 0 3.4-.5 4.8-1.2M9.5 6.3A10 10 0 0112 6c6 0 9.5 6 9.5 6a16 16 0 01-2.5 3.2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    more: '<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
    mask: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
    clip: '<path d="M7 5v8a2 2 0 002 2h8M14 12l3 3-3 3"/>',
    dup: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2"/>',
    trash: '<path d="M4 7h16M9 7V5a1 1 0 011-1h4a1 1 0 011 1v2M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    grip: '<path d="M7 9h10M7 15h10"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    solidColor: '<rect x="4" y="4" width="16" height="16" rx="3" fill="currentColor" opacity=".35"/><rect x="4" y="4" width="16" height="16" rx="3"/>',
    gradient: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 15l16-6M4 19l16-6" opacity=".6"/>',
    pattern: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 10h16M4 15h16M10 4v16M15 4v16"/>',
    brightness: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
    levels: '<path d="M4 18h16M6 18V12M10 18V7M14 18V9M18 18V14"/>',
    curves: '<path d="M4 19C9 19 11 5 20 5"/><path d="M4 5v14h16" opacity=".4"/>',
    exposure: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M4 20L20 4M7 9h4M9 7v4M13 16h4"/>',
    vibrance: '<path d="M12 4l7 14H5z"/><path d="M12 10v4"/>',
    hueSat: '<circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16" opacity=".5"/>',
    tone: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>',
    colorBalance: '<path d="M4 12h16M12 4v16"/><circle cx="8" cy="8" r="2"/><circle cx="16" cy="16" r="2"/>',
    blackWhite: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 010 16z" fill="currentColor" stroke="none"/>',
    photoFilter: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M4 12h16"/>',
    channelMixer: '<circle cx="9" cy="10" r="4.5"/><circle cx="15" cy="10" r="4.5"/><circle cx="12" cy="15" r="4.5"/>',
    calibration: '<path d="M5 7h14M5 12h14M5 17h14"/><circle cx="9" cy="7" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="11" cy="17" r="2" fill="currentColor"/>',
    light: '<path d="M12 3l2 6h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z"/>',
    sunlight: '<circle cx="15" cy="8" r="3.5"/><path d="M15 2v1.5M21 8h-1.5M19.2 3.8l-1 1M4 20l7-7M8 20l5-5M4 16l5-5"/>',
    invert: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M12 4v16H4V4z" fill="currentColor" stroke="none"/>',
    posterize: '<rect x="4" y="4" width="16" height="16" rx="2.5"/><path d="M9 4v16M15 4v16"/>',
    threshold: '<path d="M4 18h8V6h8"/>',
    gradientMap: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="M7 15l4-5 3 3 3-4"/>',
    selectiveColor: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><circle cx="12" cy="16" r="3"/>',
    gaussianBlur: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5" stroke-dasharray="2 2.5"/><circle cx="12" cy="12" r="9.5" stroke-dasharray="1.5 3" opacity=".5"/>',
    motionBlur: '<path d="M4 8h10M6 12h12M4 16h10M16 8l4 4-4 4"/>',
    lensBlur: '<polygon points="12,3.5 19,7.5 19,16.5 12,20.5 5,16.5 5,7.5"/>',
    sharpen: '<path d="M12 4l7.5 15h-15z"/>',
    noise: '<circle cx="6" cy="7" r="1" fill="currentColor"/><circle cx="13" cy="6" r="1" fill="currentColor"/><circle cx="18" cy="9" r="1" fill="currentColor"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="15" cy="14" r="1" fill="currentColor"/><circle cx="7" cy="17" r="1" fill="currentColor"/><circle cx="12" cy="18" r="1" fill="currentColor"/><circle cx="18" cy="17" r="1" fill="currentColor"/>',
  };
  const pic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${PIC[k] || PIC.tone}</svg>`;

  // Trạng thái giao diện PTs
  let page = "list";        // "list" | "props" | "mask" | "add"
  let selId = "";
  let addGrp = store.get("pts.grp", "color");
  let sub = 0;              // kênh/vùng phụ của lớp đang mở
  let maskRed = false;
  let brushErase = false;
  let brushSize = store.get("pts.bsize", 0.06);
  let brushHard = store.get("pts.bhard", 0.4);
  let brushFlow = store.get("pts.bflow", 0.7);

  // ——— Nén / giải nén mặt nạ cọ (PackBits RLE + Base64, khớp lop.js) ———
  function encodeMask(w, h, data) {
    if (typeof maskEncode === "function") return maskEncode(w, h, data);
    const out = [], n = w * h;
    let i = 0;
    while (i < n) {
      let run = 1;
      while (i + run < n && run < 129 && data[i + run] === data[i]) run++;
      if (run >= 2) {
        out.push(128 + run - 2, data[i]);
        i += run;
      } else {
        const start = i;
        while (i < n && i - start < 128) {
          if (i + 1 < n && data[i] === data[i + 1]) break;
          i++;
        }
        out.push(i - start - 1);
        for (let k = start; k < i; k++) out.push(data[k]);
      }
    }
    let bin = "";
    for (let k = 0; k < out.length; k += 8192) bin += String.fromCharCode.apply(null, out.slice(k, k + 8192));
    return `R1:${w}x${h}:${btoa(bin)}`;
  }

  function decodeMask(src) {
    if (!src) return null;
    if (typeof maskDecode === "function") {
      const r = maskDecode(src);
      return r ? { w: r.w, h: r.h, data: new Uint8Array(r.data) } : null;
    }
    if (typeof src === "object" && src.w && src.h && src.data) {
      return { w: src.w, h: src.h, data: new Uint8Array(src.data) };
    }
    if (typeof src !== "string") return null;
    const m = /^R1:(\d+)x(\d+):(.*)$/.exec(src);
    if (!m) return null;
    const w = +m[1], h = +m[2], bin = atob(m[3]), data = new Uint8Array(w * h);
    let i = 0, o = 0;
    while (i < bin.length && o < data.length) {
      const b = bin.charCodeAt(i++);
      if (b < 128) {
        const cnt = b + 1;
        for (let k = 0; k < cnt && i < bin.length && o < data.length; k++) data[o++] = bin.charCodeAt(i++);
      } else {
        const cnt = b - 128 + 2, val = i < bin.length ? bin.charCodeAt(i++) : 0;
        for (let k = 0; k < cnt && o < data.length; k++) data[o++] = val;
      }
    }
    return { w, h, data };
  }

  function newMaskBuf(fill = 0) {
    const iw = pv ? pv.width : 512, ih = pv ? pv.height : 512;
    if (typeof lopNewMask === "function") return lopNewMask(iw, ih, fill);
    const k = Math.min(1, 512 / Math.max(iw, ih));
    const w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
    const data = new Uint8Array(w * h);
    if (fill) data.fill(fill);
    return { w, h, data };
  }

  // ——— Helpers quản lý danh sách lớp trên st.ly ———
  const layers = () => (st && Array.isArray(st.ly) ? st.ly : []);
  const findIdx = id => layers().findIndex(l => l.id === id);
  const curLayer = () => {
    const ly = layers();
    if (!ly.length) return null;
    let l = ly.find(x => x.id === selId);
    if (!l) { l = ly[ly.length - 1]; selId = l.id; }
    return l;
  };
  const kindDef = k => (typeof LKINDS !== "undefined" ? LKINDS.find(x => x.k === k) : null);

  function ensureList() {
    if (!st.ly) st.ly = [];
    delete st.nly;
    return st.ly;
  }

  function cleanupList() {
    if (st && st.ly && !st.ly.length) {
      delete st.ly;
      delete st.nly;
    }
  }

  function addLayer(kind) {
    if (layers().length >= MAX_LAYERS) return toast("Tối đa 20 lớp");
    const l = lopMoi(kind);
    if (!l) return;
    l.clip = false;
    const ly = ensureList();
    const idx = findIdx(selId);
    const at = idx >= 0 ? idx + 1 : ly.length;
    ly.splice(at, 0, l);
    selId = l.id;
    sub = 0;
    page = "props";
    stepName = l.name;
    draw();
    commit();
    panel();
  }

  function deleteLayer(id) {
    const ly = layers(), i = ly.findIndex(l => l.id === id);
    if (i < 0) return;
    ly.splice(i, 1);
    if (ly.length && i === 0 && ly[0].clip) ly[0].clip = false;
    selId = ly[Math.min(i, ly.length - 1)]?.id || "";
    if (!ly.length) page = "list";
    cleanupList();
    stepName = "Xoá lớp";
    draw();
    commit();
    panel(true);
  }

  function duplicateLayer(id) {
    const ly = layers(), i = ly.findIndex(l => l.id === id);
    if (i < 0) return;
    if (ly.length >= MAX_LAYERS) return toast("Tối đa 20 lớp");
    const c = copy(ly[i]);
    c.id = `l_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    c.name = `${c.name} (${L("bản sao")})`;
    ly.splice(i + 1, 0, c);
    selId = c.id;
    stepName = "Nhân đôi";
    draw();
    commit();
    panel(true);
  }

  function toggleClip(id) {
    const ly = layers(), i = ly.findIndex(l => l.id === id);
    if (i < 0) return;
    if (!ly[i].clip && i === 0) return toast("Cần một lớp nằm dưới để cắt vào");
    ly[i].clip = !ly[i].clip;
    stepName = ly[i].clip ? "Cắt vào lớp dưới" : "Thả khỏi lớp dưới";
    draw();
    commit();
    panel(true);
  }

  function moveLayer(id, dir) {
    const ly = layers(), i = ly.findIndex(l => l.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= ly.length) return;
    [ly[i], ly[j]] = [ly[j], ly[i]];
    if (ly[0].clip) ly[0].clip = false;
    stepName = "Lớp (PTs)";
    draw();
    commit();
    panel(true);
  }

  function renameLayer(l) {
    pop("Đổi tên lớp", u => {
      u.classList.add("prb");
      const form = el("form", "prs"), inp = el("input"), ok = el("button", "big", L("Xong"));
      inp.type = "text"; inp.value = l.name; inp.maxLength = 40; inp.placeholder = L("Tên lớp");
      form.onsubmit = e => {
        e.preventDefault();
        const t = inp.value.trim();
        if (t && t !== l.name) { l.name = t; stepName = "Đổi tên"; commit(); panel(true); }
        u.closest(".dlg")?.remove();
      };
      form.append(inp, ok);
      u.append(form);
      setTimeout(() => { inp.focus(); inp.select(); }, 30);
    });
  }

  function setMaskKind(l, k) {
    l.mask ||= { kind: "none", invert: false, feather: 0.15, x0: 0.5, y0: 0.15, x1: 0.5, y1: 0.65, r: 0.35, lo: 0.6, hi: 1.0, density: 1.0, bitmap: null };
    const prev = l.mask.kind;
    l.mask.kind = k;
    if (k === "none") l.mask.invert = false;
    if (k === "radial" && prev !== "radial" && Math.abs((l.mask.y0 ?? 0.15) - 0.15) < 1e-4) l.mask.y0 = 0.5;
    if (k === "brush" && !l.mask.bitmap) {
      const b = newMaskBuf(255);
      l.mask.bitmap = encodeMask(b.w, b.h, b.data);
    }
    stepName = "Mặt nạ";
    draw();
    commit();
    panel(true);
  }

  function fillBrushMask(l, white) {
    const b = newMaskBuf(white ? 255 : 0);
    l.mask.kind = "brush";
    l.mask.invert = false;
    l.mask.bitmap = encodeMask(b.w, b.h, b.data);
    stepName = "Mặt nạ";
    draw();
    commit();
    panel(true);
  }

  // ——— Tiện ích màu hex ↔ RGB 0–1 ———
  const rgbToHex = (r, g, b) => "#" + [r, g, b].map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, "0")).join("");
  const hexToRgb = h => {
    const n = parseInt(h.replace("#", ""), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  };

  function colorRow(l, pre, label) {
    const r = el("div", "sl pts-col"), lb = el("label", "", L(label));
    const inp = el("input"), out = el("output");
    inp.type = "color";
    const curHex = () => rgbToHex(l.p[pre + "R"] ?? 1, l.p[pre + "G"] ?? 1, l.p[pre + "B"] ?? 1);
    inp.value = curHex();
    out.textContent = inp.value.toUpperCase();
    inp.oninput = () => {
      const [R, G, B] = hexToRgb(inp.value);
      l.p[pre + "R"] = R; l.p[pre + "G"] = G; l.p[pre + "B"] = B;
      out.textContent = inp.value.toUpperCase();
      delete st.nly;
      dragging = true; draw();
    };
    inp.onchange = () => { dragging = false; stepName = l.name; draw(); commit(); };
    r.append(lb, inp, out);
    return r;
  }

  function toggleRow(l, key, label, def = 0) {
    const r = el("label", "sl pts-tog"), lb = el("span", "", L(label)), chk = el("input");
    chk.type = "checkbox"; chk.className = "pts-sw";
    chk.checked = (l.p[key] ?? def) > 0.5;
    chk.onchange = () => {
      l.p[key] = chk.checked ? 1 : 0;
      delete st.nly;
      stepName = l.name; draw(); commit();
    };
    r.append(lb, chk);
    return r;
  }

  function paramSlider(l, key, label, mn, mx, def = 0, stp, tr, lab) {
    const range = mx - mn;
    const step = stp ?? (range <= 2 ? 0.01 : range <= 10 ? 0.05 : range <= 40 ? 0.1 : 1);
    const s = slider(label, () => l.p[key] ?? def, v => { l.p[key] = v; delete st.nly; draw(); }, mn, mx, step, tr, lab);
    s.ondblclick = () => { l.p[key] = def; delete st.nly; draw(); commit(); panel(true); };
    return s;
  }

  // ——— Khung Blend + Opacity ———
  function blendBar(l) {
    const w = el("div", "pts-bl");
    if (!l) w.classList.add("dim");
    const sel = el("select", "pts-bm");
    sel.setAttribute("aria-label", L("Chế độ hoà trộn"));
    sel.disabled = !l;
    for (const [gn, list] of BLEND_GROUPS) {
      const og = el("optgroup"); og.label = L(gn);
      for (const b of list) {
        const op = el("option"); op.value = b; op.textContent = BLEND_NAMES[b] || b;
        if (l && l.blend === b) op.selected = true;
        og.append(op);
      }
      sel.append(og);
    }
    sel.onchange = () => {
      if (!l) return;
      l.blend = sel.value; delete st.nly; stepName = l.name; draw(); commit();
    };
    const op = slider("Độ mờ", () => (l ? l.opacity : 1) * 100, v => {
      if (!l) return;
      l.opacity = clamp(v / 100, 0, 1); delete st.nly; draw();
      const pc = $("#body .pts-r.on .pts-pc");
      if (pc) pc.textContent = Math.round(v) + "%";
    }, 0, 100, 1, null, v => Math.round(v) + "%");
    op.classList.add("pts-op");
    if (!l) op.querySelector("input").disabled = true;
    op.ondblclick = () => { if (!l) return; l.opacity = 1; delete st.nly; draw(); commit(); panel(true); };
    w.append(sel, op);
    return w;
  }

  // ——— Ô xem nhỏ của lớp ———
  function layerThumb(l) {
    const b = el("button", "pts-th");
    b.setAttribute("aria-label", L("Chỉnh") + " " + l.name);
    if (l.kind === "solidColor" || l.kind === "photoFilter") {
      b.style.background = rgbToHex(l.p.cR ?? 1, l.p.cG ?? 0.75, l.p.cB ?? 0.45);
    } else if (l.kind === "gradient") {
      const c = rgbToHex(l.p.cR ?? 1, l.p.cG ?? 0.62, l.p.cB ?? 0.3);
      b.style.background = `linear-gradient(${(l.p.angle ?? 90)}deg, ${c}, transparent)`;
    } else if (l.kind === "gradientMap") {
      const a = rgbToHex(l.p.aR ?? 0.12, l.p.aG ?? 0.08, l.p.aB ?? 0.18);
      const c = rgbToHex(l.p.bR ?? 1, l.p.bG ?? 0.9, l.p.bB ?? 0.72);
      b.style.background = `linear-gradient(90deg, ${l.p.reverse ? c : a}, ${l.p.reverse ? a : c})`;
    } else {
      b.innerHTML = pic(l.kind);
    }
    b.onclick = e => { e.stopPropagation(); selId = l.id; sub = 0; page = "props"; panel(); };
    return b;
  }

  // ——— Menu ⋯ của một lớp ———
  function openRowMenu(l, idx, total) {
    pop(l.name, u => {
      u.classList.add("pts-mm");
      const btn = (label, fn, cls = "", off = false) => {
        const b = el("button", "pts-mi" + (cls ? " " + cls : ""), L(label));
        b.disabled = off;
        b.onclick = () => { u.closest(".dlg")?.remove(); fn(); };
        u.append(b);
      };
      btn("Đổi tên", () => renameLayer(l));
      btn("Nhân đôi", () => duplicateLayer(l.id), "", total >= MAX_LAYERS);
      btn(l.clip ? "Thả khỏi lớp dưới" : "Cắt vào lớp dưới", () => toggleClip(l.id), "", !l.clip && idx === 0);
      btn("Đưa lên trên", () => moveLayer(l.id, 1), "", idx >= total - 1);
      btn("Đưa xuống dưới", () => moveLayer(l.id, -1), "", idx <= 0);
      btn("Xoá lớp", () => deleteLayer(l.id), "bad");
    });
  }

  // ——— Kéo thả đổi thứ tự lớp ———
  function attachReorder(grip, rowEl, listEl, layerId) {
    grip.onpointerdown = e => {
      e.stopPropagation();
      e.preventDefault();
      grip.setPointerCapture(e.pointerId);
      const rows = [...listEl.querySelectorAll(".pts-r[data-id]")];
      const fromVis = rows.indexOf(rowEl);
      if (fromVis < 0) return;
      let toVis = fromVis;
      const rect0 = rowEl.getBoundingClientRect();
      const rowH = rect0.height || 38;
      rowEl.classList.add("drag");
      const move = ev => {
        const dy = ev.clientY - e.clientY;
        const next = clamp(Math.round(fromVis + dy / rowH), 0, rows.length - 1);
        if (next !== toVis) {
          toVis = next;
          rows.forEach((r, i) => {
            r.classList.toggle("over-top", i === toVis && toVis < fromVis);
            r.classList.toggle("over-bot", i === toVis && toVis > fromVis);
          });
        }
      };
      const end = v => {
        grip.onpointermove = grip.onpointerup = grip.onpointercancel = null;
        rowEl.classList.remove("drag");
        rows.forEach(r => r.classList.remove("over-top", "over-bot"));
        if (toVis !== fromVis && v?.type !== "pointercancel") {
          const ly = layers();
          const rev = ly.slice().reverse();
          const [moved] = rev.splice(fromVis, 1);
          rev.splice(toVis, 0, moved);
          st.ly = rev.reverse();
          if (st.ly[0]?.clip) st.ly[0].clip = false;
          selId = layerId;
          stepName = "Lớp (PTs)";
          draw(); commit(); panel(true);
        }
      };
      grip.onpointermove = move;
      grip.onpointerup = grip.onpointercancel = end;
    };
  }

  // ——— Trang danh sách lớp ———
  function renderList(b) {
    const ly = layers(), cur = curLayer();
    b.append(blendBar(cur));
    const list = el("div", "pts-ls");
    if (!ly.length) {
      list.append(el("p", "hint pts-em", L("Chưa có lớp nào. Bấm + Thêm để tạo lớp mới.")));
    } else {
      for (let i = ly.length - 1; i >= 0; i--) {
        const l = ly[i], on = l.id === selId;
        const r = el("div", "pts-r" + (on ? " on" : "") + (l.visible ? "" : " off"));
        r.dataset.id = l.id;

        const eye = el("button", "pts-b", pic(l.visible ? "eye" : "eyeOff"));
        eye.setAttribute("aria-label", L(l.visible ? "Ẩn lớp" : "Hiện lớp"));
        eye.onclick = e => {
          e.stopPropagation();
          l.visible = !l.visible;
          stepName = l.name;
          draw(); commit(); panel(true);
        };
        r.append(eye);

        if (l.clip) {
          const cl = el("span", "pts-cl", pic("clip"));
          cl.title = L("Cắt vào lớp dưới");
          r.append(cl);
        }

        r.append(layerThumb(l));

        if (l.mask && l.mask.kind !== "none") {
          const mk = el("button", "pts-mk", pic("mask"));
          mk.setAttribute("aria-label", L("Mặt nạ"));
          mk.onclick = e => { e.stopPropagation(); selId = l.id; page = "mask"; panel(); };
          r.append(mk);
        }

        const nm = el("span", "pts-nm");
        nm.textContent = l.name;
        r.append(nm);

        const op = el("span", "pts-pc", Math.round((l.opacity ?? 1) * 100) + "%");
        r.append(op);

        const grip = el("span", "pts-gr", pic("grip"));
        grip.setAttribute("aria-label", L("Kéo để đổi thứ tự"));
        attachReorder(grip, r, list, l.id);
        r.append(grip);

        const moreBtn = el("button", "pts-b", pic("more"));
        moreBtn.setAttribute("aria-label", L("Tuỳ chọn lớp"));
        moreBtn.onclick = e => { e.stopPropagation(); selId = l.id; openRowMenu(l, i, ly.length); };
        r.append(moreBtn);

        r.onclick = () => {
          if (selId === l.id) { sub = 0; page = "props"; panel(); }
          else { selId = l.id; sub = 0; panel(true); }
        };
        list.append(r);
      }
    }

    // Dòng Ảnh nền (khoá, không sửa)
    const bg = el("div", "pts-r pts-bg");
    bg.append(el("span", "pts-b", pic("eye")));
    const bgTh = el("span", "pts-th");
    if (thumbBase) {
      const c = canvas(48, 48);
      c.getContext("2d").drawImage(thumbBase, 0, 0, 48, 48);
      bgTh.append(c);
    }
    bg.append(bgTh, el("span", "pts-nm", L("Ảnh nền")), el("span", "pts-b", pic("lock")));
    list.append(bg);
    b.append(list);

    // Thanh nút dưới: + Thêm · Mặt nạ · Cắt vào · Nhân đôi · Xoá
    const bar = el("div", "pts-bar");
    const ab = (icon, label, fn, off = false) => {
      const q = el("button", "", pic(icon) + `<span>${L(label)}</span>`);
      q.disabled = off;
      q.onclick = fn;
      bar.append(q);
    };
    ab("plus", "Thêm", () => { page = "add"; panel(); });
    ab("mask", "Mặt nạ", () => {
      if (!cur) return;
      if (!cur.mask || cur.mask.kind === "none") setMaskKind(cur, "brush");
      page = "mask"; panel();
    }, !cur);
    ab("clip", cur?.clip ? "Thả ra" : "Cắt vào", () => cur && toggleClip(cur.id), !cur);
    ab("dup", "Nhân đôi", () => cur && duplicateLayer(cur.id), !cur || ly.length >= MAX_LAYERS);
    ab("trash", "Xoá", () => cur && deleteLayer(cur.id), !cur);
    b.append(bar);
  }

  // ——— Trang chọn thêm lớp theo nhóm (Fill, Color, Light, Blur, Other) ———
  function renderAdd(b) {
    const top = el("div", "fr");
    top.append(
      seg(GROUPS.map(([, n]) => [n]), GROUPS.findIndex(g => g[0] === addGrp), k => {
        addGrp = GROUPS[k][0]; store.set("pts.grp", addGrp); panel();
      }),
      ibtn("x", "Đóng", () => { page = "list"; panel(); })
    );
    b.append(top);

    const grid = el("div", "pts-ag");
    const list = (typeof LKINDS !== "undefined" ? LKINDS : []).filter(k => k.g === addGrp && !EXCLUDED.has(k.k));
    for (const k of list) {
      const cell = el("button", "pts-ac", pic(k.k) + `<span>${k.n.replace("/", "/<wbr>")}</span>`);
      cell.onclick = () => addLayer(k.k);
      grid.append(cell);
    }
    b.append(grid);
  }

  // ——— Thanh tiêu đề cho trang Chỉnh / Mặt nạ ———
  function renderHeader(b, l) {
    const h = el("div", "pts-hd");
    const bk = el("button", "pts-bk", pic("back") + `<span>${L("Lớp")}</span>`);
    bk.onclick = () => { page = "list"; panel(); };
    const nm = el("b", "pts-ht");
    nm.textContent = l.name;
    nm.onclick = () => renameLayer(l);
    const s = seg([["Chỉnh"], ["Mặt nạ"]], page === "mask" ? 1 : 0, k => {
      page = k ? "mask" : "props"; panel();
    });
    s.classList.add("pts-hs");
    h.append(bk, nm, s);
    b.append(h);
  }

  // ——— Khung đường cong (Curves) ———
  function renderCurves(w, l) {
    l.curves ||= [[[0, 0], [1, 1]], [[0, 0], [1, 1]], [[0, 0], [1, 1]], [[0, 0], [1, 1]]];
    const chNames = ["RGB", "Đỏ", "Lục", "Lam"], chColors = ["#ffffff", "#ff5d6c", "#4cd964", "#4a9eff"];
    const ch = clamp(sub, 0, 3);
    const top = el("div", "fr");
    top.append(
      seg(chNames.map(n => [n]), ch, k => { sub = k; panel(true); }),
      (() => {
        const q = el("button", "chip", L("Đặt lại"));
        q.onclick = () => {
          l.curves[ch] = [[0, 0], [1, 1]];
          delete st.nly; stepName = "Curves"; draw(); commit(); panel(true);
        };
        return q;
      })()
    );
    w.append(top);

    const svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svgEl.setAttribute("class", "pts-cv");
    svgEl.setAttribute("viewBox", "0 0 240 140");
    let dragIdx = -1, tapRec = null;

    const drawCv = () => {
      const pts = l.curves[ch] || [[0, 0], [1, 1]];
      const W = 240, H = 140, pad = 10, iw = W - pad * 2, ih = H - pad * 2;
      const X = v => (pad + v * iw).toFixed(1), Y = v => (pad + (1 - v) * ih).toFixed(1);
      let g = "";
      for (let i = 0; i <= 4; i++) {
        g += `M${X(i / 4)} ${pad}V${pad + ih}M${pad} ${Y(i / 4)}H${pad + iw}`;
      }
      const T = typeof curveLUT === "function" ? curveLUT(pts) : null;
      let path = "";
      for (let i = 0; i <= 64; i++) {
        const x = i / 64, y = T ? T[i * 4] : x;
        path += (i ? "L" : "M") + X(x) + " " + Y(y);
      }
      const col = chColors[ch];
      svgEl.innerHTML =
        `<path d="${g}" stroke="#ffffff26" stroke-width=".7"/>` +
        `<path d="M${X(0)} ${Y(0)}L${X(1)} ${Y(1)}" stroke="#ffffff33" stroke-width=".8"/>` +
        `<path d="${path}" stroke="${col}" stroke-width="2" fill="none"/>` +
        pts.map((q, i) => `<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="6" fill="${i === dragIdx ? col : "#1c1c1e"}" stroke="${col}" stroke-width="2"/>`).join("");
    };

    svgEl.onpointerdown = e => {
      e.stopPropagation();
      svgEl.setPointerCapture(e.pointerId);
      const r = svgEl.getBoundingClientRect(), k = Math.min(r.width / 240, r.height / 140), iw = 220 * k, ih = 120 * k, padX = (r.width - iw) / 2, padY = (r.height - ih) / 2;      // hình giữ tỉ lệ, nằm giữa khung
      const toPt = ev => [clamp((ev.clientX - r.left - padX) / iw), clamp(1 - (ev.clientY - r.top - padY) / ih)];
      let pts = (l.curves[ch] || [[0, 0], [1, 1]]).map(q => q.slice());
      let best = -1, bd = 24, mv = false;
      pts.forEach((q, i) => {
        const d = Math.hypot(padX + q[0] * iw - (e.clientX - r.left), padY + (1 - q[1]) * ih - (e.clientY - r.top));
        if (d < bd) { bd = d; best = i; }
      });
      if (best < 0) {
        const np = toPt(e), j = pts.findIndex(q => Math.abs(q[0] - np[0]) < .0099);
        if (j >= 0) { pts[j] = [pts[j][0], np[1]]; dragIdx = j; }      // ngay trên hay dưới một điểm có sẵn: dời điểm đó, không thêm điểm trùng chỗ
        else { pts.push(np); pts.sort((a, b) => a[0] - b[0]); dragIdx = pts.indexOf(np); }
        mv = true;
      } else {
        dragIdx = best;
      }
      const put = () => { l.curves[ch] = pts; delete st.nly; dragging = true; draw(); drawCv(); };
      if (mv) put();
      svgEl.onpointermove = ev => {
        if (dragIdx < 0) return;
        if (!mv && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return;
        mv = true;
        if ((ev.clientY < r.top - 24 || ev.clientY > r.bottom + 24) && dragIdx > 0 && dragIdx < pts.length - 1 && pts.length > 2) {
          pts.splice(dragIdx, 1); dragIdx = -1; return put();
        }
        const q = toPt(ev);
        const lo = dragIdx > 0 ? pts[dragIdx - 1][0] + 0.01 : 0;
        const hi = dragIdx < pts.length - 1 ? pts[dragIdx + 1][0] - 0.01 : 1;
        pts[dragIdx] = [clamp(q[0], lo, hi), q[1]];
        put();
      };
      svgEl.onpointerup = svgEl.onpointercancel = v => {
        svgEl.onpointermove = svgEl.onpointerup = svgEl.onpointercancel = null;
        if (v?.type === "pointercancel") tapRec = null;
        else if (!mv && dragIdx >= 0) {
          const now = Date.now();
          if (tapRec && tapRec[0] === dragIdx && now - tapRec[1] < 380) {
            if (dragIdx > 0 && dragIdx < pts.length - 1) pts.splice(dragIdx, 1); else pts[dragIdx] = dragIdx ? [1, 1] : [0, 0];
            l.curves[ch] = pts; mv = true; tapRec = null;
          } else tapRec = [dragIdx, now];
        }
        dragIdx = -1; dragging = false;
        if (mv) { stepName = "Curves"; draw(); commit(); }
        drawCv();
      };
    };
    drawCv();
    w.append(svgEl, toggleRow(l, "lumOnly", "Chỉ đổi sáng", 0), el("p", "hint", L("Chạm đường để thêm điểm, kéo ra ngoài để xoá")));
  }

  // ——— Trang chỉnh thông số lớp ———
  function renderProps(b, l) {
    renderHeader(b, l);
    const w = el("div", "pts-sc");

    switch (l.kind) {
      case "solidColor": {
        w.append(colorRow(l, "c", "Màu"));
        const sw = el("div", "pts-swg");
        for (const h of SOLID_SWATCHES) {
          const R = (h >> 16 & 255) / 255, G = (h >> 8 & 255) / 255, B = (h & 255) / 255;
          const q = el("button", "pts-swb");
          q.style.background = rgbToHex(R, G, B);
          q.setAttribute("aria-label", rgbToHex(R, G, B));
          q.onclick = () => { l.p.cR = R; l.p.cG = G; l.p.cB = B; delete st.nly; stepName = l.name; draw(); commit(); panel(true); };
          sw.append(q);
        }
        w.append(sw);
        break;
      }
      case "gradient":
        w.append(
          colorRow(l, "c", "Màu"),
          paramSlider(l, "angle", "Góc", -180, 180, 90, 1, null, v => Math.round(v) + "°"),
          paramSlider(l, "pos", "Vị trí", 0, 1, 0.25, 0.01),
          paramSlider(l, "spread", "Độ trải", 0.05, 1.5, 0.5, 0.01)
        );
        break;
      case "pattern": {
        const pr = el("div", "row");
        PATTERNS.forEach((n, i) => {
          const on = Math.round(l.p.type ?? 0) === i;
          const q = el("button", "chip" + (on ? " on" : ""), L(n));
          q.onclick = () => { l.p.type = i; delete st.nly; stepName = l.name; draw(); commit(); panel(true); };
          pr.append(q);
        });
        w.append(
          pr,
          colorRow(l, "c", "Màu"),
          paramSlider(l, "size", "Cỡ", 0.3, 20, 2, 0.1),
          paramSlider(l, "density", "Mật độ", 0, 100, 60, 1),
          paramSlider(l, "angle", "Góc", -90, 90, 0, 1, null, v => Math.round(v) + "°")
        );
        break;
      }
      case "levels": {
        const ch = clamp(sub, 0, 3), pre = ["", "R.", "G.", "B."][ch];
        const fr = el("div", "fr");
        fr.append(seg([["RGB"], ["Đỏ"], ["Lục"], ["Lam"]], ch, k => { sub = k; panel(true); }));
        w.append(fr);
        // Khung xem trước đường chuyển mức
        const cv = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        cv.setAttribute("class", "pts-lv"); cv.setAttribute("viewBox", "0 0 200 50"); cv.setAttribute("preserveAspectRatio", "none");
        const veLv = () => {
        const ib = (l.p[pre + "inB"] ?? 0) / 255, iw = Math.max(ib + 0.004, (l.p[pre + "inW"] ?? 255) / 255);
        const gm = Math.max(0.1, l.p[pre + "gamma"] ?? 1), ob = (l.p[pre + "outB"] ?? 0) / 255, ow = (l.p[pre + "outW"] ?? 255) / 255;
        let path = "";
        for (let i = 0; i <= 40; i++) {
          const x = i / 40, t = clamp((x - ib) / (iw - ib)), y = ob + Math.pow(t, 1 / gm) * (ow - ob);
          path += (i ? "L" : "M") + (x * 200).toFixed(1) + " " + ((1 - clamp(y)) * 46 + 2).toFixed(1);
        }
        cv.innerHTML = `<path d="M0 48L200 2" stroke="#ffffff26" vector-effect="non-scaling-stroke"/><path d="${path}" stroke="${["#fff", "#ff5d6c", "#4cd964", "#4a9eff"][ch]}" stroke-width="2" vector-effect="non-scaling-stroke" fill="none"/>`;
        };
        veLv(); w.addEventListener("input", veLv); w.addEventListener("dblclick", () => setTimeout(veLv));
        w.append(
          cv,
          paramSlider(l, pre + "inB", "Đen vào", 0, 255, 0, 1),
          paramSlider(l, pre + "gamma", "Gamma", 0.1, 3, 1, 0.01),
          paramSlider(l, pre + "inW", "Trắng vào", 0, 255, 255, 1),
          paramSlider(l, pre + "outB", "Đen ra", 0, 255, 0, 1),
          paramSlider(l, pre + "outW", "Trắng ra", 0, 255, 255, 1)
        );
        break;
      }
      case "curves":
        renderCurves(w, l);
        break;
      case "hueSat": {
        const bandIdx = clamp(sub, 0, 6);
        const d = el("div", "dots");
        HSL_BANDS.forEach(([n, col], i) => {
          const q = el("button", i === bandIdx ? "on" : "", `<b style="background:${col}"></b>`);
          q.setAttribute("aria-label", L(n));
          q.onclick = () => { sub = i; panel(true); };
          d.append(q);
        });
        w.append(d);
        if (bandIdx === 0) {
          w.append(
            paramSlider(l, "hue", "Sắc màu", -180, 180, 0, 1, RAINBOW),
            paramSlider(l, "sat", "Độ đậm", -100, 100, 0, 1, "linear-gradient(90deg,#666,#e5484d)"),
            paramSlider(l, "light", "Độ sáng", -100, 100, 0, 1, "linear-gradient(90deg,#111,#eee)"),
            paramSlider(l, "calm", "Dịu chỗ rực", 0, 100, 0, 1),
            toggleRow(l, "colorize", "Tô màu (Colorize)", 0)
          );
        } else {
          const i = bandIdx - 1, col = HSL_BANDS[bandIdx][1];
          w.append(
            paramSlider(l, "h" + i, "Sắc màu", -60, 60, 0, 1),
            paramSlider(l, "s" + i, "Độ đậm", -100, 100, 0, 1, `linear-gradient(90deg,#666,${col})`),
            paramSlider(l, "l" + i, "Độ sáng", -100, 100, 0, 1, `linear-gradient(90deg,#111,${col},#eee)`)
          );
        }
        break;
      }
      case "colorBalance": {
        const z = clamp(sub, 0, 2), pre = ["s", "m", "h"][z];
        const fr = el("div", "fr");
        fr.append(seg([["Vùng tối"], ["Trung tính"], ["Vùng sáng"]], z, k => { sub = k; panel(true); }));
        w.append(
          fr,
          paramSlider(l, pre + "CR", "Lơ ↔ Đỏ", -100, 100, 0, 1, "linear-gradient(90deg,#0cc,#e5484d)"),
          paramSlider(l, pre + "MG", "Hồng ↔ Lục", -100, 100, 0, 1, "linear-gradient(90deg,#e066c4,#4cb05a)"),
          paramSlider(l, pre + "YB", "Vàng ↔ Lam", -100, 100, 0, 1, "linear-gradient(90deg,#e6c73c,#4a86e0)"),
          toggleRow(l, "preserve", "Giữ độ sáng", 1)
        );
        break;
      }
      case "blackWhite": {
        const pr = el("div", "row");
        for (const [n, vals] of BW_PRESETS) {
          const on = Object.entries(vals).every(([k, v]) => Math.abs((l.p[k] ?? 0) - v) < 0.5);
          const q = el("button", "chip" + (on ? " on" : ""), L(n));
          q.onclick = () => { Object.assign(l.p, vals); delete st.nly; stepName = l.name; draw(); commit(); panel(true); };
          pr.append(q);
        }
        w.append(
          pr,
          paramSlider(l, "reds", "Đỏ", -200, 300, 40, 1, "linear-gradient(90deg,#111,#e5484d)"),
          paramSlider(l, "yellows", "Vàng", -200, 300, 60, 1, "linear-gradient(90deg,#111,#e6c73c)"),
          paramSlider(l, "greens", "Lục", -200, 300, 40, 1, "linear-gradient(90deg,#111,#4cb05a)"),
          paramSlider(l, "cyans", "Lơ", -200, 300, 60, 1, "linear-gradient(90deg,#111,#3fb8b0)"),
          paramSlider(l, "blues", "Lam", -200, 300, 20, 1, "linear-gradient(90deg,#111,#4a86e0)"),
          paramSlider(l, "magentas", "Tím hồng", -200, 300, 80, 1, "linear-gradient(90deg,#111,#d960ac)"),
          paramSlider(l, "tintS", "Phủ màu", 0, 100, 0, 1),
          paramSlider(l, "tintH", "Sắc màu", 0, 360, 35, 1, RAINBOW)
        );
        break;
      }
      case "photoFilter": {
        const pr = el("div", "row");
        for (const [n, R, G, B] of PF_PRESETS) {
          const q = el("button", "chip", L(n));
          q.onclick = () => { l.p.cR = R; l.p.cG = G; l.p.cB = B; delete st.nly; stepName = l.name; draw(); commit(); panel(true); };
          pr.append(q);
        }
        w.append(
          pr,
          colorRow(l, "c", "Màu kính lọc"),
          paramSlider(l, "density", "Mật độ", 0, 100, 25, 1, null, v => Math.round(v) + "%"),
          toggleRow(l, "preserve", "Giữ độ sáng", 1)
        );
        break;
      }
      case "channelMixer": {
        const c = clamp(sub, 0, 2), pre = ["R", "G", "B"][c];
        const fr = el("div", "fr");
        fr.append(seg([["Kênh Đỏ"], ["Kênh Lục"], ["Kênh Lam"]], c, k => { sub = k; panel(true); }));
        w.append(
          fr,
          paramSlider(l, pre + "R", "Đỏ", -200, 200, pre === "R" ? 100 : 0, 1, "linear-gradient(90deg,#111,#e5484d)"),
          paramSlider(l, pre + "G", "Lục", -200, 200, pre === "G" ? 100 : 0, 1, "linear-gradient(90deg,#111,#4cb05a)"),
          paramSlider(l, pre + "B", "Lam", -200, 200, pre === "B" ? 100 : 0, 1, "linear-gradient(90deg,#111,#4a86e0)"),
          paramSlider(l, pre + "c", "Hằng số", -200, 200, 0, 1),
          toggleRow(l, "mono", "Đơn sắc (Monochrome)", 0)
        );
        break;
      }
      case "selectiveColor": {
        const idx = clamp(sub, 0, 8), row = el("div", "row");
        SEL_BANDS.forEach((n, i) => {
          const q = el("button", "chip" + (i === idx ? " on" : ""), L(n));
          q.onclick = () => { sub = i; panel(true); };
          row.append(q);
        });
        w.append(
          row,
          paramSlider(l, "c" + idx, "Cyan", -100, 100, 0, 1, "linear-gradient(90deg,#e5484d,#0cc)"),
          paramSlider(l, "m" + idx, "Magenta", -100, 100, 0, 1, "linear-gradient(90deg,#4cb05a,#e066c4)"),
          paramSlider(l, "y" + idx, "Yellow", -100, 100, 0, 1, "linear-gradient(90deg,#4a86e0,#e6c73c)"),
          paramSlider(l, "k" + idx, "Black", -100, 100, 0, 1, "linear-gradient(90deg,#eee,#111)"),
          toggleRow(l, "absolute", "Tuyệt đối (Absolute)", 0)
        );
        break;
      }
      case "gradientMap":
        w.append(
          colorRow(l, "a", "Màu tối"),
          colorRow(l, "b", "Màu sáng"),
          toggleRow(l, "reverse", "Đảo chiều", 0)
        );
        break;
      case "invert":
        w.append(el("p", "hint", L("Đảo toàn bộ màu. Dùng mặt nạ để giới hạn vùng.")));
        break;
      case "sunlight":
        w.append(
          el("p", "hint", L("Kéo chấm ☀ trên ảnh để đặt vị trí mặt trời")),
          paramSlider(l, "power", "Cường độ", 0, 100, 55, 1),
          paramSlider(l, "size", "Độ lớn quầng", 0.1, 1.2, 0.55, 0.01),
          paramSlider(l, "warm", "Độ ấm", 0, 100, 60, 1, "linear-gradient(90deg,#eee,#ff9500)"),
          paramSlider(l, "rays", "Tia nắng", 0, 100, 20, 1),
          paramSlider(l, "flare", "Loé ống kính", 0, 100, 0, 1),
          paramSlider(l, "haze", "Sương nắng", 0, 100, 25, 1),
          paramSlider(l, "shade", "Bóng mát", 0, 100, 35, 1)
        );
        break;
      default: {
        // Tự sinh thanh kéo từ LKINDS cho các loại còn lại (brightness, exposure, vibrance, tone, calibration, light, posterize, threshold, gaussianBlur, motionBlur, lensBlur, sharpen, noise)
        const def = kindDef(l.kind);
        if (def) {
          for (const [k, label, mn, mx, d] of def.p) {
            if (k === "skin" && mn === 0 && mx === 1) { w.append(toggleRow(l, k, label, d)); continue; }
            const tr = k === "hue" && mx === 360 ? RAINBOW : undefined;
            w.append(paramSlider(l, k, label, mn, mx, d, undefined, tr));
          }
        }
        break;
      }
    }

    b.append(w, blendBar(l));
  }

  // ——— Trang chỉnh mặt nạ ———
  function renderMask(b, l) {
    renderHeader(b, l);
    l.mask ||= { kind: "none", invert: false, feather: 0.15, x0: 0.5, y0: 0.15, x1: 0.5, y1: 0.65, r: 0.35, lo: 0.6, hi: 1.0, density: 1.0, bitmap: null };
    const mk = l.mask, w = el("div", "pts-sc");

    const kinds = [["none", "Không"], ["linear", "Tuyến tính"], ["radial", "Tròn"], ["luminance", "Độ sáng"], ["brush", "Cọ vẽ"]];
    const kr = el("div", "row");
    for (const [k, n] of kinds) {
      const q = el("button", "chip" + (mk.kind === k ? " on" : ""), L(n));
      q.onclick = () => setMaskKind(l, k);
      kr.append(q);
    }
    w.append(kr);

    const tr = el("div", "row");
    const invBtn = el("button", "chip" + (mk.invert ? " on" : ""), L(mk.invert ? "Đã đảo" : "Đảo ngược"));
    invBtn.disabled = mk.kind === "none";
    invBtn.onclick = () => { mk.invert = !mk.invert; stepName = "Mặt nạ"; draw(); commit(); panel(true); };
    const redBtn = el("button", "chip" + (maskRed ? " on" : ""), L("Hiện mặt nạ"));
    redBtn.disabled = mk.kind === "none";
    redBtn.onclick = () => { maskRed = !maskRed; ptsOverlay(); panel(true); };
    tr.append(invBtn, redBtn);
    w.append(tr);

    const resetSlider = (s, fn) => { s.ondblclick = () => { fn(); panel(true); }; return s; };
    if (mk.kind === "brush") {
      const br = el("div", "row");
      const b1 = el("button", "chip" + (!brushErase ? " on" : ""), L("Tô thêm"));
      b1.onclick = () => { brushErase = false; panel(true); };
      const b2 = el("button", "chip" + (brushErase ? " on" : ""), L("Xoá bớt"));
      b2.onclick = () => { brushErase = true; panel(true); };
      const b3 = el("button", "chip", L("Tô kín"));
      b3.onclick = () => fillBrushMask(l, true);
      const b4 = el("button", "chip", L("Xoá sạch"));
      b4.onclick = () => fillBrushMask(l, false);
      br.append(b1, b2, b3, b4);
      w.append(
        br,
        resetSlider(slider("Cỡ cọ", () => brushSize * 100, v => { brushSize = v / 100; store.set("pts.bsize", brushSize); }, 0.5, 30, 0.5, null, v => v.toFixed(1)), () => { brushSize = 0.06; store.set("pts.bsize", brushSize); }),
        resetSlider(slider("Độ cứng", () => brushHard * 100, v => { brushHard = v / 100; store.set("pts.bhard", brushHard); }, 0, 100, 1, null, v => Math.round(v) + "%"), () => { brushHard = 0.4; store.set("pts.bhard", brushHard); }),
        resetSlider(slider("Độ chảy", () => brushFlow * 100, v => { brushFlow = v / 100; store.set("pts.bflow", brushFlow); }, 5, 100, 1, null, v => Math.round(v) + "%"), () => { brushFlow = 0.7; store.set("pts.bflow", brushFlow); }),
        el("p", "hint", L("Tô trực tiếp lên ảnh bằng ngón tay"))
      );
    } else if (mk.kind === "linear") {
      w.append(el("p", "hint", L("Kéo 2 chấm trên ảnh: chấm đặc = áp, chấm rỗng = tắt")));
    } else if (mk.kind === "radial") {
      w.append(
        resetSlider(slider("Bán kính", () => (mk.r ?? 0.35) * 100, v => { delete st.nly; mk.r = v / 100; draw(); ptsOverlay(); }, 2, 120, 1, null, v => Math.round(v) + "%"), () => { mk.r = 0.35; stepName = "Mặt nạ"; draw(); commit(); ptsOverlay(); }),
        el("p", "hint", L("Kéo chấm giữa để dời tâm, chấm viền để đổi bán kính"))
      );
    } else if (mk.kind === "luminance") {
      w.append(
        resetSlider(slider("Từ độ sáng", () => (mk.lo ?? 0.6) * 100, v => { delete st.nly; mk.lo = v / 100; draw(); }, 0, 100, 1, "linear-gradient(90deg,#000,#fff)"), () => { mk.lo = 0.6; stepName = "Mặt nạ"; draw(); commit(); }),
        resetSlider(slider("Đến độ sáng", () => (mk.hi ?? 1) * 100, v => { delete st.nly; mk.hi = v / 100; draw(); }, 0, 100, 1, "linear-gradient(90deg,#000,#fff)"), () => { mk.hi = 1; stepName = "Mặt nạ"; draw(); commit(); })
      );
    }

    if (mk.kind !== "none") {
      w.append(
        resetSlider(slider("Mềm mép", () => (mk.feather ?? 0.15) * 100, v => { delete st.nly; mk.feather = v / 100; draw(); ptsOverlay(); }, 0, 100, 1, null, v => Math.round(v) + "%"), () => { mk.feather = 0.15; stepName = "Mặt nạ"; draw(); commit(); ptsOverlay(); }),
        resetSlider(slider("Đậm nhạt", () => (mk.density ?? 1) * 100, v => { delete st.nly; mk.density = v / 100; draw(); ptsOverlay(); }, 0, 100, 1, null, v => Math.round(v) + "%"), () => { mk.density = 1; stepName = "Mặt nạ"; draw(); commit(); ptsOverlay(); })
      );
    }

    b.append(w);
  }

  // ——— Lớp phủ trên ảnh: tay nắm mặt nạ, chấm mặt trời, phủ đỏ mặt nạ, vẽ cọ ———
  let ovBox = null, ovCanvas = null, ovSvg = null, ovRing = null;
  function ensureOverlayDom() {
    if (ovBox) return;
    ovBox = el("div"); ovBox.id = "ptso"; ovBox.hidden = true;
    ovCanvas = el("canvas"); ovCanvas.id = "ptsm";
    ovSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); ovSvg.id = "ptsv";
    ovRing = el("div"); ovRing.id = "ptsb"; ovRing.hidden = true;
    ovBox.append(ovCanvas, ovSvg, ovRing);
    stage.append(ovBox);
  }

  const toStage = (qx, qy) => [box.x + qx * box.w, box.y + qy * box.h];
  const fromStage = (sx, sy) => [clamp((sx - box.x) / Math.max(1, box.w)), clamp((sy - box.y) / Math.max(1, box.h))];

  function drawMaskRed(l) {
    const show = maskRed && page === "mask" && l && l.mask && l.mask.kind !== "none" && l.mask.kind !== "luminance";
    ovCanvas.hidden = !show;
    if (!show) return;
    const W = Math.max(1, Math.min(240, Math.round(box.w))), H = Math.max(1, Math.min(240, Math.round(box.h)));
    if (ovCanvas.width !== W || ovCanvas.height !== H) { ovCanvas.width = W; ovCanvas.height = H; }
    Object.assign(ovCanvas.style, { left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" });
    const ctx = ovCanvas.getContext("2d"), img = ctx.createImageData(W, H), d = img.data;
    const bmp = l.mask.kind === "brush" ? decodeMask(l.mask.bitmap) : null;
    const fake = bmp ? { mask: { ...l.mask, bitmap: bmp } } : l;
    for (let y = 0; y < H; y++) {
      const qy = (y + 0.5) / H;
      for (let x = 0; x < W; x++) {
        const w = matNa(fake, (x + 0.5) / W, qy, null, box.w, box.h);
        const i = (y * W + x) * 4;
        d[i] = 255; d[i + 1] = 48; d[i + 2] = 48; d[i + 3] = Math.round((1 - w) * 145);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  const radTay = (cx, cy, R) => { const a = Math.max(0, box.x), b = Math.min(box.W, box.x + box.w), c = Math.max(0, box.y), d = Math.min(box.H, box.y + box.h); return [[cx + R, cy], [cx - R, cy], [cx, cy + R], [cx, cy - R]].find(([x, y]) => x >= a + 10 && x <= b - 10 && y >= c + 10 && y <= d - 10) || [clamp(cx + R, a + 14, b - 14), clamp(cy, c + 14, d - 14)]; };
  function getHandles(l) {
    if (!l || !l.visible) return [];
    const out = [], mk = l.mask || {};
    if (l.kind === "sunlight" && page !== "mask") {
      const [sx, sy] = toStage(l.p.x ?? 0.82, l.p.y ?? 0.08);
      out.push({ id: "sun", x: sx, y: sy });
    }
    if (mk.kind === "linear") {
      const [ax, ay] = toStage(mk.x0 ?? 0.5, mk.y0 ?? 0.15);
      const [bx, by] = toStage(mk.x1 ?? 0.5, mk.y1 ?? 0.65);
      out.push({ id: "lin0", x: ax, y: ay }, { id: "lin1", x: bx, y: by });
    } else if (mk.kind === "radial") {
      const [cx, cy] = toStage(mk.x0 ?? 0.5, mk.y0 ?? 0.5);
      const Rpx = (mk.r ?? 0.35) * Math.max(box.w, box.h);
      const [rx, ry] = radTay(cx, cy, Rpx); out.push({ id: "radC", x: cx, y: cy }, { id: "radR", x: rx, y: ry });
    }
    return out;
  }

  function ptsOverlay() {
    ensureOverlayDom();
    const active = !!S && tab === "pts" && !gopen && !hold && !cmp && !curveOn && !wbOn && homeGen < 0;
    const l = active ? curLayer() : null;
    ovBox.hidden = !active || !l || !l.visible;
    if (ovBox.hidden) { ovRing.hidden = true; return; }
    drawMaskRed(l);
    ovSvg.setAttribute("viewBox", `0 0 ${box.W || 1} ${box.H || 1}`);
    const mk = l.mask || {};
    let svg = "";
    const painting = page === "mask" && mk.kind === "brush";
    if (!painting) {
      if (mk.kind === "linear") {
        const [ax, ay] = toStage(mk.x0 ?? 0.5, mk.y0 ?? 0.15), [bx, by] = toStage(mk.x1 ?? 0.5, mk.y1 ?? 0.65);
        svg += `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#0008" stroke-width="3" stroke-dasharray="5 4"/>` +
          `<line x1="${ax}" y1="${ay}" x2="${bx}" y2="${by}" stroke="#fff" stroke-width="1.5" stroke-dasharray="5 4"/>` +
          `<circle cx="${ax}" cy="${ay}" r="10" fill="#fff" stroke="#0009" stroke-width="2"/>` +
          `<circle cx="${bx}" cy="${by}" r="10" fill="#0005" stroke="#fff" stroke-width="2.2"/>`;
      } else if (mk.kind === "radial") {
        const [cx, cy] = toStage(mk.x0 ?? 0.5, mk.y0 ?? 0.5), R = (mk.r ?? 0.35) * Math.max(box.w, box.h), [tx, ty] = radTay(cx, cy, R);
        svg += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#0008" stroke-width="3" stroke-dasharray="5 4"/>` +
          `<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="#fff" stroke-width="1.5" stroke-dasharray="5 4"/>` +
          `<circle cx="${cx}" cy="${cy}" r="9" fill="#fff" stroke="#0009" stroke-width="2"/>` +
          `<circle cx="${tx}" cy="${ty}" r="8" fill="#4c5cc5" stroke="#fff" stroke-width="2"/>`;
      }
      if (l.kind === "sunlight" && page !== "mask") {
        const [sx, sy] = toStage(l.p.x ?? 0.82, l.p.y ?? 0.08);
        svg += `<circle cx="${sx}" cy="${sy}" r="13" fill="#ffbe3bcc" stroke="#fff" stroke-width="2"/>` +
          `<circle cx="${sx}" cy="${sy}" r="3.5" fill="#fff"/>`;
      }
    }
    ovSvg.innerHTML = svg;
  }

  // ——— Tương tác trên #stage: kéo tay nắm mặt nạ & vẽ cọ mặt nạ (hỗ trợ phóng to, cắt, xoay) ———
  let act = null, brushBuf = null, lastPt = null, lastPack = 0, downIds = new Set();

  function dab(buf, x, y, erase) {
    const { w, h, data } = buf;
    const R = Math.max(1.2, brushSize * Math.max(w, h));
    const R0 = R * brushHard;
    const cx = x * (w - 1), cy = y * (h - 1);
    const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(w - 1, Math.ceil(cx + R));
    const y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(h - 1, Math.ceil(cy + R));
    const tgt = erase ? 0 : 255, flow = brushFlow * 0.5;
    for (let py = y0; py <= y1; py++) {
      const dy = py - cy, row = py * w;
      for (let px = x0; px <= x1; px++) {
        const d = Math.hypot(px - cx, dy);
        if (d >= R) continue;
        let f = d <= R0 ? 1 : 1 - (d - R0) / Math.max(1e-4, R - R0);
        f = f * f * (3 - 2 * f);
        const a = clamp(f * flow), idx = row + px;
        data[idx] = Math.round(data[idx] + (tgt - data[idx]) * a);
      }
    }
  }

  function strokeTo(l, qx, qy) {
    if (!brushBuf) return;
    const effErase = l.mask.invert ? !brushErase : brushErase;
    const p0 = lastPt || [qx, qy];
    const dist = Math.hypot(qx - p0[0], qy - p0[1]);
    const step = Math.max(0.002, brushSize * 0.25);
    const n = Math.max(1, Math.ceil(dist / step));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      dab(brushBuf, p0[0] + (qx - p0[0]) * t, p0[1] + (qy - p0[1]) * t, effErase);
    }
    lastPt = [qx, qy];
    const now = performance.now();
    if (now - lastPack > 30) {
      lastPack = now;
      l.mask.bitmap = encodeMask(brushBuf.w, brushBuf.h, brushBuf.data);
      dragging = true;
      draw();
      if (maskRed) drawMaskRed(l);
    }
  }

  function showRing(sx, sy) {
    const D = Math.max(8, brushSize * 2 * Math.max(box.w, box.h));
    ovRing.hidden = false;
    Object.assign(ovRing.style, { left: sx + "px", top: sy + "px", width: D + "px", height: D + "px" });
  }

  function endAct(ok) {
    if (!act) return;
    const a = act; act = null;
    ovRing.hidden = true;
    dragging = false;
    if (a.k === "brush" && brushBuf) {
      const bo = !ok && performance.now() - a.t < 400;      // vừa chấm đã đặt ngón thứ hai hay bị huỷ: bỏ nét chấm nhầm
      a.l.mask.bitmap = bo ? a.b0 : encodeMask(brushBuf.w, brushBuf.h, brushBuf.data);
      brushBuf = null; lastPt = null; stepName = "Mặt nạ"; draw(); if (!bo) commit(); ptsOverlay();
    } else if (a.k === "handle" && a.mv) {
      stepName = a.id === "sun" ? "Sun Light" : "Mặt nạ";
      draw(); commit(); ptsOverlay();
    }
  }

  stage.addEventListener("pointerdown", e => {
    if (e.isPrimary) { downIds.clear(); if (act) endAct(false); }      // ngón đầu của lượt chạm mới: bỏ dấu ngón cũ bị rơi sự kiện nhả
    downIds.add(e.pointerId);
    if (downIds.size > 1) { if (act) { const { pid, at } = act; endAct(false); pts.clear(); pts.set(pid, at); } return; }      // 2 ngón: trao ngón đầu cho phần chụm phóng to
    if (!S || tab !== "pts" || gopen || busy || areaOn || curveOn || wbOn || cmp || hold || homeGen >= 0) return;
    if (e.target.closest("button, #zp, #pk")) return;
    const l = curLayer();
    if (!l || !l.visible) return;
    const [sx, sy] = rel(e);
    const painting = page === "mask" && l.mask?.kind === "brush";
    if (!painting) {
      const hit = getHandles(l).map(h => ({ ...h, d: Math.hypot(h.x - sx, h.y - sy) })).filter(h => h.d < 28).sort((a, b) => a.d - b.d)[0];
      if (hit) {
        e.stopImmediatePropagation();
        try { stage.setPointerCapture(e.pointerId); } catch { }
        act = { k: "handle", id: hit.id, l, pid: e.pointerId, mv: false, at: [sx, sy] };
        if (hit.id === "radR") { const [cx, cy] = toStage(l.mask.x0 ?? 0.5, l.mask.y0 ?? 0.5); act.r0 = l.mask.r ?? 0.35; act.d0 = Math.max(8, Math.hypot(sx - cx, sy - cy)); }
        return;
      }
    } else {
      if (sx < box.x - 20 || sx > box.x + box.w + 20 || sy < box.y - 20 || sy > box.y + box.h + 20) return;
      e.stopImmediatePropagation();
      try { stage.setPointerCapture(e.pointerId); } catch { }
      brushBuf = decodeMask(l.mask.bitmap) || newMaskBuf(0);
      { const day = l.mask.invert ? 0 : 255; if (!brushErase && brushBuf.data.every(v => v === day)) brushBuf.data.fill(255 - day); }      // mặt nạ đang đầy: tô thêm thì bắt đầu từ trống, chỉ chỗ tô mới có tác dụng
      lastPt = null; lastPack = 0;
      act = { k: "brush", l, pid: e.pointerId, t: performance.now(), b0: l.mask.bitmap, at: [sx, sy] };
      const [qx, qy] = fromStage(sx, sy);
      showRing(sx, sy);
      strokeTo(l, qx, qy);
    }
  }, true);

  stage.addEventListener("pointermove", e => {
    if (!act || act.pid !== e.pointerId) return;
    e.stopImmediatePropagation();
    const [sx, sy] = rel(e), [qx, qy] = fromStage(sx, sy); act.at = [sx, sy];
    if (act.k === "brush") {
      showRing(sx, sy);
      strokeTo(act.l, qx, qy);
    } else if (act.k === "handle") {
      act.mv = true;
      const l = act.l, mk = l.mask;
      if (act.id === "sun") { l.p.x = qx; l.p.y = qy; }
      else if (act.id === "lin0") { mk.x0 = qx; mk.y0 = qy; }
      else if (act.id === "lin1") { mk.x1 = qx; mk.y1 = qy; }
      else if (act.id === "radC") { mk.x0 = qx; mk.y0 = qy; }
      else if (act.id === "radR") {
        const [cx, cy] = toStage(mk.x0 ?? 0.5, mk.y0 ?? 0.5);
        mk.r = clamp(act.r0 * Math.hypot(sx - cx, sy - cy) / act.d0, 0.02, Math.max(1.2, act.r0));
      }
      delete st.nly;
      dragging = true;
      draw();
      ptsOverlay();
    }
  }, true);

  const onUp = e => {
    downIds.delete(e.pointerId);
    if (!act || act.pid !== e.pointerId) return;
    e.stopImmediatePropagation();
    endAct(e.type === "pointerup");
  };
  stage.addEventListener("pointerup", onUp, true);
  stage.addEventListener("pointercancel", onUp, true);

  // ——— Làm sạch dữ liệu lớp khi nạp từ preset / dán chỉnh sửa ———
  function ptsCleanLayers(arr) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const raw of arr.slice(0, MAX_LAYERS)) {
      if (!raw || typeof raw !== "object" || EXCLUDED.has(raw.kind)) continue;
      const base = lopMoi(raw.kind);
      if (!base) continue;
      base.id = typeof raw.id === "string" && raw.id ? raw.id : base.id;
      base.name = typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 40) : base.name;
      base.visible = raw.visible !== false;
      base.opacity = clamp(Number.isFinite(raw.opacity) ? raw.opacity : base.opacity, 0, 1);
      base.blend = typeof BLENDS !== "undefined" && BLENDS.includes(raw.blend) ? raw.blend : base.blend;
      base.clip = !!raw.clip;
      if (raw.p && typeof raw.p === "object") {
        for (const k in raw.p) if (Number.isFinite(raw.p[k])) base.p[k] = raw.p[k];
      }
      if (Array.isArray(raw.curves) && raw.curves.length === 4) {
        base.curves = raw.curves.map(c => {
          const ps = Array.isArray(c) ? c.filter(q => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(q => [clamp(q[0]), clamp(q[1])]).sort((a, b) => a[0] - b[0]) : [];
          return ps.length >= 2 ? ps : [[0, 0], [1, 1]];
        });
      }
      if (raw.mask && typeof raw.mask === "object") {
        const mk = raw.mask;
        base.mask.kind = ["none", "linear", "radial", "luminance", "brush"].includes(mk.kind) ? mk.kind : "none";
        base.mask.invert = !!mk.invert;
        base.mask.feather = clamp(Number.isFinite(mk.feather) ? mk.feather : 0.15, 0, 1);
        base.mask.density = clamp(Number.isFinite(mk.density) ? mk.density : 1, 0, 1);
        const goc = mk.g && typeof mk.g === "object" && mk.g.z === lyDau(mk) ? mk.g : mk;      // chưa sửa gì từ lúc cắt: lấy bản gốc, không lấy bản đã quy theo khung cắt
        for (const k of ["x0", "y0", "x1", "y1"]) if (Number.isFinite(goc[k])) base.mask[k] = clamp(goc[k], -9, 10);
        for (const k of ["lo", "hi"]) if (Number.isFinite(mk[k])) base.mask[k] = clamp(mk[k], 0, 1);
        if (Array.isArray(goc.k) && (goc.k.length === 7 || goc.k.length === 11) && goc.k.every(Number.isFinite)) base.mask.k = goc.k.slice();
        if (Number.isFinite(goc.r)) base.mask.r = clamp(goc.r, 0.002, 20);
        base.mask.bitmap = typeof goc.bitmap === "string" ? goc.bitmap : typeof mk.bitmap === "string" ? mk.bitmap : typeof mk.bmp === "string" ? mk.bmp : null;
      }
      out.push(base);
    }
    if (out.length && out[0].clip) out[0].clip = false;
    return out;
  }

  // ——— Hàm dựng bảng PTs (được ui.js gọi khi tab === "pts") ———
  function ptsPanel(b) {
    const l = curLayer();
    if (!l && page !== "add") page = "list";
    if (page === "add") renderAdd(b);
    else if (page === "props" && l) renderProps(b, l);
    else if (page === "mask" && l) renderMask(b, l);
    else renderList(b);
    ptsOverlay();
  }

  window.ptsPanel = ptsPanel;
  window.ptsOverlay = ptsOverlay;
  window.ptsCleanLayers = ptsCleanLayers;
})();
