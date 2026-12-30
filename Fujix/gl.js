// Dựng ảnh bằng WebGL2. Bán kính hiệu ứng tính theo cạnh dài ảnh nên xem trước = ảnh lưu.
class Engine {
  constructor(canvas) {
    this.cv = canvas; const g = this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true, premultipliedAlpha: false });
    if (!g) throw new Error("Trình duyệt không hỗ trợ WebGL2");
    this.half = !!(g.getExtension("EXT_color_buffer_float") || g.getExtension("EXT_color_buffer_half_float"));
    this.fb = g.createFramebuffer(); this.pool = {}; this.prog = {}; this.luts = {};
    g.bindVertexArray(g.createVertexArray());
    const H = `#version 300 es
precision highp float; precision highp sampler3D; in vec2 uv; out vec4 o;
vec3 enc(vec3 l){ l=max(l,0.); return mix(12.92*l, 1.055*pow(max(l,1e-8),vec3(1./2.4))-.055, step(.0031308,l)); }
vec3 dec(vec3 s){ return mix(s/12.92, pow((max(s,0.)+.055)/1.055,vec3(2.4)), step(.04045,s)); }
vec3 cube(sampler3D t, vec3 c, float n){ return texture(t, clamp(c,0.,1.)*(n-1.)/n+.5/n).rgb; }
`;
    const P = (n, b) => {
      const sh = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error(n + ": " + g.getShaderInfoLog(x)); return x; };
      const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, `#version 300 es
out vec2 uv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); uv=p; gl_Position=vec4(p*2.-1.,0,1); }`)); g.attachShader(p, sh(g.FRAGMENT_SHADER, H + b)); g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(n + ": " + g.getProgramInfoLog(p)); this.prog[n] = { p, u: {} };
    };
    P("a", `uniform sampler2D t,DM; uniform sampler3D L; uniform float n,drAmt,drMax; uniform mat3 drMat; void main(){ vec3 j=texture(t,uv).rgb; if(drAmt>0.){ vec3 qh=drMat*vec3(uv,1.); vec2 q=qh.xy/qh.z; vec4 m=texture(DM,clamp(q,0.,1.)); vec3 E=m.rgb*m.rgb*drMax; vec3 w=smoothstep(vec3(.88),vec3(.98),j), x=mix(dec(j),max(dec(j),E),w); x*=exp2(-m.a*4.*drAmt); vec3 sh=max(x-.9,0.); x=min(x,.9)+.1*(sh*10.)/(1.+sh*10.); j=enc(max(mix(dec(j),x,min(1.,drAmt*5.)),0.)); } o=vec4(dec(cube(L,j,n)),1); }`);
    P("b", `uniform sampler2D t; uniform sampler3D L; uniform float n; void main(){ o=vec4(dec(cube(L,enc(texture(t,uv).rgb),n)),1); }`);
    P("copy", `uniform sampler2D t; uniform float lod; void main(){ o=vec4(textureLod(t,uv,lod).rgb,1); }`);
    P("bright", `uniform sampler2D t; uniform float lod; void main(){ o=vec4(clamp(textureLod(t,uv,lod).rgb-.45,0.,1.),1); }`);
    P("blur", `uniform sampler2D t; uniform vec2 d; uniform float s; void main(){ vec3 a=texture(t,uv).rgb; float w=1.; for(int i=1;i<=24;i++){ float x=float(i); if(x>s*3.2) break; float k=exp(-x*x/(2.*s*s)); a+=k*(texture(t,uv+d*x).rgb+texture(t,uv-d*x).rgb); w+=2.*k; } o=vec4(a/w,1); }`);
    P("morph", `uniform sampler2D t; uniform vec2 d; uniform float r,m; void main(){ vec3 a=texture(t,uv).rgb; for(int i=1;i<=16;i++){ float x=float(i); if(x>r) break; vec3 p=texture(t,uv+d*x).rgb,q=texture(t,uv-d*x).rgb; a=m>0.?max(a,max(p,q)):min(a,min(p,q)); } o=vec4(a,1); }`);
    P("usm", `uniform sampler2D t,bl,hi,lo; uniform float k,halo; void main(){ vec3 x=texture(t,uv).rgb,b=texture(bl,uv).rgb; vec3 y;
 if(k>=0.){ y=x+k*(x-b); if(halo>0.) y=max(min(y,texture(hi,uv).rgb+.02),texture(lo,uv).rgb-.02); } else { y=mix(x,b,-k); if(halo>0.) y=min(y,x); } o=vec4(max(y,0.),1); }`);
    P("nr", `uniform sampler2D t; uniform vec2 d; uniform float s; void main(){ vec3 c=enc(texture(t,uv).rgb),a=vec3(0); float w=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec3 p=enc(texture(t,uv+vec2(x,y)*d).rgb),e=p-c; float k=exp(-float(x*x+y*y)/5.-dot(e,e)/(s*s)); a+=p*k; w+=k; } o=vec4(dec(a/w),1); }`);
    P("fin", `uniform sampler2D t,src,gl,bl; uniform float glow,sharp,vig,grain,split,cell,show,sd; uniform vec2 full,org,size;
float h(vec2 p){ uvec2 q=uvec2(ivec2(p)+40000); uint n=q.x*1597334677u^q.y*3812015801u; n=(n^(n>>15))*2246822519u; n^=n>>13; n*=3266489917u; n^=n>>16; return float(n)/4294967295.; }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y)-.5; }
void main(){ vec2 px=uv*size; if(show>0.&&uv.x<split){ o=vec4(texture(src,uv).rgb,1); return; }
 vec3 c=texture(t,uv).rgb;
 if(glow>0.){ vec3 b=texture(gl,uv).rgb*glow*vec3(.9,.85,.75); c=1.-(1.-clamp(c,0.,1.))*(1.-b); }
 if(sharp>0.){ vec3 q=texture(t,uv).rgb-texture(bl,uv).rgb; c+=sharp*dot(q,vec3(.2126,.7152,.0722)); }
 vec2 g=px+org; float L=max(full.x,full.y);
 if(vig!=0.){ float d=length(g-full*.5)/L,e=d*d; c*=1.+vig*(3.395*e-2.62*e*e); }
 vec3 s=enc(c);
 if(grain>0.){ float y=dot(clamp(s,0.,1.),vec3(.2126,.7152,.0722)); float a=mix(4.6,.35,pow(y,.42))/255.; a*=grain*4.4;
  g+=sd*vec2(37.,59.); float n=vn(g/cell+17.)+.7*vn(g/(cell*2.3)+91.); s+=a*(n+.28*vec3(vn(g/(cell*1.6)+233.),0.,vn(g/(cell*1.6)+377.))); }
 o=vec4(s+(h(px+3.)-.5)/255.,1); }`);
    this.set = (p, n, v, int) => { const P = this.prog[p], l = P.u[n] ??= g.getUniformLocation(P.p, n); Array.isArray(v) ? (v.length === 9 ? g.uniformMatrix3fv(l, false, v) : v.length === 4 ? g.uniform4f(l, ...v) : v.length === 3 ? g.uniform3f(l, ...v) : g.uniform2f(l, v[0], v[1])) : int ? g.uniform1i(l, v) : g.uniform1f(l, v); };
    this.lyLuts = new Map(); this.mtex = new Map();
    const _o = g.createTexture(); g.bindTexture(g.TEXTURE_2D, _o); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); this.par(g.TEXTURE_2D); this.one = { t: _o, w: 1, h: 1 };
    this.lyP = {}; this.need = p => { if (!this.prog[p] && this.lyP[p]) P0(p, this.lyP[p]); }; const P0 = P;      // chương trình của lớp: chỉ dịch khi lần đầu dùng tới
    { const P = (n, s) => { this.lyP[n] = s; };
      const LH = BLEND_GLSL + "\n" + MASK_GLSL + `\nuniform vec2 full,org,size; uniform vec4 p0,p1; uniform int bm,mk,inv,hasClip; uniform float op,ft,dn;
vec2 lyQ(){ vec2 g=uv*size+org; return vec2(g.x/full.x, 1.-g.y/full.y); }\n`;
      P("ly_lut", LH + `uniform sampler2D t,first,brush,clipT; uniform sampler3D L; uniform float n; void main(){ vec3 base=texture(t,uv).rgb, top=dec(cube(L,enc(base),n)), bl=bm==0?top:clamp(tron(bm,base,top),0.,1.); vec2 q=lyQ(); float w=mat(mk,q,full,enc(texture(first,uv).rgb),brush,p0,p1,inv,ft,dn); if(hasClip!=0) w*=texture(clipT,uv).r; o=vec4(mix(base,bl,clamp(w*op,0.,1.)),1.); }`);
      P("ly_comp", LH + `uniform sampler2D t,topT,first,brush,clipT; void main(){ vec3 base=texture(t,uv).rgb, top=texture(topT,uv).rgb, bl=bm==0?top:clamp(tron(bm,base,top),0.,1.); vec2 q=lyQ(); float w=mat(mk,q,full,enc(texture(first,uv).rgb),brush,p0,p1,inv,ft,dn); if(hasClip!=0) w*=texture(clipT,uv).r; o=vec4(mix(base,bl,clamp(w*op,0.,1.)),1.); }`);
      P("ly_mask", LH + `uniform sampler2D first,brush; void main(){ vec2 q=lyQ(); float w=mat(mk,q,full,enc(texture(first,uv).rgb),brush,p0,p1,inv,ft,dn); o=vec4(w,w,w,1.); }`);
      const spBody = `uniform sampler2D t,first,brush,clipT; void main(){ vec3 base=texture(t,uv).rgb; vec2 q=lyQ(); vec4 r=lop(q,full,enc(base)); vec3 top=mix(base,dec(r.rgb),r.a), bl=bm==0?top:clamp(tron(bm,base,top),0.,1.); float w=mat(mk,q,full,enc(texture(first,uv).rgb),brush,p0,p1,inv,ft,dn); if(hasClip!=0) w*=texture(clipT,uv).r; o=vec4(mix(base,bl,clamp(w*op,0.,1.)),1.); }`;
      P("ly_grad", LH + LOP_GLSL.gradient + "\n" + spBody);
      P("ly_pat", LH + LOP_GLSL.pattern + "\n" + spBody);
      P("ly_sun", LH + LOP_GLSL.sunlight + "\n" + spBody);
      P("ly_noise", LH + LOP_GLSL.noise + "\n" + spBody);
      P("ly_mblur", `uniform sampler2D t; uniform vec2 d; uniform float s; uniform int uType; void main(){ vec3 a=texture(t,uv).rgb; for(int i=1;i<=uType;i++){ vec2 e=d*(float(i)*s); a+=texture(t,uv+e).rgb+texture(t,uv-e).rgb; } o=vec4(a/float(2*uType+1),1.); }`);
      P("ly_bokeh", `uniform sampler2D t; uniform vec2 ins; uniform float r; void main(){ if(r<.25){ o=vec4(texture(t,uv).rgb,1.); return; } vec3 a=vec3(0.); for(int i=0;i<72;i++){ float k=float(i)+.5, g=k*2.39996323; a+=texture(t,uv+vec2(cos(g),sin(g))*sqrt(k/72.)*r*ins).rgb; } o=vec4(a/72.,1.); }`);
      P("ly_far", `uniform sampler2D t; uniform vec2 full,org,size; void main(){ o=vec4(texture(t,(uv*size+org)/full).rgb,1.); }`);
      P("ly_bloom", `uniform sampler2D t,gl; uniform float amt; void main(){ vec3 c=texture(t,uv).rgb, b=texture(gl,uv).rgb*amt; o=vec4(1.-(1.-clamp(c,0.,1.))*(1.-clamp(b,0.,1.)),1.); }`);
      P("ly_sharp", `uniform sampler2D t,bl; uniform float amt; void main(){ vec3 x=texture(t,uv).rgb, b=texture(bl,uv).rgb; o=vec4(max(vec3(0.),x+amt*(x-b)),1.); }`);
    }
  }
  /// Trả hết khung nhớ trên chip đồ hoạ; lần dựng sau tự tạo lại.
  free() { const g = this.gl; for (const k in this.pool) g.deleteTexture(this.pool[k].t); this.pool = {}; if (this.src) { g.deleteTexture(this.src.t); this.src = null; } if (this.dm) { g.deleteTexture(this.dm.t); this.dm = null; } this.xaFree(); for (const m of [this.lyLuts, this.mtex]) { for (const v of m.values()) g.deleteTexture(v.t); m.clear(); } }
  tex(k, w, h, mip) {
    const g = this.gl, e = this.pool[k]; if (e && e.w === w && e.h === h) return e;
    if (e) g.deleteTexture(e.t);
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t);
    g.texStorage2D(g.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, this.half ? g.RGBA16F : g.RGBA8, w, h);
    this.par(g.TEXTURE_2D, mip); return this.pool[k] = { t, w, h };
  }
  par(T, mip) { const g = this.gl; g.texParameteri(T, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(T, g.TEXTURE_MAG_FILTER, g.LINEAR); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R]) if (k !== g.TEXTURE_WRAP_R || T === g.TEXTURE_3D) g.texParameteri(T, k, g.CLAMP_TO_EDGE); }
  source(cv) {
    const g = this.gl; if (this.src) g.deleteTexture(this.src.t);
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, cv); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); this.par(g.TEXTURE_2D);
    this.src = { t, w: cv.width, h: cv.height }; this.drMat = drMatOf(cv);
  }
  /// Đọc điểm ảnh vừa vẽ mà không bắt trang đứng chờ chip đồ hoạ. Trả hàm lấy kết quả, hàng đầu là hàng trên cùng.
  read(x, y, w, h) {
    const g = this.gl, n = w * h * 4, B = g.createBuffer(); g.bindFramebuffer(g.FRAMEBUFFER, null); g.bindBuffer(g.PIXEL_PACK_BUFFER, B); g.bufferData(g.PIXEL_PACK_BUFFER, n, g.STREAM_READ);
    g.readPixels(x, y, w, h, g.RGBA, g.UNSIGNED_BYTE, 0); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); const f = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();
    return async () => {
      while (!g.isContextLost() && g.clientWaitSync(f, 0, 0) === g.TIMEOUT_EXPIRED) await new Promise(r => setTimeout(r, 1)); if (g.isContextLost()) throw new Error("WebGL");
      const u = new Uint8Array(n), I = new ImageData(w, h), s = w * 4; g.bindBuffer(g.PIXEL_PACK_BUFFER, B); g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, u); g.bindBuffer(g.PIXEL_PACK_BUFFER, null); g.deleteBuffer(B); g.deleteSync(f);
      for (let r = 0; r < h; r++) I.data.set(u.subarray((h - 1 - r) * s, (h - r) * s), r * s); return I;
    };
  }
  lut(k, f, n) {
    const g = this.gl, d = bake(f, n), e = this.luts[k]; g.bindTexture(g.TEXTURE_3D, e && e.n === n ? e.t : (e && g.deleteTexture(e.t), (this.luts[k] = { t: g.createTexture(), n }).t));
    g.texImage3D(g.TEXTURE_3D, 0, g.RGBA16F, n, n, n, 0, g.RGBA, g.FLOAT, d); this.par(g.TEXTURE_3D);
  }
  draw(p, dst, tx, un) {
    this.need(p); const g = this.gl, P = this.prog[p]; g.useProgram(P.p); let i = 0;
    for (const k in tx) { if (!tx[k]) continue; g.activeTexture(g.TEXTURE0 + i); g.bindTexture(k === "L" ? g.TEXTURE_3D : g.TEXTURE_2D, tx[k].t); this.set(p, k, i++, true); }
    for (const k in un) this.set(p, k, un[k], k === "bm" || k === "mk" || k === "inv" || k === "hasClip" || k === "uType");
    if (dst) { g.bindFramebuffer(g.FRAMEBUFFER, this.fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, dst.t, 0); g.viewport(0, 0, dst.w, dst.h); }
    else { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.cv.width, this.cv.height); }
    g.drawArrays(g.TRIANGLES, 0, 3); g.activeTexture(g.TEXTURE0);
  }
  blur(x, sig, name, prog = "copy") {
    const g = this.gl, f = Math.max(1, sig / 4), w = Math.max(1, Math.round(x.w / f)), h = Math.max(1, Math.round(x.h / f)), s = Math.max(.3, sig / f);
    if (f > 1) { g.bindTexture(g.TEXTURE_2D, x.t); g.generateMipmap(g.TEXTURE_2D); }
    const a = this.tex(name + "a", w, h), b = this.tex(name + "b", w, h);
    this.draw(prog, a, { t: x }, { lod: Math.max(0, Math.log2(f) - .5) }); this.draw("blur", b, { t: a }, { d: [1 / w, 0], s }); this.draw("blur", a, { t: b }, { d: [0, 1 / h], s }); return a;
  }
  layerLut(l, n) {
    const k = l.kind + "|" + JSON.stringify(l.p || {}) + "|" + (l.kind === "curves" ? JSON.stringify(l.curves || []) : "") + "|" + n;
    const hit = this.lyLuts.get(k);
    if (hit) { this.lyLuts.delete(k); this.lyLuts.set(k, hit); return hit; }
    const g = this.gl, d = bake(lopMau(l), n), t = g.createTexture();
    g.bindTexture(g.TEXTURE_3D, t); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA16F, n, n, n, 0, g.RGBA, g.FLOAT, d); this.par(g.TEXTURE_3D);
    const e = { t, n }; this.lyLuts.set(k, e);
    if (this.lyLuts.size > 32) { const old = this.lyLuts.keys().next().value; g.deleteTexture(this.lyLuts.get(old).t); this.lyLuts.delete(old); }
    return e;
  }
  maskTex(src, feather) {
    if (!src) return null;
    const bmp = typeof maskDecode === "function" ? maskDecode(src) : src;
    if (!bmp || !bmp.data || !bmp.w || !bmp.h) return null;
    const g = this.gl, k = typeof src === "string" ? src : null;
    let e = k ? this.mtex.get(k) : null;
    if (e) { this.mtex.delete(k); this.mtex.set(k, e); }
    else {
      const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
      g.texImage2D(g.TEXTURE_2D, 0, g.R8, bmp.w, bmp.h, 0, g.RED, g.UNSIGNED_BYTE, bmp.data);
      g.pixelStorei(g.UNPACK_ALIGNMENT, 4); this.par(g.TEXTURE_2D);
      e = { t, w: bmp.w, h: bmp.h };
      if (k) { this.mtex.set(k, e); if (this.mtex.size > 24) { const old = this.mtex.keys().next().value; g.deleteTexture(this.mtex.get(old).t); this.mtex.delete(old); } }
    }
    if (feather > 0.001) {
      const sig = feather * Math.max(bmp.w, bmp.h) / 60;
      if (sig > 0.25) {
        const tmp = this.tex("lmk0", bmp.w, bmp.h, true);
        this.draw("copy", tmp, { t: e }, { lod: 0 });
        const bl = this.blur(tmp, sig, "lmkb");
        if (!k) g.deleteTexture(e.t);
        return bl;
      }
    }
    return e;
  }
  /// Cất một khung nhỏ của lớp idx cho các ô dùng chung.
  giu(F, idx, x) { const g = this.gl, k = Math.min(1, 1100 / Math.max(x.w, x.h)), w = Math.max(1, Math.round(x.w * k)), h = Math.max(1, Math.round(x.h * k)), t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, this.half ? g.RGBA16F : g.RGBA8, w, h); this.par(g.TEXTURE_2D); const e = { t, w, h }; this.draw("copy", e, { t: x }, { lod: 0 }); F.m.set(idx, e); }
  xaFree() { if (this.xa) for (const e of this.xa.m.values()) this.gl.deleteTexture(e.t); this.xa = null; }
  /// Mờ rất rộng hay tia nắng kéo từ xa: một ô ảnh không đủ điểm quanh nó, nên tính trước trên cả khung thu nhỏ (low), ô nào cũng lấy từ đó.
  mkXa(a, ly, W, o, n) {
    const L = Math.max(W[0], W[1]); if (!o.low || !ly.some(l => lopXa(l, L))) return null;
    const k = JSON.stringify(a) + W + "|" + (o.dr || 0) + "|" + (o.low.v || 0); if (this.xa && this.xa.k === k && this.xa.low === o.low) return this.xa;
    this.xaFree(); const g = this.gl, s0 = this.src, m0 = this.drMat, F = { k, L, low: o.low, m: new Map() }; this.src = null;
    try { this.source(o.low); const { w, h } = this.src; let i = 0; const next = () => this.tex("p" + (i++ & 1), w, h, true); this.renderLayers(this.nen(a, o, [w, h], n, next), ly, [w, h], [0, 0], n, next, null, F); this.xa = F; }
    finally { if (this.src) g.deleteTexture(this.src.t); this.src = s0; this.drMat = m0; if (this.xa !== F) for (const e of F.m.values()) g.deleteTexture(e.t); }
    return F;
  }
  renderLayers(x, ly, W, org, n, next, xa, F) {
    const { w, h } = this.src, Lmax = Math.max(W[0], W[1]), MK = { none: 0, linear: 1, radial: 2, luminance: 3, brush: 4 };
    const needFirst = ly.some(l => l && l.visible !== false && (l.opacity ?? 1) > 0.001 && l.mask?.kind === "luminance");
    let first = this.one;
    if (needFirst) { first = this.tex("lfirst", w, h); this.draw("copy", first, { t: x }, { lod: 0 }); }
    let clipState = "full", clipT = null;
    for (let idx = 0; idx < ly.length; idx++) {
      const l = ly[idx]; if (!l) continue;
      const clipped = !!l.clip, on = l.visible !== false && (l.opacity ?? 1) > 0.001;
      if (!on) { if (!clipped) clipState = "zero"; continue; }
      if (clipped && clipState === "zero") continue;
      const m = l.mask || {}, P = l.p || {}, v = (k, d = 0) => P[k] !== undefined && P[k] !== null ? +P[k] : d;
      let mk = MK[m.kind] || 0, brush = null;
      if (mk === 4) { brush = this.maskTex(m.bitmap || m.bmp, m.feather ?? 0.15); if (!brush) mk = 0; }
      const p0 = [m.x0 ?? 0.5, m.y0 ?? 0.15, m.x1 ?? 0.5, m.y1 ?? 0.65], p1 = [m.r ?? 0.35, m.lo ?? 0.6, m.hi ?? 1, 0];
      const inv = m.invert ? 1 : 0, ft = m.feather ?? 0.15, dn = m.density ?? 1;
      if (!clipped) {
        if (idx + 1 < ly.length && ly[idx + 1]?.clip) {
          if (mk === 0 && !inv) clipState = "full";
          else { clipT = this.tex("lclip", w, h); this.draw("ly_mask", clipT, { first, brush: brush || this.one }, { mk, p0, p1, inv, ft, dn, full: W, org, size: [w, h] }); clipState = "tex"; }
        } else clipState = "full";
      }
      const hasClip = clipped && clipState === "tex" ? 1 : 0;
      const bm = Math.max(0, BLENDS.indexOf(l.blend || "normal")), op = clamp(l.opacity ?? 1, 0, 1);
      const u = { bm, op, mk, p0, p1, inv, ft, dn, hasClip, full: W, org, size: [w, h] };
      const tx = { t: x, first, brush: brush || this.one, clipT: hasClip ? clipT : this.one };
      const fn = lopMau(l);
      if (fn) {
        const y = next(); this.draw("ly_lut", y, { ...tx, L: this.layerLut(l, n) }, { ...u, n }); x = y;
      } else if (l.kind === "gradient") {
        const y = next(); this.draw("ly_grad", y, tx, { ...u, uCol: [v("cR", 1), v("cG", 0.62), v("cB", 0.3)], uAngle: v("angle", 90), uPos: v("pos", 0.25), uSpread: v("spread", 0.5) }); x = y;
      } else if (l.kind === "pattern") {
        const y = next(); this.draw("ly_pat", y, tx, { ...u, uCol: [v("cR", 1), v("cG", 0.96), v("cB", 0.88)], uType: Math.round(v("type", 0)), uSize: v("size", 2), uDensity: v("density", 60), uAngle: v("angle", 0) }); x = y;
      } else if (l.kind === "sunlight") {
        const fx = xa?.m.get(idx) || (v("rays", 20) > 1 ? this.blur(x, Math.max(1.2, Lmax / 400), "lsun") : x); if (F && lopXa(l, F.L)) this.giu(F, idx, fx);
        const y = next(); this.draw("ly_sun", y, { ...tx, farT: fx }, { ...u, uSunPos: [v("x", 0.82), v("y", 0.08)], uSize: v("size", 0.55), uPower: v("power", 55), uWarm: v("warm", 60), uHaze: v("haze", 25), uShade: v("shade", 35), uFlare: v("flare", 0), uRays: v("rays", 20) }); x = y;
      } else if (l.kind === "noise") {
        const y = next(); this.draw("ly_noise", y, tx, { ...u, uAmount: v("amount", 25), uSize: v("size", 1) }); x = y;
      } else if (l.kind === "gaussianBlur" || l.kind === "motionBlur" || l.kind === "lensBlur") {
        const b = lopBanKinh(l, Lmax), fx = xa?.m.get(idx); let topT = x;
        if (fx) { topT = this.tex("lfar", w, h); this.draw("ly_far", topT, { t: fx }, { full: W, org, size: [w, h] }); }
        else if (l.kind === "gaussianBlur") { if (b.sigma > .05) topT = this.blur(x, b.sigma, "lb"); }
        else if (l.kind === "motionBlur") {      // hai lượt: vệt ngắn thật mịn rồi nối chín vệt, dài mấy cũng không ra bóng chồng
          const D = b.radius / 4.5, N = Math.max(1, Math.min(16, Math.ceil(D / 2))), d = [b.dx / w, -b.dy / h], q = this.tex("ltop", w, h, true); topT = this.tex("ltop2", w, h);
          this.draw("ly_mblur", q, { t: x }, { d, s: D / (2 * N + 1), uType: N }); this.draw("ly_mblur", topT, { t: q }, { d, s: D, uType: 4 });
        } else {
          topT = this.tex("ltop", w, h, true); this.draw("ly_bokeh", topT, { t: b.radius > 5 ? this.blur(x, b.radius / 9, "lb") : x }, { ins: [1 / w, 1 / h], r: b.radius });
          if (b.bloomIntensity > .001) { const gl = this.blur(topT, Math.max(.5, b.bloomRadius * .5), "lbg", "bright"), q = this.tex("ltop2", w, h); this.draw("ly_bloom", q, { t: topT, gl }, { amt: b.bloomIntensity }); topT = q; }
        }
        if (F && lopXa(l, F.L)) this.giu(F, idx, topT);
        const y = next(); this.draw("ly_comp", y, { ...tx, topT }, u); x = y;
      } else if (l.kind === "sharpen") {
        const b = lopBanKinh(l, Lmax), blT = this.blur(x, Math.max(0.3, b.radius), "lbs"), topT = this.tex("ltop", w, h, true);
        this.draw("ly_sharp", topT, { t: x, bl: blT }, { amt: b.amount });
        const y = next(); this.draw("ly_comp", y, { ...tx, topT }, u); x = y;
      }
      if (brush && typeof (m.bitmap || m.bmp) !== "string" && m.feather <= 0.001) this.gl.deleteTexture(brush.t);
    }
    return x;
  }
  /// a: thông số; o: {long, full:[w,h], org:[x,y], split, show, n}
  drMap(M) {
    const g = this.gl; if (this.dm && this.dm.M === M) return; if (this.dm) { g.deleteTexture(this.dm.t); this.dm = null; }
    if (!M || !M.a) return;
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, M.w, M.h, 0, g.RGBA, g.UNSIGNED_BYTE, M.a); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); this.par(g.TEXTURE_2D);
    this.dm = { M, t, w: M.w, h: M.h, max: M.max || 1 };
  }
  render(a, o = {}) {
    const { w, h } = this.src, W = o.full || [w, h], k = Math.max(...W) / 1200, n = o.n || 33, ly = a.ly, key = JSON.stringify(ly ? { ...a, ly: undefined } : a) + n;
    if (key !== this.key) { this.key = key; this.lut("A", partA(a), n); this.B = partB(a); if (this.B) this.lut("B", this.B, n); }
    if (!o.dst && (this.cv.width !== w || this.cv.height !== h)) { this.cv.width = w; this.cv.height = h; }
    const lop = ly && ly.some(l => l && l.visible !== false && (l.opacity ?? 1) > .001), xa = lop && (W[0] !== w || W[1] !== h) ? this.mkXa(a, ly, W, o, n) : null;
    let i = 0; const next = () => this.tex("p" + (i++ & 1), w, h, true); let x = this.nen(a, o, W, n, next);
    if (lop) x = this.renderLayers(x, ly, W, o.org || [0, 0], n, next, xa);
    const gl = a.glow > 0 ? this.blur(x, 22 * k, "g", "bright") : null, bl = a.sharpen > 0 ? this.blur(x, 1.3 * k, "s") : null;
    this.draw("fin", o.dst || null, { t: x, src: this.src, gl, bl }, { glow: gl ? Math.min(1, a.glow / 100) : 0, sharp: bl ? Math.min(1.5, a.sharpen / 100 * .9) : 0, vig: a.vignette / 100 * .9, grain: Math.max(0, a.grain + ktGrain(a)) / 60, cell: Math.max(.8, Math.max(...W) / 2600 * 1.1), split: o.split || 0, show: o.show ? 1 : 0, sd: o.sd || 0, full: W, org: o.org || [0, 0], size: [w, h] });
  }
  /// Phần nền, trước các lớp: dải sáng, màu, rõ nét, khử nhiễu.
  nen(a, o, W, n, next) {
    const { w, h } = this.src, k = Math.max(...W) / 1200, ins = [1 / w, 1 / h];
    let x = next(); const drV = this.dm && o.dr > 0 ? o.dr : 0;
    this.draw("a", x, { t: this.src, L: this.luts.A, DM: drV > 0 ? this.dm : this.src }, { n, drAmt: drV, drMax: drV > 0 ? this.dm.max : 1, drMat: this.drMat || [1, 0, 0, 0, 1, 0, 0, 0, 1] });
    const step = (amt, sig, halo) => {
      const bl = this.blur(x, sig, "u"); let hi, lo; if (halo && amt > 0) { const r = Math.max(1, 3 * k), m = (s, N) => { const p = this.tex("m", w, h), q = this.tex(N, w, h); this.draw("morph", p, { t: x }, { d: [ins[0], 0], r, m: s }); this.draw("morph", q, { t: p }, { d: [0, ins[1]], r, m: s }); return q; }; hi = m(1, "hi"); lo = m(-1, "lo"); }
      const y = next(); this.draw("usm", y, { t: x, bl, hi, lo }, { k: amt, halo: halo ? 1 : 0 }); x = y;
    };
    const cl = clamp(a.clarity + ktSoft(a), -100, 100), te = clamp(a.texture, -100, 100);
    if (cl > 0) step(cl / 100 * .5, 18 * k, true); else if (cl < 0) step(cl / 100 * .45, 10 * k, true);
    if (te > 0) step(te / 100 * .8, 2.5 * k, false); else if (te < 0) step(te / 100 * .8, 1.6 * k, false);
    if (this.B) { const y = next(); this.draw("b", y, { t: x, L: this.luts.B }, { n }); x = y; }
    if (a.noise > 0) { const y = next(); this.draw("nr", y, { t: x }, { d: ins.map(v => v * Math.max(1, k * .9)), s: .02 + Math.min(100, a.noise) / 100 * .16 }); x = y; }
    return x;
  }
}
