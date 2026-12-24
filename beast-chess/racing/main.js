/* =========================================================
   🏎️ 게임 진행 · 카메라 · 소리 · 조작
   ========================================================= */
const WEB_URL = 'https://script.google.com/macros/s/AKfycbwZYsD10I_IJh5dQYUS5BCk3VQKHqPp4SZTu-MEwtZ8c9dOeJ8_4Dl2i6qS1LI3xjpBKQ/exec';
const $ = id => document.getElementById(id), show = id => $(id).classList.add('show'), hide = id => $(id).classList.remove('show');
const store = { get(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }, set(k, v){ try{ localStorage.setItem(k, v); }catch(e){} } };
function goLauncher(){
  if(mp.code) net.call('rcLeave', {code:mp.code, pid:mp.pid}).catch(() => {});
  if(/googleusercontent\.com$/.test(location.hostname)){ const a = document.createElement('a'); a.href = WEB_URL; a.target = '_top'; document.body.appendChild(a); a.click(); }
  else location.href = 'index.html';
}
const fmt = t => t == null || !isFinite(t) ? '--:--.--' : `${Math.floor(t/60)}:${(t%60 < 10 ? '0' : '') + (t%60).toFixed(2)}`;
const LAPS = 3, TYPES = Object.keys(CARS), QS = new URLSearchParams(location.search);
const LEVELS = [
  {name:'쉬움', desc:'저절로 달려요. 핸들만 돌려요!', ai:[.64,.76], assist:true, limit:33, esc:1.3},
  {name:'보통', desc:'가속과 브레이크를 직접 밟아요', ai:[.77,.87], limit:0, esc:1},
  {name:'어려움', desc:'차가 진짜처럼 미끄러져요', ai:[.89,.97], limit:0, esc:.3}];
const opt = Object.assign({car:'avante', color:0, level:0, sound:true}, (() => { try{ return JSON.parse(store.get('rc_opt')) || {}; }catch(e){ return {}; } })());
if(!CARS[opt.car]) opt.car = 'avante';
/* 차마다 색을 따로 기억해요 (처음 색: 싼타페는 고동색) */
const FIRST = {avante:0, santafe:8, tucson:1, creta:6, ioniq5:2, casper:3, sonata:4, palisade:5, grandeur:5};
if(!opt.cc) opt.cc = opt.car === 'santafe' ? {} : {[opt.car]:opt.color};
const colorOf = t => PAINTS[opt.cc[t]] ? opt.cc[t] : FIRST[t]; opt.color = colorOf(opt.car);
const saveOpt = () => store.set('rc_opt', JSON.stringify(opt));

/* ---------- 화면 준비 ---------- */
const renderer = new THREE.WebGLRenderer({canvas:$('cv'), antialias:true, powerPreference:'high-performance'});
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .15, 1500);
const RATIOS = [Math.min(devicePixelRatio || 1, 2), 1.5, 1.2, 1, .8].filter((v, i, a) => !i || v < a[0]); let qual = 0;
function resize(){ renderer.setPixelRatio(RATIOS[qual]); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const world = buildWorld(scene, renderer);

/* ---------- 타이어 자국 ---------- */
const SK = 2200, skP = new Float32Array(SK*12), skC = new Float32Array(SK*16), skG = new THREE.BufferGeometry(); let skI = 0, skDirty = false;
{ const ix = new Uint16Array(SK*6); for(let i = 0; i < SK; i++) ix.set([i*4, i*4+2, i*4+1, i*4+1, i*4+2, i*4+3], i*6);
  skG.setIndex(new THREE.BufferAttribute(ix, 1)); skG.setAttribute('position', new THREE.BufferAttribute(skP, 3)); skG.setAttribute('color', new THREE.BufferAttribute(skC, 4));
  const m = new THREE.Mesh(skG, new THREE.MeshBasicMaterial({vertexColors:true, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4, side:THREE.DoubleSide})); m.frustumCulled = false; m.renderOrder = 1; scene.add(m); }
function skid(w, x, y, z, rx, rz, a, dirt){
  if(w.pk && Math.hypot(x - w.pk[0], z - w.pk[2]) < .28) return;
  if(a > .06 && w.pk && w.pa > 0 && Math.hypot(x - w.pk[0], z - w.pk[2]) < 3){
    const o = w.pk, i = skI++ % SK, h = .11; skP.set([o[0]+o[3]*h, o[1]+.02, o[2]+o[4]*h, o[0]-o[3]*h, o[1]+.02, o[2]-o[4]*h, x+rx*h, y+.02, z+rz*h, x-rx*h, y+.02, z-rz*h], i*12);
    const c = dirt ? [.10,.065,.03] : [.012,.012,.013]; for(let q = 0; q < 4; q++) skC.set([c[0], c[1], c[2], (q < 2 ? w.pa : a) * .62], i*16 + q*4); skDirty = true;
  }
  w.pk = [x, y, z, rx, rz]; w.pa = a > .06 ? a : 0;
}
/* ---------- 연기와 흙먼지 ---------- */
const PN = 260, pP = new Float32Array(PN*3), pA = new Float32Array(PN*4), pV = [], pG = new THREE.BufferGeometry(); let pI = 0;
for(let i = 0; i < PN; i++) pV.push({l:0, m:1, x:0, y:0, z:0, s:1, a:0, k:0});
pG.setAttribute('position', new THREE.BufferAttribute(pP, 3)); pG.setAttribute('dat', new THREE.BufferAttribute(pA, 4));
const pM = new THREE.ShaderMaterial({transparent:true, depthWrite:false, uniforms:{h:{value:800}},
  vertexShader:'attribute vec4 dat; varying vec4 v; uniform float h; void main(){ v = dat; vec4 p = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*p; gl_PointSize = min(dat.x*h/max(.5,-p.z), 420.); }',
  fragmentShader:'precision mediump float; varying vec4 v; void main(){ vec2 q = gl_PointCoord-.5; float r = length(q), n = .5+.5*sin(q.x*19.+v.w*40.)*sin(q.y*17.+v.w*23.); float a = smoothstep(.5,.05,r)*v.y*(.72+.28*n); if(v.z > 1.5) a = step(r,.3)*v.y; vec3 c = v.z > 1.5 ? vec3(1.,.72,.25) : mix(vec3(.80,.82,.85), vec3(.45,.36,.22), v.z); gl_FragColor = vec4(c,a); }'});
const pts = new THREE.Points(pG, pM); pts.frustumCulled = false; pts.renderOrder = 3; scene.add(pts);
function puff(x, y, z, vx, vy, vz, size, a, kind, life){ Object.assign(pV[pI++ % PN], {l:life, m:life, px:x, py:y, pz:z, x:vx, y:vy, z:vz, s:size, a, k:kind, r:Math.random()}); }
function particles(dt){
  for(let i = 0; i < PN; i++){ const p = pV[i]; if(p.l <= 0){ pA[i*4+1] = 0; continue; } p.l -= dt; const t = 1 - p.l/p.m;
    if(p.k === 2) p.y -= 9*dt; else { const q = Math.exp(-dt*1.8); p.x *= q; p.y *= q; p.z *= q; }
    p.px += p.x*dt; p.py += p.y*dt; p.pz += p.z*dt; pP.set([p.px, p.py, p.pz], i*3); pA.set([p.k === 2 ? p.s : p.s*(1 + t*3.2), p.a*Math.max(0, 1-t)*(p.k === 2 ? 1 : Math.min(1, t*9)), p.k, p.r], i*4); }
  pG.attributes.position.needsUpdate = pG.attributes.dat.needsUpdate = true;
}

/* ---------- 소리 ---------- */
let AC = null, eng = null;
function audioOn(){
  if(AC){ if(AC.state === 'suspended') AC.resume(); return; }
  try{
    AC = new (window.AudioContext || window.webkitAudioContext)();
    const out = AC.createGain(); out.gain.value = opt.sound ? 1 : 0; out.connect(AC.destination);
    const nb = AC.createBuffer(1, AC.sampleRate*2, AC.sampleRate), d = nb.getChannelData(0); for(let i = 0; i < d.length; i++) d[i] = Math.random()*2-1;
    const noise = (type, f, q) => { const s = AC.createBufferSource(); s.buffer = nb; s.loop = true; const b = AC.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = AC.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(); return {g, b}; };
    const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.Q.value = 1.2; const eg = AC.createGain(); eg.gain.value = 0;
    const ws = AC.createWaveShaper(), cv = new Float32Array(257); for(let i = 0; i < 257; i++) cv[i] = Math.tanh((i/128-1)*2.6); ws.curve = cv; ws.connect(lp); lp.connect(eg); eg.connect(out);
    const os = [[1,.5,'sawtooth'],[.5,.42,'sawtooth'],[1.5,.16,'square'],[2.01,.13,'sawtooth']].map(([m, v, t]) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = t; g.gain.value = v; o.connect(g); g.connect(ws); o.start(); return {o, m}; });
    eng = {out, lp, eg, os, wind:noise('lowpass', 500, .4), sq:noise('bandpass', 1050, 7), sq2:noise('bandpass', 1480, 9), dirt:noise('lowpass', 220, .8), nb};
  }catch(e){ AC = null; }
}
function beep(f, d, v, type, f2){ if(!AC || !opt.sound) return; const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = type || 'sine'; o.frequency.value = f; if(f2) o.frequency.exponentialRampToValueAtTime(f2, t+d); g.gain.setValueAtTime(v || .15, t); g.gain.exponentialRampToValueAtTime(.001, t+d); o.connect(g); g.connect(eng.out); o.start(); o.stop(t+d); }
function crash(p){ if(!AC || !opt.sound) return; const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain(), t = AC.currentTime; s.buffer = eng.nb; f.type = 'lowpass'; f.frequency.value = 500 + p*160; g.gain.setValueAtTime(Math.min(.55, .08 + p*.05), t); g.gain.exponentialRampToValueAtTime(.001, t+.35); s.connect(f); f.connect(g); g.connect(eng.out); s.start(t, Math.random()); s.stop(t+.4); beep(95, .2, Math.min(.4, p*.05), 'sine', 40); }
const fanfare = win => (win ? [523,659,784,1047,784,1047] : [523,587,659]).forEach((f, i) => setTimeout(() => beep(f, .3, .14, 'triangle'), i*140));
function sound(c, on){
  if(!eng) return; const t = AC.currentTime, set = (p, v) => p.setTargetAtTime(v, t, .04);
  const f = c.rpm/30*(SHAPES[c.type].ev ? 2.6 : 1), load = .35 + .65*c.input.gas;
  eng.os.forEach(o => set(o.o.frequency, f*o.m)); set(eng.lp.frequency, 260 + c.rpm*.22*load + c.input.gas*500); set(eng.eg.gain, on ? (.055 + .085*load)*(SHAPES[c.type].ev ? .28 : 1) : 0);
  let s = 0, g = 0; for(const w of c.w){ if(w.load <= 0) continue; if(w.surf < 2) s = Math.max(s, w.slide); else g += .25; }
  s *= clamp(c.speed/9, 0, 1); set(eng.sq.g.gain, on ? s*.34 : 0); set(eng.sq2.g.gain, on ? s*.2 : 0); set(eng.sq.b.frequency, 900 + s*260);
  set(eng.wind.g.gain, on ? Math.min(.2, c.speed*c.speed*.00011) : 0); set(eng.dirt.g.gain, on ? g*Math.min(.7, c.speed*.035) : 0);
}

/* ---------- 차 만들기 / 화면에 옮기기 ---------- */
const NAMES = ['번개','토끼','호랑이','거북이','독수리','다람쥐'];
let cars = [], me = null, mode = 'menu', raceT = 0, countT = 0, trial = false, camMode = 0, shake = 0, autoT = 0, finishN = 0;
function addCar(type, color, num, name){
  const c = new Car(type), mdl = makeCar(type, PAINTS[color][1]), U = mdl.userData, pivot = new THREE.Group();
  mdl.add(pivot); pivot.position.y = c.spec.cg; pivot.add(U.body); U.body.position.y = -c.spec.cg; U.pivot = pivot; scene.add(mdl);
  Object.assign(c, {mdl, name, color, prog:0, lap:0, lapT:0, laps:[], best:null, done:null, stuck:0, off:0, skill:.8}); cars.push(c); return c;
}
/* 다 쓴 차는 메모리에서 지워요 (차종끼리 같이 쓰는 껍질과 바퀴는 남겨요) */
const KEEP = new Set(Object.values(wheelGeo));
function removeCar(c){ scene.remove(c.mdl); const U = c.mdl.userData; U.paint.dispose(); U.tail.dispose(); c.mdl.traverse(o => { if(o.isSprite){ o.material.map.dispose(); o.material.dispose(); } else if(o.isMesh && /^(Box|Sphere|Cylinder)/.test(o.geometry.type) && !KEEP.has(o.geometry)) o.geometry.dispose(); }); }
function clearCars(){ for(const c of cars) removeCar(c); cars = []; me = null; }
function putOnGrid(c, slot){ const [i, d] = world.grid[slot]; c.place(i, d); c.prog = i; for(let q = 0; q < 240; q++) c.step(1/240); c.vx = c.vz = 0; for(const w of c.w) w.pk = null; }
const qv = new THREE.Vector3();
function syncCar(c, dt){
  const m = c.mdl, U = m.userData, S = c.spec, base = c.y - S.cg, stat = S.m*G9/4/S.k; m.position.set(c.x, base, c.z); m.rotation.y = c.yaw;
  U.pivot.rotation.set(-c.pitch, 0, c.roll);
  // 바퀴는 땅에 붙어 있고 차체만 흔들려요 (눈에 잘 보이게 조금 더 크게)
  let gl = 0, gp = 0; c.w.forEach((w, n) => { gl += w.y*(n%2 ? -1 : 1)/(4*S.tw); gp += w.y*(n<2 ? 1 : -1)/(2*(S.a+S.b)); });
  if(!c.air){ U.pivot.rotation.x = -(gp + (c.pitch-gp)*1.7); U.pivot.rotation.z = gl + (c.roll-gl)*1.7; }
  c.w.forEach((w, n) => { const g = U.wheels[n], cor = base + c.pitch*w.fx + c.roll*w.ly; g.g.position.y = Math.max(w.y, cor - stat - .02) - base + U.S.R; g.g.rotation.y = n < 2 ? c.steer : 0; g.spin.rotation.x = w.spin; });
  U.tail.emissiveIntensity = c.input.brake > .1 ? 2.6 : .35;
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  if(dt) c.w.forEach((w, n) => {
    const x = c.x + fx*w.fx + fz*w.ly, z = c.z + fz*w.fx - fx*w.ly, dirt = w.surf === 2, a = w.load > 0 ? (dirt ? clamp(c.speed/22, 0, .55) : w.slide) : 0;
    skid(w, x, w.y, z, fz, -fx, a, dirt);
    if(w.load > 0 && Math.random() < dt*(dirt ? c.speed*.9 : w.slide*34)) puff(x, w.y+.18, z, c.vx*.25 + (Math.random()-.5)*1.5, .7 + Math.random()*.8, c.vz*.25 + (Math.random()-.5)*1.5, dirt ? .5 : .75, dirt ? .30 : .26*Math.max(.3, w.slide), dirt ? 1 : 0, .6 + Math.random()*.7);
  });
  if(c.hit > 1.5){ const p = c.hit; for(let q = 0; q < Math.min(18, p*2.4); q++) puff(c.x + (Math.random()-.5)*2.4, c.y + (Math.random()-.3)*.5, c.z + (Math.random()-.5)*2.4, c.vx*.5 + (Math.random()-.5)*7, 1 + Math.random()*3.5, c.vz*.5 + (Math.random()-.5)*7, .07, 1, 2, .3 + Math.random()*.4);
    if(c === me){ crash(p); shake = Math.min(.5, p*.05); if(navigator.vibrate) try{ navigator.vibrate(Math.min(120, p*14)); }catch(e){} } else if(me && Math.hypot(c.x-me.x, c.z-me.z) < 30) crash(p*.4); }
  c.hit = 0;
}

/* ---------- 조작: 화면 버튼 + 키보드 ---------- */
const ctl = {steer:0, gas:0, brake:0, hand:0}, keys = {};
{ const pad = $('pad'), knob = $('knob'); let id = null;
  const mv = e => { const r = pad.getBoundingClientRect(); ctl.steer = clamp(-(e.clientX - r.left - r.width/2) / (r.width*.34), -1, 1); knob.style.transform = `translateX(${-ctl.steer*r.width*.34}px)`; };
  pad.addEventListener('pointerdown', e => { id = e.pointerId; try{ pad.setPointerCapture(id); }catch(x){} mv(e); audioOn(); e.preventDefault(); });
  pad.addEventListener('pointermove', e => { if(e.pointerId === id) mv(e); });
  const up = e => { if(e.pointerId === id){ id = null; ctl.steer = 0; knob.style.transform = ''; } }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  for(const [b, k] of [['bGas','gas'],['bBrake','brake'],['bHand','hand']]){ const el = $(b), off = () => { ctl[k] = 0; el.classList.remove('on'); }; el.addEventListener('pointerdown', e => { ctl[k] = 1; el.classList.add('on'); try{ el.setPointerCapture(e.pointerId); }catch(x){} audioOn(); e.preventDefault(); }); el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('lostpointercapture', off); }
  addEventListener('keydown', e => { keys[e.code] = 1; if(/Arrow|Space/.test(e.code)) e.preventDefault(); if(e.code === 'KeyR') rescue(me); if(e.code === 'KeyC') camMode ^= 1; }); addEventListener('keyup', e => { keys[e.code] = 0; });
  addEventListener('contextmenu', e => e.preventDefault()); }
let kSteer = 0;
function drive(c, dt){
  const k = (keys.ArrowLeft || keys.KeyA ? 1 : 0) - (keys.ArrowRight || keys.KeyD ? 1 : 0); kSteer += clamp(k - kSteer, -dt*6, dt*6);
  let steer = ctl.steer || kSteer, gas = Math.max(ctl.gas, keys.ArrowUp || keys.KeyW ? 1 : 0), brake = Math.max(ctl.brake, keys.ArrowDown || keys.KeyS ? 1 : 0); const hand = !!(ctl.hand || keys.Space), L = LEVELS[opt.level];
  if(L.assist){                                                          // 쉬움: 가속·브레이크는 저절로, 핸들도 살짝 도와줘요
    // 핸들은 '도로 위 어느 쪽으로 갈지'를 정해요. 도로 밖으로 나가려고 하면 부드럽게 막아줘요
    const line = Track.line[Track.at(c.i + 6)], side = clamp(line + steer*5.2, -5, 5) - line, p = pilot(c, gas ? .92 : .78, side), room = 1 - smooth(2.5, 5.2, c.d*Math.sign(steer));
    steer = clamp(p.steer + steer*.22*room, -1, 1);
    if(!brake){ gas = p.gas; brake = p.brake; } else gas = 0;
  }
  Object.assign(c.input, {steer, gas:brake > .1 && !L.assist ? 0 : gas, brake, hand});
}
function rescue(c){ if(!c || mode !== 'race' || c.done) return; const p = c.prog; c.place(c.i, clamp(c.d, -3, 3)); c.prog = p; c.stuck = 0; for(const w of c.w) w.pk = null; }

/* ---------- 경주 ---------- */
function startRace(isTrial){
  audioOn(); trial = isTrial; clearCars(); const L = LEVELS[opt.level];
  const n = trial ? 1 : 6, slot = trial ? 0 : 5;
  me = addCar(opt.car, opt.color, 7, '나'); me.assist = {limit:L.limit, esc:L.esc}; putOnGrid(me, slot);
  if(!trial){ const cl = PAINTS.map((p, i) => i).filter(i => i !== opt.color && i !== 8).sort(() => Math.random() - .5), rv = TYPES.filter(t => t !== opt.car).map(t => [Math.random(), t]).sort((a, b) => a[0] - b[0]).map(a => a[1]); for(let q = 0; q < 5; q++){ const c = addCar(rv[q], rv[q] === 'santafe' ? 8 : cl[q], [3,12,8,21,16][q], NAMES[q]); c.skill = lerp(L.ai[1], L.ai[0], q/4); c.assist = {limit:0, esc:1.2}; putOnGrid(c, q); } }
  resetScene();
}
function resetScene(){
  const L = LEVELS[opt.level]; mode = 'count'; countT = 0; raceT = 0; lastN = -1; finishN = 0; skP.fill(0); skC.fill(0); skDirty = true;
  for(const id of ['menu','results','pause']) hide(id); $('bAgain').hidden = $('bAgain').disabled = false; document.body.classList.remove('watch'); document.body.classList.add('racing'); document.body.classList.toggle('easy', !!L.assist); camSnap = true; $('msg').textContent = '';
}
function toMenu(){ mode = 'menu'; for(const id of ['results','pause']) hide(id); document.body.classList.remove('racing', 'watch'); clearCars(); showCar(); show('menu'); sound({type:opt.car, rpm:900, input:{gas:0}, w:[], speed:0}, false); drawMenu(); }
function big(t, cls){ const e = $('big'); e.textContent = t; e.className = 'big'; void e.offsetWidth; e.className = 'big go ' + (cls || ''); }
let lastN = -1, msgT = 0; const msg = (t, s) => { $('msg').textContent = t; msgT = s || 2; };
function progress(c, dt){
  let di = c.i - Track.at(Math.round(c.prog)); if(di < -Track.N/2) di += Track.N; if(di > Track.N/2) di -= Track.N; c.prog = Math.round(c.prog) + di;
  if(c.rem){ c.lap = Math.max(0, Math.floor(c.prog/Track.N)); return; }
  if(c.done) return; c.lapT = mp.on ? raceT - c.lap0 : c.lapT + dt;
  if(c.prog >= (c.lap + 1)*Track.N){
    c.lap++; c.laps.push(c.lapT); const t = c.lapT; if(c.best == null || t < c.best) c.best = t; c.lapT = 0; c.lap0 = raceT;
    if(c === me){ const key = 'rc_lap', old = +store.get(key) || Infinity; if(t < old){ store.set(key, t); msg(`🎉 최고 기록! ${fmt(t)}`, 3); beep(880, .3, .16, 'triangle', 1320); } else msg(`${c.lap}바퀴 ${fmt(t)}`, 2.4); if(c.lap === LAPS - 1){ big('마지막 바퀴!', 'small'); beep(740, .4, .15, 'triangle'); } }
    if(c.lap >= LAPS){ c.done = raceT; c.place_ = ++finishN; if(c === me) finish(); }
  }
}
function finish(){
  if(mp.on){ mode = 'done'; doneT = 0; mp.doneAt = Date.now(); big('🏁 완주!'); fanfare(false); return; }      // 친구 경주는 모두의 기록을 모아서 등수를 정해요
  mode = 'done'; doneT = 0; const win = me.place_ === 1; big(trial ? '완주!' : win ? '🏆 1등!' : `${me.place_}등!`); fanfare(win || trial);
  if(!trial){ store.set('rc_n', (+store.get('rc_n') || 0) + 1); if(win) store.set('rc_win', (+store.get('rc_win') || 0) + 1); }
  setTimeout(() => { if(mode === 'done') results(); }, 3200);
}
let doneT = 0;
const ranking = () => cars.slice().sort((a, b) => a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : b.prog - a.prog);
function results(){
  const r = ranking(), p = me.place_; $('rTitle').textContent = trial ? '⏱️ 기록 재기 끝!' : p === 1 ? '🏆 우승!' : p <= 3 ? `🏅 ${p}등! 시상대에 올랐어요` : `${p}등! 다음엔 더 빠르게!`;
  $('rList').innerHTML = trial ? me.laps.map((t, i) => `<div class="${t === me.best ? 'me' : ''}"><b>${i+1}바퀴</b><span>${fmt(t)}</span></div>`).join('') : r.map((c, i) => `<div class="${c === me ? 'me' : ''}"><b>${i+1}</b><i style="background:#${PAINTS[c.color][1].toString(16).padStart(6,'0')}"></i><em>${c.name}</em><span>${c.done ? fmt(c.done) : '달리는 중'}</span></div>`).join('');
  $('rBest').textContent = `이번 최고 바퀴 ${fmt(me.best)} · 내 최고 기록 ${fmt(+store.get('rc_lap') || null)}`; show('results');
}
/* 앞차를 피해서 옆으로 비켜 달리기 */
function avoid(c, dt){
  let want = 0; for(const o of cars){ if(o === c) continue; let ahead = (o.prog - c.prog)*Track.step; if(ahead > -4 && ahead < 8 + c.fwd*.55 && Math.abs(o.d - c.d) < 2.7) want = (c.d >= o.d ? 1 : -1)*(o.d > 3 ? -2.8 : o.d < -3 ? 2.8 : (c.d >= o.d ? 2.8 : 2.8)) * (Math.abs(o.d) > 3 ? (c.d >= o.d ? 1 : -1) : 1); }
  c.off += clamp(want - c.off, -dt*3, dt*3); return c.off;
}
function stepAll(dt){
  const run = mode === 'race' || mode === 'done';
  for(const c of cars){
    if(!run){ c.input.gas = c === me && mode === 'count' ? Math.max(ctl.gas, keys.ArrowUp ? 1 : 0)*.0 : 0; c.input.brake = 0; c.input.hand = true; c.input.steer = c === me ? ctl.steer || kSteer : 0; continue; }
    if(c === me && !c.done){ drive(c, dt); }
    else if(c.rem && !c.done) followFriend(c, dt);
    else {
      avoid(c, dt);
      const gap = me && !me.done ? clamp((me.prog - c.prog)*Track.step/260, -1, 1) : 0;                                // 너무 벌어지지 않게 살짝 맞춰줘요
      Object.assign(c.input, pilot(c, c === me ? .6 : c.skill*(1 + gap*.09), c.off), {hand:false}); if(c.done && c.done < raceT - 3) c.input.gas = Math.min(c.input.gas, .35);
    }
    // 벽에 끼거나 거꾸로 서면 도로 가운데로 다시 놓아줘요
    if(c.rem && !c.done) continue;
    const auto = c !== me || LEVELS[opt.level].assist, turned = Math.sin(c.yaw)*Track.tx[c.i] + Math.cos(c.yaw)*Track.tz[c.i] < 0;
    c.stuck = (c.speed < 2 && c.input.gas > .1 && raceT > 2) || (auto && turned) ? c.stuck + dt : Math.max(0, c.stuck - dt*2); if(c.stuck > (auto ? 2 : 3)){ const p = c.prog; c.place(c.i, 0); c.prog = p; c.stuck = 0; }
  }
  const n = Math.max(1, Math.ceil(dt*240 - .01)), h = dt/n;
  for(let q = 0; q < n; q++){ for(const c of cars) c.step(h); for(let a = 0; a < cars.length; a++) for(let b = a+1; b < cars.length; b++) collide(cars[a], cars[b]); }
  if(run) for(const c of cars) progress(c, dt);
}
function tick(dt){
  if(mode === 'pause') return;
  if(mp.on) raceT = Math.max(0, mpClock());
  if(mode === 'count'){
    countT = mp.on ? mpClock() + 3.8 : countT + dt; const n = 3 - Math.floor(countT - .8); world.lamps.forEach((l, i) => { l.material.emissive.setHex(0xff1a0a); l.material.emissiveIntensity = countT > .8 + i*.6 ? 3 : 0; });
    if(countT > .8 && n !== lastN && n > 0 && n <= 3){ lastN = n; big(n); beep(440, .25, .2, 'square'); }
    if(countT >= 3.8){ mode = 'race'; lastN = -1; big('출발!'); beep(880, .6, .2, 'square'); world.lamps.forEach(l => { l.material.emissive.setHex(0x18ff50); l.material.emissiveIntensity = 3; }); }
  } else if(!mp.on && (mode === 'race' || mode === 'done')) raceT += dt;
  if(mode !== 'menu') stepAll(dt);
}

/* ---------- 카메라 ---------- */
let camSnap = true, camYaw = 0, orbit = .6; const cp = new THREE.Vector3(), ct = new THREE.Vector3();
function cam(dt, now){
  const port = innerHeight > innerWidth;
  if(mode === 'menu'){
    const c = cars[0]; if(!c) return; orbit += dt*.22; const r = port ? 11 : 6.6; qv.set(c.x, c.y + .1, c.z);
    camera.position.set(c.x + Math.sin(c.yaw + orbit)*r, c.y + 1.05, c.z + Math.cos(c.yaw + orbit)*r); camera.lookAt(qv); camera.fov = port ? 48 : 40;
    const p = $('menuCard').getBoundingClientRect(); if(port) camera.setViewOffset(innerWidth, innerHeight, 0, (innerHeight - p.top)/2 - 26, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, (innerWidth - p.left)/2, 0, innerWidth, innerHeight);
    camera.updateProjectionMatrix(); return;
  }
  if(camera.view && camera.view.enabled) camera.clearViewOffset();
  const c = (mp.on && mp.watch) || me, own = c === me, sp = c.speed; let vy = sp > 4 && c.fwd > 0 ? c.yaw + clamp(c.beta, -.7, .7)*.55 : c.yaw;
  if(camSnap) camYaw = vy; let d = vy - camYaw; d = Math.atan2(Math.sin(d), Math.cos(d)); camYaw += d*(1 - Math.exp(-dt*6.5));
  if(mode === 'done' && own){ doneT += dt; camYaw += dt*Math.min(1.1, doneT*.5); }
  if(camMode && own && mode !== 'done'){
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); const cf = SHAPES[c.type].cab[1] + .05; camera.position.set(c.x + fx*cf, c.y - c.spec.cg + SHAPES[c.type].roof[4][1] - .22, c.z + fz*cf); ct.set(c.x + fx*30, c.y + .5 + c.pitch*30, c.z + fz*30); camera.up.set(-fz*c.roll*.6, 1, fx*c.roll*.6); camera.lookAt(ct); camera.up.set(0, 1, 0);
  } else {
    const back = (port ? 7.4 : 5.9) + clamp(c.ax, -8, 8)*.045 + sp*.012, hi = port ? 2.9 : 2.05, sx = Math.sin(camYaw), sz = Math.cos(camYaw);
    cp.set(c.x - sx*back, c.y + hi, c.z - sz*back); if(camSnap) camera.position.copy(cp); else { camera.position.x = cp.x; camera.position.z = cp.z; camera.position.y += (cp.y - camera.position.y)*(1 - Math.exp(-dt*9)); }
    ct.set(c.x + sx*4.5, c.y + (port ? .55 : .75), c.z + sz*4.5); camera.lookAt(ct);
  }
  if(shake > .003){ camera.position.x += (Math.random()-.5)*shake; camera.position.y += (Math.random()-.5)*shake; shake *= Math.exp(-dt*7); }
  if(c.w.some(w => w.surf && w.load > 0)) camera.position.y += (Math.random()-.5)*Math.min(.03, sp*.0012);
  const f = (port ? 66 : 54) + Math.min(17, sp*.30); camera.fov = camSnap ? f : camera.fov + (f - camera.fov)*Math.min(1, dt*3); camera.updateProjectionMatrix(); camSnap = false;
}

/* ---------- 계기판과 작은 지도 ---------- */
const gc = $('gauge').getContext('2d'), mc = $('map').getContext('2d'); let mapBg = null;
{ const T = Track; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for(let i = 0; i < T.N; i++){ a = Math.min(a, T.x[i]); b = Math.max(b, T.x[i]); c = Math.min(c, T.z[i]); d = Math.max(d, T.z[i]); }
  const s = Math.min(236/(b-a), 236/(d-c)); mapBg = {f:(x, z) => [150 - (x-(a+b)/2)*s, 150 - (z-(c+d)/2)*s]}; }
function gauge(c){
  const g = gc, R = 118; g.clearRect(0, 0, 260, 260); g.save(); g.translate(130, 130); g.fillStyle = 'rgba(10,13,18,.62)'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.fill();
  const A0 = Math.PI*.75, A1 = Math.PI*2.25, r = clamp(c.rpm/8000, 0, 1); g.lineWidth = 11; g.strokeStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(0, 0, R-12, A0, A1); g.stroke(); g.strokeStyle = '#e02a20'; g.beginPath(); g.arc(0, 0, R-12, lerp(A0, A1, .85), A1); g.stroke();
  g.strokeStyle = r > .85 ? '#ff5040' : '#ffd23f'; g.beginPath(); g.arc(0, 0, R-12, A0, lerp(A0, A1, r)); g.stroke(); g.fillStyle = 'rgba(255,255,255,.75)'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; for(let q = 0; q <= 8; q++){ const a = lerp(A0, A1, q/8); g.fillText(q, Math.cos(a)*(R-34), Math.sin(a)*(R-34)); }
  g.fillStyle = '#fff'; g.font = '900 66px Arial'; g.fillText(Math.round(c.speed*3.6), 0, -2); g.font = 'bold 17px Arial'; g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('km/h', 0, 42); g.fillStyle = '#ffd23f'; g.font = '900 34px Arial'; g.fillText(c.fwd < -.5 ? 'R' : SHAPES[c.type].ev ? 'D' : c.gear, 0, 80); g.restore();
}
function minimap(){
  const g = mc, T = Track; g.clearRect(0, 0, 300, 300); g.lineJoin = 'round'; for(const [w, col] of [[17,'rgba(10,13,18,.6)'],[9,'#fff']]){ g.lineWidth = w; g.strokeStyle = col; g.beginPath(); for(let i = 0; i < T.N; i += 6){ const p = mapBg.f(T.x[i], T.z[i]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.closePath(); g.stroke(); }
  for(const c of cars.slice().reverse()){ const p = mapBg.f(c.x, c.z); g.beginPath(); g.arc(p[0], p[1], c === me ? 13 : 9, 0, 7); g.fillStyle = '#' + PAINTS[c.color][1].toString(16).padStart(6, '0'); g.fill(); g.lineWidth = c === me ? 5 : 3; g.strokeStyle = c === me ? '#ffd23f' : '#111'; g.stroke(); }
}
let hudT = 0, wrongT = 0;
function hud(dt){
  gauge((mp.on && mp.watch) || me); hudT += dt; if(msgT > 0 && (msgT -= dt) <= 0) $('msg').textContent = ''; if(hudT < .1) return; hudT = 0; minimap();
  $('pos').innerHTML = trial ? '⏱️' : `${(!mp.on && me.place_) || ranking().indexOf(me) + 1}<small>/${cars.length}</small>`; $('lap').textContent = `${clamp(me.lap + 1, 1, LAPS)}/${LAPS} 바퀴`; $('time').textContent = fmt(me.done || raceT); $('lapt').textContent = '이번 바퀴 ' + fmt(me.done ? me.laps[LAPS-1] : me.lapT);
  const back = me.fwd > 3 && Math.sin(me.yaw)*Track.tx[me.i] + Math.cos(me.yaw)*Track.tz[me.i] < -.3; wrongT = back ? wrongT + .1 : 0; if(wrongT > .7 && mode === 'race') msg('↩️ 반대 방향이에요!', .5);
}

/* ---------- 메뉴 ---------- */
function showCar(){ clearCars(); const c = addCar(opt.car, opt.color, 7, '나'); putOnGrid(c, 0); c.input.hand = true; c.steer = .28; syncCar(c, 0); }
const bar = (t, v) => `<div class="st"><span>${t}</span><i><b style="width:${v}%"></b></i></div>`;
const STATS = {avante:[90,95,45], santafe:[86,66,85], tucson:[84,74,90], creta:[80,80,92], ioniq5:[96,78,50], casper:[72,90,72], sonata:[92,92,48], palisade:[88,62,84], grandeur:[93,88,42]};
function drawMenu(){
  const C = CARS[opt.car], s = STATS[opt.car]; $('cName').textContent = C.name; $('cDesc').textContent = C.desc; $('cStat').innerHTML = bar('속도', s[0]) + bar('코너', s[1]) + bar('잔디', s[2]);
  $('colors').innerHTML = PAINTS.map((p, i) => `<button data-c="${i}" aria-label="${p[0]}" class="${i === opt.color ? 'on' : ''}" style="background:#${p[1].toString(16).padStart(6,'0')}"></button>`).join('');
  $('levels').innerHTML = LEVELS.map((l, i) => `<button data-l="${i}" class="${i === opt.level ? 'on' : ''}">${['🐣','🏎️','🔥'][i]} ${l.name}</button>`).join(''); $('lDesc').textContent = LEVELS[opt.level].desc;
  $('rec').textContent = `🏆 우승 ${+store.get('rc_win') || 0}번 · ⏱️ 최고 바퀴 ${fmt(+store.get('rc_lap') || null)}`; for(const b of ['bSnd','bSnd2']) $(b).textContent = opt.sound ? '🔊' : '🔇';
  $('colors').querySelectorAll('button').forEach(b => b.onclick = () => { opt.color = opt.cc[opt.car] = +b.dataset.c; saveOpt(); showCar(); drawMenu(); });
  $('levels').querySelectorAll('button').forEach(b => b.onclick = () => { opt.level = +b.dataset.l; saveOpt(); drawMenu(); });
}
const pickCar = d => { opt.car = TYPES[(TYPES.indexOf(opt.car) + d + TYPES.length) % TYPES.length]; opt.color = colorOf(opt.car); saveOpt(); showCar(); drawMenu(); };
$('cPrev').onclick = () => pickCar(-1); $('cNext').onclick = () => pickCar(1);
$('bRace').onclick = () => startRace(false); $('bTrial').onclick = () => startRace(true); $('bHome').onclick = goLauncher;
$('bAgain').onclick = () => mp.on ? startRound() : startRace(trial); $('bMenu').onclick = $('bQuit').onclick = () => mp.code ? leaveRoom() : toMenu(); $('bCam').onclick = () => { camMode ^= 1; camSnap = true; }; $('bReset').onclick = () => rescue(me);
const sndToggle = () => { opt.sound = !opt.sound; saveOpt(); audioOn(); if(eng) eng.out.gain.value = opt.sound ? 1 : 0; drawMenu(); }; $('bSnd').onclick = $('bSnd2').onclick = sndToggle;
let held = null; function pause(){ $('pTitle').textContent = mp.on ? '친구들은 계속 달리고 있어요!' : '잠깐 멈춤'; if(mp.on){ if(mode !== 'done') show('pause'); } else if(mode === 'race' || mode === 'count'){ held = mode; mode = 'pause'; show('pause'); sound(me, false); } } $('bPause').onclick = pause;
$('bResume').onclick = () => { if(mp.on) hide('pause'); else if(mode === 'pause'){ mode = held; hide('pause'); last = performance.now(); } };
document.addEventListener('visibilitychange', () => { if(document.hidden && !mp.on) pause(); });
window.__androidBack = () => { if($('lobby').classList.contains('show')) $('bLobbyBack').click(); else if(mp.code && !mp.on) leaveRoom(); else if(mp.on && $('pause').classList.contains('show')) hide('pause'); else if(mp.on && mode === 'done') leaveRoom(); else if(mode === 'race' || mode === 'count') pause(); else if(mode === 'pause') $('bResume').click(); else if(mode === 'done') toMenu(); else goLauncher(); return true; };

/* ---------- 매 프레임 ---------- */
let last = performance.now(), fAvg = 16, fN = 0;
function frame(now){
  requestAnimationFrame(frame); const raw = now - last, dt = Math.min(.05, raw/1000); last = now; if(dt <= 0) return;
  if(mp.on){ const r = Math.min(raw/1000, .6), n = Math.ceil(r/.05); for(let q = 0; q < n; q++) tick(r/n); } else tick(dt);
  if(mode !== 'pause'){ if(mode !== 'menu') for(const c of cars) syncCar(c, dt); particles(dt); cam(dt, now); }
  if(me && mode !== 'menu'){ hud(dt); sound((mp.on && mp.watch) || me, mode !== 'pause'); }
  const f = mode === 'menu' ? cars[0] : (mp.on && mp.watch) || me; if(f){ world.sun.target.position.set(f.x + (me ? Math.sin(camYaw)*24 : 0), f.y, f.z + (me ? Math.cos(camYaw)*24 : 0)); world.sun.position.copy(world.sun.target.position).addScaledVector(SUN, 130); }
  world.sky.position.copy(camera.position); world.balloons.forEach((b, i) => { b.rotation.y += dt*.05; b.position.y += Math.sin(now/2600 + i*2)*dt*.5; }); pM.uniforms.h.value = renderer.domElement.height / (2*Math.tan(camera.fov*Math.PI/360));
  if(skDirty){ skG.attributes.position.needsUpdate = skG.attributes.color.needsUpdate = true; skDirty = false; }
  renderer.render(scene, camera);
  // 느린 휴대폰이면 화질을 조금씩 낮춰서 부드럽게
  if(raw < 200){ fAvg += (raw - fAvg)*.05; if(++fN > 90 && !QS.has('hq')){ if(fAvg > 25){ if(qual < RATIOS.length-1){ qual++; resize(); } else if(world.sun.shadow.mapSize.x > 1024){ world.sun.shadow.mapSize.set(1024, 1024); if(world.sun.shadow.map){ world.sun.shadow.map.dispose(); world.sun.shadow.map = null; } renderer.shadowMap.type = THREE.PCFShadowMap; } } fN = 0; } }
}
