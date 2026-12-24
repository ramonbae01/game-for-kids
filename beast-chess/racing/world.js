/* =========================================================
   🌳 풍경: 하늘·언덕·도로·나무·관중석 (그림은 모두 코드로 그려요)
   ========================================================= */
function rng(a){ return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const SUN = new THREE.Vector3(.55, .62, .42).normalize();
function tex(w, h, draw, rep){
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; if(rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function speckle(g, w, h, n, R, cols, a, s){ for(let i = 0; i < n; i++){ g.globalAlpha = a[0] + R()*(a[1]-a[0]); g.fillStyle = cols[Math.floor(R()*cols.length)]; const q = s[0] + R()*(s[1]-s[0]); g.fillRect(R()*w, R()*h, q, q); } g.globalAlpha = 1; }

function skyMaterial(){
  return new THREE.ShaderMaterial({side:THREE.BackSide, depthWrite:false, fog:false, uniforms:{sun:{value:SUN}},
    vertexShader:'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader:`precision highp float; varying vec3 d; uniform vec3 sun;
      float h2(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*ns(p); p=p*2.03+17.; a*=.5; } return s; }
      void main(){ vec3 v = normalize(d); float y = max(v.y,0.);
        vec3 c = mix(vec3(.62,.76,.90), vec3(.13,.33,.68), pow(y,.55));
        float s = max(dot(v,sun),0.); c += vec3(1.,.82,.55)*(pow(s,8.)*.12 + pow(s,60.)*.25) + vec3(8.)*smoothstep(.9994,.9998,s);
        if(v.y > .01){ vec2 q = v.xz/(v.y+.12)*1.5; float n = fbm(q), m = fbm(q + sun.xz*.12);
          float k = smoothstep(.50,.74,n)*smoothstep(.01,.16,v.y); vec3 cl = mix(vec3(.72,.77,.84), vec3(1.05,1.03,1.), clamp(.62+(n-m)*4.,0.,1.)); c = mix(c, cl, k*.92); }
        c = mix(c, vec3(.25,.33,.18), smoothstep(0.,-.06,v.y));
        gl_FragColor = vec4(c,1.); #include <encodings_fragment>
      }`.replace('#include', '\n#include').replace('fragment>', 'fragment>\n')});
}
const hills = (x, z) => 5 + 6*Math.sin(x*.011 + 1) * Math.cos(z*.013) + 3*Math.sin(x*.027 + z*.021) + smooth(330, 620, Math.hypot(x - 200, z - 60)) * (28 + 34*Math.sin(x*.008 + 2)*Math.sin(z*.009) + 16*Math.sin(x*.021 - z*.017));

/* 트랙을 따라 띠 모양 만들기: 단면 점 [옆거리 d, 높이 더하기, u] */
function ribbon(prof, vlen, mat, opt){
  opt = opt || {}; const T = Track, n = prof.length, pos = [], uv = [], idx = [], keep = opt.keep || (() => true);
  for(let i = 0; i <= T.N; i++){ const a = i % T.N; for(const [d, dy, u] of prof){
    const D = Math.abs(d) > ROAD_HALF + KERB ? d : d; pos.push(T.x[a] + T.tz[a]*D, T.h[a] - T.bank[a]*D + dy, T.z[a] - T.tx[a]*D); uv.push(u, i*T.step/vlen); } }
  const V = Math.max(1, Math.round(T.L/vlen)) / (T.L/vlen); for(let i = 1; i < uv.length; i += 2) uv[i] *= V;
  for(let i = 0; i < T.N; i++) if(keep(i)) for(let j = 0; j < n-1; j++){ const a = i*n+j, b = a+1, c = a+n, d = c+1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = !!opt.cast; return m;
}
function buildWorld(scene, renderer){
  const T = Track, R = rng(77), W = {};
  /* 하늘 + 자동차에 비치는 풍경 */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 20), skyMaterial()); sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky); W.sky = sky;
  const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), skyMaterial()));
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .015).texture; pm.dispose();
  scene.fog = new THREE.Fog(0xb4cbe0, 160, 900);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left:-46, right:46, top:46, bottom:-46, near:10, far:260}); sun.shadow.bias = -.0004; sun.shadow.normalBias = .04; scene.add(sun, sun.target); W.sun = sun;
  scene.add(new THREE.HemisphereLight(0xbdd6f2, 0x5a6b3a, .32));

  /* 재질 */
  const grassTex = tex(512, 512, (g, w, h) => { g.fillStyle = '#4c6b28'; g.fillRect(0, 0, w, h);
    for(let i = 0; i < 90; i++){ const x = R()*w, y = R()*h, r = 30 + R()*70, q = g.createRadialGradient(x, y, 0, x, y, r); const c = R() < .5 ? '96,120,48' : '52,82,30'; q.addColorStop(0, `rgba(${c},.35)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    for(let i = 0; i < 26000; i++){ g.strokeStyle = ['#3c5a1e','#5f8233','#6f9040','#87994c','#42651f'][Math.floor(R()*5)]; g.globalAlpha = .35 + R()*.4; const x = R()*w, y = R()*h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R()-.5)*5, y - 3 - R()*6); g.stroke(); } g.globalAlpha = 1; });
  const asphalt = tex(1024, 1024, (g, w, h) => { g.fillStyle = '#47484b'; g.fillRect(0, 0, w, h); speckle(g, w, h, 90000, R, ['#2c2d30','#5e6064','#73757a','#3a3b3e','#8b8d90'], [.15,.55], [1,2.6]);
    for(const c of [.33, .67]){ const q = g.createLinearGradient((c-.14)*w, 0, (c+.14)*w, 0); q.addColorStop(0, 'rgba(18,18,20,0)'); q.addColorStop(.5, 'rgba(18,18,20,.34)'); q.addColorStop(1, 'rgba(18,18,20,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }   // 바퀴 자국으로 까매진 길
    g.strokeStyle = 'rgba(20,20,22,.55)'; for(let i = 0; i < 7; i++){ g.lineWidth = 1 + R()*2; let x = R()*w, y = 60 + R()*(h-320); g.beginPath(); g.moveTo(x, y); for(let k = 0; k < 9; k++){ x += (R()-.5)*50; y += 8 + R()*22; g.lineTo(x, y); } g.stroke(); }
    g.fillStyle = '#e4e4de'; for(const x of [.022, .963]) g.fillRect(x*w, 0, .015*w, h); g.globalCompositeOperation = 'source-atop'; speckle(g, w, h, 9000, R, ['#4a4b4e'], [.1,.4], [1,3]); });
  asphalt.wrapS = THREE.ClampToEdgeWrapping;
  const roadM = new THREE.MeshStandardMaterial({map:asphalt, bumpMap:asphalt, bumpScale:.012, roughness:.86, envMapIntensity:.55});
  const grassM = new THREE.MeshStandardMaterial({map:grassTex, roughness:1, envMapIntensity:.3});
  const kerbTex = tex(64, 128, (g, w, h) => { g.fillStyle = '#c3201c'; g.fillRect(0, 0, w, h/2); g.fillStyle = '#e9e9e6'; g.fillRect(0, h/2, w, h/2); speckle(g, w, h, 900, R, ['#222','#555'], [.08,.3], [1,4]); });
  const kerbM = new THREE.MeshStandardMaterial({map:kerbTex, roughness:.7});

  /* 도로 */
  const across = []; for(let i = 0; i <= 8; i++){ const d = lerp(-ROAD_HALF, ROAD_HALF, i/8); across.push([d, 0, 1 - i/8]); }
  scene.add(ribbon(across, 13, roadM));
  const bend = i => { for(let q = -8; q <= 8; q += 4) if(Math.abs(T.k[T.at(i+q)]) > .006) return true; return false; };
  for(const s of [1, -1]){
    const o = a => s > 0 ? a : a.reverse();
    scene.add(ribbon(o([[s*(ROAD_HALF-.02), .012, 0], [s*(ROAD_HALF+.45), .055, .5], [s*(ROAD_HALF+KERB), .03, 1]]), 3, kerbM, {keep:bend}));
    scene.add(ribbon(o([[s*(ROAD_HALF-.02), -.008, .5], [s*(ROAD_HALF+KERB), -.004, .75], [s*(ROAD_HALF+KERB+2), 0, 1.25], [s*WALL, 0, 2], [s*(WALL+5), .02, 3.2], [s*(WALL+9), -1.6, 4.2]]), 4, grassM));
  }
  /* 가드레일 */
  const steel = new THREE.MeshStandardMaterial({color:0xaab0b6, roughness:.38, metalness:.85, side:THREE.DoubleSide});
  const wv = [[0,.42],[.05,.47],[.05,.54],[-.02,.60],[.05,.66],[.05,.73],[0,.78]];
  for(const s of [1, -1]) scene.add(ribbon(wv.map(([o, y]) => [s*(WALL + .35 - o), y, 0]), 4, steel, {cast:true}));
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const inst = (geo, mat, list, cast) => { const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => { M4.compose(V3(p.x, p.y, p.z), Q.setFromAxisAngle(UP, p.r || 0), V3(p.s || 1, p.sy || p.s || 1, p.s || 1)); m.setMatrixAt(i, M4); if(p.c) m.setColorAt(i, new THREE.Color(p.c)); }); m.castShadow = !!cast; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const spot = (i, d) => { i = T.at(i); return {x:T.x[i] + T.tz[i]*d, z:T.z[i] - T.tx[i]*d, y:T.h[i] - T.bank[i]*d, r:Math.atan2(T.tx[i], T.tz[i])}; };
  const posts = []; for(let i = 0; i < T.N; i += 2) for(const s of [1,-1]){ const p = spot(i, s*(WALL+.46)); p.y += .4; posts.push(p); }
  inst(new THREE.BoxGeometry(.08, .8, .12), steel, posts, false);
  /* 급커브 바깥쪽 타이어 벽 */
  const tires = []; for(let i = 0; i < T.N; i++){ if(Math.abs(T.k[i]) < .014) continue; const s = -Math.sign(T.k[i]); for(let q = 0; q < 2; q++) for(let y = 0; y < 3; y++){ const j = spot(i, s*(WALL+.12)); j.x += T.tx[i]*q*.72; j.z += T.tz[i]*q*.72; j.y += .12 + y*.25; j.c = (Math.floor(i/3) % 2) ? '#d9d9d6' : '#b3211d'; tires.push(j); } }
  const tg = new THREE.TorusGeometry(.24, .115, 8, 14); tg.rotateX(Math.PI/2); inst(tg, new THREE.MeshStandardMaterial({roughness:.8}), tires, false);

  /* 언덕 땅: 트랙 근처는 트랙 높이에 맞추고 멀수록 언덕으로 */
  const size = 1400, seg = 230, gg = new THREE.PlaneGeometry(size, size, seg, seg); gg.rotateX(-Math.PI/2); gg.translate(200, 0, 60);
  const gp = gg.attributes.position, guv = gg.attributes.uv; W.trackDist = (x, z) => { let bd = 1e9, bi = 0; for(let i = 0; i < T.N; i += 5){ const d = (x-T.x[i])**2 + (z-T.z[i])**2; if(d < bd){ bd = d; bi = i; } } return [Math.sqrt(bd), bi]; };
  W.ground = (x, z) => { const [d, i] = W.trackDist(x, z); return lerp(T.h[i] - .75, hills(x, z), smooth(19, 85, d)); };
  for(let i = 0; i < gp.count; i++){ const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, W.ground(x, z)); guv.setXY(i, x/7, z/7); }
  gg.computeVertexNormals(); const land = new THREE.Mesh(gg, grassM); land.receiveShadow = true; scene.add(land);

  /* 먼 산 */
  const mt = [], mi = [], mc = []; for(let i = 0; i <= 120; i++){ const a = i/120*Math.PI*2, r = 830, hh = 70 + 46*Math.sin(a*5+1) + 26*Math.sin(a*11+2) + 15*Math.sin(a*23) + 7*Math.sin(a*47); mt.push(200+Math.cos(a)*r, -20, 60+Math.sin(a)*r, 200+Math.cos(a)*(r+30), Math.max(24, hh), 60+Math.sin(a)*(r+30)); mc.push(.50,.62,.70, .43,.55,.68); if(i < 120) mi.push(i*2, i*2+1, i*2+2, i*2+1, i*2+3, i*2+2); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute(mt, 3)); mg.setAttribute('color', new THREE.Float32BufferAttribute(mc, 3)); mg.setIndex(mi); scene.add(new THREE.Mesh(mg, new THREE.MeshBasicMaterial({vertexColors:true, side:THREE.DoubleSide, fog:false})));

  /* 나무: 잎을 한 장 한 장 찍어 그린 그림을 엇갈리게 세워요 */
  const leaf = (pine, seed) => tex(512, 512, (g, w, h) => { const r = rng(seed); g.lineCap = 'round';
    const twig = (x, y, a, l, th) => { if(l < 14) return; const x2 = x + Math.cos(a)*l, y2 = y + Math.sin(a)*l; g.strokeStyle = '#46362a'; g.lineWidth = th; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); twig(x2, y2, a - .25 - r()*.4, l*.74, th*.66); twig(x2, y2, a + .25 + r()*.4, l*.74, th*.66); };
    if(pine){ g.strokeStyle = '#4a382a'; g.lineWidth = 15; g.beginPath(); g.moveTo(w/2, h); g.lineTo(w/2, 60); g.stroke();
      for(let y = 22; y < 470; y += 5){ const q = (y-14)/460, half = 14 + q*158*(.72 + .28*Math.abs(Math.sin(y*.09))); for(let k = 0; k < 30; k++){ const s = r()*2-1, x = w/2 + s*half, L = .5 + r()*.8, li = 15 + r()*17 + (s < 0 ? 0 : 9) - q*3; g.strokeStyle = `hsl(${112 + r()*22},${26 + r()*14}%,${li}%)`; g.lineWidth = 2.2; g.beginPath(); g.moveTo(x, y + Math.abs(s)*26); g.lineTo(x + Math.sign(s)*13*L, y + Math.abs(s)*26 + 10*L); g.stroke(); } } }
    else { twig(w/2, h, -Math.PI/2, 92, 26); const bl = []; for(let i = 0; i < 15; i++){ const a = r()*7, q = Math.sqrt(r()); bl.push([w/2 + Math.cos(a)*q*138, 190 + Math.sin(a)*q*108, 52 + r()*36]); } bl.sort((a, b) => b[1] - a[1]);
      for(const [bx, by, br] of bl) for(let k = 0; k < 760; k++){ const a = r()*7, q = Math.pow(r(), .55), x = bx + Math.cos(a)*q*br, y = by + Math.sin(a)*q*br*.86, lt = clamp(.5 - (y-by)/br*.42 + (x-bx)/br*.2, 0, 1); g.fillStyle = `hsl(${78 + r()*24},${36 + r()*16}%,${12 + lt*25 + r()*7}%)`; g.save(); g.translate(x, y); g.rotate(r()*7); g.beginPath(); g.ellipse(0, 0, 3 + r()*3.6, 1.6 + r()*1.6, 0, 0, 7); g.fill(); g.restore(); } }
  }, false);
  const cross = (() => { const g = new THREE.BufferGeometry(), p = [], u = [], nn = [], ix = []; for(let k = 0; k < 3; k++){ const a = k*Math.PI/3, c = Math.cos(a)*.5, s = Math.sin(a)*.5, b = p.length/3; p.push(-c,0,-s, c,0,s, c,1,s, -c,1,-s); u.push(0,0,1,0,1,1,0,1); for(let q = 0; q < 4; q++) nn.push(.25, .93, .2); ix.push(b,b+1,b+2,b,b+2,b+3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); return g; })();
  const lists = [[], [], []]; let tries = 0;
  while(lists[0].length + lists[1].length + lists[2].length < 1150 && tries++ < 9000){
    let x, z; if(R() < .55){ const i = Math.floor(R()*T.N), p = spot(i, (R() < .5 ? 1 : -1)*(20 + R()*R()*60)); x = p.x; z = p.z; } else { x = -280 + R()*960; z = -400 + R()*900; }
    const d = W.trackDist(x, z)[0]; if(d < 19.5 || (Math.sin(x*.03+1)*Math.cos(z*.034) < -.25 && R() < .8) || Math.hypot(x+30, z-55) < 52) continue;
    const k = R() < .36 ? 2 : R() < .5 ? 0 : 1, s = (k === 2 ? 9 : 7.5) + R()*6; lists[k].push({x, z, y:W.ground(x, z) - .15, s, sy:k === 2 ? s*1.35 : s*(.95+R()*.2), r:R()*7, c:new THREE.Color().setHSL(.2+R()*.08, .12, .62+R()*.3)});
  }
  // 그림자용 재질도 잎 모양대로 뚫려요. 양면이 같은 밝기로 보이게 해요
  const treeMat = t => { const m = new THREE.MeshStandardMaterial({map:t, alphaTest:.42, side:THREE.DoubleSide, roughness:1, envMapIntensity:.45}); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); }; return m; };
  [leaf(false, 5), leaf(false, 19), leaf(true, 8)].forEach((t, k) => { if(lists[k].length) inst(cross, treeMat(t), lists[k], true); });
  /* 풀포기 */
  const tuft = tex(128, 128, (g, w, h) => { for(let i = 0; i < 70; i++){ const x = 14 + R()*100; g.strokeStyle = `hsl(${74+R()*24},${35+R()*18}%,${20+R()*22}%)`; g.lineWidth = 1.5 + R()*2; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x, h*.6, x + (R()-.5)*46, h*(.12 + R()*.5)); g.stroke(); } }, false);
  const tl = []; for(let i = 0; i < 5200; i++){ const k = Math.floor(R()*T.N), s = R() < .5 ? 1 : -1, d = R() < .35 ? ROAD_HALF + KERB + .5 + R()*4 : WALL + .3 + R()*6, p = spot(k, s*d); p.x += (R()-.5)*1.4; p.s = .35 + R()*.5; p.r = R()*7; p.y -= d > WALL + 5 ? .35 : .03; tl.push(p); }
  inst(cross, treeMat(tuft), tl, false);

  /* 출발선, 출발 칸, 문 */
  const chk = tex(256, 64, (g, w, h) => { for(let x = 0; x < 16; x++) for(let y = 0; y < 4; y++){ g.fillStyle = (x+y) % 2 ? '#111' : '#f2f2ee'; g.fillRect(x*16, y*16, 16, 16); } }, false);
  const flat = (i, d, w, l, m) => { const p = spot(i, d), g = new THREE.PlaneGeometry(w, l); g.rotateX(-Math.PI/2); const o = new THREE.Mesh(g, m); o.position.set(p.x, p.y + .025, p.z); o.rotation.y = p.r; const j = T.at(i+1); o.rotation.order = 'YXZ'; o.rotation.x = -Math.atan2(T.h[j]-T.h[T.at(i-1)], 2*T.step); o.receiveShadow = true; scene.add(o); };
  const deco = {polygonOffset:true, polygonOffsetFactor:-3, polygonOffsetUnits:-3, roughness:.8};
  flat(0, 0, ROAD_HALF*2 - .6, 3, new THREE.MeshStandardMaterial({map:chk, ...deco}));
  const lineM = new THREE.MeshStandardMaterial({color:0xe8e8e2, ...deco}); W.grid = [];
  for(let q = 0; q < 6; q++){ const i = -5 - q*4, d = q % 2 ? -2.6 : 2.6; W.grid.push([i, d]); flat(i + 2, d, 2.4, .14, lineM); }
  const sign = (txt, bg, fg, w, h) => { const t = tex(1024, Math.round(1024*h/w), (g, W2, H2) => { g.fillStyle = bg; g.fillRect(0, 0, W2, H2); g.fillStyle = fg; g.font = `900 ${H2*.62}px "Malgun Gothic","Apple SD Gothic Neo","Noto Sans CJK KR",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, W2/2, H2*.54, W2*.94); }, false); return new THREE.MeshStandardMaterial({map:t, roughness:.55}); };
  const p0 = spot(0, 0), gate = new THREE.Group(); gate.position.set(p0.x, p0.y, p0.z); gate.rotation.y = p0.r; scene.add(gate);
  const pole = new THREE.MeshStandardMaterial({color:0x2b3138, roughness:.45, metalness:.7}); const add = (o, c) => { o.castShadow = c !== false; o.receiveShadow = true; gate.add(o); return o; };
  for(const s of [1,-1]){ add(box(pole, .5, 7.4, .5, s*(WALL+1.1), 3.7, 0)); } add(box(pole, WALL*2+2.8, .3, .9, 0, 7.45, 0)); add(box(pole, WALL*2+2.8, .3, .9, 0, 5.4, 0));
  const banner = sign('★ GAMEBOX 그랑프리 ★', '#12233f', '#ffd23f', 24, 1.8); for(const s of [1,-1]){ const b = new THREE.Mesh(new THREE.PlaneGeometry(24, 1.8), banner); b.position.set(0, 6.42, s*.42); if(s < 0) b.rotation.y = Math.PI; gate.add(b); }
  W.lamps = []; for(let q = 0; q < 5; q++){ const l = new THREE.Mesh(new THREE.SphereGeometry(.30, 18, 12), new THREE.MeshStandardMaterial({color:0x300, emissive:0xff1a0a, emissiveIntensity:0, roughness:.3})); l.position.set((q-2)*1.0, 4.95, -.45); gate.add(l); W.lamps.push(l); } gate.add(box(pole, 5.4, .85, .3, 0, 4.95, -.25));

  /* 관중석 */
  const crowd = tex(1024, 128, (g, w, h) => { g.fillStyle = '#33373d'; g.fillRect(0, 0, w, h); for(let i = 0; i < 190; i++){ if(R() < .12) continue; const x = i*5.4 + R()*2, y = 44 + R()*16; g.fillStyle = `hsl(${R()*360},${40+R()*45}%,${32+R()*38}%)`; g.beginPath(); g.ellipse(x+3, y+44, 5, 38, 0, 0, 7); g.fill(); g.fillStyle = ['#f0c8a0','#d9a071','#8a5a3c','#f3d3b5'][Math.floor(R()*4)]; g.beginPath(); g.arc(x+3, y, 4.6, 0, 7); g.fill(); g.fillStyle = ['#1a1512','#3a2718','#6a4a26','#c22','#25a'][Math.floor(R()*5)]; g.beginPath(); g.arc(x+3, y-1.5, 4.8, Math.PI, 0); g.fill(); } });
  const stand = (i, side, len) => { const p = spot(i, side*(WALL+9)), g = new THREE.Group(); g.position.set(p.x, p.y - .2, p.z); g.rotation.y = p.r + (side > 0 ? 0 : Math.PI); scene.add(g);
    const con = new THREE.MeshStandardMaterial({color:0x9b9c9a, roughness:.9}), cm = new THREE.MeshStandardMaterial({map:crowd.clone(), roughness:1, side:THREE.DoubleSide}); cm.map.needsUpdate = true; cm.map.repeat.set(len/16, 1);
    for(let r = 0; r < 9; r++){ const b = box(con, 1.0, 1 + r*.62, len, -5 + r*1.0, .5 + r*.31, 0); b.castShadow = r === 8; b.receiveShadow = true; g.add(b); const c = new THREE.Mesh(new THREE.PlaneGeometry(len - 1, 1.25), cm); c.rotation.y = -Math.PI/2; c.position.set(-4.95 + r*1.0, 1.6 + r*.62, 0); g.add(c); }
    const rf = box(new THREE.MeshStandardMaterial({color:0xe9ecef, roughness:.5, metalness:.3}), 11, .18, len + 2, -.6, 10.6, 0); rf.rotation.z = -.07; rf.castShadow = true; g.add(rf); const wl = box(new THREE.MeshStandardMaterial({color:0x1c3f77, roughness:.7}), .3, 10.6, len, 4.6, 5.3, 0); wl.castShadow = true; g.add(wl);
    for(let q = -1; q <= 1; q += .5) g.add(box(pole, .22, 10, .22, 3.6, 5.4, q*len*.48)); };
  stand(6, 1, 62); stand(30, 1, 34); stand(Math.round(T.N*.62), -1, 40);
  /* 광고판 (모두 우리 게임 이름) */
  const ads = [['치킨런 🐥','#ffcf2e','#3b2200'],['체스 ♞','#26304a','#ffffff'],['GAMEBOX','#d32121','#ffffff'],['안전 운전!','#0f7a48','#ffffff'],['힘내라 힘!','#ffffff','#c4161c']].map(a => sign(a[0], a[1], a[2], 6, 1.1));
  for(let i = 14, q = 0; i < T.N; i += 23, q++){ for(const s of [1,-1]){ if((q + (s > 0 ? 0 : 1)) % 2 || Math.abs(T.k[T.at(i)]) > .013) continue; const p = spot(i, s*(WALL+1.0)), b = new THREE.Mesh(new THREE.BoxGeometry(6, 1.1, .1), ads[q % 5]); b.position.set(p.x, p.y + 1.45, p.z); b.rotation.y = p.r + (s > 0 ? -Math.PI/2 : Math.PI/2); b.castShadow = true; scene.add(b); } }
  /* 코너 화살표 표지판 */
  const arrow = dir => { const t = tex(128, 128, (g, w, h) => { g.fillStyle = '#c4161c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 24; g.lineJoin = 'miter'; g.beginPath(); const a = dir > 0 ? 84 : 44, b = dir > 0 ? 44 : 84; g.moveTo(a, 18); g.lineTo(b, 64); g.lineTo(a, 110); g.stroke(); }, false); return new THREE.MeshStandardMaterial({map:t, roughness:.5}); }, ar = {1:arrow(1), '-1':arrow(-1)};
  for(let i = 0; i < T.N; i += 9) if(Math.abs(T.k[i]) > .015){ const dir = Math.sign(T.k[i]), p = spot(i, -dir*(WALL+1.3)), b = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, .08), ar[dir]); b.position.set(p.x, p.y + 1.7, p.z); const j = spot(i - 14, 0); b.rotation.y = Math.atan2(j.x - p.x, j.z - p.z); b.castShadow = true; scene.add(b); }
  /* 풍선 (열기구) */
  W.balloons = [[60,70,170,0xd8312a],[260,95,-150,0xf0a81c],[-90,80,-60,0x2a66c9]].map(([x, y, z, c]) => { const g = new THREE.Group(), cv = new THREE.LatheGeometry([[.6,0],[2.2,2],[5.2,6],[6.4,10],[5.6,14],[3,16.6],[0,17.4]].map(p => new THREE.Vector2(p[0], p[1])), 24); const cl = []; for(let i = 0; i < cv.attributes.position.count; i++){ const q = Math.floor(i/7) % 6 < 3 ? new THREE.Color(c) : new THREE.Color(0xf4efe2); cl.push(q.r, q.g, q.b); } cv.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.add(new THREE.Mesh(cv, new THREE.MeshStandardMaterial({vertexColors:true, roughness:.7, side:THREE.DoubleSide}))); g.add(box(new THREE.MeshStandardMaterial({color:0x7a5230}), 1.6, 1.3, 1.6, 0, -2.4, 0)); g.position.set(x, y, z); scene.add(g); return g; });
  return W;
}
