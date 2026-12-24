/* =========================================================
   🌤️ 화면 준비 · 하늘 · 비와 눈
   ========================================================= */
const WEB_URL = 'https://script.google.com/macros/s/AKfycbwZYsD10I_IJh5dQYUS5BCk3VQKHqPp4SZTu-MEwtZ8c9dOeJ8_4Dl2i6qS1LI3xjpBKQ/exec';
const $ = id => document.getElementById(id), show = id => $(id).classList.add('show'), hide = id => $(id).classList.remove('show');
const store = { get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} } }, load = k => { try{ return JSON.parse(store.get(k)) || {}; }catch(e){ return {}; } };
function goLauncher(){ if(/googleusercontent\.com$/.test(location.hostname)){ const a = document.createElement('a'); a.href = WEB_URL; a.target = '_top'; document.body.appendChild(a); a.click(); } else location.href = 'index.html'; }
const TYPES = Object.keys(CARS), QS = new URLSearchParams(location.search), FIRST = {avante:0, santafe:8, tucson:1, creta:6, ioniq5:2, casper:3, sonata:4, palisade:5, grandeur:5};
const rcOpt = load('rc_opt'), opt = Object.assign({car:CARS[rcOpt.car] ? rcOpt.car : 'sonata', cc:rcOpt.cc || {}, level:0, wx:0, dest:-1, sound:rcOpt.sound !== false}, load('ct_opt')); if(!CARS[opt.car]) opt.car = 'sonata';
const colorOf = t => PAINTS[opt.cc[t]] ? opt.cc[t] : FIRST[t], saveOpt = () => store.set('ct_opt', JSON.stringify(opt));
const LEVELS = [
  {name:'쉬움', icon:'🐣', desc:'핸들은 길을 따라 저절로! 신호를 잘 보고 멈춰요', lose:100, cars:16, limit:11, assist:true, esc:1.4},
  {name:'보통', icon:'🚗', desc:'핸들도 직접 돌려요. 감점 60점이면 게임 오버', lose:60, cars:22, limit:17, esc:1.2},
  {name:'어려움', icon:'🔥', desc:'차가 많아요. 감점 40점이면 게임 오버', lose:40, cars:30, limit:0, esc:.7}];
const SKIES = [['☀️','맑음'],['🌧️','비'],['❄️','눈'],['🌦️','바뀌는 날씨']];

const renderer = new THREE.WebGLRenderer({canvas:$('cv'), antialias:true, powerPreference:'high-performance'});
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .95; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .15, 1200); scene.fog = new THREE.Fog(0xb9cfe3, 120, 760);
const RATIOS = [Math.min(devicePixelRatio || 1, 2), 1.5, 1.2, 1, .8].filter((v, i, a) => !i || v < a[0]); let qual = 0, mirror = !QS.has('lo');
function resize(){ renderer.setPixelRatio(RATIOS[qual]); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const SUN = new THREE.Vector3(.556, .70, .372).normalize();
const SKY = {sun:{value:SUN}, gray:{value:0}, snow:WX.snow, fog:{value:scene.fog.color}, t:WX.time};
const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), new THREE.ShaderMaterial({side:THREE.BackSide, depthWrite:false, fog:false, uniforms:SKY,
  vertexShader:'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
  fragmentShader:`precision highp float; varying vec3 d; uniform vec3 sun, fog; uniform float gray, snow, t;
    float h2(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
    float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<6;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+17.; a*=.5; } return s; }
    void main(){ vec3 v = normalize(d); float y = max(v.y,0.), s = max(dot(v,sun),0.);
      vec3 c = mix(vec3(.60,.74,.88), vec3(.10,.27,.60), pow(y,.5)); c += vec3(1.,.85,.62)*(pow(s,6.)*.14 + pow(s,40.)*.22) + vec3(9.)*smoothstep(.9994,.9998,s);
      vec2 q = v.xz/(y+.16)*1.25 + t*.004; float n = fbm(q), m = fbm(q + sun.xz*.10), k = smoothstep(.46,.72,n)*smoothstep(.0,.14,y);
      vec3 cl = mix(vec3(.60,.66,.75), vec3(1.12,1.09,1.05), clamp(.58+(n-m)*4.5,0.,1.)); c = mix(c, cl, k*.94);
      vec2 g = v.xz/(y+.22)*.9 + t*.012; float gn = fbm(g); vec3 gc = mix(vec3(.30,.33,.37), vec3(.60,.63,.66), smoothstep(.25,.75,gn)); gc = mix(gc, vec3(.74,.77,.80), snow*.75);
      c = mix(c, gc, gray); c = mix(c, fog, smoothstep(.14, -.01, v.y)*(.35 + .65*gray)); gl_FragColor = vec4(c,1.);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }`})); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
const sun = new THREE.DirectionalLight(0xfff0d8, 3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left:-52, right:52, top:52, bottom:-52, near:10, far:330}); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05; scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xc4d8f0, 0x6a6660, .45); scene.add(hemi);

/* 실제 도시에서 찍은 하늘 사진 → 유리와 차에 비치는 빛 */
function envFrom(img, k, sat){
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 512, 256); const s = g.getImageData(0, 0, 512, 256).data, o = new Uint16Array(512*256*4), H = THREE.DataUtils.toHalfFloat, L = [...Array(256)].map((_, i) => H((i/255)**3*16*k));
  for(let y = 0; y < 256; y++) for(let x = 0; x < 512; x++){ const a = (y*512+x)*4, b = ((255-y)*512+x)*4; const m = (s[a] + s[a+1] + s[a+2])/3; for(let q = 0; q < 3; q++) o[b+q] = L[Math.round(m + (s[a+q] - m)*sat)]; o[b+3] = 15360; }
  const t = new THREE.DataTexture(o, 512, 256, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; const pm = new THREE.PMREMGenerator(renderer), r = pm.fromEquirectangular(t).texture; t.dispose(); pm.dispose(); return r;
}

/* ---------- 비와 눈: 카메라 둘레 상자 안에서 끝없이 내려요 ---------- */
const RAIN_N = 1700, SNOW_N = 2400, dropU = {t:WX.time, a:{value:0}, cam:{value:new THREE.Vector3()}, vel:{value:new THREE.Vector3()}, h:{value:800}};
{ const p = new Float32Array(RAIN_N*6), e = new Float32Array(RAIN_N*2); for(let i = 0; i < RAIN_N; i++){ const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x,y,z,x,y,z], i*6); e[i*2] = 0; e[i*2+1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  var rainM = new THREE.LineSegments(g, new THREE.ShaderMaterial({transparent:true, depthWrite:false, uniforms:dropU, vertexShader:'attribute float e; uniform float t; uniform vec3 cam, vel; varying float v; void main(){ vec3 b = vec3(26.,15.,26.), w = vec3(1.2,-17.-position.x*4.,.6); vec3 p = mod(position*b + w*t - cam, b) - b*.5; p += (w - vel*.55)*e*.030; v = (1.-e)*.6+.4; v *= smoothstep(13.,6.,length(p.xz)); gl_Position = projectionMatrix*viewMatrix*vec4(p + cam, 1.); }', fragmentShader:'precision mediump float; uniform float a; varying float v; void main(){ gl_FragColor = vec4(.80,.86,.92, v*a*.42); }'})); rainM.frustumCulled = false; rainM.renderOrder = 5; scene.add(rainM);
  const q = new Float32Array(SNOW_N*3); for(let i = 0; i < q.length; i++) q[i] = Math.random(); const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.BufferAttribute(q, 3));
  var snowM = new THREE.Points(f, new THREE.ShaderMaterial({transparent:true, depthWrite:false, uniforms:Object.assign({}, dropU, {a:{value:0}}), vertexShader:'uniform float t, h; uniform vec3 cam; varying float v; void main(){ vec3 b = vec3(30.,15.,30.); vec3 w = vec3(.7,-1.5-position.y*1.1,.35); vec3 p = mod(position*b + w*t + vec3(sin(t*.9+position.z*40.),0.,cos(t*.8+position.x*40.))*.5 - cam, b) - b*.5; vec4 m = viewMatrix*vec4(p + cam, 1.); v = smoothstep(15.,8.,length(p.xz))*smoothstep(.3,1.4,-m.z); gl_Position = projectionMatrix*m; gl_PointSize = clamp((.028+position.x*.035)*h/max(.4,-m.z), 1.5, 22.); }', fragmentShader:'precision mediump float; uniform float a; varying float v; void main(){ float r = length(gl_PointCoord-.5); gl_FragColor = vec4(.96,.97,1., smoothstep(.5,.15,r)*v*a*.92); }'})); snowM.frustumCulled = false; snowM.renderOrder = 5; scene.add(snowM); }
/* 불빛 번짐: 전조등·브레이크등·깜빡이·신호등 */
const GN = 220, glP = new Float32Array(GN*3), glC = new Float32Array(GN*4), glG = new THREE.BufferGeometry(); glG.setAttribute('position', new THREE.BufferAttribute(glP, 3)); glG.setAttribute('c', new THREE.BufferAttribute(glC, 4));
const glow = new THREE.Points(glG, new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, uniforms:{h:dropU.h}, vertexShader:'attribute vec4 c; varying vec4 v; uniform float h; void main(){ v = c; vec4 m = modelViewMatrix*vec4(position,1.); m.z += .12; gl_Position = projectionMatrix*m; gl_PointSize = clamp(c.w*h/max(1.,-m.z), 2., 260.); }', fragmentShader:'precision mediump float; varying vec4 v; void main(){ float r = length(gl_PointCoord-.5)*2.; float a = pow(max(0.,1.-r),2.6) + .9*pow(max(0.,1.-r*2.6),1.5); gl_FragColor = vec4(v.rgb*a, 1.); }'})); glow.frustumCulled = false; glow.renderOrder = 4; scene.add(glow); let gN = 0;
const lightAt = (x, y, z, r, g, b, s) => { if(gN < GN){ glP.set([x, y, z], gN*3); glC.set([r, g, b, s], gN*4); gN++; } };
/* 젖은 길에 비친 모습: 땅 아래에서 올려다본 장면을 한 번 더 그려요 */
const rCam = new THREE.PerspectiveCamera(), rRT = new THREE.WebGLRenderTarget(512, 512, {generateMipmaps:true, minFilter:THREE.LinearMipmapLinearFilter}); rRT.texture.encoding = THREE.sRGBEncoding; const rTex = {v:new THREE.Vector3(), t:new THREE.Vector3()};
function drawMirror(){
  const on = mirror && renderer.capabilities.isWebGL2 && Math.max(WX.wet.value, WX.snow.value*.4) > .08; WX.reflOn.value = on ? 1 : 0; if(!on) return; const w = Math.min(768, renderer.domElement.width >> 1), h = Math.max(64, Math.round(w/camera.aspect)); if(rRT.width !== w || rRT.height !== h) rRT.setSize(w, h);
  camera.updateMatrixWorld(); const {v, t} = rTex; v.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(t); rCam.position.set(v.x, -v.y, v.z); rCam.up.set(0, 1, 0); rCam.lookAt(v.x + t.x, -v.y - t.y, v.z + t.z); rCam.projectionMatrix.copy(camera.projectionMatrix); rCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); rCam.updateMatrixWorld(); rCam.matrixWorldInverse.copy(rCam.matrixWorld).invert();
  WX.reflM.value.set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1).multiply(rCam.projectionMatrix).multiply(rCam.matrixWorldInverse); const rv = rainM.visible, sv = snowM.visible; rainM.visible = snowM.visible = false; WX.reflOn.value = 0; WX.refl.value = null; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rRT); renderer.clear(); renderer.render(scene, rCam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = true; rainM.visible = rv; snowM.visible = sv; WX.refl.value = rRT.texture; WX.reflOn.value = 1;
}

/* ---------- 날씨 바꾸기: 길이 천천히 젖고, 눈이 쌓이고, 녹아요 ---------- */
const Sky = {gray:0, wet:0, snow:0, rain:0, fall:0, t:0, env:null, mu:1,
  goal(){ const w = opt.wx; if(w < 3) return w; const q = this.t % 170; return q < 30 ? 0 : q < 80 ? 1 : q < 105 ? 0 : q < 160 ? 2 : 0; },
  set(){ const g = this.goal(); this.t = 0; const k = opt.wx === 3 ? 0 : g; this.gray = k ? 1 : 0; this.rain = k === 1 ? 1 : 0; this.fall = k === 2 ? 1 : 0; this.wet = k === 1 ? .6 : 0; this.snow = k === 2 ? .38 : 0; this.apply(); },
  step(dt){ this.t += dt; const g = this.goal(), to = (a, b, s) => a + clamp(b - a, -dt*s, dt*s); this.gray = to(this.gray, g ? 1 : 0, .14); this.rain = to(this.rain, g === 1 ? 1 : 0, .16); this.fall = to(this.fall, g === 2 ? 1 : 0, .16); this.wet = to(this.wet, g === 1 ? 1 : 0, g === 1 ? .03 : .035); this.snow = to(this.snow, g === 2 ? 1 : 0, g === 2 ? .02 : .05); this.apply(); },
  apply(){ const {gray, wet, snow, rain, fall} = this, s = 1 - gray; WX.wet.value = wet; WX.snow.value = snow; WX.rain.value = rain; SKY.gray.value = gray; this.mu = Math.min(1 - .28*wet, 1 - .57*smooth(.05, .6, snow)); sun.intensity = 3.3*s + .28*gray; hemi.intensity = .42*s + .55*gray; hemi.color.setHex(0xd6e0ea).lerp(HC, gray);
    scene.fog.color.setRGB(lerp(lerp(.50,.36,gray), .66, snow*gray), lerp(lerp(.64,.40,gray), .70, snow*gray), lerp(lerp(.79,.44,gray), .75, snow*gray)); scene.fog.near = lerp(130, 40, gray); scene.fog.far = lerp(780, lerp(420, 260, fall), gray); rainM.visible = rain > .02; dropU.a.value = rain; snowM.visible = fall > .02; snowM.material.uniforms.a.value = fall; const e = gray > .5 ? ENV.gray : ENV.clear; if(scene.environment !== e) scene.environment = e; }};
const HC = new THREE.Color(0xc9d0d8), ENV = {};
