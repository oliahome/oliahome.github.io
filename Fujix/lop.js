// lớp kiểu Photoshop (mục PTs của app iOS) — thuần JS, không thư viện ngoài, chạy trên Safari iPhone & Node.
// Công thức chép theo app11/swift/Layers.swift, LayerContent.swift, SunLight.swift và core.js (Calibration).
// Lưu ý không gian màu:
//   - cube() / curveImage() trong CoreImage dùng Renderer.srgb → tính trên sRGB 0–1.
//   - Các filter CoreImage (CIColorControls, CIExposureAdjust, CIVibrance, CIColorMatrix,
//     CIColorInvert, CIColorPosterize, toàn bộ CI*BlendMode) mặc định chạy trên linear sRGB.

const _clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const _dec = s => { s = _clamp(s); return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
const _enc = l => { l = l < 0 ? 0 : l; return l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055; };
const _lum = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
const _lum709 = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const _sstep = (a, b, x) => { const t = _clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

function _rgb2hsl(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx <= mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h;
  if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (mx === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function _hsl2rgb(h0, s, l) {
  if (s <= 0) return [l, l, l];
  const h = (((h0 % 360) + 360) % 360) / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t0 => {
    let t = t0;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)];
}

function _bandW(h, center) {
  let d = Math.abs(h - center) % 360;
  if (d > 180) d = 360 - d;
  return d <= 15 ? 1 : Math.max(0, 1 - (d - 15) / 30);
}

// Nội suy đường cong mượt monotone cubic Hermite (giống Layers.spline của app)
function _spline(pts0) {
  const pts = pts0.map(p => Array.isArray(p) ? [p[0], p[1]] : [p.x, p.y]).sort((a, b) => a[0] - b[0]);
  if (pts.length < 2) return x => x;
  const n = pts.length;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const d = new Array(n - 1), m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / Math.max(1e-6, xs[i + 1] - xs[i]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; }
  return x => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let k = 0;
    while (k < n - 2 && x > xs[k + 1]) k++;
    const h = xs[k + 1] - xs[k], t = (x - xs[k]) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}

// MARK: - Danh sách 27 loại lớp kiểu Photoshop (đúng tên, khoảng kéo, mặc định từ Layers.swift & LayersView.swift)
const LKINDS = [
  // fill
  { k: 'solidColor', n: 'Solid Color', g: 'fill',
    p: [['cR', 'Red', 0, 1, 1], ['cG', 'Green', 0, 1, 0.75], ['cB', 'Blue', 0, 1, 0.45]],
    o: { opacity: 0.35, blend: 'softLight' } },
  { k: 'gradient', n: 'Gradient', g: 'fill',
    p: [['cR', 'Red', 0, 1, 1], ['cG', 'Green', 0, 1, 0.62], ['cB', 'Blue', 0, 1, 0.3], ['angle', 'Góc', -180, 180, 90], ['pos', 'Vị trí', 0, 1, 0.25], ['spread', 'Độ trải', 0.05, 1.5, 0.5]],
    o: { opacity: 1, blend: 'softLight' } },
  { k: 'pattern', n: 'Pattern', g: 'fill',
    p: [['type', 'Kiểu', 0, 5, 0], ['size', 'Cỡ', 0.3, 20, 2], ['density', 'Mật độ', 0, 100, 60], ['angle', 'Góc', -90, 90, 0], ['cR', 'Red', 0, 1, 1], ['cG', 'Green', 0, 1, 0.96], ['cB', 'Blue', 0, 1, 0.88]],
    o: { opacity: 0.5, blend: 'softLight' } },

  // color
  { k: 'brightness', n: 'Brightness/Contrast', g: 'color',
    p: [['bright', 'Độ sáng', -150, 150, 0], ['contrast', 'Tương phản', -50, 100, 0]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'levels', n: 'Levels', g: 'color',
    p: [['inB', 'Đen vào', 0, 255, 0], ['gamma', 'Gamma', 0.1, 3, 1], ['inW', 'Trắng vào', 0, 255, 255], ['outB', 'Đen ra', 0, 255, 0], ['outW', 'Trắng ra', 0, 255, 255]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'curves', n: 'Curves', g: 'color',
    p: [['lumOnly', 'Chỉ đổi sáng', 0, 1, 0]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'exposure', n: 'Exposure', g: 'color',
    p: [['ev', 'Phơi sáng', -4, 4, 0], ['offset', 'Bù (offset)', -0.3, 0.3, 0], ['gamma', 'Gamma', 0.2, 3, 1]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'vibrance', n: 'Vibrance', g: 'color',
    p: [['vib', 'Vibrance', -100, 100, 0], ['sat', 'Saturation', -100, 100, 0]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'hueSat', n: 'Hue/Saturation', g: 'color',
    p: [
      ['hue', 'Hue (sắc)', -180, 180, 0], ['sat', 'Saturation (đậm)', -100, 100, 0], ['light', 'Lightness (sáng)', -100, 100, 0],
      ['calm', 'Dịu chỗ rực', 0, 100, 0], ['colorize', 'Tô màu (Colorize)', 0, 1, 0],
      ['h0', 'Hue · Đỏ', -60, 60, 0], ['s0', 'Sat · Đỏ', -100, 100, 0], ['l0', 'Light · Đỏ', -100, 100, 0],
      ['h1', 'Hue · Vàng', -60, 60, 0], ['s1', 'Sat · Vàng', -100, 100, 0], ['l1', 'Light · Vàng', -100, 100, 0],
      ['h2', 'Hue · Lục', -60, 60, 0], ['s2', 'Sat · Lục', -100, 100, 0], ['l2', 'Light · Lục', -100, 100, 0],
      ['h3', 'Hue · Lơ', -60, 60, 0], ['s3', 'Sat · Lơ', -100, 100, 0], ['l3', 'Light · Lơ', -100, 100, 0],
      ['h4', 'Hue · Lam', -60, 60, 0], ['s4', 'Sat · Lam', -100, 100, 0], ['l4', 'Light · Lam', -100, 100, 0],
      ['h5', 'Hue · Tím', -60, 60, 0], ['s5', 'Sat · Tím', -100, 100, 0], ['l5', 'Light · Tím', -100, 100, 0]
    ],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'tone', n: 'Main Tone', g: 'color',
    p: [['hue', 'Sắc chủ đạo', 0, 360, 8], ['clean', 'Sạch màu', 0, 100, 60], ['rich', 'Đậm đà', 0, 100, 40], ['lean', 'Nghiêng màu', -100, 100, 0], ['skin', 'Giữ da', 0, 1, 1]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'colorBalance', n: 'Color Balance', g: 'color',
    p: [
      ['sCR', 'Tối · Lơ ↔ Đỏ', -100, 100, 0], ['sMG', 'Tối · Hồng ↔ Lục', -100, 100, 0], ['sYB', 'Tối · Vàng ↔ Lam', -100, 100, 0],
      ['mCR', 'Trung · Lơ ↔ Đỏ', -100, 100, 0], ['mMG', 'Trung · Hồng ↔ Lục', -100, 100, 0], ['mYB', 'Trung · Vàng ↔ Lam', -100, 100, 0],
      ['hCR', 'Sáng · Lơ ↔ Đỏ', -100, 100, 0], ['hMG', 'Sáng · Hồng ↔ Lục', -100, 100, 0], ['hYB', 'Sáng · Vàng ↔ Lam', -100, 100, 0],
      ['preserve', 'Giữ độ sáng', 0, 1, 1]
    ],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'blackWhite', n: 'Black & White', g: 'color',
    p: [
      ['reds', 'Đỏ', -200, 300, 40], ['yellows', 'Vàng', -200, 300, 60], ['greens', 'Lục', -200, 300, 40],
      ['cyans', 'Lơ', -200, 300, 60], ['blues', 'Lam', -200, 300, 20], ['magentas', 'Tím hồng', -200, 300, 80],
      ['tintH', 'Màu phủ', 0, 360, 35], ['tintS', 'Phủ màu (Tint)', 0, 100, 0]
    ],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'photoFilter', n: 'Photo Filter', g: 'color',
    p: [['cR', 'Red', 0, 1, 0.93], ['cG', 'Green', 0, 1, 0.54], ['cB', 'Blue', 0, 1, 0.1], ['density', 'Mật độ', 0, 100, 25], ['preserve', 'Giữ độ sáng', 0, 1, 1]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'channelMixer', n: 'Channel Mixer', g: 'color',
    p: [
      ['RR', 'R←Đỏ', -200, 200, 100], ['RG', 'R←Lục', -200, 200, 0], ['RB', 'R←Lam', -200, 200, 0], ['Rc', 'R←Hằng', -200, 200, 0],
      ['GR', 'G←Đỏ', -200, 200, 0], ['GG', 'G←Lục', -200, 200, 100], ['GB', 'G←Lam', -200, 200, 0], ['Gc', 'G←Hằng', -200, 200, 0],
      ['BR', 'B←Đỏ', -200, 200, 0], ['BG', 'B←Lục', -200, 200, 0], ['BB', 'B←Lam', -200, 200, 100], ['Bc', 'B←Hằng', -200, 200, 0],
      ['mono', 'Đơn sắc (Monochrome)', 0, 1, 0]
    ],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'calibration', n: 'Calibration', g: 'color',
    p: [
      ['tint', 'Bóng (Tint)', -100, 100, 0],
      ['rH', 'Đỏ · Sắc', -100, 100, 0], ['rS', 'Đỏ · Đậm', -100, 100, 0],
      ['gH', 'Lục · Sắc', -100, 100, 0], ['gS', 'Lục · Đậm', -100, 100, 0],
      ['bH', 'Lam · Sắc', -100, 100, 0], ['bS', 'Lam · Đậm', -100, 100, 0]
    ],
    o: { opacity: 1, blend: 'normal' } },

  // light
  { k: 'light', n: 'Add Light', g: 'light',
    p: [['amt', 'Cường độ', 0, 100, 45], ['bg', 'Hạ nền', -100, 100, 0], ['warm', 'Độ ấm', -100, 100, 0]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'sunlight', n: 'Sun Light', g: 'light',
    p: [
      ['x', 'X mặt trời', 0, 1, 0.82], ['y', 'Y mặt trời', 0, 1, 0.2], ['size', 'Độ lớn quầng', 0.1, 1.2, 0.55],
      ['power', 'Cường độ', 0, 100, 55], ['warm', 'Độ ấm', 0, 100, 60], ['rays', 'Tia nắng', 0, 100, 20],
      ['flare', 'Loé ống kính', 0, 100, 0], ['haze', 'Sương nắng', 0, 100, 25], ['shade', 'Bóng mát', 0, 100, 35],
      ['rim', 'Viền sáng', 0, 100, 30], ['sun', 'Bản công thức', 1, 2, 2]
    ],
    o: { opacity: 1, blend: 'normal' } },

  // other
  { k: 'invert', n: 'Invert', g: 'other', p: [], o: { opacity: 1, blend: 'normal' } },
  { k: 'posterize', n: 'Posterize', g: 'other',
    p: [['levels', 'Số mức', 2, 32, 6]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'threshold', n: 'Threshold', g: 'other',
    p: [['level', 'Ngưỡng', 1, 255, 128]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'gradientMap', n: 'Gradient Map', g: 'other',
    p: [['aR', 'Tối R', 0, 1, 0.12], ['aG', 'Tối G', 0, 1, 0.08], ['aB', 'Tối B', 0, 1, 0.18], ['bR', 'Sáng R', 0, 1, 1], ['bG', 'Sáng G', 0, 1, 0.9], ['bB', 'Sáng B', 0, 1, 0.72], ['reverse', 'Đảo chiều', 0, 1, 0]],
    o: { opacity: 0.5, blend: 'softLight' } },
  { k: 'selectiveColor', n: 'Selective Color', g: 'other',
    p: (() => {
      const names = ['Đỏ', 'Vàng', 'Lục', 'Lơ', 'Lam', 'Tím', 'Trắng', 'Trung tính', 'Đen'];
      const out = [];
      for (let i = 0; i < 9; i++) {
        out.push([`c${i}`, `${names[i]} · Cyan`, -100, 100, 0]);
        out.push([`m${i}`, `${names[i]} · Magenta`, -100, 100, 0]);
        out.push([`y${i}`, `${names[i]} · Yellow`, -100, 100, 0]);
        out.push([`k${i}`, `${names[i]} · Black`, -100, 100, 0]);
      }
      out.push(['absolute', 'Tuyệt đối (Absolute)', 0, 1, 0]);
      return out;
    })(),
    o: { opacity: 1, blend: 'normal' } },

  // blur / sharpen / noise
  { k: 'gaussianBlur', n: 'Gaussian Blur', g: 'blur',
    p: [['radius', 'Bán kính', 0, 1000, 20]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'motionBlur', n: 'Motion Blur', g: 'blur',
    p: [['radius', 'Khoảng cách', 0, 1000, 30], ['angle', 'Góc', -90, 90, 0]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'lensBlur', n: 'Lens Blur', g: 'blur',
    p: [['radius', 'Độ mờ', 0, 400, 20], ['bloom', 'Toả sáng', 0, 100, 30]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'sharpen', n: 'Sharpen', g: 'blur',
    p: [['amount', 'Lượng', 0, 300, 60], ['radius', 'Bán kính', 0.3, 20, 2]],
    o: { opacity: 1, blend: 'normal' } },
  { k: 'noise', n: 'Grain', g: 'blur',
    p: [['amount', 'Lượng', 0, 100, 25], ['size', 'Cỡ hạt', 1, 4, 1]],
    o: { opacity: 1, blend: 'normal' } }
];

let _nextId = 1;
function lopMoi(k) {
  const def = LKINDS.find(x => x.k === k);
  if (!def) return null;
  const p = {};
  for (const row of def.p) p[row[0]] = row[4];
  return {
    id: `l_${_nextId++}_${Date.now().toString(36)}`,
    kind: def.k,
    name: def.n,
    visible: true,
    opacity: def.o.opacity,
    blend: def.o.blend,
    clip: false,
    p,
    curves: [
      [[0, 0], [1, 1]],
      [[0, 0], [1, 1]],
      [[0, 0], [1, 1]],
      [[0, 0], [1, 1]]
    ],
    mask: {
      kind: 'none',
      invert: false,
      feather: 0.15,
      x0: 0.5, y0: 0.15,
      x1: 0.5, y1: 0.65,
      r: 0.35,
      lo: 0.6, hi: 1.0,
      density: 1.0,
      bitmap: null
    }
  };
}

// Công thức bán kính theo cạnh dài ảnh & bước vẽ gợi ý cho nhóm làm mờ/nét (đúng Layers.swift: k = long / 6000)
function lopBanKinh(l, longEdge) {
  const k = Math.max(1, longEdge) / 6000;
  const v = (key, d = 0) => (l && l.p && l.p[key] !== undefined ? l.p[key] : d);
  switch (l.kind) {
    case 'gaussianBlur': {
      const r = Math.max(0, v('radius', 20)) * k;
      return { radius: r, sigma: r / 2, passes: ['downsample (nếu sigma > 4)', 'blur ngang (1D Gaussian)', 'blur dọc (1D Gaussian)'], hint: 'CI clampedToExtent().applyingGaussianBlur(sigma: radius * L/6000 / 2)' };
    }
    case 'motionBlur': {
      const r = Math.max(0, v('radius', 30)) * k, ang = v('angle', 0) * Math.PI / 180;
      return { radius: r, angleRad: ang, dx: Math.cos(ang), dy: Math.sin(ang), passes: ['tích chập 1D dọc (cos θ, sin θ) với bán kính r, biên clamp'], hint: 'CIMotionBlur(radius: radius * L/6000, angle: angle°)' };
    }
    case 'lensBlur': {
      const r = Math.min(500, Math.max(0, v('radius', 20)) * k), bloom = Math.max(0, v('bloom', 30)) / 100;
      return { radius: r, bloomRadius: 60 * k, bloomIntensity: bloom, passes: ['lọc đĩa bokeh bán kính r (trên ảnh hạ mẫu khi r lớn)', 'nếu bloom > 0: lọc vùng sáng + Gaussian radius=60*L/6000 + cộng/screen theo intensity'], hint: 'CIBokehBlur(radius: min(500, radius*L/6000)) + CIBloom(radius: 60*L/6000, intensity: bloom/100)' };
    }
    case 'sharpen': {
      const r = Math.max(0.3, v('radius', 2) * k * 2), amt = v('amount', 60) / 100;
      return { radius: r, amount: amt, passes: ['Gaussian blur 2 lượt (sigma ≈ r)', 'unsharp mask: x + amt * (x - blur)'], hint: 'CIUnsharpMask(radius: max(0.3, radius*L/6000*2), intensity: amount/100)' };
    }
    default: return null;
  }
}

// MARK: - Nén/giải nén mặt nạ cọ (PackBits RLE + base64, ảnh xám 8-bit cạnh dài ≤ 512)
const _maskCache = new Map();
function lopNewMask(imgW, imgH, fill = 0) {
  const L = Math.max(1, imgW, imgH), k = Math.min(1, 512 / L);
  const w = Math.max(1, Math.round(imgW * k)), h = Math.max(1, Math.round(imgH * k));
  const data = new Uint8Array(w * h);
  if (fill) data.fill(fill & 255);
  return { w, h, data };
}
function maskEncode(w, h, data) {
  const n = w * h, out = [];
  let i = 0;
  while (i < n) {
    let run = 1;
    while (i + run < n && run < 130 && data[i + run] === data[i]) run++;
    if (run >= 3) {
      out.push(0x80 | (run - 3), data[i]);
      i += run;
    } else {
      const start = i;
      let lit = 0;
      while (i < n && lit < 128) {
        if (i + 2 < n && data[i] === data[i + 1] && data[i] === data[i + 2]) break;
        i++; lit++;
      }
      out.push(lit - 1);
      for (let j = 0; j < lit; j++) out.push(data[start + j]);
    }
  }
  const bytes = new Uint8Array(out);
  let b64;
  if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(bytes).toString('base64');
  } else {
    let bin = '';
    for (let j = 0; j < bytes.length; j += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(j, j + 8192));
    b64 = btoa(bin);
  }
  return `R1:${w}x${h}:${b64}`;
}
function maskDecode(s) {
  if (!s) return null;
  if (typeof s === 'object' && s.data && s.w && s.h) return s;
  if (typeof s !== 'string') return null;
  if (_maskCache.has(s)) {
    const hit = _maskCache.get(s);
    _maskCache.delete(s);
    _maskCache.set(s, hit);
    return hit;
  }
  const m = /^[Rr]1:(\d+)x(\d+):(.*)$/.exec(s);
  if (!m) return null;
  const w = +m[1], h = +m[2], b64 = m[3];
  let bytes;
  if (typeof Buffer !== 'undefined') {
    bytes = new Uint8Array(Buffer.from(b64, 'base64'));
  } else {
    const bin = atob(b64);
    bytes = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) bytes[j] = bin.charCodeAt(j);
  }
  const data = new Uint8Array(w * h);
  let i = 0, p = 0;
  while (i < bytes.length && p < data.length) {
    const hdr = bytes[i++];
    if (hdr & 0x80) {
      const cnt = (hdr & 0x7f) + 3, val = bytes[i++] ?? 0;
      const end = Math.min(data.length, p + cnt);
      while (p < end) data[p++] = val;
    } else {
      const cnt = hdr + 1;
      const end = Math.min(data.length, p + cnt);
      while (p < end && i < bytes.length) data[p++] = bytes[i++];
    }
  }
  const res = { w, h, data };
  _maskCache.set(s, res);
  if (_maskCache.size > 32) _maskCache.delete(_maskCache.keys().next().value);
  return res;
}
const lopPackMask = maskEncode;
const lopUnpackMask = maskDecode;

// Số điểm ảnh quanh ô mà một lớp cần nhìn tới
function lopVien(l, longEdge) {
  const b = lopBanKinh(l, longEdge); if (!b) return 0;
  return Math.ceil(l.kind === 'gaussianBlur' ? b.sigma * 3.2 + 4 : l.kind === 'motionBlur' ? b.radius + 4 : l.kind === 'lensBlur' ? b.radius * 1.4 + (b.bloomIntensity > 0 ? b.bloomRadius * 2 : 0) + 6 : b.radius * 3.2 + 4);
}
const lopHien = l => !!l && l.visible !== false && (l.opacity ?? 1) > 0.001;
// Lớp phải tính trên cả khung ảnh khi vẽ từng ô: mờ quá rộng, hay tia nắng kéo từ xa
const lopXa = (l, longEdge) => lopHien(l) && (l.kind === 'sunlight' ? (l.p?.rays ?? 20) > 1 : lopVien(l, longEdge) > 160);
// Viền chờm khi xuất ảnh theo ô hoặc phóng to
function lopPad(ly, longEdge) {
  if (!ly || !ly.length) return 0;
  return Math.min(400, ly.reduce((s, l) => s + (lopHien(l) && !lopXa(l, longEdge) ? lopVien(l, longEdge) : 0), 0));
}

// MARK: - Công thức contrast/highlights/shadows/whites/blacks trùng core.js (dùng cho light và tone)
function _coreTone(a) {
  const c = (a.contrast || 0) / 100, hp = Math.max(0, a.highlights || 0) / 100, hn = Math.min(0, a.highlights || 0) / 100;
  const sh = (a.shadows || 0) / 100, wv = (a.whites || 0) / 100, bv = (a.blacks || 0) / 100, ex = a.exposure || 0;
  const lift = Math.max(0, a.shadows || 0) / 100;
  const x0 = Math.max(0, -bv) * 0.10 + lift * 0.11;
  const y0 = Math.max(0, bv) * 0.08;
  const x4 = wv > 0 ? 1 - wv * 0.10 : 1;
  const y4 = wv < 0 ? 1 + wv * 0.12 : 1;
  const xs = [0, 0.25, 0.5, 0.75, 1];
  const ys = [0, 0.25 - c * 0.055, 0.5, 0.75 + c * 0.045 + hp * 0.07, 1];
  let X = [], Y = [];
  for (let i = 0; i < 5; i++) {
    let y = y0 + ys[i] * (y4 - y0);
    if (i === 3) y = Math.min(y, y4 - 0.025);
    if (i === 1) y = Math.max(y, y0 + 0.01);
    X.push(x0 + xs[i] * (x4 - x0)); Y.push(_clamp(y));
  }
  const gPos = Math.pow(2, Math.max(0, ex) / 2.2);
  if (gPos > 1.0001) {
    const cv = v => { if (v <= X[0]) return Y[0]; for (let i = 1; i < 5; i++) if (v <= X[i]) return Y[i - 1] + (v - X[i - 1]) / Math.max(1e-6, X[i] - X[i - 1]) * (Y[i] - Y[i - 1]); return Y[4]; };
    const k = 0.78, m = (gPos - k) / (1 - k), top = 1 - 0.03 * Math.min(1, ex);
    const shf = v => { if (v <= k) return v; const u = Math.min(1, (v - k) / (gPos - k)); return k + (top - k) * m * u / (1 + (m - 1) * u); };
    Y = xs.map(x => _clamp(cv(shf(x * gPos))));
    X = xs;
  }
  let T = null;
  if (!X.every((x, i) => Math.abs(x - i / 4) < 1e-6 && Math.abs(Y[i] - x) < 1e-6)) {
    const n = 5, h = [], u = [0], z = [0], M = [0, 0, 0, 0, 0];
    for (let i = 0; i < 4; i++) h.push(Math.max(1e-6, X[i + 1] - X[i]));
    for (let i = 1; i < n - 1; i++) {
      const al = 6 * ((Y[i + 1] - Y[i]) / h[i] - (Y[i] - Y[i - 1]) / h[i - 1]);
      const l = 2 * (h[i - 1] + h[i]) - h[i - 1] * (u[i - 1] || 0);
      u[i] = h[i] / l; z[i] = (al - h[i - 1] * z[i - 1]) / l;
    }
    for (let i = n - 2; i > 0; i--) M[i] = z[i] - u[i] * M[i + 1];
    const N = 1024;
    T = new Float64Array(N + 1);
    for (let k = 0; k <= N; k++) {
      const q = _clamp(k / N, X[0], X[4]); let i = 0; while (i < 3 && q > X[i + 1]) i++;
      const t = q - X[i], v = X[i + 1] - q, H = h[i];
      T[k] = _clamp(M[i] * v * v * v / (6 * H) + M[i + 1] * t * t * t / (6 * H) + (Y[i] / H - M[i] * H / 6) * v + (Y[i + 1] / H - M[i + 1] * H / 6) * t);
    }
  }
  const evNeg = ex < 0 ? Math.pow(2, ex) : 1;
  const lu = v => { const p = _clamp(v) * 1024, i = Math.min(1023, p | 0); return T[i] + (T[i + 1] - T[i]) * (p - i); };
  return (r, g, b) => {
    if (evNeg !== 1) { r = _enc(Math.max(0, _dec(r) * evNeg)); g = _enc(Math.max(0, _dec(g) * evNeg)); b = _enc(Math.max(0, _dec(b) * evNeg)); }
    if (hn || sh) {
      r = _clamp(r); g = _clamp(g); b = _clamp(b);
      const y = _lum709(r, g, b);
      if (y > 1e-5) {
        const L = Math.pow(Math.min(1, y), 1 / 2.2);
        const ws = 3.4 * L * (1 - L) * (1 - L), wh = 3.4 * L * L * (1 - L) + 0.6 * Math.pow(L, 6);
        const y2 = Math.pow(_clamp(L + 0.42 * sh * ws + 0.42 * hn * wh), 2.2);
        const s = y2 / y, k = s < 1 ? Math.pow(s, 0.35) : Math.pow(1 / s, 0.45);
        r = _clamp(y2 + (r - y) * s * k); g = _clamp(y2 + (g - y) * s * k); b = _clamp(y2 + (b - y) * s * k);
      }
    }
    if (T) { r = _dec(lu(_enc(_clamp(r)))); g = _dec(lu(_enc(_clamp(g)))); b = _dec(lu(_enc(_clamp(b)))); }
    return [_clamp(r), _clamp(g), _clamp(b)];
  };
}

// MARK: - Xấp xỉ CIVibrance trong linear sRGB (hiệu chỉnh với CoreImage CIVibrance trên 1000 màu: sai số TB ≈ 1.18/255)
function _ciVibranceLin(r, g, b, amt) {
  if (Math.abs(amt) < 1e-6) return [r, g, b];
  const avg = (r + g + b) / 3;
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b);
  if (hi - lo < 1e-6) return [r, g, b];
  const u = Math.max((avg - lo) / Math.max(1e-6, avg), (hi - avg) / Math.max(1e-6, 1 - avg));
  const sr = _enc(r), sg = _enc(g), sb = _enc(b);
  const denom = Math.max(1e-4, sr + sg);
  const srg = (sr - sg) / denom, sbg = (sb - sg) / denom;
  const skin = _sstep(-0.01, 0.057, srg) * (1 - _sstep(0.27, 0.927, srg))
    * (1 - _sstep(0.047, 0.116, sbg)) * (1 - _sstep(1.16, 1.523, sr + 0.5 * sg));
  const ae = amt * (1 - skin * 0.927);
  let uOut;
  if (ae < 0) {
    uOut = u * (1 + ae * 0.85 * (1 - u * (1 - u)));
  } else {
    const k = Math.max(0.01, 1 + ae * 5.506 - ae * ae * 2.694);
    const rat = (u * k) / (1 + u * (k - 1));
    uOut = _clamp(rat + 0.43 * ae * u * (1 - u) * (1 - u) + 0.149 * ae * u * u * (1 - u));
  }
  const sc = uOut / u;
  return [
    Math.max(0, avg + (r - avg) * sc),
    Math.max(0, avg + (g - avg) * sc),
    Math.max(0, avg + (b - avg) * sc)
  ];
}

// MARK: - Hàm đổi màu từng điểm (sRGB 0–1 → sRGB 0–1) để nướng bảng 3D LUT
// Trả null nếu loại lớp phụ thuộc vị trí / không gian hoặc thiếu ClipTools (tone, light).
function lopMau(l) {
  if (!l || !l.kind) return null;
  const P = l.p || {};
  const v = (k, d = 0) => (P[k] !== undefined && P[k] !== null ? Number(P[k]) : d);

  switch (l.kind) {
    case 'solidColor': {
      const r = _clamp(v('cR', 1)), g = _clamp(v('cG', 0.75)), b = _clamp(v('cB', 0.45));
      return () => [r, g, b];
    }

    case 'brightness': {
      // CoreImage CIColorControls chạy trên linear sRGB: (x - 0.5) * contrast + 0.5 + brightness
      const br = v('bright', 0) / 250;
      const co = 1 + v('contrast', 0) / 150;
      return (r, g, b) => [
        _clamp(_enc(Math.max(0, (_dec(r) - 0.5) * co + 0.5 + br))),
        _clamp(_enc(Math.max(0, (_dec(g) - 0.5) * co + 0.5 + br))),
        _clamp(_enc(Math.max(0, (_dec(b) - 0.5) * co + 0.5 + br)))
      ];
    }

    case 'exposure': {
      // CoreImage CIExposureAdjust nhân 2^ev trên linear sRGB; sau đó offset/gamma tính trên sRGB như Layers.cube
      const ev = Math.pow(2, v('ev', 0));
      const off = v('offset', 0), gam = Math.max(0.01, v('gamma', 1));
      const hasOG = off !== 0 || gam !== 1;
      return (r, g, b) => {
        let R = _clamp(_enc(_dec(r) * ev));
        let G = _clamp(_enc(_dec(g) * ev));
        let B = _clamp(_enc(_dec(b) * ev));
        if (hasOG) {
          R = _clamp(Math.pow(Math.max(0, R + off), 1 / gam));
          G = _clamp(Math.pow(Math.max(0, G + off), 1 / gam));
          B = _clamp(Math.pow(Math.max(0, B + off), 1 / gam));
        }
        return [R, G, B];
      };
    }

    case 'vibrance': {
      // CoreImage CIVibrance + CIColorControls(saturation) trên linear sRGB
      const vib = v('vib', 0) / 100;
      const sat = 1 + v('sat', 0) / 100;
      return (r, g, b) => {
        let [R, G, B] = _ciVibranceLin(_dec(r), _dec(g), _dec(b), vib);
        if (sat !== 1) {
          const y = 0.2125 * R + 0.7154 * G + 0.0721 * B;
          R = y + (R - y) * sat;
          G = y + (G - y) * sat;
          B = y + (B - y) * sat;
        }
        return [_clamp(_enc(R)), _clamp(_enc(G)), _clamp(_enc(B))];
      };
    }

    case 'levels': {
      // Layers.curveImage dùng inputColorSpace: sRGB
      const lv = pre => {
        const ib = v(pre + 'inB', 0) / 255;
        const iw = Math.max(ib + 0.004, v(pre + 'inW', 255) / 255);
        const gm = Math.max(0.1, v(pre + 'gamma', 1));
        const ob = v(pre + 'outB', 0) / 255;
        const ow = v(pre + 'outW', 255) / 255;
        return x => {
          const t = _clamp((x - ib) / (iw - ib));
          return ob + Math.pow(t, 1 / gm) * (ow - ob);
        };
      };
      const m = lv(''), rf = lv('R.'), gf = lv('G.'), bf = lv('B.');
      return (r, g, b) => [_clamp(rf(m(r))), _clamp(gf(m(g))), _clamp(bf(m(b)))];
    }

    case 'curves': {
      const cvs = l.curves || [[[0, 0], [1, 1]], [[0, 0], [1, 1]], [[0, 0], [1, 1]], [[0, 0], [1, 1]]];
      const m = _spline(cvs[0] || [[0, 0], [1, 1]]);
      if (v('lumOnly', 0) > 0.5) {
        return (r, g, b) => {
          const y = _lum(r, g, b);
          if (y <= 1e-4) { const o = _clamp(m(0)); return [o, o, o]; }
          const y2 = m(y), k = y2 / y, c = Math.pow(Math.max(0, k), 0.2);
          let R = y2 + (r - y) * c, G = y2 + (g - y) * c, B = y2 + (b - y) * c;
          const mn = Math.min(R, G, B);
          if (mn < 0) { const s = y2 / Math.max(1e-6, y2 - mn); R = y2 + (R - y2) * s; G = y2 + (G - y2) * s; B = y2 + (B - y2) * s; }
          const mx = Math.max(R, G, B);
          if (mx > 1) { const s = Math.max(0, (1 - y2) / Math.max(1e-6, mx - y2)); R = y2 + (R - y2) * s; G = y2 + (G - y2) * s; B = y2 + (B - y2) * s; }
          return [_clamp(R), _clamp(G), _clamp(B)];
        };
      }
      const rf = _spline(cvs[1] || [[0, 0], [1, 1]]);
      const gf = _spline(cvs[2] || [[0, 0], [1, 1]]);
      const bf = _spline(cvs[3] || [[0, 0], [1, 1]]);
      return (r, g, b) => [_clamp(rf(m(r))), _clamp(gf(m(g))), _clamp(bf(m(b)))];
    }

    case 'hueSat': {
      const colorize = v('colorize', 0) > 0.5;
      const calm = _clamp(v('calm', 0) / 100);
      const centers = [0, 60, 120, 180, 240, 300];
      return (r, g, b) => {
        let [h, s, li] = _rgb2hsl(r, g, b);
        if (colorize) {
          const L = _lum(r, g, b);
          const lt = v('light', 0);
          const nl = lt >= 0 ? L + (1 - L) * lt / 100 : L * (1 + lt / 100);
          const o = _hsl2rgb(v('hue', 0) + 180, v('sat', 25) / 100 + 0.25, nl);
          return [_clamp(o[0]), _clamp(o[1]), _clamp(o[2])];
        }
        let dh = v('hue', 0), ds = v('sat', 0), dl = v('light', 0);
        for (let i = 0; i < 6; i++) {
          const w = _bandW(h, centers[i]) * Math.min(1, s * 4);
          if (w > 0) {
            dh += v(`h${i}`, 0) * w;
            ds += v(`s${i}`, 0) * w;
            dl += v(`l${i}`, 0) * w;
          }
        }
        h += dh;
        s = ds >= 0 ? s + (1 - s) * Math.min(1, ds / 100) * s : s * (1 + Math.max(-1, ds / 100));
        li = dl >= 0 ? li + (1 - li) * dl / 100 : li * (1 + dl / 100);
        const o = _hsl2rgb(h, _clamp(s), _clamp(li));
        if (calm <= 0) return [_clamp(o[0]), _clamp(o[1]), _clamp(o[2])];
        const mx = Math.max(o[0], o[1], o[2]), mn = Math.min(o[0], o[1], o[2]), c = (mx + mn) / 2;
        const k = 1 - calm * (mx - mn) / Math.max(mx, 1e-6);
        return [_clamp(c + (o[0] - c) * k), _clamp(c + (o[1] - c) * k), _clamp(c + (o[2] - c) * k)];
      };
    }

    case 'colorBalance': {
      const vec = z => [v(z + 'CR', 0) * 0.0035, v(z + 'MG', 0) * 0.0035, v(z + 'YB', 0) * 0.0035];
      const s = vec('s'), m = vec('m'), h = vec('h'), keep = v('preserve', 1) > 0.5;
      return (r, g, b) => {
        const L = _lum(r, g, b), ws = 1 - _sstep(0, 0.5, L), wh = _sstep(0.5, 1, L), wm = Math.max(0, 1 - ws - wh);
        let R = r + s[0] * ws + m[0] * wm + h[0] * wh;
        let G = g + s[1] * ws + m[1] * wm + h[1] * wh;
        let B = b + s[2] * ws + m[2] * wm + h[2] * wh;
        if (keep) {
          const d = L - _lum(R, G, B);
          R += d; G += d; B += d;
        }
        return [_clamp(R), _clamp(G), _clamp(B)];
      };
    }

    case 'blackWhite': {
      const w = [v('reds', 40), v('yellows', 60), v('greens', 40), v('cyans', 60), v('blues', 20), v('magentas', 80)].map(x => x / 100);
      const th = v('tintH', 35), ts = v('tintS', 0) / 100;
      const primIdx = [0, 2, 4];
      return (r, g, b) => {
        const c = [[r, 0], [g, 1], [b, 2]].sort((a, b) => b[0] - a[0]);
        const mx = c[0][0], md = c[1][0], mn = c[2][0];
        const primary = primIdx[c[0][1]];
        const i0 = c[0][1], i1 = c[1][1];
        const secondary = (i0 === 0 && i1 === 1) || (i0 === 1 && i1 === 0) ? 1
          : (i0 === 1 && i1 === 2) || (i0 === 2 && i1 === 1) ? 3 : 5;
        const gray = _clamp(mn + (mx - md) * w[primary] + (md - mn) * w[secondary]);
        if (ts > 0) {
          const o = _hsl2rgb(th, ts, gray);
          return [_clamp(o[0]), _clamp(o[1]), _clamp(o[2])];
        }
        return [gray, gray, gray];
      };
    }

    case 'photoFilter': {
      const fr = v('cR', 0.93), fg = v('cG', 0.54), fb = v('cB', 0.1);
      const d = v('density', 25) / 100, pres = v('preserve', 1) > 0.5;
      return (r, g, b) => {
        let nr = r + (r * fr - r) * d + (fr - r) * d * 0.25;
        let ng = g + (g * fg - g) * d + (fg - g) * d * 0.25;
        let nb = b + (b * fb - b) * d + (fb - b) * d * 0.25;
        if (pres) {
          const k = _lum(r, g, b) - _lum(nr, ng, nb);
          nr += k; ng += k; nb += k;
        }
        return [_clamp(nr), _clamp(ng), _clamp(nb)];
      };
    }

    case 'channelMixer': {
      // CoreImage CIColorMatrix chạy trên linear sRGB
      const mono = v('mono', 0) > 0.5;
      const row = c => [v(c + 'R', c === 'R' ? 100 : 0) / 100, v(c + 'G', c === 'G' ? 100 : 0) / 100, v(c + 'B', c === 'B' ? 100 : 0) / 100];
      const R = row('R'), G = mono ? R : row('G'), B = mono ? R : row('B');
      const kR = v('Rc', 0) / 200, kG = mono ? kR : v('Gc', 0) / 200, kB = mono ? kR : v('Bc', 0) / 200;
      return (r, g, b) => {
        const lr = _dec(r), lg = _dec(g), lb = _dec(b);
        return [
          _clamp(_enc(Math.max(0, R[0] * lr + R[1] * lg + R[2] * lb + kR))),
          _clamp(_enc(Math.max(0, G[0] * lr + G[1] * lg + G[2] * lb + kG))),
          _clamp(_enc(Math.max(0, B[0] * lr + B[1] * lg + B[2] * lb + kB)))
        ];
      };
    }

    case 'calibration': {
      // Đúng ClipTools.primaries & calibrate (chép từ app11/web/core.js)
      const m = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t = v('tint', 0);
      ['r', 'g', 'b'].forEach((k, c) => {
        const h = v(k + 'H', 0) / 100 * 0.32, s = v(k + 'S', 0) / 100 * 0.3;
        const up = (c + 1) % 3, dn = (c + 2) % 3, q = h >= 0 ? up : dn;
        m[q][c] += Math.abs(h); m[q][q] -= Math.abs(h);
        for (const o of [up, dn]) { m[o][c] -= s; m[o][o] += s; }
      });
      return (r, g, b) => {
        const i = [_dec(r), _dec(g), _dec(b)];
        const Y = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        let o = m.map(q => q[0] * i[0] + q[1] * i[1] + q[2] * i[2]);
        const y0 = Y(i), y1 = Math.max(1e-6, Y(o));
        if (y0 > 1e-6) { const k = _clamp(Math.pow(y0 / y1, 0.6), 0.6, 1.6); o = o.map(x => x * k); }
        const y = _clamp(Y(o)), hi = Math.max(o[0], o[1], o[2]), lo = Math.min(o[0], o[1], o[2]);
        let q = 1;
        if (hi > 1) q = Math.min(q, (1 - y) / Math.max(1e-6, hi - y));
        if (lo < 0) q = Math.min(q, y / Math.max(1e-6, y - lo));
        o = o.map(x => _enc(_clamp(y + (x - y) * Math.max(0, q))));
        if (t) {
          const s = Math.sqrt(y0), w = t / 100 * 0.05 * (1 - _sstep(0.1, 0.5, s)) * _sstep(0, 0.06, s);
          o = [o[0] + w * 0.6, o[1] - w, o[2] + w * 0.6];
        }
        return [_clamp(o[0]), _clamp(o[1]), _clamp(o[2])];
      };
    }

    case 'invert':
      // CoreImage CIColorInvert chạy trên linear sRGB
      return (r, g, b) => [_clamp(_enc(1 - _dec(r))), _clamp(_enc(1 - _dec(g))), _clamp(_enc(1 - _dec(b)))];

    case 'posterize': {
      // CoreImage CIColorPosterize chạy trên linear sRGB: round(x * (levels - 1)) / (levels - 1)
      const lv = Math.max(2, v('levels', 6));
      const f = x => _clamp(_enc(Math.floor(_dec(x) * (lv - 1) + 0.5) / (lv - 1)));
      return (r, g, b) => [f(r), f(g), f(b)];
    }

    case 'threshold': {
      const t = v('level', 128) / 255;
      return (r, g, b) => { const y = _lum(r, g, b) >= t ? 1 : 0; return [y, y, y]; };
    }

    case 'gradientMap': {
      const aR = v('aR', 0.12), aG = v('aG', 0.08), aB = v('aB', 0.18);
      const bR = v('bR', 1), bG = v('bG', 0.9), bB = v('bB', 0.72);
      const rev = v('reverse', 0) > 0.5;
      return (r, g, b) => {
        let t = _lum(r, g, b);
        if (rev) t = 1 - t;
        return [_clamp(aR + (bR - aR) * t), _clamp(aG + (bG - aG) * t), _clamp(aB + (bB - aB) * t)];
      };
    }

    case 'selectiveColor': {
      const rel = v('absolute', 0) < 0.5;
      return (r, g, b) => {
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), md = r + g + b - mx - mn;
        const w = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        if (mx === r && r > mn) w[0] = mx - md;
        if (mx === g && g > mn) w[2] = mx - md;
        if (mx === b && b > mn) w[4] = mx - md;
        if (mn === b) w[1] = md - mn;
        else if (mn === r) w[3] = md - mn;
        else w[5] = md - mn;
        w[6] = Math.max(0, (mn - 0.5) * 2);
        w[8] = Math.max(0, (0.5 - mx) * 2);
        w[7] = Math.max(0, 1 - (Math.abs(mx - 0.5) + Math.abs(mn - 0.5)));
        const c = [1 - r, 1 - g, 1 - b];
        for (let i = 0; i < 9; i++) {
          if (w[i] <= 0) continue;
          const adj = [v(`c${i}`, 0), v(`m${i}`, 0), v(`y${i}`, 0)];
          const k = v(`k${i}`, 0) / 100;
          for (let j = 0; j < 3; j++) {
            const a = adj[j] / 100;
            const base = rel ? (a >= 0 ? (1 - c[j]) : c[j]) : 1;
            c[j] += a * base * w[i] + k * (rel ? (1 - c[j]) : 1) * w[i] * (k >= 0 ? 1 : c[j] / Math.max(0.001, 1 - c[j]));
          }
        }
        return [_clamp(1 - c[0]), _clamp(1 - c[1]), _clamp(1 - c[2])];
      };
    }

    case 'tone': {
      const hue = v('hue', 8), clean = _clamp(v('clean', 60) / 100), rich = _clamp(v('rich', 40) / 100);
      const lean = _clamp(v('lean', 0) / 100, -1, 1), keepSkin = v('skin', 1) > 0.5;
      const tf = _coreTone({ contrast: rich * 25, highlights: -clean * 8, shadows: clean * 10, whites: clean * 8, blacks: -rich * 12 });
      return (r, g, b) => {
        const [tr, tg, tb] = tf(r, g, b);
        let [h, s, li] = _rgb2hsl(tr, tg, tb);
        const sk = keepSkin ? _sstep(5, 15, h) * (1 - _sstep(38, 50, h)) * _sstep(0.08, 0.2, s) * (1 - _sstep(0.55, 0.75, s)) * _sstep(0.25, 0.4, li) * (1 - _sstep(0.82, 0.92, li)) : 0;
        const d = ((h - hue + 540) % 360) - 180;
        const near = Math.max(0, 1 - Math.abs(d) / 65);
        h -= d * lean * 0.35 * (1 - sk);
        s = _clamp(s * (1 + rich * 0.35 * near - clean * 0.45 * (1 - near) * (1 - sk)));
        const o = _hsl2rgb(h, s, li);
        return [_clamp(o[0]), _clamp(o[1]), _clamp(o[2])];
      };
    }

    case 'light': {
      const amt = _clamp(v('amt', 45) / 100), bg = _clamp(v('bg', 0) / 100, -1, 1), warm = _clamp(v('warm', 0) / 100, -1, 1);
      const tf = _coreTone({
        exposure: amt * 0.35 + bg * 0.35,
        contrast: amt * 12 - bg * 10,
        highlights: -amt * 14 + bg * 18,
        shadows: amt * 45 + bg * 30,
        whites: amt * 28 + bg * 12,
        blacks: bg * 24
      });
      return (r, g, b) => {
        let [R, G, B] = tf(r, g, b);
        if (Math.abs(warm) > 1e-4) {
          let lr = _dec(R), lg = _dec(G), lb = _dec(B);
          const y0 = _lum709(lr, lg, lb);
          lr *= 1 + warm * 0.12; lb *= 1 - warm * 0.12;
          const y1 = Math.max(1e-6, _lum709(lr, lg, lb));
          if (y0 > 1e-6) { const s = y0 / y1; lr *= s; lg *= s; lb *= s; }
          R = _clamp(_enc(lr)); G = _clamp(_enc(lg)); B = _clamp(_enc(lb));
        }
        return [R, G, B];
      };
    }

    // Các loại theo vị trí / không gian → trả null
    case 'gradient':
    case 'pattern':
    case 'sunlight':
    case 'gaussianBlur':
    case 'motionBlur':
    case 'lensBlur':
    case 'sharpen':
    case 'noise':
    default:
      return null;
  }
}

// MARK: - 23 chế độ hoà trộn (đúng BlendMode trong Layers.swift, CoreImage chạy trên linear sRGB)
const BLENDS = [
  'normal', 'multiply', 'screen', 'overlay', 'softLight', 'hardLight',
  'darken', 'lighten', 'colorDodge', 'colorBurn',
  'color', 'luminosity', 'hue', 'saturation',
  'linearDodge', 'linearBurn', 'vividLight', 'linearLight', 'pinLight',
  'difference', 'exclusion', 'subtract', 'divide'
];

// Hàm phụ trợ non-separable W3C/PDF/CoreImage (Hue, Saturation, Color, Luminosity)
function _bLum(c) { return 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; }
function _bClip(c) {
  const l = _bLum(c), n = Math.min(c[0], c[1], c[2]), x = Math.max(c[0], c[1], c[2]);
  let r = c[0], g = c[1], b = c[2];
  if (n < 0) { const d = Math.max(1e-6, l - n); r = l + (r - l) * l / d; g = l + (g - l) * l / d; b = l + (b - l) * l / d; }
  if (x > 1) { const d = Math.max(1e-6, x - l); r = l + (r - l) * (1 - l) / d; g = l + (g - l) * (1 - l) / d; b = l + (b - l) * (1 - l) / d; }
  return [r, g, b];
}
function _bSetLum(c, l) { const d = l - _bLum(c); return _bClip([c[0] + d, c[1] + d, c[2] + d]); }
function _bSat(c) { return Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]); }
function _bSetSat(c, s) {
  const idx = [0, 1, 2].sort((i, j) => c[i] - c[j]);
  const out = [0, 0, 0];
  const lo = idx[0], md = idx[1], hi = idx[2];
  if (c[hi] > c[lo]) {
    out[md] = ((c[md] - c[lo]) * s) / (c[hi] - c[lo]);
    out[hi] = s;
  }
  out[lo] = 0;
  return out;
}

// Chế độ trộn JS: nhận m (tên hoặc chỉ số trong BLENDS), b=[r,g,b] sRGB, s=[r,g,b] sRGB → trả [r,g,b] sRGB.
// Thực hiện phép trộn trong linear sRGB đúng với CoreImage default workingColorSpace.
function tron(m, b, s) {
  const idx = typeof m === 'string' ? BLENDS.indexOf(m) : m;
  if (idx <= 0) return [_clamp(s[0]), _clamp(s[1]), _clamp(s[2])];
  const B = [_dec(b[0]), _dec(b[1]), _dec(b[2])];
  const S = [_dec(s[0]), _dec(s[1]), _dec(s[2])];
  let O;
  const ch = fn => [fn(B[0], S[0]), fn(B[1], S[1]), fn(B[2], S[2])];
  switch (idx) {
    case 1: O = ch((x, y) => x * y); break; // multiply
    case 2: O = ch((x, y) => x + y - x * y); break; // screen
    case 3: O = ch((x, y) => x <= 0.5 ? 2 * x * y : 1 - 2 * (1 - x) * (1 - y)); break; // overlay
    case 4: O = ch((x, y) => y <= 0.5 ? x - (1 - 2 * y) * x * (1 - x) : x + (2 * y - 1) * ((x <= 0.25 ? ((16 * x - 12) * x + 4) * x : Math.sqrt(Math.max(0, x))) - x)); break; // softLight
    case 5: O = ch((x, y) => y <= 0.5 ? 2 * x * y : 1 - 2 * (1 - x) * (1 - y)); break; // hardLight
    case 6: O = ch((x, y) => Math.min(x, y)); break; // darken
    case 7: O = ch((x, y) => Math.max(x, y)); break; // lighten
    case 8: O = ch((x, y) => y >= 1 ? 1 : Math.min(1, x / Math.max(1e-6, 1 - y))); break; // colorDodge
    case 9: O = ch((x, y) => y <= 0 ? 0 : 1 - Math.min(1, (1 - x) / Math.max(1e-6, y))); break; // colorBurn
    case 10: O = _bSetLum(S, _bLum(B)); break; // color
    case 11: O = _bSetLum(B, _bLum(S)); break; // luminosity
    case 12: O = _bSetLum(_bSetSat(S, _bSat(B)), _bLum(B)); break; // hue
    case 13: O = _bSetLum(_bSetSat(B, _bSat(S)), _bLum(B)); break; // saturation
    case 14: O = ch((x, y) => x + y); break; // linearDodge
    case 15: O = ch((x, y) => Math.max(0, x + y - 1)); break; // linearBurn
    case 16: O = ch((x, y) => y <= 0.5 ? (y <= 0 ? 0 : 1 - Math.min(1, (1 - x) / (2 * y))) : (y >= 1 ? 1 : Math.min(1, x / (2 * (1 - y))))); break; // vividLight
    case 17: O = ch((x, y) => x + 2 * y - 1); break; // linearLight
    case 18: O = ch((x, y) => y <= 0.5 ? Math.min(x, 2 * y) : Math.max(x, 2 * y - 1)); break; // pinLight
    case 19: O = ch((x, y) => Math.abs(x - y)); break; // difference
    case 20: O = ch((x, y) => x + y - 2 * x * y); break; // exclusion
    case 21: O = ch((x, y) => Math.max(0, x - y)); break; // subtract
    case 22: O = ch((x, y) => y <= 1e-6 ? 1 : x / y); break; // divide
    default: O = S;
  }
  return [_clamp(_enc(O[0])), _clamp(_enc(O[1])), _clamp(_enc(O[2]))];
}

// WebGL2 GLSL ES 3.00 — nhận b, s là linear RGB (khớp CoreImage và gl.js)
const BLEND_GLSL = `
float _bLum(vec3 c){ return dot(c, vec3(0.3, 0.59, 0.11)); }
vec3 _bClip(vec3 c){
  float l = _bLum(c), n = min(c.r, min(c.g, c.b)), x = max(c.r, max(c.g, c.b));
  if (n < 0.0) c = l + (c - l) * l / max(1e-6, l - n);
  if (x > 1.0) c = l + (c - l) * (1.0 - l) / max(1e-6, x - l);
  return c;
}
vec3 _bSetLum(vec3 c, float l){ return _bClip(c + (l - _bLum(c))); }
float _bSat(vec3 c){ return max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)); }
vec3 _bSetSat(vec3 c, float s){
  float mn = min(c.r, min(c.g, c.b)), mx = max(c.r, max(c.g, c.b));
  float d = mx - mn;
  if (d <= 1e-6) return vec3(0.0);
  return (c - mn) * (s / d);
}
vec3 tron(int m, vec3 b, vec3 s){
  if (m == 0) return s;
  if (m == 1) return b * s;
  if (m == 2) return b + s - b * s;
  if (m == 3) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, b));
  if (m == 4) {
    vec3 lo = b - (1.0 - 2.0 * s) * b * (1.0 - b);
    vec3 d = mix(sqrt(max(b, 0.0)), ((16.0 * b - 12.0) * b + 4.0) * b, step(b, vec3(0.25)));
    vec3 hi = b + (2.0 * s - 1.0) * (d - b);
    return mix(lo, hi, step(0.5, s));
  }
  if (m == 5) return mix(2.0 * b * s, 1.0 - 2.0 * (1.0 - b) * (1.0 - s), step(0.5, s));
  if (m == 6) return min(b, s);
  if (m == 7) return max(b, s);
  if (m == 8) return min(vec3(1.0), b / max(vec3(1e-6), 1.0 - s));
  if (m == 9) return 1.0 - min(vec3(1.0), (1.0 - b) / max(vec3(1e-6), s));
  if (m == 10) return _bSetLum(s, _bLum(b));
  if (m == 11) return _bSetLum(b, _bLum(s));
  if (m == 12) return _bSetLum(_bSetSat(s, _bSat(b)), _bLum(b));
  if (m == 13) return _bSetLum(_bSetSat(b, _bSat(s)), _bLum(b));
  if (m == 14) return b + s;
  if (m == 15) return max(vec3(0.0), b + s - 1.0);
  if (m == 16) {
    vec3 lo = 1.0 - min(vec3(1.0), (1.0 - b) / max(vec3(1e-6), 2.0 * s));
    vec3 hi = min(vec3(1.0), b / max(vec3(1e-6), 2.0 * (1.0 - s)));
    return mix(lo, hi, step(0.5, s));
  }
  if (m == 17) return b + 2.0 * s - 1.0;
  if (m == 18) return mix(min(b, 2.0 * s), max(b, 2.0 * s - 1.0), step(0.5, s));
  if (m == 19) return abs(b - s);
  if (m == 20) return b + s - 2.0 * b * s;
  if (m == 21) return max(vec3(0.0), b - s);
  if (m == 22) return b / max(vec3(1e-6), s);
  return s;
}`;

// MARK: - Mặt nạ (none, linear, radial, luminance, brush 8-bit) kèm invert, feather, density
function _sampleBrush(bmp, x, y) {
  if (!bmp || !bmp.data || !bmp.w || !bmp.h) return 1;
  const fx = _clamp(x) * (bmp.w - 1), fy = _clamp(y) * (bmp.h - 1);
  const x0 = Math.floor(fx), y0 = Math.floor(fy);
  const x1 = Math.min(bmp.w - 1, x0 + 1), y1 = Math.min(bmp.h - 1, y0 + 1);
  const tx = fx - x0, ty = fy - y0;
  const v00 = bmp.data[y0 * bmp.w + x0] / 255;
  const v10 = bmp.data[y0 * bmp.w + x1] / 255;
  const v01 = bmp.data[y1 * bmp.w + x0] / 255;
  const v11 = bmp.data[y1 * bmp.w + x1] / 255;
  return (v00 * (1 - tx) + v10 * tx) * (1 - ty) + (v01 * (1 - tx) + v11 * tx) * ty;
}

// x, y: toạ độ chuẩn hoá 0–1 (gốc trên-trái). c: [r, g, b] sRGB 0–1. sx, sy: cỡ ảnh (khớp MASK_GLSL trên ảnh không vuông).
function matNa(l, x, y, c, sx = 1, sy = 1) {
  const m = (l && l.mask) || { kind: 'none' };
  const inv = !!m.invert;
  const feather = m.feather !== undefined ? m.feather : 0.15;
  const density = m.density !== undefined ? m.density : 1.0;
  let w = 1;
  switch (m.kind) {
    case 'none':
      return inv ? 0 : 1;
    case 'linear': {
      const x0 = (m.x0 ?? 0.5) * sx, y0 = (m.y0 ?? 0.15) * sy, x1 = (m.x1 ?? 0.5) * sx, y1 = (m.y1 ?? 0.65) * sy;
      const dx = x1 - x0, dy = y1 - y0, len2 = Math.max(1e-8, dx * dx + dy * dy);
      const t = _clamp(((x * sx - x0) * dx + (y * sy - y0) * dy) / len2);
      w = 1 - t * t * (3 - 2 * t); // giống CISmoothLinearGradient trắng→đen
      break;
    }
    case 'radial': {
      const cx = m.x0 ?? 0.5, cy = m.y0 ?? 0.15, L = Math.max(sx, sy), R = Math.max(1e-4, (m.r ?? 0.35) * L);
      const d = Math.hypot((x - cx) * sx, (y - cy) * sy);
      const r0 = R * (1 - Math.max(0.02, feather));
      w = 1 - _clamp((d - r0) / Math.max(1e-6, R - r0));
      break;
    }
    case 'luminance': {
      const r = c ? c[0] : 0, g = c ? c[1] : 0, b = c ? c[2] : 0;
      const lum = _lum709(r, g, b); // đúng Layers.swift: 0.2126*r + 0.7152*g + 0.0722*b
      const lo = m.lo ?? 0.6, hi = m.hi ?? 1.0, f = Math.max(0.02, feather * 0.4);
      w = _sstep(lo - f, lo + f, lum) * (1 - _sstep(hi - f, hi + f, lum));
      break;
    }
    case 'brush':
      w = _sampleBrush(maskDecode(m.bitmap || m.bmp), x, y);
      break;
    default:
      w = 1;
  }
  if (inv) w = 1 - w;
  if (density < 0.999) w = w * density + (1 - density);
  return _clamp(w);
}

// kind: 0=none, 1=linear, 2=radial, 3=luminance, 4=brush
const MASK_GLSL = `
float mat(int kind, vec2 q, vec2 size, vec3 srgb, sampler2D brush, vec4 p0, vec4 p1, int inv, float feather, float density){
  // p0 = (x0, y0, x1, y1), p1 = (r, lo, hi, 0)
  float w = 1.0;
  if (kind == 0) {
    return inv != 0 ? 0.0 : 1.0;
  } else if (kind == 1) {
    vec2 a = p0.xy * size, b = p0.zw * size, d = b - a;
    float t = clamp(dot(q * size - a, d) / max(1e-6, dot(d, d)), 0.0, 1.0);
    w = 1.0 - t * t * (3.0 - 2.0 * t);
  } else if (kind == 2) {
    float L = max(size.x, size.y);
    float d = length((q - p0.xy) * size);
    float R = max(1.0, p1.x * L);
    float r0 = R * (1.0 - max(0.02, feather));
    w = 1.0 - clamp((d - r0) / max(1e-4, R - r0), 0.0, 1.0);
  } else if (kind == 3) {
    float y = dot(srgb, vec3(0.2126, 0.7152, 0.0722));
    float f = max(0.02, feather * 0.4);
    w = smoothstep(p1.y - f, p1.y + f, y) * (1.0 - smoothstep(p1.z - f, p1.z + f, y));
  } else if (kind == 4) {
    w = texture(brush, q).r;
  }
  if (inv != 0) w = 1.0 - w;
  if (density < 0.999) w = w * density + (1.0 - density);
  return clamp(w, 0.0, 1.0);
}`;

// MARK: - GLSL theo vị trí cho 4 loại: gradient, pattern, sunlight, noise
// Giao diện: vec4 lop(vec2 q, vec2 size, vec3 c), q = toạ độ ảnh đầy đủ 0–1 gốc trên-trái, a = độ phủ.
const LOP_GLSL = {
  gradient: `
uniform vec3 uCol;
uniform float uAngle, uPos, uSpread;
vec4 lop(vec2 q, vec2 size, vec3 c){
  float ang = radians(uAngle);
  float L = max(size.x, size.y);
  vec2 d = vec2(cos(ang), sin(ang));
  vec2 ctr = vec2(0.5 - d.x * (0.5 - uPos), 0.5 - d.y * (0.5 - uPos)) * size;
  float sp = max(0.02, uSpread) * L;
  vec2 a = ctr - d * (sp * 0.5);
  vec2 b = ctr + d * (sp * 0.5);
  vec2 ab = b - a;
  float t = clamp(dot(q * size - a, ab) / max(1e-6, dot(ab, ab)), 0.0, 1.0);
  float cov = 1.0 - t * t * (3.0 - 2.0 * t);
  return vec4(uCol, cov);
}`,

  pattern: `
uniform vec3 uCol;
uniform int uType;
uniform float uSize, uDensity, uAngle;
float _ph(vec2 p){
  uvec2 q = uvec2(ivec2(floor(p)) + 40000);
  uint n = q.x * 1597334677u ^ q.y * 3812015801u;
  n = (n ^ (n >> 15)) * 2246822519u;
  n ^= n >> 13; n *= 3266489917u; n ^= n >> 16;
  return float(n) / 4294967295.0;
}
float _stripe(vec2 p, float w){
  float f = fract(p.x / max(1.0, w));
  return step(0.5, f);
}
vec4 lop(vec2 q, vec2 size, vec3 c){
  float L = max(size.x, size.y);
  float w = max(2.0, uSize / 100.0 * L);
  float k = clamp(uDensity / 100.0, 0.0, 1.0);
  float a = radians(uAngle);
  float ca = cos(a), sa = sin(a);
  vec2 rel = (q - 0.5) * size;
  vec2 p = vec2(ca * rel.x - sa * rel.y, sa * rel.x + ca * rel.y);
  float m = 0.0;
  float g = max(0.25, w / 8.0);
  if (uType == 1) {
    m = 0.5 * (_ph(p / vec2(g * 6.0, g * 0.6)) + _ph(p / vec2(g * 0.6, g * 6.0))) * k;
  } else if (uType == 2) {
    m = _stripe(p, w) * k;
  } else if (uType == 3) {
    float cell = w * 1.6;
    vec2 f = fract(p / cell) - 0.5;
    float r = length(f);
    m = (1.0 - smoothstep(0.28, 0.34, r)) * k;
  } else if (uType == 4) {
    float cx = floor(p.x / w), cy = floor(p.y / w);
    m = mod(cx + cy, 2.0) * k;
  } else if (uType == 5) {
    float l1 = abs(_stripe(p, w) - _stripe(p + vec2(w * 0.12, 0.0), w));
    vec2 p2 = vec2(-p.y, p.x);
    float l2 = abs(_stripe(p2, w) - _stripe(p2 + vec2(w * 0.12, 0.0), w));
    m = max(l1, l2) * k;
  } else {
    float n = 0.5 * _ph(p / g) + 0.25 * _ph(p / (g * 2.3)) + 0.25 * _ph(p / (g * 5.0));
    m = (n * 0.4 + 0.3) * k;
  }
  return vec4(uCol, clamp(m, 0.0, 1.0));
}`,

  sunlight: `
uniform vec2 uSunPos;
uniform float uSize, uPower, uWarm, uHaze, uShade, uFlare, uRays;
uniform sampler2D farT;
float _sg(vec2 q, vec2 c, vec2 size, float r){
  float d = length((q - c) * size), R = max(2.0, r * 1.6);
  return exp(-d * d / (2.0 * R * R * 0.25));
}
vec3 _lab(vec3 s){
  vec3 c = dec(clamp(s, 0.0, 1.0));
  float l = pow(max(0.0, dot(c, vec3(.4122214708, .5363325363, .0514459929))), 1.0 / 3.0), m = pow(max(0.0, dot(c, vec3(.2119034982, .6806995451, .1073969566))), 1.0 / 3.0), n = pow(max(0.0, dot(c, vec3(.0883024619, .2817188376, .6299787005))), 1.0 / 3.0);
  return vec3(.2104542553 * l + .793617785 * m - .0040720468 * n, 1.9779984951 * l - 2.428592205 * m + .4505937099 * n, .0259040371 * l + .7827717662 * m - .808675766 * n);
}
vec3 _rgb(vec3 v){
  float l = v.x + .3963377774 * v.y + .2158037573 * v.z, m = v.x - .1055613458 * v.y - .0638541728 * v.z, n = v.x - .0894841775 * v.y - 1.291485548 * v.z; l = l * l * l; m = m * m * m; n = n * n * n;
  return enc(clamp(vec3(4.0767416621 * l - 3.3077115913 * m + .2309699292 * n, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * n, -.0041960863 * l - .7034186147 * m + 1.707614701 * n), 0.0, 1.0));
}
vec4 lop(vec2 q, vec2 size, vec3 c){
  c = clamp(c, 0.0, 1.0);
  float L = max(size.x, size.y), pw = uPower / 100.0, wm = uWarm / 100.0, hz = uHaze / 100.0, fl = uFlare / 100.0, sh = uShade / 100.0, ry = uRays / 100.0;
  vec3 sunCol = vec3(1.0, 0.95 - 0.17 * wm, 0.84 - 0.42 * wm), o = _lab(c);
  float kw = 0.7 * pw, tw = 1.1 * wm * pw, ks = 0.42 * sh;
  float n1 = _lab(c + kw * c * (1.0 - c) * (1.0 - 0.9 * smoothstep(0.68, 0.95, c))).x, q1 = smoothstep(0.08, 0.45, o.x) * (1.0 - 0.6 * smoothstep(0.85, 1.0, o.x)), m1 = min(1.1, sqrt(n1 / max(0.02, o.x)));
  vec3 lit = _rgb(vec3(n1, o.y * m1 + 0.008 * tw * q1, o.z * m1 + 0.05 * tw * q1));
  float n2 = _lab(c - ks * c * (1.0 - c)).x, q2 = smoothstep(0.1, 0.4, o.x);
  vec3 cool = _rgb(vec3(n2, o.y - 0.003 * sh * q2, o.z - 0.014 * sh * q2));
  vec2 v = (uSunPos - 0.5) * size; float nn = max(1.0, length(v)); vec2 u = v / nn, near = 0.5 * size + u * min(nn, 0.42 * L), ab = -u * (0.42 * L + min(nn, 0.42 * L));
  float t = clamp(dot(q * size - near, ab) / dot(ab, ab), 0.0, 1.0), side = 1.0 - t * t * (3.0 - 2.0 * t);
  vec3 res = mix(cool, lit, side);
  float ch = length(o.yz), hu = atan(o.z, o.y), sk = smoothstep(0.02, 0.05, ch) * (1.0 - smoothstep(0.15, 0.2, ch)) * smoothstep(0.26, 0.56, hu) * (1.0 - smoothstep(1.31, 1.6, hu)) * smoothstep(0.3, 0.45, o.x);
  res = mix(res, c, 0.45 * sk);
  if (hz > 0.01) res = mix(res, vec3(0.86, 0.78 - 0.05 * wm, 0.7 - 0.13 * wm), 0.5 * hz * _sg(q, uSunPos, size, 0.55 * L));
  float s = uSize * L, g = 0.7 * _sg(q, uSunPos, size, 0.2 * s) + 0.62 * _sg(q, uSunPos, size, 0.5 * s) + 0.42 * _sg(q, uSunPos, size, 1.1 * s);
  if (ry > 0.01) {
    float a = 0.0, W = 0.0;
    for (int i = 0; i < 24; i++) {
      float k = (float(i) + 0.5) / 24.0, w = 1.0 - k; vec2 p = q + (uSunPos - q) * k * 0.45;
      a += w * smoothstep(0.65, 0.92, dot(enc(texture(farT, vec2(p.x, 1.0 - p.y)).rgb), vec3(0.2126, 0.7152, 0.0722))) * _sg(p, uSunPos, size, 0.7 * L); W += w;
    }
    g += 3.45 * ry * a / W;
  }
  vec3 gl = sunCol * g * pw * (1.0 - 0.4 * sk);
  if (fl > 0.01) {
    vec2 d = uSunPos - vec2(0.5);
    float ts[3] = float[3](0.6, 1.35, 1.7), rs[3] = float[3](0.03, 0.022, 0.07), as[3] = float[3](0.16, 0.12, 0.09);
    for (int i = 0; i < 3; i++) { float rr = rs[i] * L; gl += (1.0 - smoothstep(rr * 0.7, rr, length((q - uSunPos + d * ts[i]) * size))) * as[i] * fl * vec3(1.0, 0.8, 0.55); }
  }
  return vec4(1.0 - (1.0 - res) * (1.0 - clamp(gl, 0.0, 1.0)), 1.0);
}`,

  noise: `
uniform float uAmount, uSize;
float _nh(vec2 p){
  uvec2 q = uvec2(ivec2(floor(p)) + 40000);
  uint n = q.x * 1597334677u ^ q.y * 3812015801u;
  n = (n ^ (n >> 15)) * 2246822519u;
  n ^= n >> 13; n *= 3266489917u; n ^= n >> 16;
  return float(n) / 4294967295.0;
}
vec4 lop(vec2 q, vec2 size, vec3 c){
  float sz = max(1.0, uSize * max(size.x, size.y) / 1600.0);
  float n = _nh(q * size / sz) - 0.5;
  float k = (uAmount / 100.0) * 0.35;
  return vec4(clamp(c + vec3(n * k), 0.0, 1.0), 1.0);
}`
};

if (typeof module !== 'undefined') {
  module.exports = { LKINDS, lopMoi, lopMau, lopBanKinh, lopNewMask, lopPad, maskEncode, maskDecode, lopPackMask, lopUnpackMask, LOP_GLSL, BLENDS, BLEND_GLSL, tron, MASK_GLSL, matNa };
}
