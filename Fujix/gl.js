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
    P("a", `uniform sampler2D t,DM; uniform sampler3D L; uniform float n,drAmt,drMax; uniform mat3 drMat; void main(){ vec3 j=texture(t,uv).rgb; if(drAmt>0.){ vec2 q=(drMat*vec3(uv,1.)).xy; vec4 m=texture(DM,clamp(q,0.,1.)); vec3 E=m.rgb*m.rgb*drMax; vec3 w=smoothstep(vec3(.88),vec3(.98),j), x=mix(dec(j),max(dec(j),E),w); x*=exp2(-m.a*4.*drAmt); vec3 sh=max(x-.9,0.); x=min(x,.9)+.1*(sh*10.)/(1.+sh*10.); j=enc(max(mix(dec(j),x,min(1.,drAmt*5.)),0.)); } o=vec4(dec(cube(L,j,n)),1); }`);
    P("b", `uniform sampler2D t; uniform sampler3D L; uniform float n; void main(){ o=vec4(dec(cube(L,enc(texture(t,uv).rgb),n)),1); }`);
    P("copy", `uniform sampler2D t; uniform float lod; void main(){ o=vec4(textureLod(t,uv,lod).rgb,1); }`);
    P("bright", `uniform sampler2D t; uniform float lod; void main(){ o=vec4(clamp(textureLod(t,uv,lod).rgb-.45,0.,1.),1); }`);
    P("blur", `uniform sampler2D t; uniform vec2 d; uniform float s; void main(){ vec3 a=texture(t,uv).rgb; float w=1.; for(int i=1;i<=24;i++){ float x=float(i); if(x>s*3.2) break; float k=exp(-x*x/(2.*s*s)); a+=k*(texture(t,uv+d*x).rgb+texture(t,uv-d*x).rgb); w+=2.*k; } o=vec4(a/w,1); }`);
    P("morph", `uniform sampler2D t; uniform vec2 d; uniform float r,m; void main(){ vec3 a=texture(t,uv).rgb; for(int i=1;i<=16;i++){ float x=float(i); if(x>r) break; vec3 p=texture(t,uv+d*x).rgb,q=texture(t,uv-d*x).rgb; a=m>0.?max(a,max(p,q)):min(a,min(p,q)); } o=vec4(a,1); }`);
    P("usm", `uniform sampler2D t,bl,hi,lo; uniform float k,halo; void main(){ vec3 x=texture(t,uv).rgb,b=texture(bl,uv).rgb; vec3 y;
 if(k>=0.){ y=x+k*(x-b); if(halo>0.) y=max(min(y,texture(hi,uv).rgb+.02),texture(lo,uv).rgb-.02); } else { y=mix(x,b,-k); if(halo>0.) y=min(y,x); } o=vec4(max(y,0.),1); }`);
    P("nr", `uniform sampler2D t; uniform vec2 d; uniform float s; void main(){ vec3 c=enc(texture(t,uv).rgb),a=vec3(0); float w=0.; for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ vec3 p=enc(texture(t,uv+vec2(x,y)*d).rgb),e=p-c; float k=exp(-float(x*x+y*y)/5.-dot(e,e)/(s*s)); a+=p*k; w+=k; } o=vec4(dec(a/w),1); }`);
    P("fin", `uniform sampler2D t,src,gl,bl; uniform float glow,sharp,vig,grain,split,cell,show; uniform vec2 full,org,size;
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
  float n=vn(g/cell+17.)+.7*vn(g/(cell*2.3)+91.); s+=a*(n+.28*vec3(vn(g/(cell*1.6)+233.),0.,vn(g/(cell*1.6)+377.))); }
 o=vec4(s+(h(px+3.)-.5)/255.,1); }`);
    this.set = (p, n, v, int) => { const P = this.prog[p], l = P.u[n] ??= g.getUniformLocation(P.p, n); Array.isArray(v) ? (v.length === 9 ? g.uniformMatrix3fv(l, false, v) : g.uniform2f(l, v[0], v[1])) : int ? g.uniform1i(l, v) : g.uniform1f(l, v); };
  }
  /// Trả hết khung nhớ trên chip đồ hoạ; lần dựng sau tự tạo lại.
  free() { const g = this.gl; for (const k in this.pool) g.deleteTexture(this.pool[k].t); this.pool = {}; if (this.src) { g.deleteTexture(this.src.t); this.src = null; } if (this.dm) { g.deleteTexture(this.dm.t); this.dm = null; } }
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
    const g = this.gl, P = this.prog[p]; g.useProgram(P.p); let i = 0;
    for (const k in tx) { if (!tx[k]) continue; g.activeTexture(g.TEXTURE0 + i); g.bindTexture(k === "L" ? g.TEXTURE_3D : g.TEXTURE_2D, tx[k].t); this.set(p, k, i++, true); }
    for (const k in un) this.set(p, k, un[k]);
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
  /// a: thông số; o: {long, full:[w,h], org:[x,y], split, show, n}
  drMap(M) {
    const g = this.gl; if (this.dm && this.dm.M === M) return; if (this.dm) { g.deleteTexture(this.dm.t); this.dm = null; }
    if (!M || !M.a) return;
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA8, M.w, M.h, 0, g.RGBA, g.UNSIGNED_BYTE, M.a); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false); this.par(g.TEXTURE_2D);
    this.dm = { M, t, w: M.w, h: M.h, max: M.max || 1 };
  }
  render(a, o = {}) {
    const { w, h } = this.src, W = o.full || [w, h], k = Math.max(...W) / 1200, n = o.n || 33, key = JSON.stringify(a) + n;
    if (key !== this.key) { this.key = key; this.lut("A", partA(a), n); this.B = partB(a); if (this.B) this.lut("B", this.B, n); }
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const ins = [1 / w, 1 / h]; let i = 0; const next = () => this.tex("p" + (i++ & 1), w, h, true);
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
    const gl = a.glow > 0 ? this.blur(x, 22 * k, "g", "bright") : null, bl = a.sharpen > 0 ? this.blur(x, 1.3 * k, "s") : null;
    this.draw("fin", null, { t: x, src: this.src, gl, bl }, { glow: gl ? Math.min(1, a.glow / 100) : 0, sharp: bl ? Math.min(1.5, a.sharpen / 100 * .9) : 0, vig: a.vignette / 100 * .9, grain: Math.max(0, a.grain + ktGrain(a)) / 60, cell: Math.max(.8, Math.max(...W) / 2600 * 1.1), split: o.split || 0, show: o.show ? 1 : 0, full: W, org: o.org || [0, 0], size: [w, h] });
  }
}
