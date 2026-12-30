// VCHU — vẽ chữ tiêu đề lên khung video (giống VFonts + makeTitle trong VideoEngine.swift)
(function (root) {
  "use strict";

  // 19 phông giống VFonts.list: [tên hiển thị, khoá, chuỗi font-family cho Safari]
  var FONTS = [
    ["Mặc định", "system", '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif'],
    ["Bo tròn", "system-rounded", 'ui-rounded, "SF Pro Rounded", -apple-system, "Hiragino Maru Gothic ProN", sans-serif'],
    ["Có chân", "system-serif", 'ui-serif, "New York", "Times New Roman", Georgia, serif'],
    ["Máy chữ", "system-mono", 'ui-monospace, "SF Mono", Menlo, Courier, monospace'],
    ["Avenir", "AvenirNext-Regular", '"Avenir Next", Avenir, -apple-system, sans-serif'],
    ["Helvetica", "HelveticaNeue", '"Helvetica Neue", Helvetica, Arial, sans-serif'],
    ["Futura", "Futura-Medium", 'Futura, "Trebuchet MS", sans-serif'],
    ["Gill Sans", "GillSans", '"Gill Sans", "Gill Sans MT", "Avenir Next", -apple-system, Calibri, sans-serif'],
    ["Georgia", "Georgia", 'Georgia, "Times New Roman", serif'],
    ["Times", "TimesNewRomanPSMT", '"Times New Roman", Times, serif'],
    ["Palatino", "Palatino-Roman", 'Palatino, "Palatino Linotype", "Book Antiqua", serif'],
    ["Baskerville", "Baskerville", 'Baskerville, "Times New Roman", serif'],
    ["Didot", "Didot", 'Didot, "Bodoni MT", Baskerville, Georgia, serif'],
    ["Optima", "Optima-Regular", 'Optima, "Avenir Next", -apple-system, Candara, "Noto Sans", sans-serif'],
    ["Typewriter", "AmericanTypewriter", '"American Typewriter", "Courier New", Courier, monospace'],
    ["Viết tay", "Noteworthy-Light", 'Noteworthy, "Bradley Hand", cursive'],
    ["Snell", "SnellRoundhand", '"Snell Roundhand", "Zapfino", cursive'],
    ["Chalkboard", "ChalkboardSE-Regular", '"Chalkboard SE", "Comic Sans MS", cursive'],
    ["Copperplate", "Copperplate", 'Copperplate, "Copperplate Gothic Light", Georgia, serif']
  ];

  // 4 màu chữ: trắng, đen, vàng kem, cam đất
  var COLORS = ["#fff", "#000", "#ffedc7", "#d97338"];

  function fontFamily(key) {
    for (var i = 0; i < FONTS.length; i++) {
      if (FONTS[i][1] === key) return FONTS[i][2];
    }
    return FONTS[0][2];
  }

  function makeCanvas(w, h) {
    var cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    return cv;
  }

  // Xuống dòng tại maxW, tôn trọng dấu xuống dòng tay \n
  function wrapText(ctx, text, maxW) {
    var paras = text.split(/\r?\n/);
    var out = [];
    for (var p = 0; p < paras.length; p++) {
      var para = paras[p];
      if (!para) {
        out.push("");
        continue;
      }
      var words = para.split(/\s+/);
      var line = "";
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        if (!w) continue;
        var cand = line ? line + " " + w : w;
        if (ctx.measureText(cand).width <= maxW) {
          line = cand;
        } else {
          if (line) {
            out.push(line);
            line = "";
          }
          // Nếu 1 từ dài hơn maxW thì bẻ theo ký tự
          if (ctx.measureText(w).width <= maxW) {
            line = w;
          } else {
            var part = "";
            var chars = Array.from ? Array.from(w) : w.split("");
            for (var j = 0; j < chars.length; j++) {
              var ch = chars[j];
              if (part && ctx.measureText(part + ch).width > maxW) {
                out.push(part);
                part = ch;
              } else {
                part += ch;
              }
            }
            line = part;
          }
        }
      }
      if (line) out.push(line);
    }
    return out.length ? out : [text];
  }

  // Vẽ hình chữ nhật bo góc (dùng roundRect nếu có, không thì path thủ công)
  function fillRoundRect(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    if (typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rr);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
    ctx.fill();
  }

  // title = { text, size, y, font, color, box, bold }
  // W, H: kích thước khung đích
  // Trả về null nếu rỗng, ngược lại { cv, x, y, w, h } (x, y là góc trên trái trong khung)
  function draw(title, W, H) {
    if (!title || !(W > 0) || !(H > 0)) return null;
    var s = String(title.text == null ? "" : title.text).trim();
    if (!s) return null;

    var sz = Number.isFinite(title.size) ? title.size : 0.06;
    var fs = Math.max(14, Math.min(W, H) * sz);
    var bold = title.bold !== false;
    var ci = Number.isFinite(title.color) ? Math.trunc(title.color) : 0;
    if (ci < 0) ci = 0;
    if (ci >= COLORS.length) ci = COLORS.length - 1;
    var col = COLORS[ci];
    var dark = ci === 1;
    var box = !!title.box;
    var ty = Number.isFinite(title.y) ? title.y : 0.18;
    var fontStr = (bold ? 600 : 400) + " " + fs + "px " + fontFamily(title.font);

    // Canvas tạm để đo bề rộng chữ
    var tmp = makeCanvas(1, 1);
    var tctx = tmp.getContext("2d");
    if (!tctx) return null;
    tctx.font = fontStr;
    tctx.textBaseline = "alphabetic";
    tctx.textAlign = "center";

    var maxW = W * 0.9;
    var lines = wrapText(tctx, s, maxW);
    var maxLeft = 0.5;
    var maxRight = 0.5;
    var maxAsc = 0;
    var maxDesc = 0;
    var firstAsc = 0;
    var lastDesc = 0;
    for (var i = 0; i < lines.length; i++) {
      var m = tctx.measureText(lines[i]);
      var half = m.width / 2;
      var l = Number.isFinite(m.actualBoundingBoxLeft) ? Math.max(m.actualBoundingBoxLeft, half) : half;
      var r = Number.isFinite(m.actualBoundingBoxRight) ? Math.max(m.actualBoundingBoxRight, half) : half;
      var asc = Number.isFinite(m.actualBoundingBoxAscent) ? m.actualBoundingBoxAscent : fs * 0.85;
      var desc = Number.isFinite(m.actualBoundingBoxDescent) ? m.actualBoundingBoxDescent : fs * 0.25;
      if (l > maxLeft) maxLeft = l;
      if (r > maxRight) maxRight = r;
      if (asc > maxAsc) maxAsc = asc;
      if (desc > maxDesc) maxDesc = desc;
      if (i === 0) firstAsc = asc;
      if (i === lines.length - 1) lastDesc = desc;
    }
    var hasShadow = !dark && !box;
    var shadowPad = hasShadow ? Math.ceil(fs * 0.25) : 0;
    var padX = Math.max(fs * 0.5, shadowPad);
    var padY = Math.max(fs * 0.35, shadowPad);
    var lh = Math.max(fs * 1.25, maxAsc + maxDesc + fs * 0.12);

    var w = Math.ceil(maxLeft + maxRight + padX * 2);
    var h = Math.ceil(firstAsc + (lines.length - 1) * lh + lastDesc + padY * 2);
    var cv = makeCanvas(w, h);
    var ctx = cv.getContext("2d");
    if (!ctx) return null;

    if (typeof ctx.clearRect === "function") ctx.clearRect(0, 0, w, h);

    // Nền mờ sau chữ (nếu bật)
    if (box) {
      ctx.fillStyle = dark ? "rgba(255,255,255,0.4)" : "rgba(0,0,0,0.4)";
      fillRoundRect(ctx, 0, 0, w, h, fs * 0.25);
    }

    // Bóng đổ nhẹ khi không có nền mờ và chữ không phải màu đen
    ctx.font = fontStr;
    ctx.fillStyle = col;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "center";
    if (hasShadow) {
      ctx.shadowColor = "rgba(0,0,0,0.55)";
      ctx.shadowBlur = fs * 0.2;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    } else {
      ctx.shadowColor = "rgba(0,0,0,0)";
      ctx.shadowBlur = 0;
    }

    var cx = padX + maxLeft;
    var base0 = padY + firstAsc;
    for (var k = 0; k < lines.length; k++) {
      ctx.fillText(lines[k], cx, base0 + k * lh);
    }

    // Vị trí y tính từ dưới lên (giống VText.y) -> đổi sang toạ độ trên-trái của khung
    var x = Math.round((W - w) / 2);
    var y = Math.round(H * (1 - ty) - h / 2);
    return { cv: cv, x: x, y: y, w: w, h: h };
  }

  var VCHU = {
    FONTS: FONTS,
    COLORS: COLORS,
    draw: draw
  };

  root.VCHU = VCHU;
  if (typeof module !== "undefined") module.exports = VCHU;
})(typeof globalThis !== "undefined" ? globalThis : this);
