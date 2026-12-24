/* =========================================================
   🎨 재질과 날씨: 아스팔트·벽돌·유리·간판 그림 + 젖은 길·물웅덩이·쌓이는 눈
   (벽돌·콘크리트·하늘빛은 Poly Haven의 CC0 사진 재질을 써요)
   ========================================================= */
const WX = {wet:{value:0}, snow:{value:0}, rain:{value:0}, time:{value:0}, dusk:{value:0}, refl:{value:null}, reflOn:{value:0}, reflM:{value:new THREE.Matrix4()},
  xl:{value:XL.map((x, i) => new THREE.Vector2(x, XT[i] === 'A' ? 1 : 0))}, zl:{value:ZL.map((z, i) => new THREE.Vector2(z, ZT[i] === 'A' ? 1 : 0))}};
const GL_NOISE = `
  uniform float uWet, uSnow, uRain, uTime, uReflOn; uniform sampler2D uRefl; uniform mat4 uReflM; uniform vec2 uXL[6]; uniform vec2 uZL[6]; varying vec3 vWp; varying vec3 vWn;
  float hs(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x+q.y)*q.z); }
  float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
  float fb(vec2 p){ return ns(p)*.5 + ns(p*2.1+7.)*.28 + ns(p*4.3+19.)*.15 + ns(p*8.9+3.)*.07; }
  float rutAt(float d, float a){ float r = 0.; vec2 o = a > .5 ? vec2(1.75, 5.2) : vec2(1.85, 1.85); for(int k = 0; k < 2; k++){ float c = k == 0 ? o.x : o.y; r = max(r, max(1. - abs(d - c + .76)*2.6, 1. - abs(d - c - .76)*2.6)); } return clamp(r, 0., 1.); }
  float ruts(vec2 p){ float r = 0.; for(int i = 0; i < 6; i++){ r = max(r, rutAt(abs(p.x - uXL[i].x), uXL[i].y)); r = max(r, rutAt(abs(p.y - uZL[i].x), uZL[i].y)); } return r; }
  vec2 ripple(vec2 p){ vec2 n = vec2(0.); for(int k = 0; k < 2; k++){ vec2 q = p*(k == 0 ? 2.6 : 3.7) + float(k)*13.7, c = floor(q), f = fract(q) - .5; float h = hs(c + float(k)*5.1), t = fract(uTime*1.1 + h); vec2 o = (vec2(hs(c+3.1), hs(c+7.7)) - .5)*.5; vec2 d = f - o; float l = length(d) + 1e-4, w = (l - t*.42)*34.; n += d/l * sin(w)*exp(-w*w*.09)*(1.-t)*step(h, uRain); } return n; }`;
const GL_ROAD = `
  vec2 P = vWp.xz; float big = fb(P*.045), mid = fb(P*.55), nz = fb(P*1.7 + 40.), rut = ruts(P + (vec2(ns(P*.13), ns(P*.13 + 31.)) - .5)*.9);
  float low = smoothstep(.40, .52, fb(P*.15 + 11.)*.74 + rut*.11 + mid*.10);
  float cov = uSnow <= 0. ? 0. : clamp(smoothstep(.0, .42, uSnow*1.45 - nz*.62) - rut*smoothstep(.20, .62, fb(P*.31 + 9.) + mid*.25)*(.45 + .85*nz)*smoothstep(1.35, .25, uSnow*.7), 0., 1.);
  float wet = max(uWet, uSnow*.55), pud = low*smoothstep(.25, .95, uWet)*(1. - cov);
  if(IS_MARK < .5){ diffuseColor.rgb *= (.80 + .42*big)*(1. - rut*.13 + mid*.10); }
  diffuseColor.rgb *= mix(1., .50, wet*(1. - .35*IS_MARK)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.032,.034,.036), pud*.55*(1. - IS_MARK));
  roughnessFactor = mix(roughnessFactor, .34 + mid*.16, wet); roughnessFactor = mix(roughnessFactor, .05, pud);
  vec3 upV = normalize((viewMatrix*vec4(0., 1., 0., 0.)).xyz); normal = normalize(mix(normal, upV, max(pud*.96, wet*.35)));
  vec2 rp = (pud > .02 && uRain > .02) ? ripple(P)*pud : vec2(0.); normal = normalize(normal + (viewMatrix*vec4(rp.x, 0., rp.y, 0.)).xyz*.35);
  float slush = uSnow*rut*(1. - cov); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17,.165,.16), slush*.35*(1. - IS_MARK));
  if(IS_MARK < .5){ diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72,.76,.82)*(.86 + .2*mid), cov); roughnessFactor = mix(roughnessFactor, .88, cov); }
  else diffuseColor.a *= (1. - cov)*(1. - .55*smoothstep(.52, .78, fb(P*2.3 + 5.)));
  if(uReflOn > .5 && wet > .05){ vec3 V = normalize(cameraPosition - vWp); float fr = .02 + .98*pow(1. - clamp(V.y, 0., 1.), 5.), k = min(1., fr*1.35 + .05)*mix(wet*.72, 1., pud)*(1. - cov); vec4 q = uReflM*vec4(vWp, 1.); vec2 uv = q.xy/q.w + rp*.02 + (vec2(nz, mid) - .5)*.012*(1. - pud);
    float sp = mix(.035, .004, pud); vec3 c = texture2D(uRefl, uv, pud > .5 ? 0. : 1.6).rgb*.34 + texture2D(uRefl, uv + vec2(0., sp), pud > .5 ? .5 : 2.2).rgb*.26 + texture2D(uRefl, uv - vec2(0., sp), pud > .5 ? .5 : 2.2).rgb*.26 + texture2D(uRefl, uv + vec2(0., sp*2.3), 2.8).rgb*.14;
    totalEmissiveRadiance += pow(c, vec3(2.2))*k*1.5; diffuseColor.rgb *= 1. - k*.6; roughnessFactor = max(roughnessFactor, .30); }`;
const GL_GEN = `
  float up = normalize(vWn).y, sn = uSnow*smoothstep(.42, .78, up + (fb(vWp.xz*1.3 + vWp.y) - .5)*.55), wt = uWet*(.35 + .65*max(up, 0.))*(1. - sn);
  LEAF WALK diffuseColor.rgb *= 1. - .38*wt*(1. - metalnessFactor); roughnessFactor = mix(roughnessFactor, roughnessFactor*.42, wt*.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80,.84,.90), sn); roughnessFactor = mix(roughnessFactor, .88, sn); metalnessFactor *= 1. - sn; `;
/* 모든 재질에 비·눈을 입혀요. kind: road 길, mark 차선, walk 보도, gen 나머지 */
function weather(mat, kind){
  const old = mat.onBeforeCompile;
  mat.onBeforeCompile = (s, r) => { if(old) old.call(mat, s, r); Object.assign(s.uniforms, {uWet:WX.wet, uSnow:WX.snow, uRain:WX.rain, uTime:WX.time, uRefl:WX.refl, uReflOn:WX.reflOn, uReflM:WX.reflM, uXL:WX.xl, uZL:WX.zl});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wq = vec4(transformed, 1.); vec3 wn = objectNormal;\n#ifdef USE_INSTANCING\n wq = instanceMatrix*wq; wn = mat3(instanceMatrix)*wn;\n#endif\n vWp = (modelMatrix*wq).xyz; vWn = mat3(modelMatrix)*wn; }`);
    const body = kind === 'road' || kind === 'mark' ? GL_ROAD.replace(/IS_MARK/g, kind === 'mark' ? '1.' : '0.') : GL_GEN.replace('LEAF', kind === 'leaf' ? 'wt *= .3; sn = uSnow*smoothstep(.30, .85, up*.75 + ns(vWp.xz*3.1 + vWp.y*2.3)*.55 - .1)*.8;' : kind === 'person' ? 'sn *= .16; wt *= .45;' : '').replace('WALK', kind === 'walk' ? 'diffuseColor.rgb *= .84 + .32*fb(vWp.xz*.11);' : '');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GL_NOISE).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{' + body + '}'); };
  mat.customProgramCacheKey = () => 'wx' + kind; return mat;
}

/* ---------- 그림 도구: 색 + 높이(→ 울퉁불퉁) + 매끈함을 한꺼번에 그려요 ---------- */
class Paint3 {
  constructor(w, h){ const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d', {willReadFrequently:true}); }; this.w = w; this.h = h; this.c = mk(); this.e = mk(); this.r = mk(); this.g = mk(); this.tilt = []; this.g.fillStyle = '#000'; this.g.fillRect(0, 0, w, h); }
  /* c 색, h 높이 0~1, r 거칠기 0~1, m 금속 0~1, g 빛나는 색 */
  rect(x, y, w, h, o){ if(o.c){ this.c.fillStyle = o.c; this.c.fillRect(x, y, w, h); } if(o.h != null){ const v = Math.round(o.h*255); this.e.fillStyle = `rgb(${v},${v},${v})`; this.e.fillRect(x, y, w, h); }
    if(o.r != null){ this.r.fillStyle = `rgb(255,${Math.round(o.r*255)},${Math.round((o.m || 0)*255)})`; this.r.fillRect(x, y, w, h); } this.g.fillStyle = o.g || '#000'; if(o.g || o.c) this.g.fillRect(x, y, w, h); if(o.tilt) this.tilt.push([x, y, w, h, o.tilt]); }
  img(im, x, y, w, h, tint){ this.c.drawImage(im, x, y, w, h); if(tint){ this.c.globalCompositeOperation = 'multiply'; this.c.fillStyle = tint; this.c.fillRect(x, y, w, h); this.c.globalCompositeOperation = 'source-over'; } }
  shade(x, y, w, h, a, b){ const q = this.c.createLinearGradient(x, y, x, y + h); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, `rgba(0,0,0,${b})`); this.c.fillStyle = q; this.c.fillRect(x, y, w, h); }
  done(str, half, wrap){
    const W = this.w >> (half ? 1 : 0), H = this.h >> (half ? 1 : 0), dn = src => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently:true}); g.drawImage(src.canvas, 0, 0, W, H); return g; };
    const eg = dn(this.e), d = eg.getImageData(0, 0, W, H), s = d.data, o = new Uint8ClampedArray(s.length), k = str/255, f = W/this.w;
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){ const a = s[(y*W + (x+W-1)%W)*4], b = s[(y*W + (x+1)%W)*4], c = s[(((y+H-1)%H)*W + x)*4], e = s[(((y+1)%H)*W + x)*4], nx = (a-b)*k, ny = (e-c)*k, l = 1/Math.sqrt(nx*nx + ny*ny + 1), i = (y*W+x)*4; o[i] = (nx*l*.5+.5)*255; o[i+1] = (ny*l*.5+.5)*255; o[i+2] = (l*.5+.5)*255; o[i+3] = 255; }
    d.data.set(o); eg.putImageData(d, 0, 0); for(const [x, y, w, h, t] of this.tilt){ eg.fillStyle = `rgb(${Math.round(127.5 + t[0]*127)},${Math.round(127.5 + t[1]*127)},253)`; eg.fillRect(x*f + 1, y*f + 1, w*f - 2, h*f - 2); }
    const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); if(srgb) t.encoding = THREE.sRGBEncoding; if(wrap !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }, rt = T(dn(this.r).canvas); 
    return {map:T(this.c.canvas, true), normalMap:T(eg.canvas), roughnessMap:rt, metalnessMap:rt, emissiveMap:T(dn(this.g).canvas, true), roughness:1, metalness:1, emissive:0xffffff, emissiveIntensity:.25};
  }
}
const FONT = '"Malgun Gothic","Apple SD Gothic Neo","Noto Sans KR","Noto Sans CJK KR",sans-serif';
const pickOf = (R, a) => a[Math.floor(R()*a.length)];

/* 창문 하나: 틀 + 유리(안쪽은 어둡고, 커튼이나 불빛이 보이기도) */
function windowPane(P, R, x, y, w, h, o){
  const f = o.f || 5; P.rect(x - f, y - f, w + f*2, h + f*2, {c:o.frame, h:.52, r:.45, m:.3}); const n = o.n || 2, pw = w/n;
  for(let i = 0; i < n; i++){ const a = x + i*pw + (i ? f*.4 : 0), b = pw - (i ? f*.4 : 0) - (i < n-1 ? f*.4 : 0), lit = R() < (o.lit ?? .16), v = R();
    P.rect(a, y, b, h, {c:lit ? pickOf(R, ['#6b5a3e','#5b5240','#4d5254']) : `rgb(${26+v*22},${34+v*26},${42+v*30})`, h:.25, r:.06, m:.5, g:lit ? pickOf(R, ['#c49a55','#b9a06c','#8d9aa0']) : null, tilt:[(R()-.5)*.045, (R()-.5)*.045]});
    if(R() < (o.cur ?? .4)){ const q = R(), cw = b*(.25 + R()*.6); P.c.globalAlpha = .5; if(q < .5) P.rect(a, y, b, h*(.2 + R()*.5), {c:pickOf(R, ['#b9b6ae','#a8a498','#c7c2b4'])}); else P.rect(R() < .5 ? a : a + b - cw, y, cw, h, {c:pickOf(R, ['#a79d8b','#8d9499','#b5a99b'])}); P.c.globalAlpha = 1; }
    P.shade(a, y, b, h*.28, .55, 0); P.shade(a, y, b*.10, h, .22, .22); }
}
const FACADE = {
  /* 유리로 덮인 큰 빌딩 */
  glass(P, R){ const C = 256; for(let j = 0; j < 4; j++) for(let i = 0; i < 4; i++){ const x = i*C, y = j*C; for(let q = 0; q < 2; q++){ const a = x + q*128, v = R(), bl = R() < .34 ? R()*.75 : 0, lit = R() < .14;
        P.rect(a, y, 128, 190, {c:lit ? '#4b5358' : `rgb(${34+v*14},${50+v*18},${62+v*20})`, h:.3, r:.05, m:.72, g:lit ? '#7f8a8c' : null, tilt:[(R()-.5)*.03, (R()-.5)*.03]}); if(bl){ P.c.globalAlpha = .42; P.rect(a, y, 128, 190*bl, {c:'#9aa6ac'}); P.c.globalAlpha = 1; } P.shade(a, y, 128, 40, .35, 0);
        P.rect(a, y + 190, 128, 66, {c:`rgb(${28+v*8},${38+v*8},${46+v*8})`, h:.32, r:.16, m:.6}); P.rect(a - 3, y, 6, C, {c:'#8d959a', h:.8, r:.35, m:.85}); }
      P.rect(x, y + 187, C, 5, {c:'#7d858a', h:.75, r:.35, m:.85}); P.rect(x, y + C - 4, C, 6, {c:'#8d959a', h:.85, r:.35, m:.85}); } },
  /* 붉은 벽돌 건물 */
  brick(P, R, I){ for(let i = 0; i < 1024; i += 128) for(let j = 0; j < 1024; j += 128){ P.img(I.brick, i, j, 128, 128); P.e.drawImage(I.brickH, i, j, 128, 128); } P.rect(0, 0, 1024, 1024, {r:.9, m:0}); P.e.fillStyle = 'rgba(128,128,128,.35)'; P.e.fillRect(0, 0, 1024, 1024);
    for(let j = 0; j < 4; j++) for(let i = 0; i < 4; i++){ const x = i*256 + 58, y = j*256 + 56; P.shade(x - 14, y + 150, 168, 50, .30, 0); P.rect(x - 14, y - 22, 168, 16, {c:'#a9a498', h:.85, r:.85}); windowPane(P, R, x, y, 140, 136, {frame:'#d8d8d2', n:2, cur:.5}); P.rect(x - 16, y + 142, 172, 12, {c:'#b9b4a8', h:.95, r:.8}); if(R() < .22){ P.rect(x + 86, y + 88, 60, 46, {c:'#c9ccca', h:.98, r:.5}); P.c.strokeStyle = '#6d7272'; P.c.lineWidth = 2; for(let q = 0; q < 6; q++){ P.c.beginPath(); P.c.arc(x + 116, y + 111, 3 + q*3, 0, 7); P.c.stroke(); } } } },
  /* 콘크리트 사무실: 기둥 사이 넓은 창 */
  office(P, R, I){ for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++) P.img(I.conc, i*256, j*256, 256, 256, '#efece4'); P.rect(0, 0, 1024, 1024, {h:.6, r:.82, m:0});
    for(let j = 0; j < 4; j++) for(let i = 0; i < 4; i++){ const x = i*256, y = j*256; windowPane(P, R, x + 26, y + 40, 204, 142, {frame:'#4a4f53', n:3, cur:.45, f:4}); P.shade(x, y + 190, 256, 30, .18, 0); P.rect(x, y + 236, 256, 5, {c:'#8f8d86', h:.35, r:.9}); } },
  /* 타일 붙인 상가 */
  tile(P, R){ P.rect(0, 0, 1024, 1024, {c:'#cfc8ba', h:.6, r:.5, m:0}); for(let y = 0; y < 1024; y += 16) for(let x = 0; x < 1024; x += 32){ const v = R(); P.c.fillStyle = `rgba(${v < .5 ? '90,80,66' : '255,250,240'},${.05 + R()*.10})`; P.c.fillRect(x + (y/16 % 2)*16, y, 32, 16); } P.c.fillStyle = 'rgba(80,74,64,.35)'; P.e.fillStyle = '#6a6a6a'; for(let y = 0; y < 1024; y += 16){ P.c.fillRect(0, y, 1024, 1.6); P.e.fillRect(0, y, 1024, 2); for(let x = 0; x < 1024; x += 32){ P.c.fillRect(x + (y/16 % 2)*16, y, 1.6, 16); P.e.fillRect(x + (y/16 % 2)*16, y, 2, 16); } }
    for(let j = 0; j < 4; j++) for(let i = 0; i < 2; i++){ const x = i*512, y = j*256; windowPane(P, R, x + 34, y + 52, 444, 128, {frame:'#e7e7e2', n:5, cur:.4}); P.rect(x + 24, y + 184, 464, 10, {c:'#a8a192', h:.9, r:.7}); P.shade(x + 24, y + 194, 464, 36, .28, 0); } },
  /* 아파트: 넓은 베란다 창 */
  apt(P, R, I){ for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++) P.img(I.conc, i*256, j*256, 256, 256, '#fbf6ea'); P.c.fillStyle = 'rgba(240,234,220,.55)'; P.c.fillRect(0, 0, 1024, 1024); P.rect(0, 0, 1024, 1024, {h:.6, r:.88, m:0});
    for(let j = 0; j < 4; j++) for(let i = 0; i < 2; i++){ const x = i*512, y = j*256; windowPane(P, R, x + 30, y + 44, 300, 166, {frame:'#dfe2e2', n:4, cur:.6, lit:.12, f:4}); P.c.strokeStyle = 'rgba(210,214,214,.8)'; P.c.lineWidth = 3; P.c.strokeRect(x + 30, y + 146, 300, 1); windowPane(P, R, x + 384, y + 66, 92, 104, {frame:'#dfe2e2', n:2, cur:.6}); P.rect(x + 352, y, 10, 256, {c:'#c2b8a4', h:.75, r:.85}); P.rect(x, y + 226, 512, 9, {c:'#d9d2c2', h:.85, r:.85}); P.shade(x, y + 235, 512, 24, .25, 0); } }
};
const SIGNS = [['행복 약국','#fff','#0b8f3c'],['맛나 김밥','#ffe14d','#c02418'],['24시 편의점','#1a4fc0','#fff'],['별빛 문구','#ffcf33','#1c3a8a'],['튼튼 치과','#fff','#1b77c9'],['달콤 베이커리','#5b3417','#ffe9c4'],['우리 분식','#e0301e','#fff'],['꽃집 봄날','#fbe3ea','#c23a68'],['코끼리 미용실','#2b2b30','#f4c542'],['하늘 부동산','#1f9ad6','#fff'],['튼튼 태권도','#fff','#c4161c'],['수학 교실','#0f7a48','#fff'],['커피나무','#3a2a20','#f3e2c8'],['동네 책방','#e9dcc0','#3c2c18'],['미소 안과','#fff','#0f8f9a'],['왕만두','#b3141a','#ffe14d'],['자전거 마을','#2a7de0','#fff'],['피아노 학원','#1a1a1e','#fff'],['맑은 세탁소','#dff1fb','#1666a8'],['과일 가게','#2f8f2f','#fff34d'],['장난감 나라','#ff8a1e','#fff'],['치킨런 치킨','#ffcf2e','#8a1a10'],['햇살 어린이집','#ffe88a','#2f7d3a'],['바다 횟집','#0c4a86','#fff'],['불꽃 떡볶이','#d81e1e','#fff'],['우주 피시방','#141a3a','#64e0ff'],['돌돌 국수','#f6efe0','#7a3412'],['영어 마을','#1d57b5','#ffe14d'],['반짝 안경','#fff','#222'],['토끼 문방구','#ff6f91','#fff'],['느티나무 한의원','#efe6d0','#5a3a1a'],['GAMEBOX','#d32121','#fff']];
/* 가게 앞모습 16가지 */
function shopAtlas(P, R){
  for(let k = 0; k < 16; k++){ const x = (k % 4)*512, y = (k >> 2)*256, wall = pickOf(R, ['#3b3f44','#d9d4c8','#6d4a33','#2f4a3c','#8d9296','#e8e4da','#22262b','#9a3b2c']); P.rect(x, y, 512, 256, {c:wall, h:.6, r:.7}); 
    const lf = R() < .5, door = x + (lf ? 40 : 372), a = x + (lf ? 150 : 24), b = x + (lf ? 488 : 356), warm = R() < .6, base = warm ? '#6e5a3c' : '#5c656a';
    P.rect(a - 6, 18 + y, b - a + 12, 214, {c:'#2a2d30', h:.8, r:.35, m:.6}); P.rect(a, 24 + y, b - a, 202, {c:base, h:.3, r:.07, m:.15, g:warm ? '#5e4726' : '#4a5459'}); 
    const kind = k % 4;
    if(kind === 1){ P.rect(a, y + 24, b - a, 70, {c:'#4a3626', r:.6, g:'#2a1c10'}); P.rect(a + 14, y + 38, 120, 48, {c:'#1f2a24', r:.8}); P.c.fillStyle = '#d8d4c0'; for(let q = 0; q < 5; q++) P.c.fillRect(a + 22, y + 46 + q*8, 50 + R()*50, 2.5); P.rect(a, y + 150, b - a, 76, {c:'#7b5534', r:.5, g:'#3a2614'}); for(let q = a + 170; q < b - 20; q += 62){ P.rect(q, y + 24, 2, 46, {c:'#1c1a18'}); for(const [g, c] of [[P.c, '#ffe3a6'], [P.g, '#ffd486']]){ g.fillStyle = c; g.beginPath(); g.arc(q + 1, y + 76, 9, 0, 7); g.fill(); } P.rect(q - 20, y + 142, 42, 6, {c:'#c9a273', r:.4}); P.rect(q - 2, y + 148, 5, 60, {c:'#2a2320'}); P.rect(q - 34, y + 156, 12, 52, {c:'#3b3029'}); } }
    else if(kind === 2){ P.rect(a, y + 24, b - a, 202, {c:'#d5e0e2', r:.35, m:0, g:'#5f6a6c'}); const c = pickOf(R, ['#2f8fc4','#3aa66a','#d06a7c','#7a68b8']); P.rect(a, y + 120, b - a, 34, {c, r:.35}); P.c.fillStyle = 'rgba(255,255,255,.92)'; for(let q = a + 24; q < b - 40; q += 46) P.c.fillRect(q, y + 132, 30, 10); }
    else if(kind === 3 && k > 7){ for(let q = y + 20; q < y + 250; q += 9){ P.rect(a - 6, q, b - a + 12, 8, {c:`rgb(${150 + R()*12},${152 + R()*10},${150 + R()*8})`, h:.9, r:.5, m:.4}); P.rect(a - 6, q + 7, b - a + 12, 2, {c:'#6c6f70', h:.5, r:.6}); } }
    else for(let r = 0; r < 3; r++){ const sy = y + 74 + r*50; P.rect(a + 6, sy + 34, b - a - 12, 5, {c:'#8f7d5e', r:.3, m:.1, g:'#3a2f1c'}); for(let q = a + 8; q < b - 18; q += 9 + R()*10){ const h = 14 + R()*20, col = `hsl(${pickOf(R, [8,24,38,48,95,150,205,220,340])},${22+R()*38}%,${30+R()*36}%)`; P.rect(q, sy + 34 - h, 7 + R()*7, h, {c:col, r:.15, g:`hsl(${R()*360},30%,16%)`}); } }
    for(let q = a + 30; q < b - 10; q += 70) P.rect(q, y + 32, 40, 5, {c:'#fff6dd', g:'#fff0c8', r:.2}); for(let q = a; q < b; q += 112) P.rect(q - 2, y + 24, 5, 202, {c:'#2a2d30', h:.75, r:.4, m:.6});
    if(kind === 0 && R() < .7){ P.c.globalAlpha = .9; for(let q = 0; q < 2; q++) P.rect(a + 14 + R()*(b-a-90), y + 100 + R()*60, 44, 58, {c:pickOf(R, ['#f2e35a','#e85b4a','#f5f5f0','#5ab0e8','#7ed07a'])}); P.c.globalAlpha = 1; }
    P.rect(door - 6, y + 18, 106, 238, {c:'#26292c', h:.8, r:.35, m:.6}); P.rect(door, y + 24, 94, 226, {c:warm ? '#7a6240' : '#667076', h:.3, r:.07, m:.15, g:warm ? '#6b5230' : '#525d62'}); P.rect(door + 78, y + 118, 6, 60, {c:'#d9dcde', h:.95, r:.2, m:.9}); P.shade(x, y, 512, 60, .55, 0); P.shade(x, y + 200, 512, 56, 0, .28); }
}
function signAtlas(P){ SIGNS.forEach(([t, bg, fg], k) => { const x = (k % 4)*512, y = (k >> 2)*128; P.rect(x, y, 512, 128, {c:bg, h:.6, r:.42, g:bg}); P.c.fillStyle = 'rgba(0,0,0,.10)'; P.c.fillRect(x, y + 112, 512, 16); for(const g of [P.c, P.g]){ g.fillStyle = fg; g.font = `900 ${t.length > 6 ? 70 : 84}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + 256, y + 66, 470); } }); }

/* ---------- 재질 모두 만들기 ---------- */
function buildMats(I){
  const R = rng(31), M = {}, std = (o, kind) => weather(new THREE.MeshStandardMaterial(Object.assign({vertexColors:true}, o)), kind || 'gen');
  for(const k in FACADE){ const P = new Paint3(1024, 1024); P.rect(0, 0, 1024, 1024, {c:'#888', h:.5, r:.8}); FACADE[k](P, R, I); const s = P.done(2.6, true); s.envMapIntensity = k === 'glass' ? 1.25 : 1; M[k] = std(s); }
  { const P = new Paint3(2048, 1024); shopAtlas(P, R); M.shop = std(P.done(2, true, false)); M.shop.emissiveIntensity = .9; }
  { const P = new Paint3(2048, 1024); signAtlas(P); M.sign = std(P.done(1, true, false)); M.sign.emissiveIntensity = .12; }
  const im = (img, srgb) => { const t = new THREE.Texture(img); if(srgb) t.encoding = THREE.sRGBEncoding; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
  M.plain = std({map:im(I.conc, true), normalMap:im(I.concN), roughness:.86, metalness:0}); M.metal = std({roughness:.42, metalness:.75}); M.flat = std({roughness:.8, metalness:0, envMapIntensity:.6});
  /* 아스팔트: 알갱이, 금 간 자리, 때운 자리 */
  { const P = new Paint3(1024, 1024), n = 1024; P.rect(0, 0, n, n, {c:'#55565a', h:.5, r:.86});
    for(let i = 0; i < 120000; i++){ const x = R()*n, y = R()*n, s = 1 + R()*2.4, v = R(); P.c.globalAlpha = .25 + R()*.5; P.c.fillStyle = v < .42 ? '#38393c' : v < .8 ? '#6a6b6e' : v < .95 ? '#85868a' : '#9b958a'; P.c.fillRect(x, y, s, s); const q = Math.round(70 + v*150); P.e.fillStyle = `rgb(${q},${q},${q})`; P.e.globalAlpha = .75; P.e.fillRect(x, y, s, s); } P.c.globalAlpha = P.e.globalAlpha = 1;
    for(let i = 0; i < 3; i++){ let x = R()*n, y = R()*n, a = R()*7; for(const [g, c, w] of [[P.c, 'rgba(26,26,28,.5)', 1.5], [P.e, '#3a3a3a', 2]]){ g.strokeStyle = c; g.lineWidth = w; } P.c.beginPath(); P.e.beginPath(); P.c.moveTo(x, y); P.e.moveTo(x, y); for(let k = 0; k < 26; k++){ a += (R()-.5)*.8; x += Math.cos(a)*13; y += Math.sin(a)*13; P.c.lineTo(x, y); P.e.lineTo(x, y); } P.c.stroke(); P.e.stroke(); }
    const s = P.done(1.5, false); delete s.metalnessMap; s.metalness = 0; delete s.emissiveMap; s.emissive = 0; for(const t of [s.map, s.normalMap, s.roughnessMap]) t.repeat.set(1, 1); s.normalScale = new THREE.Vector2(.8, .8); s.envMapIntensity = .75; s.color = new THREE.Color(.66, .625, .575); M.road = std(Object.assign(s, {vertexColors:false}), 'road'); }
  M.mark = std({roughness:.62, transparent:true, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2, depthWrite:false, envMapIntensity:.6}, 'mark');
  /* 보도블록: 엇갈려 놓은 벽돌 모양 */
  { const P = new Paint3(512, 512); for(let j = 0; j < 16; j++) for(let i = 0; i < 8; i++){ const x = i*64 + (j%2)*32, y = j*32, v = R(), c = R() < .16 ? [150+v*18, 118+v*14, 104+v*12] : [150+v*26, 148+v*26, 143+v*26]; for(const q of [0, -512]){ P.rect(x + q, y, 64, 32, {c:'#6f6d68', h:.2, r:.95}); P.rect(x + q + 1.5, y + 1.5, 61, 29, {c:`rgb(${c.map(Math.round)})`, h:.66 + v*.1, r:.86}); } }
    for(let i = 0; i < 9000; i++){ P.c.fillStyle = R() < .5 ? 'rgba(40,38,34,.16)' : 'rgba(255,255,255,.10)'; P.c.fillRect(R()*512, R()*512, 2, 2); } const s = P.done(2.2, false); delete s.metalnessMap; s.metalness = 0; delete s.emissiveMap; s.emissive = 0; M.walk = std(s, 'walk'); }
  { const P = new Paint3(128, 128); P.rect(0, 0, 128, 128, {c:'#c9a227', h:.4, r:.8}); for(let i = 0; i < 4; i++) for(let j = 0; j < 4; j++){ for(const [g, c] of [[P.c, '#dcb63a'], [P.e, '#e0e0e0']]){ g.fillStyle = c; g.beginPath(); g.arc(16 + i*32, 16 + j*32, 10, 0, 7); g.fill(); } } const s = P.done(2, false); delete s.metalnessMap; s.metalness = 0; delete s.emissiveMap; s.emissive = 0; M.tact = std(s, 'walk'); }
  { const P = new Paint3(512, 512); P.rect(0, 0, 512, 512, {c:'#4a6428', h:.5, r:1}); for(let i = 0; i < 26000; i++){ P.c.strokeStyle = pickOf(R, ['#3a531c','#5d7c32','#6c8a3d','#7f8f47','#40601f']); P.c.globalAlpha = .4 + R()*.4; const x = R()*512, y = R()*512; P.c.beginPath(); P.c.moveTo(x, y); P.c.lineTo(x + (R()-.5)*6, y - 3 - R()*7); P.c.stroke(); } P.c.globalAlpha = 1; const s = P.done(1, false); delete s.metalnessMap; s.metalness = 0; delete s.emissiveMap; s.emissive = 0; M.grass = std(s, 'walk'); }
  return M;
}
