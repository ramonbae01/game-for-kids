/* =========================================================
   🌦️ 날씨와 빛: 대기 산란 하늘, 시시각각 변하는 날씨, 모든 재질에 안개·비·물기
   ========================================================= */
const U = {uT:{value:0}, uSun:{value:V(0,1,0)}, uSunC:{value:new THREE.Color()}, uAmb:{value:new THREE.Color()}, uHor:{value:new THREE.Color()}, uSky:{value:null}, uExt:{value:5e-5}, uFogH:{value:600}, uWet:{value:0}, uRain:{value:0}, uFlash:{value:0}, uFlashP:{value:V()}, uNight:{value:0}, uFlood:{value:0},
  uCloud:{value:new THREE.Vector4(1200, 2000, .4, 1)}, uCOff:{value:new THREE.Vector2()}, uOvc:{value:0}, uShip:{value:new THREE.Vector2()}, uDeckM:{value:new THREE.Matrix4()}, uDeckI:{value:new THREE.Matrix4()}, uNz:{value:null}, uJet:{value:V()}, uOff:{value:V()}};
const GL_H = `
  uniform float uT, uExt, uFogH, uWet, uRain, uFlash, uNight, uFlood, uOvc; uniform vec3 uSun, uSunC, uAmb, uHor, uFlashP; uniform sampler2D uSky; uniform vec4 uCloud; uniform vec2 uCOff, uShip; uniform mat4 uDeckI;
  float hs(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
  float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
  float fb(vec2 p){ return ns(p)*.5 + ns(p*2.1+7.)*.28 + ns(p*4.3+19.)*.15 + ns(p*8.9+3.)*.07; }
  vec2 skyUV(vec3 d){ float e = asin(clamp(d.y, -1., 1.))/1.5707963; return vec2(atan(d.x, -d.z)/6.2831853 + .5, .5 + .5*sign(e)*sqrt(abs(e))); }
  vec3 skyL(vec3 d, float l){ return textureLod(uSky, skyUV(d), l).rgb; }
  /* 2차원 구름량 (그림자·반사용) */
  float cover(vec2 p){ vec2 q = (p + uCOff)*.00016; float n = ns(q)*.45 + ns(q*2.3 + 11.)*.33 + ns(q*5.3 + 5.)*.22; float c = uCloud.z; return smoothstep(1. - c - .16, 1. - c + .20, n*.86 + .07); }
  float sunVis(vec3 p){ float t = (mix(uCloud.x, uCloud.y, .35) - p.y)/max(uSun.y, .08); return t > 0. ? 1. - cover(p.xz + uSun.xz*t)*.86*uCloud.w : 1.; }
  /* 공기: 높이에 따라 옅어지는 안개 */
  vec3 aerial(vec3 c, vec3 cam, vec3 p){ vec3 r = p - cam; float d = length(r); r /= max(d, 1e-3); float H = uFogH, k = r.y/H*d, a = exp(-max(cam.y, 0.)/H)*(abs(k) > 1e-3 ? (1. - exp(-k))/k : 1.); vec3 od = d*uExt*a*vec3(.86, 1., 1.18); vec3 T = exp(-od);
    vec3 f = skyL(normalize(vec3(r.x, max(abs(r.y)*.4, .012), r.z)), 2.5); f = mix(f, uHor, .35); f += uFlash*vec3(.5,.55,.7)*.6; return c*T + f*(1. - T); }`;
/* ---------- 대기 산란 (GPU 하늘 그림 + 같은 식의 CPU판) ---------- */
const ATM = {R:6.36e6, T:6.42e6, br:[5.8e-6, 13.5e-6, 33.1e-6], bm:1.1e-5, oz:[.65e-6, 1.88e-6, .085e-6], I:11};
function transm(y, h = 0, haze = 1){ const m = 1/(Math.max(y, -.02) + .15*Math.pow(93.885 - Math.acos(clamp(y, -1, 1))/D > 0 ? 93.885 - Math.acos(clamp(y, -1, 1))/D : .1, -1.253)), a = Math.exp(-h/8000), b = Math.exp(-h/1200); return [0,1,2].map(i => Math.exp(-Math.min(m, 40)*(ATM.br[i]*8000*a + ATM.bm*haze*1.1*1200*b + ATM.oz[i]*15000))); }
const SKYF = `out vec4 o; in vec2 vUv; uniform vec3 uSun, uMoon; uniform float uHaze, uOvc, uDark, uNight; uniform vec3 uOvcC;
  const float R = 6.36e6, RT = 6.42e6; const vec3 BR = vec3(5.8e-6,13.5e-6,33.1e-6), OZ = vec3(.65e-6,1.88e-6,.085e-6);
  float hit(vec3 o, vec3 d, float r){ float b = dot(o, d), c = dot(o, o) - r*r, h = b*b - c; return h < 0. ? -1. : -b + sqrt(h); }
  vec3 od(vec3 p, vec3 d){ float L = hit(p, d, RT), s = L/8.; vec2 a = vec2(0.); float z = 0.; for(int i = 0; i < 8; i++){ float h = length(p + d*(float(i)+.5)*s) - R; if(h < -2000.) return vec3(1e3); a += vec2(exp(-h/8000.), exp(-h/1200.))*s; z += max(0., 1. - abs(h - 25000.)/15000.)*s; } return BR*a.x + 1.1*1.1e-5*uHaze*a.y + OZ*z; }
  vec3 sky(vec3 d, vec3 S){ vec3 p = vec3(0., R + 120., 0.); float g = hit(p, d, R), L = hit(p, d, RT); { float b = dot(p, d), c = dot(p, p) - R*R, h = b*b - c; if(h > 0. && b < 0.) L = -b - sqrt(h); } const int N = 24; float mu = dot(d, S), pr = .0597*(1. + mu*mu), gg = .78, pm = .1194*(1.-gg*gg)*(1.+mu*mu)/((2.+gg*gg)*pow(1.+gg*gg-2.*gg*mu, 1.5)); vec3 sum = vec3(0.), t = vec3(0.); float x0 = 0.;
    for(int i = 0; i < N; i++){ float x1 = L*pow(float(i+1)/float(N), 1.7), s = x1 - x0; vec3 q = p + d*(x0+x1)*.5; x0 = x1; float h = max(length(q) - R, 0.), a = exp(-h/8000.), b = exp(-h/1200.)*uHaze; vec3 e = BR*a + 1.1*1.1e-5*b + OZ*max(0., 1. - abs(h-25000.)/15000.); vec3 T = exp(-t - e*s*.5), Ts = exp(-od(q, S)); sum += T*s*(Ts*(BR*a*pr + 1.1e-5*b*pm) + (BR*a + 1.1e-5*b)*.055*exp(-od(q, vec3(0.,1.,0.))*.5)*smoothstep(-.10, .25, S.y)); t += e*s; } return sum; }
  void main(){ float v = vUv.y*2. - 1., e = sign(v)*v*v*1.5707963, a = (vUv.x - .5)*6.2831853; vec3 d = vec3(sin(a)*cos(e), sin(e), -cos(a)*cos(e)); vec3 c = sky(vec3(d.x, max(d.y, .0015), d.z), uSun)*11.; 
    c += sky(vec3(d.x, max(d.y, .0015), d.z), uMoon)*vec3(.010,.012,.016)*uNight*6.; c += vec3(.00030,.00042,.00075)*uNight*(1.4 - max(d.y, 0.)*.6);
    float up = max(d.y, 0.); vec3 ov = uOvcC*(.42 + .58*up)*(1. + .5*pow(max(dot(d, uSun), 0.), 6.)*smoothstep(0., .2, uSun.y)*(1.-uDark)); c = mix(c, ov, uOvc); if(d.y < 0.) c *= mix(1., .55, smoothstep(0., -.25, d.y)); o = vec4(c, 1.); }`;
const PASS_V = `out vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
class Pass { constructor(fs, uni, opt){ this.m = new THREE.ShaderMaterial(Object.assign({glslVersion:THREE.GLSL3, vertexShader:PASS_V, fragmentShader:'precision highp float; precision highp sampler3D;\n' + fs, uniforms:uni, depthTest:false, depthWrite:false}, opt)); this.s = new THREE.Scene(); const q = new THREE.Mesh(Pass.g || (Pass.g = new THREE.PlaneGeometry(2, 2)), this.m); q.frustumCulled = false; this.s.add(q); }
  run(r, t){ r.setRenderTarget(t); r.render(this.s, Pass.c || (Pass.c = new THREE.Camera())); } }
const hdrRT = (w, h, o) => new THREE.WebGLRenderTarget(w, h, Object.assign({type:THREE.HalfFloatType, format:THREE.RGBAFormat, depthBuffer:false, minFilter:THREE.LinearFilter, magFilter:THREE.LinearFilter}, o));

/* ---------- 날씨 감독 ---------- */
/*          구름량 밑(m) 두께  흐림  시정(m)  비  바람(kt) 어두움 번개  */
const SKY = {
  clear:   {n:'맑음',        c:.24, b:1150, k:700,  o:0,   v:48000, r:0,   w:13, d:0,   l:0, h:.9},
  few:     {n:'구름 조금',    c:.42, b:1000, k:950,  o:.05, v:36000, r:0,   w:16, d:0,   l:0, h:1.2},
  broken:  {n:'구름 많음',    c:.62, b:820,  k:1300, o:.30, v:22000, r:0,   w:20, d:.10, l:0, h:1.6},
  overcast:{n:'흐림',        c:.86, b:620,  k:1500, o:.82, v:13000, r:.04, w:22, d:.28, l:0, h:2},
  rain:    {n:'비',          c:.98, b:460,  k:2200, o:.97, v:6000,  r:.50, w:26, d:.42, l:0, h:2.4},
  storm:   {n:'폭풍우',      c:1.0, b:380,  k:3600, o:1,   v:3000,  r:1,   w:36, d:.66, l:1, h:3},
  fog:     {n:'바다 안개',    c:.80, b:210,  k:700,  o:.90, v:1700,  r:.05, w:9,  d:.12, l:0, h:4}
};
const NEXT = {clear:['few','few','broken'], few:['broken','clear','broken'], broken:['overcast','rain','few','overcast'], overcast:['rain','rain','storm','broken','fog'], rain:['storm','overcast','storm','broken'], storm:['rain','rain','overcast'], fog:['overcast','broken']};
class Weather {
  constructor(){ this.kind = 'few'; this.s = Object.assign({}, SKY.few); delete this.s.n; this.auto = true; this.t = 40; this.hour = 15; this.rate = 1; this.wet = 0; this.R = rng(Date.now() & 0xffff); this.flash = 0; this.nextBolt = 9; this.wdir = -3*D; this.g = V(); this.gt = 0; this.sun = V(0,1,0); this.moon = V(0,1,0); this.sunC = [1,1,1]; this.ship = [0, 0]; this.clock = 0; this.onBolt = null; }
  set(k, now){ this.kind = k; this.t = 35 + this.R()*40; if(now){ for(const q in this.s) this.s[q] = SKY[k][q]; this.wet = sat(SKY[k].r*2.2); } }
  /* 태양·달: 북위 34도 바다, 배는 북쪽(-z)으로 */
  sunAt(h){ const a = (h - 12)*15*D, dec = 8*D, la = 34*D, y = Math.sin(la)*Math.sin(dec) + Math.cos(la)*Math.cos(dec)*Math.cos(a), e = -Math.cos(dec)*Math.sin(a), n = Math.cos(la)*Math.sin(dec) - Math.sin(la)*Math.cos(dec)*Math.cos(a); return V(e, y, -n).normalize(); }
  step(dt, cam){
    this.clock += dt; this.hour = (this.hour + dt*this.rate/3600 + 24) % 24; if(this.auto){ this.t -= dt; if(this.t < 0){ const o = NEXT[this.kind]; this.set(o[Math.floor(this.R()*o.length)]); } }
    const T = SKY[this.kind], s = this.s, k = 1 - Math.exp(-dt/14); for(const q in s) s[q] = q === 'v' ? Math.exp(lerp(Math.log(s.v), Math.log(T.v), k)) : lerp(s[q], T[q], q === 'r' ? 1 - Math.exp(-dt/9) : k);
    /* 소나기: 같은 비라도 세졌다 약해져요 */
    const sq = .72 + .28*Math.sin(this.clock*.21) + .22*Math.sin(this.clock*.083 + 2); this.rain = clamp(s.r*sq, 0, 1); if(this.rain < .015) this.rain = 0; this.vis = s.v*lerp(1, .82 + .3*Math.sin(this.clock*.11), sat(s.r*1.5)); this.wet = clamp(this.wet + (this.rain > .02 ? dt*(.03 + this.rain*.22) : -dt*.011*(1.2 - s.o*.8)), 0, 1);
    this.wind = s.w*(1 + .10*Math.sin(this.clock*.13)); this.gust = s.w > 22 ? (s.w - 18)/18 : (s.w/60);
    /* 돌풍: 부드러운 잡음 */
    const c = this.clock, q = this.gust*1.9; this.g.set((n2(c*.55, 3) - .5)*2*q + (n2(c*1.9, 9) - .5)*q, (n2(c*.75, 17) - .5)*1.6*q, (n2(c*.45, 31) - .5)*2.4*q);
    const S = this.sunAt(this.hour), M = this.sunAt(this.hour + 12.6); M.x *= .9; M.normalize(); this.sun.copy(S); this.moon.copy(M); this.night = smooth(.02, -.13, S.y); const day = 1 - this.night;
    /* 번개 */
    this.flash = Math.max(0, this.flash - dt*6.5); if(this.fl2 > 0){ this.fl2 -= dt; if(this.fl2 <= 0) this.flash = .8; } if(s.l > .45){ this.nextBolt -= dt; if(this.nextBolt < 0){ this.nextBolt = 4 + this.R()*11; this.flash = 1; this.fl2 = .09 + this.R()*.12; const a = this.R()*2*PI, d = 1500 + this.R()*5500; U.uFlashP.value.set(cam.x + Math.sin(a)*d, 0, cam.z + Math.cos(a)*d); if(this.onBolt) this.onBolt(U.uFlashP.value, d); } }
    /* 빛 */
    const ov = s.o, L = S.y > -.06 ? S : M, isM = L === M, tr = transm(L.y, 0, s.h), e = smooth(-.055, .03, L.y), I = isM ? .012*this.night : ATM.I*e, cut = Math.pow(1 - ov, 1.6)*.97 + .004; this.light = L; this.sunC = tr.map((x, i) => x*I*cut*(isM ? [.75,.86,1.1][i] : 1));
    const el = Math.max(S.y, 0), dl = Math.pow(sat(S.y*1.15 + .10), .85), gray = [.93,1,1.09].map((x, i) => (x*(.30 + 3.3*dl)*(1 - s.d*.80)*lerp(1, [1.12,.98,.86][i], smooth(.25, .0, el)*day)*day*.62 + [.0022,.0028,.0042][i]*this.night)); this.gray = gray;
    this.exp = this.exposure(ov, S.y); U.uT.value = this.clock; U.uSun.value.copy(L); U.uSunC.value.setRGB(...this.sunC); U.uExt.value = 3.0/this.vis; U.uFogH.value = lerp(900, 380, sat((9000 - this.vis)/8000)); U.uWet.value = this.wet; U.uRain.value = this.rain; U.uFlash.value = this.flash*lerp(.25, 1, this.night*.5 + .5); U.uNight.value = this.night; U.uFlood.value = smooth(.09, -.03, S.y) + s.d*.12; U.uOvc.value = ov;
    U.uCloud.value.set(s.b, s.b + s.k, s.c, lerp(.75, 1, ov)); U.uCOff.value.x += (Math.sin(-this.wdir)*this.wind*KT*.6)*dt; U.uCOff.value.y -= (this.wind*KT*.5 + this.ship[1])*dt; const a = this.skyAvg(); U.uAmb.value.setRGB(...a.up); U.uHor.value.setRGB(...a.hor);
  }
  /* 눈(카메라)의 밝기 맞춤 */
  exposure(ov, y){ const day = .31*lerp(1, 1.25, ov)*(1 + this.s.d*.45), low = .75, nt = 26; return y > .25 ? day : y > .0 ? lerp(low, day, smooth(0, .25, y)) : lerp(low, nt, smooth(0, -.16, y)); }
  skyAvg(){ const S = this.sun, ov = this.s.o, h = this.s.h, f = (el, mu) => { const tr = transm(Math.max(S.y, .01), 3000, h), m = 1/(el + .10), e = smooth(-.12, .12, S.y); return [0,1,2].map(i => { const bR = ATM.br[i]*8000, bM = ATM.bm*h*1200, od = (bR + bM*1.1)*m; return ATM.I*tr[i]*e*(1 - Math.exp(-od))*((bR*.0597*(1 + mu*mu) + bM*.10)/(bR + bM) + .035); }); }; const up = f(.75, S.y*.75), hor = f(.05, .1), nt = [.0010,.0014,.0023].map(x => x*this.night*1.2);
    return {up:up.map((x, i) => lerp(x + nt[i], this.gray[i]*.80, ov) + this.flash*.5), hor:hor.map((x, i) => lerp(x + nt[i], this.gray[i]*.50, ov) + this.flash*.35)}; }
  get code(){ return this.vis < 9260 || this.s.b < 305 && this.s.c > .7 ? 3 : this.s.b < 914 && this.s.c > .7 ? 2 : 1; }      /* CV NATOPS: Case I 3,000ft/5nm, Case II 1,000ft/5nm */
}
/* ---------- 하늘 그림 ---------- */
class SkyLUT {
  constructor(r){ this.r = r; this.rt = hdrRT(256, 128, {generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter, wrapS:THREE.RepeatWrapping}); this.u = {uSun:{value:V()}, uMoon:{value:V()}, uHaze:{value:1}, uOvc:{value:0}, uOvcC:{value:V()}, uDark:{value:0}, uNight:{value:0}}; this.p = new Pass(SKYF, this.u); U.uSky.value = this.rt.texture; this.k = 0; }
  update(w, force){ if(!force && this.k++ % 5) return; const u = this.u; u.uSun.value.copy(w.sun); u.uMoon.value.copy(w.moon); u.uHaze.value = w.s.h; u.uOvc.value = w.s.o; u.uOvcC.value.set(...w.gray); u.uDark.value = w.s.d; u.uNight.value = w.night; this.p.run(this.r, this.rt); this.r.setRenderTarget(null); }
}
/* ---------- 모든 재질에: 공기, 물기, 구름 그림자, 갑판 조명 ---------- */
function wx(mat, o = {}){
  const old = mat.onBeforeCompile, body = o.body || '', key = 'wx' + (o.key || '') + (o.deck ? 'd' : '') + (o.dry ? 'y' : '');
  mat.onBeforeCompile = (s, r) => { if(o.pre) o.pre(s, r); Object.assign(s.uniforms, U, o.u || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform vec3 uOff;' + (o.vh || '')).replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq = vec4(transformed, 1.); vec3 wn = objectNormal;\n#ifdef USE_INSTANCING\n wq = instanceMatrix*wq; wn = mat3(instanceMatrix)*wn;\n#endif\n vWp = (modelMatrix*wq).xyz + uOff; vWn = mat3(modelMatrix)*wn; }` + (o.vb || ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; uniform vec3 uOff;' + GL_H + (o.fh || ''))
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n{ vec3 Wn = normalize(vWn); ${body}
        ${o.dry ? '' : `float wt = uWet*(.30 + .70*max(Wn.y, 0.)); diffuseColor.rgb *= 1. - .34*wt*(1. - metalnessFactor); roughnessFactor = mix(roughnessFactor, roughnessFactor*.38, wt*.8);`} { vec3 dn_ = max(abs(dFdx(vWn)), abs(dFdy(vWn))); roughnessFactor = clamp(roughnessFactor + min(length(dn_)*.55, .5), .04, 1.); }
        ${o.noflood ? '' : `vec3 lp = (uDeckI*vec4(vWp, 1.)).xyz; float fl = uFlood*smoothstep(75., 20., abs(lp.x + 2.))*smoothstep(205., 120., abs(lp.z))*smoothstep(-6., 1., lp.y - 19.2)*smoothstep(48., 6., lp.y - 19.2); totalEmissiveRadiance += diffuseColor.rgb*vec3(1., .72, .42)*.034*fl*(.45 + .55*max(Wn.y, 0.) + .3*max(-Wn.x, 0.))*(.75 + .25*sin(lp.z*.11)*sin(lp.x*.17));`}
        totalEmissiveRadiance += diffuseColor.rgb*uFlash*vec3(.8,.88,1.1)*1.6*(.5 + .5*Wn.y); }`)
      .replace('#include <lights_fragment_begin>', 'float cs_ = sunVis(vWp);\n' + THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\( directionalLight, geometry, directLight \);/g, 'getDirectionalLightInfo( directionalLight, geometry, directLight ); directLight.color *= cs_;'))
      .replace('#include <tonemapping_fragment>', `${o.end || ''}\n${o.noair ? '' : 'gl_FragColor.rgb = aerial(gl_FragColor.rgb, cameraPosition + uOff, vWp);'}\n gl_FragColor.rgb = clamp(gl_FragColor.rgb, 0., ${o.max || 24}.); if(any(isnan(gl_FragColor.rgb))) gl_FragColor.rgb = vec3(0.);`).replace('#include <encodings_fragment>', '');
    if(old) old.call(mat, s, r); };
  mat.customProgramCacheKey = () => key; return mat;
}
const std = (c, r, m, o) => new THREE.MeshStandardMaterial(Object.assign({color:c, roughness:r, metalness:m || 0}, o));
