// Hiệu ứng động, chuyển cảnh, khung hình và chữ trên nền WebGL2 (ánh sáng tuyến tính, uv.y = 0 ở đáy).
// Chỉ tạo duy nhất tên ngoài cùng là VFX; shader đăng ký kiểu lười qua eng.lyP["vx_..."].
const VFX = (() => {
  const BEAT_FX = { shake: 1, pulse: 1, flash: 1, rgb: 1, glitch: 1 };
  const TRANS_LIST = [
    "none", "dissolve", "black", "white", "slideLeft", "slideUp",
    "wipe", "zoom", "blur", "spin", "whip", "flashZoom", "glitch", "circle", "bounce"
  ];
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const smooth = p => { const q = clamp(p, 0, 1); return q * q * (3 - 2 * q); };
  const trunc = v => (v < 0 ? Math.ceil(v) : Math.floor(v));

  // Độ mạnh nhịp tại giây t: 1 ngay lúc vào nhịp rồi tắt dần.
  function kick(t, rate, beats) {
    let dt;
    if (!beats || beats.length === 0) {
      const per = Math.max(0.05, 1.1 - rate * 0.8);
      dt = ((t % per) + per) % per;
    } else {
      let lo = 0, hi = beats.length;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (beats[m] <= t + 0.005) lo = m + 1;
        else hi = m;
      }
      dt = lo > 0 ? t - beats[lo - 1] : 9;
    }
    return Math.exp(-Math.max(0, dt) * 9);
  }

  // Số ngẫu nhiên cố định theo khung để xem trước và xuất giống nhau.
  function rnd(n, k) {
    const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  const GLSL_NOISE = `
float vxH(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float vxRand(vec2 p, float s){ return vxH(floor(p) + vec2(s * 17.3, s * 31.7)); }
vec3 vxSoftLight(vec3 b, vec3 s){
  return mix(
    2.0 * b * s + b * b * (1.0 - 2.0 * s),
    sqrt(max(b, 0.0)) * (2.0 * s - 1.0) + 2.0 * b * (1.0 - s),
    step(0.5, s)
  );
}
vec3 vxScreen(vec3 b, vec3 s){ return 1.0 - (1.0 - clamp(b, 0.0, 1.0)) * (1.0 - clamp(s, 0.0, 1.0)); }
`;

  function registerShaders(eng) {
    const P = (n, src) => { if (!eng.lyP[n]) eng.lyP[n] = src; };

    // Đầu ra cuối: nhân fade trong ánh sáng tuyến tính rồi enc sang sRGB.
    P("vx_out", `uniform sampler2D t; uniform float fade;
void main(){ vec3 c = max(texture(t, uv).rgb, 0.0) * fade; o = vec4(enc(c), 1.0); }`);

    // Sao chép đơn giản.
    P("vx_copy", `uniform sampler2D t;
void main(){ o = vec4(texture(t, uv).rgb, 1.0); }`);

    // Đưa texture sRGB (cỡ bất kỳ) vào khung W×H tuyến tính, hỗ trợ xoay/lật và lọc mip/siêu mẫu khi thu nhỏ.
    P("vx_fit", `uniform sampler2D t; uniform vec2 uScale, uSrc; uniform float uRot, uFlip, uTap;
vec2 vxMap(vec2 p){
  if(uFlip > 0.5) p.x = 1.0 - p.x;
  if(uRot > 2.5) return vec2(p.y, 1.0 - p.x);
  if(uRot > 1.5) return vec2(1.0 - p.x, 1.0 - p.y);
  if(uRot > 0.5) return vec2(1.0 - p.y, p.x);
  return p;
}
void main(){
  vec2 p = (uv - 0.5) / uScale + 0.5;
  if(p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0){ o = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec2 q = vxMap(p);
  vec3 c;
  if(uTap > 2.5){
    vec2 stepV = (0.333 / uSrc) * uTap;
    vec3 s = vec3(0.0);
    for(int y = -1; y <= 1; y++){
      for(int x = -1; x <= 1; x++){
        s += dec(texture(t, clamp(q + vec2(float(x), float(y)) * stepV, 0.0, 1.0)).rgb);
      }
    }
    c = s / 9.0;
  } else if(uTap > 1.2){
    vec2 d = (0.25 / uSrc) * uTap;
    c = 0.25 * (
      dec(texture(t, clamp(q + vec2(-d.x, -d.y), 0.0, 1.0)).rgb) +
      dec(texture(t, clamp(q + vec2( d.x, -d.y), 0.0, 1.0)).rgb) +
      dec(texture(t, clamp(q + vec2(-d.x,  d.y), 0.0, 1.0)).rgb) +
      dec(texture(t, clamp(q + vec2( d.x,  d.y), 0.0, 1.0)).rgb)
    );
  } else {
    c = dec(texture(t, clamp(q, 0.0, 1.0)).rgb);
  }
  o = vec4(max(c, 0.0), 1.0);
}`);

    // Chồng chữ: texture sRGB alpha thẳng, x/y theo góc trên trái khung, m = {s, dx, dy, a}.
    P("vx_put", `uniform sampler2D t, tx; uniform vec2 uFrame, uTSize, uCenter; uniform float uS, uAlpha;
void main(){
  vec3 base = texture(t, uv).rgb;
  vec2 px = uv * uFrame;
  vec2 rel = (px - uCenter) / max(uS, 0.001);
  vec2 q = rel / uTSize + 0.5;
  if(q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0){ o = vec4(base, 1.0); return; }
  vec4 tc = texture(tx, q);
  float al = clamp(tc.a * uAlpha, 0.0, 1.0);
  vec3 tlin = dec(tc.rgb);
  o = vec4(mix(base, tlin, al), 1.0);
}`);

    // Biến đổi hình học dùng chung: zoomIn, zoomOut, pan, shake, pulse.
    P("vx_xfm", `uniform sampler2D t; uniform vec2 uShift, uRes; uniform float uZoom, uRot;
void main(){
  vec2 p = (uv - 0.5 - uShift) * uRes;
  float ca = cos(-uRot), sa = sin(-uRot);
  vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca) / max(uZoom, 0.001);
  vec2 tuv = clamp(q / uRes + 0.5, 0.0, 1.0);
  o = vec4(texture(t, tuv).rgb, 1.0);
}`);

    // Chớp sáng tuyến tính.
    P("vx_flash", `uniform sampler2D t; uniform float uMul, uAdd;
void main(){
  vec3 c = texture(t, uv).rgb * uMul + dec(vec3(uAdd));
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`);

    // Tách màu R/G/B ngang.
    P("vx_rgb", `uniform sampler2D t; uniform float uD;
void main(){
  float r = texture(t, clamp(uv - vec2(uD, 0.0), 0.0, 1.0)).r;
  float g = texture(t, uv).g;
  float b = texture(t, clamp(uv + vec2(uD, 0.0), 0.0, 1.0)).b;
  o = vec4(r, g, b, 1.0);
}`);

    // Nhiễu sóng: tách màu + tối đa 5 dải ngang xô lệch (1 lượt).
    P("vx_glitch", `uniform sampler2D t; uniform float uD; uniform vec4 b0, b1, b2, b3, b4;
void main(){
  float dx = 0.0;
  if(uv.y >= b0.x && uv.y < b0.y) dx = b0.z;
  if(uv.y >= b1.x && uv.y < b1.y) dx = b1.z;
  if(uv.y >= b2.x && uv.y < b2.y) dx = b2.z;
  if(uv.y >= b3.x && uv.y < b3.y) dx = b3.z;
  if(uv.y >= b4.x && uv.y < b4.y) dx = b4.z;
  vec2 q = vec2(clamp(uv.x - dx, 0.0, 1.0), uv.y);
  float r = textureLod(t, clamp(q - vec2(uD, 0.0), 0.0, 1.0), 0.0).r;
  float g = textureLod(t, q, 0.0).g;
  float b = textureLod(t, clamp(q + vec2(uD, 0.0), 0.0, 1.0), 0.0).b;
  o = vec4(r, g, b, 1.0);
}`);

    // Băng VHS: tách màu nhẹ, hạ tương phản/bão hoà, sọc ngang và dải nhiễu trôi xuống.
    P("vx_vhs", GLSL_NOISE + `uniform sampler2D t; uniform vec2 uRes; uniform float uAmt, uD, uBand, uSeed;
void main(){
  vec3 c;
  c.r = texture(t, clamp(uv - vec2(uD, 0.0), 0.0, 1.0)).r;
  c.g = texture(t, uv).g;
  c.b = texture(t, clamp(uv + vec2(uD, 0.0), 0.0, 1.0)).b;
  vec3 s = enc(clamp(c, 0.0, 1.0));
  float lum = dot(s, vec3(0.2126, 0.7152, 0.0722));
  s = mix(vec3(lum), s, 1.0 - 0.3 * uAmt);
  s = (s - 0.5) * (1.0 - 0.12 * uAmt) + 0.5 + 0.03 * uAmt;
  c = dec(clamp(s, 0.0, 1.0));
  float lineW = max(2.0, uRes.y / 300.0);
  float scan = 0.5 + 0.5 * sin(uv.y * uRes.y * 3.14159265 / lineW);
  float scanMul = mix(dec(vec3(1.0 - 0.22 * uAmt)).x, 1.0, smoothstep(0.3, 0.7, scan));
  c *= scanMul;
  if(uv.y >= uBand && uv.y <= uBand + 0.05){
    float nz = vxRand(uv * uRes / vec2(5.0, 1.6), uSeed);
    vec3 st = dec(vec3(nz * 0.5 * uAmt));
    c = vxScreen(c, st);
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`);

    // Phim cũ: rung dọc nhẹ, sepia, chớp sáng, hạt phim, tối đa 2 vết xước dọc, tối góc.
    P("vx_film", GLSL_NOISE + `uniform sampler2D t; uniform vec2 uRes; uniform float uAmt, uFlick, uDy, uSeed; uniform vec4 uScr;
void main(){
  vec2 q = clamp((uv - 0.5 - vec2(0.0, uDy)) / 1.02 + 0.5, 0.0, 1.0);
  vec3 c = texture(t, q).rgb;
  vec3 sep = vec3(
    dot(c, vec3(0.393, 0.769, 0.189)),
    dot(c, vec3(0.349, 0.686, 0.168)),
    dot(c, vec3(0.272, 0.534, 0.131))
  );
  c = mix(c, sep, 0.45 * uAmt) * uFlick;
  vec3 s = enc(clamp(c, 0.0, 1.0));
  float gs = max(1.0, min(uRes.x, uRes.y) / 900.0);
  float gr = 0.3 * uAmt;
  float nz = vxRand(uv * uRes / gs, uSeed);
  vec3 gCol = vec3(0.5 - gr * 0.5 + nz * gr);
  s = vxSoftLight(s, gCol);
  float sw = max(1.0, uRes.x / 700.0) / uRes.x;
  float sv = 0.35 * uAmt;
  if(uScr.x > 0.0 && abs(uv.x - uScr.x) < sw * 0.5) s = mix(s, vec3(sv), sv);
  if(uScr.y > 0.0 && abs(uv.x - uScr.y) < sw * 0.5) s = mix(s, vec3(sv), sv);
  c = dec(clamp(s, 0.0, 1.0));
  float d = length((uv - 0.5) * vec2(1.0, uRes.y / uRes.x)) * 1.414;
  float vig = 1.0 - clamp((d - 0.35) / 0.85, 0.0, 1.0);
  vig = mix(1.0 - clamp(uAmt * 0.72, 0.0, 0.92), 1.0, vig * vig);
  o = vec4(clamp(c * vig, 0.0, 1.0), 1.0);
}`);

    // Loé nắng: 2 đốm sáng tròn đổi chỗ theo pha, hoà trộn screen.
    P("vx_leak", `uniform sampler2D t; uniform vec2 uRes, uC1, uC2; uniform float uR1, uR2, uS;
void main(){
  vec3 c = texture(t, uv).rgb;
  vec2 px = uv * uRes;
  float d1 = clamp(1.0 - length(px - uC1) / max(uR1, 1.0), 0.0, 1.0);
  float d2 = clamp(1.0 - length(px - uC2) / max(uR2, 1.0), 0.0, 1.0);
  vec3 b1 = dec(vec3(1.0, 0.55, 0.15) * (uS * d1));
  vec3 b2 = dec(vec3(0.9, 0.2, 0.1) * (uS * d2));
  c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - b1);
  c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - b2);
  o = vec4(c, 1.0);
}`);

    // Mơ màng: trộn screen với bản mờ.
    P("vx_dream", `uniform sampler2D t, bl; uniform float uAmt;
void main(){
  vec3 c = clamp(texture(t, uv).rgb * (1.0 - 0.12 * uAmt), 0.0, 1.0);
  vec3 b = clamp(texture(bl, uv).rgb * (0.65 * 0.6 * uAmt), 0.0, 1.0);
  o = vec4(1.0 - (1.0 - c) * (1.0 - b), 1.0);
}`);

    // Soi gương ngang (nửa trái lật sang nửa phải).
    P("vx_mirror", `uniform sampler2D t;
void main(){
  float x = uv.x < 0.5 ? uv.x : 1.0 - uv.x;
  o = vec4(textureLod(t, vec2(x, uv.y), 0.0).rgb, 1.0);
}`);

    // Ba khung: lặp phần giữa (1/3..2/3 chiều cao) lên trên và xuống dưới.
    P("vx_trio", `uniform sampler2D t;
void main(){
  float y = fract(uv.y * 3.0) / 3.0 + 1.0 / 3.0;
  o = vec4(textureLod(t, vec2(uv.x, y), 0.0).rgb, 1.0);
}`);

    // Chuyển cảnh: dissolve, black, white, slideLeft, slideUp, wipe, zoom, blur, spin, circle, bounce.
    P("vx_t_mix", `uniform sampler2D a, b; uniform float uP;
void main(){ o = vec4(mix(texture(a, uv).rgb, texture(b, uv).rgb, uP), 1.0); }`);

    P("vx_t_bw", `uniform sampler2D a, b; uniform float uP, uWhite;
void main(){
  vec3 c;
  if(uWhite > 0.5){
    c = uP < 0.5
      ? texture(a, uv).rgb * (1.0 - uP * 2.0) + vec3(uP * 2.0)
      : texture(b, uv).rgb * (uP * 2.0 - 1.0) + vec3(2.0 - uP * 2.0);
  } else {
    c = uP < 0.5
      ? texture(a, uv).rgb * (1.0 - uP * 2.0)
      : texture(b, uv).rgb * (uP * 2.0 - 1.0);
  }
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`);

    P("vx_t_slide", `uniform sampler2D a, b; uniform float uP, uUp;
void main(){
  vec3 c;
  if(uUp > 0.5){
    c = uv.y >= uP
      ? textureLod(a, clamp(vec2(uv.x, uv.y - uP), 0.0, 1.0), 0.0).rgb
      : textureLod(b, clamp(vec2(uv.x, uv.y + 1.0 - uP), 0.0, 1.0), 0.0).rgb;
  } else {
    c = uv.x < 1.0 - uP
      ? textureLod(a, clamp(vec2(uv.x + uP, uv.y), 0.0, 1.0), 0.0).rgb
      : textureLod(b, clamp(vec2(uv.x - (1.0 - uP), uv.y), 0.0, 1.0), 0.0).rgb;
  }
  o = vec4(c, 1.0);
}`);

    P("vx_t_wipe", `uniform sampler2D a, b; uniform float uP;
void main(){
  float m = smoothstep(uP + 0.04, uP - 0.04, uv.x);
  o = vec4(mix(texture(a, uv).rgb, texture(b, uv).rgb, m), 1.0);
}`);

    P("vx_t_zoom", `uniform sampler2D a, b; uniform float uP;
void main(){
  float sa = 1.0 + 0.35 * uP;
  float sb = 1.35 - 0.35 * uP;
  vec3 ca = texture(a, clamp((uv - 0.5) / sa + 0.5, 0.0, 1.0)).rgb;
  vec3 cb = texture(b, clamp((uv - 0.5) / sb + 0.5, 0.0, 1.0)).rgb;
  o = vec4(mix(ca, cb, uP), 1.0);
}`);

    P("vx_t_spin", `uniform sampler2D t; uniform vec2 uRes; uniform float uAng, uZoom;
void main(){
  vec2 p = (uv - 0.5) * uRes;
  float ca = cos(-uAng), sa = sin(-uAng);
  vec2 q = vec2(p.x * ca - p.y * sa, p.x * sa + p.y * ca) / max(uZoom, 0.001);
  o = vec4(texture(t, clamp(q / uRes + 0.5, 0.0, 1.0)).rgb, 1.0);
}`);

    P("vx_t_whip", `uniform sampler2D a, b; uniform float uP, uBl;
vec3 vxWhipAt(float x){
  if(x < 1.0 - uP) return textureLod(a, clamp(vec2(x + uP, uv.y), 0.0, 1.0), 0.0).rgb;
  return textureLod(b, clamp(vec2(x - (1.0 - uP), uv.y), 0.0, 1.0), 0.0).rgb;
}
void main(){
  if(uBl < 0.001){ o = vec4(vxWhipAt(uv.x), 1.0); return; }
  vec3 acc = vec3(0.0);
  for(int i = -4; i <= 4; i++){
    acc += vxWhipAt(uv.x + float(i) * uBl * 0.25);
  }
  o = vec4(acc / 9.0, 1.0);
}`);

    P("vx_t_fzoom", `uniform sampler2D t; uniform float uZoom, uAdd;
void main(){
  vec2 q = clamp((uv - 0.5) / max(uZoom, 0.001) + 0.5, 0.0, 1.0);
  o = vec4(clamp(texture(t, q).rgb + dec(vec3(uAdd)), 0.0, 1.0), 1.0);
}`);

    P("vx_t_glitch", `uniform sampler2D a, b; uniform float uP, uD, uK; uniform vec4 b0, b1, b2, b3, b4, b5, b6;
vec3 vxGAt(float useB, vec2 q){
  vec2 ql = clamp(q - vec2(uD, 0.0), 0.0, 1.0);
  vec2 qc = clamp(q, 0.0, 1.0);
  vec2 qr = clamp(q + vec2(uD, 0.0), 0.0, 1.0);
  if(useB > 0.5){
    return vec3(
      textureLod(b, ql, 0.0).r,
      textureLod(b, qc, 0.0).g,
      textureLod(b, qr, 0.0).b
    );
  }
  return vec3(
    textureLod(a, ql, 0.0).r,
    textureLod(a, qc, 0.0).g,
    textureLod(a, qr, 0.0).b
  );
}
void main(){
  float baseB = step(0.5, uP);
  float useB = baseB;
  float dx = 0.0;
  if(uv.y >= b0.x && uv.y < b0.y){ dx = b0.z; useB = b0.w; }
  if(uv.y >= b1.x && uv.y < b1.y){ dx = b1.z; useB = b1.w; }
  if(uv.y >= b2.x && uv.y < b2.y){ dx = b2.z; useB = b2.w; }
  if(uv.y >= b3.x && uv.y < b3.y){ dx = b3.z; useB = b3.w; }
  if(uv.y >= b4.x && uv.y < b4.y){ dx = b4.z; useB = b4.w; }
  if(uv.y >= b5.x && uv.y < b5.y){ dx = b5.z; useB = b5.w; }
  if(uv.y >= b6.x && uv.y < b6.y){ dx = b6.z; useB = b6.w; }
  o = vec4(vxGAt(useB, vec2(uv.x - dx, uv.y)), 1.0);
}`);

    P("vx_t_circle", `uniform sampler2D a, b; uniform vec2 uRes; uniform float uR, uSoft;
void main(){
  float d = length((uv - 0.5) * uRes);
  float m = smoothstep(uR + uSoft, uR - uSoft, d);
  o = vec4(mix(texture(a, uv).rgb, texture(b, uv).rgb, m), 1.0);
}`);

    P("vx_t_bounce", `uniform sampler2D a, b; uniform float uE;
void main(){
  float y0 = 1.0 - uE;
  if(uv.y >= y0){
    o = vec4(textureLod(b, clamp(vec2(uv.x, uv.y - y0), 0.0, 1.0), 0.0).rgb, 1.0);
  } else {
    o = vec4(textureLod(a, uv, 0.0).rgb, 1.0);
  }
}`);
  }

  class VFX {
    constructor(eng) {
      this.eng = eng;
      registerShaders(eng);
    }

    // Chuyển ảnh/video sRGB cỡ bất kỳ sang khung W×H tuyến tính (slot 0/1 tránh đè khi chuyển cảnh).
    fit(src, W, H, fill = true, rot = 0, flip = false, slot = 0) {
      const s = slot ? 1 : 0;
      const dst = this.eng.tex("vx_f" + s, W, H, true);
      const r = ((Math.round((rot || 0) / 90) % 4) + 4) % 4;
      const sw = src.w, sh = src.h;
      const dw = (r === 1 || r === 3) ? sh : sw;
      const dh = (r === 1 || r === 3) ? sw : sh;
      const k = fill ? Math.max(W / dw, H / dh) : Math.min(W / dw, H / dh);
      const rw = dw * k, rh = dh * k;
      const tap = Math.max(dw / rw, dh / rh);
      this.eng.draw("vx_fit", dst, { t: src }, {
        uScale: [rw / W, rh / H],
        uSrc: [sw, sh],
        uRot: r,
        uFlip: flip ? 1 : 0,
        uTap: tap > 2.4 ? Math.min(3.5, tap) : (tap > 1.3 ? tap : 1)
      });
      return dst;
    }

    // Áp danh sách hiệu ứng giống VideoFX.apply. slot 0/1 tránh đè texture khung kia.
    fx(x, items, ctx = {}, slot = 0) {
      if (!items || items.length === 0) return x;
      const t = ctx.t || 0, len = Math.max(0.05, ctx.len || 1), T = ctx.T || 0, beats = ctx.beats || [];
      const W = x.w, H = x.h, s = slot ? 1 : 0;
      const n = Math.round(T * 30), u = clamp(t / len, 0, 1);
      const p0 = this.eng.tex("vx_p" + s + "_0", W, H, true);
      const p1 = this.eng.tex("vx_p" + s + "_1", W, H, true);
      let cur = x, step = 0;
      const next = () => {
        const d = (step++ & 1) === 0 ? p0 : p1;
        return (d === cur || (cur && d.t === cur.t)) ? (d === p0 ? p1 : p0) : d;
      };

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it) continue;
        const kind = it.kind, a = it.amount ?? 0.5, rate = it.rate ?? 0.5;
        if (a <= 0.001) continue;
        const k = BEAT_FX[kind] ? kick(beats.length === 0 ? t : T, rate, beats) : 0;

        if (kind === "zoomIn") {
          const d = next();
          this.eng.draw("vx_xfm", d, { t: cur }, { uShift: [0, 0], uRes: [W, H], uZoom: 1 + a * 0.6 * Math.pow(u, 1.4 - rate * 0.8), uRot: 0 });
          cur = d;
        } else if (kind === "zoomOut") {
          const d = next();
          this.eng.draw("vx_xfm", d, { t: cur }, { uShift: [0, 0], uRes: [W, H], uZoom: 1 + a * 0.6 * (1 - Math.pow(u, 1.4 - rate * 0.8)), uRot: 0 });
          cur = d;
        } else if (kind === "pan") {
          const z = 1 + a * 0.4;
          const dx = (0.5 - u) * (z - 1) * (rate < 0.5 ? -1 : 1);
          const d = next();
          this.eng.draw("vx_xfm", d, { t: cur }, { uShift: [dx, 0], uRes: [W, H], uZoom: z, uRot: 0 });
          cur = d;
        } else if (kind === "shake") {
          const w = 14 + rate * 26;
          const amp = a * Math.min(W, H) * 0.05 * (0.35 + k);
          const d = next();
          this.eng.draw("vx_xfm", d, { t: cur }, {
            uShift: [Math.sin(T * w) * amp / W, Math.cos(T * w * 1.31) * amp * 0.8 / H],
            uRes: [W, H],
            uZoom: 1 + a * 0.14,
            uRot: Math.sin(T * w * 0.83) * a * 0.02 * (0.35 + k)
          });
          cur = d;
        } else if (kind === "pulse") {
          const d = next();
          this.eng.draw("vx_xfm", d, { t: cur }, { uShift: [0, 0], uRes: [W, H], uZoom: 1 + a * 0.28 * k, uRot: 0 });
          cur = d;
        } else if (kind === "flash") {
          const d = next();
          this.eng.draw("vx_flash", d, { t: cur }, { uMul: 1 - 0.25 * a * k, uAdd: a * k * 0.95 });
          cur = d;
        } else if (kind === "rgb") {
          const sh = a * 0.028 * (0.3 + k);
          if (sh * W > 0.4) {
            const d = next();
            this.eng.draw("vx_rgb", d, { t: cur }, { uD: sh });
            cur = d;
          }
        } else if (kind === "glitch") {
          const g = Math.max(k, rnd(trunc(n / 3), 7) > 0.8 ? 0.5 : 0);
          if (g <= 0.12) continue;
          const n2 = trunc(n / 2), bands = [];
          for (let j = 0; j < 5; j++) {
            const y = rnd(n2, j), h = 0.02 + rnd(n2, j + 20) * 0.08;
            const dx = (rnd(n2, j + 40) - 0.5) * 2 * a * g * 0.22;
            bands.push([y, y + h, dx, 0]);
          }
          const d = next();
          this.eng.draw("vx_glitch", d, { t: cur }, {
            uD: a * g * 0.03,
            b0: bands[0], b1: bands[1], b2: bands[2], b3: bands[3], b4: bands[4]
          });
          cur = d;
        } else if (kind === "vhs") {
          const band = 1 - (((T * (0.1 + rate * 0.3)) % 1) + 1) % 1;
          const d = next();
          this.eng.draw("vx_vhs", d, { t: cur }, {
            uRes: [W, H], uAmt: a, uD: a * 0.009, uBand: band, uSeed: n * 0.73 + 1
          });
          cur = d;
        } else if (kind === "film") {
          const fl = 1 - a * 0.14 * rnd(trunc(n / 2), 3);
          const dy = (rnd(trunc(n / 4), 5) - 0.5) * a * 0.008;
          const n3 = trunc(n / 3);
          const s0 = rnd(n3, 30) > 0.45 ? rnd(n3, 50) : -1;
          const s1 = rnd(n3, 31) > 0.45 ? rnd(n3, 51) : -1;
          const d = next();
          this.eng.draw("vx_film", d, { t: cur }, {
            uRes: [W, H], uAmt: a, uFlick: fl, uDy: dy, uSeed: n * 1.17 + 3, uScr: [s0, s1, 0, 0]
          });
          cur = d;
        } else if (kind === "leak") {
          const ph = T * (0.25 + rate);
          const cx = (0.5 + 0.6 * Math.sin(ph)) * W;
          const sc = a * (0.6 + 0.4 * Math.sin(ph * 1.7));
          const d = next();
          this.eng.draw("vx_leak", d, { t: cur }, {
            uRes: [W, H],
            uC1: [cx, H * 0.95], uC2: [W - cx, H * 0.1],
            uR1: Math.max(W, H) * 0.6, uR2: W * 0.6,
            uS: sc
          });
          cur = d;
        } else if (kind === "dream") {
          const bl = this.eng.blur(cur, Math.max(W, H) * 0.012, "vx_db" + s);
          const d = next();
          this.eng.draw("vx_dream", d, { t: cur, bl }, { uAmt: a });
          cur = d;
        } else if (kind === "blurIn") {
          const dur = 0.3 + (1 - rate) * 1.2;
          const q = Math.max(0, 1 - t / dur);
          if (q > 0.01) {
            const sig = q * q * a * Math.max(W, H) * 0.05;
            const bl = this.eng.blur(cur, sig, "vx_bi" + s);
            const d = next();
            this.eng.draw("vx_copy", d, { t: bl }, {});
            cur = d;
          }
        } else if (kind === "mirror") {
          const d = next();
          this.eng.draw("vx_mirror", d, { t: cur }, {});
          cur = d;
        } else if (kind === "trio") {
          const d = next();
          this.eng.draw("vx_trio", d, { t: cur }, {});
          cur = d;
        }
      }
      return cur;
    }

    // Chuyển cảnh giống VideoEngine.transition. p: tiến độ thô 0..1.
    trans(kind, a, b, p0) {
      const q0 = clamp(p0, 0, 1);
      if (q0 <= 0) return a;
      if (q0 >= 1) return b;
      const p = smooth(q0);
      const W = a.w, H = a.h;
      const dst = this.eng.tex("vx_tr", W, H, true);

      switch (kind) {
        case "none":
          return p < 0.5 ? a : b;
        case "dissolve":
          this.eng.draw("vx_t_mix", dst, { a, b }, { uP: p });
          return dst;
        case "black":
          this.eng.draw("vx_t_bw", dst, { a, b }, { uP: p, uWhite: 0 });
          return dst;
        case "white":
          this.eng.draw("vx_t_bw", dst, { a, b }, { uP: p, uWhite: 1 });
          return dst;
        case "slideLeft":
          this.eng.draw("vx_t_slide", dst, { a, b }, { uP: p, uUp: 0 });
          return dst;
        case "slideUp":
          this.eng.draw("vx_t_slide", dst, { a, b }, { uP: p, uUp: 1 });
          return dst;
        case "wipe":
          this.eng.draw("vx_t_wipe", dst, { a, b }, { uP: p });
          return dst;
        case "zoom":
          this.eng.draw("vx_t_zoom", dst, { a, b }, { uP: p });
          return dst;
        case "blur": {
          const r = Math.sin(p * Math.PI) * Math.max(W, H) / 40;
          if (r < 0.3) {
            this.eng.draw("vx_t_mix", dst, { a, b }, { uP: p });
          } else {
            const ba = this.eng.blur(a, r, "vx_tba");
            const bb = this.eng.blur(b, r, "vx_tbb");
            this.eng.draw("vx_t_mix", dst, { a: ba, b: bb }, { uP: p });
          }
          return dst;
        }
        case "spin": {
          const ang = (p < 0.5 ? p : p - 1) * Math.PI / 3;
          const src = p < 0.5 ? a : b;
          const sig = Math.abs(ang) * 12;
          if (sig > 0.35) {
            const tmp = this.eng.tex("vx_sp", W, H, true);
            this.eng.draw("vx_t_spin", tmp, { t: src }, { uRes: [W, H], uAng: ang, uZoom: 1 + Math.abs(ang) });
            const bl = this.eng.blur(tmp, sig, "vx_tbs");
            this.eng.draw("vx_copy", dst, { t: bl }, {});
          } else {
            this.eng.draw("vx_t_spin", dst, { t: src }, { uRes: [W, H], uAng: ang, uZoom: 1 + Math.abs(ang) });
          }
          return dst;
        }
        case "whip": {
          const bl = Math.sin(p * Math.PI) * 0.05;
          this.eng.draw("vx_t_whip", dst, { a, b }, { uP: p, uBl: bl });
          return dst;
        }
        case "flashZoom": {
          const q = p < 0.5 ? p * 2 : 2 - p * 2;
          const src = p < 0.5 ? a : b;
          this.eng.draw("vx_t_fzoom", dst, { t: src }, { uZoom: 1 + q * 0.8, uAdd: q * q * 0.9 });
          return dst;
        }
        case "glitch": {
          const k = Math.sin(p * Math.PI);
          const n = trunc(q0 * 18);
          const baseB = p < 0.5 ? 0 : 1;
          const bands = [];
          for (let j = 0; j < 7; j++) {
            const y = rnd(n, j), h = 0.03 + rnd(n, j + 20) * 0.1;
            const dx = (rnd(n, j + 40) - 0.5) * k * 0.4;
            const useB = ((j % 2 === 0) === (p < 0.5) || k < 0.35) ? baseB : (1 - baseB);
            bands.push([y, y + h, dx, useB]);
          }
          this.eng.draw("vx_t_glitch", dst, { a, b }, {
            uP: p, uD: k * 0.04, uK: k,
            b0: bands[0], b1: bands[1], b2: bands[2], b3: bands[3], b4: bands[4], b5: bands[5], b6: bands[6]
          });
          return dst;
        }
        case "circle": {
          const R = Math.hypot(W, H) * 0.5 * p;
          const soft = Math.max(1, W * 0.015);
          this.eng.draw("vx_t_circle", dst, { a, b }, { uRes: [W, H], uR: R, uSoft: soft });
          return dst;
        }
        case "bounce": {
          const e = 1 - Math.pow(1 - q0, 3) * Math.cos(q0 * 9);
          this.eng.draw("vx_t_bounce", dst, { a, b }, { uE: e });
          return dst;
        }
        default:
          this.eng.draw("vx_t_mix", dst, { a, b }, { uP: p });
          return dst;
      }
    }

    // Chồng chữ: title = {t, w, h, x, y} (sRGB alpha thẳng, x,y góc trên trái khung), m = {s, dx, dy, a}.
    put(x, title, m) {
      if (!title || !title.t || !m || (m.a ?? 1) <= 0.001 || (m.s ?? 1) <= 0.001) return x;
      const W = x.w, H = x.h;
      const tw = title.w, th = title.h;
      const txObj = title.t && title.t.t ? title.t : { t: title.t, w: tw, h: th };
      const dst0 = this.eng.tex("vx_tx0", W, H, false);
      const dst = (x === dst0 || (x && x.t === dst0.t)) ? this.eng.tex("vx_tx1", W, H, false) : dst0;
      const cx = (title.x || 0) + tw * 0.5 + (m.dx || 0) * W;
      const cy = H - ((title.y || 0) + th * 0.5) + (m.dy || 0) * H;
      this.eng.draw("vx_put", dst, { t: x, tx: txObj }, {
        uFrame: [W, H],
        uTSize: [tw, th],
        uCenter: [cx, cy],
        uS: m.s ?? 1,
        uAlpha: m.a ?? 1
      });
      return dst;
    }

    // Vẽ ra canvas của eng (framebuffer null), nhân fade trong ánh sáng tuyến tính rồi enc sang sRGB.
    out(x, fade = 1) {
      this.eng.draw("vx_out", null, { t: x }, { fade });
    }
  }

  VFX.TRANS = TRANS_LIST;
  VFX.FX = [
    "zoomIn", "zoomOut", "pan", "shake", "pulse", "flash", "rgb",
    "glitch", "vhs", "film", "leak", "dream", "blurIn", "mirror", "trio"
  ];
  return VFX;
})();
